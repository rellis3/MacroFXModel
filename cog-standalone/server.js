// cog-standalone/server.js
// ─────────────────────────────────────────────────────────────────────────────
// A fully SELF-SUFFICIENT, isolated Railway service for the COG Forecast Replay
// page. It does NOT depend on the main dashboard at all — it talks DIRECTLY to
// Cloudflare KV (the same namespace, so the reference store is shared) and to
// OANDA (for candles), using its own credentials. That means it keeps working
// even when the main site is locked down.
//
// It serves ONLY cog-replay.html plus the four endpoints that page calls; every
// other path returns 404 — except the H.E.L.I.X. podcast player (/podcast, its cover,
// robots.txt, and three /api/podcast/* proxies to the main app's PUBLIC podcast routes;
// MAIN_APP_URL, optional). Deploy this FOLDER on its own (Railway → Root Directory
// = cog-standalone) so nothing else from the repo ships with it.
//
// ── Required env vars (set on THIS Railway service — same values as the main app) ──
//   OANDA_KEY            OANDA API key (candles)
//   OANDA_ENV            'live' (default) or 'practice' — must match the key
//   CF_ACCOUNT_ID        Cloudflare account ID
//   CF_API_TOKEN         API token with KV read+write on the namespace
//   CF_KV_NAMESPACE_ID   (optional) KV namespace ID — defaults to the shared one below
//
// WRITES: the reference Save endpoint is enabled so others can keep the KV store
// current in your absence. For a read-only share, delete the app.post(...) line.

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Cloudflare KV (REST) — mirrors kv.js so the reference store is shared ──────
const CF_ACCOUNT_ID = process.env.CF_ACCOUNT_ID;
const CF_API_TOKEN  = process.env.CF_API_TOKEN;
const CF_KV_NS_ID   = process.env.CF_KV_NAMESPACE_ID || '37e632371b754333bcbb33093f33b3bb';
const CF_OK   = !!(CF_ACCOUNT_ID && CF_API_TOKEN);
const CF_BASE = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/storage/kv/namespaces/${CF_KV_NS_ID}`;
const CF_HEADERS = { Authorization: `Bearer ${CF_API_TOKEN}` };

async function kvGet(key) {
  const r = await fetch(`${CF_BASE}/values/${encodeURIComponent(key)}`, { headers: CF_HEADERS });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`CF KV GET ${key}: ${r.status}`);
  return await r.text();
}
async function kvPut(key, value) {
  const r = await fetch(`${CF_BASE}/values/${encodeURIComponent(key)}`, {
    method: 'PUT', headers: { ...CF_HEADERS, 'Content-Type': 'text/plain' }, body: value,
  });
  if (!r.ok) throw new Error(`CF KV PUT ${key}: ${r.status}`);
}

// ── OANDA candles — ported verbatim from server.js fetchOandaCandleRange ───────
function oandaBase() {
  return (process.env.OANDA_ENV || 'live') === 'practice'
    ? 'https://api-fxpractice.oanda.com' : 'https://api-fxtrade.oanda.com';
}
async function fetchOandaCandleRange(instrument, gran, fromISO, toISO) {
  const key = process.env.OANDA_KEY, base = oandaBase();
  const toMs = Date.parse(toISO);
  const align = gran === 'D' ? '&alignmentTimezone=Europe%2FLondon&dailyAlignment=0' : '';
  let from = fromISO;
  const out = [];
  for (let page = 0; page < 40; page++) {
    const url = `${base}/v3/instruments/${encodeURIComponent(instrument)}/candles`
              + `?granularity=${gran}&from=${encodeURIComponent(from)}&count=5000&price=M${align}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw new Error(`OANDA ${instrument} ${gran} HTTP ${r.status}`);
    const candles = (await r.json()).candles ?? [];
    let lastTime = null, stop = false;
    for (const c of candles) {
      if (!c.mid) continue;
      const tMs = Date.parse(c.time);
      if (tMs > toMs) { stop = true; break; }
      if (c.complete === false && gran !== 'D') continue;
      out.push({
        _ms: tMs,
        datetime: new Date(c.time).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).substring(0, 19),
        open: c.mid.o, high: c.mid.h, low: c.mid.l, close: c.mid.c,
      });
      lastTime = c.time;
    }
    if (stop || candles.length < 5000 || !lastTime) break;
    from = lastTime;
  }
  const seen = new Set();
  return out.filter(v => (seen.has(v._ms) ? false : (seen.add(v._ms), true))).map(({ _ms, ...v }) => v);
}

// ── COG export parser — ported verbatim from server.js _parseExportText ────────
function parseExportText(text) {
  const result = {};
  let cur = null;
  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    const hdr = line.match(/^────\s+(\S+)\s+─/);
    if (hdr) { cur = hdr[1]; result[cur] = {}; continue; }
    if (!cur) continue;
    const vol = line.match(/Volatility.*?:\s*([\d.]+)%/);
    if (vol) { result[cur].vol = parseFloat(vol[1]); continue; }
    const hl = line.match(/High to Low.*?:\s*([\d.]+)%.*?([\d.]+)%/);
    if (hl) { result[cur].hl_med = parseFloat(hl[1]); result[cur].hl_75 = parseFloat(hl[2]); continue; }
    const oc = line.match(/Open to Close.*?:\s*([\d.]+)%.*?([\d.]+)%/);
    if (oc) { result[cur].oc_med = parseFloat(oc[1]); result[cur].oc_75 = parseFloat(oc[2]); }
  }
  return result;
}

app.use(express.json({ limit: '1mb' }));

// Load the page at boot, but never let a read error crash the process — the
// healthcheck must still come up so the deploy can report a clear state.
let PAGE = '';
try {
  PAGE = fs.readFileSync(path.join(__dirname, 'cog-replay.html'), 'utf8');
} catch (e) {
  console.error('[cog-standalone] could not read cog-replay.html:', e.message);
}

// Healthcheck target — ALWAYS 200, no env or file dependency, so a healthy
// process is never marked unhealthy. Reports what's configured so the first
// deploy is diagnosable from the URL alone.
app.get('/api/config', (_req, res) => res.json({
  ok: true, service: 'cog-replay-standalone',
  page_loaded: PAGE.length > 0,
  cloudflare_kv: CF_OK, oanda: !!process.env.OANDA_KEY,
}));

// The ONLY page this service serves.
app.get(['/', '/cog-replay.html'], (_req, res) => {
  if (!PAGE) return res.status(500).type('text/plain').send('cog-replay.html not bundled with this deploy');
  res.type('html').send(PAGE);
});

// ── The four endpoints cog-replay.html calls, served directly ─────────────────

// All stored COG reference dates, parsed → { date: { INST: {vol,hl_med,hl_75,oc_med,oc_75} } }
app.get('/api/vol-forecast/reference-dump', async (_req, res) => {
  if (!CF_OK) return res.status(503).json({ ok: false, error: 'CF_ACCOUNT_ID / CF_API_TOKEN not set' });
  try {
    const idxRaw = await kvGet('vol_reference_index').catch(() => null);
    const dates = idxRaw ? JSON.parse(idxRaw).map(e => e.date).filter(Boolean).sort() : [];
    const ref = {};
    for (const d of dates) {
      const raw = await kvGet(`vol_reference_${d}`).catch(() => null);
      if (!raw) continue;
      try { ref[d] = parseExportText(JSON.parse(raw).text); } catch { /* skip malformed */ }
    }
    res.json({ ok: true, dates: Object.keys(ref).length, ref });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// Load one day's raw export.
app.get('/api/vol-forecast/reference/:date', async (req, res) => {
  if (!CF_OK) return res.status(503).json({ ok: false, error: 'CF_ACCOUNT_ID / CF_API_TOKEN not set' });
  const date = req.params.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ ok: false, error: 'date must be YYYY-MM-DD' });
  try {
    const raw = await kvGet(`vol_reference_${date}`);
    if (!raw) return res.status(404).json({ ok: false, error: `No reference data for ${date}` });
    res.json({ ok: true, ...JSON.parse(raw) });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// Save a day's export back to the shared KV (+ maintain the index).
app.post('/api/vol-forecast/reference/:date', async (req, res) => {
  if (!CF_OK) return res.status(503).json({ ok: false, error: 'CF_ACCOUNT_ID / CF_API_TOKEN not set' });
  const date = req.params.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ ok: false, error: 'date must be YYYY-MM-DD' });
  const text = String(req.body?.text ?? '').trim();
  if (!text) return res.status(400).json({ ok: false, error: 'body.text required' });
  try {
    await kvPut(`vol_reference_${date}`, JSON.stringify({ date, text, saved_at: new Date().toISOString() }));
    const idxRaw = await kvGet('vol_reference_index').catch(() => null);
    const idx = idxRaw ? JSON.parse(idxRaw) : [];
    if (!idx.find(e => e.date === date)) { idx.unshift({ date }); if (idx.length > 120) idx.pop(); }
    await kvPut('vol_reference_index', JSON.stringify(idx));
    res.json({ ok: true, date });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// OANDA candles for the chart. ?symbol=EUR_USD&from=&to=&granularity=M15
const RANGE_GRAN = new Set(['M5', 'M15', 'M30', 'H1', 'D']);
app.get('/api/ohlc-range', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ error: 'OANDA_KEY not set' });
  const symbol = req.query.symbol;
  if (!symbol) return res.status(400).json({ error: 'symbol param required' });
  const gran = String(req.query.granularity || 'M15').toUpperCase();
  if (!RANGE_GRAN.has(gran)) return res.status(400).json({ error: `Unsupported granularity: ${gran}` });
  const from = String(req.query.from ?? ''), to = String(req.query.to ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return res.status(400).json({ error: 'from & to required as YYYY-MM-DD' });
  }
  const fromISO = `${from}T00:00:00Z`, toISO = `${to}T23:59:59Z`;
  if (Date.parse(toISO) < Date.parse(fromISO)) return res.status(400).json({ error: 'to must be ≥ from' });
  const instrument = String(symbol).replace('/', '_');
  try {
    const values = await fetchOandaCandleRange(instrument, gran, fromISO, toISO);
    res.json({ values, meta: { symbol, granularity: gran, from, to, count: values.length } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── The H.E.L.I.X. podcast player (2026-11-28) ─────────────────────────────────
// Shared with a SMALL GROUP OF FRIENDS: not commercial, not for discovery (noindex everywhere, robots.txt, itunes:block in the feed, no cookies; the only count is the Letter's daily readers, below).
// The page is podcast.html; the three /api/podcast/* routes proxy the main app's PUBLIC podcast routes (js/jarvis/helixPodcastPublic.js there), so a listener
// only ever sees this host. Only public episodes exist upstream; nothing owner-only is reachable through here. MAIN_APP_URL points at the main app.
const MAIN_APP_URL = String(process.env.MAIN_APP_URL || 'https://macrofxmodel-production.up.railway.app').replace(/\/+$/, '');
const NOINDEX = 'noindex, nofollow';
const readFile = (f, enc) => { try { return fs.readFileSync(path.join(__dirname, f), enc); } catch (e) { console.error(`[cog-standalone] could not read ${f}:`, e.message); return null; } };
const PODCAST_PAGE = readFile('podcast.html', 'utf8') || '';
const COVER_SVG = readFile('podcast-cover.svg', 'utf8');
const COVER_PNG = readFile('podcast-cover.png');
const PAGE_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
// the Letter shows the programme's own YouTube video: its still picture (i.ytimg.com) and, once pressed, the player (youtube-nocookie.com). Nothing else from outside.
const LETTER_CSP = PAGE_CSP.replace("img-src 'self' data:", "img-src 'self' data: https://i.ytimg.com").replace("media-src 'self'", "media-src 'self' data:; frame-src https://www.youtube-nocookie.com");
const hostOrigin = req => { const h = String(req.get('host') ?? ''); return `${/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(h) ? 'http' : 'https'}://${h}`; };     // Railway terminates TLS in front of us
const upstream = (p, init = {}) => fetch(`${MAIN_APP_URL}/api/helix/podcast/public/${p}`, { method: init.method || 'GET', headers: init.headers || {}, redirect: 'error', signal: AbortSignal.timeout(init.timeoutMs || 20_000) });
const cache = new Map();                                     // two slots only: the episode list (60 s) and the raw feed (5 min)
async function cached(key, ttl, load) {
  const hit = cache.get(key); if (hit && Date.now() - hit.at < ttl) return hit.v;
  const v = await load(); cache.set(key, { at: Date.now(), v }); return v;
}

app.get('/robots.txt', (_req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /podcast\nDisallow: /api/podcast\nDisallow: /letter\nDisallow: /api/letter\n'));

// owner, 30 Nov 2026: Google's OAuth "In production" switch needs a public home page and privacy policy link for the Helix uploader (project desk-terminal-515520).
const PRIVACY_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>H.E.L.I.X. privacy</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 16px;color:#1d1d1f;background:#fff}@media(prefers-color-scheme:dark){body{color:#e8e8ea;background:#121214}}h1{font-size:1.5em}</style></head><body>
<h1>H.E.L.I.X. privacy policy</h1>
<p>H.E.L.I.X. is a private, non-commercial markets-education programme. Its uploader is used by one person, the channel owner, to publish the owner's own videos to the owner's own YouTube channel.</p>
<h2>What the uploader accesses</h2>
<p>With the owner's permission it uses the YouTube Data API to upload videos, add captions and edit the titles and descriptions of videos on the owner's channel. It does not read, store or share any other Google account data, and it is not offered to anyone else.</p>
<h2>Where data is kept</h2>
<p>The sign-in token is kept only on the owner's own computer. No Google user data is sold, shared, or used for advertising or any purpose other than publishing the owner's videos. Use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.</p>
<h2>This website</h2>
<p>This site sets no cookies and runs no third-party analytics or tracking. We count how many different visitors open the Letter each day: each visit is turned into a scrambled code that is thrown away at the end of the day, no IP addresses are kept, and nothing follows you from one day to the next.</p>
<h2>Removing access</h2>
<p>Access can be withdrawn at any time at <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</p>
<p>Last updated 14 December 2026.</p></body></html>`;
app.get(['/privacy', '/privacy/'], (_req, res) => res.set({ 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=3600' }).type('html').send(PRIVACY_PAGE));

app.get(['/podcast', '/podcast/'], (_req, res) => {
  if (!PODCAST_PAGE) return res.status(500).type('text/plain').send('podcast.html not bundled with this deploy');
  res.set({ 'X-Robots-Tag': NOINDEX, 'Content-Security-Policy': PAGE_CSP, 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }).type('html').send(PODCAST_PAGE);
});
app.get('/podcast/cover.svg', (_req, res) => (COVER_SVG ? res.set({ 'Cache-Control': 'public, max-age=86400', 'X-Robots-Tag': NOINDEX }).type('image/svg+xml').send(COVER_SVG) : res.status(404).end()));
app.get('/podcast/cover.png', (_req, res) => (COVER_PNG ? res.set({ 'Cache-Control': 'public, max-age=86400', 'X-Robots-Tag': NOINDEX }).type('image/png').send(COVER_PNG) : res.status(404).end()));

/** The episode rows as the page needs them, re-checked here (only these fields go out). */
const EP_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{5,63}$/;
/** Each show's line and line-up (2026-12-08), plain strings only. */
function cleanShows(j) {
  const s = (v, n) => String(v || '').slice(0, n);
  return (Array.isArray(j && j.shows) ? j.shows : []).slice(0, 20).filter(x => x && x.part).map(x => ({ part: s(x.part, 24), label: s(x.label, 40), line: s(x.line, 300), for: s(x.for, 200),
    hosts: (Array.isArray(x.hosts) ? x.hosts : []).slice(0, 6).map(h => ({ name: s(h && h.name, 24), role: s(h && h.role, 40), bio: s(h && h.bio, 240) })) }));
}
/** When each show comes out (2026-12-26: the main app sent it and this proxy dropped it, so the page never had a schedule). A private show never goes out. */
function cleanSchedule(j) {
  const day = d => Number.isInteger(d) && d >= 1 && d <= 7;
  return (Array.isArray(j && j.schedule) ? j.schedule : []).slice(0, 20).filter(r => r && r.part && !r.private).map(r => ({ part: String(r.part).slice(0, 24), label: String(r.label || '').slice(0, 40),
    ...(day(r.day) ? { day: r.day } : {}), ...(Array.isArray(r.days) ? { days: r.days.filter(day).slice(0, 7) } : {}), ...(/^\d\d:\d\d$/.test(r.time || '') ? { time: r.time } : {}), ...(r.when ? { when: String(r.when).slice(0, 120) } : {}) }));
}
function cleanEpisodes(j) {
  const rows = Array.isArray(j && j.episodes) ? j.episodes : [];
  return rows.filter(e => e && EP_ID.test(String(e.id || '')) && Number.isFinite(Date.parse(e.at || ''))).slice(0, 120).map(e => ({
    id: e.id, title: String(e.title || '').slice(0, 120), part: String(e.part || '').slice(0, 24), label: String(e.label || '').slice(0, 40),
    seconds: Number.isFinite(+e.seconds) && +e.seconds > 0 ? Math.round(+e.seconds) : null, at: e.at,
    ...(/^[a-z0-9]{1,12}$/.test(String(e.v || '')) ? { v: e.v } : {}),                              // the audio's version: new when an episode is replaced (2026-12-28)
    ...(Array.isArray(e.chapters) ? { chapters: e.chapters.slice(0, 60).filter(c => c && Number.isFinite(+c.start)).map(c => ({ title: String(c.title || '').slice(0, 80), start: +c.start })) } : {}),
    ...(e.desc ? { desc: String(e.desc).slice(0, 600) } : {}),                                     // the episode description and its hosts (2026-12-08)
    ...(Array.isArray(e.hosts) && e.hosts.length ? { hosts: e.hosts.slice(0, 6).map(h => String(h).slice(0, 24)) } : {}),
    ...(Array.isArray(e.cast) && e.cast.length ? { cast: e.cast.slice(0, 8).map(c => ({ name: String((c && c.name) || '').slice(0, 24), role: String((c && c.role) || '').slice(0, 40), bio: String((c && c.bio) || '').slice(0, 240) })) } : {}),
    ...(e.audience ? { audience: String(e.audience).slice(0, 200) } : {}),
    ...(e.transcript ? { transcript: true } : {}),                                                 // it has a transcript with speakers to ask for (2026-12-29)
  }));
}
app.get('/api/podcast/episodes', async (_req, res) => {
  res.set('X-Robots-Tag', NOINDEX);
  try {
    const episodes = await cached('episodes', 60_000, async () => {
      const r = await upstream('episodes'); if (!r.ok) throw new Error(`upstream ${r.status}`);
      const j = await r.json();
      return { episodes: cleanEpisodes(j), shows: cleanShows(j), schedule: cleanSchedule(j) };
    });
    res.set('Cache-Control', 'public, max-age=60').json({ ok: true, shows: episodes.shows, schedule: episodes.schedule, episodes: episodes.episodes });
  } catch (e) { res.status(502).json({ ok: false, error: 'the episode list is not available right now' }); }
});

/** The upstream feed with every page / enclosure / cover address moved to this host. */
const rewriteFeed = (xml, origin) => String(xml).replace(/(url="|href="|<link>|<url>)https?:\/\/[^/"<\s]+(?=\/(?:api\/)?podcast)/g, `$1${origin}`);
app.get('/api/podcast/feed.xml', async (req, res) => {
  res.set('X-Robots-Tag', NOINDEX);
  try {
    const xml = await cached('feed', 5 * 60_000, async () => {
      const r = await upstream('feed.xml'); if (!r.ok) throw new Error(`upstream ${r.status}`);
      const t = await r.text(); if (t.length > 2_000_000 || !t.includes('<rss')) throw new Error('not a feed');
      return t;
    });
    res.set({ 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' }).send(rewriteFeed(xml, hostOrigin(req)));
  } catch (e) { res.status(502).type('text/plain').send('feed not available right now'); }
});

// The transcript with speakers of one episode (2026-12-29): who is talking and when, shown under the episode like subtitles. Only these three fields go out.
const scripts = new Map();                                   // id -> { at, cues }: at most 12, five minutes
app.get('/api/podcast/transcript/:id', async (req, res) => {
  res.set('X-Robots-Tag', NOINDEX);
  const id = String(req.params.id); if (!EP_ID.test(id)) return res.status(404).type('text/plain').send('Not found');
  try {
    let hit = scripts.get(id);
    if (!hit || Date.now() - hit.at > 5 * 60_000) {
      const r = await upstream(`transcript/${id}`);
      if (r.status === 404) { await r.arrayBuffer().catch(() => {}); return res.status(404).json({ ok: false, error: 'no transcript' }); }
      if (!r.ok) throw new Error(`upstream ${r.status}`);
      const j = await r.json();
      const cues = (Array.isArray(j && j.cues) ? j.cues : []).slice(0, 3000).filter(c => c && Number.isFinite(+c.t) && +c.t >= 0 && c.x)
        .map(c => ({ t: +c.t, s: String(c.s || '').slice(0, 24), x: String(c.x).slice(0, 400) }));
      if (!cues.length) return res.status(404).json({ ok: false, error: 'no transcript' });
      hit = { at: Date.now(), cues }; scripts.set(id, hit); while (scripts.size > 12) scripts.delete(scripts.keys().next().value);
    }
    res.set('Cache-Control', 'public, max-age=300').json({ ok: true, id, cues: hit.cues });
  } catch (e) { res.status(502).json({ ok: false, error: 'the transcript is not available right now' }); }
});

const { Readable } = require('stream');
const PASS = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control', 'etag', 'last-modified'];
app.get('/api/podcast/:file', async (req, res) => {
  const m = /^([A-Za-z0-9][A-Za-z0-9_-]{5,63})\.mp3$/.exec(req.params.file); if (!m) return res.status(404).type('text/plain').send('Not found');
  const drop = r => { try { r.body && r.body.cancel && r.body.cancel().catch(() => {}); } catch (_) { /* already closed */ } };
  try {
    const range = req.get('range');
    const r = await upstream(`${m[1]}.mp3`, { method: req.method === 'HEAD' ? 'HEAD' : 'GET', headers: range ? { Range: range } : {}, timeoutMs: 120_000 });
    if (![200, 206, 416].includes(r.status)) { drop(r); return res.status(r.status === 404 ? 404 : 502).end(); }
    res.status(r.status);
    for (const h of PASS) { const v = r.headers.get(h); if (v) res.set(h, v); }
    res.set('X-Robots-Tag', NOINDEX);
    if (req.query.download === '1') res.set('Content-Disposition', `attachment; filename="${m[1]}.mp3"`);
    if (!r.body || req.method === 'HEAD' || r.status === 416) { drop(r); return res.end(); }
    const body = Readable.fromWeb(r.body);
    body.on('error', () => res.destroy());
    res.on('close', () => body.destroy());
    body.pipe(res);
  } catch (e) { if (!res.headersSent) res.status(502).end(); else res.destroy(); }
});

// ── THE HELIX LETTER (owner 2026-12-10: "roll it out like the podcast") ─────────────────────────────────────
// The written edition of each Helix morning and evening programme. letter.html is a byte-for-byte copy of the main app's letter.html (server.test.mjs checks it), served
// with window.LETTER_API pointed at the two proxies below, which pass the main app's PUBLIC letter routes (js/jarvis/helixLetter.js there) through. Same rules as the podcast.
const LETTER_PAGE = (readFile('letter.html', 'utf8') || '').replace('<script>', "<script>window.LETTER_API='/api/letter';</script><script>");
const LETTER_ID = /^\d{4}-\d{2}-\d{2}-(morning|evening|weekly|weekahead|special-\d{4}-[a-z]{3})$/;      // every programme with a video has its issue (js/jarvis/helixLetterCore.js LETTER_PARTS)
const letterUp = p => fetch(`${MAIN_APP_URL}/api/helix/letter/public/${p}`, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
// ── READERS PER DAY (owner 2026-12-14: "add that daily count") ────────────────────────────────────────────────────────────
// Each open of /letter becomes a code: sha256(today's random salt | IP | browser), 16 hex characters. No cookie is set and no IP is kept.
// The salt and the day's codes live in KV key letter_visits_today and are REPLACED when the London day changes, so no one can be
// followed from one day to the next. What is kept is one count per day in letter_visits_daily { 'YYYY-MM-DD': { readers, opens } },
// read by the main app's owner-only /api/helix/letter/visitors. Link previews and bots are not counted.
const crypto = require('crypto');
const VIS_TODAY = 'letter_visits_today', VIS_DAILY = 'letter_visits_daily', VIS_KEEP = 400;
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|skype|slack|curl|wget|python|node-fetch|axios|okhttp|go-http|headless|lighthouse|monitor|uptime|pingdom/i;
const londonDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d);
const vis = { today: null, daily: null, loaded: null, timer: null };
function visLoad() {
  if (!vis.loaded) vis.loaded = (async () => {
    if (!CF_OK) { vis.daily = {}; return; }
    try { const t = JSON.parse((await kvGet(VIS_TODAY)) || 'null'); if (t && t.salt && t.day) vis.today = { day: t.day, salt: t.salt, ids: new Set(t.ids || []), opens: +t.opens || 0 }; } catch (e) { console.error('[letter visits] today:', e.message); }
    try { vis.daily = JSON.parse((await kvGet(VIS_DAILY)) || '{}') || {}; } catch (e) { console.error('[letter visits] daily:', e.message); vis.daily = null; }   // null: never write over a map we could not read
  })();
  return vis.loaded;
}
async function visFlush() {
  vis.timer = null; const t = vis.today; if (!t || !CF_OK) return;
  try {
    await kvPut(VIS_TODAY, JSON.stringify({ day: t.day, salt: t.salt, ids: [...t.ids], opens: t.opens }));
    if (vis.daily === null) { try { vis.daily = JSON.parse((await kvGet(VIS_DAILY)) || '{}') || {}; } catch { return; } }
    vis.daily[t.day] = { readers: t.ids.size, opens: t.opens };
    const keys = Object.keys(vis.daily).sort(); for (const k of keys.slice(0, Math.max(0, keys.length - VIS_KEEP))) delete vis.daily[k];
    await kvPut(VIS_DAILY, JSON.stringify(vis.daily));
  } catch (e) { console.error('[letter visits] flush:', e.message); }
}
async function countReader(req) {
  const ua = String(req.get('user-agent') || ''); if (!ua || BOT_UA.test(ua)) return;
  await visLoad();
  const day = londonDay();
  if (!vis.today || vis.today.day !== day) {
    if (vis.today && vis.daily) vis.daily[vis.today.day] = { readers: vis.today.ids.size, opens: vis.today.opens };   // the day just ended, final figure
    vis.today = { day, salt: crypto.randomBytes(16).toString('hex'), ids: new Set(), opens: 0 };                     // yesterday's salt and codes are gone
  }
  const ip = String(req.get('x-forwarded-for') || '').split(',')[0].trim() || req.socket?.remoteAddress || '';
  vis.today.ids.add(crypto.createHash('sha256').update(`${vis.today.salt}|${ip}|${ua}`).digest('hex').slice(0, 16));
  vis.today.opens += 1;
  if (!vis.timer) { vis.timer = setTimeout(visFlush, 20_000); vis.timer.unref?.(); }
}
app.get(['/letter', '/letter/'], (req, res) => {
  if (!LETTER_PAGE) return res.status(500).type('text/plain').send('letter.html not bundled with this deploy');
  countReader(req).catch(() => {});
  res.set({ 'X-Robots-Tag': NOINDEX, 'Content-Security-Policy': LETTER_CSP, 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }).type('html').send(LETTER_PAGE);
});
app.get('/api/letter/:id', async (req, res) => {
  res.set('X-Robots-Tag', NOINDEX);
  const id = String(req.params.id || ''); if (id !== 'index' && !LETTER_ID.test(id)) return res.status(404).json({ ok: false, error: 'not found' });
  try {
    const j = await cached(`letter:${id}`, id === 'index' ? 60_000 : 5 * 60_000, async () => {
      const r = await letterUp(id); if (r.status === 404) return { ok: false, error: 'no such edition', status: 404 };
      if (!r.ok) throw new Error(`upstream ${r.status}`);
      const t = await r.text(); if (t.length > 1_500_000) throw new Error('too large');
      return JSON.parse(t);
    });
    if (cache.size > 30) cache.delete(cache.keys().next().value);
    res.status(j.status === 404 ? 404 : 200).set('Cache-Control', 'public, max-age=60').json(j);
  } catch (e) { cache.delete(`letter:${id}`); res.status(502).json({ ok: false, error: 'the letter is not available right now' }); }
});

// Everything else is invisible.
app.use((_req, res) => res.status(404).type('text/plain').send('Not found'));

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => console.log(
    `[cog-standalone] COG replay on :${PORT} — page ${PAGE.length > 0 ? 'loaded' : 'MISSING'}, podcast ${PODCAST_PAGE ? 'loaded' : 'MISSING'}, letter ${LETTER_PAGE ? 'loaded' : 'MISSING'} (main app ${MAIN_APP_URL}), CF KV ${CF_OK ? 'configured' : 'MISSING'}, OANDA ${process.env.OANDA_KEY ? 'configured' : 'MISSING'}`
  ));
  // a deploy stops this process: write the readers counted since the last flush first (at most 5 s), then exit
  process.once('SIGTERM', () => { if (vis.timer) clearTimeout(vis.timer); Promise.race([visFlush(), new Promise(r => setTimeout(r, 5000))]).finally(() => process.exit(0)); });
}
module.exports = { app, rewriteFeed, cleanEpisodes, LETTER_PAGE, readersToday: () => (vis.today ? { day: vis.today.day, readers: vis.today.ids.size, opens: vis.today.opens } : null) };

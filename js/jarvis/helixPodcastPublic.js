// js/jarvis/helixPodcastPublic.js: the PUBLIC, read-only half of the H.E.L.I.X. podcast (2026-11-28). The public player lives on the standalone site
// (cog-standalone/podcast.html, its own Railway service), which proxies these routes so a listener never needs this domain. It is shared with a small group of
// friends: not commercial, not for discovery (noindex everywhere, itunes:block in the feed, no analytics).
//
//   GET  /api/helix/podcast/public/episodes   no auth: the public episodes [{ id, title, part, label, seconds, at, chapters?, desc?, hosts? }], newest first (cached 60 s)
//   GET  /api/helix/podcast/public/<id>.mp3   no auth: one public episode's MP3 (HTTP Range: 206 / 416; Cache-Control public)
//   GET  /api/helix/podcast/public/transcript/<id>   no auth: a public episode's transcript with speakers { cues: [{ t, s, x }] } when it has one (2026-12-29)
//   GET  /api/helix/podcast/public/feed.xml   no auth: the public RSS feed (Apple Podcasts, Pocket Casts); enclosures point at the STANDALONE site's MP3 path
//   POST /api/helix/podcast/hide { id, hidden?: false }  owner only: take an episode off (or back onto) the public list (R2 helix/podcast/hidden.json)
//
// PUBLIC = the real two-voice show only (parts podcast-weekly, podcast-flash, podcast-daily), MINUS the ids in helix/podcast/hidden.json and
// helix/media/hidden.json. No video soundtrack (morning / evening / weekly / weekahead / special) is ever public, even if one is in the index. The private feed key is never
// read or printed here. Description and education only: titles, lengths, dates and chapter names; no P&L, no trade calls.
import { readForWrite } from './readForWrite.js';
import { PARTS } from './helixBroadcastCore.js';
import { byteRange } from './helixMediaCore.js';

export const PUBLIC_PARTS = ['podcast-weekly', 'podcast-flash', 'podcast-daily', 'podcast-profile', 'podcast-howitworks', 'podcast-teardown', 'podcast-lesson', 'podcast-preview'];       // the real shows ONLY, never a video soundtrack; never 'podcast-diary' (private: C.OG material and research numbers)
export const PART_LABEL = { 'podcast-weekly': 'Weekly deep-dive', 'podcast-flash': 'Release flash', 'podcast-daily': 'Daily', 'podcast-profile': 'Market Profiles', 'podcast-howitworks': 'How It Works', 'podcast-teardown': 'Paper Teardown', 'podcast-lesson': 'Lesson companion', 'podcast-preview': 'Release preview' };
// The people and each show's line-up (owner 2026-12-08: "each podcast show will have different people"). ONE place: the player shows it, and the script writer reads
// SHOWS[part].hosts for who speaks. An episode's own hosts (the voices actually heard, sent on upload) win over the show's line-up.
export const PEOPLE = {
  Sophie: { role: 'Host', bio: 'Steers the conversation and asks the question a newcomer would, so every hard idea is explained in plain words before the show moves on.' },
  Tom: { role: 'Quant and mathematician', bio: 'Measures things in the data and always gives the sample size, the period and how sure we can be. Explains the maths (volatility, correlation, the options Greeks) without the jargon.' },
  Hannah: { role: 'Macro strategist', bio: "Central banks, interest rates, bonds and the dollar, and the history that explains today's market." },
  Graham: { role: 'Sceptic and risk manager', bio: 'Asks "how do you know?" and grades every claim out of ten. Every fact has to earn its place by linking back to trading.' },
};
export const SHOWS = {
  'podcast-weekly': { line: 'The week in markets: what moved, why, and what the numbers say about it.', for: 'Anyone who follows or trades markets and wants the week explained.', hosts: ['Sophie', 'Tom', 'Hannah', 'Graham'] },
  'podcast-flash': { line: 'A short take soon after a big release or central bank decision: what came out, what was expected, and how markets reacted.', for: 'Traders who missed the release and want the facts in five minutes.', hosts: ['Sophie', 'Hannah', 'Tom'] },
  'podcast-profile': { line: 'One market at a time: its history, what drives it, where it trades, and measured facts from our own data.', for: 'Traders and quants who want to know one market properly.', hosts: ['Sophie', 'Tom', 'Hannah', 'Graham'] },
  'podcast-howitworks': { line: 'One market mechanism explained from the ground up, such as options gamma, delta hedging or a futures roll.', for: 'Anyone learning: no maths needed to follow it.', hosts: ['Sophie', 'Tom'] },
  'podcast-teardown': { line: 'One research paper taken apart: what it claims, how it was tested, and whether it holds up.', for: 'Quants and curious traders who want to judge research for themselves.', hosts: ['Sophie', 'Tom', 'Graham'] },
  'podcast-lesson': { line: 'The audio companion to a Theory Lab lesson: the same idea, talked through.', for: 'People working through the Theory Lab lessons.', hosts: ['Sophie', 'Tom'] },
  'podcast-preview': { line: 'The night before a big release: what is due, why it matters, how the last few came in and what is priced. Never which way.', for: 'Anyone who wants to know what to listen for tomorrow.', hosts: ['Sophie', 'Hannah', 'Tom'] },
  'podcast-daily': { line: 'The day in markets (retired 6 Dec 2026). Two narrator voices.', hosts: [] },
};
// The release schedule: when each show comes out (London time), the laptop's scheduled tasks in jarvis_broadcast/setup_tasks.ps1. Series and time only, never
// the episodes ahead (owner 2026-12-13). `day` 1 = Monday .. 7 = Sunday; `days` for a show that can run on several evenings; `when` for one with no fixed time.
// A change to a laptop task changes this list in the same commit.
export const SCHEDULE = [
  { part: 'podcast-profile', day: 1, time: '19:30' },
  { part: 'podcast-howitworks', day: 2, time: '18:30' },
  { part: 'podcast-diary', day: 3, time: '19:30', private: true },
  { part: 'podcast-teardown', day: 4, time: '18:30' },
  { part: 'podcast-lesson', day: 6, time: '10:00' },
  { part: 'podcast-weekly', day: 7, time: '18:50' },
  { part: 'podcast-preview', days: [7, 1, 2, 3, 4], time: '17:45', when: 'only when a big release is due the next day' },
  { part: 'podcast-flash', when: 'soon after a big release or central bank decision' },
];
const LABEL_ALL = { ...PART_LABEL, 'podcast-diary': 'Research diary' };
/**
 * The page a Telegram note opens for an episode: the friends' player, or for a private show (the research diary) the owner's desk terminal, Media tab, on that episode.
 * The id travels in the query, not the hash, so it survives the login redirect.
 */
export const episodePage = (ep, { publicBase = DEFAULT_PUBLIC_BASE, site }) => (PUBLIC_PARTS.includes(ep.part)
  ? `${String(publicBase).replace(/\/+$/, '')}/podcast?ep=${encodeURIComponent(ep.id)}` : `${site}/desk-terminal.html?ep=${encodeURIComponent(ep.id)}#media`);
/** The schedule for a page: the public one leaves out private shows; the owner's (withPrivate) keeps them, marked. */
export const podcastSchedule = ({ withPrivate = false } = {}) => SCHEDULE.filter(r => withPrivate || !r.private)
  .map(r => ({ part: r.part, label: LABEL_ALL[r.part] || r.part, ...(r.day ? { day: r.day } : {}), ...(r.days ? { days: r.days } : {}), ...(r.time ? { time: r.time } : {}), ...(r.when ? { when: r.when } : {}), ...(r.private ? { private: true } : {}) }));
/** The public show list for the player: label, one line, and the line-up with roles. */
export const publicShows = () => PUBLIC_PARTS.filter(p => SHOWS[p]).map(p => ({ part: p, label: PART_LABEL[p], line: SHOWS[p].line, ...(SHOWS[p].for ? { for: SHOWS[p].for } : {}),
  hosts: SHOWS[p].hosts.filter(n => PEOPLE[n]).map(n => ({ name: n, role: PEOPLE[n].role, bio: PEOPLE[n].bio })) }));
export const PODCAST_HIDDEN_KEY = 'helix/podcast/hidden.json';
export const MEDIA_HIDDEN_KEY = 'helix/media/hidden.json';
export const INDEX_KEY = 'helix/podcast/index.json';
export const SHOW_TITLE = 'H.E.L.I.X. Briefings';
export const SHOW_LINE = 'Informative, analysis-driven briefings on markets, economics and the news — explained for people learning. Description only: not advice.';
export const DEFAULT_PUBLIC_BASE = 'https://coghostorical-volitility-production.up.railway.app';
const EP_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{5,63}$/;
const LIST_TTL = 60_000, MP3_TTL = 10 * 60_000, MP3_SLOTS = 4, MP3_BYTES = 48 * 1024 * 1024;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const plain = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const hostsOf = v => { const a = (Array.isArray(v) ? v : []).map(x => plain(x, 24)).filter(Boolean).slice(0, 6); return a.length ? a : null; };
/** Who is on an episode, with role and one line each: the episode's own cast (guests, research-lab agents) as sent, else its host names filled in from PEOPLE. */
const castOf = e => {
  const own = Array.isArray(e.cast) ? e.cast.filter(x => x && plain(x.name, 24)).slice(0, 8).map(x => {
    const n = plain(x.name, 24), p = PEOPLE[n];
    return { name: n, role: plain(x.role, 40) || p?.role || '', bio: plain(x.bio, 240) || p?.bio || '' };
  }) : [];
  if (own.length) return own;
  const h = (hostsOf(e.hosts) ?? []).filter(n => PEOPLE[n]).map(n => ({ name: n, role: PEOPLE[n].role, bio: PEOPLE[n].bio }));
  return h.length ? h : null;
};
const secsOf = v => { const s = Number(v); return Number.isFinite(s) && s > 0 && s < 4 * 3600 ? Math.round(s) : null; };

/** Ids from a hidden list as stored ({ ids } or a bare array): any episode-shaped id (a media id 'pod-<id>' also hides <id>). */
export function readHiddenIds(raw) {
  const a = Array.isArray(raw?.ids) ? raw.ids : Array.isArray(raw) ? raw : [];
  const out = new Set();
  for (const x of a) { const s = String(x ?? '').trim(); if (!EP_ID.test(s)) continue; out.add(s); if (s.startsWith('pod-')) out.add(s.slice(4)); }
  return out;
}

/** The public rows from the R2 index: public parts only, hidden ids out, sane rows only, newest first, at most 120. */
export function publicEpisodes(episodes, hidden = new Set()) {
  return (Array.isArray(episodes) ? episodes : [])
    .filter(e => e && EP_ID.test(String(e.id ?? '')) && PUBLIC_PARTS.includes(e.part) && Number.isFinite(Date.parse(e.at ?? '')) && !hidden.has(e.id))
    .map(e => {
      const chapters = Array.isArray(e.chapters) ? e.chapters.filter(c => c && plain(c.title, 80) && Number.isFinite(+c.start) && +c.start >= 0).slice(0, 60)
        .map(c => ({ title: plain(c.title, 80), start: Math.round(+c.start * 10) / 10 })) : [];
      return { id: e.id, title: plain(e.title, 120) || `${SHOW_TITLE} · ${PART_LABEL[e.part]}`, part: e.part, label: PART_LABEL[e.part], seconds: secsOf(e.seconds), at: new Date(Date.parse(e.at)).toISOString(), v: (Date.parse(e.rev ?? e.at) || 0).toString(36),      // v: the audio's version, new on a replace (2026-12-28)
        ...(+e.bytes > 0 ? { bytes: +e.bytes } : {}), ...(chapters.length ? { chapters } : {}),
        ...(plain(e.desc, 600) ? { desc: plain(e.desc, 600) } : {}), ...(hostsOf(e.hosts) ? { hosts: hostsOf(e.hosts) } : {}),
        ...(castOf(e) ? { cast: castOf(e) } : {}), ...(plain(e.audience, 200) ? { audience: plain(e.audience, 200) } : {}), ...(+e.transcript > 0 ? { transcript: true } : {}) };
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 120);
}

const hms = s => { const t = Math.max(0, Math.round(+s || 0)); return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const itemText = e => `${e.desc ? `${e.desc} ` : `${PART_LABEL[e.part]}: written for the ear, on what happened in markets and why. `}${e.cast ? `With ${e.cast.map(c => (c.role ? `${c.name} (${c.role.toLowerCase()})` : c.name)).join(', ')}. ` : e.hosts ? `With ${e.hosts.join(', ')}. ` : ''}${e.audience ? `For: ${e.audience} ` : ''}Description and education only. Not a forecast, not advice, not a trade.`;

/** The PUBLIC RSS feed. site = the standalone site's origin (enclosures at <site>/api/podcast/<id>.mp3, the page at <site>/podcast). Shared with a small group of
 * friends, not for discovery: itunes:block keeps it out of every directory (subscribing by pasting the URL still works). */
export function publicRss(rows, site = DEFAULT_PUBLIC_BASE) {
  const s = String(site).replace(/\/+$/, '');
  const items = rows.map(e => `<item><title>${esc(e.title)}</title><guid isPermaLink="false">helix-${esc(e.id)}</guid><link>${esc(`${s}/podcast?ep=${encodeURIComponent(e.id)}`)}</link>`
    + `<pubDate>${new Date(e.at).toUTCString()}</pubDate><enclosure url="${esc(`${s}/api/podcast/${e.id}.mp3${e.v ? `?v=${e.v}` : ''}`)}" length="${+e.bytes || 0}" type="audio/mpeg"/>`
    + `${e.seconds ? `<itunes:duration>${hms(e.seconds)}</itunes:duration>` : ''}<itunes:episodeType>full</itunes:episodeType><description>${esc(itemText(e))}</description></item>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom"><channel>`
    + `<title>${esc(SHOW_TITLE)}</title><link>${esc(`${s}/podcast`)}</link><atom:link href="${esc(`${s}/api/podcast/feed.xml`)}" rel="self" type="application/rss+xml"/>`
    + `<language>en-gb</language><description>${esc(SHOW_LINE)}</description><itunes:summary>${esc(SHOW_LINE)}</itunes:summary><itunes:author>H.E.L.I.X.</itunes:author>`
    + `<itunes:image href="${esc(`${s}/podcast/cover.png`)}"/><image><url>${esc(`${s}/podcast/cover.png`)}</url><title>${esc(SHOW_TITLE)}</title><link>${esc(`${s}/podcast`)}</link></image>`
    + '<itunes:category text="Education"/><itunes:category text="Business"><itunes:category text="Investing"/></itunes:category><itunes:block>Yes</itunes:block><itunes:explicit>false</itunes:explicit><itunes:type>episodic</itunes:type>'
    + `${items}</channel></rss>\n`;
}

export async function mount(app, deps) {
  const { express, r2 } = deps;
  const r2On = () => !!r2?.configured?.();
  const site = () => String(process.env.HELIX_PODCAST_PUBLIC_BASE || DEFAULT_PUBLIC_BASE).replace(/\/+$/, '');
  let list = null, building = null;                                   // single slot, one build in flight
  async function rows() {
    if (list && Date.now() - list.at < LIST_TTL) return list.rows;
    if (!building) building = (async () => {
      const [idx, h1, h2] = await Promise.all([INDEX_KEY, PODCAST_HIDDEN_KEY, MEDIA_HIDDEN_KEY].map(k => readForWrite(r2, k)));      // a hidden list that cannot be read must never read as "nothing is hidden"
      const hidden = new Set([...readHiddenIds(h1), ...readHiddenIds(h2)]);
      list = { at: Date.now(), rows: publicEpisodes(idx?.episodes, hidden) };
      return list.rows;
    })().finally(() => { building = null; });
    return building;
  }
  const mp3s = new Map();                                             // id -> { at, buf }: at most MP3_SLOTS entries and MP3_BYTES in all
  async function mp3(id, v = '') {
    const key = `${id}|${v}`;                                          // keyed by version: a replaced episode is read afresh, never served from the old copy (2026-12-28)
    const hit = mp3s.get(key); if (hit && Date.now() - hit.at < MP3_TTL) { mp3s.delete(key); mp3s.set(key, hit); return hit.buf; }
    const buf = await r2.getBuffer(`helix/podcast/${id}.mp3`); if (!buf) return null;
    mp3s.set(key, { at: Date.now(), buf });
    let total = 0; for (const v of mp3s.values()) total += v.buf.length;
    while (mp3s.size > MP3_SLOTS || (total > MP3_BYTES && mp3s.size > 1)) { const k = mp3s.keys().next().value; total -= mp3s.get(k).buf.length; mp3s.delete(k); }
    return buf;
  }

  app.get('/api/helix/podcast/public/episodes', async (_req, res) => {
    if (!r2On()) return res.status(503).json({ ok: false, error: 'storage not configured' });
    try {
      const r = await rows();
      res.set({ 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': 'noindex, nofollow' }).json({ ok: true, show: { title: SHOW_TITLE, description: SHOW_LINE }, shows: publicShows(), schedule: podcastSchedule(), episodes: r });
    } catch (e) { res.status(500).json({ ok: false, error: 'could not read the episode list' }); }
  });

  app.get('/api/helix/podcast/public/feed.xml', async (_req, res) => {
    if (!r2On()) return res.status(503).end();
    try {
      res.set({ 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex, nofollow' }).send(publicRss(await rows(), site()));
    } catch (e) { res.status(500).end(); }
  });

  // The transcript with speakers of one PUBLIC episode that has one (the row's mark, set when the laptop sent it): { ok, id, cues: [{ t, s, x }] }. Never a private show's.
  const scripts = new Map();                                          // id -> { at, j }: at most 8, ten minutes
  app.get('/api/helix/podcast/public/transcript/:id', async (req, res) => {
    const id = String(req.params.id); if (!EP_ID.test(id)) return res.status(404).end();
    if (!r2On()) return res.status(503).end();
    try {
      if (!(await rows()).some(e => e.id === id && e.transcript)) return res.status(404).json({ ok: false, error: 'no transcript' });
      let hit = scripts.get(id);
      if (!hit || Date.now() - hit.at > MP3_TTL) {
        const j = await r2.getJSON(`helix/podcast/transcript/${id}.json`).catch(() => null);
        if (!Array.isArray(j?.cues) || !j.cues.length) return res.status(404).json({ ok: false, error: 'no transcript' });
        hit = { at: Date.now(), j: { ok: true, id, cues: j.cues.map(c => ({ t: +c.t, s: plain(c.s, 24), x: plain(c.x, 400) })) } };
        scripts.set(id, hit); while (scripts.size > 8) scripts.delete(scripts.keys().next().value);
      }
      res.set({ 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex, nofollow' }).json(hit.j);
    } catch (e) { res.status(500).json({ ok: false, error: 'could not read the transcript' }); }
  });

  app.get('/api/helix/podcast/public/:file', async (req, res) => {
    const m = /^([A-Za-z0-9][A-Za-z0-9_-]{5,63})\.mp3$/.exec(req.params.file); if (!m) return res.status(404).end();
    if (!r2On()) return res.status(503).end();
    try {
      const row = (await rows()).find(e => e.id === m[1]); if (!row) return res.status(404).end();      // only an episode on the public list, never a private soundtrack
      const buf = await mp3(m[1], row.v); if (!buf) return res.status(404).end();
      res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=86400', 'Accept-Ranges': 'bytes', 'X-Robots-Tag': 'noindex, nofollow' });
      const rg = byteRange(req.get('range'), buf.length);
      if (rg?.unsatisfiable) return res.status(416).set('Content-Range', `bytes */${buf.length}`).end();
      if (rg) return res.status(206).set('Content-Range', `bytes ${rg.start}-${rg.end}/${buf.length}`).send(buf.subarray(rg.start, rg.end + 1));
      res.send(buf);
    } catch (e) { res.status(500).end(); }
  });

  app.post('/api/helix/podcast/hide', express.json({ limit: '8kb' }), deps.ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!r2On()) return res.status(503).json({ ok: false, error: 'R2 is not configured on the server' });
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : [req.body?.id]).map(x => String(x ?? '').trim()).filter(x => EP_ID.test(x)).slice(0, 50);
    if (!ids.length) return res.status(400).json({ ok: false, error: 'id (or ids) must be episode ids' });
    try {
      const cur = readHiddenIds(await readForWrite(r2, PODCAST_HIDDEN_KEY));
      for (const id of ids) { if (req.body?.hidden === false) cur.delete(id); else cur.add(id); }
      await r2.putJSON(PODCAST_HIDDEN_KEY, { v: 1, updatedAt: new Date().toISOString(), ids: [...cur] });
      list = null; for (const id of ids) { mp3s.delete(id); scripts.delete(id); }
      res.json({ ok: true, hidden: [...cur] });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
}
// PARTS is imported so a renamed part fails loudly here rather than silently dropping off the public list
for (const p of PUBLIC_PARTS) if (!PARTS[p]) throw new Error(`helixPodcastPublic: unknown part ${p}`);

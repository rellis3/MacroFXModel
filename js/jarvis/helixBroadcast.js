// js/jarvis/helixBroadcast.js: the server end of the H.E.L.I.X. broadcasts (the laptop records and uploads them; jarvis_broadcast/record_broadcast.py).
// Telegram goes from HERE, never from the laptop: after each upload the laptop tells this server, which sends the owner one note (sender helixBroadcast, ⚙ Alerts).
//
//   POST /api/helix/broadcast-published  { videoId, title, part, seconds?, format?, releaseKey? }  -> the "is up" note, once per video id; listed for Helix
//   POST /api/helix/preview-video?caption=  (video/mp4 body) -> the owner's own Telegram chat, a programme not yet published (owner token only)
//   POST /api/helix/broadcast-failed     { part, error }                                          -> a short failure note (at most FAIL_CAP a day)
//   GET  /api/helix/broadcasts           owner only: the last published videos and podcast episodes, and the podcast feed's address
//   GET  /api/helix/special-due          the rank-3 release (payrolls, CPI, a rate decision) printed 30-80 minutes ago that has no special yet, or none (read-only)
//   POST /api/helix/podcast/episode?id=&title=&part=&seconds=  (audio/mpeg body) -> R2 helix/podcast/<id>.mp3, the feed, and the note. The push secret when set.
//        A podcast-weekly upload also marks its forward items (R2 helix/podcast/forward/<id>.json) PUBLISHED, so next week's look-back reads them; an optional `forward`
//        query (the script's { builtAt, items } as JSON, the laptop passes it) is stored there first (js/jarvis/helixPodcastLookback.js cleanForward).
//   GET  /api/helix/podcast/<feedKey>/feed.xml | /<id>.mp3     the private podcast feed (an obscure address, not listed anywhere)
//        (the PUBLIC list, feed and MP3s are js/jarvis/helixPodcastPublic.js: /api/helix/podcast/public/..., a subset of episodes, never this key)
//   GET  /api/helix/weekly-digest?week=YYYY-MM-DD[&format=text|json]  owner only: the WRITTEN weekly digest (a printable page; js/jarvis/helixDigestCore.js), read-only.
//        Its link goes in the Friday weekly recap's Telegram note.
//
// AUTH (the laptop has no login cookie): the platform's laptop-push convention, the X-Auth-Token header against KV_WRITE_SECRET, the same variable /api/kv/set and the
// footprint pushes use (read from the same env var on both sides). With KV_WRITE_SECRET set, every write here needs it. Without it, the two note routes stay usable but
// bounded (a valid YouTube id, the link built here, deduped, capped per day); the podcast upload is open but bounded too (an MP3 body, deduped, 6 episodes a day).
// Description only: the notes say a video is up or a run failed, nothing else.
import { readForWrite } from './readForWrite.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import { KV_KEY, readStore, addItem, addFailure, validatePublished, validateFailed, publishedText, failedText, specialsDue, validateEpisode, podcastRss, readTranscript } from './helixBroadcastCore.js';
import { DEFAULT_PUBLIC_BASE, episodePage } from './helixPodcastPublic.js';
import { weekDates, buildDigest, digestText, digestHtml } from './helixDigestCore.js';
import { factsPrompt, correctFields, correctionNote, consistencyRecord } from './helixConsistency.js';
import { weeklyPack, WEEKLY_SYSTEM, weeklyPrompt, applyWeekly, WEEKLY_VERSION } from './helixWeeklyEditorCore.js';
import { byteRange, ARCHIVE_KEY, HIDDEN_KEY, readArchive, readHidden } from './helixMediaCore.js';
import { cleanForward, R2_FORWARD } from './helixPodcastLookback.js';
import { markTaught, TAUGHT_KEY, TAUGHT_PENDING } from './helixPodcastCore.js';

const R2_PREFIX = 'helix/podcast/';
const origin = req => { const h = String(req.get('host') ?? ''); return `${/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(h) ? 'http' : 'https'}://${h}`; };      // Railway terminates TLS in front of us
const LONDON_HOUR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' });      // one formatter at load (never per call: the 22 Nov memory fault)
const isoOf = ms => new Date(ms).toISOString().slice(0, 10);
const londonDay = (deps, ms = Date.now()) => (deps.londonDate ? deps.londonDate(ms) : new Date(ms).toISOString().slice(0, 10));

/** An MP3 body: an ID3 tag or an MPEG audio frame sync at the start. */
export const isMp3 = b => !!b && b.length > 4 && ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0));
export const OPEN_PODCAST_DAY = 10;      // the video soundtracks (morning, evening, a special or two) plus the audio-first daily and flashes

/** The push secret check: true when the header matches KV_WRITE_SECRET, or when no secret is configured and `open` is allowed. */
export function pushOk(header, secret, open) {
  if (!secret) return !!open;
  const a = Buffer.from(String(header ?? '')), b = Buffer.from(String(secret));
  return a.length === b.length && timingSafeEqual(a, b);
}
/** The podcast feed's private path segment: HELIX_PODCAST_KEY, else derived from the push secret; null (feed off) with neither. */
export function feedKey(env = process.env) {
  const k = String(env.HELIX_PODCAST_KEY ?? '').trim(); if (/^[A-Za-z0-9_-]{16,80}$/.test(k)) return k;
  const s = String(env.KV_WRITE_SECRET ?? '').trim(); return s ? createHash('sha256').update(`helix-podcast|${s}`).digest('hex').slice(0, 32) : null;
}

/** A published weekly's forward items: the upload's own `forward` metadata when valid, else what the script route stored; either way marked published. */
export async function markTaughtPublished(r2, id) {
  const p = await r2.getJSON(`${TAUGHT_PENDING}${id}.json`).catch(() => null);
  if (!Array.isArray(p?.terms) || !p.terms.length) return false;
  const cur = (await readForWrite(r2, TAUGHT_KEY)) ?? {};
  await r2.putJSON(TAUGHT_KEY, { terms: markTaught(cur.terms, p.terms, String(id).slice(0, 10)), at: new Date().toISOString() });
  return true;
}
export async function markForwardPublished(r2, id, forwardParam = null) {
  const key = `${R2_FORWARD}${id}.json`;
  let fw = null;
  if (forwardParam && String(forwardParam).length <= 12000) { try { fw = cleanForward({ ...JSON.parse(String(forwardParam)), episodeId: id }); } catch { fw = null; } }
  if (!fw?.items?.length) { const old = await r2.getJSON(key).catch(() => null); fw = old ? cleanForward({ ...old, episodeId: id }) : null; }
  if (!fw?.items?.length) return false;
  await r2.putJSON(key, { ...fw, published: true });
  return true;
}

export async function mount(app, deps) {
  const { express, kv } = deps;
  const secret = () => String(process.env.KV_WRITE_SECRET ?? '');
  // owner-only actions (replace an episode, resend a note): a token matching KV_WRITE_SECRET or HELIX_PODCAST_SECRET (the podcast routes' own check), never open
  // (6 Dec 2026: production has no KV_WRITE_SECRET, so a replace gated on it alone was silently refused)
  const ownerToken = tok => [process.env.KV_WRITE_SECRET, process.env.HELIX_PODCAST_SECRET].some(x => String(x ?? '').length >= 12 && pushOk(String(tok ?? ''), String(x), false));
  let chain = Promise.resolve();                                // one KV read-modify-write at a time
  const update = fn => (chain = chain.then(async () => { const s = readStore(await kv.get(KV_KEY)); const r = await fn(s); if (r?.store) await kv.put(KV_KEY, JSON.stringify(r.store)); return r; }));
  const send = async text => { try { return !!(await deps.tgSendAs?.('helixBroadcast', text)); } catch (e) { console.warn('[helixBroadcast] telegram:', e.message); return false; } };

  app.post('/api/helix/broadcast-published', express.json({ limit: '8kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!pushOk(req.get('X-Auth-Token'), secret(), true)) return res.status(401).json({ ok: false, error: 'X-Auth-Token required' });
    const v = validatePublished(req.body); if (!v.ok) return res.status(400).json(v);
    try {
      const r = await update(s => addItem(s, v.item, londonDay(deps)));
      // the Friday weekly recap's note carries the written digest's link (owner-only page; the week is the recap's own London date)
      const digest = v.item.part === 'weekly' ? `${origin(req)}/api/helix/weekly-digest?week=${londonDay(deps)}` : null;
      // a note Telegram refused is marked unsent and sent again when the laptop repeats the call (6 Dec 2026: the week-ahead note never arrived and nothing said so);
      // body.resend asks again for a note already marked sent (owner-auth only)
      const id = v.item.id, fresh = !r.duplicate && !r.capped;
      const again = r.duplicate && ((r.store?.items ?? []).some(x => x.id === id && x.unsent) || (req.body?.resend === true && ownerToken(req.get('X-Auth-Token'))));
      // THE HELIX LETTER (owner 2026-12-11: "a link sent to Telegram ... helix videos and podcasts sent to"): the morning and evening notes carry the written edition's link on
      // the friends' site (the edition is written at air time, before the upload, so it is there when this note goes)
      // the week-ahead issue is built now, from the Sunday video's own block, so the note can carry it (owner 2026-12-13: every video has its issue); 45 s at most
      let aheadOk = false;
      if (v.item.part === 'weekahead' && (fresh || again) && deps.letterWeekAhead) {
        try { const L = await Promise.race([deps.letterWeekAhead({ sun: londonDay(deps) }), new Promise(r => setTimeout(() => r({ ok: false, error: 'still building after 45 s' }), 45_000).unref?.())]); aheadOk = !!L?.ok; if (!L?.ok) console.warn(`[helixBroadcast] week-ahead letter issue not built: ${L?.error}`); }
        catch (err) { console.warn('[helixBroadcast] week-ahead letter issue:', err.message); }
      }
      // a release special's issue (owner 2026-12-13): built now, from the same release snapshot the special spoke, with the video already known; 45 s at most
      let specialId = null;
      if (v.item.part === 'special' && v.item.releaseKey && (fresh || again) && deps.letterSpecial) {
        try { const L = await Promise.race([deps.letterSpecial({ releaseKey: v.item.releaseKey, video: { id: v.item.id, title: v.item.title, seconds: v.item.seconds }, title: v.item.title }), new Promise(r => setTimeout(() => r({ ok: false, error: 'still building after 45 s' }), 45_000).unref?.())]); specialId = L?.ok ? L.id : null; if (!L?.ok) console.warn(`[helixBroadcast] special letter issue not built: ${L?.error}`); }
        catch (err) { console.warn('[helixBroadcast] special letter issue:', err.message); }
      }
      const pubBase = String(process.env.HELIX_PODCAST_PUBLIC_BASE || DEFAULT_PUBLIC_BASE).replace(/\/+$/, '');
      const letter = ['morning', 'evening', 'weekly'].includes(v.item.part) || aheadOk ? `${pubBase}/letter?id=${londonDay(deps)}-${v.item.part}` : specialId ? `${pubBase}/letter?id=${specialId}` : null;      // the weekly too (2026-12-12): the friends' magazine, not the owner-only digest
      const sent = fresh || again ? await send(publishedText(v.item) + (digest ? `\nWritten digest (prints to PDF): ${digest}` : '') + (letter ? `\nThe Helix Letter (read it): ${letter}` : '')) : false;
      if (fresh || again) {
        if (!sent) console.warn(`[helixBroadcast] Telegram note NOT sent for ${v.item.part} ${id} (marked unsent; the next notify call retries it)`);
        await update(s => { const it = s.items.find(x => x.id === id); if (!it || !!it.unsent === !sent) return { store: null }; if (sent) delete it.unsent; else it.unsent = true; return { store: s }; });
      }
      res.json({ ok: true, duplicate: r.duplicate, capped: r.capped, sent, resent: !!again, url: v.item.url, digest, letter });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // POST /api/helix/preview-video?caption=  (video/mp4 body, under 49 MB): a programme NOT published yet, sent to the owner's own Telegram chat to look at first
  // (owner 2026-12-10: "send me the video when it's done via telegram"). Owner token only (KV_WRITE_SECRET or HELIX_PODCAST_SECRET), never open; one try.
  app.post('/api/helix/preview-video', express.raw({ type: ['video/mp4', 'application/octet-stream'], limit: '49mb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!ownerToken(req.get('X-Auth-Token'))) return res.status(401).json({ ok: false, error: 'owner token required' });
    const buf = Buffer.isBuffer(req.body) ? req.body : null;
    if (!buf || buf.length < 1000 || buf.toString('latin1', 4, 8) !== 'ftyp') return res.status(400).json({ ok: false, error: 'need an MP4 body' });
    try {
      const r = await deps.tgVideoAs?.('helixBroadcast', buf, String(req.query.caption ?? 'Helix preview (not published)').slice(0, 1000), String(req.query.name ?? 'helix-preview.mp4').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 80) || 'helix-preview.mp4');
      res.status(r?.ok ? 200 : 502).json({ ok: !!r?.ok, bytes: buf.length, error: r?.error });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.post('/api/helix/broadcast-failed', express.json({ limit: '8kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!pushOk(req.get('X-Auth-Token'), secret(), true)) return res.status(401).json({ ok: false, error: 'X-Auth-Token required' });
    const v = validateFailed(req.body); if (!v.ok) return res.status(400).json(v);
    try {
      const r = await update(s => addFailure(s, londonDay(deps)));
      const sent = r.capped ? false : await send(failedText(v.part, v.error));
      res.json({ ok: true, capped: r.capped, sent });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/helix/broadcasts', deps.ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const s = readStore(await kv.get(KV_KEY)), fk = feedKey();
      res.json({ ok: true, items: s.items.slice(0, Math.max(1, Math.min(60, +req.query.n || 20))), today: s.day, podcastFeed: fk ? `/api/helix/podcast/${fk}/feed.xml` : null });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/helix/special-due', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const s = readStore(await kv.get(KV_KEY)), done = new Set(s.items.map(x => x.releaseKey).filter(Boolean));
      const ev = await deps.selfJson('/api/events'), events = Array.isArray(ev) ? ev : Array.isArray(ev?.events) ? ev.events : [];
      const now = Number.isFinite(+req.query.now) && +req.query.now > 0 ? +req.query.now : Date.now();     // ?now= replays a time (for testing the laptop's launcher); nothing is written
      const due = specialsDue(events, now, done);
      res.json({ ok: true, now: new Date(now).toISOString(), checked: events.length, due });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // ── the written WEEKLY DIGEST (owner only, read-only): the week's day records, the calendar and the published list; cached 10 min per week ──
  const digests = new Map();
  async function weekDigest(week) {
    const hit = digests.get(week[0]); if (hit && Date.now() - hit.at < 10 * 60_000) return hit.d;
    const r2ok = !!deps.r2?.configured?.();
    const recs = await Promise.all(week.map(async d => [d, r2ok ? await deps.r2.getJSON(`helix/days/${d}.json`).catch(() => null) : null]));
    // the week's calendar from the core (owner 2026-12-12: the digest said "no high-impact prints" in a week with the Fed, US CPI, the SNB, the BoC and UK GDP: the live
    // ForexFactory pull was refused (429) and an empty answer read as "none"). The core dataset keeps the week; the live route only when the core has nothing.
    let events = [], calendarOk = false, fromCore = false;
    try { const c = await deps.selfJson('/api/core/event-calendar'); if (Array.isArray(c?.data?.events) && c.data.events.length) { events = c.data.events; calendarOk = fromCore = true; } } catch (e) { /* the live route below */ }
    if (!calendarOk) { try { const ev = await deps.selfJson('/api/events'); events = Array.isArray(ev) ? ev : Array.isArray(ev?.events) ? ev.events : []; calendarOk = events.length > 0; } catch (e) { events = []; } }
    if (fromCore) { try { const ev = await deps.selfJson('/api/events'), rows = Array.isArray(ev) ? ev : [], last = Math.max(0, ...events.map(e => Number(e.ms) || 0)); events = [...events, ...rows.filter(e => Number(e?.ms) > last)]; } catch (e) { /* next week stays empty */ } }      // the rows after the core's week (next week) come from the live route
    // the programmes: the published list (KV, the newest 60 items, podcasts included) plus the video archive the Letter and Media read, minus hidden uploads
    const items = readStore(await kv.get(KV_KEY).catch(() => null)).items;
    if (r2ok) {
      try {
        const [arc, hid] = await Promise.all([deps.r2.getJSON(ARCHIVE_KEY).catch(() => null), deps.r2.getJSON(HIDDEN_KEY).catch(() => null)]), hidden = new Set(readHidden(hid)), have = new Set(items.map(x => x.id));
        for (const v of readArchive(arc)) if (!have.has(v.id) && !hidden.has(v.id)) items.push({ id: v.id, kind: 'video', part: v.part, title: v.title, url: `https://youtu.be/${v.id}`, seconds: v.seconds ?? null, at: v.at });
      } catch (e) { /* the published list alone */ }
    }
    const d = buildDigest({ week, records: Object.fromEntries(recs), events, items, now: Date.now() }); d.calendarOk = calendarOk;
    digests.set(week[0], { at: Date.now(), d }); if (digests.size > 12) digests.delete(digests.keys().next().value);
    return d;
  }
  // ── THE WEEKLY EDITOR (owner 2026-12-12: humanise the weekly; js/jarvis/helixWeeklyEditorCore.js): one model call per finished week, stored at helix/weekly/edit/<monday>.json.
  // It reads the Saturday video's own week block (deps.helixWeek -> js/helixRoutes.js weekBlock) and this page's rows, plus the week's Letter stories. At most 3 calls a London day.
  const WEDIT = mon => `helix/weekly/edit/${mon}.json`, wcalls = { day: null, n: 0 }, wbusy = new Set(), WEEK_CAP = 3;
  const weekDone = week => londonDay(deps) > week[4];      // the week is finished from the Saturday (London)
  const weekOf = async (week, cookie = '') => { try { return deps.helixWeek ? await deps.helixWeek(isoOf(Date.parse(`${week[4]}T12:00:00Z`) + 864e5), cookie) : null; } catch (e) { return null; } };
  async function weekStories(week) {
    if (!deps.r2?.configured?.()) return [];
    const out = [];
    for (const d of week) for (const part of ['morning', 'evening']) {
      const id = `${d}-${part}`, ed = await deps.r2.getJSON(`helix/letter/edit/${id}.json`).catch(() => null);
      if (ed?.ok && (ed.fields?.story?.text || ed.fields?.headline)) out.push({ date: d, part, headline: ed.fields.headline ?? '', text: ed.fields.story?.text ?? ed.fields.dek ?? '' });
    }
    return out;
  }
  async function runWeeklyEditor(week, cookie = '') {
    if (typeof deps.callModel !== 'function') return { ok: false, error: 'no model on this server' };
    const mon = week[0]; if (wbusy.has(mon)) return { ok: false, error: 'already running for this week' };
    const day = londonDay(deps); if (wcalls.day !== day) { wcalls.day = day; wcalls.n = 0; }
    if (wcalls.n >= WEEK_CAP) return { ok: false, error: `the weekly editor's budget for today (${WEEK_CAP} calls) is used` };
    wcalls.n++; wbusy.add(mon);
    const t0 = Date.now(); let rec;
    try {
      const [blk, dg, stories] = await Promise.all([weekOf(week, cookie), weekDigest(week), weekStories(week)]);
      // QUOTE THE CORE (2026-12-23): the facts block in the pack, and the one consistency check on the fields that survived the guards; never a refusal
      let facts = blk?.core ?? null; if (!facts && typeof deps.coreFacts === 'function') { try { facts = await deps.coreFacts(); } catch { facts = null; } }
      const pack = { ...weeklyPack(blk, dg, { stories }), ...(facts ? { core_facts: factsPrompt(facts, { published: true }) } : {}) };
      const reply = await deps.callModel({ task: 'helix-weekly-editor', system: WEEKLY_SYSTEM, prompt: weeklyPrompt(pack), maxTokens: 16000, label: `helix-weekly-editor:${mon}` });
      const out = deps.parseModelJson ? deps.parseModelJson(reply?.text ?? '') : JSON.parse(String(reply?.text ?? '').replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
      if (!out || typeof out !== 'object') throw new Error(`the weekly editor returned no JSON (stop: ${reply?.stop_reason ?? '?'})`);
      const a = applyWeekly(out, pack), c = facts ? correctFields(a.fields, facts, { drop: ['day'] }) : null;
      if (c?.changed) {
        const f = c.value; for (const k of ['headline', 'dek', 'people', 'next', 'signoff']) if (f[k] === '') delete f[k];
        for (const k of ['story', 'puzzle']) if (f[k] && !f[k].text) delete f[k];
        for (const k of ['layers', 'days']) if (f[k]) f[k] = f[k].filter(x => (k === 'days' ? x.text : x.title && x.happened));
        a.fields = f; a.ok = a.ok && !!(f.headline && f.story);      // too little left: the issue is printed from the programme's own words, as when the editor fails
        const note = correctionNote(c, `The Helix weekly editor ${mon}`, 'The weekly issue goes out.'); console.warn(`[helix-weekly] ${note.split('\n')[0]}`); if (typeof deps.consistencyNote === 'function') Promise.resolve(deps.consistencyNote(note)).catch(() => {});
      }
      rec = { v: a.v, mon, at: new Date().toISOString(), ms: Date.now() - t0, model: reply?.model ?? null, ok: a.ok, fields: a.fields, dropped: a.dropped, consistency: c ? consistencyRecord(c, new Date().toISOString()) : null, weekBlock: !!blk?.ok, raw: out };
    } catch (err) { rec = { v: WEEKLY_VERSION, mon, at: new Date().toISOString(), ms: Date.now() - t0, ok: false, error: String(err?.message ?? err).slice(0, 300) }; }
    finally { wbusy.delete(mon); }
    const have = await deps.r2.getJSON(WEDIT(mon)).catch(() => null);
    if (rec.ok || !have?.ok) await deps.r2.putJSON(WEDIT(mon), rec).catch(() => {});      // a failed run never replaces a good one
    digests.delete(mon);
    // the weekly issue of the Letter (the friends' magazine) carries these words: built or rebuilt now (js/jarvis/helixLetter.js deps.letterWeekly)
    const good = rec.ok ? rec : have?.ok ? have : null;
    try { const L = await deps.letterWeekly?.({ week, ed: good?.fields ?? null, cookie }); if (L && !L.ok) console.warn(`[helix-weekly] letter issue not built: ${L.error}`); } catch (err) { console.warn('[helix-weekly] letter issue:', err.message); }
    console.log(`[helix-weekly] editor ${mon}: ${rec.ok ? 'ok' : rec.error ?? 'too little survived the checks'}${rec.dropped?.length ? `, ${rec.dropped.length} sentences dropped` : ''}`);
    return rec;
  }
  // the finished week gets its words without anyone opening the page: checked every 30 minutes from Saturday 06:00 London (after the Friday close, before the 09:00 programme)
  const weeklyTick = async () => {
    try {
      if (!deps.r2?.configured?.()) return;
      const now = Date.now(), day = londonDay(deps, now), dow = new Date(`${day}T12:00:00Z`).getUTCDay(), hr = +LONDON_HOUR.format(now);
      if (!(dow === 6 && hr >= 6) && dow !== 0) return;
      const week = weekDates(day); if (!week.length) return;
      const have = await deps.r2.getJSON(WEDIT(week[0])).catch(() => null), sat = isoOf(Date.parse(`${week[4]}T12:00:00Z`) + 864e5);
      if (have && (have.ok ? (have.v ?? 0) >= WEEKLY_VERSION : Date.now() - Date.parse(have.at ?? 0) < 3 * 3600e3)) {      // written (or a failure waiting its three hours)
        if (deps.letterHas && !(await deps.letterHas(`${sat}-weekly`))) await deps.letterWeekly?.({ week, ed: have.ok ? have.fields : null });      // the issue exists even if the words failed
        return;
      }
      await runWeeklyEditor(week);
    } catch (e) { console.warn('[helix-weekly] tick:', e.message); }
  };
  setTimeout(weeklyTick, 120_000).unref?.(); setInterval(weeklyTick, 30 * 60_000).unref?.();
  app.post('/api/helix/weekly-digest/editor', deps.ownerOnly, async (req, res) => {      // owner: write the week again
    res.set('Cache-Control', 'no-store');
    const q = String(req.query.week ?? ''), week = weekDates(/^\d{4}-\d{2}-\d{2}$/.test(q) ? q : londonDay(deps)); if (!week.length) return res.status(400).json({ ok: false, error: 'week=YYYY-MM-DD' });
    res.json(await runWeeklyEditor(week, req.headers?.cookie ?? ''));
  });
  // the Saturday video reads the same words (js/terminal/weekProgrammeCore.js editorSegs: the hook, the story, the people, the puzzle); { ok:false } = the template alone
  app.get('/api/helix/weekly-editor', deps.ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const q = String(req.query.week ?? ''), week = weekDates(/^\d{4}-\d{2}-\d{2}$/.test(q) ? q : londonDay(deps)); if (!week.length) return res.status(400).json({ ok: false, error: 'week=YYYY-MM-DD' });
    const ed = deps.r2?.configured?.() ? await deps.r2.getJSON(WEDIT(week[0])).catch(() => null) : null;
    res.json(ed?.ok ? { ok: true, mon: week[0], at: ed.at, fields: ed.fields } : { ok: false, mon: week[0], error: ed ? 'the words did not survive the checks' : 'not written yet' });
  });
  app.get('/api/helix/weekly-digest', deps.ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const q = String(req.query.week ?? ''), day = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : londonDay(deps), week = weekDates(day);
    if (!week.length) return res.status(400).json({ ok: false, error: 'week=YYYY-MM-DD' });
    try {
      const d0 = await weekDigest(week), [blk, ed] = await Promise.all([weekOf(week, req.headers?.cookie ?? ''), deps.r2?.configured?.() ? deps.r2.getJSON(WEDIT(week[0])).catch(() => null) : null]);
      const d = { ...d0, wk: blk?.ok ? blk : null, editor: ed?.ok && String(req.query.editor ?? '') !== 'off' ? ed.fields : null };
      if (!ed?.ok && weekDone(week) && !wbusy.has(week[0])) runWeeklyEditor(week, req.headers?.cookie ?? '').catch(() => {});      // first open of a finished week with no words: write them (the next open shows them)
      const fmt = String(req.query.format ?? 'html'), self = `/api/helix/weekly-digest?week=${week[0]}`;
      if (fmt === 'json') return res.json(d);
      if (fmt === 'text') return res.type('text/plain; charset=utf-8').send(digestText(d, `${origin(req)}${self}`));
      const shift = n => { const t = Date.parse(`${week[0]}T12:00:00Z`) + n * 7 * 864e5; return `/api/helix/weekly-digest?week=${new Date(t).toISOString().slice(0, 10)}`; };
      res.set('X-Robots-Tag', 'noindex').type('text/html; charset=utf-8').send(digestHtml(d, { textHref: `${self}&format=text`, prevHref: shift(-1), nextHref: week[0] < weekDates(londonDay(deps))[0] ? shift(1) : null, builtAt: Date.now() }));
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // ── the podcast ──
  app.post('/api/helix/podcast/episode', express.raw({ type: ['audio/mpeg', 'application/octet-stream'], limit: '60mb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    // OPT-IN like the rest of the platform (/api/kv/set, the footprint pushes): with KV_WRITE_SECRET set it is required; without it the upload is open but bounded
    // (a real MP3 body, a valid episode id, deduped, at most OPEN_PODCAST_DAY episodes a London day). 2026-11-28: failing closed meant no episode ever published.
    if (!pushOk(req.get('X-Auth-Token'), secret(), true)) return res.status(401).json({ ok: false, error: 'bad X-Auth-Token for KV_WRITE_SECRET' });
    if (!deps.r2?.configured?.()) return res.status(503).json({ ok: false, error: 'R2 is not configured on the server' });
    const buf = Buffer.isBuffer(req.body) ? req.body : null;
    if (!secret() && !isMp3(buf)) return res.status(415).json({ ok: false, error: 'the body is not an MP3' });
    const v = validateEpisode(req.query, buf?.length ?? 0); if (!v.ok) return res.status(400).json(v);
    if (!secret()) {
      const idx0 = (await deps.r2.getJSON(`${R2_PREFIX}index.json`).catch(() => null)) ?? { episodes: [] }, today = londonDay(deps);
      if ((idx0.episodes ?? []).filter(e => londonDay(deps, Date.parse(e.at)) === today).length >= OPEN_PODCAST_DAY) return res.status(429).json({ ok: false, error: `at most ${OPEN_PODCAST_DAY} podcast episodes a day without KV_WRITE_SECRET` });
    }
    try {
      const fk = feedKey(), base = `${origin(req)}/api/helix/podcast/${fk}`;
      const ep = { ...v.ep, kind: 'podcast', at: new Date().toISOString(), rev: new Date().toISOString() };      // rev: changes on every upload, so a REPLACED episode gets a new audio address and no phone plays a cached old copy (2026-12-28)
      // REPLACE (owner, 6 Dec 2026: "overwrite the file so the podcast doesn't get a 2nd"): with the secret set, ?replace=1 overwrites an episode already published under the same
      // id: new audio, title, length and chapters, the ORIGINAL date kept so podcast apps see the same episode (same guid, same place in the feed), and no second notice is sent
      const replace = String(req.query.replace ?? '') === '1' && ownerToken(req.get('X-Auth-Token'));
      const r = await update(async s => {
        const had = s.items.find(x => x.id === `pod-${ep.id}`);
        if (had && !replace) return { store: null, duplicate: true };
        await deps.r2.putBuffer(`${R2_PREFIX}${ep.id}.mp3`, buf, 'audio/mpeg');
        const idx = (await readForWrite(deps.r2, `${R2_PREFIX}index.json`)) ?? { episodes: [] };
        const old = (idx.episodes ?? []).find(e => e.id === ep.id);
        if (replace && old?.at) ep.at = old.at;
        idx.episodes = replace && old ? (idx.episodes ?? []).map(e => (e.id === ep.id ? ep : e)) : [ep, ...(idx.episodes ?? []).filter(e => e.id !== ep.id)].slice(0, 120);
        if (had) { await deps.r2.putJSON(`${R2_PREFIX}index.json`, idx); had.title = ep.title; had.seconds = ep.seconds; return { store: s, replaced: true, item: had }; }
        await deps.r2.putJSON(`${R2_PREFIX}index.json`, idx);
        const item = { id: `pod-${ep.id}`, kind: 'podcast', part: /^podcast-/.test(ep.part) ? ep.part : 'podcast', title: ep.title, url: `${base}/${ep.id}.mp3`, seconds: ep.seconds, at: ep.at };
        return { ...addItem(s, item, londonDay(deps)), item };
      });
      if (ep.part === 'podcast-weekly') await markForwardPublished(deps.r2, ep.id, req.query.forward).catch(e => console.warn('[helixBroadcast] forward items', e?.message));
      // the terms this episode explained now count as taught (the script route left them pending), so the next episodes use them without defining them again
      if (/^podcast-/.test(ep.part)) await markTaughtPublished(deps.r2, ep.id).catch(e => console.warn('[helixBroadcast] taught terms', e?.message));
      if (r.duplicate) return res.json({ ok: true, duplicate: true });
      if (r.replaced) return res.json({ ok: true, replaced: true, sent: false, feed: `${base}/feed.xml` });
      // the note links to the friends' PLAYER page at this episode (a private show: the desk terminal's Media tab, owner 2026-12-16); the raw RSS feed is for podcast apps, not people (2026-11-28)
      const player = /^podcast-/.test(ep.part) ? episodePage(ep, { publicBase: process.env.HELIX_PODCAST_PUBLIC_BASE || DEFAULT_PUBLIC_BASE, site: origin(req) }) : `${base}/feed.xml`;
      const sent = r.capped ? false : await send(publishedText({ ...r.item, url: player }));
      res.status(201).json({ ok: true, sent, feed: `${base}/feed.xml` });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // THE TRANSCRIPT WITH SPEAKERS (owner 2026-12-29): the laptop sends it after the episode; R2 helix/podcast/transcript/<id>.json, and the episode's row is marked
  // so the player knows to ask. A REPLACED episode loses the mark (its row is rebuilt above) until its own transcript arrives, so old words never sit under new audio.
  // Open like the episode upload, but bounded: without the owner's token only an episode that has no transcript yet can be given one.
  app.post('/api/helix/podcast/transcript', express.json({ limit: '600kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!pushOk(req.get('X-Auth-Token'), secret(), true)) return res.status(401).json({ ok: false, error: 'bad X-Auth-Token for KV_WRITE_SECRET' });
    if (!deps.r2?.configured?.()) return res.status(503).json({ ok: false, error: 'R2 is not configured on the server' });
    const v = readTranscript(req.body); if (!v.ok) return res.status(400).json(v);
    try {
      const r = await update(async () => {
        const idx = await readForWrite(deps.r2, `${R2_PREFIX}index.json`);
        const ep = (idx?.episodes ?? []).find(e => e.id === v.id);
        if (!ep) return { status: 404, error: 'no such episode' };
        if (ep.transcript && !ownerToken(req.get('X-Auth-Token'))) return { status: 409, error: 'this episode already has a transcript' };
        await deps.r2.putJSON(`${R2_PREFIX}transcript/${v.id}.json`, { v: 1, id: v.id, at: new Date().toISOString(), cues: v.cues });
        ep.transcript = v.cues.length;
        await deps.r2.putJSON(`${R2_PREFIX}index.json`, idx);
        return { status: 200 };
      });
      if (r.status !== 200) return res.status(r.status).json({ ok: false, error: r.error });
      res.json({ ok: true, cues: v.cues.length });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // A NEW DESCRIPTION for an episode already published (owner 2026-12-31: the paper's source and link put on the latest Paper Teardown). Owner token only; the
  // audio, title, chapters and transcript are untouched. Body { id, desc }: desc is plain text, 600 characters at most, the same limit as the upload's.
  app.post('/api/helix/podcast/describe', express.json({ limit: '8kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!ownerToken(req.get('X-Auth-Token'))) return res.status(401).json({ ok: false, error: 'owner token required' });
    if (!deps.r2?.configured?.()) return res.status(503).json({ ok: false, error: 'R2 is not configured on the server' });
    const id = String(req.body?.id ?? ''), desc = String(req.body?.desc ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,60}$/.test(id) || desc.length < 10) return res.status(400).json({ ok: false, error: 'id and a desc of 10 to 600 characters are needed' });
    try {
      const r = await update(async () => {
        const idx = await readForWrite(deps.r2, `${R2_PREFIX}index.json`);
        const ep = (idx?.episodes ?? []).find(e => e.id === id);
        if (!ep) return { status: 404, error: 'no such episode' };
        const was = ep.desc ?? null; ep.desc = desc;
        await deps.r2.putJSON(`${R2_PREFIX}index.json`, idx);
        return { status: 200, was };
      });
      if (r.status !== 200) return res.status(r.status).json({ ok: false, error: r.error });
      res.json({ ok: true, id, desc, was: r.was });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // /api/helix/podcast/public/... is the PUBLIC list (js/jarvis/helixPodcastPublic.js): skip to its routes whatever the mount order (a feed key is 16+ characters)
  const feedGate = (req, res, next) => { if (req.params.key === 'public') return next('route'); const fk = feedKey(); if (!fk || req.params.key !== fk || !deps.r2?.configured?.()) return res.status(404).end(); next(); };
  app.get('/api/helix/podcast/:key/feed.xml', feedGate, async (req, res) => {
    try {
      const idx = (await deps.r2.getJSON(`${R2_PREFIX}index.json`).catch(() => null)) ?? { episodes: [] };
      res.set({ 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'private, max-age=300', 'X-Robots-Tag': 'noindex' });
      res.send(podcastRss(idx.episodes, `${origin(req)}/api/helix/podcast/${req.params.key}`));
    } catch (e) { res.status(500).end(); }
  });
  app.get('/api/helix/podcast/:key/:file', feedGate, async (req, res) => {
    const m = /^([A-Za-z0-9][A-Za-z0-9_-]{5,63})\.mp3$/.exec(req.params.file); if (!m) return res.status(404).end();
    try {
      const buf = await deps.r2.getBuffer(`${R2_PREFIX}${m[1]}.mp3`); if (!buf) return res.status(404).end();
      res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400', 'Accept-Ranges': 'bytes', 'X-Robots-Tag': 'noindex' });
      const rg = byteRange(req.get('range'), buf.length);           // a player's scrubber sends Range (the rule and its tests: js/jarvis/helixMediaCore.js)
      if (rg?.unsatisfiable) return res.status(416).set('Content-Range', `bytes */${buf.length}`).end();
      if (rg) return res.status(206).set('Content-Range', `bytes ${rg.start}-${rg.end}/${buf.length}`).send(buf.subarray(rg.start, rg.end + 1));
      res.send(buf);
    } catch (e) { res.status(500).end(); }
  });
}

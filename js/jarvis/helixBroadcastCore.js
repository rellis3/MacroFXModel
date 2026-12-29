// js/jarvis/helixBroadcastCore.js: the pure half of the H.E.L.I.X. broadcast hand-off (js/jarvis/helixBroadcast.js). No fetch, no KV, no Node APIs: tested in helixBroadcastCore.test.mjs.
//
// The laptop recorder (jarvis_broadcast/record_broadcast.py) uploads each video to YouTube (unlisted) and then tells the server; the SERVER sends the owner's Telegram note
// (Telegram is never sent from the laptop). This file checks what the laptop sent, words the notes, keeps the list of published videos (deduped by video id), finds a
// release that is due a special, and writes the podcast RSS. Description only: a note says a video is up, never what to trade.

export const KV_KEY = 'helix_published_v1';
export const MAX_ITEMS = 60;                 // the list Helix shows (and the dedupe window)
export const DAY_CAP = 16;                   // at most this many published notes a London day (morning, evening, short, podcast, a special or two, the weekly)
export const FAIL_CAP = 6;                   // at most this many failure notes a London day
export const PARTS = { morning: 'Morning briefing', evening: 'Evening briefing', afternoon: 'Afternoon briefing', weekly: 'Week in review', weekahead: 'Week ahead', special: 'Release special', short: 'Short', podcast: 'Podcast episode', guide: 'Visual guide',
  // the audio-first programmes (js/jarvis/helixPodcast.js, jarvis_broadcast/podcast_build.py, 2026-11-28): audio only, never a YouTube video
  'podcast-daily': 'Daily podcast', 'podcast-weekly': 'Weekly podcast', 'podcast-flash': 'Release flash',
  // the four-host themed shows (owner, 2026-12-08; VibeVoice cast, jarvis_broadcast/podcast_vv.py)
  'podcast-profile': 'Market Profiles', 'podcast-howitworks': 'How It Works', 'podcast-teardown': 'Paper Teardown', 'podcast-lesson': 'Lesson companion',
  // scheduled 2026-12-12: the night-before release preview (public) and the research diary (PRIVATE feed only: never in helixPodcastPublic.js PUBLIC_PARTS)
  'podcast-preview': 'Release preview', 'podcast-diary': 'Research diary' };
/** An audio-only part (the video soundtrack 'podcast' and the three audio-first programmes). */
export const isAudioPart = p => /^podcast(-|$)/.test(String(p ?? ''));
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const EP_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{5,63}$/;

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

/** "4 min 31 s" / "52 s" / '' */
export function durWords(sec) {
  const s = Math.round(Number(sec)); if (!Number.isFinite(s) || s <= 0) return '';
  return s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
}

/** The YouTube link for a video id: Shorts get the /shorts/ form. */
export const videoUrl = (id, format) => (format === 'short' ? `https://youtube.com/shorts/${id}` : `https://youtu.be/${id}`);

/**
 * What the laptop sent after an upload, checked. body = { videoId, title, part, seconds?, format?, releaseKey? }.
 * Returns { ok: true, item } or { ok: false, error }. The link is BUILT from the id (never taken from the body), so a note can only ever point at youtube.com.
 */
export function validatePublished(body, nowMs = Date.now()) {
  const b = body && typeof body === 'object' ? body : {};
  const id = String(b.videoId ?? '').trim();
  if (!YT_ID.test(id)) return { ok: false, error: 'videoId must be an 11-character YouTube id' };
  const part = String(b.part ?? '').trim().toLowerCase();
  if (!PARTS[part] || isAudioPart(part)) return { ok: false, error: `part must be one of ${Object.keys(PARTS).filter(p => !isAudioPart(p)).join(', ')}` };
  const title = plain(b.title, 100); if (!title) return { ok: false, error: 'title required' };
  const format = b.format === 'short' || part === 'short' ? 'short' : 'wide';
  const secs = Number(b.seconds), seconds = Number.isFinite(secs) && secs > 0 && secs < 4 * 3600 ? Math.round(secs * 10) / 10 : null;
  const releaseKey = b.releaseKey ? plain(b.releaseKey, 80) : null;
  return { ok: true, item: { id, kind: 'video', part, title, format, url: videoUrl(id, format), seconds, releaseKey, at: new Date(nowMs).toISOString() } };
}

/** A failure the laptop reports: { part, error }. */
export function validateFailed(body) {
  const b = body && typeof body === 'object' ? body : {};
  const part = String(b.part ?? '').trim().toLowerCase();
  if (!PARTS[part]) return { ok: false, error: 'unknown part' };
  const error = plain(b.error, 300) || 'no reason given';
  return { ok: true, part, error };
}

/** The Telegram note (HTML parse mode) for a published item. */
export function publishedText(item) {
  const what = PARTS[item.part] ?? 'Broadcast';
  const meta = [durWords(item.seconds), /^podcast-/.test(item.part) ? 'audio, built for the ear, private feed' : item.kind === 'podcast' ? 'audio, private feed' : 'unlisted'].filter(Boolean).join(' · ');
  return [`<b>H.E.L.I.X. · ${esc(what)} is up</b>`, esc(item.title), esc(item.url), meta].filter(Boolean).join('\n');
}

/** The Telegram note for a failed run. */
export function failedText(part, error) {
  if (/^podcast-/.test(part)) return [`<b>H.E.L.I.X. · ${esc(PARTS[part])} FAILED</b>`, esc(error), 'Nothing new went to the podcast feed. The laptop log has the detail: jarvis_broadcast\\out\\podcast.log'].join('\n');
  return [`<b>H.E.L.I.X. · ${esc(PARTS[part] ?? 'Broadcast')} FAILED</b>`, esc(error), 'Nothing new went to YouTube. The laptop log has the detail: jarvis_broadcast\\out\\run.log'].join('\n');
}

/** The stored list, normalised: { items: [...newest first], day: { date, sent, failed } }. */
export function readStore(raw) {
  let j = raw; if (typeof raw === 'string') { try { j = JSON.parse(raw); } catch { j = null; } }
  const items = Array.isArray(j?.items) ? j.items.filter(x => x && x.id) : [];
  const day = j?.day && typeof j.day === 'object' ? { date: j.day.date ?? null, sent: +j.day.sent || 0, failed: +j.day.failed || 0 } : { date: null, sent: 0, failed: 0 };
  return { items, day };
}

/** The day's counters, rolled over on a new London date. */
export const rollDay = (store, date) => (store.day.date === date ? store : { ...store, day: { date, sent: 0, failed: 0 } });

/**
 * Add a published item. Returns { store, duplicate, capped }. A video id already in the list is a duplicate (the laptop retries, the note is sent once).
 * Over the day's cap the item is still listed but no note is sent.
 */
export function addItem(store, item, date) {
  const s = rollDay(store, date);
  if (s.items.some(x => x.id === item.id)) return { store: s, duplicate: true, capped: false };
  const capped = s.day.sent >= DAY_CAP;
  const items = [item, ...s.items].slice(0, MAX_ITEMS);
  return { store: { items, day: { ...s.day, sent: s.day.sent + (capped ? 0 : 1) } }, duplicate: false, capped };
}

/** Count a failure note. Returns { store, capped }. */
export function addFailure(store, date) {
  const s = rollDay(store, date), capped = s.day.failed >= FAIL_CAP;
  return { store: { ...s, day: { ...s.day, failed: s.day.failed + (capped ? 0 : 1) } }, capped };
}

// ── release specials ──
/** The releases that earn a special: payrolls, CPI, the Fed's decision and the other central banks' rate decisions. Minutes, speeches and testimony do not. */
export const SPECIAL_RE = /\b(non-?farm|payrolls?|cpi\b|consumer price index|fomc|federal funds rate|fed funds|rate decision|rate statement|cash rate|official bank rate|bank rate|main refinancing|deposit facility rate|overnight rate|policy rate|monetary policy statement)/i;
// Canada's and Australia's monthly jobs reports (owner, 4 Dec 2026: Canada's printed with US payrolls and got nothing): ForexFactory names them "Employment Change".
export const SPECIAL_JOBS_RE = /\bemployment change\b/i, SPECIAL_JOBS_CCY = new Set(['CAD', 'AUD']);
export const SPECIAL_SKIP_RE = /\b(minutes|speaks|speech|testimony|press conference|meeting minutes|expectations)\b/i;
/** Which currency leads a shared minute (its key, its pairs first in the snapshot), and how the others are named: "Non-Farm Employment Change, with Canada's Employment Change". */
const SPECIAL_LEAD = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'NZD'];
const SPECIAL_PLACE = { USD: 'the US', EUR: 'the euro area', GBP: 'the UK', JPY: 'Japan', CAD: 'Canada', AUD: 'Australia', CHF: 'Switzerland', NZD: 'New Zealand' };
export const SPECIAL_FROM_MIN = 30, SPECIAL_TO_MIN = 80;      // record 30 minutes after the print; the laptop checks every 10 minutes, so the window is generous
const CCY = { USD: 'USD', US: 'USD', EUR: 'EUR', EU: 'EUR', GBP: 'GBP', GB: 'GBP', UK: 'GBP', JPY: 'JPY', JP: 'JPY', AUD: 'AUD', AU: 'AUD', NZD: 'NZD', NZ: 'NZD', CAD: 'CAD', CA: 'CAD', CHF: 'CHF', CH: 'CHF' };

/** One key per release: "<London date>|<ccy>|<HH:MM UTC>" (two parts of one print share a key, so one special covers both). */
export const releaseKey = (ms, ccy) => `${new Date(ms).toISOString().slice(0, 10)}|${ccy}|${new Date(ms).toISOString().slice(11, 16)}`;

/**
 * Releases due a special now. events = ForexFactory's week as /api/events serves it ([{ ms | date, country | ccy, impact | rank, event | title }]).
 * done = Set of release keys already recorded. Returns [{ key, ccy, ms, name }] (several rows of one print are merged), oldest first.
 */
export function specialsDue(events, nowMs, done = new Set(), { fromMin = SPECIAL_FROM_MIN, toMin = SPECIAL_TO_MIN } = {}) {
  const out = new Map();
  for (const e of Array.isArray(events) ? events : []) {
    const ms = Number.isFinite(+e?.ms) ? +e.ms : Date.parse(e?.date ?? ''); if (!Number.isFinite(ms)) continue;
    const rank = Number.isFinite(+e?.rank) ? +e.rank : { high: 3, medium: 2, low: 1 }[String(e?.impact ?? '').toLowerCase()] ?? 0;
    if (rank < 3) continue;
    const name = String(e?.event ?? e?.title ?? '').trim();
    const ccy = CCY[String(e?.ccy ?? e?.country ?? '').toUpperCase()]; if (!ccy) continue;
    if (!(SPECIAL_RE.test(name) || (SPECIAL_JOBS_CCY.has(ccy) && SPECIAL_JOBS_RE.test(name))) || SPECIAL_SKIP_RE.test(name)) continue;
    const age = (nowMs - ms) / 60_000; if (age < fromMin || age > toMin) continue;
    // ONE programme per minute (owner, 4 Dec 2026: Canada's jobs and US payrolls at 13:30 "could've been a single podcast"): the releases of every currency at that minute share it
    const x = out.get(ms) ?? { ms, by: new Map() }; out.set(ms, x);
    const names = x.by.get(ccy) ?? []; if (!names.includes(name)) names.push(name); x.by.set(ccy, names);
  }
  const res = [];
  for (const x of out.values()) {
    const ccys = [...x.by.keys()].sort((a, b) => SPECIAL_LEAD.indexOf(a) - SPECIAL_LEAD.indexOf(b)), lead = ccys[0];
    if (ccys.some(c => done.has(releaseKey(x.ms, c)))) continue;      // published under any of its currencies' keys (before 4 Dec 2026 each currency had its own)
    const rest = ccys.slice(1).map(c => `${SPECIAL_PLACE[c] ?? c}'s ${x.by.get(c).join(' and ')}`);
    res.push({ key: releaseKey(x.ms, lead), ccy: lead, ccys, ms: x.ms, name: `${x.by.get(lead).join(' and ')}${rest.length ? `, with ${rest.join(' and ')}` : ''}` });
  }
  return res.sort((a, b) => a.ms - b.ms);
}

// ── the podcast ──
export const CHAPTERS_MAX = 60;
/**
 * The optional chapter list an upload carries (query chapters = JSON [{ title, start, end? }], seconds from the start; podcast_build.py sends the same list it writes
 * into the MP3's ID3 CHAP frames). Tolerant: a missing or malformed list is null (the episode still goes up), bad rows are dropped, starts are sorted and deduped.
 */
export function readChapters(v) {
  let a = v; if (typeof v === 'string') { if (v.length > 16_000) return null; try { a = JSON.parse(v); } catch { return null; } }
  if (!Array.isArray(a)) return null;
  const out = [], seen = new Set();
  for (const c of a.slice(0, CHAPTERS_MAX * 2)) {
    const start = Number(c?.start), title = plain(c?.title, 80);
    if (!title || !Number.isFinite(start) || start < 0 || start >= 4 * 3600) continue;
    const s = Math.round(start * 10) / 10; if (seen.has(s)) continue; seen.add(s);
    const end = Number(c?.end);
    out.push({ title, start: s, ...(Number.isFinite(end) && end > start && end < 4 * 3600 ? { end: Math.round(end * 10) / 10 } : {}) });
  }
  out.sort((x, y) => x.start - y.start);
  return out.length ? out.slice(0, CHAPTERS_MAX) : null;
}

/**
 * An episode's TRANSCRIPT WITH SPEAKERS (owner 2026-12-29: "subtitles ... which shows who is talking like Spotify does"): body { id, cues: [{ t, s, x }] } from
 * jarvis_broadcast/podcast_cues.py. t = seconds into the MP3, s = who is speaking, x = the sentence as written in the script. Bad rows are dropped, the rest sorted.
 */
export const CUES_MAX = 3000;
export function readTranscript(body) {
  const id = String(body?.id ?? '').trim(); if (!EP_ID.test(id)) return { ok: false, error: 'id must be 6-64 letters, digits, - or _' };
  if (!Array.isArray(body?.cues)) return { ok: false, error: 'cues must be a list' };
  const cues = [];
  for (const c of body.cues.slice(0, CUES_MAX * 2)) {
    const t = Number(c?.t), s = plain(c?.s, 24), x = plain(c?.x, 400);
    if (!x || !Number.isFinite(t) || t < 0 || t >= 4 * 3600 || !/^[A-Za-z][A-Za-z '\-]*$/.test(s)) continue;
    cues.push({ t: Math.round(t * 100) / 100, s, x });
  }
  cues.sort((a, b) => a.t - b.t);
  if (cues.length < 2) return { ok: false, error: 'no usable cues' };
  return { ok: true, id, cues: cues.slice(0, CUES_MAX) };
}

/** A podcast episode the laptop uploads: query { id, title, part, seconds, chapters? }. */
/** Host names from 'A,B,C' or an array: letters, spaces, apostrophes and hyphens only, at most 6 names of 24 characters; null when none. */
export function readHosts(v) {
  const a = (Array.isArray(v) ? v : String(v ?? '').split(',')).map(x => plain(x, 24)).filter(x => /^[A-Za-z][A-Za-z '\-]*$/.test(x));
  return a.length ? [...new Set(a)].slice(0, 6) : null;
}
/** An episode's cast from JSON [{ name, role, bio }]: at most 8 people; name 24, role 40, bio 240 characters, plain text; null when none. */
export function readCast(v) {
  let a = v; if (typeof a === 'string') { try { a = JSON.parse(a); } catch { return null; } }
  if (!Array.isArray(a)) return null;
  const out = a.filter(x => x && typeof x === 'object').map(x => ({ name: plain(x.name, 24), role: plain(x.role, 40), bio: plain(x.bio, 240) })).filter(x => x.name).slice(0, 8);
  return out.length ? out : null;
}
export function validateEpisode(q, bytes) {
  const id = String(q?.id ?? '').trim(); if (!EP_ID.test(id)) return { ok: false, error: 'id must be 6-64 letters, digits, - or _' };
  const part = String(q?.part ?? '').trim().toLowerCase(); if (!PARTS[part] || part === 'short' || part === 'podcast') return { ok: false, error: 'unknown part' };
  const title = plain(q?.title, 120); if (!title) return { ok: false, error: 'title required' };
  if (!(bytes > 1000)) return { ok: false, error: 'no audio' };
  const secs = Number(q?.seconds), seconds = Number.isFinite(secs) && secs > 0 && secs < 4 * 3600 ? Math.round(secs) : null;
  const chapters = readChapters(q?.chapters);
  const desc = plain(q?.desc, 600);                                   // optional: a short episode description for the player and the feed (2026-12-08)
  const hosts = readHosts(q?.hosts);                                  // optional: the voices on the episode, e.g. 'Sophie,Tom,Hannah,Graham'
  const cast = readCast(q?.cast);                                     // optional: who is on THIS episode with role and one line each (guests, research-lab agents)
  const audience = plain(q?.audience, 200);                           // optional: who the episode is for
  return { ok: true, ep: { id, part, title, seconds, bytes, ...(chapters ? { chapters } : {}), ...(desc ? { desc } : {}), ...(hosts ? { hosts } : {}),
    ...(cast ? { cast } : {}), ...(audience ? { audience } : {}) } };
}

const rfc822 = iso => new Date(iso).toUTCString();
/** The audio's version for its address: changes when the episode is replaced (rev), so a player never keeps the old copy under the same URL (2026-12-28). */
export const audioVer = e => (Date.parse(e?.rev ?? e?.at) || 0).toString(36);
const hms = s => { const t = Math.max(0, Math.round(+s || 0)); return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
/** RSS 2.0 with the iTunes tags podcast apps read. base = 'https://host/api/helix/podcast/<key>'. Not listed in any directory (itunes:block). */
export function podcastRss(episodes, base) {
  // the audio-first programmes are titled with their programme, so a podcast app's list tells the daily, the weekly and a flash apart from the video soundtracks
  const title = e => (/^podcast-/.test(e.part) && PARTS[e.part] && !String(e.title).includes(PARTS[e.part]) ? `${PARTS[e.part]} · ${e.title}` : e.title);
  const items = (episodes ?? []).map(e => `<item><title>${esc(title(e))}</title><guid isPermaLink="false">helix-${esc(e.id)}</guid><pubDate>${rfc822(e.at)}</pubDate>`
    + `<enclosure url="${esc(`${base}/${e.id}.mp3?v=${audioVer(e)}`)}" length="${+e.bytes || 0}" type="audio/mpeg"/>${e.seconds ? `<itunes:duration>${hms(e.seconds)}</itunes:duration>` : ''}`
    + `<description>${esc(/^podcast-/.test(e.part) ? `${PARTS[e.part]} from the desk: two voices, written for the ear, on what happened in markets and why. Description and education only. Not a forecast, not advice, not a trade.` : `${PARTS[e.part] ?? 'Briefing'} from the desk, narrated by H.E.L.I.X. Description only. Not a forecast, not advice, not a trade.`)}</description></item>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel><title>H.E.L.I.X. Briefings</title><link>${esc(base)}/feed.xml</link>`
    + '<language>en-gb</language><description>The desk briefings as audio. Description only. Not a forecast, not advice, not a trade.</description><itunes:block>Yes</itunes:block><itunes:explicit>false</itunes:explicit>'
    + `${items}</channel></rss>\n`;
}

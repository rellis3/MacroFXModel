// js/terminal/mediaCore.js: the pure half of the MEDIA section (js/terminal/mediaView.js: the desk terminal's Media tab and Helix's MEDIA panel). No DOM, no fetch.
// Days are London days. Within a day the programmes run in broadcast order: morning, short, afternoon, evening, weekly, the week ahead, specials, the visual guide.
// Description only: a row is a title, a programme, a length and a date.

export const PART_ORDER = ['morning', 'short', 'afternoon', 'evening', 'weekly', 'weekahead', 'special', 'guide', 'podcast', 'podcast-daily', 'podcast-weekly', 'podcast-flash', 'podcast-howitworks', 'podcast-teardown', 'podcast-lesson', 'podcast-profile', 'podcast-preview', 'podcast-diary'];
export const PART_LABEL = { morning: 'MORNING', short: 'SHORT', afternoon: 'AFTERNOON', evening: 'EVENING', weekly: 'WEEKLY', weekahead: 'WEEK AHEAD', special: 'SPECIAL', guide: 'GUIDE', podcast: 'PODCAST', 'podcast-daily': 'DAILY POD', 'podcast-weekly': 'WEEKLY POD', 'podcast-flash': 'FLASH', 'podcast-howitworks': 'HOW IT WORKS', 'podcast-lesson': 'LESSON', 'podcast-profile': 'PROFILES', 'podcast-teardown': 'TEARDOWN', 'podcast-preview': 'PREVIEW', 'podcast-diary': 'DIARY' };
export const SPEEDS = [1, 1.25, 1.5];
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

let FMT = null;                       // one formatter, made once
/** The London date (YYYY-MM-DD) of an ISO time, or null. */
export function londonDate(iso) {
  const ms = Date.parse(iso ?? ''); if (!Number.isFinite(ms)) return null;
  FMT ??= new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
  return FMT.format(new Date(ms));
}
/** 'Fri 27 Nov' for '2026-11-27' (the year is added when it is not `thisYear`). */
export function dayLabel(ymd, thisYear = null) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd ?? ''); if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${DOW[d.getUTCDay()]} ${+m[3]} ${MON[+m[2] - 1]}${thisYear && +m[1] !== +thisYear ? ` ${m[1]}` : ''}`;
}
/** London clock time 'HH:MM' of an ISO time. */
export function londonTime(iso) {
  const ms = Date.parse(iso ?? ''); if (!Number.isFinite(ms)) return '';
  return new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
}
const rank = p => { const i = PART_ORDER.indexOf(p); return i < 0 ? PART_ORDER.length : i; };

/** Items grouped by London day, newest day first; within a day by programme order, then by time. -> [{ day, label, items }] */
export function groupByDay(items, thisYear = null) {
  const by = new Map();
  for (const x of items ?? []) { const d = londonDate(x?.at); if (!d) continue; if (!by.has(d)) by.set(d, []); by.get(d).push(x); }
  return [...by.keys()].sort().reverse().map(day => ({ day, label: dayLabel(day, thisYear),
    items: by.get(day).sort((a, b) => rank(a.part) - rank(b.part) || Date.parse(a.at) - Date.parse(b.at)) }));
}

/** Filter: part ('' = all), from / to (London dates, inclusive, '' = open), q (words that must all be in the title, any case). */
export function filterItems(items, { part = '', from = '', to = '', q = '' } = {}) {
  const words = String(q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return (items ?? []).filter(x => {
    if (part && x.part !== part) return false;
    const d = londonDate(x.at); if (!d) return false;
    if (from && d < from) return false; if (to && d > to) return false;
    const t = String(x.title ?? '').toLowerCase();
    return words.every(w => t.includes(w));
  });
}
/** The programmes present in a list, in broadcast order (for the filter). */
export const partsIn = items => PART_ORDER.filter(p => (items ?? []).some(x => x.part === p));

/** '4:31', '1:02:05', '' */
export function clock(sec) {
  const s = Math.floor(Number(sec)); if (!Number.isFinite(s) || s < 0) return '';
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

// ── YouTube: every address is built from a checked id ──
export const isVideoId = id => YT_ID.test(String(id ?? ''));
export const thumbUrl = id => (isVideoId(id) ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : '');
export const embedUrl = id => (isVideoId(id) ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1` : '');
export const watchUrl = (id, format) => (!isVideoId(id) ? '' : format === 'short' ? `https://youtube.com/shorts/${id}` : `https://youtu.be/${id}`);

// ── the podcast player ──
/** Where to resume an episode: the saved position, unless it is in the first 5 s or the last 10 s (then from the start). */
export function resumeAt(saved, duration) {
  const s = Number(saved); if (!Number.isFinite(s) || s < 5) return 0;
  const d = Number(duration); if (Number.isFinite(d) && d > 0 && s > d - 10) return 0;
  return s;
}
/** The episode a link asks for (desk-terminal.html?ep=<id>#media, sent in the Telegram note of a private show), or ''. */
export const linkedEpisode = search => { const id = new URLSearchParams(String(search ?? '')).get('ep') ?? ''; return /^[A-Za-z0-9][A-Za-z0-9_-]{5,63}$/.test(id) ? id : ''; };
/** The next speed in SPEEDS after `now` (wraps). */
export const nextSpeed = now => SPEEDS[(SPEEDS.indexOf(+now) + 1) % SPEEDS.length];
/** The saved positions kept small: at most `max` episodes, the most recently played first. map = { id: { t, at } } */
export function trimPositions(map, max = 60) {
  const e = Object.entries(map && typeof map === 'object' ? map : {}).filter(([, v]) => v && Number.isFinite(+v.t)).sort((a, b) => (+b[1].at || 0) - (+a[1].at || 0)).slice(0, max);
  return Object.fromEntries(e);
}
/** A same-site path or an https address, else '' (the page never follows anything else). */
export const safeSrc = u => (/^\/api\/helix\/podcast\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.mp3(\?v=[a-z0-9]{1,12})?$/.test(String(u ?? '')) ? u : '');

// ── the day's score on a video card (the evening self-score and the fact check; GET /api/helix/media carries them as `scores`) ──
/** The day's score in one compact object from helix/scores/<date>.json and helix/factcheck/<date>.json: { claims, held, disputed } (disputed null when not fact-checked), or null. */
export function dayScore(score, fc) {
  const counts = score?.counts && typeof score.counts === 'object' ? Object.values(score.counts) : null;
  if (!counts && !fc) return null;
  let claims = 0, held = 0; for (const c of counts ?? []) if (Array.isArray(c)) { held += +c[0] || 0; claims += +c[1] || 0; }
  const disputed = fc && fc.counts ? +fc.counts.disagrees || 0 : null;
  return { claims: counts ? claims : null, held: counts ? held : null, disputed };
}
/** The card's line: "12 claims, 10 held, 0 numbers disputed" ('' when nothing is scored). Description of how the words held up, not a trading record. */
export function scoreText(s) {
  if (!s) return '';
  const a = [];
  if (Number.isFinite(s.claims) && s.claims > 0) a.push(`${s.claims} claim${s.claims === 1 ? '' : 's'}`, `${s.held} held`);
  if (Number.isFinite(s.disputed)) a.push(`${s.disputed} number${s.disputed === 1 ? '' : 's'} disputed`);
  return a.join(', ');
}

// ── the podcast release schedule (GET /api/helix/media `podcastSchedule`, from js/jarvis/helixPodcastPublic.js SCHEDULE): series and time, never the episodes ──
const SDAY = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
let WDF = null;
/** The London weekday of a time, 1 = Monday .. 7 = Sunday. */
export function londonWeekday(ms = Date.now()) {
  WDF ??= new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' });
  return SDAY.indexOf(WDF.format(new Date(ms))) || 0;
}
/** The rows to draw: { when: 'Mon 19:30' | 'Sun–Thu 17:45' | text, label, part, today, note?, private? }, fixed days first in week order. */
export function scheduleLines(schedule, ms = Date.now()) {
  const wd = londonWeekday(ms), out = [];
  for (const r of Array.isArray(schedule) ? schedule : []) {
    if (!r || typeof r.part !== 'string' || typeof r.label !== 'string') continue;
    const days = Array.isArray(r.days) ? r.days : Number.isInteger(r.day) ? [r.day] : [];
    const dayTxt = days.length > 1 ? `${SDAY[days[0]]}–${SDAY[days[days.length - 1]]}` : days.length ? SDAY[days[0]] : '';
    const when = [dayTxt, r.time || ''].filter(Boolean).join(' ') || 'Any day', note = r.when || '';
    out.push({ part: r.part, label: r.label, when, today: days.includes(wd), order: days.length === 1 ? days[0] : days.length ? 8 : 9, ...(note ? { note } : {}), ...(r.private ? { private: true } : {}) });
  }
  return out.sort((a, b) => a.order - b.order);
}

// js/core/officialCalendar.js: CORE BRAIN, layer 0/1. The dates of the big releases read from the statistics offices' OWN published schedules.
//
// WHY THIS FILE EXISTS (2026-12-23): the one calendar (js/core/eventCalendar.js) had confirmed dates only as far as the free lists reach (this week, about two
// weeks more), and beyond that an estimate from past dates, for the US, UK and Canada alone. The offices publish the real dates months ahead, and the estimates
// were days out against them (UK unemployment 15 January, published 19; UK GDP 13, published 15; US payrolls on a Thursday). A published date is 'confirmed' and
// replaces the estimate. Switzerland's office gives no list this server can read, so its rows stay estimates (SWISS_PAST gives the rule its past dates).
//
// Each source: url(s), a parser (reply -> [{ title, ms }] or [{ title, date }]) and a map from the office's title to the calendar's own event names, so a row here
// and the same release on ForexFactory's list are one release. Impact is only the default: the calendar uses the rating the release last carried.
// A source that fails keeps its last good rows (KV official_calendar_v1) with the error beside them. Tested in js/core/officialCalendar.test.mjs.
import { statFetch, URLS } from './officialStats.js';
import { fromWall, wall } from '../releaseCadence.js';
import { publishedAhead } from './publishedDates.js';

export const KV_KEY = 'official_calendar_v1', REFRESH_MS = 12 * 36e5, RETRY_MS = 60 * 60e3, SOON_MS = 10 * 60e3, SOON_N = 6, AHEAD_DAYS = 60;
const DAY = 864e5, fin = Number.isFinite;
const ent = s => String(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

// ── parsers ─────────────────────────────────────────────────────────────────
/** An iCalendar file: { title, date, hh, mm } on the office's own wall clock (hh null for a day without a time). */
export function icsEvents(text) {
  const t = String(text ?? '').replace(/\r?\n[ \t]/g, ''); if (!t.includes('BEGIN:VCALENDAR')) throw new Error('not a calendar file');
  return t.split('BEGIN:VEVENT').slice(1).map(b => { const d = /DTSTART[^:\n]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(b), s = /\nSUMMARY[^:\n]*:([^\r\n]*)/.exec(b);
    return d && s ? { title: s[1].replace(/\\,/g, ',').trim(), date: `${d[1]}-${d[2]}-${d[3]}`, hh: d[4] ? +d[4] : null, mm: d[5] ? +d[5] : null } : null; }).filter(Boolean);
}
/** One month of the ABS calendar page. */
export function absEvents(html) {
  if (!/release_calendar/.test(String(html))) throw new Error('not the ABS calendar page');
  return [...String(html).matchAll(/event-name">\s*([^<]+)<\/strong>[\s\S]{0,240}?<time datetime="([^"]+)"/g)].map(m => ({ title: ent(m[1]), ms: Date.parse(m[2]) }));
}
export const onsEvents = j => { if (!Array.isArray(j?.releases)) throw new Error('not an ONS release list');
  return j.releases.map(r => r.description ?? {}).filter(d => d.finalised && !d.cancelled && !/time series/i.test(d.title)).map(d => ({ title: ent(d.title), ms: Date.parse(d.release_date) })); };
export const statcanEvents = j => { if (!Array.isArray(j)) throw new Error('not the StatCan schedule'); return j.map(r => ({ title: ent(r.title), date: String(r.date).slice(0, 10) })); };
export const beaEvents = j => Object.entries(j ?? {}).flatMap(([title, v]) => (v?.release_dates ?? []).map(d => ({ title, ms: Date.parse(d) })));
/** Statistics Bureau of Japan's schedule tables: cells in reading order; a date without a year takes it from the last date read in that column. */
export function jpTable(html, cols) {
  const rows = [...String(html).matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(r => [...r[0].matchAll(/<t[dh][\s\S]*?<\/t[dh]>/gi)].map(c => ent(c[0]))), out = [], prev = {};
  const re = new RegExp(`^(${MONTHS.join('|')})\\s+(\\d{1,2})(?:,\\s*(\\d{4}))?$`, 'i');
  for (const r of rows) for (const [i, title] of Object.entries(cols)) {
    const m = re.exec(r[i] ?? ''); if (!m) continue;
    const mo = MONTHS.indexOf(m[1].toLowerCase()) + 1, p = prev[i]; if (!m[3] && !p) continue;
    const y = m[3] ? +m[3] : mo < p.mo ? p.y + 1 : p.y; prev[i] = { y, mo };
    out.push({ title, date: `${y}-${String(mo).padStart(2, '0')}-${m[2].padStart(2, '0')}` });
  }
  if (!out.length) throw new Error('no dates in the schedule table'); return out;
}
/** The Cabinet Office's GDP schedule: "(The First Preliminary) Monday, February 15, 2027". */
export function jpGdp(html) {
  const out = [...ent(html).matchAll(/\(The (First|Second) Preliminary\)\s+\w+day, (\w+) (\d{1,2}), (\d{4})/g)].map(m => ({ title: `GDP ${m[1]}`, date: `${m[4]}-${String(MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}` }));
  if (!out.length) throw new Error('no GDP dates on the page'); return out;
}

// ── the sources ─────────────────────────────────────────────────────────────
const months = now => [0, 1, 2].map(k => { const d = new Date(now), x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1)); return x.toISOString().slice(0, 7).replace('-', ''); });
const all = async (urls, as, parse, get) => (await Promise.all(urls.map(u => get(u, { as, timeoutMs: 45_000 })))).flatMap(parse);
// US jobs, prices and retail: the government's own schedule for the whole year (Office of Management and Budget, "Schedule of Release Dates for Principal Federal
// Economic Indicators for 2027", https://www.whitehouse.gov/wp-content/uploads/2026/10/FY2027-PFEI.pdf, read 2026-12-23). It is a PDF once a year, so the days are
// kept here, January to December; the Bureau of Labor Statistics refuses automated readers and the St. Louis Fed holds no dates past the current month. When the
// year is out this source reports an error on the calendar: add the next year's row.
export const US_YEARS = { 2027: { 'Employment Situation': [8, 5, 5, 2, 7, 4, 2, 6, 3, 8, 5, 3], 'US CPI': [13, 11, 10, 13, 12, 10, 14, 11, 14, 14, 10, 10], 'US PPI': [14, 12, 12, 14, 13, 11, 15, 10, 10, 15, 12, 15],
  'US Retail Sales': [15, 17, 16, 16, 14, 16, 16, 16, 16, 15, 16, 15], 'Employment Cost Index': [29, null, null, 30, null, null, 30, null, null, 29, null, null] } };
export const usEvents = () => Object.entries(US_YEARS).flatMap(([y, by]) => Object.entries(by).flatMap(([title, days]) => days.flatMap((d, i) => (d ? [{ title, date: `${y}-${String(i + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` }] : []))));
const gdpUS = ms => ['Final GDP q/q', 'Advance GDP q/q', 'Prelim GDP q/q'][wall(ms, 'US').m % 3];
// map entries: [title pattern, [event name, impact]...]; at = the office's usual time when its list gives only the day
export const SOURCES = [
  { id: 'abs', country: 'AU', label: 'Australian Bureau of Statistics release calendar', read: (get, now) => all(months(now).map(URLS.absCalendar), 'text', absEvents, get),
    map: [[/^Consumer Price Index, Australia/, ['CPI y/y', 'high']], [/^Labour Force, Australia$/, ['Employment Change', 'high'], ['Unemployment Rate', 'high']], [/^Wage Price Index/, ['Wage Price Index q/q', 'high']], [/National Income, Expenditure and Product/, ['GDP q/q', 'high']]] },
  { id: 'statsnz', country: 'NZ', label: 'Stats NZ release calendar', read: (get) => all([URLS.statsNzCalendar], 'text', icsEvents, get),
    map: [[/^Consumers price index:.*quarter/i, ['CPI q/q', 'high']], [/^Consumers price index: \w+ \d{4}$/i, ['CPI m/m', 'high']], [/^Labour market statistics:.*quarter/i, ['Employment Change q/q', 'high'], ['Unemployment Rate', 'high']], [/^Gross domestic product:.*quarter/i, ['GDP q/q', 'high']], [/^Retail trade survey:/i, ['Retail Sales q/q', 'high']], [/^Building consents issued:/i, ['Building Consents m/m', 'low']], [/^Overseas merchandise trade:/i, ['Trade Balance', 'low']]] },
  { id: 'eurostat', country: 'EU', label: 'Eurostat release calendar', at: [11, 0], read: (get) => all([URLS.eurostatCalendar], 'text', icsEvents, get),
    map: [[/^Flash estimate inflation euro area$/, ['CPI Flash Estimate y/y', 'medium'], ['Core CPI Flash Estimate y/y', 'medium']], [/^Unemployment$/, ['Unemployment Rate', 'medium']], [/^Preliminary flash estimate GDP/, ['Prelim Flash GDP q/q', 'medium']], [/^Flash estimate GDP and employment/, ['Flash GDP q/q', 'medium']], [/^Retail trade$/, ['Retail Sales m/m', 'low']], [/^Industrial production$/, ['Industrial Production m/m', 'low']], [/^International trade in goods$/, ['Trade Balance', 'low']]] },
  { id: 'statjp-cpi', country: 'JP', label: 'Statistics Bureau of Japan CPI schedule', at: [8, 30], read: (get) => all([URLS.jpCpiSchedule], 'text', h => jpTable(h, { 1: 'CPI Japan', 3: 'CPI Tokyo' }), get),
    map: [[/^CPI Japan$/, ['National Core CPI y/y', 'medium']], [/^CPI Tokyo$/, ['Tokyo Core CPI y/y', 'medium']]] },
  { id: 'statjp-lfs', country: 'JP', label: 'Statistics Bureau of Japan labour force schedule', at: [8, 30], read: (get) => all([URLS.jpLabourSchedule], 'text', h => jpTable(h, { 1: 'Labour force' }), get), map: [[/^Labour force$/, ['Unemployment Rate', 'medium']]] },
  { id: 'statjp-kakei', country: 'JP', label: 'Statistics Bureau of Japan household spending schedule', at: [8, 30], read: (get) => all([URLS.jpSpendingSchedule], 'text', h => jpTable(h, { 1: 'Household spending' }), get), map: [[/^Household spending$/, ['Household Spending y/y', 'low']]] },
  { id: 'esri', country: 'JP', label: 'Cabinet Office of Japan GDP schedule', at: [8, 50], read: (get) => all([URLS.jpGdpSchedule], 'text', jpGdp, get), map: [[/^GDP First$/, ['Prelim GDP q/q', 'medium']], [/^GDP Second$/, ['Final GDP q/q', 'low']]] },
  { id: 'ons', country: 'GB', label: 'ONS release calendar', read: (get) => all(['consumer price inflation', 'GDP', 'UK labour market', 'retail sales'].map(URLS.onsCalendar), 'json', onsEvents, get),
    map: [[/^Consumer price inflation, UK:/, ['CPI y/y', 'high'], ['Core CPI y/y', 'high']], [/^GDP monthly estimate, UK:/, ['GDP m/m', 'high']], [/^GDP first quarterly estimate, UK:/, ['Prelim GDP q/q', 'high']], [/^UK Labour Market:? \w+ \d{4}$/, ['Unemployment Rate', 'high'], ['Average Earnings Index 3m/y', 'high'], ['Claimant Count Change', 'high']], [/^Retail Sales[;,] Great Britain/i, ['Retail Sales m/m', 'high']]] },
  { id: 'statcan', country: 'CA', label: 'Statistics Canada release schedule', at: [8, 30], read: (get) => all([URLS.statcanSchedule], 'json', statcanEvents, get),
    map: [[/^Labour Force Survey$/, ['Employment Change', 'high'], ['Unemployment Rate', 'high']], [/^Consumer Price Index$/, ['CPI m/m', 'high'], ['Median CPI y/y', 'high'], ['Trimmed CPI y/y', 'high']], [/^Gross domestic product by industry$/, ['GDP m/m', 'high']], [/^Retail trade$/, ['Retail Sales m/m', 'high']], [/^Canadian international merchandise trade$/, ['Trade Balance', 'low']]] },
  { id: 'bea', country: 'US', label: 'US Bureau of Economic Analysis schedule', read: (get) => all([URLS.beaSchedule], 'json', beaEvents, get),
    map: [[/^Gross Domestic Product$/, [gdpUS, 'high']], [/^Personal Income and Outlays$/, ['Core PCE Price Index m/m', 'high']]] },
  { id: 'us-omb', country: 'US', label: 'US government release schedule (Office of Management and Budget)', at: [8, 30], read: async () => usEvents(),
    map: [[/^Employment Situation$/, ['Non-Farm Employment Change', 'high'], ['Unemployment Rate', 'high'], ['Average Hourly Earnings m/m', 'high']], [/^US CPI$/, ['CPI m/m', 'high'], ['CPI y/y', 'high'], ['Core CPI m/m', 'high']], [/^US PPI$/, ['PPI m/m', 'high'], ['Core PPI m/m', 'high']], [/^US Retail Sales$/, ['Retail Sales m/m', 'high'], ['Core Retail Sales m/m', 'high']], [/^Employment Cost Index$/, ['Employment Cost Index q/q', 'medium']]] },
];

/** A source's parsed events as calendar rows, from now to `days` ahead. An event with neither a time nor a usual time is dropped rather than guessed. */
export function rowsOf(src, events, now, days = AHEAD_DAYS) {
  const out = new Map();
  for (const e of events ?? []) {
    const hit = src.map.find(([re]) => re.test(e.title)); if (!hit) continue;
    let ms = e.ms; if (!fin(ms) && e.date) { const [hh, mm] = e.hh != null ? [e.hh, e.mm ?? 0] : src.at ?? []; if (hh == null) continue; const [y, m, d] = e.date.split('-').map(Number); ms = fromWall({ y, m, d, hh, mm }, src.country); }
    if (!fin(ms) || ms <= now || ms > now + days * DAY) continue;
    for (const [name, impact] of hit.slice(1)) { const event = typeof name === 'function' ? name(ms) : name; out.set(`${event}|${ms}`, { country: src.country, event, impact, ms, source: 'official', sourceName: src.label }); }
  }
  return [...out.values()];
}

/** Swiss CPI dates the office has printed itself. Its press release of 8 Jan 2026 (dam-api.bfs.admin.ch asset 36353838, page 2) gives the year's publication dates, the last of them 5 Jan 2027: the estimate
 *  from past dates said 4 Jan and led the Calendar with it. Read at source on 1 Jan 2027. Add the new year's list from the release of 5 Jan 2027. */
export const SWISS_AHEAD = ['2027-01-05'];
export const swissAhead = (now, days = AHEAD_DAYS) => SWISS_AHEAD.map(d => { const [y, m, day] = d.split('-').map(Number); return { country: 'CH', event: 'CPI m/m', impact: 'high', ms: fromWall({ y, m, d: day, hh: 8, mm: 30 }, 'CH'), source: 'official', sourceName: 'Swiss Federal Statistical Office' }; }).filter(r => r.ms > now && r.ms <= now + days * DAY);
/** The Swiss CPI and GDP dates before the store's own prints begin (ForexFactory history), for the estimate's rule: dates only, never shown. */
export const SWISS_PAST = [...['2024-09-03', '2024-10-03', '2024-11-01', '2024-12-03', '2025-01-07', '2025-02-13', '2025-03-05', '2025-04-03'].map(d => ['CPI m/m', 'high', d, 8, 30]),
  ...['2024-02-29', '2024-05-30', '2024-09-03', '2024-11-29', '2025-02-27'].map(d => ['GDP q/q', 'medium', d, 9, 0])]
  .map(([event, impact, d, hh, mm]) => { const [y, m, day] = d.split('-').map(Number); return { country: 'CH', event, impact, ms: fromWall({ y, m, d: day, hh, mm }, 'CH'), actual: null, src: 'past dates' }; });

// ── the reader: last good rows at once, a refresh behind them ───────────────
const _mem = { loaded: false, bySource: {}, tried: 0, soon: 0, p: null };
const dueNow = (h, now) => !h?.at || !!h.error || now - h.at > REFRESH_MS;

export async function refresh({ kv = null, now = Date.now(), get = statFetch, held = {} } = {}) {
  const by = { ...held }; let got = 0;
  await Promise.all(SOURCES.filter(s => dueNow(held[s.id], now)).map(async s => {
    try { const rows = rowsOf(s, await s.read(get, now), now, 130); if (!rows.length) throw new Error('no release found in the schedule'); by[s.id] = { at: now, rows, error: null }; got++; }   // held 130 days so a failure does not empty it
    catch (e) { by[s.id] = { at: held[s.id]?.at ?? null, rows: held[s.id]?.rows ?? [], error: String(e?.message ?? e).slice(0, 160) }; }
  }));
  if (kv && got) try { await kv.put(KV_KEY, JSON.stringify({ savedAt: now, bySource: by })); } catch (e) { console.warn('[official calendar] save:', e.message); }   // a failed save never costs the dates
  return by;
}
/** { rows, sources }: what is held now. The first call with nothing held waits for the schedules; later ones never wait. */
export async function officialCalendar({ kv = null, now = Date.now(), ...io } = {}) {
  if (!_mem.loaded) { _mem.loaded = true; try { const raw = kv ? await kv.get(KV_KEY) : null, j = raw ? JSON.parse(raw) : null; _mem.bySource = (j?.data ?? j)?.bySource ?? {}; } catch { /* nothing held */ } }
  const due = SOURCES.some(s => dueNow(_mem.bySource[s.id], now));
  // an office with nothing held is a release missing from the page: it is asked again every ten minutes for the first hour, then hourly like the rest
  const bare = _mem.soon < SOON_N && SOURCES.some(s => !_mem.bySource[s.id]?.rows?.length);
  if (due && !_mem.p && now - _mem.tried > (bare ? SOON_MS : RETRY_MS)) { _mem.tried = now; _mem.soon++; _mem.p = refresh({ kv, now, held: _mem.bySource, ...io }).then(by => { _mem.bySource = by; }).finally(() => { _mem.p = null; }); }
  if (_mem.p && !Object.values(_mem.bySource).some(s => s.rows?.length)) await _mem.p;
  return { rows: [...SOURCES.flatMap(s => (_mem.bySource[s.id]?.rows ?? []).filter(r => r.ms > now && r.ms <= now + AHEAD_DAYS * DAY)), ...swissAhead(now), ...publishedAhead(now, AHEAD_DAYS)],
    sources: SOURCES.map(s => ({ id: s.id, country: s.country, label: s.label, at: _mem.bySource[s.id]?.at ?? null, rows: _mem.bySource[s.id]?.rows?.length ?? 0, error: _mem.bySource[s.id]?.error ?? null })) };
}
export const _reset = () => Object.assign(_mem, { loaded: false, bySource: {}, tried: 0, soon: 0, p: null });

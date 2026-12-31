/**
 * The calendar past ForexFactory's week (review 2026-11-27). ForexFactory publishes only the current week (its next-week file 404s), so from
 * Thursday the terminal showed no releases ahead: the Calendar tab said "No events", the Overview said "no high-impact release in sight" with
 * ISM and payrolls days away. Nasdaq publishes forward lists but rates nothing, and a word pattern called every CPI, retail or GDP row "High"
 * (German state CPIs, Japan's large-scale retail).
 *
 * This rates each forward Nasdaq row with ForexFactory's OWN impact for the same release, read from the surprise store's live rows (which keep
 * ForexFactory's name and rating), using the live reader's name rules (js/surpriseReader.js nameWords). A row that matches no ForexFactory
 * release is left out rather than guessed. Pure: no fetch, no clock (pass `now`). Tested in js/calendarAhead.test.mjs.
 */
import { nameWords, HARMLESS, parseValue } from './surpriseReader.js';
import { FOMC_MEETINGS, minutesDate } from './fomcCalendar.js';
import { usMarketDays } from './marketCalendars.js';
import { ECB_MEETINGS } from './ecbCalendar.js';
import { BOE_MEETINGS } from './boeCalendar.js';
import { BOJ_MEETINGS } from './bojCalendar.js';
import { BOC_MEETINGS } from './bocCalendar.js';
import { RBA_MEETINGS } from './rbaCalendar.js';
import { RBNZ_MEETINGS } from './rbnzCalendar.js';
import { SNB_MEETINGS } from './snbCalendar.js';

/** Nasdaq country -> the calendar's code. ForexFactory files every euro-area print under EUR (EU), naming the member state in the title. */
export const NAS_CC = { 'United States': 'US', 'Euro Zone': 'EU', Germany: 'EU', France: 'EU', Italy: 'EU', Spain: 'EU', 'United Kingdom': 'GB', Japan: 'JP', Switzerland: 'CH', Australia: 'AU', 'New Zealand': 'NZ', Canada: 'CA' };
const MEMBER = { Germany: 'German', France: 'French', Italy: 'Italian', Spain: 'Spanish' };
const RANK = { high: 3, medium: 2, low: 1 };

/**
 * ForexFactory's rating per release, from stored rows ({ country, event, impact, ms }): { [cc]: [{ name, words, impact }] }, the latest rating
 * of each release name. Only rows from `since` on count (the store's older backfill came from another vendor with other names and ratings).
 */
export function impactIndex(rows = [], { since = 0 } = {}) {
  const latest = new Map(), printed = new Map();
  for (const r of rows ?? []) {
    // Nasdaq-sourced rows ("Large Scale Retail Sales YoY", "CPI, n.s.a") carry a guessed rating under Nasdaq's names: rating a Nasdaq row
    // with them would only repeat the guess, so the index is ForexFactory's names and ratings alone
    if (/^nasdaq/i.test(String(r?.src ?? ''))) continue;
    const imp = String(r?.impact ?? '').toLowerCase(); if (!RANK[imp] || !(Number(r.ms) >= since)) continue;
    const k = `${String(r.country).toUpperCase()}|${String(r.event ?? '').trim().toLowerCase()}`, had = latest.get(k);
    if (!had || Number(r.ms) > had.ms) latest.set(k, { k, cc: String(r.country).toUpperCase(), name: String(r.event).trim(), impact: imp, ms: Number(r.ms) });
    // the latest print of each release (and its later revision): a forward row's `previous` is this number, which says which period it is
    if (r.actual != null && r.actual !== '' && !(Number(r.ms) <= (printed.get(k)?.ms ?? -Infinity))) printed.set(k, { ms: Number(r.ms), actual: String(r.actual), revised: r.revised != null ? String(r.revised) : null });
  }
  const out = {};
  for (const x of latest.values()) { const w = new Set(nameWords(x.name)), p = printed.get(x.k); if (w.size) (out[x.cc] ??= []).push({ name: x.name, words: w, impact: x.impact, last: p?.actual ?? null, lastRevised: p?.revised ?? null }); }
  return out;
}

/**
 * ForexFactory's release for one Nasdaq row ({ country, event }), or null: the best word match among the country's releases (Jaccard), where a
 * word one side has and the other lacks ("Baden Wuerttemberg", "Large Scale", "Core") counts against it. Releases that differ only by period
 * (CPI m/m and CPI y/y) share a name here, so the higher rating of the two is taken. At 0.8 one unmatched word in a three-word name is
 * already too many: "German Bavaria CPI", "U6 Unemployment Rate" and "Private Nonfarm Payrolls" are not their headline releases.
 */
export function rateRow(row, index, { min = 0.8 } = {}) {
  const cc = NAS_CC[row?.country]; if (!cc) return null;
  const pre = MEMBER[row.country], event = String(row.event ?? '').trim();
  const W = new Set(nameWords(pre && !new RegExp(`^${pre}\\b`, 'i').test(event) ? `${pre} ${event}` : event)); if (!W.size) return null;
  let best = null, bestJ = 0, ties = [];
  for (const s of index?.[cc] ?? []) {
    let inter = 0; for (const w of W) if (s.words.has(w)) inter++;
    if (!inter) continue;
    const loose = [...W].filter(w => !s.words.has(w) && !HARMLESS.has(w)).length + [...s.words].filter(w => !W.has(w) && !HARMLESS.has(w)).length;
    const j = inter / (inter + loose);
    if (j > bestJ) ties = [s]; else if (j === bestJ) ties.push(s);
    if (j > bestJ || (j === bestJ && best && RANK[s.impact] > RANK[best.impact])) { best = s; bestJ = j; }
  }
  // `cands`: every release tied at the best score (CPI m/m and CPI y/y share a name once the period is dropped); forwardEvents picks the period
  return best && bestJ >= min ? { cc, name: best.name, impact: best.impact, score: +bestJ.toFixed(2), cands: ties } : null;
}

/**
 * ForexFactory's own rating for Australia's headline releases, for when the store holds no ForexFactory row of that name (2026-12-31: Australian inflation on 6 January and jobs on
 * 21 January were in Nasdaq's list and left out, because the statistics office refuses us and the store had only Nasdaq's names). Read from the held ForexFactory file
 * (data/calendar/ff_calendar_2007_2025.csv), where every one of these is "High Impact Expected". A rating in the store always wins.
 */
export const KNOWN = { AU: ['CPI y/y', 'Employment Change', 'Unemployment Rate', 'Wage Price Index q/q', 'GDP q/q'] };
export function withKnown(index = {}) {
  const out = { ...index };
  for (const [cc, names] of Object.entries(KNOWN)) {
    const had = index?.[cc] ?? [], key = n => [...new Set(nameWords(n))].sort().join(' '), have = new Set(had.map(s => [...s.words].sort().join(' ')));
    out[cc] = [...had, ...names.filter(n => !have.has(key(n))).map(name => ({ name, words: new Set(nameWords(name)), impact: 'high', last: null, lastRevised: null }))];
  }
  return out;
}
/**
 * Australia's monthly inflation row stands alone. Nasdaq lists it beside "CPI" rows that carry the last QUARTER's figures as their previous (3.9% beside the month's 4.9%), so outside a quarterly
 * release (the last ten days of January, April, July and October) those rows are left out.
 */
function monthlyCpiOnly(rows) {
  const M = new Set(rows.filter(x => x?.country === 'Australia' && /^monthly cpi indicator$/i.test(String(x.event).trim())).map(x => Number(x.ms)));
  const quarter = ms => { const d = new Date(ms); return d.getUTCMonth() % 3 === 0 && d.getUTCDate() >= 20; };
  return M.size ? rows.filter(x => !(x?.country === 'Australia' && M.has(Number(x.ms)) && !quarter(Number(x.ms)) && /^cpi$/i.test(String(x.event).trim()))) : rows;
}

const PERIOD = n => (/y\/y|\byoy\b/i.test(n) ? 'y/y' : /m\/m|\bmom\b/i.test(n) ? 'm/m' : /q\/q|\bqoq\b/i.test(n) ? 'q/q' : null);
const near = (a, b) => { const x = parseValue(a), y = parseValue(b); return !!(x && y && x.unit === y.unit && Math.abs(x.v - y.v) <= (x.unit === '%' ? 0.0501 : Math.max(1e-9, Math.abs(y.v) * 0.01))); };
const clean = v => String(v ?? '').replace(/&nbsp;/gi, '').trim() || null;

/**
 * One Nasdaq name at one time can be two releases (US "PPI" = the m/m and the y/y; UK "CPI" likewise; "Housing Starts" = the level and the
 * % change), with nothing in the row to say which (validation 2026-12-11: US PPI was shown as "PPI m/m" with the y/y's 6.5% as its previous,
 * UK CPI as "CPI y/y" with the m/m's 0.5%). Each row is named by its `previous`: the release whose latest print (or its revision) it equals.
 * Failing that, a % pair of clearly different sizes (3x, as js/nasdaqReleases.js nameAmbiguous) is named by size, the smaller the m/m or q/q.
 * A row left over once every candidate is named is a period ForexFactory does not list, and is dropped. If no row can be named, one row is
 * kept with no previous or consensus and `periodUnknown`, rather than a number from the wrong period.
 */
function namePeriods(rows, cands) {
  const named = new Map(), used = new Set();
  for (const g of rows) {
    const hits = cands.filter(c => !used.has(c) && (near(g.prev, c.last) || near(g.prev, c.lastRevised)));
    if (hits.length === 1) { named.set(g, hits[0]); used.add(hits[0]); }
  }
  const left = rows.filter(g => !named.has(g));
  if (left.length === 2) {
    const [a, b] = left.map(g => parseValue(g.prev)), big = (x, y) => Math.abs(x.v) >= 3 * Math.abs(y.v) && Math.abs(x.v) >= 0.5;
    if (a?.unit === '%' && b?.unit === '%' && (big(a, b) || big(b, a))) {
      const [small, large] = big(b, a) ? left : [left[1], left[0]];
      const short = cands.find(c => !used.has(c) && ['m/m', 'q/q'].includes(PERIOD(c.name))), long = cands.find(c => !used.has(c) && PERIOD(c.name) === 'y/y');
      if (short) { named.set(small, short); used.add(short); }
      if (long) { named.set(large, long); used.add(long); }
    }
  }
  return named;
}

/**
 * Forward Nasdaq rows ({ ms, country, event, released, raw: { consensus, previous } }) -> calendar events in the /api/events shape
 * ({ country, event, impact, time, ms, estimate, prev, actual }) for the gate countries, rated, one per release and time, after `after` (ms).
 * `decisions` (cbDecisions): rate decisions from the central banks' own calendars, added where no Nasdaq row stands for them (Nasdaq lists
 * the BoJ's press conference, not its decision, so the 2026-12-18 BoJ was missing).
 */
export function forwardEvents(nasRows = [], index, { now, after = now, decisions = [] } = {}) {
  index = withKnown(index);
  const groups = new Map();
  for (const x of monthlyCpiOnly(nasRows ?? [])) {
    if (!x || x.released || !(Number(x.ms) > after)) continue;
    const r = rateRow(x, index); if (!r) continue;
    const pre = MEMBER[x.country], event = pre && !new RegExp(`^${pre}\\b`, 'i').test(x.event) ? `${pre} ${x.event}` : x.event;
    const key = `${r.cc}|${String(event).toLowerCase()}|${x.ms}`, cons = clean(x.raw?.consensus), prev = clean(x.raw?.previous);
    const list = groups.get(key) ?? groups.set(key, []).get(key);
    // the same release listed twice (same previous): one copy, the one with a consensus
    const twin = list.find(g => g.prev === prev); if (twin) { if (!twin.cons && cons) twin.cons = cons; continue; }
    list.push({ x, r, event, cons, prev });
  }
  const out = [];
  const emit = (g, name, impact, extra = {}) => out.push({ country: g.r.cc, event: g.event, impact, time: new Date(g.x.ms).toISOString().replace('T', ' ').slice(0, 19), ms: g.x.ms,
    estimate: g.cons, prev: g.prev, actual: null, source: 'nasdaq', ratedAs: name, ...extra });
  for (const list of groups.values()) {
    if (list.length === 1) { const g = list[0]; emit(g, g.r.name, g.r.impact); continue; }
    const named = namePeriods(list, list[0].r.cands ?? []);
    if (!named.size) { const g = list[0]; emit({ ...g, cons: null, prev: null }, g.r.name, g.r.impact, { periodUnknown: true }); continue; }
    for (const [g, c] of named) { const p = PERIOD(c.name); emit({ ...g, event: p && !PERIOD(g.event) ? `${g.event} ${p}` : g.event }, c.name, c.impact); }
  }
  for (const d of decisions ?? []) {
    if (!(Number(d.ms) > after)) continue;
    const rate = (index?.[d.cc] ?? []).find(s => s.name.toLowerCase() === d.name.toLowerCase());
    if (out.some(e => e.country === d.cc && String(e.ratedAs).toLowerCase() === d.name.toLowerCase() && Math.abs(e.ms - d.ms) < 18 * 36e5)) continue;
    out.push({ country: d.cc, event: d.name, impact: rate?.impact ?? 'high', time: new Date(d.ms).toISOString().replace('T', ' ').slice(0, 19), ms: d.ms,
      estimate: null, prev: rate?.last ?? null, actual: null, source: 'cb-calendar', ratedAs: d.name, ...(d.tentative ? { timeTentative: true } : {}) });
  }
  return out.sort((a, b) => a.ms - b.ms);
}

/** Wall time in a zone -> epoch ms. */
function zonedMs(day, hh, mm, tz) {
  const guess = Date.parse(`${day}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`);
  const n = /^(\d{2})\/(\d{2})\/(\d{4}),?\s+(\d{2}):(\d{2})/.exec(new Date(guess).toLocaleString('en-GB', { timeZone: tz, hourCycle: 'h23' }));
  return n ? guess - (Date.UTC(+n[3], +n[2] - 1, +n[1], +n[4], +n[5]) - guess) : guess;
}
// Each bank's decision: its calendar (decision day), ForexFactory's name for the release, and the announcement's local time. The BoJ has no fixed
// time (around noon Tokyo), so its row is marked tentative.
const BANKS = [
  ['US', 'Federal Funds Rate', FOMC_MEETINGS, 14, 0, 'America/New_York'], ['EU', 'Main Refinancing Rate', ECB_MEETINGS, 14, 15, 'Europe/Berlin'],
  ['GB', 'Official Bank Rate', BOE_MEETINGS, 12, 0, 'Europe/London'], ['JP', 'BOJ Policy Rate', BOJ_MEETINGS, 12, 0, 'Asia/Tokyo', true],
  ['CA', 'Overnight Rate', BOC_MEETINGS, 9, 45, 'America/Toronto'], ['AU', 'Cash Rate', RBA_MEETINGS, 14, 30, 'Australia/Sydney'],
  ['NZ', 'Official Cash Rate', RBNZ_MEETINGS, 14, 0, 'Pacific/Auckland'], ['CH', 'SNB Policy Rate', SNB_MEETINGS, 9, 30, 'Europe/Zurich'],
];
/** Rate decisions between `from` and `to` (ms) from the eight banks' calendars: [{ cc, name, ms, tentative }]. Pure. */
export function cbDecisions({ from, to } = {}) {
  const out = [];
  for (const [cc, name, meetings, hh, mm, tz, tentative] of BANKS) for (const m of meetings ?? []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(m?.date ?? ''))) continue;
    const ms = zonedMs(m.date, hh, mm, tz);
    if (ms >= from && ms <= to) out.push({ cc, name, ms, ...(tentative ? { tentative: true } : {}) });
  }
  return out.sort((a, b) => a.ms - b.ms);
}

/**
 * Scheduled central-bank documents between `from` and `to`: the FOMC minutes (the Fed publishes them three weeks after the meeting, 14:00 New York) and the SNB's
 * summary of its discussion (the bank's own dates, js/snbCalendar.js). They carry no number. The ECB accounts, RBA and BoJ minutes have no dated source here, so they are left out.
 */
export function cbDocuments({ from, to } = {}) {
  const out = [], add = (cc, name, impact, ms) => { if (ms >= from && ms <= to) out.push({ country: cc, event: name, impact, kind: 'document', ms, numberless: true, source: 'cb-calendar' }); };
  for (const m of FOMC_MEETINGS) add('US', 'FOMC Meeting Minutes', 'high', zonedMs(minutesDate(m.date), 14, 0, 'America/New_York'));
  for (const m of SNB_MEETINGS) if (m.summaryOn) add('CH', 'SNB Summary of Monetary Policy Discussion', 'medium', zonedMs(m.summaryOn, 9, 30, 'Europe/Zurich'));
  return out.sort((a, b) => a.ms - b.ms);
}
/**
 * The US ISM surveys by the institute's own rule: manufacturing on the first business day of the month, services on the third, 10:00 New York. Its dated list needs a
 * login, so each row is 'expected', a day either way, and gives way to any published row (js/core/eventCalendar.js buildRows).
 */
export function ismDates({ from, to } = {}) {
  const out = [], a = new Date(from), shut = new Map();
  for (let k = 0; ; k++) {
    const first = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + k, 1)); if (first.getTime() > to) break;
    const y = first.getUTCFullYear(), m = first.getUTCMonth(); if (!shut.has(y)) shut.set(y, new Set(usMarketDays(y).filter(d => d.kind === 'closed' && d.name !== 'Good Friday').map(d => d.date)));
    const days = []; for (let d = 1; days.length < 3; d++) { const t = new Date(Date.UTC(y, m, d)), s = t.toISOString().slice(0, 10); if (t.getUTCDay() % 6 && !shut.get(y).has(s)) days.push(s); }
    for (const [event, day] of [['ISM Manufacturing PMI', days[0]], ['ISM Services PMI', days[2]]]) {
      const ms = zonedMs(day, 10, 0, 'America/New_York');
      if (ms >= from && ms <= to) out.push({ country: 'US', event, impact: 'high', ms, source: 'ism-rule', certainty: 'expected', marginDays: 1, cadence: 'monthly' });
    }
  }
  return out;
}

// ── /api/calendar-events between the CSV archive's end and the live week (validation 2026-12-11) ──
// Every window there came back ok:true with zero rows, which read as a clear diary. The surprise store keeps ForexFactory's names and ratings
// for the releases it captured, so it fills that span; a week or more with no stored row of any kind is reported as a hole (missing data).
const CCY = { US: 'USD', EU: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', GB: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', CN: 'CNY' };
/** Surprise-store rows between from and to (ms) as calendar markers { ms, ccy, rank, event, src }, plus every stored instant there (held). */
export function storeCalendarRows(rows = [], { from, to, minRank = 0, ccys = null } = {}) {
  const out = [], held = [];
  for (const e of rows ?? []) {
    const ms = Number(e?.ms); if (!(ms >= from && ms <= to)) continue;
    held.push(ms);
    const ccy = CCY[String(e.country ?? '').toUpperCase()] ?? e.country, rank = RANK[String(e.impact ?? '').toLowerCase()] ?? 0;
    if (rank >= minRank && (!ccys || ccys.has(ccy))) out.push({ ms, ccy, rank, event: e.event, src: 'surprise-store' });
  }
  return { rows: out.sort((a, b) => a.ms - b.ms), held: held.sort((a, b) => a - b) };
}
/** Spans of at least minGapMs (a week) inside [from, to] with no held instant: [{ from, to }] as dates. */
export function calendarHoles(from, to, held = [], minGapMs = 7 * 864e5) {
  if (!(to > from)) return [];
  const pts = [from, ...held.filter(t => t >= from && t <= to), to], out = [];
  for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] >= minGapMs) out.push({ from: new Date(pts[i - 1]).toISOString().slice(0, 10), to: new Date(pts[i]).toISOString().slice(0, 10) });
  return out;
}

/** ForexFactory's names in the surprise store run from here (the server's /api/calendar-ahead index uses the same date). */
export const FF_NAMES_SINCE = Date.parse('2025-04-05T00:00:00Z');
const _cell = v => { const s = String(v ?? '').replace(/&nbsp;|&#160;| /gi, '').trim(); return s || null; };

/**
 * THE WEEK FROM NASDAQ, when ForexFactory refuses (2026-12-12: production drew 429s and the week calendar went blank). Nasdaq rows
 * ({ ms, country, event, released, raw }) in [from, to) -> the fetchWeekEvents shape ({ country, event, impact, time, ms, estimate, prev, actual,
 * source 'nasdaq', ratedAs }), released rows included with their actual. Impact is ForexFactory's own rating for the same release (rateRow), so
 * 'high' means what it means on a ForexFactory week; a row that matches no ForexFactory release is left out rather than guessed. Values stay
 * Nasdaq's strings ("0.2%", "193K"), the same form ForexFactory's are in. Nasdaq names m/m and y/y prints alike ("CPI"), so rows that share a
 * name and time are kept apart by their figures and keep Nasdaq's name: which of the two each is cannot be told from the feed.
 */
export function weekEvents(nasRows = [], index, { from = -Infinity, to = Infinity } = {}) {
  const out = new Map();
  for (const x of nasRows ?? []) {
    if (!x || !(Number(x.ms) >= from && Number(x.ms) < to)) continue;
    const r = rateRow(x, index); if (!r) continue;
    const pre = MEMBER[x.country], event = pre && !new RegExp(`^${pre}\\b`, 'i').test(x.event) ? `${pre} ${x.event}` : x.event;
    const estimate = _cell(x.raw?.consensus), prev = _cell(x.raw?.previous), actual = x.released ? _cell(x.raw?.actual) : null;
    const key = `${r.cc}|${String(event).toLowerCase()}|${x.ms}|${estimate}|${prev}|${actual}`;
    if (out.has(key)) continue;
    out.set(key, { country: r.cc, event, impact: r.impact, time: new Date(x.ms).toISOString().replace('T', ' ').slice(0, 19), ms: x.ms,
      estimate, prev, actual, source: 'nasdaq', ratedAs: r.name });
  }
  return [...out.values()].sort((a, b) => a.ms - b.ms);
}

/**
 * THE WEEK'S FEED HELD TO THE ONE CALENDAR (2026-12-31). The forward list called euro-area flash inflation "CPI y/y, low" while the core calendar has it as "CPI Flash Estimate y/y, high",
 * so Helix and the podcast read a different next big release from the Calendar tab. For each confirmed, upcoming, high-impact core row of the next `days`: the feed's row for the same
 * country, minute and print takes the core's name and impact; when the feed has no row for that print, the core's is added. A date only worked out (certainty 'expected') is never added.
 */
const _print = e => String(e ?? '').toLowerCase().replace(/\b(flash|estimate|prelim(inary)?|final|advance)\b/g, ' ').replace(/non-farm/g, 'nonfarm').replace(/[^a-z0-9/]+/g, ' ').trim();
export function withCore(feed, core, { now = Date.now(), days = 14 } = {}) {
  const at = (e, ev) => `${String(e.country ?? '').toUpperCase()}|${Math.round(Number(e.ms) / 60_000)}|${_print(ev)}`, out = (feed ?? []).map(e => ({ ...e })), by = new Map(out.map(e => [at(e, e.event), e]));
  for (const x of core ?? []) {
    if (x.impact !== 'high' || x.status !== 'upcoming' || x.certainty === 'expected' || x.kind === 'holiday' || !(x.ms > now && x.ms < now + days * 864e5)) continue;
    const e = by.get(at(x, x.event));
    if (e) { if (e.impact !== 'high') Object.assign(e, { event: x.event, impact: 'high' }); continue; }
    const row = { country: x.country, event: x.event, impact: 'high', time: new Date(x.ms).toISOString().slice(0, 19).replace('T', ' '), ms: x.ms, estimate: x.estimate ?? null, prev: x.prev ?? null, actual: null, source: x.source ?? 'core' };
    out.push(row); by.set(at(x, x.event), row);
  }
  return out.sort((a, b) => a.ms - b.ms);
}

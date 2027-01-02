// js/core/daysLike.js: CORE BRAIN, layer 3 (derived). Dataset: DAYS LIKE TODAY.
// Owner, 2026-12-30: "build days like today, but check we dont have it already", after the lecture on conditional probability. What was already here, and stays where it is:
//   js/analogue.js            past days whose 20-session moves in a few markets looked like today's (Macro > Markets & FX)
//   core release-scenarios    the half hour after past releases
//   core market-stats         base rates by session range and by the clock
// None of them answers "on days that START in these conditions, how big is the day, against every other day?" for one market. That is this file, and only that.
//
// THE CONDITIONS are all known before the day begins (no lookahead): the VIX's last close, how big yesterday was, and whether a big release is on the calendar for the market's currencies.
// Each one cuts the history into groups that do not overlap and leave nothing out (a partition), so the groups can be compared with each other and with all days.
// THE MEASURE is the day's high-to-low range over its own recent normal (the median of the 60 days before it), so a quiet year and a wild one count alike. It is never turned into pips or a
// percent range: the terminal has ONE size of day (the QLIKE median) and this must not read as a second.
// THE CHECK: a 90% interval by resampling whole calendar months (days in a month are alike, so they are not separate evidence). Interval across "same as all days" = no clear difference, said so.
// Release days: a month where the store holds too few prints is UNKNOWN and left out of that condition, never counted as "no release" (the US store has a hole from 2025-04 to 2026-09).
// How far, never which way: the up-day count is shown as a count. Descriptive, not a tested signal. Pure. Tested in daysLike.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { EDGE_SAY } from '../terminal/macroLeadCore.js';

export const DATASET = 'days-like', VERSION = 'days-like-1';
export const MIN_N = 40, BACK = 60, BOOT = 400, SEED = 20261230;
const fin = v => typeof v === 'number' && Number.isFinite(v);
export const median = a => { const s = a.filter(fin).sort((x, y) => x - y), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))] : null; };
/** A daily bar opens at 17:00 New York the evening before: its trading day is the date twelve hours later. */
export const dayOf = sec => new Date((sec + 43200) * 1000).toISOString().slice(0, 10);
export const VIX_CUTS = [[0, 16, 'calm'], [16, 22, 'ordinary'], [22, Infinity, 'nervous']];
export const PREV_CUTS = [[0, 0.75, 'small'], [0.75, 1.35, 'ordinary'], [1.35, Infinity, 'big']];
const cut = (cuts, v) => (fin(v) ? cuts.find(c => v >= c[0] && v < c[1])?.[2] ?? null : null);
export const BIG = /rate decision|interest rate|bank rate|cash rate|policy rate|refinancing|fomc|federal funds|non-?farm (employment|payroll)|unemployment rate|employment change|\bism\b[^|]*\bpmi\b|\bcpi\b|consumer price|\bgdp\b/i;
const CC = { US: 'USD', EU: 'EUR', EMU: 'EUR', EA: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF' };
export const ccyOf = r => { const c = String(r?.ccy ?? r?.currency ?? r?.country ?? '').toUpperCase(); return CC[c] ?? (c.length === 3 ? c : null); };
const isHigh = r => /high/i.test(String(r?.impact ?? '')) || r?.tier === 1 || r?.impact === 3;
const nyDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

/** For the market's currencies: big(day) -> true, false, or null where the store does not cover that month for every one of them. */
export function releaseDays(store, ccys) {
  const days = new Set(), months = Object.fromEntries(ccys.map(c => [c, new Map()]));
  for (const r of store ?? []) { const c = ccyOf(r); if (!months[c] || !fin(+r.ms) || !isHigh(r)) continue; const d = nyDay(+r.ms), m = d.slice(0, 7); months[c].set(m, (months[c].get(m) ?? 0) + 1); if (BIG.test(r.event ?? '')) days.add(d); }
  // covered = at least half of that currency's own usual month (Japan has few high-impact releases, the US many), and at least one
  const need = Object.fromEntries(ccys.map(c => [c, Math.max(1, (median([...months[c].values()]) ?? 1) / 2)]));
  return d => (ccys.length && ccys.every(c => (months[c].get(d.slice(0, 7)) ?? 0) >= need[c]) ? days.has(d) : null);
}
/** One row per finished day: { day, r (range over its recent normal), up, vix, prev, rel } with every condition as it stood before the day. */
export function daysOf({ bars, vix, big = () => null, today }) {
  const B = (bars ?? []).filter(b => fin(b?.high) && fin(b?.low) && b.open > 0).map(b => ({ day: dayOf(b.time), rg: (b.high - b.low) / b.open, up: b.close > b.open })).filter(b => ![0, 6].includes(new Date(`${b.day}T12:00:00Z`).getUTCDay()));
  const V = Object.entries(vix ?? {}).filter(([, v]) => fin(v)).sort((a, b) => (a[0] < b[0] ? -1 : 1)); let vi = -1;
  const rowAt = (day, i) => { const past = B.slice(Math.max(0, i - BACK), i); if (past.length < BACK) return null; const n = median(past.map(b => b.rg)); while (vi + 1 < V.length && V[vi + 1][0] < day) vi++;
    const v = V[vi], fresh = v && (Date.parse(day) - Date.parse(v[0])) / 864e5 <= 6;
    return { day, n, vix: cut(VIX_CUTS, fresh ? v[1] : null), vixAt: fresh ? v : null, prevR: past.at(-1).rg / n, prev: cut(PREV_CUTS, past.at(-1).rg / n), rel: big(day) }; };
  const done = B.findIndex(b => b.day >= today), end = done < 0 ? B.length : done, rows = [];
  for (let i = BACK; i < end; i++) { const x = rowAt(B[i].day, i); if (x) rows.push({ ...x, r: B[i].rg / x.n, up: B[i].up }); }
  return { rows, now: rowAt(today, end) };
}
/** A group against all days: the median range over normal, its 90% interval by resampling months, and the word. seed fixed, so the same data gives the same answer. */
export function compare(group, all) {
  const n = group.length, mid = median(group.map(x => x.r)), base = median(all.map(x => x.r)); if (!n || !base) return { n, pct: null, lo: null, hi: null, word: 'none' };
  const by = new Map(); for (const x of all) { const m = x.day.slice(0, 7); (by.get(m) ?? by.set(m, { g: [], a: [] }).get(m)).a.push(x.r); } for (const x of group) by.get(x.day.slice(0, 7))?.g.push(x.r);
  const M = [...by.values()], out = []; let s = SEED; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let k = 0; k < BOOT; k++) { const g = [], a = []; for (let i = 0; i < M.length; i++) { const m = M[Math.floor(rnd() * M.length)]; g.push(...m.g); a.push(...m.a); } const x = median(g), y = median(a); if (fin(x) && y) out.push((x / y - 1) * 100); }
  // with fewer than MIN_N other days there is nothing to compare the group with
  if (all.length - n < MIN_N) return { n, pct: null, lo: null, hi: null, word: 'nocomp', up: group.filter(x => x.up).length };
  const lo = q(out, 0.05), hi = q(out, 0.95), up = group.filter(x => x.up).length;
  return { n, months: new Set(group.map(x => x.day.slice(0, 7))).size, pct: (mid / base - 1) * 100, lo, hi, word: n < MIN_N ? 'few' : lo > 0 ? 'bigger' : hi < 0 ? 'smaller' : 'same', up, big: group.filter(x => x.r > 1.5).length / n, bigAll: all.filter(x => x.r > 1.5).length / all.length };
}
const IDX = new Set(['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100']), isFx = m => /^(USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD){2}$/.test(m);
const FOR = { 'forecast-miss-month-end-fx': isFx, 'forecast-miss-shock-fx': isFx, 'forecast-miss-shock-idx': m => IDX.has(m), 'vix-inversion': m => ['SPX500', 'NQ', 'USDJPY', 'GOLD'].includes(m) };
/** The TESTED conditions that are on today for this market (/api/regime-board edges, js/stateLayers.js): the ones our audit re-ran and that held. Fragile ones are left out. */
export const testedToday = (market, edges) => (edges ?? []).filter(e => e?.active === true && (e.grade === 'ROBUST' || e.grade === 'PLAUSIBLE') && FOR[e.id]?.(market) && EDGE_SAY[e.id]).map(e => ({ id: e.id, grade: e.grade, text: EDGE_SAY[e.id] }));
const KEYS = ['vix', 'rel', 'prev'];
/** The answer: today's conditions, each on its own, then all together; a condition is dropped (yesterday's size first) until at least MIN_N days match, and the drop is named. */
export function build({ market, name = market, bars, vix, store, ccys = [], todayEvents = [], edges = [], today }) {
  const big = releaseDays(store, ccys), { rows, now } = daysOf({ bars, vix, big, today }); if (!now || rows.length < 250) return { ok: false, market, why: 'not enough daily history is held for this market' };
  const ev = todayEvents.filter(e => ccys.includes(ccyOf(e)) && isHigh(e) && BIG.test(e.event ?? '') && nyDay(+e.ms) === today), t = { vix: now.vix, prev: now.prev, rel: ccys.length ? ev.length > 0 : null };
  const one = k => { const all = rows.filter(x => x[k] != null); return t[k] == null ? { key: k, value: null } : { key: k, value: t[k], ...compare(all.filter(x => x[k] === t[k]), all) }; };
  let use = KEYS.filter(k => t[k] != null), hit = [], all = []; const dropped = [];
  for (;;) { all = rows.filter(x => use.every(k => x[k] != null)); hit = all.filter(x => use.every(k => x[k] === t[k])); if (hit.length >= MIN_N || use.length <= 1) break; dropped.push(use.pop()); }
  return { ok: true, market, name, tested: testedToday(market, edges), day: today, from: rows[0].day, to: rows.at(-1).day, total: rows.length, today: { ...t, vixValue: now.vixAt?.[1] ?? null, vixDay: now.vixAt?.[0] ?? null, prevR: now.prevR, events: ev.map(e => ({ ms: +e.ms, ccy: ccyOf(e), event: e.event })) },
    each: KEYS.map(one), together: { keys: use, dropped, ...compare(hit, all) }, last: hit.slice(-3).reverse().map(x => ({ day: x.day, r: x.r, up: x.up })) };
}
export const QUALITY = [
  { id: 'held', what: 'enough daily bars to size the days', fail: 'no answer for this market: the card says why' },
  { id: 'vix', what: 'a recent VIX close', warn: 'none: the mood condition is left out' },
];
export function coreStore(d, { now = Date.now() } = {}) {
  const ok = !!d?.ok, quality = Q.summarise({ [d?.market ?? 'market']: Q.item([Q.rule('held', ok, 'fail', d?.why ?? 'no answer'), ok && d.today.vix == null ? Q.rule('vix', false, 'warn', 'no recent VIX close') : null]) }, { now });
  return envelope(DATASET, { ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: new Date(now).toISOString(), stale: false, staleWhy: null, sources: ['desk-bars (daily)', 'drill-series (VIX closes)', 'surprise store (release days)', 'core/event-calendar', 'regime-board (tested conditions)'].map(id => ({ id, label: id, asOf: null, ageH: null })),
    notes: ['How big days have been in the same conditions, against all days. Descriptive: how far, never which way.'], quality, data: d });
}

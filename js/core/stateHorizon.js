// js/core/stateHorizon.js: CORE BRAIN, layer 3 (derived engines). State engine 1 of plans/STATE_ENGINES_SPEC.md: SIGNAL AGAINST NOISE, per market.
//
// WHY THIS FILE EXISTS (owner, 2026-12-26: "isn't the signal noise ratio a value to show which state the market was in? so it shows if it's noisy or the move
// was signal led by something"). For each market: over the last 63 sessions, how much of its daily movement lined up with the same day's move in three macro
// drivers (its 2-year yield or yield gap, the dollar, risk mood), against how much was left over. ratio = explained / left over. Above 1, the drivers led.
//
// The calculation is the one studied in `snr-state` (scripts/snr-state/lib.py drivers() and r2(), same inputs, same 63 sessions); stateHorizon.test.mjs holds it
// to that code's own numbers. Each market's thirds and its month-end history are frozen from that study (js/core/stateHorizonSeed.json).
//
// DESCRIPTION ONLY, OF THE SAME DAY. It does not say a driver moves first, which way price goes, or that a trade works better in one state (snr-state-rules null;
// driver-noise-threshold null). "Noise" means not explained by THESE THREE; something else may have led the move.
// Pure: no fetch, no clock (now is passed in). Tested in js/core/stateHorizon.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { stateData, lastItemChange } from './stateContract.js';

export const DATASET = 'state-horizon', VERSION = 'state-horizon-1';
export const WORDS = ['noise', 'part-led', 'driver-led'];
export const WINDOW = 63, MIN_ROWS = 55, STALE_DAYS = 12, DROP_DAYS = 60;
/** What three unrelated series would explain of 63 days by luck alone, 1 time in 20 (the F test's 5% point, 3 and 59 degrees of freedom). At or below it: noise. */
export const LUCK = 0.123;
export const FX = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'USDJPY'];
const CREDIT = ['NQ', 'SPX500', 'US30', 'US2000'], HELD = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'JPY'], NORDIC = ['NOK', 'SEK'];
/** A currency pair's two legs, or null for anything else. No 2-year is held for NOK or SEK: those pairs use the other leg's yield alone. */
export const legsOf = id => { const a = String(id).slice(0, 3), b = String(id).slice(3); return id.length === 6 && [a, b].every(c => HELD.includes(c) || NORDIC.includes(c)) ? [a, b] : null; };
/** id: the study's name; oanda: the price series; carry: next-month and next-quarter persistence gaps of THIS market in the study, in points. */
export const MARKETS = [
  { id: 'EURUSD', name: 'EUR/USD', oanda: 'EUR_USD', carry: [30, 44] }, { id: 'GBPUSD', name: 'GBP/USD', oanda: 'GBP_USD', carry: [39, 52] },
  { id: 'AUDUSD', name: 'AUD/USD', oanda: 'AUD_USD', carry: [44, 58] }, { id: 'NZDUSD', name: 'NZD/USD', oanda: 'NZD_USD', carry: [48, 47] },
  { id: 'USDCAD', name: 'USD/CAD', oanda: 'USD_CAD', carry: [34, 30] }, { id: 'USDCHF', name: 'USD/CHF', oanda: 'USD_CHF', carry: [10, 4] },
  { id: 'USDJPY', name: 'USD/JPY', oanda: 'USD_JPY', carry: [25, 35] }, { id: 'GOLD', name: 'Gold', oanda: 'XAU_USD', carry: [38, 46] },
  { id: 'NQ', name: 'Nasdaq 100', oanda: 'NAS100_USD', carry: [31, 43] }, { id: 'SPX500', name: 'S&P 500', oanda: 'SPX500_USD', carry: [38, 56] },
  { id: 'DE30', name: 'DAX', oanda: 'DE30_EUR', carry: [16, 7] }, { id: 'UK100', name: 'FTSE 100', oanda: 'UK100_GBP', carry: [13, 14] },
  { id: 'WTI', name: 'WTI oil', oanda: 'WTICO_USD', carry: [11, 2] }, { id: 'US10Y', name: 'US 10-year note (price)', oanda: null, carry: [22, 33] },
];
/** Pooled over the 14 markets: how often the next window was in the market's own top third, after a high and after a low reading (analysis/output/snr-state/RESULTS.md). */
export const CARRY = { month: { afterHigh: 52, afterLow: 19 }, quarter: { afterHigh: 56, afterLow: 16 }, note: 'same markets, 2003 to 2026; smaller on 24 markets held back (gaps of 12 and 23 points against 33 and 40)' };
export const EVIDENCE = [
  { id: 'snr-state-drivers', verdict: 'validated', note: 'the driver share tends to carry into the next month and quarter (in sample; forward record open)' },
  { id: 'driver-noise-threshold', verdict: 'null', note: 'a big driver move does not say where price goes over the next 2 to 12 months' },
  { id: 'market-drivers', verdict: 'underpowered', note: 'a driver of its own (oil, copper, real yields, the VIX) was not proven to improve any market\'s reading, so all use the same three' },
  { id: 'residual-pca-wide10', verdict: 'null', note: 'what is left over after shared drivers has not been found to come back' },
  { id: 'snr-state-rules', verdict: 'null', note: 'trend and fade rules did no better in either state' },
  { id: 'snr-state-path', verdict: 'null', note: 'whether price is moving cleanly does not carry over, so it is not shown' },
];
export const FALSIFIER = 'The word is wrong if a fourth driver was leading the market (earnings, supply, a central bank headline): the three here would then read as noise. '
  + 'It is also wrong for today if the link broke inside the window, because all 63 sessions count the same.';

const fin = Number.isFinite, r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), DAY = 864e5;
const weekday = d => { const w = new Date(`${d}T00:00:00Z`).getUTCDay(); return w > 0 && w < 6; };
/** [{date, value}] -> Map(date -> change since the previous print), weekdays only. log: log changes (prices). */
export function changes(pts, { log = false } = {}) {
  const xs = (pts ?? []).filter(p => p && fin(p.value) && weekday(p.date) && (!log || p.value > 0)).sort((a, b) => (a.date < b.date ? -1 : 1)), o = new Map();
  for (let i = 1; i < xs.length; i++) if (xs[i].date !== xs[i - 1].date) o.set(xs[i].date, log ? Math.log(xs[i].value / xs[i - 1].value) : xs[i].value - xs[i - 1].value);
  return o;
}
/** The dollar: the average of the majors' returns, each over its own SD of the 63 sessions before, dollar up = +. A day needs every pair. */
export function dollarOf(ret, exclude = null) {
  const zs = FX.filter(p => p !== exclude).map(p => {
    const e = [...(ret[p] ?? new Map())], o = new Map(), sg = p.startsWith('USD') ? 1 : -1;
    for (let i = WINDOW; i < e.length; i++) { const w = e.slice(i - WINDOW, i).map(x => x[1]), m = w.reduce((a, b) => a + b, 0) / WINDOW, sd = Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / (WINDOW - 1)); if (sd > 0) o.set(e[i][0], sg * e[i][1] / sd); }
    return o;
  });
  const o = new Map();
  for (const d of zs[0].keys()) if (zs.every(z => z.has(d))) o.set(d, zs.reduce((a, z) => a + z.get(d), 0) / zs.length);
  return o;
}
const less = (a, b) => new Map([...a].filter(([d]) => b.has(d)).map(([d, v]) => [d, v - b.get(d)]));
/** One row per day every input holds: changes since the previous such day (a day one input misses is carried into the next row, not lost); breaks over 7 days dropped. */
export function alignRows(cols) {
  const days = [...new Set(cols.flatMap(c => [...c.keys()]))].sort(), acc = cols.map(() => 0), rows = [];
  let prev = null;
  for (const d of days) {
    cols.forEach((c, i) => { acc[i] += c.get(d) ?? 0; });
    if (!cols.every(c => c.has(d))) continue;
    if (prev && (Date.parse(d) - Date.parse(prev)) / DAY <= 7) rows.push({ date: d, v: [...acc] });
    acc.fill(0); prev = d;
  }
  return rows;
}
/** R-squared of column 0 on every subset of the others, from the correlation matrix. */
function fits(M) {
  const n = M.length, k = M[0].length, mean = Array.from({ length: k }, (_, j) => M.reduce((a, r) => a + r[j], 0) / n);
  const C = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => M.reduce((a, r) => a + (r[i] - mean[i]) * (r[j] - mean[j]), 0)));
  const R = C.map((r, i) => r.map((v, j) => v / Math.sqrt(C[i][i] * C[j][j]))), out = [];
  for (let s = 0; s < 1 << (k - 1); s++) {
    const J = []; for (let j = 1; j < k; j++) if (s & (1 << (j - 1))) J.push(j);
    const A = J.map(i => [...J.map(j => R[i][j]), R[i][0]]);
    for (let i = 0; i < J.length; i++) {
      let p = i; for (let q = i + 1; q < J.length; q++) if (Math.abs(A[q][i]) > Math.abs(A[p][i])) p = q;
      [A[i], A[p]] = [A[p], A[i]];
      for (let q = 0; q < J.length; q++) if (q !== i) { const f = A[q][i] / A[i][i]; for (let c = i; c <= J.length; c++) A[q][c] -= f * A[i][c]; }
    }
    out.push(Math.min(1, Math.max(0, J.reduce((a, j, i) => a + A[i][J.length] / A[i][i] * R[j][0], 0))));
  }
  return { r2: out, corr: R[0].slice(1) };
}
/** rows of [market, driver, driver, ...] -> { explained, shares[] (add up to explained), corr[] }. A share is the driver's average added fit over every order of adding them. */
export function split(M) {
  const { r2, corr } = fits(M), k = corr.length, fact = n => (n < 2 ? 1 : n * fact(n - 1)), bits = s => s.toString(2).replace(/0/g, '').length;
  const shares = corr.map((_, j) => { let v = 0; for (let s = 0; s < r2.length; s++) if (!(s & (1 << j))) v += fact(bits(s)) * fact(k - 1 - bits(s)) / fact(k) * (r2[s | (1 << j)] - r2[s]); return v; });
  return { explained: r2.at(-1), shares, corr };
}
/**
 * The left-over move (C.OG's residuals lesson; owner 2026-12-26): how far the market went over these sessions, how far its usual links to the drivers account for,
 * and the rest. Arithmetic on the same least-squares fit: explained = each driver's coefficient x that driver's own total move. usual = how big the rest gets by
 * chance alone (its daily size x the square root of the days). Says nothing about what comes next: left-over moves have not been found to come back.
 */
export function moveOf(M) {
  const n = M.length, k = M[0].length, sum = Array.from({ length: k }, (_, j) => M.reduce((a, r) => a + r[j], 0)), Z = M.map(r => r.map((v, j) => v - sum[j] / n)), ss = Z[0].map((_, j) => Math.sqrt(Z.reduce((a, r) => a + r[j] ** 2, 0)));
  const A = Array.from({ length: k - 1 }, (_, i) => [...Array.from({ length: k - 1 }, (_, j) => Z.reduce((a, r) => a + r[i + 1] * r[j + 1], 0) / (ss[i + 1] * ss[j + 1])), Z.reduce((a, r) => a + r[i + 1] * r[0], 0) / ss[i + 1]]);
  for (let i = 0; i < k - 1; i++) for (let q = 0; q < k - 1; q++) if (q !== i) { const f = A[q][i] / A[i][i]; for (let c = i; c < k; c++) A[q][c] -= f * A[i][c]; }
  const b = A.map((r, i) => r[k - 1] / r[i] / ss[i + 1]), parts = b.map((v, i) => v * sum[i + 1]), explained = parts.reduce((a, v) => a + v, 0), sse = Z.reduce((a, r) => a + (r[0] - b.reduce((x, v, i) => x + v * r[i + 1], 0)) ** 2, 0);
  return { total: sum[0], explained, left: sum[0] - explained, parts, usual: Math.sqrt(sse / (n - k) * n) };
}
export const ratioOf = x => (fin(x) && x < 1 ? x / (1 - x) : null);
export const wordOf = x => (!fin(x) ? null : x <= LUCK ? 'noise' : x < 0.5 ? 'part-led' : 'driver-led');
export const thirdOf = (x, cut) => (!fin(x) || !cut ? null : x > cut.hi ? 'high' : x < cut.lo ? 'low' : 'middle');

const CCY = { EUR: 'German', GBP: 'UK', AUD: 'Australian', NZD: 'Australian (standing in for New Zealand)', CAD: 'Canadian', CHF: 'Swiss', JPY: 'Japanese', USD: 'US' };
/** The drivers of one market: their names and the plain words for "on days when ...". */
export function driversOf(id) {
  const legs = legsOf(id), fx = !!legs, [a, b] = legs ?? [], c = id === 'DE30' ? 'EUR' : id === 'UK100' ? 'GBP' : 'USD';
  return [
    ...(id === 'US10Y' ? [] : [fx ? { id: 'yield', name: '2-year yield gap', when: `the ${CCY[a]} 2-year yield rises against the ${CCY[b]} one` } : { id: 'yield', name: `${CCY[c]} 2-year yield`, when: `${CCY[c]} 2-year yields rise` }]),
    { id: 'dollar', name: 'Dollar', when: fx ? 'the dollar rises against the other majors' : 'the dollar rises' },
    CREDIT.includes(id) ? { id: 'risk', name: 'Risk mood (credit spread)', when: 'corporate credit spreads widen' } : { id: 'risk', name: 'Risk mood (S&P 500)', when: 'the S&P 500 rises' },
  ];
}
/** inputs -> one market's aligned rows [market, ...drivers]. prices: { ID: [{date, value}] } New York closes; y2: { CCY: points }; us10y, baa: points. */
export function rowsFor(id, { prices = {}, y2 = {}, us10y = [], baa = [] } = {}) {
  const ret = Object.fromEntries([...new Set([...FX, 'SPX500', id])].map(k => [k, changes(prices[k], { log: true })])), legs = legsOf(id), usd = dollarOf(ret, FX.includes(id) ? id : null), spx = ret.SPX500;
  const dy = c => changes(y2[c === 'NZD' ? 'AUD' : c]), neg = m => new Map([...m].map(([d, v]) => [d, -v]));   // Australia stands in for New Zealand, as in the study
  const gap = (a, b) => (NORDIC.includes(b) || a + b === 'AUDNZD' ? dy(a) : NORDIC.includes(a) ? neg(dy(b)) : less(dy(a), dy(b)));
  if (id === 'US10Y') return alignRows([new Map([...changes(us10y)].map(([d, v]) => [d, -v])), usd, spx]);
  const yld = legs ? gap(...legs) : dy(id === 'DE30' ? 'EUR' : id === 'UK100' ? 'GBP' : 'USD');
  return alignRows([ret[id], yld, usd, CREDIT.includes(id) ? changes(baa) : spx]);
}

export const SERIES_VERSION = 1, LEADS = ['yield', 'dollar', 'risk'];
/** The same reading for every day the inputs allow, for shading a chart: [[date, share explained, which driver led (index into LEADS, -1 none)]]. Each covers the 63 sessions up to its day. */
export function seriesOf(id, inputs) {
  const rows = rowsFor(id, inputs), defs = driversOf(id), out = [];
  for (let i = WINDOW - 1; i < rows.length; i++) {
    const { explained, shares } = split(rows.slice(i - WINDOW + 1, i + 1).map(r => r.v));
    if (fin(explained)) out.push([rows[i].date, r3(explained), wordOf(explained) === 'noise' ? -1 : LEADS.indexOf(defs[shares.indexOf(Math.max(...shares))].id)]);
  }
  return out;
}

export const QUALITY = [
  { id: 'held', what: 'at least one market could be read', fail: 'none' },
  { id: 'coverage', what: `every market has at least ${MIN_ROWS} days on which all its inputs were published`, warn: 'a market is withheld, with the reason' },
  { id: 'age', what: `each reading runs to within ${STALE_DAYS} days`, warn: 'an older one is shown and marked old' },
  { id: 'sources', what: 'every source answered', warn: 'one did not' },
  { id: 'seed', what: 'the frozen thirds loaded', warn: 'missing' },
];
/** The left-over move in % of price (the 10-year: basis points of yield), rounded so that explained + left = total. */
function moveItem(id, M, defs) {
  const v = moveOf(M), bp = id === 'US10Y', k = bp ? -100 : Math.abs(v.total) > 1e-9 ? 100 * Math.expm1(v.total) / v.total : 100, r1 = x => Math.round(x * 10) / 10 + 0, total = r1(v.total * k), explained = r1(v.explained * k), left = r1(total - explained), usual = r1(v.usual * Math.abs(k));
  return { unit: bp ? 'bp of yield' : '%', total, explained, left, usual, outsized: Math.abs(left) > 2 * usual, parts: Object.fromEntries(defs.map((d, i) => [d.id, r1(v.parts[i] * k)])) };
}
const LINK = 0.25;   // a 63-day correlation smaller than this happens by luck more than 1 time in 20
function item(m, inputs, seed, index, today) {
  const cut = seed?.markets?.[m.id] ?? null, defs = driversOf(m.id), rows = rowsFor(m.id, inputs).slice(-WINDOW), last = rows.at(-1)?.date ?? null;
  const age = last ? Math.round((Date.parse(today) - Date.parse(last)) / DAY) : null, base = { id: m.id, name: m.name, history: cut?.months ?? [], historyTo: cut?.asOf ?? null };
  const why = rows.length < MIN_ROWS ? `only ${rows.length} days on which every input was published; ${MIN_ROWS} are needed` : age > DROP_DAYS ? `the newest day every input holds is ${last}, ${age} days ago` : null;
  if (why) return { ...base, state: null, score: null, why, asOf: last, components: defs.map(d => ({ id: d.id, name: d.name, held: false, why })) };
  const { explained, shares, corr } = split(rows.map(r => r.v)), state = wordOf(explained), rank = shares.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
  const lead = state === 'noise' ? null : defs[rank[0][1]].id, close = lead && rank[1][0] >= 0.8 * rank[0][0] ? defs[rank[1][1]].id : null, win = `${rows.length} sessions, ${rows[0].date} to ${last}`;
  const components = defs.map((d, i) => ({ id: d.id, name: d.name, held: true, value: r3(shares[i] * 100), unit: '% of the daily movement', state: null, corr: r3(corr[i]),
    link: Math.abs(corr[i]) < LINK ? 'no steady link' : `${corr[i] > 0 ? 'rises' : 'falls'} on days ${d.when}`, window: win, asOf: last, source: d.id === 'yield' ? 'core yield-2y' : d.id === 'dollar' ? 'OANDA majors' : CREDIT.includes(m.id) ? 'FRED BAA10Y' : 'OANDA S&P 500' }));
  return { ...base, state, score: r3(ratioOf(explained)), explainedPct: r3(explained * 100), lead, alsoLead: close, ownThird: thirdOf(explained, cut), cut: cut ? { low: cut.lo, high: cut.hi, frozenTo: cut.asOf } : null,
    lasts: Math.min(...m.carry) >= 15, carry: { month: m.carry[0], quarter: m.carry[1] }, n: rows.length, from: rows[0].date, asOf: last, ageDays: age, stale: age > STALE_DAYS,
    move: moveItem(m.id, rows.map(r => r.v), defs), changed: lastItemChange(index, today, m.id, state), components };
}

/** inputs: rowsFor's, plus seed (stateHorizonSeed.json), index (the saved days), errors { source: why } -> the state-horizon envelope. */
export function coreStore({ seed = null, index = [], errors = {}, ...inputs } = {}, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const items = MARKETS.map(m => item(m, inputs, seed, index, today)), held = items.filter(i => i.state), old = held.filter(i => i.stale), by = w => held.filter(i => i.state === w).map(i => i.name);
  const newest = held.map(i => i.asOf).sort().at(-1) ?? null;
  const data = stateData({ words: WORDS, state: null, scope: 'per-item', itemWords: WORDS, items, components: [], evidence: EVIDENCE, falsifier: FALSIFIER, construction: 'mixed', windows: { ratio: `${WINDOW} sessions`, ownThird: 'the market\'s own readings, 2003 (indices and oil outside the US: 2018) to the freeze date' },
    scale: 'explained / left over; 1 = half and half',
    extra: { headline: held.length ? WORDS.toReversed().map(w => [w, by(w)]).filter(x => x[1].length).map(([w, n]) => `${w}: ${n.join(', ')}`).join('. ') : null, luck: LUCK, carry: CARRY, frozen: seed?.frozen ?? null, record: { held: held.length } } });
  const quality = Q.summarise({ state: Q.item([
    Q.rule('held', held.length > 0, 'fail', 'no market could be read'),
    held.length && held.length < MARKETS.length ? Q.rule('coverage', false, 'warn', `not read: ${items.filter(i => !i.state).map(i => `${i.name} (${i.why})`).join('; ')}`) : null,
    old.length ? Q.rule('age', false, 'warn', `older than ${STALE_DAYS} days: ${old.map(i => `${i.name} ${i.asOf}`).join(', ')}`) : null,
    Object.keys(errors).length ? Q.rule('sources', false, 'warn', Object.entries(errors).map(([k, v]) => `${k}: ${v}`).join('; ')) : null,
    Q.rule('seed', !!seed?.markets, 'warn', 'no frozen thirds: high, middle and low are blank'),
  ]) }, { now });
  const stale = !newest || (Date.parse(today) - Date.parse(newest)) / DAY > STALE_DAYS;
  return envelope(DATASET, { ok: held.length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: newest ? `${newest}T21:00:00.000Z` : null, stale, staleWhy: stale ? (newest ? `newest reading is ${newest}` : 'nothing held') : null,
    sources: [{ id: '/api/core/yield-2y', label: 'Core 2-year yields, each issuer\'s official daily series', asOf: null, ageH: null }, { id: 'oanda-d1', label: 'OANDA daily closes, 17:00 New York', asOf: newest, ageH: null }, { id: 'BAA10Y', label: 'FRED BAA10Y, corporate credit spread (US indices)', asOf: inputs.baa?.at(-1)?.date ?? null, ageH: null }],
    notes: ['A description of the last 63 sessions, not a forecast: a same-day link. It does not say a driver moves first, or which way price goes next.',
      'Noise means not explained by these three drivers. Something else may have led the move.',
      'The left-over move is arithmetic: the market\'s move less its usual links times what the drivers did. Left-over moves have not been found to come back.',
      'Each market stops at the last day all of its inputs were published, so markets carry different dates.'],
    quality, data });
}

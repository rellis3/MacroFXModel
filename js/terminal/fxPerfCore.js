// js/terminal/fxPerfCore.js: the PURE core of the FX performance table and the currency-vs-currency matrix (Bloomberg FXIP / FXC style), and the
// change helpers the world monitor (worldMonitorCore.js) shares. No DOM, no fetch, no clock: the server route /api/fx-performance passes OANDA
// daily bars in, the view (fxPerfView.js) draws what comes out. Tested in js/terminal/fxPerfCore.test.mjs.
//
// THE RULES
//   Every change is measured from DAILY CLOSES (OANDA mid, the 17:00 New York day; fetchD1 drops the bar still forming), so "last" is the last
//   complete daily close and the payload says its date. 1d is against the previous close; 1w, 1m and 3m against the last close ON OR BEFORE the
//   same calendar date one week, one month and three months earlier; YTD against the last close of the previous year.
//   The 1y range is the lowest low and highest high of the bars in the 365 days to the last close; pos52 is where the last close sits in it (0..1).
//   The matrix cell (row A, column B) is the % change of A against B (the price of one A in B) over the window: positive = A rose against B.
//   It is market data, never a call: green and red only say which way the number went.

/** The rows of the table: the seven USD majors, the desk's crosses (js/deskPack.js DESK_UNIVERSE), then gold and silver. */
export const FX_MAJORS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF'];
export const FX_CROSSES = ['GBPJPY', 'EURGBP', 'EURJPY', 'EURCHF', 'GBPCHF', 'AUDJPY', 'CADJPY', 'EURAUD', 'EURCAD', 'EURNZD', 'GBPAUD', 'GBPCAD', 'AUDCAD', 'NZDCAD', 'NZDJPY',
  'GBPNZD', 'AUDNZD', 'AUDCHF', 'NZDCHF', 'CADCHF', 'CHFJPY', 'EURNOK', 'EURSEK', 'USDNOK', 'USDSEK'];
export const FX_METALS = ['GOLD', 'SILVER'];
export const FX_PERF_ROWS = [...FX_MAJORS, ...FX_CROSSES, ...FX_METALS];
export const groupOfRow = n => (FX_MAJORS.includes(n) ? 'major' : FX_METALS.includes(n) ? 'metal' : 'cross');
/** The eight currencies of the matrix and the USD pair each is read from (inverse = USD is the base). */
export const MATRIX_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
export const USD_LEG = { EUR: ['EURUSD', false], GBP: ['GBPUSD', false], AUD: ['AUDUSD', false], NZD: ['NZDUSD', false], JPY: ['USDJPY', true], CAD: ['USDCAD', true], CHF: ['USDCHF', true] };
export const WINDOWS = ['1d', '1w', '1m', '3m', 'ytd'];
export const MATRIX_WINDOWS = ['1d', '1w', '1m', 'ytd'];

const fin = v => v != null && Number.isFinite(+v);
const round = (v, dp) => (fin(v) ? +(+v).toFixed(dp) : null);

/** Sorted (oldest first), de-duplicated by date, finite closes only. Accepts { date, close, high?, low? } or { date, value }. */
export function cleanBars(bars) {
  const by = new Map();
  for (const b of bars ?? []) {
    const close = fin(b?.close) ? +b.close : fin(b?.value) ? +b.value : null;
    if (!b?.date || close == null || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) continue;
    by.set(String(b.date), { date: String(b.date), close, high: fin(b.high) ? +b.high : close, low: fin(b.low) ? +b.low : close });
  }
  return [...by.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** YYYY-MM-DD shifted back by `days` days or `months` months (a month back from 31 Mar is 28/29 Feb: the day is clamped). */
export function shiftDate(iso, { days = 0, months = 0 } = {}) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (months) {
    const t = new Date(Date.UTC(y, m - 1 - months, 1));
    const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10);
  }
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

/** The index of the last bar dated on or before `iso` (bars sorted oldest first), or -1. */
export function idxOnOrBefore(bars, iso) {
  let lo = 0, hi = bars.length - 1, out = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (bars[mid].date <= iso) { out = mid; lo = mid + 1; } else hi = mid - 1; }
  return out;
}

/** The reference bar index for a window, measured back from bar `at` (default: the last). -1 when the history does not reach. */
export function refIndex(bars, win, at = bars.length - 1) {
  if (at < 1) return -1;
  const last = bars[at].date;
  if (win === '1d') return at - 1;
  if (win === 'ytd') { const i = idxOnOrBefore(bars, `${Number(last.slice(0, 4)) - 1}-12-31`); return i >= 0 && i < at ? i : -1; }
  const target = win === '1w' ? shiftDate(last, { days: 7 }) : win === '1m' ? shiftDate(last, { months: 1 }) : win === '3m' ? shiftDate(last, { months: 3 }) : null;
  if (!target) return -1;
  const i = idxOnOrBefore(bars, target);
  // a reference more than 7 days older than the target means a gap in the history, not a reference
  return i >= 0 && i < at && (Date.parse(target) - Date.parse(bars[i].date)) <= 7 * 864e5 ? i : -1;
}

/** % change of the close over a window (ref = refIndex), or null. */
export function pctOver(bars, win, at = bars.length - 1) {
  const i = refIndex(bars, win, at);
  return i < 0 || !(bars[i].close > 0) ? null : (bars[at].close / bars[i].close - 1) * 100;
}

/** The 1y range: lowest low and highest high of the bars in the 365 days to the last close, and where the last close sits (0 = at the low, 1 = at the high). */
export function range52(bars) {
  if (!bars.length) return { lo: null, hi: null, pos: null, from: null };
  const last = bars.at(-1), from = shiftDate(last.date, { days: 365 });
  let lo = Infinity, hi = -Infinity, first = null;
  for (const b of bars) { if (b.date < from) continue; first ??= b.date; if (b.low < lo) lo = b.low; if (b.high > hi) hi = b.high; }
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { lo: null, hi: null, pos: null, from: null };
  return { lo, hi, pos: hi > lo ? Math.max(0, Math.min(1, (last.close - lo) / (hi - lo))) : null, from: first };
}

/** Price decimals for display: JPY pairs 3, metals 2, other FX 5 (NOK/SEK pairs 4). */
export const decimalsFor = n => (/JPY$/.test(n) ? 3 : n === 'GOLD' ? 2 : n === 'SILVER' ? 3 : /NOK|SEK/.test(n) ? 4 : 5);

/** One table row from one market's daily bars. */
export function perfRow(name, rawBars) {
  const bars = cleanBars(rawBars);
  if (bars.length < 2) return { name, group: groupOfRow(name), ok: false, why: bars.length ? 'one daily close only' : 'no daily closes' };
  const r = range52(bars), dp = decimalsFor(name);
  const out = { name, group: groupOfRow(name), ok: true, last: round(bars.at(-1).close, dp), lastDate: bars.at(-1).date, dp, lo52: round(r.lo, dp), hi52: round(r.hi, dp), pos52: round(r.pos, 3), rangeFrom: r.from };
  for (const w of WINDOWS) out[w] = round(pctOver(bars, w), 2);
  return out;
}

/** The value of one unit of each matrix currency in USD, by date: { ccy: Map(date -> usd) }. USD is 1 on every date any leg printed. */
export function usdValues(barsByName) {
  const out = {}, all = new Set();
  for (const [ccy, [pair, inv]] of Object.entries(USD_LEG)) {
    const m = new Map();
    for (const b of cleanBars(barsByName?.[pair])) if (b.close > 0) { m.set(b.date, inv ? 1 / b.close : b.close); all.add(b.date); }
    out[ccy] = m;
  }
  out.USD = new Map([...all].map(d => [d, 1]));
  return out;
}

/**
 * The currency-vs-currency matrix for one window. Dates are the ones on which EVERY leg has a close (so a row and a column are measured over the
 * same two days). cells[i][j] = % change of MATRIX_CCYS[i] against MATRIX_CCYS[j]; the diagonal is null. Also the row average (how a currency did
 * against the other seven), which is what a strength ranking reads.
 *
 * ONE CALCULATION WITH THE TABLE (2026-12-29): a cell whose pair is quoted (closes = { NAME: Map(date -> close) }) is that pair's own two closes, the same
 * figure as its table row; only a pair with no closes on both dates is worked out from its two dollar pairs. Built from the dollar pairs alone, 38 of the
 * cells differed from the table beside them by 0.01 or 0.02 (EUR/GBP -0.18 against -0.20), because a quoted cross is not exactly the ratio of its legs.
 */
export function crossMatrix(vals, win, ccys = MATRIX_CCYS, closes = null) {
  const maps = ccys.map(c => vals?.[c]);
  if (maps.some(m => !m || !m.size)) return { ok: false, win, why: `no daily closes for ${ccys.filter((c, i) => !maps[i]?.size).join(', ')}` };
  const common = [...maps[0].keys()].filter(d => maps.every(m => m.has(d))).sort().map(date => ({ date, close: 1 }));
  if (common.length < 2) return { ok: false, win, why: 'fewer than two common closes' };
  const at = common.length - 1, i0 = refIndex(common, win, at);
  if (i0 < 0) return { ok: false, win, why: `the history does not reach back ${win}` };
  const d1 = common[at].date, d0 = common[i0].date;
  const chg = maps.map(m => m.get(d1) / m.get(d0));   // each ccy's USD value now / then
  const own = (a, b) => { const m = closes?.[`${a}${b}`], x = m?.get(d1), y = m?.get(d0); return x > 0 && y > 0 ? x / y : null; };
  const ratio = (i, j) => { const a = own(ccys[i], ccys[j]); if (a) return a; const b = own(ccys[j], ccys[i]); return b ? 1 / b : chg[i] / chg[j]; };
  const cells = ccys.map((_, i) => ccys.map((__, j) => (i === j ? null : round((ratio(i, j) - 1) * 100, 2))));
  const avg = cells.map(row => { const xs = row.filter(fin); return xs.length ? round(xs.reduce((s, x) => s + x, 0) / xs.length, 2) : null; });
  return { ok: true, win, from: d0, to: d1, ccys: [...ccys], cells, avg };
}

/** The whole /api/fx-performance payload from { name: bars }. `errors` is { name: message } for markets that failed to load. */
export function buildFxPerformance(barsByName, { now = null, errors = {} } = {}) {
  const rows = FX_PERF_ROWS.map(n => (barsByName?.[n] ? perfRow(n, barsByName[n]) : { name: n, group: groupOfRow(n), ok: false, why: errors[n] ? `not loaded: ${errors[n]}` : 'not loaded' }));
  const dates = rows.filter(r => r.ok).map(r => r.lastDate).sort();
  const vals = usdValues(barsByName), closes = Object.fromEntries([...FX_MAJORS, ...FX_CROSSES].filter(n => barsByName?.[n]).map(n => [n, new Map(cleanBars(barsByName[n]).map(b => [b.date, b.close]))]));
  const matrix = Object.fromEntries(MATRIX_WINDOWS.map(w => [w, crossMatrix(vals, w, MATRIX_CCYS, closes)]));
  return {
    ok: rows.some(r => r.ok), at: now != null ? new Date(now).toISOString() : null,
    lastClose: dates.at(-1) ?? null, oldestClose: dates[0] ?? null,
    behind: rows.filter(r => r.ok && r.lastDate !== dates.at(-1)).map(r => ({ name: r.name, lastDate: r.lastDate })),
    windows: WINDOWS, rows, matrix,
    note: 'Daily closes (OANDA mid, 17:00 New York). 1d is against the previous close; 1w, 1m and 3m against the close on or before the same date a week, a month and three months back; YTD against the last close of last year. The 1y bar is where the last close sits between the lowest low and highest high of the past year. Market data, not a call.',
  };
}

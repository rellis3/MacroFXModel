// js/core/moveSplit.js: CORE BRAIN, layer 3 (derived engine). HOW MUCH OF TODAY'S MOVE EACH CAUSE ACCOUNTS FOR.
// Owner, 1 Jan 2027: "Yeah go for it if it adds context", to sized reasons: "EUR/USD fell 0.5%: 0.4 from the dollar, 0.1 from yields, the rest not explained".
//
// THE SUM. Over the last 63 sessions, how far did this market usually go for a given move in each driver, all drivers taken together (least squares with a light pull to zero, each move in units
// of its own usual day, newest session yesterday)? That link x the driver's own move today = the part it accounts for. What is left over is said as "not explained".
// THE DRIVERS: the dollar (the average of the other major pairs, this market's own pair left out), the US 2-year yield, US shares, oil, and copper. A market is never its own driver.
// WHAT IT IS NOT. It is the usual link on the same day, not a proof of cause, and says nothing of what comes next (`four-hour-direction`, `residual-pca-wide10`: null).
// A market is split only where the method earned it on past days (EARNED, from scripts/move-split/check.mjs); the others say they cannot be split.
// Pure: no fetch, no clock. Tested in moveSplit.test.mjs.
import { changes, FX } from './stateHorizon.js';
import { envelope } from './registry.js';
import * as Q from './quality.js';
export const DATASET = 'move-split', VERSION = 'move-split-1', WINDOW = 63, MIN_ROWS = 50, PULL = 3;
export const DRIVERS = Object.freeze(['dollar', 'yields', 'shares', 'oil', 'copper']);
export const NAMES = Object.freeze({ dollar: 'the dollar in general', yields: 'US yields', shares: 'US shares', oil: 'oil', copper: 'copper' });
const SRC = { shares: 'SPX500', oil: 'WTI', copper: 'COPPER' }, fin = Number.isFinite, sgn = p => (p.startsWith('USD') ? 1 : -1);
/** The drivers a market may have: not itself, and not its twin (the S&P for the other US indices is the same thing said twice). */
export const driversOf = id => DRIVERS.filter(d => SRC[d] !== id && !(d === 'dollar' && id === 'DOLLAR') && !(d === 'shares' && ['NQ', 'US30', 'US2000'].includes(id)) && !(d === 'oil' && id === 'BRENT'));
/** What passed on 2019 to 2026 (analysis/output/move-split/results.json): the markets worth splitting, and only the drivers that added something of their own once the others were counted. For the euro
 *  and the pound that is the dollar alone: US yields add nothing beyond it. Gold, silver, oil, copper and the US indices did not pass, so they are never split. */
export const EARNED = Object.freeze({ EURUSD: ['dollar'], GBPUSD: ['dollar'], AUDUSD: ['dollar', 'shares', 'copper'], NZDUSD: ['dollar'], USDJPY: ['dollar', 'yields', 'shares'], USDCHF: ['dollar', 'shares'], USDCAD: ['dollar', 'shares', 'oil'], DE30: ['shares'] });
/** The way each link normally runs: +1 the market rises with the driver. A short window can turn a small link round by chance, and the page would then tell it backwards (higher US yields "pulling
 *  the dollar down against the yen", 31 Dec 2026), so a link running the wrong way is left out of that day's fit. The dollar's way is the pair's own. */
export const WAY = Object.freeze({ AUDUSD: { shares: 1, copper: 1 }, USDJPY: { yields: 1, shares: 1 }, USDCHF: { shares: 1 }, USDCAD: { shares: -1, oil: -1 }, DE30: { shares: 1 } });
const wrong = (id, d, b) => { const w = d === 'dollar' ? (FX.includes(id) ? sgn(id) : 0) : WAY[id]?.[d] ?? 0; return w !== 0 && b * w < 0; };
const sdOf = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
/** Daily changes of every series as Maps date -> change. prices = { id: [{date, value}] } closes; y2 = [{date, value}] US 2-year in %. */
/** The dollar as a market of its own: the plain average move of its seven pairs. */
export const dollarRet = ret => new Map([...(ret.EURUSD ?? new Map()).keys()].filter(d => FX.every(p => ret[p]?.has(d))).map(d => [d, FX.reduce((a, p) => a + sgn(p) * ret[p].get(d), 0) / FX.length]));
export function inputsOf(prices, y2) { return { ret: Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, changes(v, { log: true })])), y: changes(y2) }; }
/** One day's drivers for a market from a lookup of moves: the dollar is the mean of the other pairs, each over its own usual day. */
const use = (id, skip) => driversOf(id).filter(d => !skip?.includes(d));
const row = (id, get, sd, skip) => use(id, skip).map(d => {
  if (d === 'yields') return get('US2Y') / sd.US2Y; if (d !== 'dollar') return get(SRC[d]) / sd[SRC[d]];
  const o = FX.filter(p => p !== id).map(p => sgn(p) * get(p) / sd[p]); return o.reduce((a, b) => a + b, 0) / o.length;
});
/** The links as they stood before `date`: { b, sd, n, fit } or null. fit = the share of the market's own 63 days they account for. */
export function linksFor(id, { ret, y }, date, skip = null) {
  const need = [...new Set([id, ...FX, ...driversOf(id).map(d => SRC[d]).filter(Boolean)])]; if (need.some(k => !ret[k])) return null;
  const days = [...ret[id].keys()].filter(d => d < date && y.has(d) && need.every(k => ret[k].has(d))).slice(-WINDOW); if (days.length < MIN_ROWS) return null;
  const sd = Object.fromEntries([...need.map(k => [k, sdOf(days.map(d => ret[k].get(d)))]), ['US2Y', sdOf(days.map(d => y.get(d)))]]); if (Object.values(sd).some(v => !(v > 0))) return null;
  const clip = v => Math.max(-4, Math.min(4, v)), X = days.map(d => row(id, k => (k === 'US2Y' ? y.get(d) : ret[k].get(d)), sd, skip).map(clip)), Y = days.map(d => clip(ret[id].get(d) / sd[id])), k = X[0].length;
  const A = Array.from({ length: k }, (_, i) => [...Array.from({ length: k }, (_, j) => X.reduce((a, r) => a + r[i] * r[j], 0) + (i === j ? PULL : 0)), X.reduce((a, r, n) => a + r[i] * Y[n], 0)]);
  const G = A.map(r => [...r]), D = use(id, skip), out = new Set(); let b;
  for (;;) {      // solve, drop the links that run the wrong way, solve again with what is left
    const J = D.map((_, i) => i).filter(i => !out.has(i)), m = J.length, S = J.map(i => [...J.map(j => G[i][j]), G[i][k]]);
    for (let i = 0; i < m; i++) for (let q = 0; q < m; q++) if (q !== i) { const f = S[q][i] / S[i][i]; for (let c = i; c <= m; c++) S[q][c] -= f * S[i][c]; }
    b = Array(k).fill(0); J.forEach((i, n) => { b[i] = S[n][m] / S[n][n]; }); const bad = J.filter(i => wrong(id, D[i], b[i])); if (!bad.length) break; bad.forEach(i => out.add(i));
  }
  const sse = X.reduce((a, r, n) => a + (Y[n] - r.reduce((s, v, j) => s + v * b[j], 0)) ** 2, 0);
  return { b, sd, n: days.length, fit: 1 - sse / Y.reduce((a, v) => a + v * v, 0), from: days[0], to: days.at(-1) };
}
/** One day split. move(k) = today's log move of market k (fraction) or, for 'US2Y', its change in %. A driver with no figure today is named in `missing` and its part stays in the rest. */
export function splitDay(id, L, move, skip = null) {
  const total = move(id); if (!L || !fin(total)) return null; const D = use(id, skip), missing = [], got = k => { const v = move(k); return fin(v) ? v : NaN; };
  const x = row(id, got, L.sd, skip), parts = D.map((d, i) => { if (!fin(x[i])) { missing.push(d); return { k: d, v: 0 }; } return { k: d, v: 100 * L.b[i] * Math.max(-6, Math.min(6, x[i])) * L.sd[id] }; }), explained = parts.reduce((a, p) => a + p.v, 0);
  return { id, total: 100 * total, units: total / L.sd[id], parts: parts.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), rest: 100 * total - explained, missing, fit: L.fit };
}
const pc = v => `${Math.abs(v).toFixed(2)}%`, and = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/** The split in plain words, or '' on a quiet day (under half a usual day) where splitting small change says nothing. A part under a tenth of the move is left in the rest.
 *  "About", because it is the usual link and not a measurement. When the market went much further than its drivers, or against them, that is the story and is said first. */
export function splitSay(S) {
  if (!S || Math.abs(S.units) < 0.5) return ''; const d = Math.sign(S.total), T = Math.abs(S.total), big = S.parts.filter(p => Math.abs(p.v) >= Math.max(0.03, 0.1 * T)), w = big.filter(p => p.v * d > 0), a = big.filter(p => p.v * d < 0), rest = S.total - big.reduce((s, p) => s + p.v, 0), r = rest * d, move = `${pc(S.total)} ${d > 0 ? 'rise' : 'fall'}`;
  const each = ps => and(ps.map((p, i) => `${pc(p.v)} ${i ? '' : 'went '}with ${NAMES[p.k]}`)), gap = S.missing.length ? ` No figure is held today for ${and(S.missing.map(k => NAMES[k]))}, so that part is in the rest.` : '';
  const pull = a.length ? ` ${and(a.map(p => NAMES[p.k])).replace(/^./, c => c.toUpperCase())} usually would have pulled it the other way, by about ${pc(a.reduce((s, p) => s + p.v, 0))}.` : '';
  if (!w.length) return `Nothing that usually moves it accounts for this ${move}.${pull}${gap}`;
  if (r < -0.15 * T) return `Its usual links point to a bigger ${d > 0 ? 'rise' : 'fall'}: about ${and(w.map(p => `${pc(p.v)} from ${NAMES[p.k]}`))}. It ${d > 0 ? 'rose' : 'fell'} ${pc(r)} less than that.${pull}${gap}`;
  return `Of the ${move}, about ${each(w)}.${pull} ${r >= 0.1 * T ? `The other ${pc(r)} is not explained by its usual links.` : 'That is nearly all of it.'}${gap}`;
}
export const QUALITY = [{ id: 'links', what: 'the links of at least six of the eight markets could be fitted', fail: 'no split is given' }, { id: 'prices', what: 'every daily price series answered', warn: 'one did not: markets that need it are left out' }];
/** The dataset. prices / y2 as inputsOf takes them; live = /api/market-live; bonds = /api/bond-futures (US 2-year future, bp on the day). The day is the one the live prices are from. */
export function coreStore({ prices, y2, live, bonds, errors = {} }, now = Date.now()) {
  const date = live?.date ?? null, M = live?.markets ?? {}, zt = bonds?.today?.ZT ?? (bonds?.last?.day === date ? bonds?.last?.today?.ZT : null), I = inputsOf(prices, y2), rows = {};
  const move = k => (k === 'US2Y' ? (fin(zt?.bp) ? zt.bp / 100 : NaN) : fin(M[k]?.chgPct) ? Math.log(1 + M[k].chgPct / 100) : NaN);
  for (const [id, use] of Object.entries(EARNED)) { const skip = driversOf(id).filter(d => !use.includes(d)), L = date ? linksFor(id, I, date, skip) : null, S = L && splitDay(id, L, move, skip); if (S) { const r4 = v => Math.round(v * 1e4) / 1e4; rows[id] = { total: r4(S.total), units: r4(S.units), parts: S.parts.map(p => ({ k: p.k, name: NAMES[p.k], v: r4(p.v) })), rest: r4(S.rest), missing: S.missing, fit: r4(S.fit), linksTo: L.to, text: splitSay(S) }; } }
  const n = Object.keys(rows).length, ok = n >= 6, bad = Object.keys(errors), at = new Date(now).toISOString();
  const quality = Q.summarise({ split: Q.item([Q.rule('links', ok, 'fail', `only ${n} of ${Object.keys(EARNED).length} markets could be split`), bad.length ? Q.rule('prices', false, 'warn', `did not answer: ${bad.join(', ')}`) : null]) }, { now });
  return envelope(DATASET, { ok, version: VERSION, builtAt: at, asOf: at, stale: false, staleWhy: null, sources: [{ id: '/api/market-live', label: 'Live prices', asOf: date, ageH: null }, { id: 'oanda-d1', label: 'OANDA daily closes', asOf: null, ageH: null }, { id: '/api/bond-futures', label: 'US 2-year future', asOf: null, ageH: null }],
    notes: ['The usual same-day link over the last 63 sessions, not a proof of cause and not a forecast.', 'Only the markets that passed on 2019 to 2026 are split (analysis/output/move-split/results.json).'], quality, data: { date, rows } });
}

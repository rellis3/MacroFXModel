// js/terminal/oiFlowCore.js: the PURE half of "Strikes through the day" on the OI Replay tab (js/terminal/oiFlowView.js). No DOM, no fetch.
//
// Owner 2026-12-23, from a "where it grows, it goes" gamma video. The catch in that claim: a strike's gamma grows because price came nearer, with nobody
// trading. So every change is split, contract by contract, against a chosen starting capture b:
//   price part   = contracts held at b x (gamma now - gamma at b)      what the strike would have done had nobody traded since
//   trading part = contracts added since b x gamma now
// The two add up to the change exactly. Volatility and the clock sit in the price part. "Contracts" is open interest + volume so far, i.e. as if every
// trade opened a position, so sizes are the most the book could be. Neither part says who bought or sold, or where price goes next (untested).
import { wallSec } from './oiReplayCore.js';

export const ROOTS = { SPX500_USD: 'ES', NAS100_USD: 'NQ', US2000_USD: 'RTY', 'XAU/USD': 'GC', 'XAG/USD': 'SI', 'EUR/USD': 'EUR' };
export const LATER_ONLY = new Set(['EUR/USD']);   // same-day euro options: the feed's gamma is too noisy to split
/** The book actually shown for a market: the chosen one, or later expiries where same-day is not served. */
export const bookFor = (pair, book) => (LATER_ONLY.has(pair) ? 'later' : book);
/** A strike or a future's price in its own decimals. */
export const fmtStrike = k => (+k).toLocaleString('en-GB', Math.abs(k) < 10 ? { minimumFractionDigits: 4, maximumFractionDigits: 5 } : { maximumFractionDigits: 2 });
export const FIRST_DAY = '2026-12-10';
export const BOOKS = [['today', 'Expiring today', 'Options that expire on the day shown'], ['later', 'Later expiries', 'The next expiries after today, on the same futures month']];
export const BASES = [['0', 'First capture', 'Change since the first capture of the day'], ['120', '2 h', 'Change over the last two hours'], ['60', '1 h', 'Change over the last hour']];
export const GAP_S = 40 * 60;   // captures land every 15 minutes, and every 30 while both one-minute recorders run (2027-01-04 on); a longer hole is drawn as a hole

/** Server payload -> the same with London wall-clock seconds (the tab's time axis). */
export const withClock = d => ({ ...d, s: d.t.map(wallSec) });
/** Index of the last capture at or before chart time T, or -1. */
export function indexAt(s, T = Infinity) { let i = -1; for (let k = 0; k < s.length; k++) if (s[k] <= T) i = k; return i; }
/** The capture a change is measured from: the first one, or the last one at least `mins` before capture i. */
export function baseIndex(s, i, mins = 0) { if (!(mins > 0) || i < 0) return 0; return Math.max(0, indexAt(s, s[i] - mins * 60)); }

/** One contract between captures b and i. enter = its size when first recorded, if that was after b (the captured strikes follow price). */
export function split(c, b, i) {
  if (i < c.from) return { size: 0, price: 0, trade: 0, enter: 0 };
  const k = Math.max(b, c.from), size = c.n[i] * c.g[i];
  return { size, price: c.n[k] * (c.g[i] - c.g[k]), trade: (c.n[i] - c.n[k]) * c.g[i], enter: c.from > b ? c.n[k] * c.g[k] : 0 };
}

/** Per strike at capture i against b: { K, C: {...}, P: {...}, size, late } sorted by strike. */
export function strikes(d, b, i) {
  const m = new Map(), z = () => ({ size: 0, price: 0, trade: 0, enter: 0 });
  for (const c of d.contracts) {
    if (i < c.from) continue;
    let r = m.get(c.K); if (!r) m.set(c.K, r = { K: c.K, C: z(), P: z(), late: false });
    const x = split(c, b, i), a = r[c.cp];
    for (const k of Object.keys(a)) a[k] += x[k];
    if (x.enter > 0) r.late = true;
  }
  return [...m.values()].map(r => ({ ...r, size: r.C.size + r.P.size })).sort((a, b2) => a.K - b2.K);
}

/** The biggest changes, one row per strike and side: { K, cp, size, price, trade, change, late }. */
export function movers(rows, max = 8) {
  const out = [];
  for (const r of rows) for (const cp of ['C', 'P']) { const x = r[cp]; if (x.size > 0 || x.price) out.push({ K: r.K, cp, size: x.size, price: x.price, trade: x.trade, change: x.price + x.trade, late: x.enter > 0 }); }
  return out.sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, max);
}

/** Calls against puts at each capture up to i: { s, calls, puts, bal } with bal = (calls - puts) / (calls + puts). */
export function balance(d, i) {
  return d.s.slice(0, i + 1).map((s, k) => { let calls = 0, puts = 0; for (const c of d.contracts) if (k >= c.from) { const v = c.n[k] * c.g[k]; if (c.cp === 'C') calls += v; else puts += v; } return { s, calls, puts, bal: calls + puts > 0 ? (calls - puts) / (calls + puts) : 0 }; });
}

/** One strike (calls + puts) through the day: { s, size, still } where still = the size had nobody traded since capture b. null before it was recorded. */
export function strikeLine(d, K, b, i) {
  const cs = d.contracts.filter(c => c.K === K);
  return d.s.slice(0, i + 1).map((s, k) => {
    const on = cs.filter(c => k >= c.from); if (!on.length) return { s, size: null, still: null };
    let size = 0, still = 0;
    for (const c of on) { const q = Math.max(b, c.from); size += c.n[k] * c.g[k]; still += c.n[q] * c.g[k]; }
    return { s, size, still: k >= b ? still : null };
  });
}

/** Runs of points with no hole between them longer than GAP_S (and no null value of `key`). */
export function runs(pts, key = null) {
  const out = []; let cur = null, prev = null;
  for (const p of pts) {
    if (key && p[key] == null) { cur = null; prev = null; continue; }
    if (!cur || p.s - prev > GAP_S) out.push(cur = []);
    cur.push(p); prev = p.s;
  }
  return out;
}
export const holes = s => s.slice(1).map((v, k) => ({ a: s[k], b: v })).filter(g => g.b - g.a > GAP_S);

export function money(v) {
  if (!Number.isFinite(v)) return '–';
  const a = Math.abs(v), sg = v < 0 ? '−' : '';
  return a >= 1e9 ? `${sg}$${(a / 1e9).toFixed(2)}bn` : a >= 1e6 ? `${sg}$${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)}m` : `${sg}$${Math.round(a / 1e3)}k`;
}
export const signed = v => (v > 0 ? '+' : '') + money(v);

/** One plain sentence on the biggest riser. It describes; it never says where price goes. */
export function readOf(rows, fmtK) {
  const up = movers(rows, 999).filter(x => x.change > 0)[0];
  if (!up) return 'No strike has grown since then.';
  const name = `${fmtK(up.K)} ${up.cp === 'C' ? 'calls' : 'puts'}`;
  if (up.price <= 0) return `Biggest riser: ${name}, ${signed(up.change)}. All of it is new trading; price and the clock alone would have shrunk it.`;
  const sh = Math.round(up.price / up.change * 100);
  return `Biggest riser: ${name}, ${signed(up.change)}. ${sh >= 100 ? 'All' : `${sh}%`} of that is price, volatility and the clock, with nobody trading${sh >= 100 ? '' : `; ${100 - sh}% is new trading`}.`;
}

/** The strikes to draw: those around price and the day's path, never more than `max`, nearest to price first. */
export function inView(rows, path, px, max = 26) {
  if (!rows.length) return [];
  const lo = Math.min(...path), hi = Math.max(...path), pad = Math.max((hi - lo) * 0.25, px * 0.002);
  const near = rows.slice().sort((a, b) => Math.abs(a.K - px) - Math.abs(b.K - px));
  const inside = near.filter(r => r.K >= lo - pad && r.K <= hi + pad);
  return (inside.length >= 10 ? inside : near.slice(0, 12)).slice(0, max).sort((a, b) => a.K - b.K);
}

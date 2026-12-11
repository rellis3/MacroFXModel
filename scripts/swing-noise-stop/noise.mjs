// scripts/swing-noise-stop/noise.mjs: the C.OG noise-threshold stop method, pure (forge/SWING_NOISE_STOP_PREREG.md; education/cog-snippets.md #1).
// "Model and test in the data what changes actually yield any predictive power. That's your noise threshold ... a noise threshold for each horizon."
//
// For each trade, on its UNSTOPPED path (the engine's tested hold), in units of the daily sigma of a trailing look-back L: the final result, and for each
// stop level k on a grid the result a stop at k would have given (a touch fills at the stop, a gap through it at the open). For each k, the
// CONTINUATION c(k) = mean(final - stopped result) over the trades that touched k: what holding on, from the fill, went on to add. With no information
// in the excursion c(k) is about 0 (optional stopping: a random walk has no drift from any stopping point), or above it when the entry's edge is still
// to come. c(k) < 0 means a move of k against predicts a further loss: the excursion carries information there. The noise threshold k* is the smallest
// k whose block-bootstrap 95% CI for c(k) sits below 0 (n >= minN); the stop goes one grid step beyond it ("just beyond the noise").
// (Measuring from the level -k instead of the fill reads overshoot and gaps as information: the placebo in noise.test.mjs caught that, 2026-12-11.)
import { sigmaPct } from '../../js/core/swingBook.js';

export const GRID = Array.from({ length: 15 }, (_, i) => 0.5 + 0.25 * i);   // 0.5 .. 4.0 sigma
export const LOOKBACKS = [10, 21, 42, 63];                                    // 2 weeks, 1, 2, 3 months (sessions)

/** Seeded uniform [0, 1) (mulberry32). */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * One trade's unstopped path. bars: completed daily bars of the instrument, ascending [{date, o, h, l, c}]; t: { entryDate, side, hold }.
 * Entry = the close of the last bar dated before entryDate (the midnight price); the path = the `hold` bars from entryDate on (as js/core/swingBook.js
 * updateBook). Returns { entry, path, maePct, finPct, sigma: {20, ...lookbacks} (daily %, trailing, before entry) } or null when short.
 */
export function excursion(bars, t, lookbacks = LOOKBACKS) {
  const pre = bars.filter(b => b.date < t.entryDate), path = bars.filter(b => b.date >= t.entryDate).slice(0, t.hold);
  if (!pre.length || path.length < t.hold) return null;
  const entry = pre.at(-1).c, s = t.side === 'LONG' ? 1 : -1;
  const adverse = b => (s > 0 ? (entry - Math.min(b.l, b.o, b.c)) : (Math.max(b.h, b.o, b.c) - entry)) / entry * 100;
  const maePct = Math.max(0, ...path.map(adverse)), finPct = s * (path.at(-1).c / entry - 1) * 100;
  const sigma = { 20: sigmaPct(pre, 20) }; for (const L of lookbacks) sigma[L] = sigmaPct(pre, L);
  return { entry, path, maePct, finPct, sigma };
}

/** The trade's result in % with a stop at stopPct: a bar that opens beyond the stop fills at its open (gap), a touch fills at the stop, else the final. */
export function stopped(x, side, stopPct) {
  const s = side === 'LONG' ? 1 : -1, stopPx = x.entry * (1 - s * stopPct / 100);
  for (const b of x.path) {
    if (s > 0 ? b.o <= stopPx : b.o >= stopPx) return s * (b.o / x.entry - 1) * 100;
    if (s > 0 ? b.l <= stopPx : b.h >= stopPx) return -stopPct;
  }
  return x.finPct;
}

/** Block ids: rows grouped in 20-session calendar blocks of their entry date (all trades entered in a block resample together). */
export function blocks(rows, size = 20) {
  const dates = [...new Set(rows.map(r => r.date))].sort(), ix = new Map(dates.map((d, i) => [d, Math.floor(i / size)])), g = new Map();
  rows.forEach((r, i) => { const b = ix.get(r.date); if (!g.has(b)) g.set(b, []); g.get(b).push(i); });
  return [...g.values()];
}
/** Block-bootstrap the statistic f(indices) B times: { est, lo, hi, pLE0 (share of resamples <= 0) }. */
export function boot(rows, f, { B = 2000, seed = 20261211, size = 20 } = {}) {
  const bl = blocks(rows, size), u = rng(seed), est = f(rows.map((_, i) => i)), out = [];
  for (let b = 0; b < B; b++) { const ix = []; for (let j = 0; j < bl.length; j++) ix.push(...bl[Math.floor(u() * bl.length)]); const v = f(ix); if (Number.isFinite(v)) out.push(v); }
  out.sort((a, c) => a - c); const q = p => out[Math.min(out.length - 1, Math.max(0, Math.floor(p * out.length)))];
  return { est, lo: q(0.025), hi: q(0.975), pLE0: out.filter(v => v <= 0).length / Math.max(1, out.length), n: rows.length };
}

/** One trade as a row for look-back L: { date, fin, fills[] } in sigma_L units; fills[j] = the stopped result at GRID[j] x sigma_L, null when untouched. */
export function row(x, side, L, date, grid = GRID) {
  const sL = x.sigma[L]; if (!(sL > 0)) return null;
  return { date, fin: x.finPct / sL, fills: grid.map(k => (x.maePct >= k * sL ? stopped(x, side, k * sL) / sL : null)) };
}

/**
 * The noise threshold for one look-back. rows: from row(). Returns { table: [{ k, n, cont, lo, hi }], kStar, stopK }.
 * kStar = smallest k with n >= minN and CI high < 0; stopK = kStar + one grid step (null when no threshold inside the grid).
 */
export function noiseThreshold(rows, { grid = GRID, minN = 30, B = 2000, seed = 20261211 } = {}) {
  const table = grid.map((k, j) => {
    const f = ix => { let s = 0, n = 0; for (const i of ix) { const v = rows[i].fills[j]; if (v != null) { s += rows[i].fin - v; n++; } } return n ? s / n : NaN; };
    const n = rows.filter(r => r.fills[j] != null).length;
    if (n < minN) return { k, n, cont: n ? f(rows.map((_, i) => i)) : null, lo: null, hi: null };
    const b = boot(rows, f, { B, seed }); return { k, n, cont: b.est, lo: b.lo, hi: b.hi };
  });
  const hit = table.find(r => r.hi != null && r.hi < 0), step = grid.length > 1 ? grid[1] - grid[0] : 0.25;
  return { table, kStar: hit?.k ?? null, stopK: hit ? hit.k + step : null };
}

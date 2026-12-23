// js/terminal/fxMatrixCore.js: the Currency rates matrix (the pair-by-pair view under the one currency strength board). Pure: reads the terminal's ONE strength
// read (js/terminal/ccyStrengthRead.js fromCore: the core dataset /api/core/ccy-strength; eight currencies, today plus the 1H / 4H / 1D / 1W windows, scores in
// typical moves that sum to zero) and builds
//   strengthTable   the eight currencies by the windows: score and rank
//   pairMatrix      the 8 x 8 grid for one window: a cell = the row currency's score minus the column currency's, i.e. how far the row has out-run the column in
//                   typical moves (the fit makes the grid consistent: no triangle can contradict itself). The same numbers as the board, pair by pair.
// 2026-12-22: the "firming / fading" word is REMOVED. It compared a currency's mean RANK on 1H/4H with its mean rank on 1D/1W and fired on a gap of 3 places, a
// threshold nobody measured, on ranks that swap inside the noise floor. The windows are side by side in the table: a reader can see a currency stronger on one
// than another, with each window's noise floor stated, and nothing is asserted about a turn.
// Ordering and size only. Nothing here is a direction call or a trade; the words say what has happened over each window.
import { PAIRS } from '../ccyStrengthCore.js';
import { CCYS, KEYS as READ_KEYS, HEADLINE, endsOf } from './ccyStrengthRead.js';

const fin = v => v != null && Number.isFinite(+v);
export const KEYS = READ_KEYS;   // TODAY (the headline), 1H, 4H, 1D, 1W

/** Which instrument key (Pair page) is this two-currency combination, in the orientation the market quotes it? null when there is none. */
export function pairOf(a, b) {
  if (PAIRS.includes(`${a}_${b}`)) return { inst: `${a}${b}`, base: a, quote: b };
  if (PAIRS.includes(`${b}_${a}`)) return { inst: `${b}${a}`, base: b, quote: a };
  return null;
}

/** Rows for the table, ordered by the headline window's rank (today; else 1D; else the first window that has data). window availability is kept per column. */
export function strengthTable(payload) {
  if (!payload?.ok) return { ok: false, error: payload?.error ?? 'currency strength is not available' };
  const hz = payload.horizons ?? {};
  const cols = KEYS.map(k => { const h = hz[k]; if (!h?.available) return { key: k, available: false, reason: h?.reason ?? 'no data for this window' };
    const e = endsOf({ ...h, scores: Array.isArray(h.scores) ? [...h.scores].sort((a, b) => b.score - a.score) : [], lead: h.lead ?? { leader: h.leader ?? null, laggard: h.laggard ?? null } });
    return { key: k, available: true, flat: !!h.flat, from: h.from, to: h.to, unitPct: h.unitPct, leader: e.leader?.ccy ?? null, laggard: e.laggard?.ccy ?? null, ends: e.text, spread: h.spread, adjusted: !!h.adjusted, noise: h.noise ?? null }; });
  const get = (k, c) => (Array.isArray(hz[k]?.scores) ? hz[k].scores.find(s => s.ccy === c) ?? null : null);
  const rows = CCYS.map(c => {
    const cells = Object.fromEntries(KEYS.map(k => { const s = get(k, c); return [k, s ? { score: s.score, rank: s.rank } : null]; }));
    return { ccy: c, cells, turning: null };
  });
  const ok = k => cols.find(x => x.key === k)?.available;
  const key = ok(HEADLINE) ? HEADLINE : ok('1D') ? '1D' : KEYS.find(ok) ?? null;
  if (key) rows.sort((a, b) => (a.cells[key]?.rank ?? 99) - (b.cells[key]?.rank ?? 99));
  return { ok: true, cols, rows, orderedBy: key, asOf: payload.asOf ?? null, closed: !!payload.closed, closeLabel: payload.closeLabel ?? null, anyAvailable: cols.some(c => c.available) };
}

/** REMOVED 2026-12-22 (see the header): kept as a function that says nothing, so an older caller reads "no word" instead of an untested one. */
export function turning() { return null; }
export const TURN_WORDS = {};

/** The 8 x 8 grid for a window: cells[i][j] = score(row i) - score(col j); null when that window has no data. Ordered by the window's own ranking. */
export function pairMatrix(payload, hz) {
  const h = payload?.horizons?.[hz];
  if (!payload?.ok || !h?.available || !Array.isArray(h.scores)) return null;
  const order = [...h.scores].sort((a, b) => b.score - a.score), by = Object.fromEntries(h.scores.map(s => [s.ccy, s.score]));
  const ccys = order.map(s => s.ccy);
  const cells = ccys.map(a => ccys.map(b => (a === b ? null : by[a] - by[b])));
  const max = Math.max(0.01, ...cells.flat().filter(fin).map(Math.abs));
  return { hz, ccys, cells, max, unitPct: h.unitPct, from: h.from, to: h.to, flat: !!h.flat };
}

/** The rule-built sentence over the table: who leads and trails on each available window, a leader or laggard named only past that window's noise floor.
 *  No direction or trade wording. */
export function tableSentence(t) {
  if (!t?.ok || !t.anyAvailable) return null;
  const parts = t.cols.filter(c => c.available && !c.flat).map(c => `${c.key === HEADLINE ? 'today' : c.key}: ${c.ends || 'no clear leader or laggard'}`);
  return parts.length ? `By window: ${parts.join('; ')}.` : 'The market has not moved on any window yet.';
}

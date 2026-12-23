// js/terminal/fxHoloCore.js: the pure maths behind Jarvis's FX MATRIX hologram (js/terminal/jarvisViewFxMatrix.js). Reads the terminal's ONE strength read (js/terminal/ccyStrengthRead.js
// fromCore: the core dataset; eight currencies, today plus 1H / 4H / 1D / 1W, scores in typical moves that sum to zero, rank 1 = strongest) through fxMatrixCore's strengthTable, and builds
//   holoModel(payload)        the windows that have data, each currency's score / rank per window and its "stronger / weaker lately" word
//   windowState(model, key)   one window: the currencies in strength order (grid order), their scores, and the biggest pair gap (strongest over weakest)
//   heightOf(v)               a cell's column height: linear in sigma (one shared scale for every window, so a morph compares like with like), capped and MARKED as capped
//   ccyCard(model, key, ccy)  the selected currency's card: score, rank, the word, the two it has out-run most and the two it has lagged most
//   placeLabels(items)        greedy label placement so no two overlay labels overlap (priority first, nudged, else dropped)
//   fxgridScript(model)       the SHOW line: strongest / weakest over the shortest window and the biggest pair gap, in plain words
// A cell (row a, column b) = score(a) - score(b): how far a has out-run b over the window, in units of a normal move. DESCRIPTION ONLY: what has happened, never a forecast.
import { strengthTable, TURN_WORDS, KEYS } from './fxMatrixCore.js';

export { KEYS, TURN_WORDS };
const fin = v => v != null && v !== '' && Number.isFinite(+v);
export const PER_SIGMA = 0.36;          // world units of column height per 1 sigma
export const CAP_SIGMA = 5;             // a gap beyond this is drawn at the cap and marked as capped
export const SPOKEN = { USD: 'the dollar', EUR: 'the euro', GBP: 'sterling', JPY: 'the yen', CHF: 'the Swiss franc', CAD: 'the Canadian dollar', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar' };
export const OVER = { TODAY: 'so far today', '1H': 'over the last hour', '4H': 'over the last four hours', '1D': 'over the last day', '1W': 'over the last week' };
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
/** Signed sigma for display: "+1.2" / "-0.4" / "0.0"; "n/a" for a missing value. */
export const sg = v => (!fin(v) ? 'n/a' : Math.abs(v) < 0.05 ? '0.0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`);

/** The whole payload reduced to what the hologram draws. Never throws: a bad payload gives { ok: false, error }. */
export function holoModel(payload) {
  let t; try { t = strengthTable(payload); } catch (e) { t = { ok: false, error: 'the currency strength payload could not be read' }; }
  if (!t?.ok) return { ok: false, error: t?.error ?? 'currency strength is not available' };
  const score = {}, rank = {};
  const windows = t.cols.map(c => {
    const s = {}, r = {}; let n = 0;
    for (const row of t.rows) { const cell = row.cells[c.key]; if (cell && fin(cell.score)) { s[row.ccy] = +cell.score; r[row.ccy] = fin(cell.rank) ? +cell.rank : null; n++; } }
    const available = !!c.available && n >= 2;
    score[c.key] = s; rank[c.key] = r;
    // leader / laggard: named only past the window's noise floor (js/core/ccyStrength.js lead); null = no clear leader / laggard
    return { key: c.key, available, flat: !!c.flat, reason: available ? null : (c.reason ?? 'no data for this window'), unitPct: fin(c.unitPct) ? +c.unitPct : null, from: c.from ?? null, to: c.to ?? null, leader: c.leader ?? null, laggard: c.laggard ?? null };
  });
  const turning = Object.fromEntries(t.rows.map(r => [r.ccy, r.turning ?? null]));
  const ccys = t.rows.map(r => r.ccy);
  return { ok: true, ccys, windows, score, rank, turning, asOf: t.asOf, closed: t.closed, closeLabel: t.closeLabel, anyAvailable: windows.some(w => w.available) };
}

/** The window the view opens on: today when it has data (the terminal board's headline window), else 1D, else the first window that does; null when none. */
export const defaultWindow = m => (!m?.ok ? null : m.windows.find(w => w.key === 'TODAY' && w.available)?.key ?? m.windows.find(w => w.key === '1D' && w.available)?.key ?? m.windows.find(w => w.available)?.key ?? null);
/** The shortest window with data that actually moved (the SHOW scene's window); falls back to the shortest with data. */
export const shortestWindow = m => (!m?.ok ? null : m.windows.find(w => w.available && !w.flat)?.key ?? m.windows.find(w => w.available)?.key ?? null);

/**
 * One window: grid order = strongest first (ties keep the payload order), every currency's score (a currency with no score sits at 0 at the end), and the biggest pair gap.
 * Returns null when the window has no data.
 */
export function windowState(m, key) {
  const w = m?.ok ? m.windows.find(x => x.key === key) : null;
  if (!w?.available) return null;
  const sc = m.score[key] ?? {}, ccys = m.ccys;
  const order = [...ccys].sort((a, b) => (fin(sc[b]) ? sc[b] : -Infinity) - (fin(sc[a]) ? sc[a] : -Infinity) || ccys.indexOf(a) - ccys.indexOf(b));
  const score = Object.fromEntries(ccys.map(c => [c, fin(sc[c]) ? sc[c] : 0]));
  const idx = Object.fromEntries(order.map((c, i) => [c, i]));
  const has = order.filter(c => fin(sc[c]));
  const hi = has[0], lo = has[has.length - 1], gap = hi && lo && hi !== lo ? sc[hi] - sc[lo] : 0;
  const rank = Object.fromEntries(order.map((c, i) => [c, m.rank[key]?.[c] ?? (fin(sc[c]) ? i + 1 : null)]));
  return { key, order, idx, score, rank, missing: ccys.filter(c => !fin(sc[c])), biggest: gap > 0.05 ? { a: hi, b: lo, v: gap } : null, flat: w.flat || gap <= 0.05, unitPct: w.unitPct, from: w.from, to: w.to, leader: w.leader ?? null, laggard: w.laggard ?? null };
}

/** Column height for a gap of v sigma: linear, sign kept, capped at CAP_SIGMA and flagged so the view can mark it. NaN -> 0. */
export function heightOf(v, { perSigma = PER_SIGMA, cap = CAP_SIGMA } = {}) {
  if (!fin(v)) return { h: 0, capped: false };
  const a = Math.abs(+v), capped = a > cap;
  return { h: Math.sign(+v) * Math.min(a, cap) * perSigma, capped };
}

/** Linear blend of two window states' per-currency slot and score, for the morph (p 0..1, eased by the caller). Writes into out (allocated once). */
export function blendInto(out, from, to, p, ccys) {
  for (const c of ccys) {
    const a = from ?? to, b = to ?? from;
    out.idx[c] = (a?.idx[c] ?? 0) + ((b?.idx[c] ?? 0) - (a?.idx[c] ?? 0)) * p;
    out.score[c] = (a?.score[c] ?? 0) + ((b?.score[c] ?? 0) - (a?.score[c] ?? 0)) * p;
  }
  return out;
}

/** The selected currency's card over one window: its score and rank, the word, the two it has out-run most and the two it has lagged most (gaps in sigma). */
export function ccyCard(m, key, ccy) {
  const ws = windowState(m, key); if (!ws || !(ccy in ws.score)) return null;
  const s = ws.score[ccy], others = ws.order.filter(c => c !== ccy && !ws.missing.includes(c)).map(c => ({ ccy: c, v: s - ws.score[c] }));
  const outran = others.filter(o => o.v > 0.05).sort((a, b) => b.v - a.v).slice(0, 2), lagged = others.filter(o => o.v < -0.05).sort((a, b) => a.v - b.v).slice(0, 2);
  const word = m.turning?.[ccy] ?? null;
  return { ccy, key, score: ws.missing.includes(ccy) ? null : s, rank: ws.rank[ccy], of: ws.order.length - ws.missing.length, word, wordText: word ? TURN_WORDS[word] : null, outran, lagged };
}

/**
 * Greedy label placement: items [{ x, y, w, h, pri }] (x, y = the label's top-left in px). Highest pri first; a label that overlaps one already placed is nudged up or down
 * (by its own height, up to `tries` times each way); if it still overlaps, or leaves the bounds, it is dropped. Returns the items with { show, x, y } set (same array).
 */
export function placeLabels(items, { tries = 2, pad = 2, W = Infinity, H = Infinity } = {}) {
  const placed = [], hit = (a, b) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  const order = items.map((it, i) => i).sort((i, j) => (items[j].pri ?? 0) - (items[i].pri ?? 0) || i - j);
  for (const i of order) {
    const it = items[i]; it.show = false;
    const offs = [0]; for (let k = 1; k <= tries; k++) offs.push(-k * (it.h + pad), k * (it.h + pad));
    for (const dy of offs) {
      const c = { x: it.x, y: it.y + dy, w: it.w, h: it.h };
      if (c.x < 0 || c.y < 0 || c.x + c.w > W || c.y + c.h > H) continue;
      if (placed.some(p => hit(c, p))) continue;
      it.x = c.x; it.y = c.y; it.show = true; placed.push(c); break;
    }
  }
  return items;
}

/**
 * The window the SHOW line reads: the shortest that moved, except in the evening or on a closed (anchored) market, where "the last hour" is a thin after-hours or pre-close
 * hour (Helix evening 27 Nov 2026, a US half day), so the line reads the day when it has data. opts = { evening }.
 */
export const scriptWindow = (m, { evening = false } = {}) => {      // the evening's day is the core's TODAY (since midnight London), the window the tone scene names its leader from: one answer in one programme (2026-12-23)
  const has = k => m?.windows?.some(w => w.key === k && w.available);
  return evening && has('TODAY') ? 'TODAY' : (evening || m?.closed) && has('1D') ? '1D' : shortestWindow(m);
};
const OVER_CLOSED = { TODAY: 'over the day, into the close', '1H': 'in the last hour before the close', '4H': 'over the last four hours into the close', '1D': 'over the day, into the close', '1W': 'over the week, into the close' };
/** The SHOW line: 2-3 plain sentences over the window scriptWindow picks. null when there is nothing to say. No forecast words. */
export function fxgridScript(m, opts = {}) {
  const key = scriptWindow(m, opts), ws = windowState(m, key); if (!ws) return null;
  const over = (m.closed ? OVER_CLOSED[key] : opts.evening && (key === '1D' || key === 'TODAY') ? 'over the day' : OVER[key]) ?? `over the ${key} window`;
  if (ws.flat || !ws.biggest) return `${cap1(over)}, the eight major currencies have barely moved against each other, so the matrix lies flat. This describes what has happened, not a forecast.`;
  const { a, b, v } = ws.biggest, name = c => SPOKEN[c] ?? c;
  const second = ws.order.filter(c => !ws.missing.includes(c))[1];
  // a leader or laggard is NAMED only past the window's noise floor (the board's own rule); inside it the line says there is no clear one
  const lead = ws.leader === a, lag = ws.laggard === b;
  let s = lead && lag ? `${cap1(over)}, ${name(a)} is the strongest of the eight major currencies and ${name(b)} the weakest.`
    : lead ? `${cap1(over)}, ${name(a)} is the strongest of the eight major currencies; none is clearly the weakest.`
    : lag ? `${cap1(over)}, no currency is clearly the strongest of the eight; ${name(b)} is the weakest.`
    : `${cap1(over)}, no currency is clearly the strongest or the weakest of the eight: the top and the bottom of the board sit inside its noise.`;
  s += ` The widest gap on the grid is ${name(a)} against ${name(b)}, about ${v.toFixed(1)} typical moves.`;
  if (lead && second && second !== b) s += ` ${cap1(name(second))} is next strongest.`;
  return `${s} This describes what has happened, not a forecast.`;
}

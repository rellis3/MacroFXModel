// js/terminal/matrixCore.js: the cross-asset board and the sector rotation map (Insight tab), from the daily market bundle (/api/drill-series). Pure: no DOM, no fetch.
//
//   returnsGrid     every asset in the basket with its 1, 5 and 20 session move, and how unusual each is against that asset's own history (unusualCore).
//   corrMatrix      the correlation of daily moves between the basket's assets over the last N sessions (N = 20 and 120) and where the 20 session one sits
//                   against the 120 session one. 20 daily moves give a correlation a standard error of about 0.22, so only a difference beyond ~0.5 in
//                   Fisher z is called a change, and with ~90 pairs about 2 will pass by chance (the 20 sessions sit inside the 120, so fewer than 5%): both are stated on the board.
//   rotation        the 11 US sector ETFs against SPY over the last 20 sessions: relative strength (the sector's 20 session move over SPY's, 100 = level)
//                   and its momentum (the change in that over 5 sessions), with a trail of earlier points and the quadrant the sector sits in.
// All of it describes what has happened. None of it is a forecast, and the board says so.

import { metaFor, SECTORS } from './insightSeries.js';
import { analyse, change } from './unusualCore.js';

export const ASSET_BASKET = ['spx', 'nq', 'r2k', 'de30', 'uk100', 'jp225', 'dxyIce', 'eurusd', 'usdjpy', 'gbpusd', 'audusd', 'us2y', 'us10y', 'tips', 'hy', 'vix', 'move', 'gold', 'silver', 'copper', 'oil', 'natgas', 'btc'];
/** An older saved bundle may lack the ICE dollar index: the broad one then stands in, under its own name. */
const held = (keys, S) => keys.map(k => (k === 'dxyIce' && !S?.dxyIce ? 'dxy' : k)).filter(k => Array.isArray(S?.[k]));
export const CORR_BASKET = ['spx', 'nq', 'r2k', 'dxyIce', 'us10y', 'tips', 'hy', 'vix', 'gold', 'oil', 'copper', 'btc', 'eurusd', 'usdjpy'];
export const WIN_SHORT = 20, WIN_LONG = 120;
const fin = v => v != null && Number.isFinite(+v);
/** A 20 session correlation counts as moved only when it is ALSO this far from the 120 session one: near 1 the noise bar shrinks to nothing, and -0.99 against -0.97 was ringed (review 2026-12-29). */
export const MIN_CHANGE = 0.1;
/** The last row at least half of the basket has printed. The bundle's newest row can hold only the few series that print first, and a window ending there is a session short for the rest. */
export function lastFull(bundle, keys = CORR_BASKET) {
  const S = bundle?.series ?? {}, have = held(keys, S); let i = (bundle?.dates?.length ?? 0) - 1; if (!have.length) return i;
  while (i > 0 && have.filter(k => fin(S[k][i])).length * 2 < have.length) i--;
  return i;
}

/** Daily moves of a series on the bundle's date axis (index i = the move from row i-1 to row i), null where either end is missing. */
export function dailyMoves(vals, kind) {
  const out = new Array(vals.length).fill(null);
  for (let i = 1; i < vals.length; i++) { const a = vals[i - 1], b = vals[i]; if (fin(a) && fin(b)) out[i] = change(+a, +b, kind); }
  return out;
}
/** Pearson correlation of two move arrays over the last `win` rows ending at row `end` (inclusive), pairs where both exist. { r, n } or null under 8 pairs. */
export function corr(ma, mb, win, end = ma.length - 1) {
  const xs = [], ys = [];
  for (let i = Math.max(0, end - win + 1); i <= end; i++) if (fin(ma[i]) && fin(mb[i])) { xs.push(ma[i]); ys.push(mb[i]); }
  const n = xs.length; if (n < 8) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  if (sxx <= 0 || syy <= 0) return null;
  return { r: Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))), n };
}
const fisher = r => 0.5 * Math.log((1 + Math.min(0.999, Math.max(-0.999, r))) / (1 - Math.min(0.999, Math.max(-0.999, r))));

/**
 * The correlation matrix for `keys`: cells[i][j] = { r20, r120, n20, n120, dz, moved } (moved = the 20 session value differs from the 120 session one by more than the noise).
 * `noise` is 1.96 standard errors of the Fisher z difference as if the two windows were separate (about 0.51 for 20 vs 120). They are not: the short one is the end of the long one,
 * so the real spread of the difference is smaller and an unchanged pair passes about 2.3% of the time, not 5% (2.4% in a simulation of unchanged pairs, 2026-12-25). The pairs are not independent, so the count is set against the board's own past (corrPast), not a by-chance count.
 */
export function corrMatrix(bundle, keys = CORR_BASKET, { short = WIN_SHORT, long = WIN_LONG, end = (bundle?.dates?.length ?? 0) - 1, moves = null } = {}) {
  const dates = bundle?.dates ?? [], series = bundle?.series ?? {};
  const have = held(keys, series);
  const mv = moves ?? Object.fromEntries(have.map(k => [k, dailyMoves(series[k], metaFor(k).kind)]));
  const bar = (a, b) => 1.96 * Math.sqrt(1 / (a - 3) + 1 / (b - 3)), noise = bar(short, long);   // each pair is held to the bar for the days IT has: some legs share only 15 of the 20
  const cells = have.map((a, i) => have.map((b, j) => {
    if (i === j) return { r20: 1, r120: 1, n20: short, n120: long, dz: 0, moved: false };
    const s = corr(mv[a], mv[b], short, end), l = corr(mv[a], mv[b], long, end);
    if (!s || !l) return null;
    const dz = fisher(s.r) - fisher(l.r);
    return { r20: s.r, r120: l.r, n20: s.n, n120: l.n, dz, moved: Math.abs(dz) > bar(s.n, l.n) && Math.abs(s.r - l.r) >= MIN_CHANGE };
  }));
  const pairs = [];
  for (let i = 0; i < have.length; i++) for (let j = i + 1; j < have.length; j++) if (cells[i][j]) pairs.push({ a: have[i], b: have[j], ...cells[i][j] });
  const flagged = pairs.filter(p => p.moved).sort((x, y) => Math.abs(y.dz) - Math.abs(x.dz));
  return { keys: have, cells, pairs, flagged, noise, asOf: dates[end] ?? null, short, long };
}
/** How many pairs the board flagged on past days (one every five sessions, each with the rows up to that day only), scaled to today's number of pairs. */
export function corrPast(bundle, rows, keys = CORR_BASKET, pairs = null) {
  const have = held(keys, bundle?.series), moves = Object.fromEntries(have.map(k => [k, dailyMoves(bundle.series[k], metaFor(k).kind)]));
  return rows.map(end => { const c = corrMatrix(bundle, keys, { end, moves }); return c.pairs.length ? c.flagged.length * (pairs ?? c.pairs.length) / c.pairs.length : null; });
}
/** The correlation said in words: strength and sign, never a direction call. */
export function corrWords(r) {
  const a = Math.abs(r), s = r >= 0 ? 'together' : 'opposite ways';
  return a < 0.2 ? 'barely related' : `${a < 0.45 ? 'loosely' : a < 0.7 ? 'fairly closely' : 'closely'} ${s}`;
}

/** Every asset in the basket: its 1, 5, 20 session move and the percentile of each against its own history. */
export function returnsGrid(bundle, keys = ASSET_BASKET) {
  const dates = bundle?.dates ?? [], series = bundle?.series ?? {}, refDate = bundle?.to ?? dates[dates.length - 1] ?? null;
  const rows = [];
  for (const key of held(keys, series)) {
    const a = analyse(key, dates, series[key], { refDate }); if (!a || a.tooShort) continue;
    rows.push({ key, label: a.label, group: a.group, go: a.go, stale: a.stale, to: a.to, moves: [1, 5, 20].map(k => a.moves[k] ?? null), last: a.lastFmt, kind: a.kind });
  }
  // the day most rows end on, not the bundle's newest row: with one early series on a new day, every row was marked "to" the day before
  const n = {}; for (const r of rows) n[r.to] = (n[r.to] ?? 0) + 1;
  return { rows, asOf: Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? 1 : -1))[0] ?? refDate };
}

/** Relative strength map for the sector ETFs against `base` (spy). Needs ~45 sessions. null when the bundle lacks the base or every sector. */
export function rotation(bundle, { base = 'spy', sectors = SECTORS, rsWin = 20, momWin = 5, trail = 4 } = {}) {
  const dates = bundle?.dates ?? [], series = bundle?.series ?? {};
  if (!Array.isArray(series[base])) return null;
  // sessions are counted on the closes the sector and the base SHARE: the bundle's dates also hold days the US stock market was shut, and a look-back that landed on one
  // dropped the current point and drew last week's under today's date (Thanksgiving, seen 24 Dec 2026)
  const rel = key => { const s = series[key], b = series[base], out = []; for (let i = 0; i < dates.length; i++) if (fin(s[i]) && fin(b[i]) && b[i] > 0) out.push({ date: dates[i], v: s[i] / b[i], s: s[i] }); return out; };
  const rsAt = (r, i) => (i >= rsWin && r[i - rsWin].v > 0 ? 100 * r[i].v / r[i - rsWin].v : null);
  const items = [];
  for (const key of sectors) {
    if (!Array.isArray(series[key])) continue;
    const r = rel(key), end = r.length - 1, pts = [];
    for (let t = 0; t <= trail; t++) {
      const i = end - t * momWin, rs = rsAt(r, i), prev = rsAt(r, i - momWin);
      if (rs != null && prev != null) pts.push({ date: r[i].date, rs, mom: rs - prev });
    }
    if (!pts.length) continue;
    const now = pts[0], abs = k => (end >= k && r[end - k].s > 0 ? r[end].s / r[end - k].s - 1 : null), abs20 = abs(rsWin), abs5 = abs(5);
    const quadrant = now.rs >= 100 ? (now.mom >= 0 ? 'leading' : 'weakening') : (now.mom >= 0 ? 'improving' : 'lagging');
    items.push({ key, label: metaFor(key).label, now, trail: pts.slice(1).reverse(), quadrant, abs20, abs5, rel20: now.rs - 100 });
  }
  if (!items.length) return null;
  items.sort((a, b) => b.rel20 - a.rel20);
  items.forEach((x, i) => { x.rank = i + 1; });
  return { items, base, rsWin, momWin, asOf: items.reduce((m, x) => (x.now.date > m ? x.now.date : m), ''), counts: ['leading', 'weakening', 'lagging', 'improving'].map(q => ({ q, n: items.filter(x => x.quadrant === q).length })) };
}
export const QUADRANT_TEXT = {
  leading: 'ahead of the S&P 500 over 20 sessions and still gaining on it',
  weakening: 'ahead of the S&P 500 over 20 sessions but the lead has been shrinking',
  lagging: 'behind the S&P 500 over 20 sessions and still losing ground',
  improving: 'behind the S&P 500 over 20 sessions but closing the gap',
};

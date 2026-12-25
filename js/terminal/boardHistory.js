// js/terminal/boardHistory.js: how many readings a board USUALLY flags, from its own past days. Pure: no DOM, no fetch, no clock.
//
// WHY (terminal review, 2026-12-25): three boards set their count beside "about N by chance alone", a number that is right only for independent readings. Theirs overlap,
// trend and move together: Spreads was above its printed chance count on 99% of 157 past days, Cross-asset called an ordinary day busy on 52%. So each board is now counted
// again on past days, each with the data up to that day only, and today is said against those counts. And readings that move together are counted as one group.
import { corr, dailyMoves } from './matrixCore.js';
import { metaFor } from './insightSeries.js';

const fin = v => v != null && Number.isFinite(+v);
export const PAST_STEP = 5, PAST_BACK = 750, PAST_MIN = 40;   // a past day every five sessions over about three years; under 40 of them nothing is said

/** Where vals[i] sits (0..1, ties half) among vals[0..i], for each i in `at` (ascending). One pass, so three years of days cost no more than one. */
export function expandingPct(vals, at, min = 60) {
  const sorted = [], out = new Map(); let next = 0;
  const find = x => { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < x) lo = m + 1; else hi = m; } return lo; };
  for (let i = 0; i < vals.length && next < at.length; i++) {
    const x = vals[i]; let lo = 0;
    if (fin(x)) { lo = find(x); sorted.splice(lo, 0, x); }
    if (i === at[next]) { next++; if (fin(x) && sorted.length >= min) { let eq = lo; while (sorted[eq] === x) eq++; out.set(i, (lo + (eq - lo) / 2) / sorted.length); } }
  }
  return out;
}
/** The past days looked at: positions on an n-long date axis, oldest first, never the last row (today). */
export function pastRows(n, { step = PAST_STEP, back = PAST_BACK, from = 0 } = {}) {
  const out = []; for (let i = n - 1 - step; i >= Math.max(from, n - 1 - back); i -= step) out.push(i); return out.reverse();
}
/** Today's count against the board's own: { n, median, lo, hi (the middle 80%), above (share of past days with fewer) } or null with too few past days. */
export function standing(now, past) {
  const s = past.filter(fin).sort((a, b) => a - b), n = s.length; if (n < PAST_MIN || !fin(now)) return null;
  const q = p => s[Math.min(n - 1, Math.round(p * (n - 1)))];
  return { n, median: q(0.5), lo: q(0.1), hi: q(0.9), above: s.filter(x => x < now).length / n, word: now > q(0.9) ? 'high' : now < q(0.1) ? 'low' : 'usual' };
}
/** That, in a sentence. `say` turns a stored number into words (a count, or a share of the list). */
export function standingText(st, say = v => String(Math.round(v))) {
  if (!st) return 'Too few past days are held to say how many is usual.';
  const verdict = st.word === 'high' ? `That is more than on ${Math.round(st.above * 100)}% of those days` : st.word === 'low' ? 'That is fewer than usual' : "So today's count is ordinary for this board";
  return `On ${st.n} past days (one a week) the usual count was ${say(st.median)}, and ${say(st.lo)} to ${say(st.hi)} on four days in five. ${verdict}.`;
}

/** A market's average calendar month (%), from the twelve seasonal cells of /api/desk-season. A month is seasonal against this, not against zero: December +0.5% on an index that averages +0.8% a month is a weak month. */
export function seasonUsual(r) { const m = (r?.months ?? []).filter(x => fin(x.mean) && x.n > 0), n = m.reduce((a, x) => a + x.n, 0); return n ? m.reduce((a, x) => a + x.mean * x.n, 0) / n : null; }
/** Is a cell within two standard errors (2.1 at about 18 years) of the average month? true = noise, also when it cannot be judged. */
export function seasonNoise(m, usual) { return !(fin(m?.mean) && fin(m?.sd) && m.n > 5 && fin(usual)) || Math.abs(m.mean - usual) <= 2.1 * m.sd / Math.sqrt(m.n); }

/** The Unusual board on past days: the number of hot readings each day, scaled to today's number of readings (the list was shorter then). */
export function unusualPast(bundle, { threshold = 0.95, measures = null, horizons = [1, 5, 20], minN = 120 } = {}) {
  const dates = bundle?.dates ?? [], S = bundle?.series ?? {}, rows = pastRows(dates.length, { from: 250 }), hits = rows.map(() => 0), seen = rows.map(() => 0);
  for (const key of Object.keys(S)) {
    const meta = metaFor(key), idx = [], v = []; S[key].forEach((x, i) => { if (fin(x)) { idx.push(i); v.push(+x); } }); if (v.length < minN) continue;
    let p = 0; const at = [], day = []; rows.forEach((r, d) => { while (p < idx.length && idx[p] <= r) p++; if (p >= minN && r - idx[p - 1] <= 5) { at.push(p - 1); day.push(d); } });
    const uniq = [...new Set(at)], add = (vals, ext) => { const P = expandingPct(vals, uniq); at.forEach((a, j) => { const x = P.get(a); if (x == null) return; seen[day[j]]++; if ((ext ? Math.abs(2 * x - 1) : x) >= threshold) hits[day[j]]++; }); };
    for (const k of horizons) add(v.map((b, i) => (i < k ? null : meta.kind === 'rate' ? Math.abs(b - v[i - k]) : b > 0 && v[i - k] > 0 ? Math.abs(Math.log(b / v[i - k])) : null)), false);
    if (meta.level) add(v, true);
  }
  return hits.map((h, d) => (seen[d] ? (measures ? h / seen[d] * measures : h) : null));
}

/** The Spreads board on past days: how many pairs sat in the outer tenth at either end of their own history to that day, scaled to today's number of pairs.
 *  series: [{ dates, vals }], one per live pair. Pairs join as their own record passes 250 closes. */
export function spreadsPast(series, dates, { outer = 0.1, minN = 250 } = {}) {
  const at = new Map(dates.map((d, i) => [d, i])), rows = pastRows(dates.length, { from: 250 }), hits = rows.map(() => 0), seen = rows.map(() => 0);
  for (const s of series) {
    const pos = s.dates.map(d => at.get(d) ?? -1), idx = [], day = []; let p = 0;
    rows.forEach((r, d) => { while (p < pos.length && pos[p] <= r) p++; if (p >= minN && r - pos[p - 1] <= 5) { idx.push(p - 1); day.push(d); } });
    const P = expandingPct(s.vals, [...new Set(idx)], minN); idx.forEach((a, j) => { const x = P.get(a); if (x == null) return; seen[day[j]]++; if (x >= 1 - outer || x <= outer) hits[day[j]]++; });
  }
  return hits.map((h, d) => (seen[d] ? h / seen[d] * series.length : null));
}

/** Series that have moved together lately (|correlation| of daily moves at or over `r` across 120 sessions) as one group: [[key, ...], ...], biggest first. */
export function togetherGroups(bundle, keys, { r = 0.6, win = 120 } = {}) {
  const S = bundle?.series ?? {}, K = keys.filter(k => Array.isArray(S[k]));
  return groupMoves(Object.fromEntries(K.map(k => [k, dailyMoves(S[k], metaFor(k).kind)])), { r, win });
}
/** The same on daily changes already worked out: { key: [change per row] }, every list on the same rows. */
export function groupMoves(mv, { r = 0.6, win = 120 } = {}) {
  const K = Object.keys(mv), parent = Object.fromEntries(K.map(k => [k, k]));
  const root = k => { while (parent[k] !== k) k = parent[k]; return k; };
  for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const c = corr(mv[K[i]], mv[K[j]], win); if (c && c.n >= 40 && Math.abs(c.r) >= r) parent[root(K[j])] = root(K[i]); }
  const by = new Map(); for (const k of K) { const x = root(k); by.set(x, [...(by.get(x) ?? []), k]); }
  return [...by.values()].sort((a, b) => b.length - a.length);
}

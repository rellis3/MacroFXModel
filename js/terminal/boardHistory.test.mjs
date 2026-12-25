// node --test js/terminal/boardHistory.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { expandingPct, pastRows, standing, standingText, unusualPast, spreadsPast, togetherGroups, seasonUsual, seasonNoise } from './boardHistory.js';
import { rankBundle, expectedByChance } from './unusualCore.js';
import { corrMatrix, corrPast, CORR_BASKET } from './matrixCore.js';
import { unusualHtml } from './unusualView.js';
import { goldFit, ratioPast } from './goldCore.js';
import { chanceOfCause, pathOf, peakWindow } from './movedWhyCore.js';
import { analogueResultHtml, tail } from './analogueView.js';
import { buildRegimeStudy } from '../macroRegimeFx.js';

const rng = s => () => ((s = (s * 16807) % 2147483647) / 2147483647), gauss = r => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
const dates = n => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10));
const N = 900, D = dates(N), r0 = rng(7), common = Array.from({ length: N }, () => gauss(r0));
const path = (seed, share) => { const r = rng(seed); let v = 100; return Array.from({ length: N }, (_, i) => (v *= Math.exp(0.01 * (share * common[i] + Math.sqrt(1 - share * share) * gauss(r))))); };
const B = { dates: D, to: D[N - 1], series: { gold: path(2, 0), oil: path(3, 0), spx: path(4, 0.95), nq: path(5, 0.95), r2k: path(6, 0.95), copper: path(8, 0) } };

test('a past day is judged on the data up to it only: adding later data changes no earlier count', () => {
  const cut = n => ({ dates: D.slice(0, n), to: D[n - 1], series: Object.fromEntries(Object.entries(B.series).map(([k, v]) => [k, v.slice(0, n)])) });
  const a = unusualPast(B), rowsA = pastRows(N, { from: 250 }), b = unusualPast(cut(N - 5)), rowsB = pastRows(N - 5, { from: 250 });
  const at = new Map(rowsA.map((r, i) => [r, a[i]])); let n = 0; rowsB.forEach((r, i) => { if (at.has(r)) { n++; assert.equal(b[i], at.get(r)); } }); assert.ok(n > 50);
});
test('the past count on a day is the count the board itself would have shown that day', () => {
  const rows = pastRows(N, { from: 250 }), past = unusualPast(B), i = rows.length - 1, n = rows[i] + 1;
  const then = expectedByChance(rankBundle({ dates: D.slice(0, n), to: D[n - 1], series: Object.fromEntries(Object.entries(B.series).map(([k, v]) => [k, v.slice(0, n)])) }).rows);
  assert.equal(past[i], then.hits);
  const vals = B.series.gold.slice(0, 300); assert.ok(Math.abs(expandingPct(vals, [299]).get(299) - vals.filter(v => v < vals[299]).length / 300) < 0.005);
});
test('correlation: the past counts are the matrix itself cut at that day', () => {
  const rows = pastRows(N, { from: 125 }), past = corrPast(B, rows, CORR_BASKET), r = rows[10];
  assert.equal(past[10], corrMatrix({ dates: D.slice(0, r + 1), series: Object.fromEntries(Object.entries(B.series).map(([k, v]) => [k, v.slice(0, r + 1)])) }).flagged.length);
});
test('today is called ordinary inside the middle 80% of its own past, high above it, and nothing is said on a short record', () => {
  const past = Array.from({ length: 100 }, (_, i) => i % 25);
  assert.equal(standing(20, past).word, 'usual'); assert.match(standingText(standing(20, past)), /ordinary/); assert.match(standingText(standing(40, past)), /more than on 100%/);
  assert.equal(standing(5, past.slice(0, 20)), null); assert.match(standingText(null), /Too few past days/);
  assert.doesNotMatch(unusualHtml(rankBundle(B), { past: unusualPast(B) }), /by chance alone/);
});
test('series that move together are one group, and the board says how many separate stories the hot ones are', () => {
  const g = togetherGroups(B, Object.keys(B.series)); assert.deepEqual([...g[0]].sort(), ['nq', 'r2k', 'spx']); assert.equal(g.length, 4);
  assert.match(unusualHtml(rankBundle(B), { groups: g }), /4 separate stories, not 6/);
});
test('spreads: lines that trend sit in the outer tenth far more than a fifth of the time, which is why the past count is the yardstick', () => {
  const past = spreadsPast(Object.values(B.series).map(vals => ({ dates: D, vals })), D); assert.ok(past.length > 80);
  assert.ok(past.reduce((a, b) => a + b, 0) / past.length / 6 > 0.25);
});
test('gold: the fit uses the ICE index when the bundle has it and carries the size of its usual miss', () => {
  const S = { ...B.series, dxy: path(9, 0).map((v, i) => (i > N - 7 ? null : v)), dxyIce: path(10, 0), tips: path(11, 0).map(v => v / 50) };
  const f = goldFit({ series: S }), old = goldFit({ series: { ...S, dxyIce: undefined } });
  assert.equal(f.dollar, 'dxyIce'); assert.equal(f.n, 20); assert.ok(old.n < 16); assert.ok(f.errPct > 3 && f.errPct < 6, `1% a day over 20 sessions is about 4.5%: ${f.errPct}`);
  assert.equal(ratioPast({ gold: B.series.gold, gvz: B.series.gold.map(() => 16) }, 99).pct, 1);
});
test('season: a month is judged against the market\'s average month, not against zero', () => {
  const months = Array.from({ length: 12 }, () => ({ mean: 0.8, sd: 4, n: 18 })); months[11] = { mean: 0.47, sd: 3, n: 18 }; months[6] = { mean: 5, sd: 2, n: 18 };
  const u = seasonUsual({ months }); assert.ok(u > 0.8 && u < 1.3); assert.equal(seasonNoise(months[11], u), true); assert.equal(seasonNoise(months[6], u), false); assert.equal(seasonNoise({ mean: null }, u), true);
});
test('a matched cause carries the rate at which random times would have matched, and it rises with the number of items', () => {
  const from = Date.parse('2026-12-21T22:00:00Z'), session = { from, to: from + 864e5 }, r = rng(5); let p = 100;
  const m15 = Array.from({ length: 96 }, (_, i) => ({ time: from / 1000 + i * 900, close: (p *= 1 + 0.0004 * gauss(r) + (i > 50 && i < 54 ? 0.002 : 0)) })), pts = pathOf(m15, session, 100), dir = 1, m = { unit: 'pct' };
  const ctx = { pts, peak: peakWindow(pts, dir, 'pct'), dir, dayMove: (p / 100 - 1) * 100 }, one = chanceOfCause(m, 1, ctx), eight = chanceOfCause(m, 8, ctx);
  assert.ok(one > 0.02 && one < 0.4, String(one)); assert.ok(eight > one * 2 && eight <= 1); assert.equal(chanceOfCause(m, 0, ctx), null); assert.equal(chanceOfCause(m, 3, { pts: null }), null);
});
test('past days like today are set against any day, with the exact chance of the count', () => {
  assert.ok(Math.abs(tail(8, 8, 0.63) - 0.63 ** 8) < 1e-12); assert.ok(tail(5, 8, 0.63) > 0.5);
  const h = analogueResultHtml({ horizon: 20, keys: ['a', 'b'], span: {}, episodes: [{ date: 'x' }], tightness: 0.5, typical: 2.5, outcomes: { spx: { n: 8, up: 5, lo: -1, hi: 2, median: 1, each: [], base: { n: 900, up: 0.63, median: 1.3 } } } });
  assert.match(h, /higher after 63% of all of them/); assert.match(h, /told you nothing extra/); assert.match(h, /close matches/);
});
test('the regime study carries each pair\'s all-days row, the base its cells are read against', () => {
  const s = (seed, k) => path(seed, 0).map((v, i) => ({ date: D[i], value: v / k }));
  const st = buildRegimeStudy({ real: s(20, 50), credit: s(21, 30), ten: s(22, 25), two: s(23, 25) }, { EURUSD: s(24, 90) }), b = st.base.EURUSD[20];
  assert.ok(b.hitRate > 0 && b.n === Object.values(st.regimes).reduce((a, r) => a + (r.EURUSD?.[20]?.all.n ?? 0), 0));
});

// The sealed range test's scoring (holdout_open.mjs) and its currency-vol reader (holdout_fx_iv.mjs), on made-up numbers. Opens no price data.
import assert from 'node:assert/strict';
import * as H from './holdout_open.mjs';
import { fromCaptures, join, ivOfCapture } from './holdout_fx_iv.mjs';

assert.equal(H.pinball(2, 1, 0.75), 0.75); assert.equal(H.pinball(1, 2, 0.75), 0.25); assert.equal(H.pinball(1, 1, 0.9), 0);
const line = w => Object.fromEntries(H.Q.map(q => [q, { p50: w, p75: w, p90: w }])), real = { hl: 1, oh: 1, ol: 1 };
assert.equal(H.lossOf(line(1), real, 1), 0, 'a line on the move costs nothing');
assert.ok(Math.abs(H.lossOf(line(2), real, 2) - H.lossOf(line(2), real, 1) / 2) < 1e-12, 'losses are in sigmas');
{ // each day counts once, however many markets it has
  const rows = [{ date: 'a', lossC: 1, lossP: 2 }, { date: 'b', lossC: 3, lossP: 2 }, { date: 'b', lossC: 3, lossP: 2 }], r = H.ratioOf(rows, { draws: 200 });
  assert.equal(r.ratio, 1); assert.equal(r.days, 2); assert.equal(r.rows, 3); assert.ok(r.lo <= r.ratio && r.hi >= r.ratio); assert.deepEqual(H.ratioOf(rows, { draws: 200 }), r, 'the same draw every time'); }
assert.deepEqual([-1, 0, 1].map(x => H.regimeOf(x, [-0.5, 0.5])), ['quiet', 'normal', 'busy']);
{ const rows = [1, 2, 3, 4].map(v => ({ regime: 0, real: { hl: v }, chosen: line(3), plain: line(1) })), m = l => H.regimeMiss(rows, l, [-1, 1]).miss; assert.equal(m('chosen'), 0); assert.equal(m('plain'), 0.5); }
const ok = { pooled: { ratio: 0.98, hi: 0.99 }, missChosen: 0.02, missPlain: 0.05, byClass: { fx: 0.98 }, crossByClass: { fx: { long: 0.01, short: 0.05 } } }, v = o => H.verdictOf({ ...ok, ...o }).verdict;
assert.equal(v({}), 'PASS'); assert.equal(v({ pooled: { ratio: 0.99, hi: 1.01 } }), 'UNDERPOWERED'); assert.equal(v({ pooled: { ratio: 1.01, hi: 1.02 } }), 'FAIL');
assert.equal(v({ missChosen: 0.05 }), 'FAIL', 'a tie is not smaller'); assert.equal(v({ byClass: { fx: 0.9, index: 1.006 } }), 'FAIL'); assert.equal(v({ crossByClass: { fx: { long: 0.051, short: 0 } } }), 'FAIL');
{ // bars from the session after the cutoff never reach the calculation (summer time: London midnight is 23:00 UTC)
  const t = ['2026-08-21T22:59:00Z', '2026-08-21T23:00:00Z'].map(x => Date.parse(x) / 1000), p = { n: 2, times: t }; for (const k of ['opens', 'highs', 'lows', 'closes', 'volumes']) p[k] = [1, 2];
  const c = H.cutBars(p, H.CUTOFF); assert.equal(c.n, 1); assert.deepEqual(c.closes, [1]); }

const row = (dte, iv) => ['X', dte, '08/01/2027', 1.07, 1.07, 0, 0, 0.01, 0, 0, iv, iv, 0, 10, 0, 10].join('\t'), cap = (iv, at) => ({ 'EUR/USD': { rawIVTerm: `${row(10, iv)}\n${row(60, iv)}`, savedAtMs: at } });
assert.ok(Math.abs(ivOfCapture(cap(6, 1)['EUR/USD']) - 6) < 1e-9); assert.equal(ivOfCapture({}), null);
{ const c = fromCaptures([{ date: '2026-09-05', payload: cap(6, 10) }, { date: '2026-09-06', payload: cap(6, 20) }, { date: '2026-09-07', payload: {} }, { date: '2026-09-08', payload: cap(7, 40) }], 'EUR/USD');
  assert.deepEqual(c.map(x => x.at), [10, 40], 'the same table saved again keeps its first time');
  assert.deepEqual(join([{ date: 'h', at: 10, v: 5 }], c).map(x => x.v), [5, 7], 'captures only after the settlement history'); }
console.log('holdout_open.test.mjs: all checks passed');

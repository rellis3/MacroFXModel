// node --test js/futuresFlow.test.mjs : futures flow on the live gamma chart (OI Lab v2 and the Desk Terminal's Options tab).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flowSummary } from './footprintCore.js';
import { alignFlow, flowAt, netRows, flowWords, stripRows, fetchFlow, FLOW_ROOT } from './futuresFlow.js';
import { OANDA } from './gammaLiveChart.js';

const T0 = Date.parse('2026-12-30T00:00:00Z') / 1000;
const doc = (tick, px) => ({ sym: 'X', day: '2026-12-30', rule: 'quote', tick, base: 1, built: 'b', bars: Array.from({ length: 20 }, (_, m) => { const p = px(m); return [600 + m, p, p + tick, p, p, [[0, 3, 1], [1, 2, 10]]]; }) });
const sum = (rows, i) => rows.reduce((a, r) => a + r[i], 0);

test('the small copy keeps every contract, whatever the row height, and closes each 5 minutes on its last trade', () => {
  const d = doc(0.25, m => 7000 + m), f = flowSummary(d), g = flowSummary(d, { maxRows: 7 });
  assert.equal(sum(f.rows, 1), 100); assert.equal(sum(f.rows, 2), 220); assert.equal(sum(g.rows, 1), 100); assert.equal(sum(g.rows, 2), 220);
  assert.ok(g.rows.length <= 8 && g.step > f.step); assert.equal(f.bars.length, 4); assert.deepEqual(f.bars[0], [600, 25, 55, 7004]);
  assert.equal(flowSummary({ tick: 1, bars: [] }).rows.length, 0);
  assert.equal(flowSummary(doc(0.0000005, m => 0.0062 + m * 1e-6)).bars.length, 4);
});
test('futures prices move on to the chart by the ratio at the same minutes; the forming candle is not used', () => {
  const f = flowSummary(doc(0.25, m => 7000 + m)), c = [0, 1, 2, 3].map(i => ({ time: T0 + 36000 + i * 300, close: (7004 + i * 5) * 0.998 })); c[3].close = 1;
  const A = alignFlow('SPX500_USD', f, c);
  assert.ok(Math.abs(A.ratio - 0.998) < 1e-9); assert.equal(A.matched, 3); assert.equal(A.buy, 220); assert.equal(A.sell, 100);
  assert.ok(Math.abs(A.rows[0].lo - 7000 * 0.998) < 1e-6); assert.deepEqual(A.strip.map(x => x.net), [30, 30, 30, 30]); assert.equal(stripRows(A)[0].time, T0 + 36000);
});
test('yen futures are turned over: the price is one over, and a bought future is a sold USD/JPY', () => {
  const f = flowSummary(doc(0.0000005, m => 0.0062 + m * 1e-6)), c = [0, 1, 2, 3].map(i => ({ time: T0 + 36000 + i * 300, close: 1 / f.bars[i][3] }));
  const A = alignFlow('USD/JPY', f, c);
  assert.ok(Math.abs(A.ratio - 1) < 1e-9); assert.equal(A.sell, 220); assert.equal(A.buy, 100); assert.ok(A.rows.every(r => r.lo < r.hi && r.p > 160 && r.p < 162)); assert.ok(A.strip.every(x => x.net < 0));
});
test('bigger candles gather the 5-minute flow; a day the chart has no candles for gives nothing', () => {
  const f = flowSummary(doc(0.25, m => 7000 + m)), c = [0, 1, 2].map(i => ({ time: T0 + 36000 + (i - 1) * 900, close: 7014 }));
  const A = alignFlow('SPX500_USD', f, c); assert.deepEqual(A.strip.map(x => x.net), [90, 30]);
  assert.equal(alignFlow('SPX500_USD', f, c.map(x => ({ ...x, time: x.time + 86400 * 5 }))), null); assert.equal(alignFlow('SPX500_USD', null, c), null);
});
test('two visits to one price stay apart: a candle shows its own trades, and the blocks add up to the day', () => {
  const d = { sym: 'X', day: '2026-12-30', rule: 'quote', tick: 1, base: 1, bars: [[612, 100, 100, 100, 100, [[0, 90, 10]]], [900, 100, 100, 100, 100, [[0, 5, 70]]], [901, 101, 101, 101, 101, [[0, 1, 1]]]] };
  const f = flowSummary(d), c = [600, 615, 885, 900, 915].map(m => ({ time: T0 + m * 60, close: 100 })), A = alignFlow('SPX500_USD', f, c);
  assert.equal(sum(f.cells, 2), 96); assert.equal(sum(f.cells, 3), 81);
  const am = flowAt(A, T0 + 36000), pm = flowAt(A, T0 + 54000); assert.deepEqual([am.rows[0].sell, am.rows[0].buy], [90, 10]); assert.deepEqual([pm.rows[0].sell, pm.rows[0].buy, pm.rows.length], [5, 70, 2]);
  assert.equal(flowAt(A, T0 + 615 * 60), null); assert.equal(flowAt(A, undefined), null); assert.equal(A.rows[0].sell, 95);
});
test('the difference: no contract lost when rows are put together, and the three biggest are marked', () => {
  const rows = Array.from({ length: 150 }, (_, i) => ({ lo: i, hi: i + 1, buy: 10 + (i === 40 ? 90 : 0), sell: 10 + (i === 90 ? 50 : 0) })).reverse(), R = netRows(rows);
  assert.ok(R.length <= 48); assert.equal(R.reduce((a, r) => a + r.vol, 0), 3140); assert.equal(R.reduce((a, r) => a + r.net, 0), 40);
  assert.deepEqual(R.filter(r => r.top).map(r => r.net), [90, -50]); assert.ok(R.every((r, i) => !i || r.lo === R[i - 1].hi)); assert.equal(netRows(rows.slice(0, 5)).length, 5);
});
test('the words: no market, no day, no match, and the day itself; every market drawn has candles', async () => {
  assert.match(flowWords('XPT/USD', null, null), /not recorded/); assert.match(flowWords('EUR/USD', null, null, 'nothing recorded for this market yet.'), /nothing recorded/);
  const f = flowSummary(doc(0.25, m => 7000 + m)); assert.match(flowWords('SPX500_USD', f, null), /no candles for that day/);
  assert.match(flowWords('USD/JPY', f, { buy: 100, sell: 1.2e6 }), /1\.20 million sold, turned round to read as USD\/JPY/);
  for (const k of Object.keys(FLOW_ROOT)) assert.ok(OANDA[k], k);
  await assert.rejects(fetchFlow('EUR/USD', async () => ({ status: 404 })), /nothing recorded/);
});

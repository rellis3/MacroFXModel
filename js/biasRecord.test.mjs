import test from 'node:test';
import assert from 'node:assert/strict';
import { biasRecord, strengths, recordWord, dollarWord } from './biasRecord.js';
const px = (eur, jpy) => ({ EURUSD: eur, GBPUSD: 1.3, AUDUSD: 0.66, NZDUSD: 0.58, USDJPY: jpy, USDCAD: 1.4, USDCHF: 0.8 });
test('strengths: a higher EURUSD is a stronger EUR and weaker USD; a higher USDJPY a weaker JPY', () => {
  const a = strengths(px(1.10, 150)), b = strengths(px(1.12, 155));
  assert.ok(b.EUR > a.EUR && b.JPY < a.JPY);
  assert.equal(strengths({ EURUSD: 1.1 }), null);
});
test('bias record: scored from the next open (never before the call), or from the price at publication when stored', () => {
  const days = [
    { date: '2026-11-02', biases: { EUR: 1, JPY: -1 }, open: px(1.10, 150) },
    { date: '2026-11-03', biases: { EUR: 1, JPY: 1 }, open: px(1.11, 152) },   // EUR up, JPY down from 11-02's call
    { date: '2026-11-04', biases: { EUR: -1 }, open: px(1.12, 154), atPublication: px(1.12, 154) },
    { date: '2026-11-05', biases: {}, open: px(1.11, 153) },
  ];
  const r = biasRecord(days);
  // 11-02 call scored from 11-03 open to 11-04 open: EUR up (hit), JPY weaker (hit for -1)
  // 11-03 call scored from 11-04 open to 11-05 open: EUR down (miss for +1), JPY stronger (hit for +1)
  // 11-04 call from its publication price to 11-05 open: EUR down (hit for -1)
  assert.equal(r.byCcy.EUR.h1.n, 3); assert.equal(r.byCcy.EUR.h1.hits, 2);
  assert.equal(r.byCcy.JPY.h1.n, 2); assert.equal(r.byCcy.JPY.h1.hits, 2);
  assert.equal(r.all.h5.n, 0);
  assert.match(r.startNote, /1 day scored from the price at publication, 2 from the next/);
  assert.match(recordWord(r.byCcy.EUR.h1, 1), /right 2 of 3 \(67%\) at 1 session: too few to call \(3; 20 needed\)/);
});
test('the dollar benchmark is counted on exactly the calls that were scored', () => {
  const days = [{ date: '2026-11-02', biases: { USD: 1, EUR: 1, JPY: -1 }, open: px(1.10, 150) }, { date: '2026-11-03', biases: {}, open: px(1.10, 150) }, { date: '2026-11-04', biases: {}, open: px(1.08, 155) }];
  const r = biasRecord(days);   // the dollar rose: USD hit, EUR call missed, JPY call hit; backing the dollar gets all three
  assert.deepEqual([r.all.h1.n, r.all.h1.hits, r.all.h1.usd], [3, 2, 3]); assert.equal(r.byCcy.EUR.h1.usd, 1);
  assert.equal(dollarWord(r.all.h1, 1), '3 of 3 (100%) at 1 session, 1 more than the desk');
  assert.equal(dollarWord({ n: 4, hits: 2 }, 1), '', 'an older record has no such count'); assert.equal(dollarWord(r.all.h5, 5), '');
});
test('record word: overlapping windows count as about n / h independent calls', () => {
  assert.match(recordWord({ n: 67, hits: 46, rate: 46 / 67 }, 5), /69%\) at 5 sessions: too few to call \(about 13 independent; 20 needed\)/);
  assert.match(recordWord({ n: 88, hits: 45, rate: 45 / 88 }, 1), /not distinguishable from a coin toss/);
});
test('record word: better than a coin needs the interval to clear 50%', () => {
  assert.match(recordWord({ n: 64, hits: 37, rate: 37 / 64 }, 1), /not distinguishable/);
  assert.match(recordWord({ n: 200, hits: 130, rate: 0.65 }, 1), /better than a coin/);
});
test('the dollar is counted once: against the mean of all eight, so the eight strengths add to zero', () => {
  const s = strengths(px(1.10, 150)), v = Object.values(s); assert.ok(Math.abs(v.reduce((a, b) => a + b, 0)) < 1e-9);
  // EUR up 7%, nothing else: EUR gains 7/8 of it, every other currency (the dollar too) loses the same 1/8
  const a = strengths(px(1.00, 150)), b = strengths(px(1.07, 150)), d = c => b[c] - a[c], m = Math.log(1.07);
  assert.ok(Math.abs(d('EUR') - m * 7 / 8) < 1e-9); assert.ok(Math.abs(d('USD') + m / 8) < 1e-9); assert.ok(Math.abs(d('USD') - d('JPY')) < 1e-9);
});
test('a weekend run is not a session: it is not scored and does not shift the horizons', () => {
  const days = [{ date: '2026-11-05', biases: { EUR: 1 }, open: px(1.10, 150) }, { date: '2026-11-06', biases: {}, open: px(1.11, 150) }, { date: '2026-11-08', biases: { EUR: 1 }, open: null }, { date: '2026-11-09', biases: {}, open: px(1.12, 150) }];
  const r = biasRecord(days); assert.equal(r.days, 3); assert.equal(r.byCcy.EUR.h1.n, 1); assert.equal(r.byCcy.EUR.h1.hits, 1);
});

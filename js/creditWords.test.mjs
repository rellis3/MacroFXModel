import test from 'node:test';
import assert from 'node:assert/strict';
import { creditWords, creditTail } from './creditWords.js';
const cb = (o = {}) => ({ state: 'widening', rows: [{ id: 'BAMLH0A0HYM2', oas: 352, asOf: '2026-12-28', chg20d: -16, pctile1y: 91, pctile5y: 91, pctile5yWindow: { years: 3 }, ...o }] });
test('level and direction are both in the word and the line, with the print dated', () => {
  const w = creditWords(cb());
  assert.equal(w.word, 'wide, narrowing'); assert.equal(w.tone, 'gold');
  assert.equal(w.line, 'US high yield pays 352bp over Treasuries (close of 28 Dec): wide (91st percentile of 1 year, 91st of 3 years), narrowing (−16bp in 20 sessions)');
});
test('the other corners, and nothing without a print', () => {
  assert.equal(creditWords(cb({ pctile1y: 10, chg20d: 12 })).word, 'tight, widening');
  assert.equal(creditWords(cb({ pctile1y: 50, chg20d: 1 })).word, 'mid-range, little changed');
  assert.equal(creditWords(cb({ chg20d: 30 })).tone, 'dn'); assert.equal(creditWords({ rows: [] }), null); assert.equal(creditWords(null), null);
});
test('creditTail: the riskiest companies beside high yield as a whole', () => {
  const cb = (hy, c) => ({ rows: [{ id: 'BAMLH0A0HYM2', oas: 351, pctile1y: hy }, { id: 'BAMLH0A3HYC', oas: 1335, pctile1y: c }] });
  assert.match(creditTail(cb(90, 88)), /1,335bp.*88th percentile.*90th.*about as stretched/);
  assert.match(creditTail(cb(40, 88)), /strain is in the weakest/);
  assert.equal(creditTail({ rows: [] }), '');
});
test('the path: a spread well off its two-week high is not called widening because of one day', async () => {
  const { creditPath } = await import('./creditWords.js'), up = Array.from({ length: 11 }, (_, i) => 3.51 + i * 0.04), dn = [3.89, 3.71, 3.65, 3.57, 3.58, 3.55, 3.53, 3.52, 3.51, 3.56], spark = [...up, ...dn];
  assert.deepEqual(creditPath({ spark }), { now: 356, hi: 391, hiAgo: 10, lo: 351, loAgo: 1, d10: -35, d1: 5 });
  const w = creditWords(cb({ oas: 356, chg20d: 5, pctile1y: 92, asOf: '2026-12-30', spark })); assert.equal(w.word, 'wide, off its high'); assert.equal(w.tone, 'gold');
  assert.equal(w.path, 'US high yield pays 356bp over Treasuries, high for the year, down from 391bp ten sessions earlier; up 5bp on the last day (close of 30 Dec)'); assert.match(w.line, /off its high \(\u221235bp in 10 sessions, \+5bp in 20\)/);
  assert.match(creditWords(cb({ oas: 356, chg20d: 5, asOf: '2026-12-30', spark, hi1y: { bp: 391, date: '2026-12-15' } })).path, /down from 391bp on 15 Dec/);
  const rise = Array.from({ length: 21 }, (_, i) => 3 + i * 0.02); assert.equal(creditWords(cb({ chg20d: 40, spark: rise })).dir, 'widening', 'a steady rise is still widening'); assert.equal(creditPath({ spark: [1, 2] }), null);
});

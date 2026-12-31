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

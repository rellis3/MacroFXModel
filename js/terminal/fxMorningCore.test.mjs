import test from 'node:test'; import assert from 'node:assert/strict';
import { build, html, wordOf, pairOf } from './fxMorningCore.js';

const sc = o => Object.entries(o).map(([ccy, score]) => ({ ccy, score })).sort((a, b) => b.score - a.score);
const strength = (o, lead = {}) => ({ ok: true, horizons: { TODAY: { available: true, words: 'today, since 00:00 London', scores: sc(o), lead }, '1W': { available: false } } });
const mk = names => ({ markets: Object.fromEntries(names.map(n => [n, { used: 0.5, usedPct: 50, medianPct: 0.4, basis: 'qlike', wasUsed: 0.4 }])) });

test('the words: one typical move is strong or weak, 0.4 firm or soft, less is flat', () => {
  assert.equal(wordOf(2.3), 'strong'); assert.equal(wordOf(-1), 'weak'); assert.equal(wordOf(0.5), 'firm'); assert.equal(wordOf(-0.4), 'soft'); assert.equal(wordOf(0.39), 'flat'); assert.equal(wordOf(null), null);
});
test('a pair is found whichever way round the site lists it', () => {
  const names = new Set(['EURUSD', 'USDJPY']);
  assert.deepEqual(pairOf('USD', 'EUR', names), { name: 'EURUSD', base: 'EUR', quote: 'USD' }); assert.deepEqual(pairOf('USD', 'JPY', names), { name: 'USDJPY', base: 'USD', quote: 'JPY' }); assert.equal(pairOf('EUR', 'JPY', names), null);
});
test('the pairs follow from the gap between two currencies, and the direction is the base against the quote', () => {
  const v = build({ strength: strength({ JPY: 2.3, USD: 0.8, EUR: -0.9, AUD: -1.1 }, { leader: 'JPY', laggard: null }), used: mk(['AUDJPY', 'EURJPY', 'USDJPY', 'EURUSD', 'AUDUSD', 'EURAUD']), calls: { AUDJPY: { call: 'SHORT', evidence: { tag: 'V' } } } });
  assert.equal(v.ok, true); assert.equal(v.lead, 'JPY is the strongest; no currency is clearly the weakest.');
  assert.equal(v.pairs[0].name, 'AUDJPY'); assert.equal(v.pairs[0].dir, 'lower'); assert.equal(v.pairs[0].says, 'AUD weak, JPY strong'); assert.equal(v.pairs[0].call, 'SHORT'); assert.equal(v.pairs[0].usedPct, 50);
  // EUR/USD: EUR soft, USD firm, 1.7 apart -> listed, lower; EUR/AUD 0.2 apart -> not listed
  assert.ok(v.pairs.some(p => p.name === 'EURUSD' && p.dir === 'lower')); assert.ok(!v.pairs.some(p => p.name === 'EURAUD')); assert.equal(v.n, 6);
  const h = html(v); assert.match(h, /description, not a forecast/); assert.match(h, /AUD\/JPY/); assert.doesNotMatch(h, /undefined|NaN/);
  // one currency picked: all of its pairs, however small the gap
  assert.match(html(v, 'EUR'), /EUR\/AUD/); assert.doesNotMatch(html(v, 'EUR'), /AUD\/JPY/);
});
test('no currency fills the list on its own, and nothing is listed when the gaps are small', () => {
  const o = { JPY: 3, USD: 0.2, EUR: 0.1, GBP: 0, CHF: -0.1, CAD: -0.2, AUD: -0.3, NZD: -0.4 };
  const v = build({ strength: strength(o), used: mk(['USDJPY', 'EURJPY', 'GBPJPY', 'CHFJPY', 'CADJPY', 'AUDJPY', 'NZDJPY']) });
  assert.equal(v.pairs.length, 3); assert.equal(v.all.length, 7);
  const q = build({ strength: strength({ USD: 0.3, EUR: -0.2 }), used: mk(['EURUSD']) }); assert.equal(q.pairs.length, 0); assert.match(html(q), /nothing stands out yet/);
  assert.equal(build({ strength: { ok: false, error: 'down' } }).ok, false); assert.match(html(build({})), /not available/);
});

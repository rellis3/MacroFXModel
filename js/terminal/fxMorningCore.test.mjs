import test from 'node:test'; import assert from 'node:assert/strict';
import { build, html, wordOf, pairOf, agreeOf, sheetOf, soToday } from './fxMorningCore.js';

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
  assert.equal(v.pairs.filter(p => !p.major).length, 3); assert.equal(v.all.length, 7); assert.ok(v.pairs.some(p => p.name === 'USDJPY'), 'the dollar pair of the strongest currency is listed');
  const q = build({ strength: strength({ USD: 0.3, EUR: -0.2 }), used: mk(['EURUSD']) }); assert.equal(q.pairs.length, 0); assert.match(html(q), /no pair stands out yet/);
  assert.equal(build({ strength: { ok: false, error: 'down' } }).ok, false); assert.match(html(build({})), /not available/);
});

test('the dollar pair of the strongest and the weakest currency is always listed, marked, whatever its gap', () => {
  const o = { JPY: 2.4, CHF: 1.9, USD: 1.8, CAD: 0, GBP: -0.2, EUR: -0.3, NZD: -0.4, AUD: -2 };
  const v = build({ strength: strength(o), used: mk(['USDJPY', 'AUDJPY', 'AUDCHF', 'AUDUSD', 'NZDJPY', 'EURJPY', 'GBPJPY', 'CADJPY', 'CHFJPY', 'GOLD', 'NQ']) });
  const u = v.pairs.find(p => p.name === 'USDJPY'); assert.ok(u && u.major, 'USD/JPY is 0.6 apart and still listed'); assert.match(html(v), />major</);
  assert.deepEqual(v.others.map(x => x.name), ['GOLD', 'NQ']); assert.match(html(v), /Other markets/); assert.doesNotMatch(html(v), /undefined|NaN/);
});
test('agreement: today, the week and the desk', () => {
  assert.equal(agreeOf(1.2, 0.9, 1).key, 'all'); assert.equal(agreeOf(1.2, -0.9, -1).key, 'against'); assert.equal(agreeOf(1.2, 0.9, -1).word, 'with the week, against the desk');
  assert.equal(agreeOf(-1.2, 0.1, null).key, 'today'); assert.equal(agreeOf(0.2, 1, 1).key, 'flat');
});
test('the sheet gives the nearest level each side that has not traded, in pips, and "so today" reads the row across', () => {
  const sheet = { price: 1.0612, open: 1.06, median: { pct: 0.5, dist: '53 pips' }, rows: [
    { side: 'above', traded: true, price: 1.0615, dist: 0.0003, labels: ['yesterday\'s low'] }, { side: 'above', traded: false, price: 1.064, dist: 0.0028, labels: ['chosen forecast high p50', 'week open'], p: 0.41 },
    { side: 'below', traded: false, price: 1.058, dist: -0.0032, labels: ['yesterday\'s close'], p: null }], events: { today: [{ ms: Date.parse('2026-12-30T19:00:00Z'), ccy: 'USD', name: 'FOMC Meeting Minutes', impact: 'high', past: false }] } };
  const s = sheetOf(sheet); assert.equal(s.above.price, 1.064); assert.equal(s.above.label, 'forecast high p50'); assert.equal(s.above.more, 1); assert.equal(Math.round(s.above.pips), 28); assert.equal(s.below.price, 1.058); assert.equal(s.unit, 'pips');
  const v = build({ strength: strength({ USD: 1.5, EUR: -1 }), used: { markets: { EURUSD: { used: 0.9, usedPct: 90, medianPct: 0.5, basis: 'qlike' } } }, sheets: { EURUSD: sheet }, cot: { reportDate: '2026-12-21', instruments: { EURUSD: { sym: 'EUR', crowd: -1, pct: 4 } } } });
  const p = v.pairs[0]; assert.equal(Math.round(p.leftPips), 5); assert.deepEqual(p.crowd, { side: 'short', sym: 'EUR', pct: 4 });
  assert.equal(p.so, 'Lower today; most of its median day used (90%); speculators are crowded short EUR; USD FOMC Meeting Minutes at 19:00.');
  const h = html(v); assert.match(h, /1\.0640/); assert.match(h, /41%/); assert.match(h, /crowded short EUR/); assert.match(h, /<b>19:00<\/b> USD FOMC Meeting Minutes/);
  assert.equal(soToday({ other: true, usedPct: 30 }), 'Most of its median day still ahead (30% used).');
});
// 2026-12-30, site map 2.1 hand-off: Today's currency chip keeps its press (list the pairs) and gains a "why" that opens Currencies on that currency
test('each currency chip lists its pairs when pressed and carries a separate "why" button for the Currencies tab', () => {
  const v = build({ strength: strength({ USD: 1.5, EUR: -1 }) }), h = html(v);
  for (const c of v.ccys) { assert.ok(h.includes(`data-fxm-ccy="${c.ccy}"`), c.ccy); assert.ok(h.includes(`data-fxm-why="${c.ccy}"`), c.ccy); }
  assert.equal((h.match(/data-fxm-why=/g) ?? []).length, v.ccys.length);
  // sibling buttons, never one inside the other (a button inside a button is not valid and a press would do both)
  assert.doesNotMatch(h, /<button[^>]*data-fxm-ccy[^>]*>(?:(?!<\/button>)[\s\S])*<button/);
  assert.match(h, /aria-label="Why USD is (strong|firm): open Currencies on USD"/);
  assert.match(html(v, 'EUR'), /data-fxm-ccy="EUR" aria-pressed="true"/);
});

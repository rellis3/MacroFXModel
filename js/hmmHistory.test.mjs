import test from 'node:test';
import assert from 'node:assert/strict';
import { compactHmm, hmmHistory } from './hmmHistory.js';
const NOW = Date.parse('2026-12-29T20:00:00Z'), K = { GOLD: 'XAU/USD', EURUSD: 'EUR/USD', NQ: 'NAS100_USD' };
test('the server records the state itself, under the names the history already used', () => {
  assert.deepEqual(compactHmm({ 'XAU/USD': { regime: 'TREND', computedAt: '2026-12-29T19:00:00Z' }, 'EUR/USD': { regime: 'RANGE' } }, K, NOW), { GOLD: 'a', EURUSD: 'q' });
});
test('nothing is recorded at the weekend, from a stale fit, or before the fits have run', () => {
  assert.equal(compactHmm({ 'XAU/USD': { regime: 'TREND' } }, K, Date.parse('2026-12-27T12:00:00Z')), null);
  assert.equal(compactHmm({ 'XAU/USD': { regime: 'TREND', computedAt: '2026-12-26T12:00:00Z' } }, K, NOW), null);
  assert.equal(compactHmm({}, K, NOW), null);
});
test('the history reads the recorder first, then the page plan, and leaves missed days as not recorded', () => {
  const h = hmmHistory([{ day: '2026-12-17', plan: { pairs: { EURUSD: { regime: 'TREND' }, BTCUSD: { regime: 'RANGE' } } } }, { day: '2026-12-18' }, { day: '2026-12-29', hmm: { EURUSD: 'q' }, plan: { pairs: { EURUSD: { regime: 'TREND' } } } }]);
  assert.deepEqual(h.pairs, { EURUSD: 'a.q', BTCUSD: 'q..' }); assert.equal(h.recordedSince, '2026-12-29'); assert.equal(h.days.length, 3);
});

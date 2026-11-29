import test from 'node:test';
import assert from 'node:assert/strict';
import { compareBooks, consistencyText } from './deskConsistency.js';
test('consistency: side agreement on currencies and cards between two books', () => {
  const a = { currencies: { USD: { bias: 2 }, JPY: { bias: 1 }, CAD: { bias: 0 } }, instruments: { EURUSD: { rating: 'SHORT' }, USDJPY: { rating: 'LONG' }, GOLD: { rating: 'FLAT' } } };
  const b = { currencies: { USD: { bias: 1 }, JPY: { bias: -1 }, CAD: { bias: 0 } }, instruments: { EURUSD: { rating: 'STRONG_SHORT' }, USDJPY: { rating: 'FLAT' }, GOLD: { rating: 'FLAT' } } };
  const r = compareBooks(a, b);
  assert.deepEqual([r.currencies.n, r.currencies.sameSide, r.currencies.same, r.currencies.opposite], [3, 2, 1, 1]);
  assert.deepEqual([r.cards.n, r.cards.sameSide, r.cards.opposite], [3, 2, 0]);
  assert.deepEqual(r.cards.rows.map(x => x.name), ['USDJPY']);
  assert.match(consistencyText(r), /same side 2 of 3.*opposite 1.*same direction 2 of 3/);
});

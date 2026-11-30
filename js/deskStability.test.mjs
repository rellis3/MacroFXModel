import test from 'node:test';
import assert from 'node:assert/strict';
import { holdUnexplained, yesterdaySection } from './deskStability.js';

const prev = { date: '2026-11-26', book: {
  currencies: { JPY: { bias: 1 }, USD: { bias: 2 }, CAD: { bias: 0 } },
  instruments: { SILVER: { rating: 'SHORT', size: 0.2 }, USDJPY: { rating: 'LONG', size: 0.47 }, EURUSD: { rating: 'SHORT', size: 0.47 }, GOLD: { rating: 'SHORT', size: 0.33 } } } };

test('stability: an unexplained change of side is held; a named one stands; strength and size are free', () => {
  const book = {
    currencies: { JPY: { bias: -1 }, USD: { bias: 1 }, CAD: { bias: -1, changedBecause: 'CA GDP printed -0.4% q/q against +0.1% expected' } },
    instruments: {
      SILVER: { rating: 'FLAT', size: 0, why: 'Session 2.96x normal range with no options anchor.' },   // 27 Nov: a day reason, not a view
      USDJPY: { rating: 'STRONG_LONG', size: 0.3 },                                                     // strength change: free
      EURUSD: { rating: 'LONG', size: 0.5, changedBecause: 'EZ flash CPI 2.6% vs 2.3% expected; ECB pricing +12bp' },
      GOLD: { rating: 'SHORT', size: 0 },                                                               // size only: free
    } };
  const r = holdUnexplained(prev, book);
  assert.equal(book.currencies.JPY.bias, 1); assert.equal(book.currencies.JPY.held.wanted, -1);
  assert.equal(book.currencies.USD.bias, 1, '+2 -> +1 keeps the side: free');
  assert.equal(book.currencies.CAD.bias, -1, 'a named input lets the side change');
  assert.equal(book.instruments.SILVER.rating, 'SHORT'); assert.equal(book.instruments.SILVER.size, 0, "size stays the day's decision");
  assert.match(book.instruments.SILVER.why, /stays SHORT from yesterday.*no new position today/);
  assert.equal(book.instruments.USDJPY.rating, 'STRONG_LONG');
  assert.equal(book.instruments.EURUSD.rating, 'LONG');
  assert.equal(book.instruments.GOLD.size, 0);
  assert.deepEqual(r.held.map(h => h.name).sort(), ['JPY', 'SILVER']);
  assert.deepEqual(r.changed.map(h => h.name).sort(), ['CAD', 'EURUSD']);
});

test('stability: no yesterday, nothing held; a vacuous reason does not count', () => {
  const b = { currencies: { JPY: { bias: -1 } }, instruments: { SILVER: { rating: 'FLAT', changedBecause: 'n/a' } } };
  assert.deepEqual(holdUnexplained(null, b), { held: [], changed: [] });
  holdUnexplained(prev, b);
  assert.equal(b.instruments.SILVER.rating, 'SHORT'); assert.equal(b.instruments.SILVER.size, 0);
});

test('yesterday section: compact biases and cards', () => {
  const s = yesterdaySection(prev);
  assert.deepEqual(s.currencies, { JPY: '+1', USD: '+2', CAD: '0' });
  assert.equal(s.cards.SILVER, 'SHORT 0.2');
  assert.equal(yesterdaySection(null), null);
});

test('stability: a card held at FLAT carries no size and no plan (30 Nov: FLAT 0.3 cards)', () => {
  const prev = { book: { instruments: { SILVER: { rating: 'FLAT', size: 0 } } } };
  const book = { instruments: { SILVER: { rating: 'SHORT', size: 0.4, plan: { zone: '', invalidation: '45.327', timing: 'London' } } } };
  holdUnexplained(prev, book);
  const c = book.instruments.SILVER;
  assert.equal(c.rating, 'FLAT'); assert.equal(c.size, 0); assert.equal(c.plan, null);
  assert.equal(c.held.wanted, 'SHORT'); assert.equal(c.held.size, 0.4);
});

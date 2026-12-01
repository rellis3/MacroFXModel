import test from 'node:test';
import assert from 'node:assert/strict';
import { holdUnexplained, yesterdaySection, changedFeedIds, citesChanged, feedHashes, changedSection } from './deskStability.js';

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

// ── prereg A24: a change of side must cite a feed that changed since yesterday's pack ────────────────────────────────
const mkPack = feeds => ({ skills: Object.fromEntries(Object.entries(feeds).map(([sid, fs]) => [sid, { feeds: Object.fromEntries(Object.entries(fs).map(([fid, data]) => [fid, { id: fid, skill: sid, status: data == null ? 'error' : 'ok', data }])) }])) });

test('A24: changed feeds are those whose numbers moved; clock fields and key order do not count', () => {
  const y = mkPack({ rates_cb: { 'cb-expectations': { asOf: '2026-11-30T06:00Z', boe: { bp: -12 } }, 'boe/latest': { generatedAt: 1, vote: '8-1' }, rates: { a: 1, b: 2 } },
    options_oi: { 'swing-map:EURUSD': { walls: [1.09] } }, macro_economy: { cpi: null } });
  const t = mkPack({ rates_cb: { 'cb-expectations': { asOf: '2026-12-01T06:00Z', boe: { bp: -20 } }, 'boe/latest': { generatedAt: 2, vote: '8-1' }, rates: { b: 2, a: 1 } },
    options_oi: { 'swing-map:EURUSD': { walls: [1.1] } }, macro_economy: { cpi: { yoy: 2.6 } }, events_news: { events: null } });
  assert.equal(Object.keys(feedHashes(t)).length, 5, 'a feed with no data has no hash');
  assert.deepEqual(changedFeedIds(y, t), ['cb-expectations', 'swing-map:EURUSD', 'cpi', 'swing-map', 'rates_cb', 'options_oi', 'macro_economy']);
  assert.equal(changedFeedIds(null, t), null);
  assert.deepEqual(changedSection(changedFeedIds(y, t), t), { rates_cb: ['cb-expectations'], options_oi: ['swing-map:EURUSD'], macro_economy: ['cpi'] });
  assert.match(changedSection([], t), /^none/);
  assert.equal(changedSection(null, t), null);
});

test('A24: citesChanged is a case-insensitive whole-word match on the ids', () => {
  const ids = ['cb-expectations', 'boe/latest', 'cpi', 'rates_cb'];
  assert.deepEqual(citesChanged('CB-Expectations: BoE pricing -20bp vs -12bp', ids), ['cb-expectations']);
  assert.deepEqual(citesChanged('boe/latest shows a 7-2 vote; UK CPI 3.1%', ids), ['boe/latest', 'cpi']);
  assert.deepEqual(citesChanged('cpix and rates_cbx are not ids; BoE hiked on 8-1', ids), []);
  assert.deepEqual(citesChanged(undefined, ids), []);
});

test('A24: a reason that cites a changed feed passes; one that cites none is held; null changedFeeds keeps the A20 check', () => {
  const prev = { book: { currencies: { GBP: { bias: -1 }, CHF: { bias: 1 } }, instruments: { SILVER: { rating: 'SHORT', size: 0.3 }, EURUSD: { rating: 'SHORT' } } } };
  const mk = () => ({
    currencies: { GBP: { bias: 1, why: 'w', changedBecause: 'BoE hiked rates on an 8-1 vote' },           // 1 Dec: names no new input
      CHF: { bias: -1, why: 'w', changedBecause: 'cb-expectations: SNB cut pricing +15bp since Friday' } },
    instruments: { SILVER: { rating: 'LONG', size: 0.4, changedBecause: 'the ruling now states the metals case is stronger' },
      EURUSD: { rating: 'LONG', size: 0.4 } } });
  const b = mk();
  const r = holdUnexplained(prev, b, { changedFeeds: ['cb-expectations', 'rates_cb'], skipCard: n => n === 'EURUSD' });
  assert.equal(b.currencies.GBP.bias, -1); assert.equal(b.currencies.GBP.held.wanted, 1);
  assert.match(b.currencies.GBP.why, /Held at -1 from yesterday: cites no feed that changed since yesterday/);
  assert.equal(b.currencies.CHF.bias, -1);
  assert.equal(b.instruments.SILVER.rating, 'SHORT'); assert.match(b.instruments.SILVER.why, /cites no feed that changed since yesterday/);
  assert.equal(b.instruments.EURUSD.rating, 'LONG', 'a skipped card (a G10 pair) is not held here');
  assert.deepEqual(r.held.map(h => h.name), ['GBP', 'SILVER']); assert.equal(r.held[0].because, 'BoE hiked rates on an 8-1 vote');
  assert.deepEqual(r.changed, [{ kind: 'currency', name: 'CHF', from: 1, to: -1, because: 'cb-expectations: SNB cut pricing +15bp since Friday', cites: ['cb-expectations'] }]);
  const a20 = mk(); holdUnexplained(prev, a20, { changedFeeds: null });
  assert.equal(a20.currencies.GBP.bias, 1, 'no yesterday pack: the A20 text check accepts the reason');
  assert.equal(a20.instruments.EURUSD.rating, 'SHORT', 'no skipCard: held as before');
});

test('A24: a bias the factor anchor set to 0 is judged on the side the Head wanted', () => {
  const prev = { book: { currencies: { USD: { bias: -1 }, AUD: { bias: 1 } } } };
  const b = { currencies: { USD: { bias: 0, anchored: { wanted: -1 } }, AUD: { bias: 0, anchored: { wanted: -1 } } } };
  const r = holdUnexplained(prev, b, { changedFeeds: [] });
  assert.equal(b.currencies.USD.bias, 0, 'the Head kept its side: the anchor stands');
  assert.equal(b.currencies.AUD.bias, 1, 'the Head changed side unexplained: yesterday stands'); assert.equal(b.currencies.AUD.held.wanted, -1);
  assert.deepEqual(r.held.map(h => h.name), ['AUD']);
});

test('only event feeds can justify a change of side (1 Dec: cb-expectations and global-read change every session)', async () => {
  const { eventFeedsOnly, citesChanged } = await import('./deskStability.js');
  const ev = eventFeedsOnly(['cb-expectations', 'global-read', 'macro_economy', 'boe/latest', 'cpi']);
  assert.deepEqual(ev, ['boe/latest', 'cpi']);
  assert.deepEqual(citesChanged('BoE hiked ... SONIA pricing more (cb-expectations)', ev), []);
  assert.deepEqual(citesChanged('BoE statement turned hawkish (boe/latest)', ev), ['boe/latest']);
  assert.equal(eventFeedsOnly(null), null);
});

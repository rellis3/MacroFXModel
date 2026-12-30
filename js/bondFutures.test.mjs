// Bond futures in the place of OANDA's dead bond CFDs (owner yes 2026-12-28). node --test js/bondFutures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { barsFor, status, serves, storeKeyFor, newest, ROOT_OF, KV_KEY, KV_KEY_M5 } from './bondFutures.js';

const T0 = Date.UTC(2026, 11, 23, 22, 0) / 1000;   // 17:00 New York on 23 Dec: the first bar of the 24 Dec daily candle
const bars = Array.from({ length: 200 }, (_, i) => [T0 + i * 900, 100 + i * 0.01, 100.02 + i * 0.01, 99.98 + i * 0.01, 100.005 + i * 0.01, 10]);
const store = { at: 'x', granularity: 'M15', roots: { ZT: { contract: 'ZTH7', bars }, R: { contract: 'RH7', bars: bars.slice(0, 5), carried: true } }, errors: { R: 'no data' } };
const now = (T0 + 200 * 900) * 1000;

test('a bond CFD is answered with its future, in the OANDA candle shape; anything else is not', () => {
  const m15 = barsFor(store, 'USB02Y_USD', 'M15', { now });
  assert.equal(m15.length, 200); assert.deepEqual(m15[0], { time: T0, open: 100, high: 100.02, low: 99.98, close: 100.005, volume: 10 });
  assert.equal(barsFor(store, 'EUR_USD', 'M15', { now }), null); assert.equal(barsFor(store, 'USB10Y_USD', 'M15', { now }), null, 'a root not held');
  assert.equal(barsFor(store, 'USB02Y_USD', 'M1', { now }), null); assert.equal(serves('DE10YB_EUR', 'D'), true); assert.equal(serves('XAU_USD', 'M15'), false);
  assert.deepEqual(Object.keys(ROOT_OF), ['USB02Y_USD', 'USB05Y_USD', 'USB10Y_USD', 'USB30Y_USD', 'DE10YB_EUR', 'UK10YB_GBP']);
});

test('coarser bars are built on the UTC grid; daily bars run 17:00 to 17:00 New York', () => {
  const h1 = barsFor(store, 'USB02Y_USD', 'H1', { now });
  assert.equal(h1.length, 50); assert.deepEqual([h1[0].time, h1[0].open, h1[0].close, h1[0].volume], [T0, 100, 100.035, 40]);
  assert.ok(Math.abs(h1[0].high - 100.05) < 1e-9 && Math.abs(h1[0].low - 99.98) < 1e-9);
  const d = barsFor(store, 'USB02Y_USD', 'D', { now });
  assert.equal(d.length, 3); assert.equal(new Date(d[1].time * 1000).toISOString(), '2026-12-24T22:00:00.000Z');
  assert.equal(barsFor(store, 'USB02Y_USD', 'M15', { now, count: 3 }).length, 3);
  assert.equal(barsFor(store, 'USB02Y_USD', 'M15', { now, fromMs: (T0 + 100 * 900) * 1000 }).length, 100);
});

test('five-minute bars come only from the five-minute store; a store whose newest bar is days old is not handed over', () => {
  assert.equal(barsFor(store, 'USB02Y_USD', 'M5', { now }), null);
  assert.equal(barsFor({ ...store, granularity: 'M5' }, 'USB02Y_USD', 'M5', { now }).length, 200);
  assert.deepEqual([storeKeyFor('M5'), storeKeyFor('H1')], [KV_KEY_M5, KV_KEY]);
  assert.equal(barsFor(store, 'USB02Y_USD', 'M15', { now: now + 97 * 3600e3 }), null);
  assert.equal(barsFor(null, 'USB02Y_USD', 'M15', { now }), null);
});

test('the status says what is held, what each future stands in for, and what failed', () => {
  const s = Object.fromEntries(status(store, now).map(r => [r.root, r]));
  assert.deepEqual([s.ZT.contract, s.ZT.bars, s.ZT.stands_in_for, s.ZT.ageH, s.ZT.carried], ['ZTH7', 200, 'USB02Y_USD', 0.3, false]);
  assert.deepEqual([s.R.carried, s.R.error, s.ZN.bars, s.FGBS.stands_in_for], [true, 'no data', 0, null]);
  assert.deepEqual(newest(store, 'ZT'), { time: bars.at(-1)[0], contract: 'ZTH7' }); assert.equal(newest(store, 'ZB'), null);
});
import * as BF from './bondFutures.js';
{ // today's move in yields: a price fall is a yield rise, measured from the last bar before London midnight; an old store or a day with no bar gives nothing
  const t = s => Date.parse(s) / 1000, B = (s, c) => [t(s), c, c, c, c, 1], store = { roots: { ZT: { bars: [B('2026-12-29T21:45:00Z', 104), B('2026-12-30T09:00:00Z', 103.9)] }, FGBS: { bars: [B('2026-12-29T20:45:00Z', 107)] } } };
  const m = BF.movesToday(store, Date.parse('2026-12-30T09:20:00Z')); assert.equal(m.ZT.bp, 4.6); assert.equal(m.FGBS, undefined); assert.deepEqual(BF.movesToday(store, Date.parse('2026-12-30T15:00:00Z')), {});
}

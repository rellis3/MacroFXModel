// js/core/oanda.test.mjs: the one OANDA read door returns fetch's own answer untouched, logs each pull, and can never send an order.
import assert from 'node:assert/strict';
import { oandaRead, readOf, transportStats, _resetStats } from './oanda.js';

let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('  ok ', name); });
const fake = status => async (url, init) => ({ status, ok: status >= 200 && status < 300, url, init, json: async () => ({ candles: [] }) });
const C = 'https://api-fxtrade.oanda.com/v3/instruments/EUR_USD/candles?granularity=M1&price=M&count=3';
const P = 'https://api-fxtrade.oanda.com/v3/accounts/001-SECRET-1/pricing?instruments=EUR_USD%2CXAU_USD';

await ok('readOf: candles with granularity, pricing with its instruments, nothing else', () => {
  assert.deepEqual(readOf(C), { kind: 'candles', instrument: 'EUR_USD', gran: 'M1' });
  assert.deepEqual(readOf(P), { kind: 'pricing', instrument: 'EUR_USD,XAU_USD', gran: null });
  assert.equal(readOf('https://api-fxtrade.oanda.com/v3/accounts/001-1/orders'), null);
  assert.equal(readOf('https://api-fxtrade.oanda.com/v3/accounts/001-1/trades/5/close'), null);
  assert.equal(readOf('https://example.com/v3/instruments/EUR_USD/candles'), null);
});
await ok('returns the very Response fetch returned, with the same url and init', async () => {
  _resetStats();
  const init = { headers: { Authorization: 'Bearer K' } };
  const r = await oandaRead(C, init, { fetchImpl: fake(200) });
  assert.equal(r.url, C); assert.equal(r.init, init);
  assert.equal((await oandaRead(P, undefined, { fetchImpl: fake(200) })).status, 200);
});
await ok('a failed status is returned, not thrown; a thrown error is rethrown unchanged', async () => {
  assert.equal((await oandaRead(C, {}, { fetchImpl: fake(503) })).status, 503);
  const boom = new Error('timeout');
  await assert.rejects(oandaRead(C, {}, { fetchImpl: async () => { throw boom; } }), e => e === boom);
});
await ok('can never trade: orders, trades, positions, POST, PUT or a body all throw before any request', async () => {
  let called = 0; const spy = async () => { called++; return { status: 200, ok: true }; };
  for (const u of ['https://api-fxtrade.oanda.com/v3/accounts/001-1/orders', 'https://api-fxtrade.oanda.com/v3/accounts/001-1/positions/EUR_USD/close',
    'https://api-fxtrade.oanda.com/v3/accounts/001-1/trades/7/close', 'https://api-fxtrade.oanda.com/v3/accounts/001-1/summary'])
    await assert.rejects(oandaRead(u, { method: 'PUT' }, { fetchImpl: spy }), /not a candles or pricing read/);
  await assert.rejects(oandaRead(C, { method: 'POST' }, { fetchImpl: spy }), /read only/);
  await assert.rejects(oandaRead(P, { body: '{}' }, { fetchImpl: spy }), /read only/);
  assert.equal(called, 0);
});
await ok('the log counts by status, kind and instrument; never the key or the account', async () => {
  const s = transportStats();
  assert.equal(s.pulls, 4); assert.equal(s.succeeded, 2); assert.equal(s.failed, 1); assert.equal(s.thrown, 1);
  assert.deepEqual(s.byKind, { 'candles M1': 3, pricing: 1 });
  assert.equal(s.byInstrument.EUR_USD.pulls, 4); assert.equal(s.byInstrument.XAU_USD.pulls, 1);
  assert.ok(!JSON.stringify(s).includes('SECRET') && !JSON.stringify(s).includes('Bearer'));
});
console.log(`${n} passed`);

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
  assert.equal(readOf('https://api-fxtrade.oanda.com/v3/instruments/EUR_USD/positionBook').kind, 'positionBook');
  assert.equal(readOf('https://api-fxtrade.oanda.com/v3/accounts/001-1/instruments').kind, 'instruments');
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
// ── the price service ──
import { candles, pricing, oandaBase, queryOf } from './oanda.js';
const CS = [{ time: '2026-12-05T10:00:00Z', complete: true, mid: { o: '1', h: '2', l: '0.5', c: '1.5' } }];
const counting = () => { const f = async (url, init) => { f.calls.push({ url, init }); await new Promise(r => setTimeout(r, 5)); return { status: 200, ok: true, json: async () => ({ candles: CS, prices: [{ instrument: 'EUR_USD' }] }) }; }; f.calls = []; return f; };
process.env.OANDA_KEY = 'K'; process.env.OANDA_ACCOUNT_ID = 'ACC'; delete process.env.OANDA_ENV;
await ok('the host follows OANDA_ENV; the query keeps the caller order and encodes values', () => {
  assert.equal(oandaBase(), 'https://api-fxtrade.oanda.com');
  process.env.OANDA_ENV = 'practice'; assert.equal(oandaBase(), 'https://api-fxpractice.oanda.com'); delete process.env.OANDA_ENV;
  assert.equal(queryOf({ granularity: 'M1', price: 'M', from: '2026-12-05T10:00:00.000Z', count: 3, to: null }), 'granularity=M1&price=M&from=2026-12-05T10%3A00%3A00.000Z&count=3');
});
await ok('candles: the same URL and key the hand-built sites sent; OANDA\'s array back', async () => {
  _resetStats(); const f = counting();
  const c = await candles('EUR_USD', { granularity: 'M5', count: 2000, price: 'M' }, { timeoutMs: 12_000, fetchImpl: f });
  assert.equal(f.calls[0].url, 'https://api-fxtrade.oanda.com/v3/instruments/EUR_USD/candles?granularity=M5&count=2000&price=M');
  assert.equal(f.calls[0].init.headers.Authorization, 'Bearer K'); assert.ok(f.calls[0].init.signal);
  assert.deepEqual(c, CS);
});
await ok('identical requests at the same moment share one pull; maxAgeMs reads the shared cache; 0 always pulls', async () => {
  _resetStats(); const f = counting(), q = { granularity: 'M5', count: 2000, price: 'M' };
  await Promise.all([candles('XAU_USD', q, { fetchImpl: f }), candles('XAU_USD', q, { fetchImpl: f }), candles('XAU_USD', q, { fetchImpl: f })]);
  assert.equal(f.calls.length, 1);
  await candles('XAU_USD', q, { fetchImpl: f, maxAgeMs: 60_000 }); assert.equal(f.calls.length, 1);
  await candles('XAU_USD', q, { fetchImpl: f }); assert.equal(f.calls.length, 2);
});
await ok('a non-2xx throws with its status; a missing key throws before any request', async () => {
  _resetStats();
  await assert.rejects(candles('EUR_USD', { granularity: 'D' }, { fetchImpl: fake(404) }), e => e.status === 404);
  const said = async () => ({ status: 403, ok: false, text: async () => 'not allowed' });
  await assert.rejects(candles('EUR_USD', { granularity: 'D' }, { fetchImpl: said, label: (st, b) => `OANDA ${st}: ${b}` }), e => e.message === 'OANDA 403: not allowed' && e.body === 'not allowed');
  const f = counting(); delete process.env.OANDA_KEY;
  await assert.rejects(candles('EUR_USD', { granularity: 'D' }, { fetchImpl: f }), /OANDA_KEY/); assert.equal(f.calls.length, 0);
  process.env.OANDA_KEY = 'K';
});
await ok('pricing: one call for the list, the account in the path, OANDA\'s prices back', async () => {
  _resetStats(); const f = counting();
  const p = await pricing(['EUR_USD', 'XAU_USD'], { fetchImpl: f });
  assert.equal(f.calls[0].url, 'https://api-fxtrade.oanda.com/v3/accounts/ACC/pricing?instruments=EUR_USD%2CXAU_USD');
  assert.equal(p[0].instrument, 'EUR_USD');
});
console.log(`${n} passed`);

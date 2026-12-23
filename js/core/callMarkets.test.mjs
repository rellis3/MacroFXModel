// node js/core/callMarkets.test.mjs
import assert from 'node:assert/strict';
import { marketsIn, openByMarket } from './callMarkets.js';
const M = t => marketsIn(t).sort();
assert.deepEqual(M('In the bad scenario S&P and USD/CHF fall together'), ['SPX500', 'USDCHF']); assert.deepEqual(M('Gold, silver and BTC trade with stocks in the short run'), ['BTCUSD', 'GOLD', 'SILVER']); assert.deepEqual(M('USD consolidates, then strengthens; EURUSD to 1.08-1.09'), ['EURUSD']); assert.deepEqual(M('long one-day yen upside'), ['USDJPY']); assert.deepEqual(M('Receive NZ rates / short NZD / long AUDNZD'), ['AUDNZD']);
for (const t of ['Fed likely skips October', 'Dollar two-step: rallies first', '10y fair is 5.5%', 'Stocks lower', 'a golden opportunity', 'BRL then flatlines', 'Long CZK: EURCZK lower', 'turmoil', null]) assert.deepEqual(M(t), [], String(t));
const c = (o = {}) => ({ id: 'a', status: 'open', date: '2026-11-07', speakerName: 'A B', call: 'Gold **higher**', checkByDate: '2027-12-31', ...o }), T = '2026-12-23';
const r = openByMarket([c(), c({ id: 'b', date: '2026-09-05', checkByDate: '2026-09-24' }), c({ id: 'd', status: 'right' }), c({ id: 'e', date: '2026-03-01', checkByDate: null }), c({ id: 'f', date: '2026-12-01', checkByDate: null }), c({ id: 'g', call: 'The Fed hikes' }), null], T);
assert.deepEqual(Object.keys(r), ['GOLD']); assert.deepEqual(r.GOLD.map(q => q.id), ['a', 'f', 'b']); assert.equal(r.GOLD[2].late, true); assert.equal(r.GOLD[0].call, 'Gold higher'); assert.deepEqual(openByMarket(null, T), {});
console.log('call markets: ok');

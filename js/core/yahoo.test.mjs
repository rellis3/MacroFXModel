// js/core/yahoo.js: the one Yahoo chart client.
import assert from 'node:assert/strict';
import { chart, chartUrl } from './yahoo.js';

assert.equal(chartUrl('^VIX', 'interval=1d&range=6mo'), 'https://query1.finance.yahoo.com/v8/finance/chart/%5EVIX?interval=1d&range=6mo');
assert.equal(chartUrl('BRK-B', { interval: '1d', range: undefined, period1: 0, period2: 10 }), 'https://query1.finance.yahoo.com/v8/finance/chart/BRK-B?interval=1d&period1=0&period2=10');
let seen;
const j = await chart('^TNX', 'interval=15m&range=5d', { fetchImpl: async (u, init) => { seen = { u, ua: init.headers['User-Agent'] }; return { ok: true, status: 200, json: async () => ({ chart: { result: [] } }) }; } });
assert.deepEqual(j, { chart: { result: [] } });
assert.deepEqual(seen, { u: 'https://query1.finance.yahoo.com/v8/finance/chart/%5ETNX?interval=15m&range=5d', ua: 'Mozilla/5.0' });
await assert.rejects(chart('X', '', { label: 'Yahoo X HTTP', fetchImpl: async () => ({ ok: false, status: 429 }) }), e => e.message === 'Yahoo X HTTP 429' && e.status === 429);
console.log('yahoo: all passed');

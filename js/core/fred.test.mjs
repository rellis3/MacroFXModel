// js/core/fred.test.mjs: the one FRED door returns fetch's own answer untouched and logs each pull (no key in the log).
import assert from 'node:assert/strict';
import { fredFetch, transportStats, seriesOf, _resetStats, fetchFredObservations, _fredGovernorState } from './fred.js';
import * as Z from '../zscoreSpreadEngine.js';
import * as FF from '../fredFetch.js';

let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('  ok ', name); });

const body = { observations: [{ date: '2026-12-01', value: '4.1' }, { date: '2026-12-02', value: '.' }] };
const fake = (status, payload) => async (url, init) => ({ status, ok: status >= 200 && status < 300, url, init, json: async () => payload, text: async () => 'DATE,X\n2026-12-01,1.5\n' });

await ok('seriesOf reads series_id (API) and id (CSV)', () => {
  assert.equal(seriesOf('https://api.stlouisfed.org/fred/series/observations?series_id=DGS10&api_key=K&file_type=json'), 'DGS10');
  assert.equal(seriesOf('https://fred.stlouisfed.org/graph/fredgraph.csv?id=GDPNOW'), 'GDPNOW');
});
await ok('returns the very Response fetch returned, with the same url and init', async () => {
  _resetStats();
  const init = { signal: 'S' }, url = 'https://api.stlouisfed.org/fred/series/observations?series_id=DGS2&api_key=SECRET&file_type=json';
  const r = await fredFetch(url, init, { fetchImpl: fake(200, body) });
  assert.equal(r.url, url); assert.equal(r.init, init);
  assert.deepEqual(await r.json(), body);
});
await ok('a failed status is returned, not thrown (each reader keeps its own message)', async () => {
  const r = await fredFetch('https://api.stlouisfed.org/fred/series/observations?series_id=BAD', undefined, { fetchImpl: fake(400, {}) });
  assert.equal(r.status, 400); assert.equal(r.ok, false);
});
await ok('a thrown fetch error is rethrown unchanged', async () => {
  const boom = new Error('timeout');
  await assert.rejects(fredFetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS', {}, { fetchImpl: async () => { throw boom; } }), e => e === boom);
});
await ok('the log counts pulls by status and series, never the key', async () => {
  const s = transportStats();
  assert.equal(s.pulls, 3); assert.equal(s.succeeded, 1); assert.equal(s.failed, 1); assert.equal(s.thrown, 1);
  assert.deepEqual(s.byStatus, { 200: 1, 400: 1, error: 1 });
  assert.equal(s.bySeries.DGS2.pulls, 1); assert.equal(s.bySeries.BAD.failed, 1); assert.equal(s.bySeries.VIXCLS.lastStatus, 'error');
  assert.ok(!JSON.stringify(s).includes('SECRET'));
});
await ok('refuses a host that is not FRED', async () => {
  await assert.rejects(fredFetch('https://api-fxtrade.oanda.com/v3/x', {}, { fetchImpl: fake(200, {}) }), /not FRED/);
});
await ok('one FRED series fetch: the z-score engine re-exports the core one; fredFetch.js keeps its key check', async () => {
  assert.equal(Z.fetchFredObservations, fetchFredObservations); assert.equal(Z._fredGovernorState, _fredGovernorState);
  assert.deepEqual(_fredGovernorState(), { inflight: 0, queued: 0, max: 4 });
  await assert.rejects(FF.fetchFredSeries('DGS10', '2026-01-01', ''), /FRED key not set/);
});
console.log(`${n} passed`);

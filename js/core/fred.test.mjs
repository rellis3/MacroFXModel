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
await ok('shared history: one pull per series serves every window, sliced identically; errors are not kept', async () => {
  const { _resetHistory, historyStats } = await import('./fred.js');
  _resetHistory();
  const real = globalThis.fetch; const urls = [];
  const obs = [['2020-01-01', '1.0'], ['2024-06-03', '.'], ['2025-01-02', '2.5'], ['2026-12-01', '3.25']];
  globalThis.fetch = async url => { urls.push(url); const from = new URL(url).searchParams.get('observation_start');
    return { ok: true, status: 200, json: async () => ({ observations: obs.filter(([d]) => d >= from).map(([date, value]) => ({ date, value })) }) }; };
  try {
    const wide = await fetchFredObservations('DGSX', '2019-01-01', 'K');
    const narrow = await fetchFredObservations('DGSX', '2025-01-01', 'K');
    assert.equal(urls.length, 1);
    assert.deepEqual([...wide], [['2020-01-01', 1], ['2025-01-02', 2.5], ['2026-12-01', 3.25]]);
    assert.deepEqual([...narrow], [['2025-01-02', 2.5], ['2026-12-01', 3.25]]);
    narrow.set('x', 9); assert.equal((await fetchFredObservations('DGSX', '2025-01-01', 'K')).has('x'), false);   // each caller gets its own Map
    const [a, b] = await Promise.all([fetchFredObservations('DGSY', '2025-01-01', 'K'), fetchFredObservations('DGSY', '2026-01-01', 'K')]);
    assert.equal(urls.length, 2); assert.equal(a.size, 2); assert.equal(b.size, 1);
    // a wider ask than the held copy pulls again, from the widest start seen
    await fetchFredObservations('DGSY', '2018-01-01', 'K'); assert.equal(urls.length, 3); assert.match(urls[2], /observation_start=2018-01-01/);
    // a failed pull is not kept
    globalThis.fetch = async url => { urls.push(url); return { ok: false, status: 400, json: async () => ({}) }; };
    await assert.rejects(fetchFredObservations('BADX', '2025-01-01', 'K'), /FRED BADX HTTP 400/);
    await assert.rejects(fetchFredObservations('BADX', '2025-01-01', 'K'), /FRED BADX HTTP 400/);
    assert.equal(urls.filter(u => /BADX/.test(u)).length, 2);
    const h = historyStats(); assert.ok(h.shared >= 3);
  } finally { globalThis.fetch = real; _resetHistory(); }
});
console.log(`${n} passed`);
{
  const { sharedWhole, _resetHistory } = await import('./fred.js');
  const assert2 = (await import('node:assert/strict')).default;
  _resetHistory(); let pulls = 0;
  const pull = async () => { pulls++; return [{ date: '2026-01-01', value: 1 }]; };
  const [a, b] = await Promise.all([sharedWhole('csv|X', pull), sharedWhole('csv|X', pull)]);
  assert2.equal(pulls, 1); assert2.deepEqual(a, b); a[0].value = 9; assert2.equal((await sharedWhole('csv|X', pull))[0].value, 1);
  await assert2.rejects(sharedWhole('csv|E', async () => { throw new Error('x'); })); await assert2.rejects(sharedWhole('csv|E', async () => { throw new Error('y'); }), /y/);
  _resetHistory(); console.log('sharedWhole: ok');
}

{ // API vs CSV shadow compare (2026-12-09): compares the two held copies on the API copy's dates; makes no pull of its own; never changes a reader's points
  const { sharedWhole, fetchFredObservations: fo, pathCompare, _resetHistory } = await import('./fred.js');
  const assert3 = (await import('node:assert/strict')).default;
  _resetHistory(); const real = globalThis.fetch; let pulls = 0;
  globalThis.fetch = async () => { pulls++; return { ok: true, status: 200, json: async () => ({ observations: [{ date: '2026-12-01', value: '4.1' }, { date: '2026-12-02', value: '4.2' }, { date: '2026-12-03', value: '.' }] }) }; };
  try {
    const m = await fo('DGSX', '2026-12-01', 'K');
    const csv = await sharedWhole('csv|DGSX', async () => [{ date: '2026-11-30', value: 4 }, { date: '2026-12-01', value: 4.1 }, { date: '2026-12-02', value: 4.25 }]);
    await new Promise(r => setTimeout(r, 0));
    const pc = pathCompare(), r = pc.bySeries.DGSX;
    assert3.equal(pulls, 1); assert3.equal(pc.series, 1); assert3.equal(r.overlap, 2); assert3.equal(r.equal, 1); assert3.equal(r.differ, 1);
    assert3.deepEqual(r.firstDiffs, [{ date: '2026-12-02', api: 4.2, csv: 4.25 }]); assert3.equal(r.csvOnly, 0); assert3.equal(pc.valuesDiffer, 1);
    assert3.deepEqual([...m], [['2026-12-01', 4.1], ['2026-12-02', 4.2]]); assert3.equal(csv[2].value, 4.25);
  } finally { globalThis.fetch = real; _resetHistory(); }
  console.log('pathCompare: ok');
}

// THE KEYLESS CSV IS REFUSED (2026-12-20): with a key, a fredgraph CSV URL is read from the keyed API and handed back as the same CSV text
{
  const assert4 = (await import('node:assert/strict')).default;
  const { csvAsApi, apiToCsv, fredFetch: ff } = await import('./fred.js');
  const KEY = 'abcdefabcdefabcdefabcdefabcdefab';
  assert4.equal(csvAsApi('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10', null), null, 'no key: the CSV as before');
  assert4.equal(csvAsApi('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10,DGS2', KEY), null, 'several ids: not converted');
  assert4.equal(csvAsApi('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10&fq=Monthly', KEY), null, 'a CSV option the API call would not copy');
  assert4.equal(csvAsApi('https://api.stlouisfed.org/fred/series/observations?series_id=DGS10', KEY), null);
  const c = csvAsApi('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS2&cosd=2026-01-01', KEY);
  assert4.equal(c.id, 'DGS2'); assert4.match(c.url, /series_id=DGS2&api_key=abc.*&observation_start=2026-01-01$/);
  assert4.equal(apiToCsv('DGS2', { observations: [{ date: '2026-01-01', value: '.' }, { date: '2026-01-02', value: '4.21' }] }), 'observation_date,DGS2\n2026-01-01,\n2026-01-02,4.21\n');
  // the converted read: the API answers, the reader gets CSV text; the API refuses, the CSV is tried
  const seen = [];
  const api = async u => { seen.push(new URL(u).host); return new Response(JSON.stringify({ observations: [{ date: '2026-12-18', value: '4.10' }] }), { status: 200 }); };
  const r = await ff('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10', {}, { fetchImpl: api, fredKey: KEY });
  assert4.equal(await r.text(), 'observation_date,DGS10\n2026-12-18,4.10\n'); assert4.deepEqual(seen, ['api.stlouisfed.org']);
  const seen2 = [];
  const refuse = async u => { seen2.push(new URL(u).host); return new Response(new URL(u).host === 'api.stlouisfed.org' ? '{}' : 'observation_date,X\n', { status: new URL(u).host === 'api.stlouisfed.org' ? 400 : 200 }); };
  const r2 = await ff('https://fred.stlouisfed.org/graph/fredgraph.csv?id=X', {}, { fetchImpl: refuse, fredKey: KEY });
  assert4.equal(r2.status, 200); assert4.deepEqual(seen2, ['api.stlouisfed.org', 'fred.stlouisfed.org'], 'a 400 is not retried; the CSV is tried');
  console.log('csv via api: ok');
}

// js/core/usOfficial.js: the one door to the US official sources.
import assert from 'node:assert/strict';
import { usFetch, URLS, HOSTS, stats, _resetForTest } from './usOfficial.js';

let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAIL', name); throw e; });
const resp = (body, status = 200) => ({ ok: status < 400, status, text: async () => body, json: async () => JSON.parse(body) });

await ok('URLs are the exact addresses the readers built', () => {
  assert.equal(URLS.fedCalendar, 'https://www.federalreserve.gov/json/calendar.json');
  assert.equal(URLS.nyfedRates('secured/sofr', '2018-04-01', '2026-12-05'), 'https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2018-04-01&endDate=2026-12-05');
  assert.equal(URLS.nyfedRrp('2014-01-01', '2026-12-05'), 'https://markets.newyorkfed.org/api/rp/reverserepo/propositions/search.json?startDate=2014-01-01&endDate=2026-12-05');
  assert.equal(URLS.clevelandNowcast, 'https://www.clevelandfed.org/-/media/files/webcharts/inflationnowcasting/nowcast_month.json?sc_lang=en');
  assert.equal(URLS.tdAuctioned('type=Note&pagesize=2000'), 'https://www.treasurydirect.gov/TA_WS/securities/auctioned?format=json&type=Note&pagesize=2000');
  assert.equal(URLS.tdUpcoming, 'https://www.treasurydirect.gov/TA_WS/securities/upcoming?format=json');
  assert.equal(URLS.dtsCash('sort=-record_date'), 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance?sort=-record_date');
  assert.equal(URLS.tic('mfhhis01.txt'), 'https://ticdata.treasury.gov/resource-center/data-chart-center/tic/Documents/mfhhis01.txt');
  assert.equal(URLS.ofr('FNYR-SOFR-A'), 'https://data.financialresearch.gov/v1/series/timeseries?mnemonic=FNYR-SOFR-A');
  assert.equal(URLS.blsTimeseries('v1'), 'https://api.bls.gov/publicAPI/v1/timeseries/data/');
  assert.equal(URLS.cftc('gpe5-46if', '$limit=1'), 'https://publicreporting.cftc.gov/resource/gpe5-46if.json?$limit=1');
  assert.equal(URLS.cftc('gpe5-46if'), 'https://publicreporting.cftc.gov/resource/gpe5-46if.json');
  for (const u of [URLS.fedCalendar, URLS.clevelandNowcast, URLS.tdUpcoming, URLS.tic('x'), URLS.ofr('x'), URLS.blsTimeseries('v2'), URLS.cftc('x'), URLS.dtsCash(''), URLS.nyfedRrp('a', 'b')])
    assert.ok(HOSTS.includes(new URL(u).host), u);
});

await ok('refuses a host that is not a US official source', async () => {
  await assert.rejects(usFetch('https://example.com/x'), /not a US official source/);
});

await ok('error carries the reader label and status; a label function sees the body', async () => {
  await assert.rejects(usFetch(URLS.tdUpcoming, { fetchImpl: async () => resp('', 503), label: 'TreasuryDirect' }), e => e.message === 'TreasuryDirect 503' && e.status === 503);
  await assert.rejects(usFetch(URLS.cftc('x'), { fetchImpl: async () => resp('bad query', 400), label: (_s, _u, body) => body.slice(0, 3) }), e => e.message === 'bad' && e.status === 400);
});

await ok('body sends a POST with the headers given', async () => {
  let init;
  const j = await usFetch(URLS.blsTimeseries('v1'), { as: 'json', body: '{"a":1}', headers: { 'Content-Type': 'application/json' }, fetchImpl: async (_u, i) => { init = i; return resp('{"status":"REQUEST_SUCCEEDED"}'); } });
  assert.equal(j.status, 'REQUEST_SUCCEEDED'); assert.equal(init.method, 'POST'); assert.equal(init.body, '{"a":1}'); assert.deepEqual(init.headers, { 'Content-Type': 'application/json' });
});

await ok('POSTs share in flight only with the same body', async () => {
  _resetForTest();
  const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = async (_u, i) => { calls++; await new Promise(r => setTimeout(r, 5)); return resp(i.body); };
  try {
    const u = URLS.blsTimeseries('v1');
    const [a, b, c] = await Promise.all([usFetch(u, { body: 'X' }), usFetch(u, { body: 'X' }), usFetch(u, { body: 'Y' })]);
    assert.deepEqual([a, b, c], ['X', 'X', 'Y']); assert.equal(calls, 2); assert.equal(stats().shared, 1);
  } finally { globalThis.fetch = real; _resetForTest(); }
});

await ok('New Year: a missing Treasury file for a year just begun is a year with no rows, never a failure; any other 404 still throws (1 Jan 2027)', async () => {
  _resetForTest();
  const f = async u => (/csv\/2026\//.test(String(u)) ? new Response('Date,"2 Yr"\n12/31/2026,4.98\n') : new Response('not found', { status: 404 })), url = URLS.treasuryParCurve(2027), jan = Date.parse('2027-01-01T06:00:00Z');
  assert.equal(await usFetch(url, { fetchImpl: f, now: jan }), 'Date,"2 Yr"\n');
  _resetForTest(); await assert.rejects(usFetch(url, { fetchImpl: f, now: Date.parse('2027-02-01T06:00:00Z') }), /404/);
  _resetForTest(); await assert.rejects(usFetch(url, { fetchImpl: async () => new Response('x', { status: 503 }), now: jan }), /503/);
});

console.log(`usOfficial: ${n} passed`);

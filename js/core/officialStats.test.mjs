// js/core/officialStats.js: the one door to the official statistics sources.
import assert from 'node:assert/strict';
import { statFetch, jgbFiles, URLS, boeDate, stats, _resetForTest } from './officialStats.js';

let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAIL', name); throw e; });

const resp = (body, status = 200) => ({ ok: status < 400, status, text: async () => body, json: async () => JSON.parse(body), arrayBuffer: async () => new TextEncoder().encode(body).buffer });

await ok('URLs are the exact addresses the readers built', () => {
  assert.equal(URLS.buba('R10XX'), 'https://api.statistiken.bundesbank.de/rest/download/BBSIS/D.I.ZAR.ZI.EUR.S1311.B.A604.R10XX.R.A.A._Z._Z.A?format=csv&lang=en');
  assert.equal(URLS.boeIadb('IUDMNZC', '2008-01-01'), 'https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2008&Dateto=now&SeriesCodes=IUDMNZC&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N');
  assert.equal(URLS.valet(['A', 'B'], 'recent=5'), 'https://www.bankofcanada.ca/valet/observations/A,B/json?recent=5');
  assert.equal(URLS.valet('M.BCPI'), 'https://www.bankofcanada.ca/valet/observations/M.BCPI/json');
  assert.equal(URLS.rba('f2'), 'https://www.rba.gov.au/statistics/tables/csv/f2-data.csv');
  assert.equal(URLS.ecb('YC/X', 'startPeriod=2020-01-01'), 'https://data-api.ecb.europa.eu/service/data/YC/X?format=csvdata&startPeriod=2020-01-01');
  assert.equal(URLS.ecbJson('YC/X'), 'https://data-api.ecb.europa.eu/service/data/YC/X?format=jsondata');
  assert.equal(URLS.snb('rendoeid'), 'https://data.snb.ch/api/cube/rendoeid/data/csv/en');
  assert.equal(URLS.boeCurveZip('oisddata'), 'https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/oisddata.zip');
  assert.equal(URLS.riksbank('SEGVB2YC', '2000-01-01'), 'https://api.riksbank.se/swea/v1/Observations/SEGVB2YC/2000-01-01');
  assert.equal(URLS.norges('10Y', '2000-01-01'), 'https://data.norges-bank.no/api/data/GOVT_GENERIC_RATES/B.10Y.GBON?format=csv&startPeriod=2000-01-01');
  assert.equal(boeDate('01/Sep/2026'), '01/Sep/2026');
  assert.equal(boeDate(new Date('2026-09-17T00:00:00Z')), '17/Sep/2026');
});

await ok('refuses a host that is not an official source', async () => {
  await assert.rejects(statFetch('https://example.com/x'), /not an official statistics source/);
});

await ok('error carries the reader label and status', async () => {
  const f = async () => resp('', 503);
  await assert.rejects(statFetch(URLS.rba('f1'), { fetchImpl: f }), e => e.message === 'www.rba.gov.au HTTP 503' && e.status === 503);
  await assert.rejects(statFetch(URLS.rba('f1'), { fetchImpl: f, label: 'RBA HTTP' }), e => e.message === 'RBA HTTP 503');
  await assert.rejects(statFetch(URLS.rba('f1'), { fetchImpl: f, label: (s, u) => `HTTP ${s} ${u.slice(0, 20)}` }), e => e.message === 'HTTP 503 https://www.rba.gov.');
});

await ok('as json / buffer', async () => {
  assert.deepEqual(await statFetch(URLS.valet('X'), { as: 'json', fetchImpl: async () => resp('{"a":1}') }), { a: 1 });
  const b = await statFetch(URLS.rba('f2'), { as: 'buffer', fetchImpl: async () => resp('ab') });
  assert.ok(Buffer.isBuffer(b)); assert.equal(b.toString(), 'ab');
});

await ok('in-flight sharing and the month-keyed history cache (real fetch path)', async () => {
  _resetForTest();
  const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = async url => { calls++; await new Promise(r => setTimeout(r, 5)); return resp(url.endsWith('_all.csv') ? 'ALL' : 'CUR'); };
  try {
    const [a, b] = await Promise.all([jgbFiles(), jgbFiles()]);
    assert.deepEqual(a, { cur: 'CUR', all: 'ALL' }); assert.deepEqual(b, a);
    assert.equal(calls, 2);                      // one pull of each file for two readers
    const c = await jgbFiles();
    assert.deepEqual(c, a); assert.equal(calls, 3);   // current-month file fresh again, history from the cache
    assert.deepEqual(await jgbFiles({ history: false }), { cur: 'CUR', all: '' });
    const s = stats(); assert.equal(s.pulls, 4); assert.equal(s.shared, 2); assert.equal(s.cached, 1);
  } finally { globalThis.fetch = real; _resetForTest(); }
});

console.log(`officialStats: ${n} passed`);

// node --test js/core/nationalStats.test.mjs   (fixtures/nationalStats.json: real replies saved 2026-12-23, trimmed to the last months)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { oecdSeries, bojSeries, absSeries, valetSeries, SPECS, fetchSeries, createNationalStats, mergeNational, nationalCcys, tagDim, KV_KEY } from './nationalStats.js';
import { onsSeries, statcanSeries, jsonStatSeries } from '../fredActuals.js';
import { HOSTS } from './officialStats.js';
import { retailSalesCompositeScore, fetchRetailSalesData } from '../retailSalesEngine.js';
import { ppiCompositeScore } from '../ppiEngine.js';
const F = JSON.parse(readFileSync(new URL('./fixtures/nationalStats.json', import.meta.url), 'utf8')), NOW = Date.parse('2026-12-23T12:00:00Z');
const last = xs => xs.at(-1);

test('OECD csv: one series picked by its columns, quarters on their first day', () => {
  const j = oecdSeries(F.oecd, { REF_AREA: 'JPN', FREQ: 'Q' }); assert.deepEqual(last(j), { date: '2026-10-01', value: 23 }); assert.deepEqual(j.at(-2), { date: '2026-07-01', value: 19 });
  assert.equal(last(oecdSeries(F.oecd, { REF_AREA: 'AUS', FREQ: 'Q' })).value, 1.666667);
  assert.throws(() => oecdSeries('Internal server error'), /not a data file/); assert.throws(() => oecdSeries(F.oecd, { NOPE: 'x' }), /no NOPE column/);
});
test('BoJ: the Tankan quarter code (202604 = Q4) and a monthly code', () => {
  assert.deepEqual(last(bojSeries(F.bojTankan, true)), { date: '2026-10-01', value: 23 }); assert.deepEqual(last(bojSeries(F.bojPpi)), { date: '2026-11-01', value: 138 });
  assert.throws(() => bojSeries({ MESSAGE: 'no such code' }), /no such code/);
});
test('ONS, StatCan, Eurostat replies through their parsers', () => {
  const o = last(onsSeries(F.ons)); assert.deepEqual([o.date, o.value], ['2026-09-01', 4.7]);
  const s = last(statcanSeries(F.statcan)); assert.deepEqual([s.date, s.value], ['2026-11-01', 146.2]);
  assert.deepEqual(last(jsonStatSeries(F.eurostat)), { date: '2026-11-01', value: 137.3 });
});
test('ABS workbook: by Series ID; a quarter stamped September becomes Q3 (July)', () => {
  assert.deepEqual(last(absSeries([F.absMonthly.rows], F.absMonthly.id)), { date: '2026-10-01', value: 39719.9 });
  assert.deepEqual(last(absSeries([F.absQuarterly.rows], F.absQuarterly.id)), { date: '2026-07-01', value: 141.5 });
  assert.throws(() => absSeries([F.absMonthly.rows], 'A1'), /not in the workbook/);
});
test('Bank of Canada survey indicator', () => { assert.deepEqual(last(valetSeries(F.csceObs, 'CSCE_2026Q3_C4_S4')), { date: '2026-07-01', value: -0.7 }); });

test('every series is complete: cadence, sources, a stated difference from the one it replaces', () => {
  for (const [k, s] of Object.entries(SPECS)) {
    assert.match(k, /^(ism|confidence|retail|labor|ppi|cpi|gdp)\.[A-Z]{3}\.\w+$/); assert.ok(['monthly', 'quarterly'].includes(s.cadence), k); assert.equal(typeof s.isIndex, 'boolean', k); assert.ok(s.sources.length && s.sources.every(x => x.label), k);
    if (s.replaces) assert.ok(Number.isFinite(s.maxDiff), `${k} replaces ${s.replaces}: say how far it differs`);
  }
  assert.deepEqual(nationalCcys('ppi').sort(), ['AUD', 'CAD', 'CHF', 'EUR', 'GBP', 'JPY']); assert.ok(HOSTS.includes('www.abs.gov.au'));
});

const reply = body => async () => ({ ok: true, status: 200, json: async () => body, text: async () => body });
const down = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => '' });
test('a source that answers with too little is a failure, never an empty success; the next source is tried', async () => {
  await assert.rejects(fetchSeries('ppi.CAD.headline', { now: NOW, fetchImpl: reply([{ status: 'SUCCESS', object: { vectorDataPoint: [] } }]) }), /only 0 points/);
  const csv = F.oecd.split('\n')[0] + '\n' + Array.from({ length: 16 }, (_, i) => `x,JPN,Q,BCICP,PB,C,Y,_Z,_Z,N,${2023 + Math.floor(i / 4)}-Q${i % 4 + 1},${i},A,0,2,`).join('\n');
  const r = await fetchSeries('ism.JPY.businessConfidence', { now: Date.parse('2027-01-10T00:00:00Z'), fetchImpl: async (u, o) => (/boj/.test(u) ? down() : reply(csv)(u, o)) });
  assert.match(r.label, /OECD/); assert.equal(last(r.points).value, 15);
});
test('the last good copy survives a failure and a restart, with the error beside it', async () => {
  const mem = new Map(), kv = { get: async k => mem.get(k) ?? null, put: async (k, v) => { mem.set(k, v); } }; let t = NOW, up = true;
  const mk = () => createNationalStats({ kv, now: () => t, fetchImpl: (u, o) => (up ? reply(F.statcan)(u, o) : down()) });
  const a = (await mk()('ppi', 'CAD')).headline; assert.equal(a.obs.get('2026-11-01'), 146.2); assert.equal(a.error, undefined); assert.ok(mem.has(KV_KEY));
  up = false; t += 7 * 3600e3; const b = (await mk()('ppi', 'CAD')).headline; assert.equal(b.obs.get('2026-11-01'), 146.2); assert.match(b.error, /503/); assert.equal(b.fetchedAt, new Date(NOW).toISOString());
});
test('never read and down: no series is handed over, only the error, so the engine keeps its FRED series', async () => {
  const n = await createNationalStats({ fetchImpl: down, now: () => NOW })('retail', 'EUR'); assert.equal(n.headline.obs, undefined); assert.match(n.headline.error, /500|503/);
  const m = mergeNational({ headline: { series: 'SLRTTO01DEQ659S', isIndex: false, quarterly: true } }, n); assert.deepEqual(Object.keys(m.cfg), ['headline']); assert.equal(m.universe.headline.series, 'SLRTTO01DEQ659S'); assert.ok(m.availability[0].error);
});
test('a discontinued currency comes back only with a national series standing in for it', async () => {
  const obs = new Map(Array.from({ length: 40 }, (_, i) => [`${2023 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}-01`, 100 + i + (i % 3)]));
  const nat = { headline: { obs, meta: { series: 'X', source: 'X', cadence: 'monthly', isIndex: true, differs: 'in dollars' } } };
  const r = await fetchRetailSalesData('AUD', 'k', undefined, { nat }), s = retailSalesCompositeScore(r.data, r.universe);
  assert.ok(Number.isFinite(s.spending)); assert.equal(s.cadence, 'monthly'); assert.equal(s.dims.headline.source, 'X'); assert.equal(s.dims.headline.differs, 'in dollars'); assert.equal(s.discontinued, undefined);
  const none = await fetchRetailSalesData('AUD', 'k', undefined, { nat: { headline: { error: 'down' } } }); assert.ok(retailSalesCompositeScore(none.data, none.universe).discontinued);
});
test('tagDim names the input and leaves every number alone', () => {
  assert.deepEqual(tagDim({ score: 0.4, z: 1 }, { quarterly: true, series: 'FRED' }), { score: 0.4, z: 1, cadence: 'quarterly' }); assert.equal(tagDim(null, {}), null);
  assert.equal(ppiCompositeScore({}, {}).pressure, null);
});

test('Japan core inflation from e-Stat: the monthly rows only, newest last; a refusal throws with e-Stat\'s words; no application ID, no read', async () => {
  const { estatSeries, fetchSeries, SPECS } = await import('./nationalStats.js');
  const reply = JSON.parse(readFileSync(new URL('./fixtures/estat_cpi_core_jp.json', import.meta.url), 'utf8'));
  const s = estatSeries(reply);
  assert.deepEqual(s.at(-1), { date: '2026-11-01', value: 2.3 }); assert.equal(s[0].date, '2025-01-01'); assert.ok(s.every((r, i) => !i || r.date > s[i - 1].date));
  const withYear = { GET_STATS_DATA: { RESULT: { STATUS: 0 }, STATISTICAL_DATA: { DATA_INF: { VALUE: [{ '@time': '2025000000', $: '9.9' }, { '@time': '2025100000', $: '9.9' }, { '@time': '2026000101', $: '1.5' }, { '@time': '2026000202', $: '' }] } } } };
  assert.deepEqual(estatSeries(withYear), [{ date: '2026-01-01', value: 1.5 }]);
  assert.throws(() => estatSeries({ GET_STATS_DATA: { RESULT: { STATUS: 100, ERROR_MSG: 'The application ID is not specified.' } } }), /e-Stat: The application ID is not specified/);
  assert.equal(SPECS['cpi.JPY.core'].sources[0].src, 'estat');
  const had = process.env.ESTAT_APP_ID; delete process.env.ESTAT_APP_ID;
  await assert.rejects(fetchSeries('cpi.JPY.core', { fetchImpl: async () => { throw new Error('must not be called'); } }), /no application ID set/);
  process.env.ESTAT_APP_ID = 'SECRETKEY123';
  try {
    const seen = []; const fetchImpl = async url => { seen.push(String(url)); return new Response(JSON.stringify(reply), { status: 200, headers: { 'content-type': 'application/json' } }); };
    const r = await fetchSeries('cpi.JPY.core', { now: Date.parse('2026-12-28T12:00:00Z'), fetchImpl });
    assert.equal(r.points.at(-1).value, 2.3); assert.match(seen[0], /^https:\/\/api\.e-stat\.go\.jp\/.*statsDataId=0003427113&cdTab=3&cdCat01=0168&cdArea=00000/);
    await assert.rejects(fetchSeries('cpi.JPY.core', { fetchImpl: async url => { throw new Error('boom at ' + url); } }), e => !/SECRETKEY123/.test(e.message));
  } finally { if (had == null) delete process.env.ESTAT_APP_ID; else process.env.ESTAT_APP_ID = had; }
});

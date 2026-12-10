// The US jobs report from the BLS API (js/blsJobs.js), in the calendar's units.
//   node --test js/blsJobs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { blsCpiReport, blsReportOf, blsReport, blsKeyOf, blsRowFor } from './blsJobs.js';

// the answer the API gave on 2026-12-04 (November report), trimmed
const J = { status: 'REQUEST_SUCCEEDED', Results: { series: [
  { seriesID: 'CES0000000001', data: [{ year: '2026', period: 'M11', value: '159209' }, { year: '2026', period: 'M10', value: '159215' }, { year: '2026', period: 'M09', value: '159071' }] },
  { seriesID: 'LNS14000000', data: [{ year: '2026', period: 'M11', value: '4.0' }, { year: '2026', period: 'M10', value: '4.1' }] },
  { seriesID: 'CES0500000003', data: [{ year: '2026', period: 'M11', value: '38.10' }, { year: '2026', period: 'M10', value: '38.02' }, { year: '2026', period: 'M09', value: '37.88' }] },
] } };
const REL = Date.parse('2026-12-04T13:30:00Z');

test('the November report in the calendar\'s units: payroll change, unemployment rate, hourly earnings m/m, last month as revised', () => {
  const r = blsReport(J, REL);
  assert.equal(r.month, '2026-11');
  assert.deepEqual(r.jobs, { actual: '-6K', previous: '144K' });
  assert.deepEqual(r.unemployment, { actual: '4.0%', previous: '4.1%' });
  assert.deepEqual(r.ahe, { actual: '0.2%', previous: '0.4%' });
});

test('a month that is not the one the release reports on is not used (the old month before BLS posts, or a delayed release)', () => {
  assert.equal(blsReport(J, Date.parse('2027-01-08T13:30:00Z')), null, 'January\'s release wants December');
  assert.equal(blsReport({ status: 'REQUEST_NOT_PROCESSED' }, REL), null);
  assert.equal(blsReport({ status: 'REQUEST_SUCCEEDED', Results: { series: [J.Results.series[0]] } }, REL), null, 'every series must carry the month');
});

test('events are matched by the calendar\'s names, US only; ADP and claims are not the report', () => {
  assert.equal(blsKeyOf({ country: 'US', event: 'Non-Farm Employment Change' }), 'jobs');
  assert.equal(blsKeyOf({ country: 'US', event: 'Average Hourly Earnings m/m' }), 'ahe');
  assert.equal(blsKeyOf({ country: 'US', event: 'Unemployment Rate' }), 'unemployment');
  assert.equal(blsKeyOf({ country: 'CA', event: 'Unemployment Rate' }), null);
  assert.equal(blsKeyOf({ country: 'US', event: 'ADP Non-Farm Employment Change' }), null);
  assert.equal(blsKeyOf({ country: 'US', event: 'Unemployment Claims' }), null);
  assert.deepEqual(blsRowFor({ country: 'US', event: 'Non-Farm Employment Change' }, blsReport(J, REL)), { raw: { actual: '-6K', previous: '144K' }, source: 'bls', month: '2026-11' });
  assert.equal(blsRowFor({ country: 'US', event: 'Average Hourly Earnings y/y' }, blsReport(J, REL)), null);
});

test('the rest of the report against last month, the two-month net revision from the vintage published before', async () => {
  const { blsContext } = await import('./blsJobs.js');
  const fs = await import('node:fs'); const url = await import('node:url');
  const J9 = JSON.parse(fs.readFileSync(url.fileURLToPath(new URL('./fixtures/bls_2026-12-04.json', import.meta.url)), 'utf8'));
  // FRED's vintage as of 2026-12-03 (before the release): Sep 159128, Oct 159293, Aug 159068
  const prev = [{ date: '2026-08-01', value: 159068 }, { date: '2026-09-01', value: 159128 }, { date: '2026-10-01', value: 159293 }];
  const c = blsContext(J9, REL, prev), by = Object.fromEntries(c.items.map(x => [x.key, x]));
  assert.equal(c.month, '2026-11');
  assert.deepEqual([by.netRevision.value, by.netRevision.dir], [-78, -1], 'Oct 165K -> 144K (-21K), Sep 60K -> 3K (-57K)');
  assert.deepEqual([by.u6.value, by.u6.prev, by.u6.dir], [7.5, 7.9, 1], 'U6 down is stronger');
  assert.deepEqual([by.participation.value, by.participation.prev, by.participation.dir], [61.8, 61.9, -1]);
  assert.deepEqual([by.hours.value, by.hours.dir], [34.4, 0]);
  assert.deepEqual([by.private.value, by.private.prev], [6, 141]);
  assert.equal(by.partTimeEcon.dir, 1, 'fewer involuntary part-timers is stronger');
  assert.equal(blsContext(J9, Date.parse('2027-01-08T13:30:00Z')), null);
});

test('CPI: m/m from the seasonally adjusted index, y/y from the unadjusted, headline and core, one decimal; the reported month only', async () => {
  const { blsCpiReport, blsReportOf, blsRowFor } = await import('./blsJobs.js');
  const mk = (id, vals) => ({ seriesID: id, data: Object.entries(vals).map(([ym, v]) => ({ year: ym.slice(0, 4), period: `M${ym.slice(5)}`, value: String(v) })) });
  const j = { status: 'REQUEST_SUCCEEDED', Results: { series: [
    mk('CUSR0000SA0', { '2026-09': 330.000, '2026-10': 331.320, '2026-11': 330.990 }), mk('CUUR0000SA0', { '2025-11': 320.000, '2026-11': 331.840 }),
    mk('CUSR0000SA0L1E', { '2026-10': 335.000, '2026-11': 335.670 }), mk('CUUR0000SA0L1E', { '2025-11': 326.000, '2026-11': 335.454 }) ] } };
  const r = blsCpiReport(j, Date.parse('2026-12-10T13:30:00Z'));
  assert.equal(r.month, '2026-11'); assert.equal(r.cpi.actual, '-0.1%'); assert.equal(r.cpi.previous, '0.4%'); assert.equal(r.cpiYoy.actual, '3.7%'); assert.equal(r.core.actual, '0.2%'); assert.equal(r.coreYoy.actual, '2.9%');
  assert.equal(blsCpiReport(j, Date.parse('2027-01-13T13:30:00Z')), null);     // December not posted
  assert.equal(blsReportOf({ country: 'US', event: 'Core CPI m/m' }), 'cpi'); assert.equal(blsReportOf({ country: 'US', event: 'Non-Farm Employment Change' }), 'jobs');
  assert.equal(blsReportOf({ country: 'CA', event: 'CPI m/m' }), null);
  assert.equal(blsRowFor({ country: 'US', event: 'CPI y/y' }, r).raw.actual, '3.7%');
});

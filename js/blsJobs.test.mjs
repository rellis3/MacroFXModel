// The US jobs report from the BLS API (js/blsJobs.js), in the calendar's units.
//   node --test js/blsJobs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { blsReport, blsKeyOf, blsRowFor } from './blsJobs.js';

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

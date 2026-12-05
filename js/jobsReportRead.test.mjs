// The jobs-report read (js/jobsReportRead.js): one score for a whole employment report, its parts shown.
//   node --test js/jobsReportRead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, jobsPartOf, reportTimes, readReport, readReports, readText, jobsMessage } from './jobsReportRead.js';

const M = 30 * 864e5, T0 = Date.parse('2026-12-04T13:30:00Z');
// twelve past months: payroll surprises alternate +/-50K (SD ~52K), unemployment +/-0.1pp, wages +/-0.1pp
const past = (event, f, unit = '') => Array.from({ length: 12 }, (_, i) => { const ms = T0 - (12 - i) * M, s = i % 2 ? 1 : -1, [a, e] = f(s, i); return { country: 'US', event, ms, actual: a + unit, estimate: e + unit }; });
const hist = [
  ...past('Non-Farm Employment Change', s => [`${100 + 50 * s}`, '100'], 'K'),
  ...past('Unemployment Rate', s => [(4.2 + 0.1 * s).toFixed(1), '4.2'], '%'),
  ...past('Average Hourly Earnings m/m', s => [(0.3 + 0.1 * s).toFixed(1), '0.3'], '%'),
];
const lastNfp = hist.filter(r => r.event === 'Non-Farm Employment Change').at(-1);

test('the parts are recognised by name in either feed\'s spelling, and nothing else is', () => {
  assert.equal(jobsPartOf('US', 'Non-Farm Employment Change').key, 'jobs');
  assert.equal(jobsPartOf('US', 'Unemployment Rate').sign, -1);
  assert.equal(jobsPartOf('GB', 'Claimant Count Change').sign, -1, 'more claimants is a weaker labour market');
  assert.equal(jobsPartOf('GB', 'Average Earnings ex Bonus').key, 'wages');
  assert.equal(jobsPartOf('NZ', 'Employment Change q/q').key, 'jobs');
  assert.equal(jobsPartOf('US', 'ADP Non-Farm Employment Change'), null);
  assert.equal(jobsPartOf('US', 'Unemployment Claims'), null);
  assert.equal(jobsPartOf('XX', 'Unemployment Rate'), null);
  for (const [c, v] of Object.entries(JOBS)) assert.ok(Math.abs(v.parts.reduce((s, p) => s + p.w, 0) - 1) < 1e-9, c + ' weights sum to 1');
});

test('a clearly weak report: payrolls miss, unemployment up, wages soft, last month revised down', () => {
  const rows = [...hist,
    { country: 'US', event: 'Non-Farm Employment Change', ms: T0, actual: '-30K', estimate: '120K', prev: lastNfp.actual, revised: `${parseInt(lastNfp.actual) - 60}K` },
    { country: 'US', event: 'Unemployment Rate', ms: T0, actual: '4.5%', estimate: '4.2%' },
    { country: 'US', event: 'Average Hourly Earnings m/m', ms: T0, actual: '0.1%', estimate: '0.3%' }];
  const r = readReport(rows, 'US', T0);
  const by = Object.fromEntries(r.parts.map(p => [p.key, p]));
  assert.ok(by.jobs.z < -1.5 && by.jobs.score <= -0.75);
  assert.ok(by.unemployment.z < -1.5, 'a higher unemployment rate turns negative');
  assert.ok(by.wages.score < 0);
  assert.ok(by.revision && by.revision.score < 0, 'a downward revision counts against');
  assert.match(by.revision.note, /first printed/);
  assert.ok(r.score <= -0.5); assert.equal(r.word, 'clearly weaker than expected'); assert.equal(r.mixed, false); assert.equal(r.coverage, 1);
  assert.match(readText(r), /^US jobs report: clearly weaker than expected \(-/);
  assert.match(jobsMessage(r), /<b>US jobs report<\/b>: <b>clearly weaker than expected<\/b>/);
  assert.match(jobsMessage(r), /not a call on the market's move/);
});

test('a mixed report says so: strong payrolls, soft wages', () => {
  const rows = [...hist,
    { country: 'US', event: 'Non-Farm Employment Change', ms: T0, actual: '220K', estimate: '120K' },
    { country: 'US', event: 'Unemployment Rate', ms: T0 + 1000, actual: '4.2%', estimate: '4.2%' },
    { country: 'US', event: 'Average Hourly Earnings m/m', ms: T0, actual: '0.1%', estimate: '0.3%' }];
  const r = readReport(rows, 'US', T0);
  assert.equal(r.mixed, true); assert.match(r.mixedText, /payrolls stronger; hourly earnings m\/m weaker/);
  assert.ok(!r.parts.some(p => p.key === 'revision'), 'no BLS revised figure, so no revision part');
  const r2 = readReport(rows.map(x => x.event === 'Non-Farm Employment Change' && x.ms === T0 ? { ...x, prev: '165K' } : x), 'US', T0);
  assert.ok(!r2.parts.some(p => p.key === 'revision'), "the calendar's previous alone is a first print, not a revision");
  assert.equal(r.coverage, 0.9, 'weights renormalised over the parts present');
});

test('few past surprises: no z, half a point the way it went, said plainly', () => {
  const rows = [{ country: 'GB', event: 'Claimant Count Change', ms: T0, actual: '33.2K', estimate: '25.4K' }, { country: 'GB', event: 'Unemployment Rate', ms: T0, actual: '4.6%', estimate: '4.7%' }];
  const r = readReport(rows, 'GB', T0);
  const by = Object.fromEntries(r.parts.map(p => [p.key, p]));
  assert.equal(by.claimant.score, -0.5, 'claimants above consensus = weaker');
  assert.equal(by.unemployment.score, 0.5, 'unemployment below consensus = stronger');
  assert.match(by.claimant.note, /no z/);
  assert.equal(r.mixed, true);
});

test('reports are found as clusters of their parts, newest first; a part with no consensus shows but does not score', () => {
  const rows = [...hist, { country: 'US', event: 'Unemployment Claims', ms: T0, actual: '200K', estimate: '210K' },
    { country: 'CA', event: 'Employment Change', ms: T0, actual: '10K', estimate: null }];
  const t = reportTimes(rows, 'US');
  assert.equal(t.length, 12); assert.ok(t[0] > t[1]);
  const all = readReports(rows, 'US', { last: 3 });
  assert.equal(all.length, 3); assert.ok(all.every(r => r.parts.length >= 3));
  const ca = readReport(rows, 'CA', T0);
  assert.equal(ca.score, null); assert.equal(ca.parts[0].score, null); assert.match(ca.parts[0].note, /consensus/);
});

test('the release clock: an archive row the evening before and an hour-off row land on the report; a true time is kept', async () => {
  const { onClock, reportTimes } = await import('./jobsReportRead.js');
  const T = s => Date.parse(s);
  assert.equal(onClock('CA', T('2024-10-10T20:30:00Z')), T('2024-10-11T12:30:00Z'), 'Canada: placeholder -> 08:30 Toronto next day (EDT)');
  assert.equal(onClock('CA', T('2025-04-04T11:30:00Z')), T('2025-04-04T12:30:00Z'), 'Canada: an hour early -> 08:30 Toronto');
  assert.equal(onClock('CA', T('2025-03-06T20:30:00Z')), T('2025-03-07T13:30:00Z'), 'Canada in EST');
  assert.equal(onClock('AU', T('2025-03-19T20:30:00Z')), T('2025-03-20T00:30:00Z'), 'Australia: 11:30 Sydney (AEDT)');
  assert.equal(onClock('AU', T('2024-08-14T19:30:00Z')), T('2024-08-15T01:30:00Z'), 'Australia: 11:30 Sydney (AEST)');
  assert.equal(onClock('GB', T('2024-11-11T20:30:00Z')), T('2024-11-12T07:00:00Z'), 'UK: 07:00 London');
  assert.equal(onClock('NZ', T('2025-02-04T20:30:00Z')), T('2025-02-04T21:45:00Z'), 'NZ: 10:45 Auckland (NZDT)');
  assert.equal(onClock('US', T('2026-12-04T13:30:00Z')), T('2026-12-04T13:30:00Z'), 'a true time is kept');
  assert.equal(onClock('GB', T('2018-05-15T08:30:00Z')), T('2018-05-15T08:30:00Z'), 'the old 09:30 UK clock is left as stored');
  const rows = [
    { country: 'CA', event: 'Unemployment Rate', ms: T('2024-10-10T20:30:00Z'), actual: '6.5%', estimate: '6.7%' },
    { country: 'CA', event: 'Employment Change', ms: T('2024-10-11T12:30:00Z'), actual: '46.7K', estimate: '29.8K' },
  ];
  assert.deepEqual(reportTimes(rows, 'CA'), [T('2024-10-11T12:30:00Z')], 'one report, at the release minute');
});

// js/core/eventCalendar.test.mjs: the core economic calendar dataset (js/core/eventCalendar.js). Run: node js/core/eventCalendar.test.mjs
import assert from 'node:assert/strict';
import * as EC from './eventCalendar.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-03T12:00:00Z');
const e = (o = {}) => ({ country: 'US', event: 'CPI m/m', impact: 'high', time: '13:30', ms: Date.parse('2026-12-04T13:30:00Z'), estimate: '0.2%', prev: '0.3%', actual: null, ...o });
const res = (events = [e(), e({ event: 'Jobless Claims', impact: 'medium', ms: Date.parse('2026-12-02T13:30:00Z'), actual: '220K' })], o = {}) => ({ ok: true, source: 'forexfactory', error: null, events, ...o });

const c = EC.coreStore(res(), now);
assert.deepEqual(checkEnvelope(c), []);
assert.equal(c.data.n, 2); assert.equal(c.data.released, 1); assert.equal(c.data.nextHigh.length, 1); assert.equal(c.data.byImpact.high, 1);
assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// a failed pull with cached rows warns, with nothing fails; repeats and bad rows warn; a quiet week is not a failure
assert.equal(EC.coreStore(res(undefined, { ok: false, error: 'FF 503' }), now).quality.status, 'warn');
assert.equal(EC.coreStore(res([], { ok: false, error: 'FF 503' }), now).quality.status, 'fail');
assert.equal(EC.coreStore(res([e(), e()]), now).quality.status, 'warn');
assert.equal(EC.coreStore(res([]), now).quality.status, 'pass');

// compare: same count and same upcoming high set agree; a missing event differs
const feed = { health: { detail: '2 scheduled this week, 5 rows released today' }, ahead: [{ date: '2026-12-04', events: [{ event: 'CPI m/m', ms: e().ms }] }] };
assert.equal(EC.compare(c, feed, now).summary.differ, 0);
assert.equal(EC.compare(c, { ...feed, ahead: [] }, now).summary.differ, 1);
// withTrackerActuals: the tracker print fills an empty actual (same country, name, minute); never overwrites; never mutates
{
  const { withTrackerActuals } = EC;
  const ms = Date.parse('2026-12-09T19:00:00Z');
  const res = { ok: true, events: [
    { country: 'US', event: 'Federal Funds Rate', ms, estimate: '4.25%', actual: null },
    { country: 'US', event: 'FOMC Statement', ms, actual: null },
    { country: 'AU', event: 'Cash Rate', ms: ms - 864e5, estimate: null, actual: '4.85%' },
  ] };
  const live = [{ country: 'US', event: 'Federal Funds Rate', ms: ms + 30e3, surprise: { actual: '4.25%', estimate: '4.25%' } },
    { country: 'AU', event: 'Cash Rate', ms: ms - 864e5, surprise: { actual: '9.99%' } },
    { country: 'US', event: 'FOMC Statement', ms: ms + 3600e3, surprise: { actual: 'x' } }];
  const out = withTrackerActuals(res, live);
  assert.equal(out.events[0].actual, '4.25%'); assert.equal(out.events[0].actualFrom, 'release tracker');
  assert.equal(out.events[1].actual, null);            // an hour apart: not the same release
  assert.equal(out.events[2].actual, '4.85%');          // never overwritten
  assert.equal(res.events[0].actual, null);             // input untouched
  assert.equal(out.trackerActuals, 1);
  assert.equal(withTrackerActuals(res, []), res);
}
// ── data.rows: the one calendar (2026-12-23) ──
{
  const at = x => Date.parse(x), now = at('2026-12-23T09:00:00Z');
  const week = [{ country: 'US', event: 'CB Consumer Confidence', impact: 'high', ms: at('2026-12-22T15:00:00Z'), estimate: '101.6', prev: '103.0', actual: null }, { country: 'CA', event: 'GDP m/m', impact: 'high', ms: at('2026-12-23T13:30:00Z'), estimate: '0.1%', prev: '0.2%', actual: null },
    { country: 'US', event: 'Core PCE Price Index m/m', impact: 'high', ms: at('2026-12-23T13:30:00Z'), estimate: '0.2%', prev: '0.3%', actual: null }, { country: 'US', event: 'Bank Holiday', impact: 'holiday', ms: at('2026-12-25T13:00:00Z') }];
  const eco = week.slice(0, 3).map((x, i) => ({ ...x, source: 'forexfactory', ...(i ? { status: 'upcoming' } : { actual: '92.2', actualFrom: 'store', status: 'released', surprise: -9.4, surpriseText: '-9.4', z: -2.08, zN: 130, size: 'large', revision: { was: '104.0', now: '103.0' } }) }));
  // UK inflation: the Wednesday nearest the 18th, seven prints; US payrolls published by the forward list, so not also expected
  const uk = ['2026-06-17', '2026-07-22', '2026-08-19', '2026-09-16', '2026-10-21', '2026-11-18', '2026-12-16'].map(d => ({ country: 'GB', event: 'CPI y/y', impact: 'high', ms: at(d + 'T07:00:00Z'), actual: '3.1%' }));
  const nfp = ['2026-07-02', '2026-08-07', '2026-09-04', '2026-10-02', '2026-11-06', '2026-12-04'].map(d => ({ country: 'US', event: 'Non-Farm Employment Change', impact: 'high', ms: at(d + 'T13:30:00Z'), actual: '1' }));
  eco.push({ country: 'US', event: 'Nonfarm Payrolls', ratedAs: 'Non-Farm Employment Change', impact: 'high', ms: at('2027-01-08T13:30:00Z'), source: 'nasdaq', status: 'upcoming' });
  const env = EC.coreStore({ ok: true, source: 'forexfactory', events: week }, now, { eco, history: [...uk, ...nfp], meetings: [{ cc: 'JP', name: 'BOJ Policy Rate', ms: at('2027-01-22T03:00:00Z'), tentative: true }],
    auctions: [{ date: '2026-12-28', ms: null, type: 'Bill', term: '13-Week' }, { date: '2026-12-28', ms: null, type: 'Note', term: '2-Year', reopening: false }], fiscal: [{ country: 'US', title: 'Quarterly Refunding, Feb 2027', ms: at('2027-02-03T13:30:00Z') }] });
  assert.deepEqual(checkEnvelope(env), []);
  const R = env.data.rows, by = n => R.filter(r => r.event === n);
  assert.equal(env.data.events.length, 4); assert.equal(env.data.events[0].actual, '92.2', 'the week rows carry the same actual'); assert.equal(week[0].actual, null, 'input untouched');
  const cc = by('CB Consumer Confidence')[0]; assert.equal(cc.actual, '92.2'); assert.equal(cc.z, -2.08); assert.equal(cc.london, 'Tue 22 Dec 15:00'); assert.equal(cc.certainty, 'confirmed'); assert.deepEqual(cc.revision, { was: '104.0', now: '103.0' }); assert.match(cc.sourceLabel, /ForexFactory/);
  assert.equal(env.data.next.event, 'Core PCE Price Index m/m', 'a tie goes to the release that moves more of the desk'); assert.equal(R.findIndex(r => r.event === 'Core PCE Price Index m/m') < R.findIndex(r => r.event === 'GDP m/m'), true);
  const cpi = by('CPI y/y'); assert.equal(cpi.length, 1); assert.equal(cpi[0].certainty, 'expected'); assert.equal(cpi[0].at.slice(0, 10), '2027-01-20'); assert.ok(cpi[0].marginDays >= 1); assert.match(cpi[0].note, /^Expected about this day \(give or take/); assert.equal(cpi[0].prev, '3.1%'); assert.equal(cpi[0].actual, null);
  assert.equal(R.filter(r => /payrolls|non-farm/i.test(r.event)).length, 1, 'a published date replaces the expected one');
  assert.equal(by('BOJ Policy Rate')[0].kind, 'decision'); assert.equal(by('BOJ Policy Rate')[0].timeTentative, true);
  assert.equal(R.filter(r => r.kind === 'auction').length, 1, 'bills are left out'); assert.equal(R.filter(r => r.kind === 'fiscal').length, 1); assert.equal(R.filter(r => r.kind === 'holiday').length, 1);
  assert.equal(new Set(R.map(r => r.key)).size, R.length, 'each release once'); assert.equal(env.data.coverage.countries.GB.expected, 1); assert.equal(env.data.coverage.countries.US.confirmedTo, '2027-01-08'); assert.equal(env.data.coverage.withActual, 1);
  assert.deepEqual(env.data.impact, {});
}
// settleRows (2026-12-29): one release is one row, rows that measure different things say what, an old "awaiting" says the number is not held
{
  const ms = Date.parse('2026-12-27T23:50:00Z'), now = Date.parse('2026-12-29T12:00:00Z'), r = (o, src = 'store') => EC.calRow({ country: 'JP', impact: 'high', ms, source: src, actualFrom: o.actual ? 'store' : null, ...o, status: o.actual ? 'released' : 'awaiting' }, now);
  const rows = [r({ event: 'Retail Sales', actual: '2.2%', estimate: '2.7%', prev: '3.7%', z: -0.51 }), r({ event: 'Retail Sales y/y', estimate: '2.7%', prev: '3.6%', impact: 'low' }, 'forexfactory'), r({ event: 'Goods Trade Balance', country: 'US', estimate: '-145.7B' }, 'forexfactory'),
    r({ event: 'GDP', country: 'CA', estimate: '0.2%', actual: '0.2%', prev: '-0.2%' }), r({ event: 'GDP m/m', country: 'CA', estimate: '0.2%', actual: '0.2%', prev: '-0.3%' }), r({ event: 'GDP', country: 'CA', actual: '-0.1%', prev: '0.2%', ms: ms + 60_000 })];
  const out = EC.settleRows(rows, now), jp = out.filter(x => x.country === 'JP'), ca = out.filter(x => x.country === 'CA');
  assert.equal(jp.length, 1); assert.equal(jp[0].event, 'Retail Sales y/y'); assert.equal(jp[0].actual, '2.2%'); assert.equal(jp[0].status, 'released'); assert.equal(jp[0].impact, 'low'); assert.equal(jp[0].prev, '3.7%'); assert.match(jp[0].prevNote, /3\.6%/); assert.equal(jp[0].z, -0.51); assert.deepEqual(jp[0].aka, ['Retail Sales']);
  assert.equal(ca.length, 2); assert.equal(ca.find(x => x.event === 'GDP m/m').label, 'GDP m/m'); assert.match(ca.find(x => x.event === 'GDP').label, /first estimate for the following month/);
  assert.equal(out.find(x => x.country === 'US').noPrint, true);
  // different numbers under the same words are never folded
  assert.equal(EC.settleRows([r({ event: 'CPI', country: 'CH', actual: '1.4%' }), r({ event: 'CPI m/m', country: 'CH', actual: '-0.3%' })], now).length, 2);
}
console.log('core event-calendar: ok');
// 25 Dec 2026 review: previous values from a stale name, the flash CPI rated as the final one, and the documents and surveys the lists lack
{
  const { previousOf, buildRows } = EC, now = Date.parse('2026-12-25T08:00:00Z'), h = (country, event, t, actual, impact = 'high', src) => ({ country, event, ms: Date.parse(t), actual, impact, ...(src ? { src } : {}) });
  const H = [h('EU', 'Prelim Flash GDP q/q', '2020-04-30T09:00Z', '-3.8%'), h('EU', 'Flash GDP q/q', '2026-11-13T10:00Z', '0.4%'), h('EU', 'Flash GDP y/y', '2026-11-13T10:00Z', '1.3%'), h('EU', 'German Prelim GDP q/q', '2026-11-20T10:00Z', '9%'),
    h('US', 'Advance GDP q/q', '2026-10-29T12:30Z', '3.4%'), h('US', 'Final GDP q/q', '2026-12-23T13:30Z', '4.3%'), h('GB', 'Average Earnings Index 3m/y', '2025-06-10T06:00Z', '5.3%'), h('GB', 'Average Earnings Index +Bonus', '2026-12-15T07:00Z', '3.3%'),
    h('JP', 'National Core CPI y/y', '2025-03-20T23:30Z', '3.0%'), h('JP', 'National Core CPI', '2026-12-17T23:30Z', '2.6%'), h('NZ', 'CPI q/q', '2026-07-20T22:45Z', '1.5%'), h('CA', 'Retail Sales m/m', '2025-06-20T12:30Z', '0.3%'), h('CA', 'Retail Sales', '2026-12-18T13:30Z', '-1.0%'),
    h('CA', 'CPI m/m', '2026-11-16T13:30Z', '-0.6%'), h('CA', 'CPI', '2026-12-14T13:30Z', '2.4%'),
    h('EU', 'CPI Flash Estimate y/y', '2026-12-01T10:00Z', '3.7%'), h('US', 'ISM Manufacturing PMI', '2026-12-01T15:00Z', '55.4', 'medium')];
  const p = (c, e) => previousOf(e, c, H, now);
  assert.equal(p('EU', 'Prelim Flash GDP q/q'), '0.4%'); assert.equal(p('US', 'Advance GDP q/q'), '4.3%'); assert.equal(p('GB', 'Average Earnings Index 3m/y'), '3.3%');
  assert.equal(p('JP', 'National Core CPI y/y'), '2.6%'); assert.equal(p('CA', 'Retail Sales m/m'), '-1.0%');
  assert.equal(p('NZ', 'CPI q/q'), null);        // a quarter is missing from the store: blank, not a quarter-old figure
  assert.equal(p('CA', 'CPI m/m'), '-0.6%');     // an unnamed period that can only be the yearly rate is not taken
  const { cbDocuments, ismDates } = await import('../calendarAhead.js'), win = { from: now, to: now + 35 * 864e5 }, ms = Date.parse('2027-01-06T10:00:00Z');
  const rows = buildRows({ eco: [{ country: 'EU', event: 'CPI', impact: 'low', ms, source: 'nasdaq', ratedAs: 'Final CPI y/y', prev: '3.7%', estimate: '3.5%' }], history: H, official: [{ country: 'EU', event: 'CPI Flash Estimate y/y', impact: 'medium', ms, source: 'official' }], documents: cbDocuments(win), rules: ismDates(win) }, now);
  const get = re => rows.filter(r => re.test(r.event));
  const cpi = get(/cpi/i); assert.equal(cpi.length, 1); assert.equal(cpi[0].event, 'CPI Flash Estimate y/y'); assert.equal(cpi[0].impact, 'high'); assert.equal(cpi[0].estimate, '3.5%'); assert.equal(cpi[0].prev, '3.7%');
  assert.equal(get(/FOMC/)[0].at, '2026-12-30T19:00:00.000Z'); assert.equal(get(/FOMC/)[0].tier, 1); assert.equal(get(/SNB Summary/)[0].at, '2027-01-07T08:30:00.000Z');
  assert.deepEqual(get(/ISM/).map(r => [r.at.slice(0, 10), r.certainty, r.prev]), [['2027-01-04', 'expected', '55.4'], ['2027-01-06', 'expected', null]]);
  assert.equal(EC.nextOf(rows, now).event, 'FOMC Meeting Minutes');
  const { shownZ } = await import('./surpriseZ.js');
  assert.equal(shownZ(0.45, -0.1, 'New Housing Price Index'), null); assert.equal(shownZ(-0.67, 0.1, 'Unemployment Rate'), -0.67); assert.equal(shownZ(-0.22, 0, 'Final GDP q/q'), 0); assert.equal(shownZ(1.2, 0.3, 'CPI m/m'), 1.2);
}

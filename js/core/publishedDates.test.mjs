// js/core/publishedDates.test.mjs: dates copied from the publishers' own schedules, and the weekly claims rule. Run: node js/core/publishedDates.test.mjs
import assert from 'node:assert/strict';
import { PUBLISHED, publishedAhead, claimsDates, capImpact } from './publishedDates.js';
import * as EC from './eventCalendar.js';
const now = Date.parse('2027-01-01T23:00:00Z'), iso = ms => new Date(ms).toISOString().slice(0, 16), rows = publishedAhead(now), find = (c, e) => rows.filter(r => r.country === c && r.event === e).map(r => iso(r.ms));
// every entry names its publisher, its address and the day it was read; every date is real
for (const p of PUBLISHED) { assert.ok(p.who && /^https:\/\//.test(p.url) && /^\d{4}-\d{2}-\d{2}$/.test(p.read), p.events[0][0]); for (const d of p.dates) assert.equal(new Date(d + 'T12:00:00Z').toISOString().slice(0, 10), d); }
// clocks: Beijing, Tokyo, New York, Frankfurt
assert.deepEqual(find('CN', 'CPI y/y'), ['2027-01-09T01:30', '2027-02-16T01:30']); assert.deepEqual(find('CN', 'GDP q/y'), ['2027-01-18T02:00']);
assert.deepEqual(find('JP', 'Average Cash Earnings y/y'), ['2027-01-06T23:30']); assert.deepEqual(find('US', 'Beige Book'), ['2027-01-13T19:00']);
assert.equal(find('US', 'Prelim UoM Consumer Sentiment')[0], '2027-01-08T15:00'); assert.equal(find('EU', 'ECB Monetary Policy Meeting Accounts')[0], '2027-01-21T12:30'); assert.equal(find('EU', 'German Factory Orders m/m')[0], '2027-01-08T07:00');
// China is never rated high, whatever the store last said; its customs date is not claimed as confirmed
assert.ok(rows.filter(r => r.country === 'CN').every(r => r.maxImpact === 'medium')); assert.equal(capImpact('high', 'medium'), 'medium'); assert.equal(capImpact('low', 'medium'), 'low'); assert.equal(capImpact('high'), 'high');
const b = EC.buildRows({ official: rows, rules: claimsDates({ from: now, to: now + 35 * 864e5 }), history: [{ country: 'CN', event: 'CPI y/y', impact: 'high', ms: now - 20 * 864e5, actual: '0.4%' }, { country: 'US', event: 'Unemployment Claims', impact: 'low', ms: now - 864e5, actual: '188K' }] }, now);
const cn = b.find(r => r.country === 'CN' && r.event === 'CPI y/y'); assert.equal(cn.impact, 'medium'); assert.equal(cn.prev, '0.4%'); assert.match(cn.sourceLabel, /National Bureau of Statistics of China, read 2027-01-01/);
const tr = b.find(r => r.event === 'USD-Denominated Trade Balance'); assert.equal(tr.certainty, 'expected'); assert.match(tr.note, /China customs.*Give or take 2 days/); assert.ok(!/undefined/.test(tr.note));
// claims: each Thursday 08:30 New York, and the day before when Thursday is a holiday; the last print stands on the first only
const cl = b.filter(r => r.event === 'Unemployment Claims'); assert.deepEqual(cl.map(r => iso(r.ms)), ['2027-01-07T13:30', '2027-01-14T13:30', '2027-01-21T13:30', '2027-01-28T13:30', '2027-02-04T13:30']); assert.deepEqual(cl.map(r => r.prev ?? null), ['188K', null, null, null, null]); assert.match(cl[0].note, /weekly rule/);
assert.deepEqual(claimsDates({ from: Date.parse('2027-11-22T00:00:00Z'), to: Date.parse('2027-11-27T00:00:00Z') }).map(r => iso(r.ms)), ['2027-11-24T13:30']);
// a list's own row for the same release wins over ours
const w = EC.buildRows({ eco: [{ country: 'US', event: 'Unemployment Claims', impact: 'low', ms: Date.parse('2027-01-07T13:30:00Z'), estimate: '190K' }, { country: 'EU', event: 'German CPI', ratedAs: 'German Prelim CPI m/m', impact: 'high', ms: Date.parse('2027-01-05T13:00:00Z'), source: 'nasdaq' }], official: rows, rules: claimsDates({ from: now, to: now + 10 * 864e5 }) }, now);
assert.equal(w.filter(r => r.event === 'Unemployment Claims' && r.ms < Date.parse('2027-01-08T00:00:00Z')).length, 1); assert.equal(w.filter(r => r.country === 'EU' && /German.*CPI/.test(r.event) && r.ms < Date.parse('2027-01-06T00:00:00Z')).length, 1);
// what each economy has due in two weeks, and a place with nothing held
const two = EC.twoWeeksOf(b, now); assert.deepEqual(two.map(x => x.country), [...EC.COUNTRIES, 'CN']); assert.equal(two.find(x => x.country === 'AU').n, 0); assert.equal(two.find(x => x.country === 'JP').next.event, 'Average Cash Earnings y/y');
console.log('publishedDates.test.mjs: all checks passed');

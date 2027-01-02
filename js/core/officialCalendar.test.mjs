// js/core/officialCalendar.test.mjs: the offices' own schedules -> calendar rows. Fixtures are cut from the real replies of 2026-12-23. Run: node js/core/officialCalendar.test.mjs
import assert from 'node:assert/strict';
import * as OC from './officialCalendar.js';
import * as EC from './eventCalendar.js';
import { HOSTS } from './officialStats.js';

const now = Date.parse('2026-12-23T12:00:00Z'), src = id => OC.SOURCES.find(s => s.id === id), iso = r => r.map(x => `${x.event} ${new Date(x.ms).toISOString().slice(0, 16)}`);
const NZ = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTAMP;TZID=Pacific/Auckland:19700101T120000\r\nDTSTART;TZID=Pacific/Auckland:20270203T104500\r\nSUMMARY:Labour market statistics: December 2026 quarter\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;TZID=Pacific/Auckland:20270112T104500\r\nSUMMARY:Dwelling and household estimates: December 2026 quarter\r\nEND:VEVENT\r\nEND:VCALENDAR';
assert.deepEqual(iso(OC.rowsOf(src('statsnz'), OC.icsEvents(NZ), now)), ['Employment Change q/q 2027-02-02T21:45', 'Unemployment Rate 2027-02-02T21:45']);
const EU = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;VALUE=DATE:20270202\nSUMMARY:Flash estimate inflation euro area\nEND:VEVENT\nBEGIN:VEVENT\nDTSTART;VALUE=DATE:20270119\nSUMMARY:Inflation (HICP)\nEND:VEVENT';
assert.deepEqual(iso(OC.rowsOf(src('eurostat'), OC.icsEvents(EU), now)), ['CPI Flash Estimate y/y 2027-02-02T10:00', 'Core CPI Flash Estimate y/y 2027-02-02T10:00']);
const ABS = '<td id="release_calendar-x"><strong class="event-name"> Labour Force, Australia</strong> <span class="reference-period-value">December 2026</span> &nbsp;-&nbsp;<span class="event-date"><time datetime="2027-01-21T00:30:00Z" class="datetime">';
assert.deepEqual(iso(OC.rowsOf(src('abs'), OC.absEvents(ABS), now)), ['Employment Change 2027-01-21T00:30', 'Unemployment Rate 2027-01-21T00:30']);
// Japan: the year comes from the last date that carried one; a wrap from December to January moves it on
const row = c => `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`;
const JP = [['November, 2026', 'December 18, 2026', 'November', 'November 27, 2026'], ['December', 'January 22', 'December', 'December 25'], ['January, 2027', 'February 19', 'January', 'January 29']].map(row).join('');
assert.deepEqual(iso(OC.rowsOf(src('statjp-cpi'), OC.jpTable(JP, { 1: 'CPI Japan', 3: 'CPI Tokyo' }), now)).sort(), ['National Core CPI y/y 2027-01-21T23:30', 'National Core CPI y/y 2027-02-18T23:30', 'Tokyo Core CPI y/y 2026-12-24T23:30', 'Tokyo Core CPI y/y 2027-01-28T23:30']);
assert.deepEqual(OC.jpGdp('<td>Oct.-Dec. 2026 (The First Preliminary)</td><td>Monday, February 15, 2027</td>'), [{ title: 'GDP First', date: '2027-02-15' }]);
// the UK list holds the provisional and the time-series copies: neither is a second release
const ONS = { releases: [['UK Labour Market: January 2027', true], ['Labour market statistics time series: January 2027', true], ['UK Labour Market: May 2027', false]].map(([title, finalised]) => ({ description: { title, finalised, release_date: '2027-01-19T07:00:00.000Z' } })) };
assert.equal(OC.rowsOf(src('ons'), OC.onsEvents(ONS), now).length, 3);
assert.deepEqual(iso(OC.rowsOf(src('statcan'), OC.statcanEvents([{ date: '2027-01-08 00:00:01', title: 'Labour Force Survey' }]), now)), ['Employment Change 2027-01-08T13:30', 'Unemployment Rate 2027-01-08T13:30']);
assert.deepEqual(iso(OC.rowsOf(src('bea'), OC.beaEvents({ 'Gross Domestic Product': { release_dates: ['2027-01-28T13:30:00+00:00'] } }), now)), ['Advance GDP q/q 2027-01-28T13:30']);
{ const us = iso(OC.rowsOf(src('us-omb'), OC.usEvents(), now)); assert.ok(us.includes('Non-Farm Employment Change 2027-01-08T13:30')); assert.ok(us.includes('CPI m/m 2027-01-13T13:30')); assert.ok(us.includes('PPI m/m 2027-01-14T13:30')); assert.ok(us.includes('Retail Sales m/m 2027-01-15T13:30'));
  for (const by of Object.values(OC.US_YEARS)) for (const [k, d] of Object.entries(by)) assert.equal(d.length, 12, k);
  for (const e of OC.usEvents()) assert.ok(![0, 6].includes(new Date(e.date + 'T12:00:00Z').getUTCDay()), `${e.title} ${e.date} is a weekday`); }
// a page that is not the schedule is an error, never an empty schedule; a failed source keeps its last good rows
for (const f of [() => OC.icsEvents('<html>'), () => OC.absEvents('<html>'), () => OC.onsEvents({}), () => OC.jpGdp('<p>'), () => OC.jpTable('<p>', { 1: 'x' })]) assert.throws(f);
const held = { abs: { at: 1, rows: [{ country: 'AU', event: 'CPI y/y', ms: now + 9e8 }], error: null } }, by = await OC.refresh({ now, held, get: async () => { throw new Error('down'); } });
assert.equal(by.abs.rows.length, 1); assert.equal(by.abs.error, 'down'); assert.equal(by.ons.rows.length, 0);
// the store is read and written through the server's own kv (get / put); a save that fails still returns the dates
{
  const saved = {}, kv = { get: async k => saved[k] ?? null, put: async (k, v) => { saved[k] = v; } }, get = async u => (/statcan/.test(u) ? [{ date: '2027-01-08 00:00:01', title: 'Labour Force Survey' }] : Promise.reject(new Error('down')));
  OC._reset(); const a = await OC.officialCalendar({ kv, now, get }); const ca = r => r.rows.filter(x => x.country === 'CA').length; assert.equal(ca(a), 2); assert.ok(saved[OC.KV_KEY]);
  OC._reset(); const b = await OC.officialCalendar({ kv, now, get: async () => { throw new Error('down'); } }); assert.equal(ca(b), 2, 'after a restart the held dates are served at once');
  // an office that refused with nothing held is asked again after ten minutes, not an hour, and the offices that answered are left alone
  { OC._reset(); const asked = []; let up = false; const g = async u => { asked.push(u); return /statcan/.test(u) || up ? [{ date: '2027-01-08 00:00:01', title: 'Labour Force Survey' }] : Promise.reject(new Error('down')); };
    await OC.officialCalendar({ kv: null, now, get: g }); const n = asked.length; up = true; await OC.officialCalendar({ kv: null, now: now + 5 * 6e4, get: g }); assert.equal(asked.length, n); await OC.officialCalendar({ kv: null, now: now + 11 * 6e4, get: g }); await new Promise(r => setTimeout(r, 20)); assert.ok(asked.length > n); assert.ok(!asked.slice(n).some(u => /statcan/.test(u))); }
  OC._reset(); const c = await OC.officialCalendar({ kv: { get: async () => null, put: async () => { throw new Error('KV 500'); } }, now, get }); assert.equal(ca(c), 2);
  OC._reset();
}
assert.ok(['www.stats.govt.nz', 'www.stat.go.jp', 'www.esri.cao.go.jp', 'api.beta.ons.gov.uk', 'apps.bea.gov'].every(h => HOSTS.includes(h)));

// in the calendar: a list's own row wins; an estimate gives way to the published date; the release's own rating and last print are used
const at = s => Date.parse(s), official = [{ country: 'EU', event: 'CPI Flash Estimate y/y', impact: 'medium', ms: at('2027-01-06T10:00:00Z'), source: 'official', sourceName: 'Eurostat' }, { country: 'GB', event: 'Unemployment Rate', impact: 'high', ms: at('2027-01-19T07:00:00Z'), source: 'official', sourceName: 'ONS' }];
const history = ['2026-08-11', '2026-09-15', '2026-10-13', '2026-11-10', '2026-12-15'].map(d => ({ country: 'GB', event: 'Unemployment Rate', impact: 'medium', ms: at(d + 'T07:00:00Z'), actual: '5.1%', src: 'ff' }));
const rows = EC.buildRows({ eco: [{ country: 'EU', event: 'CPI', impact: 'medium', ms: at('2027-01-06T10:00:00Z') }], official, history }, now);
assert.equal(rows.filter(r => r.country === 'EU').length, 1);
const gb = rows.filter(r => r.country === 'GB' && r.ms < at('2027-01-25T00:00:00Z')); assert.equal(gb.length, 1);
assert.equal(gb[0].certainty, 'confirmed'); assert.equal(gb[0].impact, 'medium'); assert.equal(gb[0].prev, '5.1%'); assert.equal(gb[0].sourceLabel, 'ONS');
// the Swiss office's own printed date, 08:30 in Zurich, and gone once it has passed
{ const { swissAhead } = await import('./officialCalendar.js'), a = swissAhead(Date.parse('2027-01-01T12:00:00Z')); assert.equal(a.length, 1); assert.equal(new Date(a[0].ms).toISOString(), '2027-01-05T07:30:00.000Z'); assert.equal(a[0].country, 'CH'); assert.equal(swissAhead(Date.parse('2027-01-06T00:00:00Z')).length, 0); }
console.log('officialCalendar.test.mjs: all checks passed');

// the office's day wins over a forward list that holds the release on two days, or on the wrong one (US CPI, 12 and 13 Jan 2027)
{ const n0 = Date.parse('2027-01-02T02:00:00Z'), T = d => Date.parse(d + 'T13:30:00Z'), nas = (event, d, x = {}) => ({ country: 'US', event, impact: 'high', ms: T(d), source: 'nasdaq', ...x }), off = ['CPI m/m', 'Core CPI m/m'].map(event => ({ country: 'US', event, impact: 'high', ms: T('2027-01-13'), source: 'official' }));
  const days = eco => EC.buildRows({ eco, official: off }, n0).filter(r => /CPI/.test(r.event)).map(r => r.event + ' ' + r.at.slice(0, 10)).sort();
  assert.deepEqual(days(['2027-01-12', '2027-01-13'].flatMap(d => [nas('CPI m/m', d), nas('Core CPI m/m', d), nas('Core CPI y/y', d)])), ['CPI m/m 2027-01-13', 'Core CPI m/m 2027-01-13', 'Core CPI y/y 2027-01-13']);
  const moved = EC.buildRows({ eco: [nas('CPI m/m', '2027-01-12', { estimate: '0.3%' })], official: off }, n0).filter(r => r.event === 'CPI m/m'); assert.equal(moved.length, 1); assert.equal(moved[0].at, '2027-01-13T13:30:00.000Z'); assert.equal(moved[0].estimate, '0.3%');
  assert.deepEqual(days([nas('CPI m/m', '2027-01-05')]).filter(x => /^CPI/.test(x)), ['CPI m/m 2027-01-05', 'CPI m/m 2027-01-13']);   // eight days off is not the same release
}

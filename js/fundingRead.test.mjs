import assert from 'node:assert/strict';
import { pctile, valueDaysAgo, diffSeries, buildFundingRead, fundingLine, ord, toPoints } from './fundingRead.js';

assert.equal(pctile([1, 2, 3, 4], 3), 75);
assert.equal(pctile([], 1), null);
assert.equal(ord(1), '1st'); assert.equal(ord(73), '73rd'); assert.equal(ord(11), '11th'); assert.equal(ord(22), '22nd');
const pts = [{ date: '2026-09-01', value: 1 }, { date: '2026-09-20', value: 2 }, { date: '2026-10-14', value: 3 }];
assert.deepEqual(valueDaysAgo(pts, 28), { date: '2026-09-01', value: 1 });          // latest on or before 2026-09-16
assert.deepEqual(diffSeries([{ date: 'a', value: 3.9 }, { date: 'b', value: 4 }], [{ date: 'a', value: 3.85 }], 100).map(p => Math.round(p.value)), [5]);
assert.deepEqual(toPoints(new Map([['2026-01-02', 2], ['2026-01-01', 1]])).map(p => p.value), [1, 2]);

const wk = (n, f) => Array.from({ length: n }, (_, i) => ({ date: new Date(Date.UTC(2020, 0, 1) + i * 7 * 86400e3).toISOString().slice(0, 10), value: f(i) }));
const read = buildFundingRead({
  swaplines: wk(200, i => (i === 199 ? 12 : 0.1)),                 // a draw: stress
  sofr: wk(200, () => 4.0), iorb: wk(200, () => 3.9),               // +10bp: tight
  rrp: wk(200, i => (i > 190 ? 10 : 500)),                          // buffer gone
  reserves: wk(200, i => 3000 + i),
  ustLev: wk(200, i => -100 - i * 3),                               // short growing to a record
  custodyUst: wk(200, i => 3000 - (i > 195 ? 60 : 0)),              // selling
});
const st = Object.fromEntries(read.items.map(i => [i.id, i.state]));
assert.equal(st.swaplines, 'stress');
assert.equal(st.sofrIorb, 'tight');
assert.equal(st.rrp, 'buffer gone');
assert.equal(st.basisTrade, 'record short');
assert.equal(st.custodyUst, 'selling');
assert.ok(read.flags.includes('swaplines') && read.flags.includes('basisTrade'));
// Structural states are descriptions; they flag only in the first 4 weeks after they begin.
assert.ok(!read.flags.includes('rrp'), 'RRP under $50bn for 9 weeks is not a flag');
const fresh = buildFundingRead({ rrp: wk(200, i => (i > 197 ? 10 : 500)), sofrVol: wk(200, i => 1000 + i * 10) });
assert.ok(fresh.flags.includes('rrp'), 'RRP just fell under $50bn: flag');
assert.equal(fresh.items.find(i => i.id === 'sofrVol').state, 'record');
assert.ok(!fresh.flags.includes('sofrVol'), 'SOFR volume at the top of a trending series is not a flag');
const jump = buildFundingRead({ sofrVol: wk(200, i => (i > 197 ? 5000 : 1006 - (i % 7))) });
assert.ok(jump.flags.includes('sofrVol'), 'SOFR volume newly at a record: flag');
assert.match(read.items.find(i => i.id === 'sofrIorb').text, /mostly calendar/);
// Reserves: ranked against 5 years, so a level near the 5-year low reads "low" even with pre-2019 history far below it.
const resv = buildFundingRead({ reserves: [...wk(500, i => (i < 200 ? 50 : 3000 + (i % 50) * 10)), ...wk(1, () => 1).map(() => ({ date: '2029-08-01', value: 2900 }))] });
const rsItem = resv.items.find(i => i.id === 'reserves');
assert.equal(rsItem.state, 'low'); assert.ok(resv.flags.includes('reserves'));
assert.ok(rsItem.stat.since >= '2024-08-01', rsItem.stat.since);
// 2026-12-29: swap lines use the site's one small-balance rounding (0.35, not 0.3), so $12.0bn reads $12bn
assert.match(fundingLine(read), /^Funding & leverage: swap lines \$12bn \(stress\).*Context, untested as a forecast\.$/);
// the plumbing read rides on the line before the context note (2026-12-19), so no reader of the line gets the cushion numbers without the flow
assert.match(fundingLine({ ...read, plumbing: { line: 'Plumbing: reserves flat; Fed adding.' } }), /4w\. Plumbing: reserves flat; Fed adding\. Context, untested as a forecast\.$/);
assert.doesNotMatch(fundingLine({ ...read, plumbing: null }), /Plumbing/);
assert.equal(fundingLine({ items: [] }), null);
// ── the plumbing read (2026-12-18) ──
import { fundingCalendar, fundingCalendarSays, buildPlumbingRead } from './fundingRead.js';
assert.equal(fundingCalendar('2026-11-27'), 'month-end');            // Fri: one of Nov's last two weekdays
assert.equal(fundingCalendarSays('2026-12-01'), 'month-turn'); assert.equal(fundingCalendarSays('2026-11-30'), 'month-end'); assert.equal(fundingCalendarSays('2027-01-04'), 'year-turn');
assert.equal(fundingCalendar('2026-12-01'), 'month-end');            // first weekday of Dec: November's turn
assert.equal(fundingCalendar('2026-12-31'), 'year-end');
assert.equal(fundingCalendar('2027-01-04'), 'year-end');             // first weekday of the new year
assert.equal(fundingCalendar('2026-09-30'), 'quarter-end');
assert.equal(fundingCalendar('2026-12-16'), 'mid-month tax and settlement date');
assert.equal(fundingCalendar('2026-12-09'), null);
assert.equal(fundingCalendar('nope'), null);
{
  const days = n => { const out = []; for (let t = Date.UTC(2026, 6, 1); out.length < n; t += 86400e3) { const d = new Date(t); if (d.getUTCDay() % 6) out.push(d.toISOString().slice(0, 10)); } return out; };
  const D = days(130), last = D.at(-1);
  const daily = f => D.map((date, i) => ({ date, value: f(i, date) }));
  const weekly = f => D.filter((_, i) => i % 5 === 0).map((date, i) => ({ date, value: f(i) }));
  const ser = {
    reserves: weekly(i => 2900 + i * 10),                 // +40bn/4w -> flat (under 50)
    rrp: daily(i => (i < 20 ? 300 : 0.5)),                 // used up since late Jul
    fedBills: weekly(i => 500 + i * 5), tga: weekly(i => 900 - i * 10),
    sofr: daily((i, d) => (fundingCalendar(d) ? 4.20 : 4.14)), iorb: daily(() => 4.15),   // above the floor only on calendar dates
    srf: daily((i, d) => (fundingCalendar(d) === 'month-end' ? 20 : 0)),
    swaplines: weekly(() => 0.1),
  };
  const r = buildPlumbingRead(ser, { basis: { state: 'dollars dear', rows: [{ ccy: 'EUR', basis: 3 }, { ccy: 'JPY', basis: -35 }] } });
  const st = Object.fromEntries(r.steps.map(s => [s.id, s.state]));
  assert.deepEqual(r.steps.map(s => s.n), [1, 2, 3, 4, 5]);
  assert.equal(st.amount, 'flat'); assert.match(r.steps[0].text, /all but empty: under \$50bn since Jul 2026/);   // 2026-12-29: "holds $0.85bn, used up" read as a contradiction
  assert.equal(st.fed, 'adding'); assert.match(r.steps[1].text, /adds to reserves/);
  assert.equal(st.through, fundingCalendar(last) || D.slice(-10).some(fundingCalendar) ? 'at the floor' : 'flowing');
  assert.match(r.steps[2].text, /3bp or more above on an ordinary day: 0/);
  assert.equal(st.tap, 'used on calendar dates');
  assert.equal(st.offshore, 'dear'); assert.match(r.steps[4].text, /most negative, JPY/);
  assert.ok(r.steps.every(s => s.teach && s.question));
  assert.match(r.evidence, /too small to tell/); assert.doesNotMatch(r.evidence, /31%/);
  // an ordinary-day spike makes step 3 tight and is a change against a week ago
  const ord2 = { ...ser, sofr: daily((i, d) => (i >= 127 && !fundingCalendar(d) ? 4.25 : 4.10)) };
  const r2 = buildPlumbingRead(ord2);
  const th = r2.steps.find(s => s.id === 'through');
  assert.ok(['tight', 'firm'].includes(th.state), th.state); assert.equal(th.prev, 'flowing'); assert.ok(r2.changed.includes('through'));
  // the funding read carries it
  assert.ok(buildFundingRead(ser).plumbing.steps.length >= 4);
  assert.equal(buildPlumbingRead({}), null);
}
console.log('fundingRead: all passed');
{
  // the emergency tap is a row of the table, and never a flag
  const d = Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10), value: i === 29 ? 20 : 0 })), x = buildFundingRead({ srf: d }); const s = x.items.find(i => i.id === 'srf');
  assert.equal(s.state, 'in use'); assert.equal(x.flags.includes('srf'), false);
}

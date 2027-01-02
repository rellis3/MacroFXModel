// node js/core/publisherDates.test.mjs
import assert from 'node:assert/strict';
import { openOn, gradeSeries, gradeAll, seriesRows } from './publisherDates.js';
const at = s => Date.parse(`${s}T09:00:00Z`), g = (cal, date, now, x = {}) => gradeSeries({ id: 'x', cal, lag: 1, date, ...x }, at(now));
// the calendars
for (const [c, d, open] of [['JP', '2026-12-28', true], ['JP', '2026-12-29', false], ['JP', '2026-12-31', false], ['JP', '2027-01-01', false], ['JP', '2027-01-04', true], ['JP', '2026-09-22', false], ['JP', '2026-05-06', false], ['UK', '2026-12-28', false], ['UK', '2026-12-29', true], ['EU', '2026-12-28', true], ['US', '2026-12-31', true], ['US', '2027-01-01', false], ['US', '2026-11-11', false],
  ['AU', '2026-12-28', false], ['CA', '2027-01-01', false], ['CH', '2026-12-26', false]]) assert.equal(openOn(c, d), open, `${c} ${d}`);
// THE TEST CASE: Japan's curve to 25 December, read on 2 January. The ministry has been shut since the 29th, so it has missed nothing, and the next figure is due on the 4th
const jp = g('JP', '2026-12-25', '2027-01-02'); assert.deepEqual([jp.state, jp.behind, jp.due], ['shut', 0, '2027-01-04']); assert.equal(jp.age, 5);
// once it is back at work and prints nothing, it is late, then silent
assert.equal(g('JP', '2026-12-25', '2027-01-06').state, 'late'); assert.equal(g('JP', '2026-12-25', '2027-01-09').state, 'silent');
// the same gap at an office that was open is the publisher's silence
const uk = g('UK', '2026-12-17', '2027-01-02'); assert.equal(uk.state, 'silent'); assert.equal(uk.behind, 7); assert.equal(uk.due, '2027-01-04');
assert.equal(g('US', '2026-12-31', '2027-01-02', { lag: 0 }).state, 'current'); assert.equal(g('US', '2026-12-30', '2027-01-02').state, 'current'); assert.equal(g('EU', '2026-12-30', '2027-01-02').state, 'current'); assert.equal(g('EU', '2026-12-29', '2027-01-02').state, 'late');
// a weekend is not lateness, and a weekly release is judged by the week
assert.equal(g('US', '2027-01-07', '2027-01-10').state, 'current'); assert.equal(g('US', '2026-12-24', '2027-01-02', { week: true }).state, 'current'); assert.equal(g('US', '2026-12-11', '2027-01-02', { week: true }).state, 'silent');
assert.equal(gradeSeries({ id: 'x', cal: 'US', date: null }, at('2027-01-02')).state, 'unknown');
// the rows read the oldest leg of a country, not the newest copy
const rows = seriesRows({ y2: { data: { ccys: { USD: { date: '2026-12-31' }, GBP: { date: '2026-12-17' }, JPY: { date: '2026-12-25' } } } }, iy: { series: { jp10y: [{ date: '2026-12-28' }], gb10y: [{ date: '2026-12-29' }] } }, jgb: { asOf: '2026-12-25' } });
assert.deepEqual(rows.map(r => [r.id, r.date]), [['us', '2026-12-31'], ['uk', '2026-12-17'], ['jp', '2026-12-25']]); assert.deepEqual(gradeAll(rows, at('2027-01-02')).map(r => r.id), ['uk', 'jp', 'us']); assert.deepEqual(seriesRows(), []);
console.log('publisher dates: ok');

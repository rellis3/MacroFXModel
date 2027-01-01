import test from 'node:test'; import assert from 'node:assert/strict';
import { weekDays, weekStripHtml, sizeOf, timesOf } from './weekStrip.js';
const now = Date.parse('2027-01-01T10:00:00Z'), home = (pair, m, o, n = 100) => ({ pair, ord30: o, all: { n, m30: [m, 1, 2] } }), r = (at, country, event, impact, h, x = {}) => ({ key: at + event, ms: Date.parse(at), country, event, impact, home: h, status: 'upcoming', ...x });
const rows = [r('2027-01-08T13:30:00Z', 'US', 'Nonfarm Payrolls', 'high', null), r('2027-01-08T13:30:00Z', 'US', 'Unemployment Rate', 'high', home('EURUSD', 18, 4.5)), r('2027-01-08T13:30:00Z', 'CA', 'Employment Change', 'high', home('USDCAD', 20, 5)), r('2027-01-05T15:00:00Z', 'US', 'JOLTS Job Openings', 'medium', home('EURUSD', 6, 5)), r('2027-01-06T10:00:00Z', 'EU', 'CPI y/y', 'high', home('EURUSD', 9, 3, 4)), r('2027-01-07T10:00:00Z', 'EU', 'Minor', 'low', null), r('2027-01-02T10:00:00Z', 'US', 'Weekend', 'high', null), r('2027-01-04T10:00:00Z', 'US', 'Bank Holiday', 'holiday', null, { kind: 'holiday' })];
test('weekdays only, one circle a minute and place, and today is left out when it has nothing to come', () => {
  const d = weekDays(rows, now); assert.deepEqual(d.map(x => x.d), ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11', '2027-01-12', '2027-01-13']);
  const fri = d[4].items; assert.equal(fri.length, 2); assert.equal(fri[0].name, 'Jobs report'); assert.equal(fri[0].more, 1); assert.ok(Math.abs(fri[0].x - 4) < 1e-9); assert.equal(weekDays([r("2027-01-06T13:15:00Z", "US", "ADP Nonfarm Employment Change", "high", null)], now)[2].items[0].name, "Private jobs count (ADP)"); assert.equal(d[3].items.length, 0); assert.equal(d[0].items.length, 0);
});
test('the area follows the move; too few past releases is a ring, never a size', () => {
  assert.equal(sizeOf(4) ** 2 / sizeOf(1) ** 2, 4); assert.equal(timesOf(rows[4]), null); const h = weekStripHtml(rows, now); assert.match(h, /class="none"/); assert.match(h, /about 4 times usual/); assert.match(h, /no more than usual/); assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal(weekStripHtml([], now), '');
});

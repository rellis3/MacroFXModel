import test from 'node:test';
import assert from 'node:assert/strict';
import { newestBarIsNextSession, dayFromHours, restoreFinishedDay } from './yahooFuturesDay.js';

const at = s => Date.parse(s);
const DAYS = [{ date: '2026-12-28', open: 28230, high: 28283, low: 27861, close: 28184.75 }, { date: '2026-12-29', open: 28001, high: 28022, low: 27977, close: 27988 }];
// 18:00 New York on the 28th (23:00 UTC) to 17:00 on the 29th, then the reopen
const HOURS = Array.from({ length: 23 }, (_, i) => ({ t: at('2026-12-28T23:00:00Z') + i * 3600e3, open: 28200, high: i === 8 ? 28262.25 : 28210, low: i === 20 ? 27962.75 : 28100, close: 28009.5 }));
HOURS.push({ t: at('2026-12-29T23:00:00Z'), open: 28001, high: 29999, low: 1000, close: 27988 });

test('the finished day comes back after the evening reopen, without the new session in it', () => {
  const now = at('2026-12-29T23:46:00Z');
  assert.equal(newestBarIsNextSession(DAYS, now), true);
  const out = restoreFinishedDay(DAYS, now, HOURS);
  assert.equal(out.length, 2);
  assert.deepEqual([out[1].high, out[1].low, out[1].close, out[1].date], [28262.25, 27962.75, 28009.5, '2026-12-29']);
});
test('no hourly bars: the false day is left out, never kept', () => {
  assert.deepEqual(restoreFinishedDay(DAYS, at('2026-12-29T23:46:00Z'), []).map(b => b.date), ['2026-12-28']);
});
test('untouched in the hour after the close, in the day, after midnight New York, and on a Friday night', () => {
  for (const t of ['2026-12-29T22:30:00Z', '2026-12-29T15:00:00Z', '2026-12-30T05:10:00Z']) assert.equal(restoreFinishedDay(DAYS, at(t), HOURS), DAYS);
  assert.equal(newestBarIsNextSession([{ date: '2026-12-18' }], at('2026-12-19T00:30:00Z')), false);
});
test('a Sunday-evening bar filed under Sunday is dropped', () => {
  assert.deepEqual(restoreFinishedDay([DAYS[0], { ...DAYS[1], date: '2027-01-03' }], at('2027-01-04T00:30:00Z'), HOURS).map(b => b.date), ['2026-12-28']);
});
test('summer time: 18:00 New York is 22:00 UTC', () => {
  assert.equal(newestBarIsNextSession([{ date: '2026-07-14' }], at('2026-07-14T22:05:00Z')), true);
  assert.equal(newestBarIsNextSession([{ date: '2026-07-14' }], at('2026-07-14T21:30:00Z')), false);
});
test('too few hours is no day', () => assert.equal(dayFromHours(HOURS.slice(0, 5), '2026-12-29'), null));

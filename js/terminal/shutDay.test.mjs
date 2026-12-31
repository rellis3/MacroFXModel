import test from 'node:test'; import assert from 'node:assert/strict';
import { lastDay, pricesToday, dayWords } from './shutDay.js';
const M = { EURUSD: { chgPct: -0.5 } }, eve = Date.parse('2026-12-31T22:13:00Z'), next = Date.parse('2027-01-01T09:00:00Z'), shut = { open: false, date: '2026-12-31', markets: M };
test('shut on the evening of the session it is still today; from the next day it is the weekday', () => {
  assert.equal(lastDay(shut, eve), null); assert.equal(pricesToday(shut, eve), true); assert.equal(lastDay(shut, next), 'Thursday'); assert.equal(pricesToday(shut, next), false);
  assert.equal(lastDay({ ...shut, open: true }, next), null); assert.equal(pricesToday({ open: false, date: null, markets: {} }, eve), false); assert.equal(lastDay(null), null);
});
test('the words name the day, and leave tags, quoted headlines and a release due today alone', () => {
  assert.equal(dayWords('<b class="today">The dollar is strong today</b>, because US yields are up today. Today neither side is winning.', shut, next), '<b class="today">The dollar is strong on Thursday</b>, because US yields are up on Thursday. On Thursday neither side is winning.');
  assert.equal(dayWords('The next big release is today at 13:30: US jobs. \u201CStocks fall today\u201D. today\'s yields', shut, next), 'The next big release is today at 13:30: US jobs. \u201CStocks fall today\u201D. Thursday\u2019s yields');
  assert.equal(dayWords('strong today', shut, eve), 'strong today');
});

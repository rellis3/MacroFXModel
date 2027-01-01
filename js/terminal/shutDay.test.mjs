import test from 'node:test'; import assert from 'node:assert/strict';
import { lastDay, pricesToday, dayWords } from './shutDay.js';
const M = { EURUSD: { chgPct: -0.5 } }, eve = Date.parse('2026-12-31T22:13:00Z'), next = Date.parse('2027-01-01T09:00:00Z'), shut = { open: false, date: '2026-12-31', markets: M };
test('shut on the evening of the session it is still today; from the next day it is the weekday', () => {
  assert.equal(lastDay(shut, eve), null); assert.equal(pricesToday(shut, eve), true); assert.equal(lastDay(shut, next), 'Thursday'); assert.equal(pricesToday(shut, next), false);
  assert.equal(lastDay({ ...shut, open: true }, next), null); assert.equal(pricesToday({ open: false, date: null, markets: {} }, eve), false); assert.equal(lastDay(null), null);
});
test('the words name the day, and leave tags, quoted headlines and a release due today alone', () => {
  assert.equal(dayWords('<b class="today">The dollar is strong today</b>, because US yields are up today. Today neither side is winning.', shut, next), '<b class="today">The dollar was strong on Thursday</b>, because US yields were up on Thursday. On Thursday neither side was winning.');
  assert.equal(dayWords('The next big release is today at 13:30: US jobs. \u201CStocks fall today\u201D. today&#39;s yields', shut, next), 'The next big release is today at 13:30: US jobs. \u201CStocks fall today\u201D. Thursday\u2019s yields');
  assert.equal(dayWords('strong today', shut, eve), 'strong today');
});
test('the reason beside a last-session move keeps that session\'s headline after midnight, and its yields', async () => {
  const { sessionNow } = await import('./shutDay.js'), { why } = await import('./worldStoryCore.js'), { inputsFrom } = await import('./storyData.js'), { lastMoves } = await import('../bondFutures.js');
  const news = [{ title: 'Dollar climbs as Fed hike bets grow', ms: Date.parse('2026-12-31T17:19:00Z'), tier: 1, source: 'Reuters' }], o = { today: 2.1, week: 2, live: shut, news };
  assert.equal(sessionNow(shut, eve), eve); assert.equal(why('USD', { ...o, now: eve }).heads.length, 1); assert.deepEqual(why('USD', { ...o, now: next }).heads, why('USD', { ...o, now: eve }).heads);
  const last = { day: '2026-12-31', today: { ZT: { bp: 12, at: eve } } };
  assert.equal(inputsFrom({ live: shut, bonds: { ok: true, today: {}, last } }, next).bonds.today.ZT.bp, 12); assert.deepEqual(inputsFrom({ live: { ...shut, date: '2026-12-30' }, bonds: { ok: true, today: {}, last } }, next).bonds.today, {});
  const t = Date.parse('2026-12-30T21:45:00Z') / 1000, b = [[t, 1, 1, 1, 103], [t + 86400, 1, 1, 1, 102.8]], m = lastMoves({ roots: { ZT: { bars: b } } }); assert.equal(m.day, '2026-12-31'); assert.ok(m.today.ZT.bp > 0); assert.equal(lastMoves(null), null);
});
test('a last-session sentence reads in the past', () => {
  assert.equal(dayWords('Copper is up 9.5% today on news of a tax. Today the dollar is up and US shares are down, as usual, but the yen has hardly moved.', shut, next), 'Copper was up 9.5% on Thursday on news of a tax. On Thursday the dollar was up and US shares were down, as usual, but the yen hardly moved.');
});

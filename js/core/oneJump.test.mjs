import test from 'node:test'; import assert from 'node:assert/strict';
import { oneJumpOf, jumpSay, jumpDay } from './oneJump.js';
import { changeStats } from './ratesRead.js';
import { why } from '../terminal/worldStoryCore.js';
import { howItFits, displayFacts, plainWhy } from '../terminal/todayPlain.js';
const now = Date.parse('2027-01-02T08:00:00Z');
test('a month that is one day\'s jump is said once: 31 Dec 2026, +15 on the day of +12 in the month', () => {
  const j = oneJumpOf({ d1: { bp: 15, toDate: '2026-12-31' }, d20: { bp: 12 } }); assert.deepEqual(j, { bp: 15, date: '2026-12-31', rest: -3, word: 'flat' }); assert.equal(jumpSay(j, now), 'flat for the month until Thursday\u2019s 0.15-point jump');
  assert.equal(jumpDay('2026-12-31', now + 9 * 864e5), '31 Dec');
});
test('a drift, a small step, or a jump the other way is not one', () => {
  for (const c of [{ d1: { bp: 3, toDate: '2026-12-31' }, d20: { bp: 24 } }, { d1: { bp: 9, toDate: '2026-12-31' }, d20: { bp: 30 } }, { d1: { bp: -9, toDate: '2026-12-31' }, d20: { bp: 12 } }, { d20: { bp: 12 } }, null]) assert.equal(oneJumpOf(c), null);
});
test('the jump is still found once newer days have printed: rates-read carries the largest step of the window', () => {
  const s = Array.from({ length: 30 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, v: 480 + (i % 2 ? 0.5 : 0) + (i >= 25 ? 15 : 0) })), d20 = changeStats(s, 20, { maxSpanD: 40 }); assert.equal(d20.big.date, '2026-12-26'); assert.equal(oneJumpOf({ d1: { bp: 0.5, toDate: '2026-12-30' }, d20 }).date, '2026-12-26');
  assert.equal(changeStats(s, 1).big, undefined);
});
test('the story says it once: the same words with and without the bond feed, and a jump of an earlier day is never called today\'s', () => {
  const rr = { data: { ccys: { USD: { y2: { ageBd: 1, chg: { d1: { bp: 15, toDate: '2026-12-31' }, d5: { bp: 12 }, d20: { bp: 12 } } } } } } }, w = why('USD', { today: 2.1, week: 2.5, rr, now }), f = w.facts.find(x => x.k === 'rates'); assert.equal(f.text, 'US 2-year yields were flat for the month until Thursday\u2019s 0.15-point jump'); assert.equal(f.side, 1, 'the side the frozen macro bias counts is not touched'); assert.match(plainWhy(w), /US yields were flat for a month, then jumped on Thursday/);
  const two = { ...w, facts: [...w.facts, { k: 'bonds', side: 1, bp: 15, text: 'US 2-year yields have risen about 0.15 points today' }] }; assert.equal(displayFacts(two).filter(x => x.side && /rates|bonds/.test(x.k)).length, 1);
  const v = { ok: true, ccys: [{ ccy: 'USD', score: 2.1 }] }; assert.match(howItFits(v, { rr, now, live: { date: '2026-12-31', markets: {} } }), /yields are up sharply today/); assert.match(howItFits(v, { rr, now, live: { date: '2027-01-04', markets: {} } }), /yields jumped on Thursday after a flat month/); assert.doesNotMatch(howItFits(v, { rr, now, live: { markets: {} } }), /risen this past month/);
});

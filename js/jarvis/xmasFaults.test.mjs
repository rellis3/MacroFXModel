// node --test js/jarvis/xmasFaults.test.mjs: the faults found by hand on Christmas Day 2026, each held here so it cannot come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contradictions, correctText, ivrvFacts, coreFacts, factsPrompt } from './helixConsistency.js';
import { checkPage, checkCot, wrongWeekday, aheadInThePast } from './publishedCheck.js';
import { optionsBlock } from './helixLetterData.js';
import { weekendWords } from '../terminal/weekProgrammeCore.js';
import { dayScript } from '../terminal/dayAheadCore.js';
import { cotCacheIsStale, releaseAt } from '../cotFreshness.js';

const daily = { days: { '2026-12-24': { setup: { rows: [{ sym: 'USDJPY', iv: 9, ivrv: 9 }] } }, '2026-12-25': { setup: { rows: [{ sym: 'USDJPY', iv: 6.31, ratio: 1.472, ivrv: 1.606, rich: true }, { sym: 'EURUSD', iv: 6.22, ratio: 1.059, ivrv: 0.913, rich: false }] } } } };
const F = { flips: { NQ: 27529.3, SPX500: 7317.3, USDJPY: 161.726 }, ivrv: ivrvFacts(daily) }, kinds = s => contradictions(s, F).map(x => `${x.kind}:${x.market ?? ''}`);

test('a gamma flip is checked however it is said, each against its own market', () => {
  assert.deepEqual(kinds('Dealers are modelled long gamma on the S&P 500 at 7,317.0, with the sign flipping at 7,317.3, and long gamma on the Nasdaq 100 at 27,987.2, flipping at 27,347.5.'), ['flip:NQ']);
  assert.deepEqual(kinds('Dealers are modelled long gamma on the S&P 500 at 7,431.3, with the sign flipping at 7,269.7.'), ['flip:SPX500']);
  assert.deepEqual(kinds('Dealers are long gamma on the Nasdaq; the sign changes at 27,347.5.'), ['flip:NQ']);
  for (const s of ['Dealers are modelled long gamma on the S&P 500 at 7,431.3, with the sign flipping at 7,317.3, and long gamma on the Nasdaq 100 at 27,987.2, flipping at 27,529.3.',
    'In Nasdaq options, spot is 27,987, which is 1.6% above the gamma flip at 27,529, in the zone where dealers are modelled long gamma.', 'Dealers are long gamma on the Nasdaq, and the sign flipped 3 times.']) assert.deepEqual(kinds(s), [], s);
});
test('"times realised" is the desk\'s one ratio, corrected in place; the Letter\'s table shows the same', () => {
  const s = 'USDJPY implied vol sits at 1.472 times realised, the richest reading in the FX set.';
  assert.deepEqual(kinds(s), ['ivrv:USDJPY']); assert.equal(correctText(s, F).text, 'USDJPY implied vol sits at 1.61 times realised, the richest reading in the FX set.');
  assert.deepEqual(kinds('USDJPY implied vol sits at 1.61 times realised.'), []); assert.equal(F.ivrv.asOf, '2026-12-25');
  const O = optionsBlock({ data: { markets: { 'USD/JPY': { atmIV: 5.2 }, SPX500_USD: { atmIV: 9.4 } } } }, { rows: ['USDJPY', 'SPX500'].map(key => ({ key, spark: Array(20).fill(0.5) })) }, k => k, F.ivrv);
  const j = O.rows.find(x => x.key === 'USDJPY'); assert.deepEqual([j.ratio, j.label, j.own], [1.61, 'dear', undefined]); assert.equal(O.rows.find(x => x.key === 'SPX500').own, true);
  assert.match(factsPrompt(coreFacts({ date: '2026-12-28', dailyRead: daily })), /USDJPY 1\.61 times \(rich\)/);
});
test('on a shut day the lines that look ahead do not name the last session', () => {
  const script = `${dayScript({ events: [] }, 0)} On the clock, each mark is one of today's releases, in London time.`, w = weekendWords(`The outlook for today. ${script}`, 'Thursday');
  assert.match(w, /^The outlook\. There are no high-impact releases on the London clock today\./); assert.doesNotMatch(w, /Thursday/);
  assert.equal(weekendWords("To watch today: the test of this morning's story: if yields fall.", 'Thursday'), 'To watch when markets reopen: the test of this story: if yields fall.');
  assert.equal(weekendWords('Gold is up 1 percent today.', 'Thursday'), 'Gold closed up 1 percent on Thursday.');
  assert.equal(aheadInThePast('Now the outlook for Thursday.', '2026-12-25'), 'outlook for Thursday'); assert.equal(aheadInThePast('Now the outlook for Thursday.', '2026-12-24'), null); assert.equal(aheadInThePast(w, '2026-12-25'), null);
});
test('a weekday that is not the date\'s is found, over the year end too', () => {
  assert.match(wrongWeekday('the report dated Tuesday 16 December', '2026-12-25'), /Wednesday/); assert.equal(wrongWeekday('released on Friday 18 December', '2026-12-25'), null); assert.equal(wrongWeekday('due Friday 1 January', '2026-12-30'), null);
});
test('the video\'s words are checked, not only the page\'s', () => {
  const e = { id: '2026-12-25-morning', date: '2026-12-25', editor: { headline: 'Shut', chapters: { ahead: { title: 'Closed', text: 'Nothing today.' } } }, story: { stories: [{ text: 'Dealers are long gamma on the Nasdaq, flipping at 27,347.5.' }] },
    sections: [{ id: 'ahead', items: [{ text: 'The outlook for Thursday.' }] }] };
  assert.deepEqual(checkPage(e, { facts: F }).map(x => x.id).sort(), ['ahead:scene ahead', 'core:flip:story']);
});
test('positioning: a report published off the Friday calendar is fetched, and dated by the CFTC\'s own time', () => {
  const now = Date.parse('2026-12-25T06:45:00Z'), c = { cachedReportDate: '2026-12-16', cachedAtMs: now - 3600e3, nowMs: now };
  assert.equal(cotCacheIsStale(c), false); assert.equal(cotCacheIsStale({ ...c, sourceReportDate: '2026-12-21' }), true); assert.equal(cotCacheIsStale({ ...c, sourceReportDate: '2026-12-16' }), false);
  assert.equal(releaseAt('2026-12-15'), '2026-12-18T20:30:00.000Z'); assert.equal(releaseAt('2026-12-16'), '2026-12-18T20:30:00.000Z');
  assert.equal(releaseAt('2026-12-21', '2026-12-23T20:30:06.535Z'), '2026-12-23T20:30:06.535Z'); assert.equal(releaseAt('2026-12-15', '2027-03-01T00:00:00Z'), '2026-12-18T20:30:00.000Z');
  assert.equal(checkCot({ state: 'ours-behind', held: '2026-12-16', atSource: '2026-12-21' }).length, 1); assert.deepEqual(checkCot({ state: 'current' }), []);
});

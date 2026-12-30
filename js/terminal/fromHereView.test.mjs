import test from 'node:test'; import assert from 'node:assert/strict';
import { fromHereHtml, reach } from './fromHereView.js';
const row = o => ({ side: 'above', traded: false, p: 0.3, dist: 2, price: 1.07, kinds: ['line'], labels: ['QLIKE high p75'], ...o }), sheet = { clock: { state: 'open' }, rows: [row(), row({ dist: 1, p: null }), row({ side: 'below', p: 0.004, price: 1.05, labels: ['QLIKE low p90'] }), row({ side: 'below', traded: true, dist: 0.1 })] };
const d = o => ({ data: { days: 10, releases: [], missing: [], fed: null, crowd: null, macro: null, ...o } });
test('the nearest untouched line each side with its chance; nothing when the day is over', () => {
  const x = reach(sheet); assert.deepEqual(x.map(r => r.name), ['the big-day high', 'the extreme low']); assert.deepEqual(reach({ ...sheet, clock: { state: 'closed' } }), []); assert.match(fromHereHtml(d(), sheet), /<b>30%<\/b> chance[\s\S]*under 1%/);
});
test('counts and weak spots are printed, no trade words, wire text escaped', () => {
  const h = fromHereHtml(d({ bookTo: '2025', releases: [{ name: 'US <i>jobs', ms: Date.parse('2027-01-08T13:30:00Z'), sure: false, n: 112, times: 3.99, direction: ['It fell 45 times out of 66.'] }], fed: { on: true, session: 2, text: 'T', weak: 'W' } }));
  assert.match(h, /112 past releases to 2025, expected date/); assert.match(h, /4\.0 times/); assert.match(h, /day 2 of 5/); assert.doesNotMatch(h, /<i>jobs|undefined|NaN|\blong\b|\bshort\b|\bbuy\b|\bsell\b/i);
});
test('nothing ahead says so; not loaded draws nothing', () => { assert.match(fromHereHtml(d()), /Nothing in the next 10 days/); assert.equal(fromHereHtml(null), ''); assert.doesNotMatch(fromHereHtml(d({ missing: ['the calendar'] })), /Nothing in the next/); });
test('the front says which way in plain words; the counts are under the fold', async () => {
  const { plainDir } = await import('./fromHereView.js');
  assert.equal(plainDir('After a print above forecast, USD/JPY rose in the first 30 minutes 46 times out of 66.'), 'A higher number than forecast more often than not lifts USD/JPY.'); assert.equal(plainDir('After a print below forecast, gold rose in the first 30 minutes 34 times out of 45.'), 'A lower number than forecast usually lifts gold.'); assert.equal(plainDir('Other.'), 'Other.');
  const h = fromHereHtml(d({ releases: [{ name: 'US jobs', ms: Date.parse('2027-01-08T13:30:00Z'), sure: true, n: 112, times: 4, direction: ['After a print above forecast, X rose in the first 30 minutes 46 times out of 66.'] }] })); assert.ok(h.indexOf('46 times') > h.indexOf('How sure is this'));
});

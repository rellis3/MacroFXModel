// node --test js/terminal/marketPicture.test.mjs: the top of Macro, Markets and FX
import test from 'node:test';
import assert from 'node:assert/strict';
import { stateRows, stateSay, growthSay, biggerHtml, marketStateHtml, bandOf, CSS } from './marketPicture.js';
const end = (key, last, delta, asOf = '2026-12-31') => ({ key, last, delta, asOf });
const IN = { envs: { 'state-risk': { data: { state: 'neutral', components: [{ id: 'vixLevel', held: true, value: 51, reading: 'VIX 17.7, 51th percentile of the year', asOf: '2026-12-31T23:59:00Z' }, { id: 'vixTerm', held: true, value: 0.89 }] } },
  chain: { data: { links: [{ a: end('us2y', 4.85, 24, '2026-12-24'), b: end('dxy', 1, 1), a0: end('us2y', 4.98, 12), b0: end('us10y', 5.21, 14) }] } },
  'range-pressure': { ok: true, data: { on: 2, n: 6, session: '2027-01-04', calmFront: true, forMarkets: { fx: { name: 'Currencies', on: ['the turn of the month'], pct: 7 }, idx: { name: 'Share indices', on: ['shares fell or fear rose over five sessions'], pct: 6 } } } } },
  rb: { risk: { active: 0, available: 5, move: { level: 100.29, pct1y: 89, asOf: '2026-12-31' } } }, cb: { rows: [{ id: 'BAMLH0A0HYM2', oas: 356, chg20d: 5, pctile1y: 92, asOf: '2026-12-30' }] },
  fr: { items: [{ id: 'sofrIorb', stat: { date: '2026-12-30', value: 5, pctile: 96, since: '2021-07-29' } }], plumbing: { steps: [{ id: 'tap', text: 'Standing Repo Facility: $20bn on 31 Dec. Largest in the last 20 sessions $20bn on 31 Dec (year-end).' }] } } };
test('four rows, each with its own date and its place in its own past', () => {
  const r = stateRows(IN); assert.deepEqual(r.map(x => [x.id, x.band]), [['fear', 'calm'], ['bonds', 'stretched'], ['credit', 'stretched'], ['cash', 'stretched']]);
  assert.match(r[1].sub, /2-year yield 4\.98%, \+0\.12; 10-year 5\.21%, \+0\.14 points over 20 sessions$/, 'each yield at its own newest day'); assert.match(r[3].sub, /\$20bn drawn from the Fed's standing repo on 31 Dec/); assert.equal(r[2].big, '3.56 points extra');
  assert.deepEqual([bandOf(59.9), bandOf(60), bandOf(80), bandOf(null)], ['calm', 'raised', 'stretched', null]); assert.deepEqual(stateRows({}), []);
});
test('the answer names what is stretched, the core risk word and the alarms', () => {
  assert.equal(stateSay(stateRows(IN), { risk: 'neutral', alarms: IN.rb.risk }), "Tense: swings in bonds, company borrowing and overnight dollars are stretched, fear in shares is not. The site's risk word is neutral, none of 5 stress alarms on.");
  assert.equal(stateSay([{ id: 'fear', band: 'calm' }]), 'Calm: fear in shares is calm.');
});
test('the bigger-day half prints the one count, both kinds of market, and the sign against', () => {
  const h = biggerHtml(IN.envs['range-pressure']); assert.match(h, /2 of 6 tested conditions on, for Mon,? 4 Jan/); assert.equal((h.match(/mks-dot on/g) ?? []).length, 2); assert.match(h, /A little bigger/); assert.match(h, /Signs both ways/); assert.equal(biggerHtml(null), '');
});
test('three growth figures, one line; the quarter is named by whether it has ended', () => {
  const i = { nc: { gdpnow: { value: 0.78, quarter: '2026-10-01' } }, gdp: { event: 'Final GDP q/q', actual: '4.3%', ms: Date.parse('2026-12-23T13:30:00Z') } };
  assert.match(growthSay({ ...i, now: Date.parse('2027-01-02') }), /0\.8% a year is an estimate for the quarter just ended .* 4\.3% is the last quarter measured \(published 23 Dec\); 2% is the usual pace/); assert.match(growthSay({ ...i, now: Date.parse('2026-12-20') }), /quarter under way/); assert.equal(growthSay({}), '');
});
test('no trade words, no fixed colours, and a word while loading', () => {
  const h = marketStateHtml(IN); assert.doesNotMatch(h, /\b(buy|sell|long|short|bullish|bearish)\b(?!-term)/i); assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b|rgba?\(\s*\d/i); assert.match(marketStateHtml({}), /Reading the state/);
});

// The Pair page's first screen (js/terminal/pairLead.js) and the remembered folds (js/terminal/memFold.js).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as PL from './pairLead.js'; import { memFold, foldIsOpen, rememberFold } from './memFold.js'; import { mergedLevels } from './cardTidy.js';
import { setLeans } from './leansOff.js'; setLeans(true); /* the leans are off the main pages since 2027-01-01 (leansOff.js); this file checks they still work when switched on, and leansOff.test.mjs checks them off */

const m = { last: 1.0624, open: 1.06728, hi: 1.06911, lo: 1.06215, chgPct: -0.457, nowU: -2.35, u: 0.00208, rangeUsed: 1.55, rangeUsedOf: { forecastDate: '2026-12-29' }, where: "near the low of the day's range", touched: ['down p50'],
  sess: { asia: { loU: -0.38, hiU: 0.28 }, ny: { loU: -2.47, hiU: 0.55 } }, ref: { pdh: 1.07112, pdl: 1.0666, pdc: 1.06689, wo: 1.0695 } };
const card = { call: 'FLAT', score: 0.026, tag: '-', topLayers: [{ name: 'Data surprises', contribution: -0.066 }], levels: { open: 1.06728, source: 'chosen', up: { p50: 1.06931, p75: 1.07091, p90: 1.07272 }, down: { p50: 1.06515, p75: 1.06344, p90: 1.06173 } } };
const now = Date.parse('2026-12-29T21:16:00Z');
const evs = [{ ms: Date.parse('2026-12-30T19:00:00Z'), country: 'US', ccy: 'USD', event: 'FOMC Meeting Minutes', impact: 'high' }, { ms: now - 1, ccy: 'EUR', event: 'past', impact: 'high' }, { ms: now + 3600e3, ccy: 'EUR', event: 'German CPI', impact: 'medium' }, { ms: now + 3600e3, ccy: 'JPY', event: 'other', impact: 'high' }, { ms: now + 7200e3, ccy: 'EUR', event: 'small', impact: 'low' }];

test('the first screen carries price, range used, both nearest levels as prices, the desk read as chips, the next release and the inputs', () => {
  const ev = PL.eventsAhead(evs, ['EUR', 'USD'], { now }), h = PL.leadHtml({ inst: 'EURUSD', m, card, rows: mergedLevels(card, m), biases: { EUR: { bias: -1, conviction: 'medium' }, USD: { bias: 1 } }, ccys: ['EUR', 'USD'], events: ev, now });
  for (const k of ['price', 'range', 'levels', 'bias', 'event', 'drives']) assert.match(h, new RegExp(`data-pl="${k}"`));
  assert.match(h, /1\.06240/); assert.match(h, /155%/); assert.match(h, /1\.06931/); assert.doesNotMatch(h, /1\.06344/, 'a line the day has traded is not the nearest while one ahead is left'); assert.match(h, /1\.06173/); assert.doesNotMatch(h, /EUR bearish|USD bullish/);
  assert.match(h, /EUR German CPI/); assert.match(h, /next high-impact: USD FOMC Meeting Minutes, Wed 30 Dec 19:00/); assert.match(h, /Data surprises/); assert.match(h, /untested/);
});
test('only medium and high releases ahead for this market, soonest first, once each', () => {
  assert.deepEqual(PL.eventsAhead([...evs, evs[0]], ['EUR', 'USD'], { now }).map(e => e.event), ['German CPI', 'FOMC Meeting Minutes']);
  assert.match(PL.eventsPreview([], now), /nothing of medium or high impact/);
});
test('with no live price and no card the tiles say so and never print NaN or undefined', () => {
  const h = PL.leadHtml({ inst: 'WHEAT', m: null, card: null, rows: [], biases: {}, ccys: ['USD'], events: [], now });
  assert.match(h, /no live price/); assert.match(h, /None in 7 days/); assert.doesNotMatch(h, /NaN|undefined|null/);
});
test('a distance is in the market\'s own unit', () => {
  assert.equal(PL.distText('EURUSD', -0.00067), '6.7 pips'); assert.equal(PL.distText('USDJPY', 0.42), '42 pips'); assert.equal(PL.distText('GOLD', 61.2), '61.2 points');
});
test('the hours strip marks the current London hour and says what is left of a usual day', () => {
  const h = PL.hoursHtml({ share: Array(24).fill(100 / 24), peakHour: 13 }, { now: Date.parse('2026-12-29T12:00:00Z') });
  assert.equal((h.match(/class="now"/g) ?? []).length, 1); assert.match(h, /now 12:00, on a usual day 50% of the movement comes after this hour/);
  assert.equal(PL.hoursHtml(null, { now }), '');
});
test('sessions carry their range in pips beside u', () => assert.match(PL.sessionsHtml('EURUSD', m), /14 pips/));
test('an option level far from the price stays off today\'s list; a near one is on it, named', () => {
  const rows = mergedLevels(card, m, [{ price: 1.1166, label: 'Max pain · main expiry', kind: 'option' }, { price: 1.0716, label: 'Call wall · main expiry', kind: 'option' }]);
  assert.ok(rows.some(r => r.labels.includes('Call wall · main expiry'))); assert.ok(!rows.some(r => r.labels.includes('Max pain · main expiry')));
});
test('a fold opens as the reader left it', () => {
  const s = { v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, x) { this.v[k] = x; } };
  assert.equal(foldIsOpen('a', false, s), false); assert.equal(foldIsOpen('a', true, s), true); rememberFold('a', false, s); assert.equal(foldIsOpen('a', true, s), false);
  assert.match(memFold({ id: 'x', title: 'T', preview: '12 on 3 Dec', body: 'b' }), /data-mf-pre="x">12 on 3 Dec</); assert.equal(memFold({ id: 'x', title: 'T' }), '');
});
test('every panel the Pair page had is still on it', () => {
  const src = fs.readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
  // 2026-12-30 (site map step 2): the separate Levels list (data-lv-ladder) is merged into the Morning sheet, which is the page's one ladder (data-ms-sheet)
  for (const s of ['data-lv-pstrip', 'data-ms-sheet', 'data-sr-asset', 'tt-p-call', 'tt-p-sp', 'AAV.boxHtml(n)', 'deskViewHtml', 'pairDrivesFold(n)', 'deepLinksHtml(n)', 'tt-lc-note']) assert.ok(src.includes(s), s);
});

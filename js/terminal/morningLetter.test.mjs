import test from 'node:test'; import assert from 'node:assert/strict';
import { due, dueHtml, positioned, positionedHtml, usualSay } from './morningLetter.js';
const m = (net, pct, pp = 0) => ({ net, pct, week: { pp }, reportDate: '2026-12-21' }), env = { data: { markets: { USD: m(5, 82, 9), EUR: m(-80, 0), GBP: m(-10, 5), JPY: m(-18, 95, 2.5), GOLD: m(100, 93), NQ: m(-9, 50) } } };
test('crowded only at an extreme on that side; a high reading that is still short is "least short", never long', () => {
  const p = positioned(env); assert.deepEqual([p.short, p.long, p.odd].map(x => x.map(r => r.k)), [['EUR', 'GBP'], ['GOLD'], ['JPY']]); assert.equal(p.big.k, 'USD');
  const t = positionedHtml(env); assert.match(t, /21 Dec.*short the euro and the pound.*long gold.*The yen is the least short.*buying of the dollar/s); assert.doesNotMatch(t, /undefined|NaN|null/); assert.equal(positionedHtml(null), '');
});
const now = Date.parse('2027-01-04T08:00:00Z'), H = 36e5, r = (ccy, event, h, o = {}) => ({ ccy, event, ms: now + h * H, tier: 1, kind: 'release', ...o });
const side = (text, moves = true) => ({ text, moves }), ahead = { EURUSD: { items: [{ ccy: 'USD', ms: now + 7 * H, name: 'US jobs report', sure: true, good: side('turns to a lean down'), bad: side('turns to a lean up') }] } };
test('one row a minute, soonest first, past and small ones out; a release that turns a pair says how, one that does not says so', () => {
  const cal = [r('USD', 'Non-Farm Employment Change', 7), r('USD', 'Unemployment Rate', 7), r('CHF', 'CPI m/m', 2, { certainty: 'expected' }), r('EUR', 'Old', -2), r('EUR', 'Small', 3, { tier: 2 }), r('JPY', 'Far', 24 * 12)];
  const d = due(cal, ahead, now); assert.deepEqual(d.rows.map(x => x.ccy), ['CHF', 'USD']); const t = dueHtml(cal, { ok: true, data: { ahead } }, now);
  assert.match(t, /CHF CPI m\/m.*expected date.*Would not turn any pair.*US jobs report.*EUR\/USD<\/b> would lean down.*would lean up/s); assert.equal(dueHtml(null, null, now), ''); assert.match(dueHtml([], null, now), /No big release is due/);
});
// the panel review of 1 Jan 2027: the jobs report named first with its figures, and a small position never called a crowd
test('what is due names the biggest release first, with the estimate, the last figure and what a beat usually does', () => {
  const t = Date.parse('2027-01-08T13:30:00Z'), row = (event, estimate, prev, o = {}) => ({ tier: 1, ccy: 'USD', ms: t, event, estimate, prev, certainty: 'confirmed', ...o });
  const h = dueHtml([row('ISM Manufacturing PMI', null, '55.4', { ms: t - 4 * 864e5, certainty: 'expected' }), row('Unemployment Rate', '4.0%', '4.0%'), row('Nonfarm Payrolls', '75K', '-6K')], null, t - 5 * 864e5);
  assert.match(h, /The big one: the US jobs report, Fri 8 Jan, 13:30\.<\/b> New jobs: <b>75K<\/b> expected, last -6K\./); assert.match(h, /New jobs \(payrolls\): <b>75K<\/b> expected, last -6K · Unemployment: <b>4\.0%<\/b> expected/);
  assert.match(h, /Above 75K usually lifts the dollar and US yields, and weighs on gold\./); assert.match(h, /no estimate held yet, last 55\.4/); assert.match(usualSay('CAD', { event: 'Unemployment Rate', estimate: '6.6%' }), /^Below 6\.6% usually lifts the Canadian dollar\.$/); assert.equal(usualSay('USD', { event: 'FOMC Minutes' }), '');
});
test('a position that is small for its market is not called a crowd', () => {
  const m = (net, netPctOI, pct) => ({ net, netPctOI, pct, reportDate: '2026-12-28' }), h = positionedHtml({ data: { markets: { EUR: m(-84354, -9.8, 0), GBP: m(-4347, -1.75, 1) } } });
  assert.match(h, /crowded <b>short the euro<\/b>/); assert.match(h, /The pound is only slightly net short \(1\.8%\), though that is the lowest in three years\./); assert.match(h, /net short 9\.8%/);
});
test('the jobs report keeps its row when the list is full, and its last six results stand beside it', () => {
  const t = Date.parse('2027-01-08T13:30:00Z'), cal = [...Array.from({ length: 9 }, (_, i) => ({ tier: 1, ccy: 'EUR', country: 'EU', ms: t - (10 - i) * 36e5, event: `Release ${i}` })), { tier: 1, ccy: 'USD', country: 'US', ms: t, event: 'Nonfarm Payrolls', estimate: '75K', prev: '-6K' }], now0 = t - 5 * 864e5;
  const d = due(cal, null, now0); assert.equal(d.rows.length, 7); assert.equal(d.rows.at(-1).names[0], 'Nonfarm Payrolls'); assert.equal(d.more, 3);
  const row = (date, actual, forecast, beat) => ({ date, actual, forecast, beat }), past = (c, e) => (c === 'US' && /payroll/i.test(e) ? { ok: true, found: true, rows: [row('2026-12-04', '-6K', '92K', 'below'), row('2026-11-06', '165K', '65K', 'above'), row('2026-10-02', '29K', '89K', 'below')] } : null);
  const h = dueHtml(cal, null, now0, past); assert.match(h, /New jobs, the last six reports: 1 above forecast, 2 below/); assert.match(h, /-6K<\/b><small>92K forecast/); assert.doesNotMatch(h, /undefined|NaN|null/);
});

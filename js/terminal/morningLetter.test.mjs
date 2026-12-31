import test from 'node:test'; import assert from 'node:assert/strict';
import { due, dueHtml, positioned, positionedHtml } from './morningLetter.js';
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

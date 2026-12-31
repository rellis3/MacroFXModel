import test from 'node:test'; import assert from 'node:assert/strict';
import { build, coreStore, fed, macro, releases, weekdays } from './fromHere.js';
const now = Date.parse('2027-01-04T08:00:00Z'), H = 36e5, cell = (instrument, x30, direction) => ({ instrument, n: 112, tested: true, direction, size: { x30, abs30: 18, usual30: 5 }, beat: { n: 66, up: 21, down: 45, m30: -9 }, miss: { n: 45, up: 29, down: 16, m30: 7 } });
const book = { window: { to: '2025-04-07' }, cells: new Map([['US|non-farm employment change', [cell('EURUSD', 3.99, 'stated')]], ['US|unemployment rate', [cell('EURUSD', 4.03, 'none')]]]), series: new Map() };
const r = (event, h, o = {}) => ({ key: event, country: 'US', event, kind: 'release', tier: 1, ms: now + h * H, certainty: 'confirmed', ...o });
test('one row per minute, the print with a stated direction first; expected dates kept and marked; past, far, foreign and unmeasured prints left out', () => {
  const x = releases(book, [r('Unemployment Rate', 5), r('Non-Farm Employment Change', 5, { certainty: 'expected' }), r('Non-Farm Employment Change', -5), r('Non-Farm Employment Change', 24 * 12), r('CPI y/y', 8, { country: 'JP' }), r('Mystery', 9)], 'EURUSD', now);
  assert.equal(x.length, 1); assert.equal(x[0].name, 'US jobs report'); assert.equal(x[0].sure, false); assert.equal(x[0].direction.length, 2); assert.equal(x[0].n, 112);
});
test('when more fall due than fit, the ones that move the market most are kept, in date order', () => {
  const b = { ...book, cells: new Map([['a', 1.1], ['b', 2], ['c', 3], ['d', 4]].map(([k, x]) => [`US|${k}`, [cell('EURUSD', x, 'none')]])) }; assert.deepEqual(releases(b, ['a', 'c', 'b', 'd'].map((k, i) => r(k, i + 1)), 'EURUSD', now).map(x => x.key), ['c', 'b', 'd']);
});
test('the Fed row runs only for dollar pairs and only for five sessions, on the right side', () => {
  const m = [{ cc: 'US', ms: Date.parse('2026-12-30T19:00:00Z') }, { cc: 'US', ms: Date.parse('2027-02-10T19:00:00Z') }]; assert.equal(weekdays(m[0].ms, now), 3);
  assert.equal(fed(m, 'EURUSD', now).on, true); assert.match(fed(m, 'EURUSD', now).text, /means lower/); assert.match(fed(m, 'USDJPY', now).text, /means higher/); assert.equal(fed(m, 'EURGBP', now), null); assert.equal(fed(m, 'EURUSD', now + 7 * 864e5).on, false);
});
test('macro: only the ends of its own range, never stale, never where the link does not last', () => {
  const i = { state: 'driver-led', ownThird: 'high', explainedPct: 79, lasts: true }; assert.match(macro(i).text, /52%/); assert.match(macro({ ...i, ownThird: 'low' }).text, /19%/); for (const o of [{ stale: true }, { lasts: false }, { ownThird: 'middle' }]) assert.equal(macro({ ...i, ...o }), null);
});
test('a missing source is named; nothing held fails', () => { const d = build({ market: 'EURUSD', book: null, cal: null, now }); assert.equal(coreStore(d, { now }).ok, false); assert.equal(d.missing.length, 4); assert.equal(coreStore(build({ market: 'EURUSD', book, cal: { data: { rows: [] } }, now }), { now }).ok, true); });

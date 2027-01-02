// node --test js/terminal/homeMoves.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { homeRows, homeMovesHtml, leadSay, sizeSay } from './homeMoves.js';
const T = Date.parse('2026-12-23T13:30:00Z'), rec = (country, event, markets, s = {}, o = {}) => ({ key: `${country}|${event}|${o.ms ?? T}`, source: 'live', country, event, ms: T, surprise: { ok: true, actual: '0.2%', estimate: '0.2%', direction: 'in line', z: 0, ...s }, markets, ...o });
const gold = { id: 'gold', label: 'Gold', m30: -0.69, m240: 0.02 };
const p = { ok: true, live: [], recent: [rec('CA', 'GDP m/m', [{ id: 'usdcad', label: 'USD/CAD', m30: 0.06, m240: -0.08 }, gold]), rec('US', 'Core PCE Price Index m/m', [{ id: 'dx', m30: 0.07, m240: 0.02, usual30: 0.14 }, gold]),
  rec('GB', 'BoE rate decision', [{ id: 'gbpusd', m30: -0.29, m240: -0.02, usual30: 0.1 }], { ok: false, actual: null, estimate: null }, { ms: T - 6 * 864e5 }), rec('CN', 'CPI y/y', [gold], {}, { ms: T - 864e5 })] };
test('each release is measured on its own currency, told from that currency\'s side; gold never stands in', () => {
  const r = homeRows(p), by = Object.fromEntries(r.map(x => [x.country, x])); assert.deepEqual(r.map(x => x.country).sort(), ['CA', 'GB', 'US']);
  assert.deepEqual([by.CA.ccy, by.CA.m30, by.CA.m240], ['Canadian dollar', -0.06, 0.08]); assert.equal(by.US.ccy, 'dollar'); assert.deepEqual(by.CA.shared, ['US']); assert.equal(by.GB.decision, true);
  const h = homeMovesHtml(p); assert.match(h, /Canadian dollar \u22120\.06%/); assert.doesNotMatch(h, /Gold|undefined|NaN|null/); assert.match(h, /as forecast/); assert.match(h, /rate decision/);
});
test('the sentence names the biggest move with its day; size is judged only where past moves are held', () => {
  const r = homeRows(p); assert.match(leadSay(r), /the pound fell 0\.29% in half an hour on the UK's rate decision \(Thu,? 17 Dec\), and was back where it started after four hours/);
  assert.equal(sizeSay(r.find(x => x.country === 'GB')), '2.9 times its usual move'); assert.equal(sizeSay(r.find(x => x.country === 'CA')), ''); assert.equal(homeMovesHtml({ ok: true }), '');
  assert.equal(homeRows({ recent: [rec('US', 'NFP', [{ id: 'eurusd', m30: 0.3 }])] })[0].m30, -0.3, 'with no basket read, the euro turned round');
});

import test from 'node:test'; import assert from 'node:assert/strict';
import { econPoints, econSay, econMapHtml } from './economyMap.js';
const r = (ccy, g, p) => ({ ccy, gdp: { v: g, date: '2026-07-01' }, cpi: { v: p } }), rows = [r('USD', 1.05, 3.7), r('EUR', 0.4, 3.7), r('JPY', -0.2, 2.6), r('CHF', -0.1, 1.4), r('CAD', 0.5, 2.4)];
const drift = { USD: { now: 3.7, then: 3.4 }, JPY: { now: 2.6, then: 1.7 }, CAD: { now: 2.4, then: 3 }, EUR: { now: 9, then: 1 } }, now = { gdpnow: { quarter: '2026-10-01', value: 0.78 } };
test('the dots are the table\'s own figures; a tail is drawn only when its newest reading is the same figure', () => {
  const x = econPoints({ rows, drift, nowcast: now }), by = Object.fromEntries(x.pts.map(p => [p.c, p])); assert.equal(by.USD.g, 1.05); assert.equal(by.JPY.was, 1.7); assert.equal(by.EUR.was, null, 'another series'); assert.ok(Math.abs(x.est.g - 0.195) < 0.01);
  assert.equal(econPoints({ rows, nowcast: { gdpnow: { quarter: '2026-07-01', value: 2 } } }).est, null, 'an estimate for a quarter already published is not drawn'); assert.equal(econPoints({ rows: rows.slice(0, 3) }), null);
});
test('the words say what the map shows', () => {
  const s = econSay(econPoints({ rows, drift, nowcast: now })).join(' '); assert.match(s, /in four of the five \(all but Switzerland\)/); assert.match(s, /gone up in the US and Japan and come down in Canada/); assert.match(s, /^.*Japan is in the hardest spot/); assert.match(s, /The US grew most in its last published quarter, but the estimate for this one is much slower/); assert.doesNotMatch(s, /will |buy|sell/);
});
test('every economy is a button to its currency and nothing is unfinished', () => {
  const h = econMapHtml(econPoints({ rows, drift, nowcast: now }), {}); assert.equal((h.match(/data-mxl-go="ccy:/g) ?? []).length, 5); assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal(econMapHtml(null), '');
});

import test from 'node:test'; import assert from 'node:assert/strict';
import { shownSurprise, laterVersion, shownAll } from './surpriseShown.js';
const now = Date.parse('2027-01-02T08:00:00Z'), D = 864e5, r = (event, days, z, beat, o = {}) => ({ ccy: 'NZD', country: 'NZ', event, ms: now - days * D, z, beat, sign: 1, estimate: '1', ...o });
test('New Zealand: one old print at 15.85 no longer makes it best of eight, and unemployment above forecast is a miss', () => {
  const xs = [r('ppi input', 137, 15.85, 'above'), r('gdp q/q', 16, -0.54, 'below'), r('official cash rate', 24, 0.15, 'inline'), r('unemployment rate', 60, -2.02, 'above', { sign: -1 }), r('employment change', 60, -2.02, 'below'), r('retail sales', 41, 1.75, 'above')], x = shownSurprise(xs, 'NZD', now);
  assert.equal(x.n, 5); assert.equal(x.beat, 1); assert.equal(x.miss, 3); assert.ok(x.score < 0); assert.equal(x.mixed, false); assert.equal(x.capped, 0);
});
test('a print counts for three usual misses at most, and a count the score does not bear out is mixed', () => {
  const x = shownSurprise([r('a', 1, 12, 'above'), r('b', 1, -0.1, 'below'), r('c', 1, -0.1, 'below'), r('d', 1, -0.1, 'below')], 'NZD', now); assert.equal(x.score, 0.68); assert.equal(x.capped, 1); assert.equal(x.mixed, true);
  assert.equal(shownSurprise([r('a', 1, 1, 'above')], 'NZD', now), null); assert.equal(shownAll([], now).USD, null);
});
test('a final version is left out where its first estimate is held, and kept where it is not', () => {
  const E = (event, days) => r(event, days, 0, 'inline', { ccy: 'EUR', country: 'EU' }), f = E('final cpi y/y', 16), first = E('cpi flash estimate y/y', 32), core = E('final core cpi y/y', 16);
  assert.equal(laterVersion(f, [f, first]), true); assert.equal(laterVersion(f, [f]), false); assert.equal(laterVersion(core, [core, first]), false); assert.equal(laterVersion(first, [f, first]), false);
  const a = r('advance gdp q/q', 60, 1, 'above', { ccy: 'USD', country: 'US' }), p = r('prelim gdp q/q', 37, 5, 'above', { ccy: 'USD', country: 'US' }); assert.equal(laterVersion(p, [a, p]), true); assert.equal(laterVersion(p, [p]), false);
});

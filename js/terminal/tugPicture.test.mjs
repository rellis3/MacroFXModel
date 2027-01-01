import test from 'node:test'; import assert from 'node:assert/strict';
import { tugHtml, knotAt } from './tugPicture.js'; import { pairFit, pairForces } from './todayPlain.js';
const leg = (ccy, score, dir) => ({ ccy, score, dir, move: 'Strong today', facts: [], fitOf: {}, offOf: {} }), s = { fx: true, u: -2.6, dir: -1, base: 'EUR', quote: 'USD', votes: [{ k: 'rates', side: -1 }, { k: 'data', side: 1 }], legs: [leg('EUR', -1.4, -1), leg('USD', 2.1, 1)] };
test('the knot goes to the winner, in step with the size of the day, and stops at the end of the rope', () => { assert.equal(knotAt(0), 50); assert.ok(knotAt(1) < 50, 'up favours the base, on the left'); assert.equal(Math.round(knotAt(-1)), 64); assert.equal(knotAt(-9), 92); assert.equal(knotAt(null), 50); });
test('the pulls are the sentence\'s own forces, on the same sides', () => {
  const F = pairForces(s), h = tugHtml(s), [l, r] = h.split('class="tug-s r'); assert.deepEqual([F.up.length, F.dn.length], [1, 1]); assert.match(l, /Its newest economic figures/); assert.match(r, /rates gained on .+ ones over the past month/); assert.match(r, /^ win"/); assert.match(h, /The dollar is winning today/); assert.match(pairFit(s), /Today the dollar side is winning/); assert.doesNotMatch(h, /undefined|NaN|null/);
  assert.equal(tugHtml({ fx: false }), ''); assert.match(tugHtml({ ...s, votes: [], dir: 0, u: 0.1 }), /Neither side is winning today\.<\/b> The price has hardly left/);
});

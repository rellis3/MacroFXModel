import test from 'node:test'; import assert from 'node:assert/strict';
import { placeOf, placeSay } from './pricePlace.js';
const t0 = Date.parse('2026-01-05T22:00:00Z') / 1000, mk = cs => cs.map((c, i) => ({ time: t0 + i * 86400, open: c, high: c + 0.5, low: c - 0.5, close: c })), W = { far: d => `${d.toFixed(1)} points`, px: v => v.toFixed(2) };
test('the lowest close since a date, and the nearest real low under it', () => {
  const cs = [...Array.from({ length: 30 }, (_, i) => 100 - Math.abs(15 - i) * -0.5), ...Array.from({ length: 70 }, (_, i) => 120 - i * 0.2)], p = placeOf(mk(cs)); assert.equal(p.kind, 'lowest'); assert.ok(p.since); assert.ok(p.sessions > 60); assert.equal(p.below.price, 99.5);
  assert.match(placeSay(p, W), /^The lowest close since \d+ \w+ 2026\. The nearest earlier low under it is 99\.50, from \d+ \w+ 2026, \d+\.\d points away\.$/);
});
test('never below it in the bars held: says at least, and no level is invented', () => { const p = placeOf(mk(Array.from({ length: 80 }, (_, i) => 200 - i))); assert.equal(p.since, null); assert.match(placeSay(p, W), /since at least 6 Jan 2026\. No earlier low under it/); });
test('in the middle of its range it is a place, not a record; too few bars say nothing', () => { const p = placeOf(mk(Array.from({ length: 101 }, (_, i) => 100 + 10 * Math.sin(i / 3.2)))); assert.equal(p.kind, null); assert.match(placeSay(p, W), /% of the way up its range of the past year/); assert.equal(placeOf(mk([1, 2, 3])), null); assert.equal(placeSay(null, W), ''); });

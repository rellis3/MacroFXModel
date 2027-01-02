import test from 'node:test';
import assert from 'node:assert/strict';
import { EIGHT, shapeOf, fits, timed, together, series, ccyPath, whyNot } from './reasonFit.js';

const T0 = Date.parse('2026-12-31T00:00:00Z'), N = 65, T = Array.from({ length: N }, (_, i) => T0 + i * 9e5);
const wob = (i, k) => 0.004 * Math.sin(i * 2.3 + k * 1.7);
/** Prices from each currency's own path in %, so every pair agrees with every other. */
const market = v => Object.fromEntries(EIGHT.flatMap((a, x) => EIGHT.slice(x + 1).map(b => [a + b, { pathT: T, path: T.map((_, i) => 100 * Math.exp(((v[a]?.(i) ?? 0) - (v[b]?.(i) ?? 0)) / 100)) }])));
const jump = (from, to, size, k = 1) => i => size * Math.min(1, Math.max(0, (i - from) / (to - from))) + wob(i, k), flat = k => i => wob(i, k);
const mk = f => ({ pathT: T, path: T.map((_, i) => 100 + f(i)) });

test('the franc falls in the last hour: yields that rose all day do not explain it, and the page can say the move is late', () => {
  const M = market({ CHF: jump(60, 64, -0.6), USD: jump(0, 40, 0.1, 2) }), s = shapeOf('CHF', M, -1);
  assert.equal(s.broad, true); assert.equal(s.same.length, 7); assert.equal(s.late, true); assert.ok(s.since >= T[56]);
  assert.equal(fits(s, mk(jump(0, 40, 2, 3)), 1), false);
});
test('the Aussie rises in the afternoon, copper made its jump at 03:00: not the reason. Copper moving with it is', () => {
  const s = shapeOf('AUD', market({ AUD: jump(50, 64, 0.5) }), 1); assert.equal(fits(s, mk(jump(10, 14, 9, 3)), 1), false); assert.equal(fits(s, mk(i => 6 * jump(50, 64, 0.5)(i)), 1), true);
});
test('a thing that moved at the right time but not step by step with it is ruled out', () => {
  const zig = i => jump(20, 60, 1)(i) + 0.08 * (i % 2), zag = i => jump(20, 60, 1)(i) - 0.08 * (i % 2), s = shapeOf('CAD', market({ CAD: zig }), 1), d = series(mk(zag));
  assert.equal(timed(s, d, 1), true); assert.ok(together(s, d, 1) < 0); assert.equal(fits(s, mk(zag), 1), false);
});
test('a move against one partner only is that partner\'s move', () => {
  const s = shapeOf('EUR', market({ JPY: jump(10, 50, -2) }), 1); assert.equal(s.broad, false); assert.equal(fits(s, mk(i => jump(10, 50, 2)(i)), 1), false);
});
test('up against the rest but down against the dollar is marked', () => {
  const s = shapeOf('CAD', market({ CAD: jump(5, 50, 0.4), USD: jump(5, 50, 0.7, 2) }), 1); assert.equal(s.broad, true); assert.equal(s.againstUsd, true);
});
test('nothing to test with is null, never a verdict: no path, too short a day, a path that disagrees with the word on the page', () => {
  assert.equal(shapeOf('EUR', {}, 1), null); assert.equal(ccyPath('EUR', {}), null); assert.equal(fits(null, mk(flat(1)), 1), null);
  const M = market({ EUR: jump(5, 50, 0.4) }), s = shapeOf('EUR', M, 1); assert.equal(shapeOf('EUR', M, -1), null); assert.equal(shapeOf('EUR', M, 0), null); assert.equal(fits(s, null, 1), null); assert.equal(series({ path: [1, 2], pathT: [1, 2] }), null);
});
test('every currency is judged by the same rule', () => {
  for (const c of EIGHT) for (const d of [1, -1]) { const f = jump(20, 50, 0.6 * d), s = shapeOf(c, market({ [c]: f }), d); assert.ok(s.broad, c); assert.equal(fits(s, mk(i => 5 * f(i)), d), true, c); assert.equal(fits(s, mk(jump(1, 6, 5 * d, 4)), d), false, c); }
});
test('why a reason is ruled out is told apart: one partner, different hours, or the same hours without moving together', () => {
  const zig = i => jump(20, 60, 1)(i) + 0.08 * (i % 2), zag = i => jump(20, 60, 1)(i) - 0.08 * (i % 2), s = shapeOf('CAD', market({ CAD: zig }), 1);
  assert.equal(whyNot(s, mk(zag), 1), 'steps'); assert.equal(whyNot(s, mk(i => 5 * zig(i)), 1), null); assert.equal(whyNot(null, mk(zag), 1), null);
  assert.equal(whyNot(shapeOf('AUD', market({ AUD: jump(50, 64, 0.5) }), 1), mk(jump(10, 14, 9, 3)), 1), 'hours'); assert.equal(whyNot(shapeOf('EUR', market({ JPY: jump(10, 50, -2) }), 1), mk(i => jump(10, 50, 2)(i)), 1), 'breadth');
});

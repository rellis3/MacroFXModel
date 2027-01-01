import test from 'node:test'; import assert from 'node:assert/strict'; import { hourReason, biggestHour, jumpIn, FOLLOWS } from './hourReason.js'; import { EIGHT } from './reasonFit.js';
const T0 = Date.parse('2026-12-31T00:00:00Z'), Q = 9e5, N = 60, wob = (i, k) => 0.00002 * Math.sin(i * 1.7 + k);
// a day where AUD steps up against everything in the hour from 02:00, and nothing else moves
function day({ jump = 0.005, at = 8, who = 'AUD', copper = true } = {}) {
  const M = {}, lvl = (c, i) => (c === who ? jump * Math.min(1, Math.max(0, (i - at) / 4)) : 0) + wob(i, EIGHT.indexOf(c)), pathT = Array.from({ length: N }, (_, i) => T0 + i * Q);
  EIGHT.forEach((a, x) => EIGHT.slice(x + 1).forEach(b => { M[a + b] = { pathT, path: pathT.map((_, i) => Math.exp(lvl(a, i) - lvl(b, i))) }; }));
  M.COPPER = { pathT, path: pathT.map((_, i) => 5 * (1 + 0.0005 * Math.sin(i) + (copper ? 0.1 * Math.min(1, Math.max(0, (i - at) / 4)) : 0))) }; M.SPX500 = { pathT, path: pathT.map((_, i) => 5000 * (1 + 0.0002 * Math.sin(i))) };
  return M;
}
test('the hour is found, and copper jumping in it is a likely reason for the Aussie', () => {
  const h = hourReason('AUD', day(), 1); assert.equal(new Date(h.from).toISOString().slice(11, 16), '02:00'); assert.equal(h.label, 'likely'); assert.deepEqual(h.by.map(x => x.k), ['metals']); assert.ok(h.by[0].move > 8);
});
test('copper still in that hour, or jumping the other way, is no reason', () => {
  assert.equal(hourReason('AUD', day({ copper: false }), 1).label, 'none'); assert.equal(jumpIn(biggestHour('AUD', day(), 1), day().COPPER, -1), null);
});
test('a figure that beat and was followed at once is known; one that missed, or came after the move, is not', () => {
  const M = day({ copper: false }), r = (min, z) => [{ ccy: 'AUD', ms: T0 + 2 * 36e5 + min * 6e4, z, event: 'cpi' }];
  assert.equal(hourReason('AUD', M, 1, { releases: r(0, 2) }).label, 'known'); assert.equal(hourReason('AUD', M, 1, { releases: r(0, -2) }).label, 'none'); assert.equal(hourReason('AUD', M, 1, { releases: r(45, 2) }).label, 'none');
});
test('a day with no standout hour, or a move the other way, has no answer; oil and the yen is left out because it tested no better than chance', () => {
  assert.equal(hourReason('AUD', day({ jump: 0 }), 1), null); assert.equal(hourReason('AUD', day(), -1), null); assert.ok(!FOLLOWS.JPY.some(x => x[1] === 'BRENT'));
});

import test from 'node:test'; import assert from 'node:assert/strict'; import { pullGaps, withGap } from './feedInside.js';
const t = Date.parse('2026-12-31T21:45:00Z') / 1000;
test('a pull the broker partly refused says which markets, and how old the bars carried over are', () => {
  const g = pullGaps({ at: '2027-01-01T13:21:10Z', errors: { ZT: 'no contract with volume', ZN: 'no contract' }, roots: { ZT: { bars: [[t, 1]], carried: true }, ZN: { bars: [[t, 1]], carried: true }, R: { bars: [[t, 1]] } } });
  assert.match(g.note, /nothing for US 2-year, US 10-year\. The figures shown for them run to Thu,? 31 Dec,? 21:45/);
  const r = withGap({ id: 'x', state: 'fresh', why: 'current' }, g); assert.equal(r.state, 'lagging'); assert.ok(!/current/.test(r.why)); assert.equal(withGap({ state: 'stale', why: 'Old.' }, g).state, 'stale');
});
test('no errors, or one contract missing from a bank that answered, is not a gap', () => {
  assert.equal(pullGaps({ errors: {}, roots: {} }), null); assert.equal(pullGaps({}), null); assert.equal(pullGaps({ errors: { GBP: ['x'] }, banks: { GBP: { rungs: [] } } }), null);
  assert.equal(pullGaps({ errors: { 'EUR 1w': 'x', 'EUR 1m': 'x' } }).refused.length, 1);
});

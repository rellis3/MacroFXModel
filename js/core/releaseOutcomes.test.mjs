// js/core/releaseOutcomes.test.mjs: the two release-move stores side by side, copied unchanged, and their compare.
import assert from 'node:assert/strict';
import { coreStore, compare, rowsOf, pairOf, readLog, readSnapDays } from './releaseOutcomes.js';

let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('  ok ', name); });
const NOW = Date.parse('2026-12-04T20:00:00Z'), MS = Date.parse('2026-12-04T13:30:00Z');
const log = { lastRun: 'x', log: [
  { country: 'CA', ccy: 'CAD', event: 'Employment Change', ms: MS, source: 'live', surprise: { z: 0.08 }, markets: [{ id: 'usdcad', inst: 'USD_CAD', unit: '%', m30: -0.453, m240: -0.447 }] },
  { country: 'US', ccy: 'USD', event: 'Old', ms: MS - 40 * 864e5, markets: [{ id: 'eurusd', inst: 'EUR_USD', m30: 0.1 }] },
  { country: 'GB', ccy: 'GBP', event: 'Bad', ms: MS - 864e5, markets: [{ id: 'gbpusd', inst: 'GBP_USD', m30: 45 }] },
] };
const days = [{ day: '2026-12-04', newsOutcomes: [{ country: 'CA', event: 'Employment Change', ms: MS, instrument: 'USDCAD', moved: { move: -65, unit: 'pips', dir: 'down' }, claimHeld: true }] }];

await ok('reads parse as the owners do', async () => {
  const kv = { get: async k => (k === 'release_reaction_log_v1' ? JSON.stringify(log) : JSON.stringify({ days })) };
  assert.deepEqual(await readLog(kv), log); assert.deepEqual(await readSnapDays(kv), days);
  const empty = { get: async () => null }; assert.deepEqual(await readLog(empty), {}); assert.deepEqual(await readSnapDays(empty), []);
  const bad = { get: async () => { throw new Error('kv'); } };
  await assert.rejects(readLog(bad)); assert.deepEqual(await readLog(bad, { kvSafe: true }), {});
});
await ok('one row per release in the last 30 days, both stores joined, values unchanged', () => {
  const rows = rowsOf(log, days, NOW);
  assert.equal(rows.length, 2);
  const ca = rows.find(r => r.country === 'CA');
  assert.equal(ca.reaction.markets[0].m30, -0.453); assert.equal(ca.outcome.moved.move, -65);
  assert.deepEqual(pairOf(ca), { instrument: 'USDCAD', pct: -0.453, move: -65, unit: 'pips', impliedPrice: 1.4349 });
});
await ok('a move over 10% is withheld; the rest pass', () => {
  const c = coreStore({ log, days }, NOW);
  const gb = c.data.rows.find(r => r.country === 'GB');
  assert.ok(gb.withheld); assert.equal(gb.reaction.markets, null);
  assert.equal(c.data.both, 1); assert.equal(c.stale, false);
});
await ok('compare: same direction agrees; opposite directions differ', () => {
  assert.equal(compare(coreStore({ log, days }, NOW), NOW).summary.agree, 1);
  const flip = [{ newsOutcomes: [{ ...days[0].newsOutcomes[0], moved: { move: 65, unit: 'pips' } }] }];
  const c = compare(coreStore({ log, days: flip }, NOW), NOW);
  assert.equal(c.summary.differ, 1); assert.match(c.rows[0].note, /opposite/);
});
console.log(`${n} passed`);

// node --test js/macroScorecardRelease.test.mjs : the visible age of the scorecard's inputs (2026-12-23), from the engine to the core datasets
import test from 'node:test'; import assert from 'node:assert/strict';
import { buildScorecard, scorecardForCcy } from './macroScorecardEngine.js';
import { coreStore as fundStore } from './core/fundamentalCore.js';
import { coreStore as levels } from './core/econLevels.js';
const NOW = Date.parse('2026-12-23T12:00:00Z');
const d = { ism: { score: 0.5, asOf: '2026-07-01', cadence: 'monthly' }, gdp: { score: 0.1, asOf: '2026-07-01' }, retailSales: { score: -0.2, asOf: '2026-07-01', cadence: 'quarterly' },
  laborMarket: { score: 0.3, asOf: '2026-11-01', cadence: 'monthly', parts: { unemploymentTrend: { asOf: '2026-11-01', cadence: 'monthly' }, wageGrowth: { asOf: '2026-06-01', cadence: 'monthly' } } } };
test('behind is information: the staleness budget alone still decides what is counted', () => {
  const r = scorecardForCcy('CAD', d, NOW), bare = scorecardForCcy('CAD', Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.score])), NOW);
  assert.deepEqual(r.behind, ['ism', 'laborMarket']); assert.equal(r.release.ism.period, 'Jul 2026'); assert.equal(r.release.gdp.period, 'Q3 2026'); assert.equal(r.release.retailSales.behind, false);
  assert.deepEqual(r.release.laborMarket.partsBehind.map(p => [p.part, p.period]), [['wageGrowth', 'Jun 2026']]);
  assert.deepEqual(r.stale.map(s => s.dim), ['ism'], 'the 130-day budget, as before'); assert.ok(r.coverage.includes('laborMarket'), 'a dimension with a late part is still scored');
  assert.equal(r.factors.labour.score, bare.factors.labour.score); assert.equal(r.factors.demand.score, bare.factors.demand.score);
});
test('the board and fundamental-core carry it through', () => {
  const b = buildScorecard({ CAD: d }, NOW); assert.equal(b.behindCount, 2); assert.equal(b.behindDims.ism[0].ccy, 'CAD');
  const c = fundStore({ ok: true, ...b, generatedAt: new Date(NOW).toISOString() }, NOW); assert.deepEqual(c.data.currencies.CAD.behind, ['ism', 'laborMarket']); assert.equal(c.data.currencies.CAD.dimRelease.ism.behind, true); assert.ok(c.notes.some(n => /CAD ism Jul 2026/.test(n)));
});
test('econ-levels: each level has its own cadence, age, source and flag', () => {
  const s = { stores: { labor: { byCcy: { GBP: { cadence: 'quarterly', dims: { unemploymentTrend: { latestLevel: 4.7, latestDate: '2026-09-01', cadence: 'monthly', source: 'ONS' }, wageGrowth: { latestYoyPct: 2.4, latestDate: '2026-06-01', cadence: 'monthly' } } } } } }, errors: {} };
  const e = levels(s, NOW).data, g = e.ccys.GBP; assert.equal(g.unemployment.cadence, 'monthly'); assert.equal(g.unemployment.source, 'ONS'); assert.equal(g.unemployment.release.behind, false); assert.equal(g.wageGrowth.release.behind, true);
  assert.deepEqual(e.behind.map(x => `${x.ccy} ${x.level} ${x.period}`), ['GBP wageGrowth Jun 2026']);
});

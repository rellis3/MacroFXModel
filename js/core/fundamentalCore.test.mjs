// node js/core/fundamentalCore.test.mjs
import assert from 'node:assert/strict';
import { coreStore, compare, check, ranks, spearman, readingValue, dirOf, STALE_DAYS } from './fundamentalCore.js';
import { checkEnvelope } from './registry.js';
import { buildScorecard, factorBoard, topBottomPair } from '../macroScorecardEngine.js';

const now = Date.parse('2026-12-02T12:00:00Z');
// a scorecard body built by the real engine (so the fixture has its exact shape), from inline dimensions
const dims = {
  USD: { cpi: { score: 0.8, asOf: '2026-10-15' }, gdp: { score: 0.2, asOf: '2026-07-01', cadence: 'quarterly' }, laborMarket: { score: 0.3, asOf: '2026-11-01' }, rateDiff: { score: 0.1, asOf: '2026-11-01' }, tradeBalance: { score: -0.5, asOf: '2026-09-01' } },
  EUR: { cpi: { score: 0.6, asOf: '2026-10-15' }, gdp: { score: -0.6, asOf: '2026-07-01', cadence: 'quarterly' }, laborMarket: { score: -0.4, asOf: '2026-10-01' }, rateDiff: { score: -0.3, asOf: '2026-11-01' } },
  JPY: { cpi: { score: -0.2, asOf: '2026-10-15' }, rateDiff: { score: 0.5, asOf: '2026-11-01' }, gdp: { score: 0.4, asOf: '2026-07-01', cadence: 'quarterly' } },
  CHF: { cpi: { score: 0.9, asOf: '2026-09-01' } },   // newest input > STALE_DAYS old; one pillar
};
const b = buildScorecard(dims, now), board = factorBoard(b.ranked);
const sc = { ok: true, ...b, pair: topBottomPair(b.ranked), cbSentiment: { USD: { score: 0.35, meetingDate: '2026-10-28', regime: 'NEUTRAL' } },
  factors: board.factors, driver: board.driver, discontinued: { cpi: { NZD: { since: '2023-07', reason: 'gone' } } }, generatedAt: '2026-12-02T11:00:00.000Z' };

const core = coreStore(sc, now);
assert.deepEqual(checkEnvelope(core), []);
assert.equal(core.ok, true);
const U = core.data.currencies.USD;
assert.equal(U.pillars.inflation.score, 0.8);
assert.equal(U.pillars.inflation.asOf, '2026-10-15');
assert.equal(U.pillars.rates.asOf, '2026-11-01');
assert.equal(U.pillars.demand.score, null);
assert.equal(U.asOf, '2026-11-01');
assert.equal(U.composite, sc.ranked.find(r => r.ccy === 'USD').composite);   // unchanged maths
assert.equal(U.dataMomentum, Math.round(((0.2 + 0.8 + 0.3) / 3) * 100) / 100);
assert.equal(U.cbSentiment.inComposite, false);
assert.equal(core.data.currencies.EUR.dataMomentum, Math.round(((0.6 - 0.6 - 0.4) / 3) * 100) / 100);
assert.equal(core.data.currencies.CHF.dataMomentum, null);           // one pillar: below 2
assert.equal(core.data.currencies.NZD.composite, null);              // uncovered
assert.equal(core.stale, true);                                      // CHF > STALE_DAYS, and NZD/GBP/... uncovered
assert.match(core.staleWhy, new RegExp(`over ${STALE_DAYS} days: CHF`));
assert.equal(core.asOf, '2026-11-01T00:00:00.000Z');
assert.ok(core.sources.some(s => s.id === 'cpi_v1' && s.asOf === '2026-10-15T00:00:00.000Z'));
assert.ok(core.sources.some(s => s.id === '/api/macro-scorecard'));
assert.ok(core.notes.some(n => /No risk pillar/.test(n)));
assert.ok(core.notes.some(n => /NZD cpi: source discontinued/.test(n)));
assert.deepEqual(core.data.board.ranking, sc.ranked.map(r => r.ccy));
assert.equal(coreStore({ ok: false }, now).ok, false);
assert.deepEqual(checkEnvelope(coreStore(null, now)), []);

// helpers
assert.deepEqual(ranks({ A: 3, B: 1, C: 1, D: 0 }), { A: 1, B: 2.5, C: 2.5, D: 4 });
assert.equal(spearman({ A: 1, B: 2, C: 3, D: 4 }, { A: 1, B: 2, C: 3, D: 4 }), 1);
assert.equal(spearman({ A: 1, B: 2, C: 3, D: 4 }, { A: 4, B: 3, C: 2, D: 1 }), -1);
assert.equal(spearman({ A: 1, B: 2, C: 3 }, { A: 1, B: 2, C: 3 }), null);
assert.equal(readingValue('AUD growth/inflation/labour/demand −0.17 (4 factors; oldest x)'), -0.17);
assert.equal(readingValue('USD growth/inflation/labour/demand +0.37'), 0.37);
assert.equal(dirOf(0.1), 0); assert.equal(dirOf(-0.2), -1); assert.equal(dirOf(null), null);
assert.equal(check('USD', 'd', 'w', 1, 0).verdict, 'agree');
assert.equal(check('USD', 'd', 'w', 1, -1).verdict, 'differ');
assert.equal(check('USD', 'd', 'w', 1, null).verdict, 'old-missing');
assert.equal(check('USD', 'd', 'w', null, null), null);

// compare
const cmp = compare({ core, now,
  v1: { asOf: '2026-12-02T05:32:00Z', currencies: { USD: { score: 1, dir: 'BULLISH', drivers: [{ key: 'data', reading: `USD growth/inflation/labour/demand +${U.dataMomentum}` }] },
    EUR: { score: 0.4, dir: 'BULLISH', drivers: [{ key: 'data', reading: 'EUR growth/inflation/labour/demand −0.13' }] }, JPY: { score: -0.5, dir: 'NEUTRAL', drivers: [] }, CHF: { score: 0, dir: 'NEUTRAL', drivers: [] } } },
  v2: { asOf: '2026-12-02T05:40:00Z', variants: { v2: { currencies: { USD: { score: 0.8, dir: 'BULLISH', drivers: [{ key: 'data', reading: 'USD growth/inflation/labour/demand +0.60 (2 factors; oldest gdp 1 d)' }] } } } } },
  fxf: { deadband: 0.25, composite: { USD: { z: 0.5, n: 6, of: 6 }, EUR: { z: -0.4, n: 6, of: 6 }, JPY: { z: 0.1, n: 6, of: 6 }, CHF: { z: -0.3, n: 5, of: 6 } } } });
const get = (way, m, c) => cmp.rows.find(r => r.way === way && r.measure.startsWith(m) && r.ccy === c);
assert.equal(get('bias-v1-data', 'data momentum', 'USD').verdict, 'agree');
assert.equal(get('bias-v1-data', 'data momentum', 'EUR').verdict, 'agree');
assert.equal(get('bias-v2-data', 'data momentum', 'USD').verdict, 'differ');
const eurDir = get('bias-v1', 'direction', 'EUR');
assert.equal(eurDir.core, -1); assert.equal(eurDir.other, 1); assert.equal(eurDir.verdict, 'differ'); assert.match(eurDir.note, /OPPOSITE/);
assert.equal(get('fx-factors', 'direction', 'USD').verdict, 'agree');
assert.ok(cmp.summary.oppositeDirections.includes('EUR bias-v1'));
assert.equal(typeof cmp.summary.rankRho['bias-v1'], 'number');
assert.equal(cmp.summary.checks, cmp.rows.length);
assert.equal(cmp.summary.checks, cmp.summary.agree + cmp.summary.differ + cmp.summary.missing);
console.log('fundamentalCore core: ok');

// the quant check (js/core/quality.js): a composite that is not the mean of its pillars is withheld (the scorecard's maths is never recomputed here)
{
  const { coreStore: cs, PILLARS: P } = await import('./fundamentalCore.js');
  const NOW = Date.parse('2026-12-03T12:00:00Z');
  const row = (ccy, comp, scores) => ({ ccy, composite: comp, factorsScored: scores.filter(x => x != null).length, factorsTotal: 6,
    factors: Object.fromEntries(P.map((p, i) => [p, scores[i] == null ? null : { label: p, score: scores[i], dims: [p], coverage: 1 }])), asOf: Object.fromEntries(P.map(p => [p, '2026-10-01'])), dims: Object.fromEntries(P.map(p => [p, 0.1])) });
  const sc = { ok: true, generatedAt: '2026-12-03T06:00:00Z', ranked: [row('USD', 0.2, [0.1, 0.3, null, null, null, null]), row('EUR', 0.9, [0.1, 0.3, null, null, null, null])] };
  const c = cs(sc, NOW);
  assert.equal(c.quality.byKey.USD, 'warn');                                     // 2 of 6 pillars: thin, kept
  assert.equal(c.data.currencies.USD.composite, 0.2);
  assert.equal(c.quality.byKey.EUR, 'fail'); assert.equal(c.data.currencies.EUR.composite, null); assert.match(c.data.currencies.EUR.withheld, /mean of its pillars/);
  console.log('fundamentalCore quality: ok');
}

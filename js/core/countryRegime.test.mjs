// node js/core/countryRegime.test.mjs
import assert from 'node:assert/strict';
import { coreStore, quadrantOf, stateOf, CCYS, ECONOMIES, RULES, QUADRANTS } from './countryRegime.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-19T10:00:00Z');
const P = (score, asOf = '2026-11-01') => ({ score, asOf });
const eco = (g, l, d, i) => ({ pillars: { growth: g == null ? null : P(g), labour: l == null ? null : P(l), demand: d == null ? null : P(d), inflation: i == null ? null : P(i), rates: P(0.1), external: P(0) } });
const fundamental = { asOf: '2026-12-18T00:00:00.000Z', data: { currencies: {
  USD: eco(0.5, 0.4, 0.3, -0.4),     // goldilocks
  EUR: eco(0.4, 0.2, 0.3, 0.5),      // reflation
  GBP: eco(-0.5, -0.3, -0.4, 0.6),   // stagflation
  JPY: eco(-0.4, -0.2, -0.3, -0.5),  // deflation
  CHF: eco(0.05, 0.1, -0.05, -0.4),  // growth flat: mixed, leaning goldilocks
  CAD: eco(0.6, null, null, 0.3),    // one growth leg: thin
  AUD: eco(0.3, 0.3, 0.3, null),     // no inflation pillar: no read
  NZD: { pillars: {} },              // nothing
} } };
const cbPricing = { asOf: '2026-12-19T07:30:00.000Z', data: { banks: { USD: { m12: { bp: -60, w1Bp: -5 }, source: { asOf: '2026-12-18' } }, EUR: { m12: { bp: 10 } }, JPY: { m12: { bp: 40 } } } } };
const series = { USD: { now: { regime: 'goldilocks', label: 'Goldilocks', since: '2026-08', months: 4, previous: { regime: 'reflation' } } },
  GBP: { now: { regime: 'deflation', label: 'Deflation / risk-off', since: '2026-12', months: 1, previous: { regime: 'stagflation' } } } };

// the pure pieces
assert.equal(stateOf(0.2), 'UP'); assert.equal(stateOf(-0.2), 'DOWN'); assert.equal(stateOf(0.1), 'FLAT'); assert.equal(stateOf(NaN), null);
assert.deepEqual(quadrantOf(0.5, -0.5), { quadrant: 'goldilocks', lean: 'goldilocks', clear: true });
assert.deepEqual(quadrantOf(0.05, 0.5), { quadrant: null, lean: 'reflation', clear: false });
assert.deepEqual(quadrantOf(NaN, 0.5), { quadrant: null, lean: null, clear: false });
assert.equal(RULES.band, 0.15);

const e = coreStore({ fundamental, cbPricing, series }, now), E = e.data.economies;
assert.deepEqual(checkEnvelope(e), []);
assert.equal(e.dataset, 'country-regime'); assert.equal(e.layer, 3);
assert.deepEqual(Object.keys(E), CCYS); assert.equal(ECONOMIES.length, 8);
// one quadrant each
assert.equal(E.USD.quadrant, 'goldilocks'); assert.equal(E.EUR.quadrant, 'reflation'); assert.equal(E.GBP.quadrant, 'stagflation'); assert.equal(E.JPY.quadrant, 'deflation');
assert.equal(E.USD.growth, 0.4); assert.equal(E.USD.inflation, -0.4); assert.equal(E.USD.label, QUADRANTS.goldilocks.label);
// inside the band: no clear quadrant, a lean, and the line says MIXED
assert.equal(E.CHF.quadrant, null); assert.equal(E.CHF.lean, 'goldilocks'); assert.equal(E.CHF.clear, false); assert.match(E.CHF.line, /MIXED, leaning goldilocks/);
// thin and missing reads are flagged, never invented
assert.equal(E.CAD.thin, true); assert.equal(E.CAD.quadrant, 'reflation');
assert.equal(E.AUD.lean, null); assert.equal(E.AUD.thin, true); assert.match(E.AUD.line, /not enough scored pillars/);
assert.equal(E.NZD.lean, null); assert.equal(E.NZD.growth, null);
assert.equal(e.stale, true); assert.match(e.staleWhy, /no read: AUD, NZD/);
assert.ok(e.quality.issues.some(x => x.key === 'CAD' && x.id === 'thin'));
// policy path words
assert.equal(E.USD.policy.stance, 'cuts priced'); assert.equal(E.EUR.policy.stance, 'on hold priced'); assert.equal(E.JPY.policy.stance, 'hikes priced'); assert.equal(E.GBP.policy, null);
// the series quadrant beside it: agreement and disagreement both shown
assert.equal(E.USD.series.agrees, true); assert.equal(E.GBP.series.agrees, false); assert.match(E.GBP.line, /series method reads/);
assert.ok(e.quality.issues.some(x => x.key === 'GBP' && x.id === 'methods'));
assert.equal(E.JPY.series, null);
// markets: the DAX reads the euro area, and says so
assert.deepEqual(E.EUR.markets, ['DE40']); assert.match(E.EUR.note, /Germany/); assert.deepEqual(E.JPY.markets, ['JP225']);
assert.equal(e.data.counts.goldilocks, 2); assert.equal(e.data.counts.reflation, 2);
// stale data is named
{ const old = structuredClone(fundamental); for (const k of ['growth', 'labour', 'demand', 'inflation']) old.data.currencies.USD.pillars[k].asOf = '2026-06-01';
  const x = coreStore({ fundamental: old, cbPricing }, now); assert.match(x.staleWhy, /USD newest input 2026-06-01/); assert.ok(x.quality.issues.some(i => i.key === 'USD' && i.id === 'schedule')); }
// nothing held: an honest empty answer
{ const x = coreStore({}, now); assert.equal(x.ok, false); assert.deepEqual(checkEnvelope(x), []); assert.equal(x.data.economies.USD.lean, null); }
// it never claims to forecast
assert.match(e.notes[0], /NOT A FORECAST/);
console.log('countryRegime: ok');

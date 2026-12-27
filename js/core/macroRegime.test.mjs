// node js/core/macroRegime.test.mjs: the macro regime's pillars, composite and envelope (js/core/macroRegime.js).
import assert from 'node:assert/strict';
import * as M from './macroRegime.js';
import { checkEnvelope } from './registry.js';

const NOW = Date.parse('2026-12-07T00:20:00Z');
const fci = { regions: [{ region: 'US', name: 'United States', ok: true, asOf: '2026-12-03', index: 1.2, chg1w: -0.2, chg1m: 0.5, coverage: 0.8,
  parts: [{ key: 'y2', label: '2y yield', held: true, inIndex: true, z: 1.7, contribution: 0.34, value: 4.86, asOf: '2026-12-03' }, { key: 'y10', label: '10y yield', held: true, inIndex: true, z: 2.4, contribution: 0.48, value: 5.08, asOf: '2026-12-03' }] }] };
const credit = { rows: [{ id: 'BAMLH0A0HYM2', label: 'US high yield', oas: 348, asOf: '2026-12-03', chg20d: 0, pctile1y: 96, pctile5y: 91 }, { id: 'BAMLC0A0CM', label: 'US investment grade', oas: 93, asOf: '2026-12-03', chg20d: 0, pctile5y: 77 }] };
const flags = { flags: [{ key: 'hy_speed', value: -29, on: false, label: 'Credit widening fast' }], available: 5, move: { level: 90, pct1y: 85, chg20: -3, asOf: '2026-12-04' } };
const cbPricing = { data: { banks: { USD: { policy: 3.875, source: { asOf: '2026-12-06T07:30:00Z' }, next: { date: '2026-12-09', stepBp: 27 }, m12: { bp: 80, w1Bp: 10 } }, EUR: { m12: { bp: -40, w1Bp: 0 } } } } };
const liquidity = { items: [{ label: 'Net liquidity', value: 5774, asOf: '2026-12-02', chg4w: -150, pctile: 10 }, { label: 'Reverse repo', value: 0.5, asOf: '2026-12-04', pctile: 6 }] };
const funding = { flags: ['sofrVol', 'rrp'], items: [{ id: 'swaplines', label: 'Fed swap lines drawn', unit: '$bn', stat: { date: '2026-12-02', value: 0.1, change: -0.05, pctile: 36 }, state: 'quiet' }, { id: 'sofrVol', label: 'SOFR volume', unit: '$bn', stat: { date: '2026-12-03', value: 3298, pctile: 99 }, state: 'record' }, { id: 'rrp', label: 'RRP', unit: '$bn', stat: { date: '2026-12-04', value: 0.5, pctile: 11 }, state: 'buffer gone' }] };
const riskState = { asOf: '2026-12-07T05:00:00Z', data: { direction: 'risk-off', score: -1.25, components: { v: { label: 'VIX', reading: 'VIX 21.7', d: -2, asOf: '2026-12-04' } } } };
const regime = { now: { regime: 'reflation', label: 'Reflation', what: 'growth improving, inflation rising', months: 2, since: '2026-10', scores: { growth: 0, inflation: 0.8 } }, currencies: { USD: { now: { regime: 'reflation', months: 2 } } } };
const surprise = { data: { ccys: { USD: { score: 0.23, lastPrint: '2026-12-04T15:00:00Z', nRecent: 98 } } } };

// pillars
const fc = M.fcPillar(fci); assert.equal(fc.score, -1.2); assert.equal(fc.trend, -1, 'FCI up 0.5 in a month = tightening');
const cr = M.creditPillar(credit, flags); assert.equal(cr.score, -1, '91st pct of 5y = wide'); assert.equal(cr.trend, 1, 'narrowed 29bp in 5 prints = easing');
assert.match(cr.line, /91st percentile/);
const ra = M.ratesPillar(cbPricing, fci, flags); assert.equal(ra.score, -2, 'hikes priced -1, 2y z 1.7 -0.5, MOVE 85th -0.5'); assert.equal(ra.trend, -1, '+10bp repricing in a week');
assert.match(ra.line, /HIKE 80bp/); assert.match(ra.line, /1 of 2 G10 banks priced to hike, 1 to cut/);
const pl = M.plumbingPillar(liquidity, funding); assert.equal(pl.score, -2, 'two flags -1.5, net liquidity -150bn -0.5'); assert.equal(pl.trend, -1);
const bk = M.bankingPillar(funding, null); assert.equal(bk.score, 0);
assert.equal(M.creditPillar(null).missing, true);
{ // the "5y" percentile names the window it really had (FRED serves ICE BofA from 2023-12-12 only); score unchanged
  const hyRow = { id: 'BAMLH0A0HYM2', label: 'US high yield', oas: 376, chg20d: 56, pctile1y: 99, pctile5y: 98, pctile5yWindow: { n: 786, from: '2023-12-12', years: 3, full: false } };
  const c3 = M.creditPillar({ rows: [hyRow] }, null); assert.match(c3.line, /98th percentile of 3 years \(all FRED serves\)/); assert.equal(c3.score, -2);
}

// the envelope: composite over the held conditions pillars, growth kept out of the average
const env = M.coreStore({ fci, credit, flags, cbPricing, liquidity, funding, riskState, regime, surprise }, NOW);
assert.deepEqual(checkEnvelope(env), []);
assert.equal(env.ok, true);
const cond = env.data.pillars.filter(p => p.kind === 'conditions' && p.score != null);
assert.equal(env.data.composite.score, Math.round(cond.reduce((s, p) => s + p.score, 0) / cond.length * 100) / 100);
assert.equal(env.data.composite.state, 'TIGHT');
assert.equal(env.data.pillars.find(p => p.id === 'growth').state, 'REFLATION');
assert.equal(env.data.pillars.find(p => p.id === 'growth').score, null, 'growth is a descriptor, never scored into conditions');
assert.ok(env.data.pillars.every(p => p.evidence.length > 0), 'every pillar names its verdicts');
assert.equal(env.data.byCcy.USD.priced12mBp, 80);
assert.match(env.data.headline, /^Conditions TIGHT/);

// too few pillars: no composite, a fail, ok false
{
  // the BIS credit cycle rides beside the credit pillar and each currency, and moves no score
  const creditCycle = { period: '2026-Q2', asOf: '2026-06-30', rows: [{ ccy: 'USD', band: 'below trend', gap: { value: -9.4, chg1y: 2.6 }, dsr: { value: 14.2, chg1y: -0.3, pctile: 20 } }] };
  const withCycle = M.coreStore({ fci, credit, flags, cbPricing, liquidity, funding, riskState, regime, surprise, creditCycle }, NOW);
  const a = env.data.pillars.find(p => p.id === 'credit'), b = withCycle.data.pillars.find(p => p.id === 'credit');
  assert.equal(b.score, a.score); assert.equal(b.asOf, a.asOf); assert.equal(b.inputs.length, a.inputs.length + 2);
  assert.deepEqual(withCycle.data.composite, env.data.composite);
  assert.equal(withCycle.data.byCcy.USD.creditCycle.gapPp, -9.4); assert.equal(withCycle.data.byCcy.EUR.creditCycle, null);
}
const thin = M.coreStore({ fci }, NOW);
assert.equal(thin.ok, false); assert.equal(thin.data.composite.score, null); assert.equal(thin.quality.status, 'fail');
// the liquidity board names which TGA it shows; the plumbing pillar still finds it
const pp = M.plumbingPillar({ items: [...liquidity.items, { label: 'Treasury cash (TGA, H.4.1 week average)', value: 867.5, asOf: '2026-12-09', chg4w: 10 }] }, null);
assert.ok(pp.inputs.some(x => /Treasury cash \(TGA\)/.test(x.label ?? x.name ?? JSON.stringify(x)) && JSON.stringify(x).includes('867.5')), 'TGA input found under the new label');
// ── the transmission note (2026-12-14): the identity split into its legs, and who takes the next drain ──────────────
const tItems = (rrpValue, rrpChg) => ({ items: [
  { label: 'Net liquidity', value: 5760, chg4w: -118, asOf: '2026-12-10' },
  { label: 'Fed balance sheet', value: 6680, chg4w: -28, asOf: '2026-12-10' },
  { label: 'Treasury cash (TGA, H.4.1 week average)', value: 867.5, chg4w: 82, asOf: '2026-12-10' },
  { label: 'Reverse repo', value: rrpValue, chg4w: rrpChg, asOf: '2026-12-10' },
  { label: 'Bank reserves', value: 2980, chg4w: -96, asOf: '2026-12-10' },
] });
// the signs ARE the identity: net = WALCL - TGA - RRP, so a rising TGA or RRP subtracts
const tr = M.plumbingPillar(tItems(0.1, -8), null).transmission;
assert.deepEqual(tr.legs.map(l => [l.id, l.contribution]), [['walcl', -28], ['tga', -82], ['rrp', 8]], 'each leg contributes with the identity\'s sign');
assert.equal(tr.driver, 'tga', 'the biggest absolute contribution names the driver');
assert.equal(tr.residual, -118 - (-28 - 82 + 8), 'residual = net minus the legs (weekly H.4.1 against a daily RRP)');
// an empty facility: the drain reaches reserves, and the note says so
assert.equal(tr.absorber, 'reserves');
assert.match(tr.line, /nothing sits between a Treasury rebuild and bank reserves/);
assert.match(tr.line, /reserves \(\$2\.98tn\)/, 'reserves printed in $tn');
assert.match(tr.line, /too small to tell \(funding-stress/, 'the corridor watch carries its own verdict');
// a facility with a balance: it absorbs first, and the corridor watch is not raised
const tr2 = M.plumbingPillar(tItems(2200, 85), null).transmission;
assert.equal(tr2.absorber, 'rrp');
assert.match(tr2.line, /still holds \$2200bn/);
assert.ok(!/funding-stress/.test(tr2.line), 'no reserve-scarcity watch while the buffer is there');
assert.equal(M.RULES.plumbing.rrpBufferBn, 50, 'the buffer cut-off is frozen and declared');
// the note never invents a direction or a score
assert.equal(M.plumbingPillar(tItems(0.1, -8), null).score, -0.5, 'the score is the pre-existing net-liquidity rule alone (-118bn past the -100bn cut-off); the note adds nothing to it');
// held only when a leg is held
assert.equal(M.plumbingPillar({ items: [{ label: 'Net liquidity', value: 5760, chg4w: -118, asOf: '2026-12-10' }] }, null).transmission, null, 'no legs, no note');
// it reaches the pillar shape the readers get
const tStore = M.coreStore({ fci, credit, liquidity: tItems(0.1, -8), funding, riskState, regime }, NOW);
const tP = tStore.data.pillars.find(p => p.id === 'plumbing');
assert.ok(tP.transmission?.line, 'the note travels on the pillar out of coreStore');
assert.ok(tStore.notes.some(n => /transmission note/.test(n)), 'the envelope says what the note is');

console.log('macroRegime: ok');

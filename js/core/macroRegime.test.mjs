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
const thin = M.coreStore({ fci }, NOW);
assert.equal(thin.ok, false); assert.equal(thin.data.composite.score, null); assert.equal(thin.quality.status, 'fail');
// the liquidity board names which TGA it shows; the plumbing pillar still finds it
const pp = M.plumbingPillar({ items: [...liquidity.items, { label: 'Treasury cash (TGA, H.4.1 week average)', value: 867.5, asOf: '2026-12-09', chg4w: 10 }] }, null);
assert.ok(pp.inputs.some(x => /Treasury cash \(TGA\)/.test(x.label ?? x.name ?? JSON.stringify(x)) && JSON.stringify(x).includes('867.5')), 'TGA input found under the new label');
console.log('macroRegime: ok');

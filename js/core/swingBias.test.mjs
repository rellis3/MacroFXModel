// node js/core/swingBias.test.mjs
import assert from 'node:assert/strict';
import { coreStore, xsZ, decide, readLabel, CCYS, PAIRS, RULES, INPUTS, LAYERS } from './swingBias.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-06T14:40:00Z');
// A synthetic world where every input agrees: strength falls in CCYS order USD > EUR > ... > NZD (rank i -> value 3.5 - i).
const lin = Object.fromEntries(CCYS.map((c, i) => [c, 3.5 - i]));
const pillar = v => ({ score: v / 4, asOf: '2026-11-01' });
const fundamental = { asOf: '2026-12-01T00:00:00.000Z', data: { currencies: Object.fromEntries(CCYS.map(c => [c, { ccy: c,
  pillars: { growth: pillar(lin[c]), inflation: pillar(lin[c]), labour: pillar(lin[c]), demand: pillar(lin[c]), external: pillar(lin[c]) } }])) } };
const cbPricing = { asOf: '2026-12-06T07:30:00.000Z', data: { banks: Object.fromEntries(CCYS.map(c => [c, { m12: { bp: lin[c] * 10, w1Bp: lin[c] }, source: { asOf: '2026-12-05' } }])) } };
const taylor = { fetchedAt: '2026-12-06T14:00:00.000Z', rows: CCYS.map(c => ({ ccy: c, ok: true, rule: 3 + lin[c] / 2, market: 3, inputs: { market: { asOf: '2026-12-06T07:30:00.000Z' } } })) };
const fz = v => ({ z: v / 2, asOf: '2026-12-04' });
const factors = { at: '2026-12-06T14:35:00.000Z', rows: CCYS.map(c => ({ ccy: c, factors: { value: fz(lin[c]), carry: fz(lin[c]), surprise: fz(lin[c]), risk: fz(lin[c]), priceMom: fz(lin[c]) } })) };
const cot = { asOf: '2026-12-01T00:00:00.000Z', data: { release: '2026-12-04T20:30:00.000Z', markets: Object.fromEntries(CCYS.map(c => [c, { pct: 50, release: '2026-12-04T20:30:00.000Z' }])) } };
const riskState = { asOf: '2026-12-05T00:00:00.000Z', data: { direction: 'risk-on', score: 1 } };
const vol = { asOf: '2026-12-05T23:00:00.000Z', data: { computedAt: '2026-12-05T23:00:00.000Z', instruments: Object.fromEntries(PAIRS.map(k => [k, { ladder: { sigma_daily_pct: 0.4 } }])) } };
const inputs = { fundamental, cbPricing, taylor, factors, cot, riskState, vol };

// cross-sectional z: mean 0, sd 1, clipped, needs five currencies
{ const z = xsZ({ a: 1, b: 2, c: 3, d: 4, e: 5 }); assert.ok(Math.abs(Object.values(z).reduce((s, v) => s + v, 0)) < 1e-9); assert.ok(z.e > 1.4 && z.e < 1.42);
  assert.deepEqual(xsZ({ a: 1, b: 2, c: 3, d: null }), { a: null, b: null, c: null, d: null });
  assert.ok(Object.values(xsZ({ a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, h: 1e6 })).every(v => Math.abs(v) <= RULES.zClip)); }

// the priors: direction weight only on the four direction layers, summing to 0.9; no X-evidence input is weighted
assert.equal(+LAYERS.reduce((s, l) => s + l.w, 0).toFixed(6), 0.9);
for (const i of INPUTS) if (i.evidence === 'X') assert.equal(i.weighted, false, `${i.key} is tested-null and must not be weighted`);
for (const i of INPUTS.filter(x => x.weighted)) assert.ok(LAYERS.find(l => l.id === i.layer).w > 0, `${i.key} is weighted on a zero-weight layer`);

const out = coreStore(inputs, now);
assert.deepEqual(checkEnvelope(out), []);
assert.equal(out.ok, true);
assert.equal(out.dataset, 'swing-bias');
assert.equal(out.quality.counts.fail, 0);
// agreement everywhere -> the ranking is the planted order, full coverage
assert.deepEqual(out.data.ranking, CCYS);
for (const c of CCYS) assert.equal(out.data.currencies[c].coverage, 1);
// a pair is base minus quote; its pushes add up to its score
for (const k of PAIRS) { const p = out.data.pairs[k], s = out.data.currencies[p.base].score - out.data.currencies[p.quote].score;
  assert.ok(Math.abs(p.score - s) < 0.002, k); assert.ok(Math.abs(Object.values(p.contribs).reduce((a, v) => a + (v ?? 0), 0) - p.score) < 0.01, k); }
// the book: only top-2 (USD, EUR) against bottom-2 (AUD, NZD), all beyond the band
assert.deepEqual(out.data.book.map(b => b.pair).sort(), ['AUDUSD', 'EURAUD', 'EURNZD', 'NZDUSD'].sort());
assert.equal(out.data.pairs.AUDUSD.decision.call, 'SHORT');
assert.equal(out.data.pairs.EURNZD.decision.call, 'LONG');
assert.equal(out.data.pairs.EURUSD.decision.call, 'NO VIEW');
assert.ok(out.data.pairs.EURUSD.decision.reasons.length >= 1);
// stop = stopK x sigma; notional = risk / stop
assert.equal(out.data.pairs.EURNZD.decision.stopPct, +(RULES.stopK * 0.4).toFixed(3));
assert.equal(out.data.pairs.EURNZD.decision.notionalPctOfEquity, +(RULES.riskPct / (RULES.stopK * 0.4) * 100).toFixed(2));

// shown-only inputs never move the score: flip price trend and risk, nothing changes
{ const f2 = { ...factors, rows: factors.rows.map(r => ({ ...r, factors: { ...r.factors, priceMom: fz(-lin[r.ccy]), risk: fz(-lin[r.ccy]) } })) };
  const o2 = coreStore({ ...inputs, factors: f2 }, now);
  for (const c of CCYS) assert.equal(o2.data.currencies[c].score, out.data.currencies[c].score); }

// a thin currency (no pricing, no Taylor row) is left unranked and cannot open a pair; it never pushes others out of the groups
{ const b = { ...cbPricing.data.banks }; delete b.NZD;
  const o3 = coreStore({ ...inputs, cbPricing: { ...cbPricing, data: { banks: b } }, taylor: { ...taylor, rows: taylor.rows.filter(r => r.ccy !== 'NZD') } }, now);
  assert.ok(o3.data.currencies.NZD.coverage < RULES.minCoverage);
  assert.ok(!o3.data.ranking.includes('NZD') && o3.data.unranked.includes('NZD'));
  assert.equal(o3.data.pairs.EURNZD.decision.call, 'NO VIEW');
  assert.equal(o3.data.pairs.AUDUSD.decision.call, 'SHORT');   // AUD is now bottom-2 of seven
  assert.ok(o3.quality.issues.some(i => i.key === 'ccy:NZD')); }

// an extreme crowd on the same side cuts size
{ const d = decide({ base: 'USD', quote: 'NZD', score: 1, coverage: 1 }, { USD: 1, EUR: 2, GBP: 3, JPY: 4, CHF: 5, CAD: 6, AUD: 7, NZD: 8 }, { USD: 95, NZD: 50 }, 0.5);
  assert.equal(d.call, 'LONG'); assert.equal(d.sizeMult, RULES.crowdSize); assert.match(d.crowd, /extremely long USD/); }
// the read label: words only, same thresholds as the rules
assert.equal(readLabel(1.2), 'STRONG BULLISH'); assert.equal(readLabel(-0.6), 'BEARISH'); assert.equal(readLabel(0.3), 'LEAN BULLISH');
assert.equal(readLabel(-0.1), 'NEUTRAL'); assert.equal(readLabel(null), 'NO DATA');
for (const k of PAIRS) assert.equal(out.data.pairs[k].read, readLabel(out.data.pairs[k].score), k);
// nothing held -> not ok, still a valid envelope
{ const e = coreStore({}, now); assert.deepEqual(checkEnvelope(e), []); assert.equal(e.ok, false); assert.equal(e.data.book.length, 0); }

console.log('swing bias core: ok');

// js/terminal/factorScorecardCore.test.mjs: the G10 factor scorecard core, from fixed fixtures (no network).
//   node --test js/terminal/factorScorecardCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  G10, FACTORS, EVIDENCE_FOR, COMPOSITE_KEYS, zScores, monthsBack, valueOnOrBefore, carryFactor, ratesMomentum, valueFactor, ccyLevels, basketReturns,
  priceMomentum, cotLongPct, positioningFactor, surpriseFactor, riskBeta, totFactor, appliesTo, composite, compositeDir, factorRelation, evidenceTags, buildScorecard,
} from './factorScorecardCore.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import './callOfRecord.js';

const near = (a, b, tol = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} vs ${b}`);

// weekday dates ending 2026-11-27, oldest first
function weekdays(n, end = '2026-11-27') {
  const out = []; let t = Date.parse(`${end}T00:00:00Z`);
  while (out.length < n) { const d = new Date(t); if (d.getUTCDay() % 6) out.unshift(d.toISOString().slice(0, 10)); t -= 864e5; }
  return out;
}

test('z computation: (x - mean) / sample sd over the currencies that have a value; too few or no spread gives null', () => {
  const z = zScores({ A: 1, B: 2, C: 3, D: 4, E: null });
  // mean 2.5, sample sd sqrt(5/3) = 1.29099
  near(z.A, -1.16, 0.005); near(z.D, 1.16, 0.005); assert.equal(z.E, null);
  near(z.A + z.B + z.C + z.D, 0, 0.02, 'a cross-sectional z sums to zero');
  assert.deepEqual(zScores({ A: 1, B: 2, C: 3 }), { A: null, B: null, C: null }, 'fewer than 4: no z');
  assert.deepEqual(zScores({ A: 2, B: 2, C: 2, D: 2 }), { A: null, B: null, C: null, D: null }, 'no spread: no z');
  const big = zScores({ A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0, K: 0, L: 100 });
  assert.equal(big.L, 3, 'clipped at +3');
});

test('calendar windows: months back clamp to month end; value on or before a date', () => {
  assert.equal(monthsBack('2026-03-31', 1), '2026-02-28');
  assert.equal(monthsBack('2026-11-27', 12), '2025-11-27');
  const s = [{ date: '2026-01-02', value: 1 }, { date: '2026-01-05', value: 2 }];
  assert.equal(valueOnOrBefore(s, '2026-01-04').value, 1); assert.equal(valueOnOrBefore(s, '2026-01-01'), null);
});

test('carry: policy rate minus the G10 average in bp, Fed at its range midpoint as given', () => {
  const rates = { USD: { rate: 3.875, asOf: '2026-11-29' }, EUR: { rate: 2.5 }, GBP: { rate: 4 }, JPY: { rate: 1.227 }, AUD: { rate: 4.85 }, NZD: { rate: 2.75 }, CAD: { rate: 2.5 }, CHF: { rate: 0 } };
  const c = carryFactor(rates), avg = (3.875 + 2.5 + 4 + 1.227 + 4.85 + 2.75 + 2.5 + 0) / 8;
  near(c.g10Avg, avg, 0.001); assert.equal(c.value.AUD, Math.round((4.85 - avg) * 100)); assert.ok(c.z.AUD > 0 && c.z.CHF < 0);
  assert.equal(c.asOf.USD, '2026-11-29');
  assert.ok(c.z.AUD === Math.max(...G10.map(k => c.z[k])) && c.z.CHF === Math.min(...G10.map(k => c.z[k])), 'highest payer top, CHF bottom');
});

test('rates momentum: 1m and 3m 2y change vs the others; missing NZ / CH and stale series are left out and named', () => {
  const d = weekdays(80), mk = slope => d.map((date, i) => ({ date, value: 3 + slope * i }));
  const y2 = { USD: mk(0.001), EUR: mk(0.002), GBP: mk(-0.001), JPY: mk(0), CAD: mk(-0.002), AUD: mk(0.003).slice(0, 60) };
  const m = ratesMomentum(y2);
  assert.equal(m.z.NZD, null); assert.equal(m.z.CHF, null); assert.match(m.detail.NZD, /no daily 2y/);
  assert.equal(m.z.AUD, null, 'AUD last point is 20 weekdays old: stale'); assert.match(m.detail.AUD, /stale/);
  assert.ok(m.z.EUR > m.z.USD && m.z.USD > m.z.JPY && m.z.JPY > m.z.GBP && m.z.GBP > m.z.CAD);
  assert.ok(m.ch1.EUR > 0 && m.ch3.EUR > m.ch1.EUR, 'bp changes, 3m larger than 1m on a steady rise');
});

test('value: the REER own-history z turned so cheap is positive', () => {
  const v = valueFactor([{ ccy: 'USD', z: 1.45, devPct: 15.2, period: '2026-10', label: 'expensive' }, { ccy: 'JPY', z: -2.1, devPct: -30, period: '2026-10' }]);
  assert.equal(v.z.USD, -1.45); assert.equal(v.z.JPY, 2.1); assert.equal(v.z.EUR, null); assert.equal(v.asOf.USD, '2026-10');
});

// eight currencies; EUR rises 0.1% a day, JPY falls 0.1% a day vs USD, the others flat; SPX alternates so the betas are identifiable
function fxFixture(n = 300) {
  const d = weekdays(n), bars = {};
  const path = { EUR_USD: i => 1.1 * Math.exp(0.001 * i), GBP_USD: () => 1.3, AUD_USD: i => 0.66 * Math.exp(0.004 * (i % 2 ? 1 : -1) / 2), NZD_USD: () => 0.55,
    USD_JPY: i => 150 * Math.exp(0.001 * i), USD_CAD: () => 1.4, USD_CHF: i => 0.8 * Math.exp(0.003 * (i % 2 ? 1 : -1) / 2) };
  for (const [s, f] of Object.entries(path)) bars[s] = d.map((date, i) => ({ date, close: f(i) }));
  const spx = d.map((date, i) => ({ date, close: 6000 * Math.exp(0.01 * (i % 2 ? 1 : -1) / 2) }));
  return { d, bars, spx };
}

test('price momentum: return against the equal-weight basket of the other seven; USD = 1; USD-base legs inverted', () => {
  const { bars } = fxFixture();
  const L = ccyLevels(bars);
  assert.deepEqual(L.ccys.sort(), [...G10].sort()); assert.ok(L.levels.USD.every(v => v === 1));
  near(L.levels.JPY.at(-1) * 150 * Math.exp(0.001 * (L.dates.length - 1)), 1, 1e-9, 'JPY level = 1 / USDJPY');
  const br = basketReturns(L, 0, L.dates.length - 1);
  near(G10.reduce((s, c) => s + br[c], 0), 0, 1e-12, 'basket returns sum to zero');
  const p = priceMomentum(L);
  assert.ok(p.z.EUR > 0 && p.z.JPY < 0, 'EUR rose, JPY fell');
  assert.ok(p.ret.m12.EUR > p.ret.m3.EUR && p.ret.m3.EUR > p.ret.m1.EUR);
});

test('risk beta: 60-day beta to the S&P; a currency that rises with the index is positive, one that falls with it (haven) negative', () => {
  const { bars, spx } = fxFixture();
  const L = ccyLevels(bars), rb = riskBeta(L, spx);
  assert.equal(rb.n, 60);
  // AUDUSD rises on the days the S&P rises; USDCHF rises then too, so the franc FALLS with the S&P: the haven way round
  assert.ok(rb.value.AUD > 0, `AUD moves with the S&P: ${rb.value.AUD}`);
  assert.ok(rb.value.CHF < 0, `CHF moves against the S&P: ${rb.value.CHF}`);
  assert.ok(rb.z.AUD > 0 && rb.z.CHF < 0);
  assert.equal(riskBeta(L, spx.slice(-20)).value.AUD, null, 'too few shared days: no beta');
});

// ── the COT sign, the one most likely to go wrong ──
test('COT sign: USD-base rows (JPY, CAD, CHF) are turned back to "long the currency"; EUR/GBP/AUD/NZD pass through', () => {
  const inst = {
    EURUSD: { sym: 'EUR', pct: 1 }, GBPUSD: { sym: 'GBP', pct: 37 }, AUDUSD: { sym: 'AUD', pct: 68 }, NZDUSD: { sym: 'NZD', pct: 20 },
    USDJPY: { sym: 'JPY', pct: 26 }, USDCAD: { sym: 'CAD', pct: 51 }, USDCHF: { sym: 'CHF', pct: 91 },   // instrument terms: long USDCHF = SHORT franc
  };
  assert.equal(cotLongPct(inst, 'EUR'), 1, 'EURUSD pct 1 = specs very short the euro');
  assert.equal(cotLongPct(inst, 'CHF'), 9, 'USDCHF pct 91 = specs very SHORT the franc (9th pct long CHF)');
  assert.equal(cotLongPct(inst, 'JPY'), 74, 'USDJPY pct 26 = 74th pct long the yen');
  assert.equal(cotLongPct(inst, 'CAD'), 49);
  const p = positioningFactor({ reportDate: '2026-11-17', instruments: inst });
  assert.ok(p.z.CHF < -1 && p.z.EUR < -1.5, 'both crowded SHORT the currency: negative');
  assert.ok(p.z.JPY > 0, 'specs long yen: positive');
  // USD derived: 100 minus the mean of the seven long-currency percentiles
  const m = (1 + 37 + 68 + 20 + 74 + 49 + 9) / 7;
  assert.equal(p.value.USD, Math.round(100 - m)); assert.match(p.detail.USD, /derived/);
  assert.equal(p.asOf.EUR, '2026-11-17');
  // in the composite positioning is contrarian: crowded short the franc counts FOR the franc
  const f = FACTORS.find(x => x.key === 'positioning'); assert.equal(f.orient, -1);
});

test('retail where held: % long the currency, USD-base pairs turned', () => {
  const p = positioningFactor(null, { EUR_USD: 63.5, GBP_USD: 60, AUD_USD: 64.2, NZD_USD: 70, USD_JPY: 30, USD_CAD: 40, USD_CHF: 25 });
  assert.equal(p.retailLong.EUR, 63.5); assert.equal(p.retailLong.JPY, 70); assert.equal(p.retailLong.CHF, 75);
  assert.equal(p.z.EUR, null, 'retail alone does not make a COT z');
});

test('surprise: a broken (|score| > 10) index is left out and named, not ranked', () => {
  const s = surpriseFactor({ USD: { score: 0.36 }, EUR: { score: 1.5e12 }, JPY: { score: -0.19 }, AUD: { score: -0.08 }, GBP: { score: 0.24 }, NZD: { score: 0.43 }, CHF: { score: -2.5e12 }, CAD: { score: 1.9e12 } });
  assert.deepEqual(s.faulted.sort(), ['CAD', 'CHF', 'EUR']);
  assert.equal(s.z.EUR, null); assert.ok(s.z.NZD > 0 && s.z.JPY < 0);
});

test('composite: equal-weight mean of the oriented z with coverage n of 6 (7 for AUD, NZD, CAD); below 3 inputs no composite', () => {
  const zBy = { carry: { USD: 1, AUD: 1 }, ratesMom: { USD: 0.5, AUD: 0.5 }, value: { USD: -1, AUD: -1 }, priceMom: {}, positioning: { USD: 2, AUD: 2 }, surprise: {}, risk: { USD: 3 }, tot: { USD: 9, AUD: 1.5 } };
  const c = composite(zBy);
  near(c.USD.z, (1 + 0.5 - 1 - 2) / 4, 0.006, 'positioning contrarian, risk beta excluded, a stray ToT z on USD ignored'); assert.equal(c.USD.n, 4); assert.equal(c.USD.of, 6);
  near(c.AUD.z, (1 + 0.5 - 1 - 2 + 1.5) / 5, 0.006, 'terms of trade enters + for AUD'); assert.equal(c.AUD.n, 5); assert.equal(c.AUD.of, 7);
  assert.equal(COMPOSITE_KEYS.length, 7); assert.ok(!COMPOSITE_KEYS.includes('risk') && COMPOSITE_KEYS.includes('tot'));
  assert.equal(composite({ carry: { EUR: 1 }, value: { EUR: 1 } }).EUR.z, null);
});

test('terms of trade: the ToT board\'s own 3-year index z for AUD, NZD, CAD; NOK dropped (not G10 here); the rest "not a commodity currency"', () => {
  const f = FACTORS.find(x => x.key === 'tot');
  assert.deepEqual(appliesTo(f), ['AUD', 'NZD', 'CAD']); assert.equal(f.orient, 1); assert.ok(f.inComposite); assert.deepEqual(EVIDENCE_FOR.tot, [], 'no Evidence Book test: untested');
  const t = totFactor([
    { ccy: 'AUD', ok: true, z: 1.234, index: 112.3, chg3m: 4.1, asOf: '2026-11-27', zWindow: 756, coverage: 1 },
    { ccy: 'NZD', ok: true, z: -0.5, index: 97, asOf: '2026-11-27', coverage: 0.5 },
    { ccy: 'CAD', ok: false, error: 'USD_CAD history too short (12 sessions)' },
    { ccy: 'NOK', ok: true, z: 2, index: 120, asOf: '2026-11-27' },
  ]);
  assert.equal(t.z.AUD, 1.23); assert.equal(t.z.NZD, -0.5); assert.equal(t.asOf.AUD, '2026-11-27'); assert.match(t.detail.AUD, /112\.3, \+4\.1% over 3 months; z \+1\.23 vs its own 756 sessions/);
  assert.equal(t.z.CAD, null); assert.match(t.detail.CAD, /too short/);
  for (const c of ['USD', 'EUR', 'GBP', 'JPY', 'CHF']) { assert.equal(t.z[c], null); assert.equal(t.detail[c], 'not a commodity currency'); }
  assert.ok(!('NOK' in t.z), 'NOK is not a row of the G10 scorecard');
  assert.equal(totFactor([{ ccy: 'AUD', ok: true, z: 7 }]).z.AUD, 3, 'clipped at +3');
  assert.equal(totFactor(null).z.AUD, null);
});

test('the chip: the factors against the book in callOfRecord\'s five words, with a dead band', () => {
  assert.equal(compositeDir(0.1), 0); assert.equal(compositeDir(-0.4), -1); assert.equal(compositeDir(null), null);
  assert.equal(factorRelation(0.6, 1), 'agrees'); assert.equal(factorRelation(-0.6, 2), 'disagrees');
  assert.equal(factorRelation(0.1, -1), 'stands aside'); assert.equal(factorRelation(0.6, 0), 'leans'); assert.equal(factorRelation(null, 1), 'no read');
  const R = globalThis.callOfRecord;
  for (const [z, b] of [[0.6, 1], [-0.6, 2], [0.1, -1], [0.6, 0], [0, 0]]) assert.equal(factorRelation(z, b), R.relation(Math.sign(b), compositeDir(z)), 'same words as callOfRecord.relation');
});

test('every evidence id cited exists in the Evidence Book, and the tags carry its verdict', () => {
  for (const ids of Object.values(EVIDENCE_FOR)) for (const id of ids) assert.ok(DESK_EVIDENCE.some(e => e.id === id), `${id} not in js/deskEvidence.js`);
  const t = evidenceTags(DESK_EVIDENCE);
  assert.equal(t.carry[0].verdict, DESK_EVIDENCE.find(e => e.id === 'fx-factor-carry').verdict);
  assert.deepEqual(t.risk, [], 'risk beta: untested');
  for (const k of Object.keys(t)) for (const e of t[k]) assert.notEqual(e.verdict, 'validated', `${e.id}: a validated factor would need its label changed`);
});

test('buildScorecard: one row per G10 currency, every factor column, as-of per input, composite exposed', () => {
  const { bars, spx } = fxFixture();
  const d = weekdays(80), y = slope => d.map((date, i) => ({ date, value: 3 + slope * i }));
  const out = buildScorecard({
    policyRates: { USD: { rate: 3.875, asOf: '2026-11-29' }, EUR: { rate: 2.5, asOf: '2026-11-27' }, GBP: { rate: 4 }, JPY: { rate: 1.227 }, AUD: { rate: 4.85 }, NZD: { rate: 2.75 }, CAD: { rate: 2.5 }, CHF: { rate: 0 } },
    y2: { USD: y(0.001), EUR: y(0.002), GBP: y(-0.001), JPY: y(0), CAD: y(-0.002), AUD: y(0.003) },
    fairValueRows: G10.map((c, i) => ({ ccy: c, z: i / 4 - 1, devPct: i * 2 - 8, period: '2026-10' })),
    fxBars: bars, spx,
    cot: { reportDate: '2026-11-17', instruments: { EURUSD: { sym: 'EUR', pct: 1 }, GBPUSD: { sym: 'GBP', pct: 37 }, AUDUSD: { sym: 'AUD', pct: 68 }, NZDUSD: { sym: 'NZD', pct: 20 }, USDJPY: { sym: 'JPY', pct: 26 }, USDCAD: { sym: 'CAD', pct: 51 }, USDCHF: { sym: 'CHF', pct: 91 } } },
    totRows: [{ ccy: 'AUD', ok: true, z: 0.8, index: 104, asOf: '2026-11-27' }, { ccy: 'NZD', ok: true, z: -1.1, index: 95, asOf: '2026-11-27' }, { ccy: 'CAD', ok: false, error: 'no series' }, { ccy: 'NOK', ok: true, z: 1 }],
    surprise: { USD: { score: 0.36, lastAsOf: '2026-11-25 13:30:00' }, EUR: { score: 0.1 }, JPY: { score: -0.19 }, AUD: { score: -0.08 }, GBP: { score: 0.24 }, NZD: { score: 0.43 }, CHF: { score: -0.3 }, CAD: { score: 0.2 } },
  }, { evidence: DESK_EVIDENCE, now: '2026-11-29T12:00:00Z' });
  assert.ok(out.ok); assert.deepEqual(out.rows.map(r => r.ccy), G10);
  assert.deepEqual(out.columns.map(c => c.key), FACTORS.map(f => f.key));
  for (const r of out.rows) for (const f of FACTORS) assert.ok('z' in r.factors[f.key] && 'asOf' in r.factors[f.key]);
  assert.equal(out.asOf.carry.USD, '2026-11-29'); assert.equal(out.asOf.positioning.EUR, '2026-11-17'); assert.equal(out.asOf.surprise.USD, '2026-11-25'); assert.equal(out.asOf.value.JPY, '2026-10');
  assert.equal(out.asOf.priceMom.EUR, '2026-11-27');
  assert.deepEqual(out.columns.find(c => c.key === 'ratesMom').missing, ['NZD', 'CHF']);
  // 2026-12-29: the note says why each one is blank (stale with its date, or no series), not one reason for all
  assert.ok(out.notes.some(n => /NZD \(.*CHF \(/.test(n)) && !out.notes.some(n => /^Terms of trade/.test(n)), 'the "not a column yet" note is gone');
  assert.ok(G10.every(c => out.composite[c] && 'z' in out.composite[c] && out.composite[c].of === (['AUD', 'NZD', 'CAD'].includes(c) ? 7 : 6)));
  assert.equal(out.composite.NZD.n, 6, 'NZD has no 2y but has terms of trade: 6 of 7');
  assert.equal(out.composite.USD.n, 6, 'USD: 6 of 6');
  const tc = out.columns.find(c => c.key === 'tot');
  assert.deepEqual(tc.appliesTo, ['AUD', 'NZD', 'CAD']); assert.equal(tc.of, 3); assert.equal(tc.coverage, 2); assert.deepEqual(tc.missing, ['CAD']);
  assert.equal(out.rows.find(r => r.ccy === 'AUD').factors.tot.z, 0.8); assert.equal(out.rows.find(r => r.ccy === 'EUR').factors.tot.detail, 'not a commodity currency');
  assert.ok(out.compositeEvidence.length && out.compositeEvidence[0].id === 'fx-factor-stack');
  assert.match(out.label, /descriptive/i);
  // the composite states what the evidence says about its members (ratesMom null, positioning contrarian unsupported, terms of trade untested)
  const cav = Object.fromEntries(out.compositeCaveats.map(x => [x.key, x.why]));
  assert.match(cav.ratesMom, /tested: null.*g10-2y-gap-l20h5/); assert.match(cav.positioning, /contrarian/); assert.equal(cav.tot, 'untested');
  assert.ok(out.notes.some(n => /^Composite: .*kept as registered/.test(n)));
  assert.equal(out.composite.NZD.partial, true, 'NZD 6 of 7 is marked partial'); assert.equal(out.composite.USD.partial, undefined);
  assert.ok(!out.columns.find(c => c.key === 'positioning').evidence.some(e => e.id === 'cot-positioning-factor'), 'the reopened COT null is not cited as settled');
});

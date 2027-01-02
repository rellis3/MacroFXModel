// The three macro models on the Macro tab: terms of trade (termsOfTradeCore.js), financial conditions (financialConditionsCore.js), the Taylor
// rule (taylorRuleCore.js), and their panels (terminal/macroModelsView.js). Fixtures only, no network.
//   node js/macroModels.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOT_BASKETS, TOT_SERIES, renormalise, monthlyEffective, totRow, totBoard, corr } from './termsOfTradeCore.js';
import { FCI_REGIONS, rollingZ, transform, fciRegion, fciBoard, parseBisEerDaily } from './financialConditionsCore.js';
import { TAYLOR_BANKS, taylorRate, taylorBoard, inputsFromStores } from './taylorRuleCore.js';
import { totHtml, fciHtml, taylorHtml, taylorSummary, weightsTip } from './terminal/macroModelsView.js';

const near = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) < eps, `${msg} ${a} vs ${b}`);
// weekday sessions from a start date
function sessions(start, n) { const out = []; const d = new Date(`${start}T00:00:00Z`); while (out.length < n) { const w = d.getUTCDay(); if (w && w < 6) out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); } return out; }
const daily = (dates, f) => dates.map((date, i) => ({ date, value: f(i) }));
const months = (from, n, f) => { const out = []; let [y, m] = from.split('-').map(Number); for (let i = 0; i < n; i++) { out.push({ date: `${y}-${String(m).padStart(2, '0')}-01`, value: f(i) }); m++; if (m > 12) { m = 1; y++; } } return out; };

// ── terms of trade ──
test('weights are renormalised over the held parts and coverage is the held share of the fixed basket', () => {
  const nz = TOT_BASKETS.NZD;
  assert.equal(nz.parts.reduce((s, p) => s + p.w, 0), 100);
  for (const [c, b] of Object.entries(TOT_BASKETS)) assert.equal(b.parts.reduce((s, p) => s + p.w, 0), 100, `${c} weights add to 100`);
  const rn = renormalise(nz.parts, p => !!p.series);
  near(rn.coverage, 0.5, 1e-12, 'NZD: dairy 35, fruit 10 and seafood 5 have no series');
  near(rn.parts.reduce((s, p) => s + p.wNorm, 0), 1, 1e-12);
  near(rn.parts.find(p => p.label === 'Lamb').wNorm, 12 / 50, 1e-12);
  assert.equal(rn.parts.find(p => p.label === 'Dairy').wNorm, 0);
  // a held-looking part whose series did not load also drops out
  const rn2 = renormalise(TOT_BASKETS.NOK.parts, p => p.series !== 'salmon');
  near(rn2.coverage, 0.85, 1e-12); near(rn2.parts[0].wNorm, 40 / 85, 1e-12);
  // every series a basket names exists
  for (const b of Object.values(TOT_BASKETS)) for (const p of b.parts) if (p.series) assert.ok(TOT_SERIES[p.series], p.series);
});

test('a monthly price is used from the 15th of the second month after, never before; capped at today', () => {
  assert.equal(monthlyEffective('2026-09-01', '2026-12-31'), '2026-11-15');
  assert.equal(monthlyEffective('2026-11-01', '2027-06-01'), '2027-01-15');
  assert.equal(monthlyEffective('2026-11-01', '2026-11-29'), '2026-11-29');
});

test('the index is the weighted geometric average of price relatives; the gap and correlations read the currency', () => {
  const ds = sessions('2023-01-02', 900);
  // NOK: brent daily, eu gas monthly, salmon missing -> coverage 85%
  const brent = daily(ds, i => 80 * Math.exp(0.0004 * i + 0.01 * Math.sin(i / 3)));
  const gas = months('2022-11', 40, i => 10 * (1 + 0.01 * i));
  const usdnok = ds.map((date, i) => ({ date, close: 10 / Math.exp(0.0004 * i + 0.008 * Math.sin(i / 3)) }));   // NOK strengthens with brent
  const r = totRow('NOK', { prices: { brent, eugas: gas }, fx: usdnok, today: ds.at(-1) });
  assert.equal(r.ok, true, r.error);
  near(r.coverage, 0.85, 1e-9);
  assert.equal(r.parts.find(p => p.label === 'Salmon and seafood').held, false);
  // hand-check the last index value
  const w1 = 40 / 85, w2 = 45 / 85, d0 = r.from, dl = r.asOf;
  const bAt = d => brent.filter(x => x.date <= d).at(-1).value;
  const gAt = d => gas.filter(x => monthlyEffective(x.date, dl) <= d).at(-1).value;
  near(r.index, Math.round(100 * Math.exp(w1 * Math.log(bAt(dl) / bAt(d0)) + w2 * Math.log(gAt(dl) / gAt(d0))) * 100) / 100, 0.011, 'index');
  assert.ok(r.corr60 > 0.8, `NOK moves with brent: ${r.corr60}`);
  assert.ok(Number.isFinite(r.gapZ) && Number.isFinite(r.z) && r.zWindow === 756);
  assert.ok(r.spark.length > 100 && r.spark.at(-1).d === r.asOf);
  // a basket priced only monthly has no correlation (every session is either flat or a step); the step sessions are left out of it
  const iron = months('2022-11', 40, i => 100 + i);
  const au = totRow('AUD', { prices: { ironore: iron }, fx: usdnok.map(b => ({ date: b.date, close: 1 / b.close })), today: ds.at(-1) });
  assert.equal(au.ok, true); assert.equal(au.corr60, null); near(au.coverage, 0.35, 1e-9); near(au.monthlyShare, 1, 1e-9);
  // the first common day is the first effective date of the monthly part, not its observation date
  assert.ok(r.from >= monthlyEffective(gas[0].date, dl));
});

test('a basket with nothing priced, or a short currency history, says so instead of a number', () => {
  const r = totRow('NZD', { prices: {}, fx: [], today: '2026-11-29' });
  assert.equal(r.ok, false); assert.match(r.error, /no commodity/); assert.equal(r.coverage, 0);
  const b = totBoard({ series: {}, fx: {}, today: '2026-11-29' });
  assert.equal(b.rows.length, 4); assert.ok(b.rows.every(x => !x.ok));
  assert.equal(corr([1, 2, 3], [1, 2, 3]), null);
});

// ── financial conditions ──
test('rolling z uses data up to each day only, and transforms point the right way', () => {
  const pts = Array.from({ length: 300 }, (_, i) => ({ date: `d${String(i).padStart(4, '0')}`, value: i % 2 }));
  const z = rollingZ(pts, 756, 250);
  assert.equal(z.size, 51);
  pts.push({ date: 'd9999', value: 10 });
  const z2 = rollingZ(pts, 756, 250);
  assert.equal(z2.get('d0299'), z.get('d0299'), 'adding a later point does not move an earlier z');
  const dd = transform([{ date: 'a', value: 100 }, { date: 'b', value: 110 }, { date: 'c', value: 99 }], 'drawdown');
  near(dd[2].value, 99 / 110 - 1, 1e-12); assert.equal(dd[1].value, 0);
});

function fciFixture(n = 900) {
  const ds = sessions('2023-01-02', n), S = {};
  const wig = (a, i, k) => a * Math.sin(i / k);
  S.DGS2 = daily(ds, i => 4 + wig(0.5, i, 40) + (i > n - 30 ? 0.8 : 0));   // a late jump in the 2y: tighter
  S.DGS10 = daily(ds, i => 4.2 + wig(0.3, i, 55));
  S.BAMLH0A0HYM2 = daily(ds, i => 3.5 + wig(0.4, i, 33));
  S.BAMLC0A0CM = daily(ds, i => 1 + wig(0.1, i, 37));
  S.SPX500_USD = daily(ds, i => 5000 * Math.exp(0.0003 * i + wig(0.05, i, 25)));
  S.US = daily(ds, i => 120 + wig(3, i, 60));
  S.VIXCLS = daily(ds, i => 18 + wig(4, i, 20));
  S.UK100_GBP = daily(ds, i => 8000 + wig(300, i, 30));
  S.GB = daily(ds.slice(0, n - 20), i => 110 + wig(2, i, 45));   // sterling's EER stops 20 sessions early: stale, out of today's index
  return { ds, S };
}

test('the FCI is the equal-weight mean of the signed z-scores, contributions add up, missing parts lower coverage', () => {
  const { S } = fciFixture();
  const us = fciRegion('US', S);
  assert.equal(us.ok, true); assert.equal(us.coverage, 1); assert.equal(us.partsInIndex, 6);
  const sum = us.parts.reduce((s, p) => s + (p.contribution ?? 0), 0);
  near(sum, us.index, 0.02, 'contributions add to the index');
  assert.ok(us.parts.find(p => p.key === 'y2').z > 1, 'the late 2y jump reads tight');
  assert.ok(us.chg1m != null && us.chg1w != null && us.history.length > 40);
  // UK: no credit, no vol series; no gilts in the fixture; sterling EER stale
  const uk = fciRegion('UK', S);
  assert.equal(uk.parts.find(p => p.key === 'credit').held, false);
  assert.match(uk.parts.find(p => p.key === 'vol').why, /no FTSE implied vol/);
  assert.equal(uk.parts.find(p => p.key === 'fx').inIndex, false, 'a part more than a week stale drops out');
  assert.equal(uk.partsInIndex, 1);
  near(uk.index, uk.parts.find(p => p.key === 'equity').z, 0.011);
  assert.equal(uk.coverage, Math.round(2 / 6 * 1000) / 1000);
  // Japan holds nothing in the fixture
  const jp = fciRegion('JP', S); assert.equal(jp.ok, false);
  const b = fciBoard(S); assert.equal(b.regions.length, 4); assert.match(b.method, /Equal-weight/);
  assert.ok(FCI_REGIONS.EA.parts.vol === null && /V2X/.test(FCI_REGIONS.EA.parts.volWhy));
});

test('the equity part reads a deeper drawdown as tighter', () => {
  const ds = sessions('2023-01-02', 700);
  const S = { SPX500_USD: daily(ds, i => (i < 680 ? 5000 + 50 * Math.sin(i / 20) : 4000)) };
  const us = fciRegion('US', S);
  assert.ok(us.parts.find(p => p.key === 'equity').z > 1.5);
});

test('BIS daily EER CSV parses, skipping NaN rows', () => {
  const csv = 'FREQ,EER_TYPE,EER_BASKET,REF_AREA,UNIT_MEASURE,TIME_FORMAT,COLLECTION,TITLE_TS,TIME_PERIOD,OBS_VALUE,OBS_STATUS,OBS_CONF,OBS_PRE_BREAK\n'
    + 'D,N,B,GB,882,,A,United Kingdom - Nominal - Broad (64 economies),2026-11-01,NaN,H,F,\nD,N,B,GB,882,,A,United Kingdom - Nominal - Broad (64 economies),2026-11-03,113.2,A,F,\n'
    + 'D,N,B,US,840,,A,"United States, Nominal",2026-11-02,123.5,A,F,\n';
  const p = parseBisEerDaily(csv);
  assert.deepEqual(p.GB, [{ date: '2026-11-03', value: 113.2 }]);
  assert.deepEqual(p.US, [{ date: '2026-11-02', value: 123.5 }]);
});

// ── Taylor rule ──
test('the Taylor arithmetic: r* + π + 0.5(π − π*) + 0.5 × gap, the gap from Okun 2:1', () => {
  const t = taylorRate({ rStar: 1, infl: 3, target: 2, unemp: 4.7, uStar: 4.2 });
  near(t.gap, -1); near(t.inflGapTerm, 0.5); near(t.gapTerm, -0.5); near(t.rate, 1 + 3 + 0.5 - 0.5);
  near(taylorRate({ rStar: 0.5, infl: 2, target: 2, gap: 1 }).rate, 3.0);
  near(taylorRate({ rStar: 0, infl: 1, target: 1, unemp: 4.0, uStar: 4.5 }).rate, 1.5, 1e-12, 'u below u* = positive gap');
  assert.equal(taylorRate({ rStar: 1, infl: null, target: 2, unemp: 4, uStar: 4 }).rate, null);
  assert.equal(taylorRate({ rStar: 1, infl: 2, target: 2 }).rate, null);
});

test('the board reads the stores, dates every input, and leaves missing inputs and markets as missing', () => {
  const cpiStore = { byCcy: { USD: { dims: { headlineLevel: { latestYoy: 3.0, latestDate: '2026-10-01' } } }, AUD: { dims: { headlineLevel: { latestYoy: 4.9, latestDate: '2026-11-25' } }, source: 'ABS monthly CPI indicator y/y (calendar prints)' }, NZD: { dims: {} } } };
  const labourStore = { byCcy: { USD: { dims: { unemploymentTrend: { latestLevel: 4.1, latestDate: '2026-10-01' } } }, AUD: { dims: { unemploymentTrend: { latestLevel: 4.72, latestDate: '2026-09-01' } } }, NZD: { dims: { unemploymentTrend: { latestLevel: 5.7, latestDate: '2026-07-01' } } } } };
  const policy = { USD: { rate: 3.875, asOf: '2026-11-29', source: 'Fed' }, AUD: { rate: 4.85, asOf: '2026-11-27' }, NZD: { rate: 2.75 } };
  const cbx = { asOf: '2026-11-28T06:30:43Z', banks: { USD: { source: 'ZQ', m12: { rate: 4.575, month: '202711' } } } };
  const b = taylorBoard(inputsFromStores({ cpiStore, labourStore, policy, cbx }));
  const us = b.rows.find(r => r.ccy === 'USD'), au = b.rows.find(r => r.ccy === 'AUD'), nz = b.rows.find(r => r.ccy === 'NZD');
  const U = TAYLOR_BANKS.USD;
  near(us.rule, Math.round((U.rStar + 3 + 0.5 * (3 - U.target) + 0.5 * -2 * (4.1 - U.uStar)) * 100) / 100, 1e-9);
  assert.ok(Math.abs(us.ruleLessPolicyBp - (us.rule - 3.875) * 100) <= 1, "rule less policy in bp");
  assert.equal(us.market, 4.575); assert.equal(us.marketLessPolicyBp, 70);
  assert.equal(us.inputs.infl.date, '2026-10-01'); assert.equal(us.inputs.unemp.date, '2026-10-01');
  const A = TAYLOR_BANKS.AUD; near(au.rule, Math.round((A.rStar + 4.9 + 0.5 * (4.9 - A.target) - (4.72 - A.uStar)) * 100) / 100, 1e-9);
  assert.equal(au.market, null); assert.match(au.marketWhy, /no futures strip/);
  assert.equal(nz.ok, false); assert.deepEqual(nz.missing, ['inflation']);
  assert.equal(b.covered, 2); assert.equal(b.of, 8);
  const none = taylorBoard(inputsFromStores({ cpiStore, labourStore, policy, cbx: null }));
  assert.match(none.rows[0].marketWhy, /pending/);
});

// ── panels ──
test('the panels draw nothing before the feed lands, say why when it failed, and carry the inputs', () => {
  for (const f of [totHtml, fciHtml, taylorHtml]) { assert.equal(f(undefined), ''); assert.match(f({ ok: false, error: 'boom' }), /boom/); }
  const ds = sessions('2023-01-02', 900);
  const tb = totBoard({ series: { brent: daily(ds, i => 80 + Math.sin(i / 5)), eugas: months('2022-11', 40, i => 10 + i / 10) }, fx: { USD_NOK: ds.map((date, i) => ({ date, close: 10 + Math.sin(i / 7) / 10 })) }, today: ds.at(-1) });
  const th = totHtml({ ok: true, ...tb });
  assert.match(th, /Terms of trade/); assert.match(th, /no series/); assert.match(th, /class="scroll"/);
  assert.match(weightsTip(tb.rows.find(r => r.ccy === 'NOK')), /Crude oil 40% → 47\.1%/);
  assert.match(th, /Dairy|dairy/);
  const { S } = fciFixture();
  const fh = fciHtml({ ok: true, ...fciBoard(S) });
  assert.match(fh, /How it is built/); assert.match(fh, /no series/);
  const tr = taylorBoard(inputsFromStores({ cpiStore: { byCcy: { USD: { dims: { headlineLevel: { latestYoy: 3, latestDate: '2026-10-01' } } } } }, labourStore: { byCcy: { USD: { dims: { unemploymentTrend: { latestLevel: 4.1, latestDate: '2026-10-01' } } } } }, policy: { USD: { rate: 3.875 } } }));
  const th2 = taylorHtml({ ok: true, ...tr });
  assert.match(th2, /rule of thumb/); assert.match(th2, /2026-10-01/); assert.match(th2, /pending/);
  assert.match(taylorSummary({ ok: true, ...tr }), /rule above policy by 50bp\+: Fed/);
  assert.doesNotMatch(th + fh + th2, /#[0-9a-fA-F]{3,6}\b|rgb\(/, 'terminal tokens only');
});
// 2027-01-02, panel review: the rule on core inflation beside the headline one
test('the Taylor table carries the same rule on core inflation, and the headline figure is unchanged', () => {
  const inp = { cpi: { USD: { value: 3.73, date: '2026-11-01' } }, unemp: { USD: { value: 4, date: '2026-11-01' } }, policy: { USD: { rate: 4.125 } } }, a = taylorBoard(inp).rows[0], b = taylorBoard({ ...inp, core: { USD: { value: 2.93, date: '2026-11-01' } } }).rows[0];
  assert.equal(a.core, undefined); assert.equal(a.rule, b.rule); assert.equal(b.core.rule, 4.6); assert.equal(b.core.ruleLessPolicyBp, 47);
});

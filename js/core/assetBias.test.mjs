// node js/core/assetBias.test.mjs
import assert from 'node:assert/strict';
import { VERSION, VERSIONS, VALIDATED_RULES, evidenceOf, coreStore, biasOf, layerOf, layersFor, priceState, biasHistory, economiesFor, LAYERS, RULES, intradayRead, gradeRecord, gradeVersus, deskDirOf, SLOTS, slotKey, RULES_INTRADAY, eventCcysFor } from './assetBias.js';
import * as SB from './swingBook.js';
import * as SWB from './swingBias.js';
import * as CR from './countryRegime.js';
import { checkEnvelope } from './registry.js';
import { RULE_EVIDENCE } from './macroOutlook.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const now = Date.parse('2026-12-18T00:10:00Z'), today = '2026-12-18';
// deterministic pseudo-random walk
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const gauss = r => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / Math.sqrt(0.5); };
function days(n, end) { const out = []; let t = Date.parse(`${end}T00:00:00Z`) - 864e5; while (out.length < n) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) out.unshift(new Date(t).toISOString().slice(0, 10)); t -= 864e5; } return out; }
const D = days(330, today);
const walk = (seed, { drift = 0, vol = 0.006, start = 100, shape = null } = {}) => { const r = rng(seed); let p = start; return D.map((date, i) => { p *= Math.exp((shape ? shape(i) : drift) + vol * gauss(r)); return { date, o: p, h: p * 1.002, l: p * 0.998, c: p }; }); };

// ── the bias bands
assert.deepEqual(biasOf(0), { bias: 'NEUTRAL', strength: null, label: 'NEUTRAL' });
assert.equal(biasOf(0.14).bias, 'NEUTRAL'); assert.equal(biasOf(0.15).label, 'LEAN BULLISH'); assert.equal(biasOf(-0.2).label, 'LEAN BEARISH');
assert.equal(biasOf(0.35).label, 'BULLISH'); assert.equal(biasOf(-0.6).label, 'BEARISH'); assert.equal(biasOf(1.0).label, 'STRONG BULLISH'); assert.equal(biasOf(-1.3).label, 'STRONG BEARISH');
assert.equal(biasOf(NaN).bias, 'NO DATA'); assert.equal(biasOf(null).bias, 'NO DATA');
assert.equal(RULES.firm, SB.RULES.callLow);

// ── price state
{ const up = priceState(walk(1, { drift: 0.004, vol: 0.004 }), today);
  assert.equal(up.trend.state, 'UP'); assert.ok(up.trend.t > 1); assert.ok(up.trend.days > 5); assert.ok(up.trend.since < today);
  const dn = priceState(walk(2, { drift: -0.004, vol: 0.004 }), today); assert.equal(dn.trend.state, 'DOWN');
  const flat = priceState(walk(3, { drift: 0, vol: 0.004 }), today); assert.ok(['RANGE', 'UP', 'DOWN'].includes(flat.trend.state)); assert.ok(Math.abs(flat.trend.t) < 3);
  // a market that goes quiet for a year then loud for the last month reads LOUD, with the date it began
  const r = rng(9); let p = 100; const loud = D.map((date, i) => { p *= Math.exp((i > 300 ? 0.03 : 0.003) * gauss(r)); return { date, c: p }; });
  const L = priceState(loud, today); assert.equal(L.vol.state, 'LOUD'); assert.ok(L.vol.pct >= 80); assert.ok(L.vol.since > D[295]);
  // a sudden run one way trips the break alarm on the right side, recently
  const brk = walk(4, { vol: 0.004, shape: i => (i >= 325 ? 0.012 : 0) }), B = priceState(brk, today);
  assert.equal(B.brk.lastAlarm.side, 'UP'); assert.ok(B.brk.lastAlarm.sessionsAgo <= 4);
  // point in time: a bar dated today or later is never read; too few bars = no state, not a guess
  const withToday = [...walk(1, { drift: 0.004, vol: 0.004 }), { date: today, c: 1 }, { date: '2026-12-21', c: 1 }];
  assert.equal(priceState(withToday, today).lastDate, D.at(-1)); assert.deepEqual(priceState(withToday, today).trend, up.trend);
  assert.equal(priceState(walk(1).slice(0, 40), today).trend, null); assert.equal(priceState([], today).n, 0); }

// ── bias history from stored snapshots
{ const h = biasHistory([{ date: '2026-12-14', score: 0.4 }, { date: '2026-12-15', score: 0.5 }, { date: '2026-12-16', score: -0.3 }, { date: '2026-12-17', score: -0.4 }], today, -0.5);
  assert.equal(h.since, '2026-12-16'); assert.equal(h.snapshots, 3); assert.equal(h.previous, 'BULLISH'); assert.equal(h.flips, 1); assert.equal(h.change1, -0.1); assert.equal(h.recordFrom, '2026-12-14');
  const first = biasHistory([], today, 0.5); assert.equal(first.since, today); assert.equal(first.previous, null); assert.equal(first.startsWithHistory, true);
  assert.equal(biasHistory([{ date: today, score: 9 }, { date: '2027-01-01', score: 9 }], today, 0.5).series.length, 1);   // nothing dated today or later
  assert.equal(biasHistory([], today, NaN).since, null); }

// ── layers: every swing-book input key has a layer (a new input cannot hide)
assert.deepEqual(LAYERS.map(l => l.id), ['macro', 'rates', 'news', 'dollar', 'risk', 'positioning', 'price']);
for (const i of SWB.INPUTS.filter(x => x.weighted)) assert.ok(layerOf(`slow:${i.key}`), `slow:${i.key} has no layer`);
assert.equal(layerOf('slow:macro'), 'macro'); assert.equal(layerOf('slow:carry'), 'rates'); assert.equal(layerOf('slow:policyGap'), 'rates'); assert.equal(layerOf('slow:surprise'), 'news');
assert.equal(layerOf('gapShock5'), 'rates'); assert.equal(layerOf('dxy20'), 'dollar'); assert.equal(layerOf('vixTerm'), 'risk'); assert.equal(layerOf('cot'), 'positioning'); assert.equal(layerOf('mom21'), 'price');
assert.equal(layerOf('somethingNew'), null);

// ── the whole store, on the real swing book and swing-bias code with synthetic inputs
const lin = Object.fromEntries(SWB.CCYS.map((c, i) => [c, 3.5 - i]));
const pillar = v => ({ score: v / 4, asOf: '2026-11-01' });
const fundamental = { asOf: '2026-12-01T00:00:00.000Z', data: { currencies: Object.fromEntries(SWB.CCYS.map(c => [c, { ccy: c,
  pillars: { growth: pillar(lin[c]), inflation: pillar(-lin[c]), labour: pillar(lin[c]), demand: pillar(lin[c]), external: pillar(lin[c]) } }])) } };
const cbPricing = { asOf: '2026-12-17T07:30:00.000Z', data: { banks: Object.fromEntries(SWB.CCYS.map(c => [c, { m12: { bp: lin[c] * 10, w1Bp: lin[c] }, source: { asOf: '2026-12-16' } }])) } };
const taylor = { fetchedAt: '2026-12-17T14:00:00.000Z', rows: SWB.CCYS.map(c => ({ ccy: c, ok: true, rule: 3 + lin[c] / 2, market: 3, inputs: { market: { asOf: '2026-12-17T07:30:00.000Z' } } })) };
const fz = v => ({ z: v / 2, asOf: '2026-12-16' });
const factors = { at: '2026-12-17T14:35:00.000Z', rows: SWB.CCYS.map(c => ({ ccy: c, factors: { value: fz(lin[c]), carry: fz(lin[c]), surprise: fz(lin[c]), risk: fz(lin[c]), priceMom: fz(lin[c]) } })) };
const swingBias = SWB.coreStore({ fundamental, cbPricing, taylor, factors }, now);
const countryRegime = CR.coreStore({ fundamental, cbPricing, series: { USD: { now: { regime: 'goldilocks', label: 'Goldilocks', since: '2026-12', months: 1, previous: { regime: 'reflation' } } } } }, now);
const syms = [...new Set([...SB.ASSETS.map(a => a.sym), ...Object.keys(SB.DXY_W), ...Object.values(SB.Y2_PROXY)])];
const bars = Object.fromEntries(syms.map((s, i) => [s, walk(100 + i, { drift: s === 'XAU_USD' ? 0.004 : s === 'NAS100_USD' ? -0.004 : 0, vol: 0.005 })]));
const serie = (seed, lvl, v) => { const r = rng(seed); let x = lvl; return D.map(date => { x += v * gauss(r); return { date, value: x }; }); };
const y2 = Object.fromEntries(SB.Y2_CCYS.map((c, i) => [c, serie(500 + i, 3, 0.03)]));
const series = { us2y: serie(1, 4, 0.03), bei: serie(2, 2.3, 0.01), tips: serie(3, 2, 0.02), hy: serie(4, 3, 0.03), vix: serie(5, 18, 0.6), vix3m: serie(6, 20, 0.4), vxn: serie(7, 22, 0.7) };
const swingBook = SB.coreStore({ swingBias, y2, bars, series, prev: null, cot: null, surprise: null, events: [] }, { now, today });
assert.ok(swingBook.ok);

// every key the swing book can emit sits in a layer
for (const a of Object.values(swingBook.data.assets)) for (const i of a.inputs) if (i.key !== 'slow') assert.ok(layerOf(i.key), `${a.asset} input ${i.key} has no layer`);

const gbp = swingBook.data.assets.GBPUSD, history = [
  { date: '2026-12-15', assets: Object.fromEntries(SB.ASSETS.map(a => [a.asset, { score: a.asset === 'GBPUSD' ? -Math.sign(gbp.score || 1) * 0.5 : swingBook.data.assets[a.asset].score }])) },
  { date: '2026-12-16', assets: Object.fromEntries(SB.ASSETS.map(a => [a.asset, { score: a.asset === 'GBPUSD' ? -Math.sign(gbp.score || 1) * 0.5 : swingBook.data.assets[a.asset].score }])) },
  { date: '2026-12-19', assets: { EURUSD: { score: 99 } } },   // dated after today: must be ignored
];
const e = coreStore({ swingBook, swingBias, countryRegime, bars, history }, { now, today }), A = e.data.assets;
assert.deepEqual(checkEnvelope(e), []);
assert.equal(e.dataset, 'asset-bias'); assert.equal(e.layer, 4); assert.equal(e.ok, true);
// EVERY market has a bias
assert.equal(Object.keys(A).length, SB.ASSETS.length);
for (const a of SB.ASSETS) { const x = A[a.asset];
  assert.ok(['BULLISH', 'BEARISH', 'NEUTRAL'].includes(x.bias), `${a.asset} has no bias (${x.bias})`);
  // the score is the swing book's, untouched, and the trade call is carried unchanged
  assert.equal(x.score, swingBook.data.assets[a.asset].score); assert.equal(x.call.side, swingBook.data.assets[a.asset].call); assert.equal(x.call.confidence, swingBook.data.assets[a.asset].confidence);
  assert.equal(x.read, biasOf(x.score).label);
  // the audit: seven layers whose contributions add up to the score
  assert.deepEqual(x.layers.map(l => l.id), LAYERS.map(l => l.id));
  const sum = x.layers.reduce((s, l) => s + l.contribution, 0); assert.ok(Math.abs(sum - x.score) <= 0.02, `${a.asset}: layers sum ${sum}, score ${x.score}`);
  for (const l of x.layers) { assert.ok(Math.abs(l.inputs.reduce((s, i) => s + i.push, 0) - l.contribution) <= 0.01); assert.ok(l.weight >= 0); }
  assert.ok(Math.abs(x.layers.reduce((s, l) => s + l.share, 0) - 1) <= 0.03 || x.layers.every(l => l.share === 0));
  // tested-null and shadow inputs carry no weight and no vote
  for (const l of x.layers) for (const i of l.inputs) if (['X', 'S', 'I'].includes(i.evidence)) { assert.equal(i.weight, 0, `${a.asset} ${i.key}`); assert.equal(i.push, 0, `${a.asset} ${i.key}`); }
  assert.ok(x.price.trend && x.price.vol && x.price.brk, `${a.asset} has no price state`);
  assert.ok(x.macro.economies.length >= 1); assert.equal(x.macro.weighted, false);
}
assert.equal(e.quality.counts.fail, 0);
// FX: the slow vote is split back into the swing-bias inputs and still adds up
{ const x = A.EURUSD, slow = swingBook.data.assets.EURUSD.inputs.find(i => i.key === 'slow');
  const parts = x.layers.flatMap(l => l.inputs).filter(i => i.key.startsWith('slow:'));
  assert.equal(parts.length, SWB.INPUTS.filter(i => i.weighted).length);
  assert.ok(Math.abs(parts.reduce((s, i) => s + i.push, 0) - slow.push) <= 0.01);
  assert.ok(Math.abs(parts.reduce((s, i) => s + i.weight, 0) - SB.RULES.wSlow) <= 0.01);
  assert.deepEqual(x.macro.economies.map(m => [m.ccy, m.role]), [['EUR', 'base'], ['USD', 'quote']]); assert.match(x.macro.read, /EUR against USD: growth/); assert.ok(x.macro.gap); }
// economies: home for an index (the DAX reads the euro area), the dollar for metals and energy
assert.deepEqual(economiesFor({ asset: 'DE40', cls: 'IDX' }), [{ ccy: 'EUR', role: 'home' }]); assert.deepEqual(economiesFor({ asset: 'JP225', cls: 'IDX' }), [{ ccy: 'JPY', role: 'home' }]);
assert.deepEqual(economiesFor({ asset: 'UK100', cls: 'IDX' }), [{ ccy: 'GBP', role: 'home' }]); assert.deepEqual(economiesFor({ asset: 'XAUUSD', cls: 'METAL' }), [{ ccy: 'USD', role: 'priced in' }]);
assert.match(A.DE40.macro.economies[0].note, /Germany/);
// price state follows the bars
assert.equal(A.XAUUSD.price.trend.state, 'UP'); assert.equal(A.NAS100.price.trend.state, 'DOWN');
// what changed: a bias that flipped against the stored snapshots, and a series quadrant in its first month
if (A.GBPUSD.bias !== 'NEUTRAL') { assert.equal(A.GBPUSD.history.snapshots, 1); assert.equal(A.GBPUSD.changed, true); assert.ok(A.GBPUSD.changes.some(c => c.kind === 'bias'));
  assert.ok(e.data.changes.some(c => c.asset === 'GBPUSD' && c.kind === 'bias')); }
assert.ok(A.US500.changes.some(c => c.kind === 'macro')); assert.ok(A.EURUSD.changes.some(c => c.kind === 'macro'));
// a macro change is listed once on the board (per economy), and alone it does not flag a market as changed
assert.equal(e.data.changes.filter(c => c.kind === 'macro').length, 1); assert.equal(e.data.changes.find(c => c.kind === 'macro').label, 'United States');
for (const x of Object.values(A)) assert.equal(x.changed, x.changes.some(c => c.kind !== 'macro'));
assert.equal(e.data.snapshots, 2);   // the snapshot dated after today is not read
assert.ok(A.EURUSD.history.series.every(p => p.date <= today)); assert.notEqual(A.EURUSD.history.series.at(-1).score, 99);
assert.equal(e.data.counts.bullish + e.data.counts.bearish + e.data.counts.neutral + e.data.counts.noData, SB.ASSETS.length);
assert.equal(e.data.ranking.length, SB.ASSETS.length);
// no bars: NO DATA said plainly, never a made-up bias
{ const sb0 = SB.coreStore({ swingBias, y2, bars: {}, series }, { now, today }), x = coreStore({ swingBook: sb0, swingBias, countryRegime, bars: {}, history: [] }, { now, today });
  assert.equal(x.ok, false); assert.equal(x.data.assets.EURUSD.bias, 'NO DATA'); assert.equal(x.data.assets.EURUSD.price.trend, null); assert.deepEqual(checkEnvelope(x), []); }
// nothing held at all
{ const x = coreStore({}, { now, today }); assert.equal(x.ok, false); assert.deepEqual(checkEnvelope(x), []); assert.deepEqual(x.data.ranking, []); }
// an unmapped input is a quality fail, not a silent drop
{ const fake = structuredClone(swingBook); fake.data.assets.EURUSD.inputs.push({ key: 'somethingNew', label: 'x', evidence: 'U', push: 0, z: 1 });
  const x = coreStore({ swingBook: fake, swingBias, countryRegime, bars, history: [] }, { now, today }); assert.ok(x.quality.issues.some(i => i.key === 'EURUSD' && i.id === 'mapped')); }
assert.match(e.notes.join(' '), /Nothing is re-weighted/);

// ── intraday reads
assert.deepEqual(SLOTS.map(slotKey), ['0600', '0800', '1430', '2100']);
assert.deepEqual(eventCcysFor({ asset: 'EURJPY', cls: 'FX' }), ['EUR', 'JPY']); assert.deepEqual(eventCcysFor({ asset: 'DE40', cls: 'IDX' }), ['EUR', 'USD']);
assert.deepEqual(eventCcysFor({ asset: 'US500', cls: 'IDX' }), ['USD']); assert.deepEqual(eventCcysFor({ asset: 'XAUUSD', cls: 'METAL' }), ['USD']);
{ const snap = { today, assets: {
    EURUSD: { asset: 'EURUSD', sym: 'EUR_USD', cls: 'FX', label: 'EUR/USD', score: 0.6, lastClose: 1.1000, lastDate: '2026-12-17', sigmaDailyPct: 0.5 },
    USDJPY: { asset: 'USDJPY', sym: 'USD_JPY', cls: 'FX', label: 'USD/JPY', score: -0.4, lastClose: 150, lastDate: '2026-12-17', sigmaDailyPct: 0.6 },
    US500: { asset: 'US500', sym: 'SPX500_USD', cls: 'IDX', label: 'S&P 500', score: 0.05, lastClose: 6000, lastDate: '2026-12-17', sigmaDailyPct: 1 },
    GOLD0: { asset: 'GOLD0', sym: 'XAU_USD', cls: 'METAL', label: 'Gold', score: 0.9, lastClose: null, lastDate: null, sigmaDailyPct: 1 } } };
  const mid = Date.parse('2026-12-18T00:00:00Z'), at = Date.parse('2026-12-18T14:35:00Z');
  const events = [{ country: 'US', event: 'CPI', impact: 'High', ms: Date.parse('2026-12-18T13:30:00Z'), actual: '0.4%', estimate: '0.3%' },
    { country: 'JP', event: 'BoJ', impact: 'High', ms: Date.parse('2026-12-18T16:00:00Z'), actual: null },   // later than now: not shown
    { country: 'GB', event: 'CPI', impact: 'High', ms: Date.parse('2026-12-18T07:00:00Z'), actual: '3%' },   // not EUR/USD's, not USD/JPY's
    { country: 'US', event: 'Claims', impact: 'Medium', ms: Date.parse('2026-12-18T13:30:00Z'), actual: '220K' },   // not high impact
    { country: 'US', event: 'PPI', impact: 'High', ms: Date.parse('2026-12-17T13:30:00Z'), actual: '1%' }];   // before midnight
  const shadow = { assets: { EURUSD: { score: -0.2 }, USDJPY: { score: -0.5 } } };
  const r = intradayRead({ snap, shadow, live: { EUR_USD: 1.0890, USD_JPY: 150.3, SPX500_USD: 6010 }, events, date: today, slot: '1430', now: at, midnightMs: mid });
  assert.equal(r.slot, '1430'); assert.equal(r.date, today);
  const e = r.rows.EURUSD;   // bullish at midnight, fell 1% = 2 sigma: against
  assert.equal(e.bias, 'BULLISH'); assert.equal(e.movePct, -1); assert.equal(e.moveSigma, -2); assert.equal(e.withSigma, -2);
  assert.ok(e.watch.some(w => w.kind === 'against')); assert.deepEqual(e.watch.filter(w => w.kind === 'release').map(w => w.event), ['CPI']);
  assert.match(e.watch.find(w => w.kind === 'release').text, /0.4% vs 0.3% expected/);
  assert.deepEqual(e.shadow, { score: -0.2, bias: 'BEARISH', read: 'LEAN BEARISH', flipped: true });
  const j = r.rows.USDJPY;   // bearish, rose 0.2% = 0.33 sigma: not enough to flag
  assert.equal(j.watch.filter(w => w.kind === 'against').length, 0); assert.equal(j.shadow.flipped, false);
  assert.equal(r.rows.US500.bias, 'NEUTRAL'); assert.equal(r.rows.US500.withSigma, null); assert.ok(!r.rows.US500.watch.some(w => w.kind === 'against'));
  assert.equal(r.rows.US500.shadow, null);
  assert.equal(r.rows.GOLD0.bias, 'NO DATA'); assert.equal(r.rows.GOLD0.px, null); assert.equal(r.rows.GOLD0.movePct, null);
  assert.equal(RULES_INTRADAY.shockK, SB.RULES.shockK);
  // the latest read rides on the main answer
  const x = coreStore({ swingBook, swingBias, countryRegime, bars, history: [], intraday: { ...r, rows: { EURUSD: e } } }, { now, today });
  assert.equal(x.data.assets.EURUSD.intraday.slot, '1430'); assert.equal(x.data.assets.EURUSD.intraday.withSigma, -2); assert.equal(x.data.assets.GBPUSD.intraday, null);
  assert.equal(x.data.intradaySlot, '1430'); assert.equal(x.data.watchCount, 1); assert.equal(x.data.ranking.find(q => q.asset === 'EURUSD').watch, e.watch.length);
  // the bias itself is never changed by an intraday read
  assert.equal(x.data.assets.EURUSD.bias, A.EURUSD.bias); assert.equal(x.data.assets.EURUSD.score, A.EURUSD.score); }

// ── the shadow re-read on the real swing book: today's live bar moves the price inputs, nothing dated after it is read
{ const date = today, next = '2026-12-19', live = {};
  for (const [sym, b] of Object.entries(bars)) live[sym] = b.at(-1).c * (sym === 'XAU_USD' ? 0.97 : 1);
  const b2 = Object.fromEntries(Object.entries(bars).map(([sym, b]) => [sym, [...b.filter(x => x.date < date), { date, o: live[sym], h: live[sym], l: live[sym], c: live[sym] }]]));
  const sh = SB.coreStore({ swingBias, y2, bars: b2, series, prev: null, cot: null, surprise: null, events: [] }, { now, today: next }).data;
  assert.equal(sh.assets.XAUUSD.lastDate, date); assert.equal(sh.assets.EURUSD.lastDate, date);
  const g0 = swingBook.data.assets.XAUUSD.inputs.find(i => i.key === 'mom63'), g1 = sh.assets.XAUUSD.inputs.find(i => i.key === 'mom63');
  assert.ok(g1.z < g0.z, 'a 3% fall in gold today lowers its 3-month trend input'); }

// ── the day record
{ const mk = (date, rows) => ({ date, slot: '0600', rows });
  const row = (bias, ref, px, cls = 'FX', shadow = null) => ({ cls, bias, ref, px, sigmaPct: 1, shadow });
  const days = [
    // day 1: everything rose. Bullish calls hit, the bearish one missed. Benchmark = 2/3 long x 1 up + 1/3 short x 0 = 0.667; hit 0.667: no excess
    { date: '2026-12-14', reads: { '0600': mk('2026-12-14', { A: row('BULLISH', 100, 101), B: row('BULLISH', 100, 101), C: row('BEARISH', 100, 101), N: row('NEUTRAL', 100, 105) }),
        '1430': mk('2026-12-14', { A: row('BULLISH', 100, 102), B: row('BULLISH', 100, 99), C: row('BEARISH', 100, 98, 'FX', { bias: 'BULLISH', flipped: true }), N: row('NEUTRAL', 100, 105) }) },
      close: { A: 103, B: 98, C: 99, N: 104 } },
    // day 2: mixed. A up (bullish hit), B down (bullish miss), C down (bearish hit). up share 1/3, long share 2/3: benchmark 2/3 x 1/3 + 1/3 x 2/3 = 0.444; hit 0.667
    { date: '2026-12-15', reads: { '0600': mk('2026-12-15', { A: row('BULLISH', 100, 101), B: row('BULLISH', 100, 99), C: row('BEARISH', 100, 99) }) }, close: { A: 101, B: 99, C: 99 } },
    { date: '2026-12-16', reads: {}, close: {} },   // no reads: not a day
  ];
  const g = gradeRecord(days);
  assert.equal(g.days, 2);
  const h6 = g.horizons['0600'];
  assert.equal(h6.calls, 6); assert.equal(h6.hits, 4); assert.equal(h6.hitRate, 0.667); assert.equal(h6.days, 2);
  assert.equal(h6.excess, +(((2 / 3 - 2 / 3) + (2 / 3 - 4 / 9)) / 2).toFixed(3)); assert.ok(h6.excessCi[0] <= h6.excess && h6.excess <= h6.excessCi[1]);
  assert.ok(h6.hitCi[0] < 0.667 && h6.hitCi[1] > 0.667); assert.equal(h6.meanWithSigma, +((1 + 1 - 1 + 1 - 1 + 1) / 6).toFixed(3));
  const hc = g.horizons.close;   // day 1 close: A 103 hit, B 98 miss, C 99 hit; day 2: A hit, B miss, C hit
  assert.equal(hc.calls, 6); assert.equal(hc.hits, 4);
  assert.equal(g.horizons['1430'].days, 1); assert.equal(g.horizons['1430'].calls, 3);   // the 14:30 read only on day 1 (B and C reversed, A kept going)
  assert.equal(g.horizons['1430'].hits, 2);
  // the one shadow flip: C read bullish at 14:30 at 98, closed 99: the shadow was right, the midnight bias was not
  assert.equal(g.flips.n, 1); assert.equal(g.flips.shadowRight, 1); assert.equal(g.flips.midnightRight, 0); assert.equal(g.flips.recent[0].moveToClosePct, 1.02);
  assert.match(g.verdict, /too few days to judge/);
  assert.equal(gradeRecord([]).days, 0); assert.equal(gradeRecord([]).horizons.close.hitRate, null); }

// ── asset bias vs the desk's own call, on the same window (owner 2026-12-23)
{ const rd = (at, rows) => ({ at, rows }), row = (bias, px) => ({ cls: 'FX', bias, ref: 100, px, sigmaPct: 1 });
  const days = [
    // desk finished 07:50 UTC: the 06:00 read is before it, so both start at the 08:00 read.
    // From 08:00 to the close: A up, B down, C down. Asset: A bull hit, B bull miss, C bear hit. Desk: A long hit, B short hit, C long miss.
    { date: '2026-12-21', desk: { at: Date.parse('2026-12-21T07:50:00Z'), calls: { A: 1, B: -1, C: 1, N: 0 } },
      reads: { '0600': rd('2026-12-21T06:01:00Z', { A: row('BULLISH', 90), B: row('BULLISH', 90), C: row('BEARISH', 90), N: row('BULLISH', 90) }),
        '0800': rd('2026-12-21T08:01:00Z', { A: row('BULLISH', 100), B: row('BULLISH', 100), C: row('BEARISH', 100), N: row('NEUTRAL', 100) }),
        '1430': rd('2026-12-21T14:31:00Z', { A: row('BULLISH', 101), B: row('BULLISH', 99), C: row('BEARISH', 99), N: row('NEUTRAL', 100) }) },
      close: { A: 102, B: 98, C: 99, N: 100 } },
    { date: '2026-12-22', desk: null, reads: { '0800': rd('2026-12-22T08:01:00Z', { A: row('BULLISH', 100) }) }, close: { A: 101 } },   // no desk run
    { date: '2026-12-23', desk: { at: Date.parse('2026-12-23T22:00:00Z'), calls: { A: 1 } }, reads: { '0800': rd('2026-12-23T08:01:00Z', { A: row('BULLISH', 100) }) }, close: { A: 101 } },   // published after every read
  ];
  const v = gradeVersus(days);
  assert.equal(v.days, 1); assert.deepEqual(v.skipped, { noDesk: 1, noRead: 1 }); assert.deepEqual(v.starts, { '0800': 1 });
  assert.equal(v.horizons['0800'].asset.calls, 0, 'the starting read is not a horizon');
  const c = v.horizons.close;
  assert.equal(c.asset.calls, 3); assert.equal(c.asset.hits, 2); assert.equal(c.desk.calls, 3); assert.equal(c.desk.hits, 2);
  // N: neutral on asset bias at 08:00 and flat on the desk, and it did not move: in neither count
  assert.equal(c.asset.benchmark, +(2 / 3 * 1 / 3 + 1 / 3 * 2 / 3).toFixed(3));   // asset: 2 of 3 bullish, 1 of 3 up
  assert.equal(c.desk.benchmark, +(2 / 3 * 1 / 3 + 1 / 3 * 2 / 3).toFixed(3));    // desk: 2 of 3 long, same rows
  // they disagree on B (bull vs short) and C (bear vs long): B fell (desk right), C fell (asset right)
  assert.deepEqual(v.disagree.close, { n: 2, assetRight: 0.5, deskRight: 0.5 });
  assert.equal(v.horizons['1430'].asset.hits, 2); assert.equal(v.horizons['1430'].desk.hits, 2);
  assert.equal(deskDirOf('STRONG_SHORT'), -1); assert.equal(deskDirOf('flat'), 0); assert.equal(deskDirOf('maybe'), null); assert.equal(deskDirOf(null), null);
  assert.equal(gradeVersus([]).days, 0); assert.match(v.verdict, /too few days/); }

// ── core-ab-2: the evidence grade on the label (owner 2026-12-22) ──
assert.equal(VERSION, 'core-ab-2'); assert.deepEqual(VERSIONS, ['core-ab-1', 'core-ab-2']); assert.equal(e.version, 'core-ab-2'); assert.equal(e.data.swingBookVersion, SB.VERSION);
// the wording of a validated rule is its Evidence Book entry's, and the same hit rate the macro outlook quotes: no number is made here
{ const r = VALIDATED_RULES.gapShock5, ev = DESK_EVIDENCE.find(x => x.id === r.evidenceId);
  assert.ok(ev, `Evidence Book entry ${r.evidenceId}`); assert.equal(ev.verdict, 'validated');
  assert.ok(ev.result.includes(`hit ${r.hitText}`), 'the hit rate is the entry\'s'); assert.match(ev.claim, /2005-2015/); assert.match(ev.result, /failed Holm/); assert.match(ev.use, /never present it as a trade signal/);
  assert.equal(r.hit, RULE_EVIDENCE.gapShock5.hit); assert.equal(r.hitText, `${Math.round(r.hit * 1000) / 10}%`);
  // every validated input the live swing book can emit has its wording here (a new validated rule cannot ship without one)
  for (const a of Object.values(swingBook.data.assets)) for (const i of a.inputs) if (i.evidence === 'V') assert.ok(VALIDATED_RULES[i.key], `no evidence wording for validated input ${i.key}`); }
// the grade, case by case
{ const L = ins => [{ inputs: ins }], v = (push, x = {}) => ({ key: 'gapShock5', label: '2y yield-gap shock, 5 days', evidence: 'V', firing: push !== 0, push, ...x }), u = push => ({ key: 'mom21', evidence: 'U', firing: false, push });
  const V = evidenceOf(biasOf(1.2), L([v(1), u(0.2)]));
  assert.equal(V.tag, 'V'); assert.equal(V.text, 'Validated rule firing: 2y yield-gap shock, 53.1% out of sample (FX 2005-15; later years not confirmed). Not a trade signal.'); assert.deepEqual(V.validated, ['gapShock5']);
  assert.equal(evidenceOf(biasOf(-1.2), L([v(-1)])).tag, 'V');
  const U = evidenceOf(biasOf(0.4), L([u(0.25), u(0.15)])); assert.equal(U.tag, 'U'); assert.equal(U.text, 'Lean from untested inputs only: no measured edge.');
  // a validated rule firing AGAINST the bias (outvoted) is not a V label
  const ag = evidenceOf(biasOf(-0.2), L([v(1), u(-0.25)])); assert.equal(ag.tag, 'U'); assert.match(ag.text, /^Lean from untested inputs only: no measured edge\. A validated rule \(2y yield-gap shock\) is firing the other way\.$/); assert.deepEqual(ag.against, ['gapShock5']);
  assert.deepEqual(evidenceOf(biasOf(0.05), L([u(0.05)])), { tag: '-', text: 'No view.', validated: [], against: [], suppressed: [] });
  assert.equal(evidenceOf(biasOf(NaN), L([])).text, 'No view: no recent price data.'); assert.equal(evidenceOf({ bias: 'NO DATA' }, []).tag, '-');
  // a validated vote the swing book did not cast on old data never makes a V label, and the sentence says so
  const sup = evidenceOf(biasOf(0.4), L([v(0, { suppressed: true, staleDays: 4 }), u(0.25), u(0.15)]));
  assert.equal(sup.tag, 'U'); assert.equal(sup.text, 'Lean from untested inputs only: no measured edge. 2y yield-gap shock not counted: yield data 4 business days old.'); assert.deepEqual(sup.suppressed, [{ key: 'gapShock5', staleDays: 4 }]);
  assert.equal(evidenceOf(biasOf(0), L([v(0, { suppressed: true, staleDays: 2 })])).text, 'No view. 2y yield-gap shock not counted: yield data 2 business days old.'); }
// every market carries the grade; it agrees with its bias and its inputs; the summary counts add up
for (const x of Object.values(A)) {
  assert.ok(['V', 'U', '-'].includes(x.evidence.tag), x.asset); assert.ok(x.evidence.text.length > 5 && /\.$/.test(x.evidence.text), x.asset);
  assert.equal(x.evidence.tag === '-', x.bias === 'NEUTRAL' || x.bias === 'NO DATA', x.asset);
  const d = x.bias === 'BULLISH' ? 1 : x.bias === 'BEARISH' ? -1 : 0, fired = x.layers.flatMap(l => l.inputs).filter(i => i.evidence === 'V' && i.firing && Math.sign(i.push) === d);
  assert.equal(x.evidence.tag === 'V', d !== 0 && fired.length > 0, x.asset);
  if (x.cls !== 'FX') assert.notEqual(x.evidence.tag, 'V', `${x.asset}: only FX has a voting validated rule`);
  assert.equal(e.data.ranking.find(r => r.asset === x.asset).evidence, x.evidence.tag);
}
{ const s = e.data.summary; assert.equal(s.markets, SB.ASSETS.length); assert.equal(s.validated + s.untested + s.noView, s.markets);
  assert.equal(s.noView, e.data.counts.neutral + e.data.counts.noData); assert.deepEqual(s.suppressed, []); assert.match(e.notes.join(' '), /Evidence grade: V = a validated rule is firing/); }
// end to end on the real swing book: a USD 2y shock makes USD/JPY a V label; the same shock on a USD series two business days old does not
{ const ramp = { ...y2, USD: y2.USD.map((p, i) => ({ ...p, value: 3 + (i >= D.length - 5 ? 0.25 * (i - D.length + 6) : 0) })), JPY: y2.JPY.map(p => ({ ...p, value: 1 })) };
  const mk = yy => { const sb = SB.coreStore({ swingBias, y2: yy, bars, series, prev: null, cot: null, surprise: null, events: [] }, { now, today });
    return { sb, ab: coreStore({ swingBook: sb, swingBias, countryRegime, bars, history: [] }, { now, today }) }; };
  const fresh = mk(ramp), fj = fresh.ab.data.assets.USDJPY;
  assert.equal(fresh.sb.data.assets.USDJPY.inputs.find(i => i.key === 'gapShock5').firing, true);
  assert.equal(fj.bias, 'BULLISH'); assert.equal(fj.evidence.tag, 'V'); assert.match(fj.evidence.text, /^Validated rule firing: 2y yield-gap shock, 53\.1% out of sample/); assert.ok(fresh.ab.data.summary.validated >= 1);
  assert.equal(fj.call.side, fresh.sb.data.assets.USDJPY.call);
  const old = mk({ ...ramp, USD: ramp.USD.slice(0, -1) }), oj = old.ab.data.assets.USDJPY, oi = oj.layers.flatMap(l => l.inputs).find(i => i.key === 'gapShock5');
  assert.equal(oi.firing, false); assert.equal(oi.suppressed, true); assert.equal(oi.staleDays, 2); assert.equal(oi.push, 0); assert.ok(Math.abs(oi.z) >= 1.5);
  assert.notEqual(oj.evidence.tag, 'V'); assert.match(oj.evidence.text, /2y yield-gap shock not counted: yield data 2 business days old\.$/);
  assert.ok(old.ab.data.summary.suppressed.includes('USDJPY')); assert.equal(old.ab.data.summary.validated, old.ab.data.ranking.filter(r => r.evidence === 'V').length);
  assert.equal(old.ab.stale, true); assert.match(old.ab.staleWhy, /swing book: .*validated vote.* not cast on old yield data/); assert.equal(old.ab.quality.counts.fail, 0);
  assert.deepEqual(checkEnvelope(old.ab), []);
  // the intraday read names the swing book version of its midnight snapshot
  assert.equal(intradayRead({ snap: old.sb.data, live: {}, date: today, slot: '0600', now, midnightMs: Date.parse(`${today}T00:00:00Z`) }).swingBookVersion, SB.VERSION); }
console.log(`assetBias: ok (${e.data.counts.bullish} bullish, ${e.data.counts.bearish} bearish, ${e.data.counts.neutral} neutral)`);

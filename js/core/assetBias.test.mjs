// node js/core/assetBias.test.mjs
import assert from 'node:assert/strict';
import { coreStore, biasOf, layerOf, layersFor, priceState, biasHistory, economiesFor, LAYERS, RULES } from './assetBias.js';
import * as SB from './swingBook.js';
import * as SWB from './swingBias.js';
import * as CR from './countryRegime.js';
import { checkEnvelope } from './registry.js';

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
console.log(`assetBias: ok (${e.data.counts.bullish} bullish, ${e.data.counts.bearish} bearish, ${e.data.counts.neutral} neutral)`);

// node js/core/macroOutlook.test.mjs: horizons, probabilities, alignment and the forward grade (js/core/macroOutlook.js).
import assert from 'node:assert/strict';
import * as O from './macroOutlook.js';
import { checkEnvelope } from './registry.js';

const fx = (over = {}) => ({ asset: 'USDJPY', label: 'USD/JPY', cls: 'FX', call: 'LONG', confidence: 'HIGH', why: 'x', lastDate: '2026-12-04', inputs: [
  { key: 'slow', evidence: 'U', slowScore: 0.74, firing: false }, { key: 'gapShock5', label: '2y yield-gap shock, 5 days', evidence: 'V', z: 1.65, firing: true, hold: 3 }], ...over });

// a validated 5-day call: probability = the study's hit rate; 20-day lean at 50%; 1-day from the day-bias engine (NO DATA without it)
let h = O.horizonsOf(fx());
assert.equal(h.h5.view, 'LONG'); assert.equal(h.h5.prob, 0.531); assert.equal(h.h5.evidence, 'V'); assert.equal(h.h5.hold, 3);
assert.equal(h.h20.view, 'LEAN LONG'); assert.equal(h.h20.prob, 0.5);
assert.equal(h.h1.view, 'NO DATA'); assert.match(h.h1.basis, /inside the LONG call/);
assert.doesNotMatch(h.h5.basis, /reopened/, 'a standing study carries no audit note');
// a rule whose study the code audit reopened (commodity-rules-heldout, 2026-12-12) says so in its basis
{ const m = O.horizonsOf({ asset: 'XAUUSD', label: 'Gold', cls: 'METAL', call: 'LONG', confidence: 'HIGH', why: 'x', lastDate: '2026-12-04', inputs: [{ key: 'dxy20', label: 'dollar 20-day', evidence: 'V', z: 1.2, firing: true }] });
  // since core-outlook-2 the reopened rule is shadow only: no direction, no probability, and the basis says why
  assert.equal(m.h20.evidence, null); assert.equal(m.h20.prob, 0.5); assert.match(m.h20.basis, /shadow only.*commodity-rules-heldout reopened 2026-12-12/); }
const day = { view: 'SHORT', prob: 0.5026, score: -1.2, strength: 'strong', weights: 'own', replay: { hit: 0.5026, calls: 11871, netSigma: -0.027 } };
h = O.horizonsOf(fx(), day);
assert.equal(h.h1.view, 'SHORT'); assert.equal(h.h1.prob, 0.5026); assert.equal(h.h1.evidence, 'R'); assert.equal(h.h1.confidence, 'STRONG'); assert.equal(h.h1.hold, 1);
assert.match(O.alignment(h).line, /1-day bias runs against it/);
assert.equal(O.alignment(h).state, 'ALIGNED');
// slow layers lean the other way: CONFLICT
assert.equal(O.alignment(O.horizonsOf(fx({ inputs: [{ key: 'slow', evidence: 'U', slowScore: -0.5 }, fx().inputs[1]] }))).state, 'CONFLICT');
// nothing fires: neutral everywhere
h = O.horizonsOf(fx({ call: 'FLAT', confidence: null, inputs: [{ key: 'slow', evidence: 'U', slowScore: 0.05 }] }));
assert.deepEqual([h.h20.view, h.h5.view, h.h1.view], ['NEUTRAL', 'NEUTRAL', 'NO DATA']); assert.equal(O.alignment(h).state, 'NO VIEW');
// metals: dollar rule speaks for 20 days only
const gold = { asset: 'XAUUSD', label: 'Gold', cls: 'METAL', call: 'SHORT', confidence: 'HIGH', inputs: [{ key: 'dxy20', label: 'Dollar index, 20-day change', evidence: 'V', z: 1.8, firing: true }] };
h = O.horizonsOf(gold, null, { version: 'core-outlook-1' }); assert.equal(h.h20.view, 'SHORT'); assert.equal(h.h20.prob, 0.552); assert.equal(h.h5.view, 'NEUTRAL');
// core-outlook-2 (2026-12-12): commodity-rules-heldout reopened, so the dollar rule sets no direction and quotes no probability; shown as shadow
h = O.horizonsOf(gold); assert.equal(h.h20.view, 'NEUTRAL'); assert.equal(h.h20.evidence, null); assert.equal(h.h20.prob, 0.5);
assert.match(h.h20.basis, /shadow only, no direction or probability: Dollar index, 20-day change past its tested threshold/); assert.equal(h.h20.shadow[0].key, 'dxy20');
assert.doesNotMatch(JSON.stringify(h), /0\.552|0\.563/);
// and from a v4 swing-book record (core-swingbook-4) (S / I grade, no vote, shadowFiring)
h = O.horizonsOf({ ...gold, call: 'FLAT', confidence: null, inputs: [{ key: 'dxy20', label: 'Dollar index, 20-day change', evidence: 'I', z: 1.8, firing: false, shadowFiring: true, push: 0 }] });
assert.equal(h.h20.view, 'NEUTRAL'); assert.equal(h.h20.shadow.length, 1);
// the FX 2y-gap shock is unchanged in v2
assert.deepEqual(O.horizonsOf(fx()).h5, O.horizonsOf(fx(), null, { version: 'core-outlook-1' }).h5);
// a LOW call is a 5-day lean at 50%
h = O.horizonsOf({ asset: 'US500', cls: 'IDX', call: 'LONG', confidence: 'LOW', why: 'small votes', inputs: [] }); assert.equal(h.h5.view, 'LEAN LONG'); assert.equal(h.h5.prob, 0.5);
assert.deepEqual(O.ccysOf({ asset: 'EURGBP', cls: 'FX' }), ['EUR', 'GBP']); assert.deepEqual(O.ccysOf({ asset: 'WTI', cls: 'ENERGY' }), ['USD']);

// the envelope
const swingBook = { asOf: '2026-12-07T00:09:00Z', data: { today: '2026-12-07', assets: { USDJPY: fx(), XAUUSD: gold } } };
const catalysts = { asOf: '2026-12-07T00:09:00Z', data: { headline: 'h', meetings: [{ ccy: 'USD', bank: 'Fed', date: '2026-12-09', window: 'd5', priced: 'priced to hike', surprise: 'a hold would surprise dovish by 27bp' }],
  events: [{ ccy: 'USD', date: '2026-12-09', impact: 'high', kind: 'cb-talk', event: 'FOMC Press Conference', window: 'd5' }, { ccy: 'USD', date: '2026-12-10', impact: 'high', kind: 'release', event: 'CPI m/m', window: 'd5' }] } };
const cot = { asOf: '2026-12-04T20:30:00Z', data: { markets: { USD: { pct: 50 }, JPY: { pct: 95, netPctOI: 10 }, GOLD: { pct: 40 } } } };
const vol = { asOf: '2026-12-07T00:00:00Z', data: { instruments: { USDJPY: { hl_median: 0.54, hl_5d: 1.2, hl_20d: 2.4, vol_pct: 13 }, GOLD: { hl_median: 2.8, hl_5d: 6.3, hl_20d: 12.5 } } } };
const env = O.coreStore({ swingBook, catalysts, cot, vol }, { now: Date.parse('2026-12-07T00:20:00Z'), today: '2026-12-07', version: 'core-outlook-1' });   // the assertions below describe v1
assert.deepEqual(checkEnvelope(env), []);
const u = env.data.assets.USDJPY;
assert.equal(u.range.h1, 0.54); assert.equal(env.data.assets.XAUUSD.range.h20, 12.5, 'metal keys map to the vol forecast');
assert.match(u.positioning.line, /JPY specs at the 95th percentile \(crowded long\): the crowd sits AGAINST the call/);
assert.deepEqual(u.catalysts.h5.events.map(e => e.event), ['CPI m/m'], 'the press conference on the meeting day is folded into the meeting');
assert.match(u.summary, /5-day LONG \(53.1%\)/); assert.match(u.summary, /Fed 12-09/);
assert.deepEqual(env.data.views.map(v => v.asset), ['XAUUSD', 'USDJPY'], 'validated views first, higher hit rate first');
assert.equal(env.quality.status, 'warn', 'regime missing is a warn');

// the forward grade: entry at the stamped London-midnight price, traced day by day, graded at the open `hold` sessions later
const bars = { USD_JPY: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((date, i) => ({ date, o: 160 + i, h: 160.5 + i, l: 159 + i, c: 160.8 + i })) };
const stamped = { ...env.data, assets: { ...env.data.assets, USDJPY: { ...env.data.assets.USDJPY, entry: { px: 160.2 } } } };
const rec = O.gradeRecord([{ date: '2026-12-07', data: stamped }], bars, a => ({ USDJPY: 'USD_JPY', XAUUSD: 'XAU_USD' })[a]);
const r = rec.rows.find(x => x.asset === 'USDJPY' && x.horizon === 'h5');
assert.equal(r.status, 'graded'); assert.equal(r.hit, true); assert.equal(r.hold, 3);
assert.equal(r.entryPx, 160.2, 'the stamped midnight price is the entry'); assert.equal(r.exitPx, 163); assert.equal(r.exitDate, '2026-12-10');
assert.equal(r.ret, 1.733); assert.equal(r.path.length, 3, 'one point per session of the hold'); assert.equal(r.mae, -0.752, 'worst point from the first day low');
assert.equal(rec.rows.find(x => x.asset === 'XAUUSD').status, 'pending', 'no bars and no stamp: pending');
assert.equal(rec.byGroup.validated.graded, 1); assert.equal(rec.byGroup.validated.hitRate, 1);
// an open call is marked at the live price; unstamped snapshots fall back to the daily open
const openRow = O.gradeRecord([{ date: '2026-12-09', data: env.data }], bars, a => ({ USDJPY: 'USD_JPY' })[a], { USDJPY: { px: 161, at: 'now' } }).rows.find(x => x.asset === 'USDJPY');
assert.equal(openRow.status, 'open'); assert.equal(openRow.entryPx, 162); assert.equal(openRow.entrySrc, 'daily open (London 00:00)');
assert.equal(openRow.markPx, 161); assert.equal(openRow.rightNow, false, 'LONG from 162, now 161: wrong so far'); assert.equal(openRow.sessions, 2);
assert.equal(O.gradeRecord([{ date: '2026-12-09', data: env.data }], bars, a => ({ USDJPY: 'USD_JPY' })[a]).byGroup.validated.open, 1);
// the bias-o-meter breakdown: swing-bias slow layers grouped from the pair's contributions; positioning and event-risk scales
const swingBias = { data: { layers: [{ id: 'S', name: 'Structural', w: 0.3 }, { id: 'M', name: 'Monetary', w: 0.25 }, { id: 'C', name: 'Positioning', w: 0 }],
  inputs: [{ key: 'value', layer: 'S', label: 'Value', evidence: 'U' }, { key: 'carry', layer: 'M', label: 'Carry', evidence: 'U' }, { key: 'path', layer: 'M', label: 'Path', evidence: 'H' }],
  pairs: { USDJPY: { score: 0.5, read: 'BULLISH', contribs: { value: -0.1, carry: 0.4, path: 0.2 } } } } };
const envBd = O.coreStore({ swingBook, catalysts, cot, vol, swingBias }, { now: Date.parse('2026-12-07T00:20:00Z'), today: '2026-12-07', version: 'core-outlook-1' }), bd = envBd.data.assets.USDJPY.breakdown;
assert.deepEqual(bd.layers.map(l => [l.id, l.score]), [['S', -0.1], ['M', 0.6]], 'weightless layers left out; contributions summed per layer');
assert.equal(bd.pairScore, 0.5); assert.equal(bd.positioning.score, -1.8, 'USD 50th (0) and JPY 95th as quote (-1.8)');
assert.equal(bd.eventRisk.score, 1, 'one meeting in 5 sessions (0.75) + one release (0.25)'); assert.equal(bd.eventRisk.level, 'MEDIUM');
assert.equal(bd.inputs.find(i => i.key === 'gapShock5').firing, true);
// ── versions: v1 reproduces exactly (hashes taken from the v1 code before v2 was added, 2026-12-12); v2 differs only on the commodity rules ──
{ const { createHash } = await import('node:crypto'), H = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
  assert.equal(H(env), '203bb0ad31b9616b5e38454f52785ed68c22b16787eb6e9fe2bd95c9b5b2d6f9', 'core-outlook-1 output changed');
  assert.equal(H(envBd), 'e75c3d7acfd169d1f66542339ce5a502e1238cf17b400acc34ad9e4112b6562c', 'core-outlook-1 output changed (with swing-bias)');
  assert.equal(O.VERSION, 'core-outlook-2'); assert.throws(() => O.coreStore({ swingBook }, { today: '2026-12-07', version: 'x' }), /unknown version/);
  const e2 = O.coreStore({ swingBook, catalysts, cot, vol }, { now: Date.parse('2026-12-07T00:20:00Z'), today: '2026-12-07' });
  assert.equal(e2.version, 'core-outlook-2'); assert.deepEqual(checkEnvelope(e2), []);
  assert.deepEqual(e2.data.assets.USDJPY, env.data.assets.USDJPY, 'FX unchanged');
  assert.deepEqual(e2.data.views.map(v => v.asset), ['USDJPY'], 'gold is no longer a validated view');
  assert.deepEqual(Object.keys(e2.data.evidence), ['gapShock5']); assert.ok(e2.data.shadowRules.dxy20 && e2.data.shadowRules.us2y63);
  assert.doesNotMatch(JSON.stringify(e2.data.assets.XAUUSD.horizons), /0\.552/);
  assert.equal(O.gradeRecord([{ date: '2026-12-07', data: e2.data }], {}, a => a).rows.filter(r => r.asset === 'XAUUSD' && r.horizon === 'h20').length, 0, 'no graded 20-day gold call'); }
// swing book core-swingbook-5 (stale gate): a validated vote the book did not cast sets no direction and quotes no probability; the horizon says so,
// and the swing book's stale flag rides on the outlook's envelope. v1 (frozen) reads neither.
{ const gated = fx({ call: 'FLAT', confidence: null, inputs: [{ key: 'slow', evidence: 'U', slowScore: 0.05 },
    { key: 'gapShock5', label: '2y yield-gap shock, 5 days', evidence: 'V', z: 1.65, firing: false, suppressed: true, staleDays: 4, asOf: '2026-12-16', hold: 3 }] });
  const g = O.horizonsOf(gated);
  assert.equal(g.h5.view, 'NEUTRAL'); assert.equal(g.h5.evidence, null); assert.equal(g.h5.prob, 0.5);
  assert.deepEqual(g.h5.suppressed, [{ key: 'gapShock5', label: '2y yield-gap shock, 5 days', z: 1.65, asOf: '2026-12-16', staleDays: 4 }]);
  assert.match(g.h5.basis, /no validated 5-day input fires; validated rule not cast: 2y yield-gap shock, 5 days past its tested threshold \(z 1.65\) on data 4 business days old/);
  assert.equal(g.h20.suppressed, undefined); assert.equal(O.horizonsOf(fx()).h5.suppressed, undefined);
  assert.equal(O.horizonsOf(gated, null, { version: 'core-outlook-1' }).h5.suppressed, undefined);
  const sb = { asOf: '2026-12-22T00:05:00.000Z', stale: true, staleWhy: '1 validated vote not cast on old yield data (USDJPY)', data: { today: '2026-12-22', assets: { USDJPY: gated } } };
  const e = O.coreStore({ swingBook: sb }, { now: Date.parse('2026-12-22T00:06:00Z'), today: '2026-12-22' });
  assert.deepEqual(checkEnvelope(e), []); assert.equal(e.stale, true); assert.match(e.staleWhy, /swing book: 1 validated vote not cast on old yield data \(USDJPY\)/);
  assert.deepEqual(e.data.views.filter(v => v.asset === 'USDJPY' && v.h5 !== 'NEUTRAL'), []);
  assert.doesNotMatch(O.coreStore({ swingBook: sb }, { now: Date.parse('2026-12-22T00:06:00Z'), today: '2026-12-22', version: 'core-outlook-1' }).staleWhy, /swing book/); }
console.log('macroOutlook: ok');

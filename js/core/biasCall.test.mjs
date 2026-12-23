// node js/core/biasCall.test.mjs: the one call per desk market, read from the kept bias system (js/core/biasCall.js).
import assert from 'node:assert/strict';
import { DATASET, VERSION, SOURCE, UNCOVERED_WHY, DESK_MAP, DESK_MARKETS, COVERED, UNCOVERED, QUALITY, deskMarketOf, assetKeyOf, callFor, coreStore } from './biasCall.js';
import * as AB from './assetBias.js';
import * as SB from './swingBook.js';
import * as SWB from './swingBias.js';
import * as CR from './countryRegime.js';
import { checkEnvelope, DATASETS } from './registry.js';
import { allInstruments, DESK_UNIVERSE } from '../deskPack.js';

// ── THE NAME MAP: explicit, complete, one claim per key ──
const desk = allInstruments(), keys = new Set(SB.ASSETS.map(a => a.asset));
assert.equal(desk.length, 51, 'the desk universe this map was written against (a new desk market needs a line in DESK_MAP)');
// every desk market maps to exactly one asset-bias key or to null (NO VIEW); the map names nothing the desk does not trade
assert.deepEqual([...DESK_MARKETS].sort(), [...desk].sort(), 'DESK_MAP and js/deskPack.js DESK_UNIVERSE name the same markets');
for (const m of desk) { assert.ok(Object.prototype.hasOwnProperty.call(DESK_MAP, m), `${m} has no line in DESK_MAP`);
  const k = DESK_MAP[m]; assert.ok(k === null || (typeof k === 'string' && keys.has(k)), `${m} -> ${k} is not an asset-bias market`); }
// no asset-bias key is claimed twice
{ const claimed = COVERED.map(m => DESK_MAP[m]); assert.equal(new Set(claimed).size, claimed.length, 'an asset-bias key is claimed by two desk markets'); }
// the map, in full
assert.deepEqual({ ...DESK_MAP }, {
  EURUSD: 'EURUSD', GBPUSD: 'GBPUSD', USDJPY: 'USDJPY', AUDUSD: 'AUDUSD', NZDUSD: 'NZDUSD', USDCAD: 'USDCAD', USDCHF: 'USDCHF',
  GBPJPY: 'GBPJPY', EURGBP: 'EURGBP', EURJPY: 'EURJPY', EURCHF: 'EURCHF', GBPCHF: 'GBPCHF', AUDJPY: 'AUDJPY', CADJPY: 'CADJPY', EURAUD: 'EURAUD',
  EURCAD: 'EURCAD', EURNZD: 'EURNZD', GBPAUD: 'GBPAUD', GBPCAD: 'GBPCAD', AUDCAD: 'AUDCAD', NZDCAD: 'NZDCAD', NZDJPY: 'NZDJPY', GBPNZD: 'GBPNZD',
  AUDNZD: 'AUDNZD', AUDCHF: 'AUDCHF', NZDCHF: 'NZDCHF', CADCHF: 'CADCHF', CHFJPY: 'CHFJPY',
  EURNOK: null, EURSEK: null, USDNOK: null, USDSEK: null,
  NQ: 'NAS100', SPX500: 'US500', US30: 'US30', US2000: 'US2000', DE30: 'DE40', UK100: 'UK100',
  GOLD: 'XAUUSD', SILVER: 'XAGUSD', PLATINUM: 'XPTUSD', COPPER: 'COPPER', PALLADIUM: null,
  WTI: 'WTI', BRENT: 'BRENT', NATGAS: 'NATGAS',
  SOYBEAN: null, WHEAT: null, CORN: null, SUGAR: null, BTCUSD: null });
assert.equal(COVERED.length, 41); assert.deepEqual([...UNCOVERED].sort(), ['BTCUSD', 'CORN', 'EURNOK', 'EURSEK', 'PALLADIUM', 'SOYBEAN', 'SUGAR', 'USDNOK', 'USDSEK', 'WHEAT']);
// every FX pair of the desk that the swing book trades keeps its own name; every index, metal and energy market of the desk is placed
for (const m of [...DESK_UNIVERSE.fx_majors, ...DESK_UNIVERSE.fx_crosses]) if (keys.has(m)) assert.equal(DESK_MAP[m], m);
for (const m of DESK_UNIVERSE.indices) assert.equal(SB.ASSETS.find(a => a.asset === DESK_MAP[m])?.cls, 'IDX', m);
for (const m of DESK_UNIVERSE.energy) assert.equal(DESK_MAP[m], m);
assert.throws(() => { DESK_MAP.GOLD = 'XAGUSD'; }, TypeError, 'the map is frozen');
// names: any case and separators; an asset-bias key finds its desk market; anything else is null, never a throw
assert.equal(deskMarketOf('gold'), 'GOLD'); assert.equal(deskMarketOf('eur/usd'), 'EURUSD'); assert.equal(deskMarketOf('EUR_USD'), 'EURUSD'); assert.equal(deskMarketOf(' nq '), 'NQ');
assert.equal(deskMarketOf('XAUUSD'), 'GOLD'); assert.equal(deskMarketOf('NAS100'), 'NQ'); assert.equal(deskMarketOf('US500'), 'SPX500'); assert.equal(deskMarketOf('DE40'), 'DE30');
assert.equal(deskMarketOf('JP225'), null, 'asset bias holds the Nikkei but the desk has no such market');
for (const bad of ['TSLA', '', null, undefined, 42, {}, [], 'constructor', '__proto__', 'toString', 'hasOwnProperty']) assert.equal(deskMarketOf(bad), null, String(bad));
assert.equal(assetKeyOf('GOLD'), 'XAUUSD'); assert.equal(assetKeyOf('PALLADIUM'), null); assert.equal(assetKeyOf('TSLA'), null);

// ── the registration ──
assert.equal(DATASET, 'bias-call'); assert.equal(VERSION, 'core-biascall-1'); assert.equal(SOURCE, 'asset-bias');
assert.equal(DATASETS['bias-call'].layer, 4); assert.equal(DATASETS['bias-call'].routes.core, '/api/core/bias-call'); assert.equal(DATASETS['bias-call'].module, 'js/core/biasCall.js');
assert.ok(QUALITY.every(q => q.id && q.what && (q.fail || q.warn)));

// ── the whole chain on the real code: swing bias -> swing book -> asset bias -> bias call ──
const now = Date.parse('2026-12-18T00:10:00Z'), today = '2026-12-18';
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const gauss = r => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / Math.sqrt(0.5); };
function days(n, end) { const out = []; let t = Date.parse(`${end}T00:00:00Z`) - 864e5; while (out.length < n) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) out.unshift(new Date(t).toISOString().slice(0, 10)); t -= 864e5; } return out; }
const D = days(330, today);
const walk = (seed, drift = 0) => { const r = rng(seed); let p = 100; return D.map(date => { p *= Math.exp(drift + 0.005 * gauss(r)); return { date, o: p, h: p * 1.002, l: p * 0.998, c: p }; }); };
const lin = Object.fromEntries(SWB.CCYS.map((c, i) => [c, 3.5 - i])), pillar = v => ({ score: v / 4, asOf: '2026-11-01' }), fz = v => ({ z: v / 2, asOf: '2026-12-16' });
const fundamental = { asOf: '2026-12-01T00:00:00.000Z', data: { currencies: Object.fromEntries(SWB.CCYS.map(c => [c, { ccy: c,
  pillars: { growth: pillar(lin[c]), inflation: pillar(-lin[c]), labour: pillar(lin[c]), demand: pillar(lin[c]), external: pillar(lin[c]) } }])) } };
const cbPricing = { asOf: '2026-12-17T07:30:00.000Z', data: { banks: Object.fromEntries(SWB.CCYS.map(c => [c, { m12: { bp: lin[c] * 10, w1Bp: lin[c] }, source: { asOf: '2026-12-16' } }])) } };
const taylor = { fetchedAt: '2026-12-17T14:00:00.000Z', rows: SWB.CCYS.map(c => ({ ccy: c, ok: true, rule: 3 + lin[c] / 2, market: 3, inputs: { market: { asOf: '2026-12-17T07:30:00.000Z' } } })) };
const factors = { at: '2026-12-17T14:35:00.000Z', rows: SWB.CCYS.map(c => ({ ccy: c, factors: { value: fz(lin[c]), carry: fz(lin[c]), surprise: fz(lin[c]), risk: fz(lin[c]), priceMom: fz(lin[c]) } })) };
const swingBias = SWB.coreStore({ fundamental, cbPricing, taylor, factors }, now), countryRegime = CR.coreStore({ fundamental, cbPricing, series: {} }, now);
const syms = [...new Set([...SB.ASSETS.map(a => a.sym), ...Object.keys(SB.DXY_W), ...Object.values(SB.Y2_PROXY)])];
const bars = Object.fromEntries(syms.map((s, i) => [s, walk(100 + i, s === 'XAU_USD' ? 0.004 : s === 'NAS100_USD' ? -0.004 : 0)]));
const serie = (seed, lvl, v) => { const r = rng(seed); let x = lvl; return D.map(date => { x += v * gauss(r); return { date, value: x }; }); };
// a USD 2y shock over the last five days (the validated rule fires on the USD pairs); JPY flat
const y2 = Object.fromEntries(SB.Y2_CCYS.map((c, i) => [c, serie(500 + i, 3, 0.03)]));
y2.USD = y2.USD.map((p, i) => ({ ...p, value: 3 + (i >= D.length - 5 ? 0.25 * (i - D.length + 6) : 0) })); y2.JPY = y2.JPY.map(p => ({ ...p, value: 1 }));
const series = { us2y: serie(1, 4, 0.03), bei: serie(2, 2.3, 0.01), tips: serie(3, 2, 0.02), hy: serie(4, 3, 0.03), vix: serie(5, 18, 0.6), vix3m: serie(6, 20, 0.4), vxn: serie(7, 22, 0.7) };
const chain = (yy, bb = bars) => { const sb = SB.coreStore({ swingBias, y2: yy, bars: bb, series, prev: null, cot: null, surprise: null, events: [] }, { now, today });
  const ab = AB.coreStore({ swingBook: sb, swingBias, countryRegime, bars: bb, history: [] }, { now, today }); return { sb, ab, bc: coreStore(ab, { now }) }; };
const { sb, ab, bc } = chain(y2), C = bc.data.calls;

assert.deepEqual(checkEnvelope(bc), []); assert.equal(bc.dataset, 'bias-call'); assert.equal(bc.layer, 4); assert.equal(bc.ok, true); assert.equal(bc.version, VERSION);
assert.equal(bc.quality.counts.fail, 0); assert.equal(bc.asOf, ab.asOf); assert.equal(bc.stale, ab.stale);
assert.deepEqual(bc.data.source, { dataset: 'asset-bias', version: AB.VERSION, swingBookVersion: SB.VERSION, asOf: ab.asOf });
// every desk market has a row, with every field, whichever kind it is
const FIELDS = ['market', 'source', 'version', 'asOf', 'call', 'bias', 'strength', 'label', 'score', 'evidence', 'topLayers', 'changed', 'stale', 'why'];
assert.deepEqual(Object.keys(C).sort(), [...desk].sort());
for (const m of desk) { const r = C[m];
  for (const f of FIELDS) assert.ok(f in r, `${m} has no ${f}`);
  assert.equal(r.market, m); assert.equal(r.source, 'asset-bias'); assert.equal(r.version, AB.VERSION); assert.equal(r.asOf, ab.asOf);
  assert.ok(['LONG', 'SHORT', 'FLAT', 'NO VIEW'].includes(r.call), `${m} ${r.call}`);
  assert.ok(['V', 'U', '-'].includes(r.evidence.tag)); assert.equal(typeof r.evidence.text, 'string'); assert.deepEqual(Object.keys(r.evidence), ['tag', 'text']);
  assert.ok(Array.isArray(r.topLayers) && r.topLayers.length <= 3); assert.equal(typeof r.changed, 'boolean'); assert.equal(typeof r.stale, 'boolean'); assert.ok(r.why);
}
// a covered market: everything is the asset-bias row's, and the call is the swing book's trade call, unchanged
for (const m of COVERED) { const k = DESK_MAP[m], a = ab.data.assets[k], s = sb.data.assets[k], r = C[m];
  assert.equal(r.assetKey, k); assert.equal(r.call, s.call, `${m}: the call is the swing book's`); assert.equal(r.confidence, s.confidence); assert.equal(r.hold, s.hold); assert.equal(r.watchOnly, !!s.watchOnly);
  assert.equal(r.score, s.score); assert.equal(r.bias, a.bias); assert.equal(r.strength, a.strength); assert.equal(r.label, a.read);
  assert.equal(r.evidence.tag, a.evidence.tag); assert.equal(r.evidence.text, a.evidence.text); assert.equal(r.changed, a.changed); assert.equal(r.why, a.why); assert.equal(r.callWhy, s.why);
  const want = [...a.layers].filter(l => l.contribution).sort((x, y) => Math.abs(y.contribution) - Math.abs(x.contribution)).slice(0, 3).map(l => ({ name: l.name, contribution: l.contribution }));
  assert.deepEqual(r.topLayers, want, m); for (let i = 1; i < r.topLayers.length; i++) assert.ok(Math.abs(r.topLayers[i - 1].contribution) >= Math.abs(r.topLayers[i].contribution));
  assert.equal(r.stale, false, `${m}: ${r.staleWhy}`); }
// the desk's names reach the right markets
assert.equal(C.GOLD.assetKey, 'XAUUSD'); assert.equal(C.GOLD.score, sb.data.assets.XAUUSD.score); assert.equal(C.NQ.assetKey, 'NAS100'); assert.equal(C.SPX500.assetKey, 'US500'); assert.equal(C.DE30.assetKey, 'DE40');
assert.equal(C.NQ.watchOnly, true, 'indices are watch-only in the swing book');
// the validated rule fired on USD/JPY: the call and its V grade arrive together
assert.equal(sb.data.assets.USDJPY.inputs.find(i => i.key === 'gapShock5').firing, true);
assert.equal(C.USDJPY.call, 'LONG'); assert.equal(C.USDJPY.evidence.tag, 'V'); assert.match(C.USDJPY.evidence.text, /^Validated rule firing: 2y yield-gap shock, 53\.1% out of sample/); assert.equal(C.USDJPY.bias, 'BULLISH');
// an uncovered desk market: NO VIEW, said plainly, never a borrowed call
for (const m of UNCOVERED) { const r = C[m];
  assert.equal(r.call, 'NO VIEW'); assert.equal(r.why, 'not covered by the bias system yet'); assert.equal(r.why, UNCOVERED_WHY); assert.equal(r.assetKey, null); assert.equal(r.bias, null); assert.equal(r.score, null);
  assert.equal(r.label, 'NO VIEW'); assert.deepEqual(r.evidence, { tag: '-', text: 'No view.' }); assert.deepEqual(r.topLayers, []); assert.equal(r.changed, false); assert.equal(r.stale, false); }
// the envelope lists what is and is not covered, and what asset bias holds that no desk market reads
assert.deepEqual(bc.data.uncovered, [...UNCOVERED]); assert.deepEqual(bc.data.covered, [...COVERED]); assert.deepEqual(bc.data.unclaimed, ['JP225']); assert.deepEqual(bc.data.map, { ...DESK_MAP });
{ const s = bc.data.summary; assert.equal(s.markets, 51); assert.equal(s.covered, 41); assert.equal(s.uncovered, 10); assert.equal(s.long + s.short + s.flat + s.noView, 51); assert.equal(s.noView, 10);
  assert.equal(s.evidence.V + s.evidence.U + s.evidence.none, 41); assert.ok(s.evidence.V >= 1);
  assert.equal(s.evidence.V, COVERED.filter(m => ab.data.assets[DESK_MAP[m]].evidence.tag === 'V').length); }
assert.match(bc.notes.join(' '), /10 desk markets are outside the bias system and read NO VIEW \(EURNOK, EURSEK, USDNOK, USDSEK, PALLADIUM, SOYBEAN, WHEAT, CORN, SUGAR, BTCUSD\)/);

// ── callFor: one market, by any name; an unknown name is NO VIEW, never a throw ──
assert.deepEqual(callFor(ab, 'gold'), C.GOLD); assert.deepEqual(callFor(ab, 'XAUUSD'), C.GOLD); assert.deepEqual(callFor(ab, 'eur/usd'), C.EURUSD);
for (const bad of ['TSLA', '', null, undefined, 42, {}, 'constructor', '__proto__', 'JP225']) { const r = callFor(ab, bad);
  assert.equal(r.call, 'NO VIEW', String(bad)); assert.equal(r.why, 'not a desk market'); assert.equal(r.known, false); assert.equal(r.source, 'asset-bias'); for (const f of FIELDS) assert.ok(f in r); }

// ── the stale gate reaches the desk name: USD 2y two business days old, the vote is not cast, the row says so ──
{ const old = chain({ ...y2, USD: y2.USD.slice(0, -1) }), r = old.bc.data.calls.USDJPY;
  assert.equal(r.call, old.sb.data.assets.USDJPY.call); assert.notEqual(r.evidence.tag, 'V'); assert.match(r.evidence.text, /not counted: yield data 2 business days old/);
  assert.equal(r.stale, true); assert.match(r.staleWhy, /a validated vote was not cast: its data is 2 business days old/);
  assert.equal(old.bc.stale, true); assert.match(old.bc.staleWhy, /^asset bias: swing book: /); assert.equal(old.bc.quality.byKey.USDJPY, 'warn'); assert.equal(old.bc.quality.counts.fail, 0);
  assert.equal(old.bc.data.calls.EURGBP.stale, false, 'a pair with two fresh legs is not marked'); assert.deepEqual(checkEnvelope(old.bc), []); }

// ── no price data for a covered market: NO VIEW with the reason (asset bias NO DATA), not a FLAT that reads like a decision ──
{ const nb = { ...bars }; delete nb.XAU_USD; const x = chain(y2, nb), r = x.bc.data.calls.GOLD;
  assert.equal(x.ab.data.assets.XAUUSD.bias, 'NO DATA'); assert.equal(r.call, 'NO VIEW'); assert.equal(r.assetKey, 'XAUUSD'); assert.match(r.why, /no recent price data/); assert.equal(r.stale, true);
  assert.equal(r.bias, null); assert.equal(r.evidence.tag, '-'); assert.equal(x.bc.quality.byKey.GOLD, 'warn'); assert.equal(x.bc.data.calls.SILVER.call, x.sb.data.assets.XAGUSD.call); }

// ── a covered market missing from the answer, and no answer at all: NO VIEW everywhere, a valid envelope, quality says why ──
{ const cut = structuredClone(ab); delete cut.data.assets.XAUUSD; const x = coreStore(cut, { now });
  assert.equal(x.data.calls.GOLD.call, 'NO VIEW'); assert.match(x.data.calls.GOLD.why, /no answer for this market tonight/); assert.equal(x.data.calls.GOLD.assetKey, 'XAUUSD');
  assert.ok(x.quality.issues.some(i => i.key === 'GOLD' && i.id === 'held' && i.status === 'warn')); assert.equal(x.data.calls.SILVER.call, C.SILVER.call); }
for (const none of [null, undefined, {}, { ok: false, data: null }]) { const x = coreStore(none, { now });
  assert.deepEqual(checkEnvelope(x), []); assert.equal(x.ok, false); assert.equal(x.stale, true); assert.equal(x.staleWhy, 'asset-bias not held'); assert.equal(x.quality.status, 'fail');
  assert.equal(Object.keys(x.data.calls).length, 51); for (const r of Object.values(x.data.calls)) assert.equal(r.call, 'NO VIEW');
  assert.equal(x.data.calls.GOLD.why, 'the bias system answer is not held'); assert.equal(x.data.calls.CORN.why, UNCOVERED_WHY); assert.deepEqual(x.data.unclaimed, []); }
assert.equal(callFor(null, 'GOLD').call, 'NO VIEW'); assert.equal(callFor(undefined, undefined).call, 'NO VIEW');
// pure: the asset-bias answer is not touched
{ const before = JSON.stringify(ab); coreStore(ab, { now }); callFor(ab, 'GOLD'); assert.equal(JSON.stringify(ab), before); }
console.log(`biasCall: ok (${bc.data.summary.covered} of ${bc.data.summary.markets} desk markets covered; ${bc.data.summary.long} long, ${bc.data.summary.short} short, ${bc.data.summary.flat} flat, ${bc.data.summary.noView} no view; evidence V ${bc.data.summary.evidence.V}, U ${bc.data.summary.evidence.U})`);

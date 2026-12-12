// node js/core/swingBook.test.mjs
import assert from 'node:assert/strict';
import { coreStore, VERSION, VERSIONS, changeZ, gapShock, dxyChange, lifecycle, updateBook, bookStats, review, nowcastY2, groupRisk, strengthIndex, ASSETS, DXY_W, RULES, Y2_PROXY } from './swingBook.js';
import { checkEnvelope } from './registry.js';

const today = '2026-12-07', now = Date.parse('2026-12-07T00:05:00Z');
// business dates ending the day before `today`
const dates = (n, end = '2026-12-04') => { const out = []; let t = Date.parse(end + 'T12:00:00Z'); while (out.length < n) { const d = new Date(t); if (d.getUTCDay() % 6) out.unshift(d.toISOString().slice(0, 10)); t -= 864e5; } return out; };
const D = dates(330);
// deterministic noise
let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
const walk = (start, vol, last = 0) => { let v = start; return D.map((d, i) => { v *= Math.exp(vol * rnd() + (i >= D.length - 20 ? last : 0)); return { date: d, o: v, h: v * 1.002, l: v * 0.998, c: v, complete: true }; }); };

// changeZ: a flat series with a final jump gives a large z; too few points gives null
{ const v = Array.from({ length: 200 }, (_, i) => Math.sin(i) * 0.01); v.push(v.at(-1) + 1); const r = changeZ(v, 5); assert.ok(r.z > 10); assert.equal(changeZ([1, 2, 3], 1).z, null); }

// a strong USD 2y rise over the last 5 days -> USD pairs' gap shock fires on the USD side
const y2 = Object.fromEntries(['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'].map(c => [c, D.map((d, i) => ({ date: d, value: 3 + 0.02 * rnd() + (c === 'USD' && i >= D.length - 5 ? 0.15 * (i - D.length + 6) : 0) }))]));
y2.USD.push({ date: today, value: 99 });   // dated on the snapshot day: must be ignored
{ const g = gapShock(y2, 'USD', 'JPY', today, 5); assert.ok(g.z > 1.5, `USDJPY shock z ${g.z}`); assert.ok(gapShock(y2, 'EUR', 'USD', today, 5).z < -1.5); assert.ok(g.asOf < today); }

// bars: dollar legs trend so the DXY rises over 20 days; every asset gets a walk
const bars = {};
for (const a of ASSETS) bars[a.sym] = walk(100, 0.008);
for (const k of Object.keys(DXY_W)) bars[k] = walk(1.2, 0.003, DXY_W[k] > 0 ? 0.004 : -0.004);
bars.EUR_USD.push({ date: today, o: 1, h: 1, l: 1, c: 1, complete: false });   // live bar: never used for signals
{ const x = dxyChange(bars, today); assert.ok(x.z > 1.5, `dxy z ${x.z}`); assert.ok(x.asOf < today); }

const series = { us2y: y2.USD.slice(0, -1), bei: D.map(d => ({ date: d, value: 2.3 + 0.01 * rnd() })), tips: D.map(d => ({ date: d, value: 1.8 + 0.01 * rnd() })),
  hy: D.map(d => ({ date: d, value: 3 + 0.01 * rnd() })), vix: D.map(d => ({ date: d, value: 15 + rnd() })), vix3m: D.map(d => ({ date: d, value: 17 + rnd() })), vxn: D.map(d => ({ date: d, value: 20 + rnd() })) };
const cot = { GOLD: { z: 1.2, netPctOI: 26, pct: 80, reportDate: '2026-12-01', trader: 'managed money' }, NQ: { z: -0.5, netPctOI: 3, pct: 40, reportDate: '2026-12-01' } };
const surprise = { USD: { score: 0.4, lastPrint: '2026-12-04T15:00:00.000Z' } };
const events = [{ country: 'USD', event: 'Non-Farm Employment Change', impact: 'High', ms: Date.parse('2026-12-07T13:30:00Z') },
  { country: 'JPY', event: 'GDP', impact: 'High', ms: Date.parse('2026-12-09T23:50:00Z') }, { country: 'USD', event: 'Old', impact: 'High', ms: Date.parse('2026-12-04T13:30:00Z') }];
const swingBias = { asOf: '2026-12-06T23:00:00.000Z', data: { pairs: { USDJPY: { score: 0.6, read: 'BULLISH', decision: { crowd: null } }, EURUSD: { score: -0.6, read: 'BEARISH', decision: {} } } } };

// The assertions below describe core-swingbook-2 (kept reproducible); v3 is checked against it at the end.
const fixture = { swingBias, y2, bars, series, cot, surprise, events, prev: { assets: { USDJPY: { call: 'LONG', score: 0.5 }, XAUUSD: { call: 'LONG', score: 1 } } } };
const out = coreStore(fixture, { now, today, version: 'core-swingbook-2' });
assert.deepEqual(checkEnvelope(out), []);
assert.equal(out.dataset, 'swing-book');
assert.equal(out.quality.counts.fail, 0, JSON.stringify(out.quality.issues));
const A = out.data.assets;
assert.equal(Object.keys(A).length, ASSETS.length);
// FX: validated shock + agreeing slow layer -> HIGH long USDJPY, 3-day hold, strengthening vs yesterday
assert.equal(A.USDJPY.call, 'LONG'); assert.equal(A.USDJPY.confidence, 'HIGH'); assert.equal(A.USDJPY.hold, 3);
assert.ok(['strengthening', 'confirmed'].includes(A.USDJPY.lifecycle));
assert.equal(A.EURUSD.call, 'SHORT');
// metals: the dollar rose -> validated rule says SHORT gold, 20-session hold; yesterday was LONG -> reversed
assert.equal(A.XAUUSD.call, 'SHORT'); assert.ok(['HIGH', 'MEDIUM'].includes(A.XAUUSD.confidence)); assert.equal(A.XAUUSD.hold, 20); assert.equal(A.XAUUSD.lifecycle, 'reversed');
// energy: US 2y rose sharply over 3 months? (only the last 5 days, so the 63-day z is large too) -> SHORT oil, validated
assert.equal(A.WTI.call, 'SHORT'); assert.equal(A.WTI.hold, 20);
// indices: no validated input exists, so never above LOW
for (const k of ['US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100', 'JP225']) assert.ok([null, 'LOW'].includes(A[k].confidence), k);
// no input dated on/after the snapshot date; stops and sizes are set on every call
for (const a of Object.values(A)) { for (const i of a.inputs) assert.ok(!i.asOf || String(i.asOf).slice(0, 10) < today, `${a.asset} ${i.key} ${i.asOf}`);
  if (a.call !== 'FLAT') { assert.ok(a.stopPct > 0); assert.ok(a.watchOnly || a.notionalPctOfEquity > 0); assert.ok(a.hold > 0); } }
// v2: indices are watch-only (no risk); every call has a for/against sentence; event risk lists only future high-impact events for the call's currencies
for (const k of ['US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100', 'JP225']) { assert.equal(A[k].watchOnly, true); assert.equal(A[k].riskPct, 0); }
for (const a of Object.values(A)) if (a.call !== 'FLAT') assert.match(a.forAgainst, /^For: .*\. Against: .*\.$/);
assert.deepEqual(A.USDJPY.eventRisk.map(e => e.event), ['Non-Farm Employment Change']);
assert.deepEqual(A.EURGBP.eventRisk, []);
assert.equal(A.XAUUSD.eventRisk.length, 1);
// dxy20 was held out on platinum only: gold's input and its reason say so (the vote is the frozen one)
{ const gi = A.XAUUSD.inputs.find(i => i.key === 'dxy20'), pi = A.XPTUSD.inputs.find(i => i.key === 'dxy20');
  assert.match(gi.note, /platinum only \(reopened by a code audit 2026-12-12, not settled\); gold was in the fit set/); assert.match(pi.note, /held out/);
  assert.match(A.XAUUSD.why, /fired/, A.XAUUSD.why); assert.match(A.XAUUSD.why, /passed on platinum only \(commodity-rules-heldout, reopened by a code audit 2026-12-12, not settled\); in-sample for this market/); assert.doesNotMatch(A.XAUUSD.why, /validated/); }
assert.ok(A.XAUUSD.inputs.some(i => i.key === 'cot' && i.evidence === 'X' && i.push === 0));
assert.ok(A.NAS100.inputs.some(i => i.key === 'vxn5') && A.NAS100.inputs.some(i => i.key === 'vixTerm' && i.z != null));
assert.ok(A.USDJPY.inputs.some(i => i.key === 'str5' && i.z != null) && A.USDJPY.inputs.some(i => i.key === 'riskOff'));
// v2 sizing: risk per call <= the base unit, every group <= the group cap, the book <= the book cap
const calls = Object.values(A).filter(a => a.call !== 'FLAT' && !a.watchOnly);
for (const a of calls) { assert.ok(a.riskPct > 0 && a.riskPct <= RULES.riskPct + 1e-9, `${a.asset} ${a.riskPct}`); assert.ok(a.group >= 1); }
for (const g of out.data.groups) assert.ok(g.riskPct <= RULES.groupRiskPct + 1e-6, JSON.stringify(g));
assert.ok(out.data.bookRiskPct <= RULES.bookRiskPct + 1e-6);
// the metals move with each other: gold, silver and platinum share one budget when their returns are identical
{ const b2 = {}, w = walk(100, 0.01); for (const s of ['XAU_USD', 'XAG_USD', 'XPT_USD']) b2[s] = w.map(x => ({ ...x })); b2.EUR_USD = walk(1, 0.005);
  const cs = [{ asset: 'XAUUSD', label: 'Gold', sym: 'XAU_USD', call: 'SHORT', riskPct: 0.5, stopPct: 5 }, { asset: 'XAGUSD', label: 'Silver', sym: 'XAG_USD', call: 'SHORT', riskPct: 0.5, stopPct: 5 },
    { asset: 'XPTUSD', label: 'Platinum', sym: 'XPT_USD', call: 'SHORT', riskPct: 0.5, stopPct: 5 }, { asset: 'EURUSD', label: 'EUR/USD', sym: 'EUR_USD', call: 'LONG', riskPct: 0.5, stopPct: 1 }];
  const g = groupRisk(cs, b2, today); assert.equal(g.length, 2); assert.deepEqual(g[0].members, ['XAUUSD', 'XAGUSD', 'XPTUSD']);
  assert.ok(Math.abs(g[0].riskPct - RULES.groupRiskPct) < 1e-6); assert.equal(cs[3].riskPct, 0.5); assert.ok(Math.abs(cs[0].riskPct - RULES.groupRiskPct / 3) < 1e-3); }
// nowcast: a bond future whose log price falls 1% for every +0.1 yield fills the unpublished days; nothing on/after today
{ const pd = dates(200), off = pd.slice(0, -2), yv = [], bb = []; let y = 3, lp = Math.log(100);
  for (const d of pd) { const dy = 0.03 * rnd(); y += dy; lp -= dy / 10; yv.push({ date: d, value: y }); bb.push({ date: d, o: 0, h: 0, l: 0, c: Math.exp(lp) }); }
  bb.push({ date: today, o: 1, h: 1, l: 1, c: 1 });
  const n = nowcastY2(yv.slice(0, -2), bb, today);
  assert.equal(n.est.length, 2); assert.ok(n.r2 > 0.99); assert.ok(Math.abs(n.est.at(-1).value - yv.at(-1).value) < 1e-6, `${n.est.at(-1).value} vs ${yv.at(-1).value}`);
  assert.ok(n.est.every(p => p.date < today));
  const weak = nowcastY2(yv.slice(0, -2), bb.map(b => ({ ...b, c: 100 * Math.exp(0.01 * rnd()) })), today); assert.equal(weak.est.length, 0); assert.match(weak.why, /weak/);
  // the proxy stopped 5 days before the last official point: official points only, same as before, and the reason names the stop
  const dead = nowcastY2(yv, bb.filter(b => b.date <= pd[pd.length - 6]), today);
  assert.equal(dead.est.length, 0); assert.deepEqual(dead.points, yv); assert.equal(dead.why, `bond-future proxy has no bar after ${pd[pd.length - 6]} (official to ${pd.at(-1)}): official points only, no nowcast`); }
// strength index: a currency that rises against all others has a positive 5-day strength vs any
{ const si = strengthIndex(bars, today); assert.ok(si.USD instanceof Map && si.USD.size > 100); }
// tested-null inputs never move the score
for (const a of Object.values(A)) for (const i of a.inputs) if (i.evidence === 'X') assert.equal(i.push, 0);
// ranking: HIGH before LOW
const conf = out.data.ranking.map(r => r.confidence); assert.ok(conf.indexOf('LOW') === -1 || conf.lastIndexOf('HIGH') < conf.indexOf('LOW'));

// lifecycle
assert.equal(lifecycle({ call: 'LONG', score: 1 }, null), 'new');
assert.equal(lifecycle({ call: 'FLAT', score: 0 }, { call: 'LONG', score: 1 }), 'faded');
assert.equal(lifecycle({ call: 'LONG', score: 0.5 }, { call: 'LONG', score: 1 }), 'weakening');

// the forward book: opens once, holds, then closes on the hold; a stop closes first
{ const snap = { today: '2026-12-01', assets: { X: { asset: 'X', sym: 'X', cls: 'FX', call: 'LONG', confidence: 'HIGH', score: 1, size: 1, lastClose: 100, stopPct: 2, sigmaDailyPct: 0.8, hold: 2, why: 'w' } } };
  let book = updateBook([], snap, {}); assert.equal(book.length, 1); assert.equal(book[0].status, 'open');
  const b = { X: [{ date: '2026-12-01', o: 100, h: 101, l: 99.5, c: 100.5 }, { date: '2026-12-02', o: 100.5, h: 101.5, l: 100, c: 101 }] };
  book = updateBook(book, { ...snap, today: '2026-12-02' }, b); assert.equal(book.length, 1, 'no second trade while one is open'); assert.equal(book[0].status, 'open');
  book = updateBook(book, { ...snap, today: '2026-12-03' }, b); assert.equal(book[0].status, 'closed'); assert.equal(book[0].exitWhy, 'hold'); assert.ok(book[0].pnlPct > 0);
  const st = updateBook([{ ...book[0], status: 'open', days: 0, exit: undefined }], { ...snap, today: '2026-12-03' }, { X: [{ date: '2026-12-02', h: 100, l: 97, c: 98 }] });
  assert.equal(st[0].exitWhy, 'stop'); assert.ok(st[0].pnlSigma < 0);
  assert.equal(bookStats(book).all.n, 1);
  const wb = updateBook([], { today: '2026-12-01', assets: { I: { asset: 'I', sym: 'I', cls: 'IDX', call: 'LONG', confidence: 'LOW', score: 0.4, size: 0.5, lastClose: 100, stopPct: 2, sigmaDailyPct: 0.8, hold: 1, why: 'w', watchOnly: true, riskPct: 0 } } }, {});
  assert.equal(wb[0].watch, true); assert.equal(wb[0].riskPct, 0);
  assert.equal(bookStats([{ ...wb[0], status: 'closed', pnlSigma: 1 }]).all, undefined);
  const rv = review([{ asset: 'X', sym: 'X', side: 'LONG', entry: 100, sigmaPct: 1, status: 'open' }], { X: 98 }, snap);
  assert.equal(rv[0].shadowExit, true); }

// ── versions ──
// v2 reproduces exactly: the whole v2 envelope on this fixture is pinned (hash taken from the v2 code before v3 was added, 2026-12-12).
{ const { createHash } = await import('node:crypto');
  assert.equal(out.version, 'core-swingbook-2');
  assert.equal(createHash('sha256').update(JSON.stringify(out)).digest('hex'), '0f6ade99bb6ee48cea81072629e677dc2d192b5d24c81679a997cf99e28f6530', 'core-swingbook-2 output changed'); }
assert.equal(VERSION, 'core-swingbook-3'); assert.deepEqual(VERSIONS, ['core-swingbook-2', 'core-swingbook-3']);
assert.throws(() => coreStore(fixture, { now, today, version: 'core-swingbook-9' }), /unknown version/);
// v3 differs only as intended: the commodity rules are shadow only (no vote), dxy20 is in-sample (I) on gold/silver, shadow (S) on platinum
{ const o3 = coreStore(fixture, { now, today }), A3 = o3.data.assets;
  assert.equal(o3.version, 'core-swingbook-3'); assert.equal(o3.data.version, 'core-swingbook-3'); assert.deepEqual(checkEnvelope(o3), []);
  assert.ok(o3.data.evidence.S && o3.data.evidence.I && !out.data.evidence.S);
  const SHADOW = { XAUUSD: ['dxy20', 'I'], XAGUSD: ['dxy20', 'I'], XPTUSD: ['dxy20', 'S'], WTI: ['us2y63', 'I'], BRENT: ['us2y63', 'S'], NATGAS: ['us2y63', 'S'], COPPER: ['us2y63', 'I'] };
  const SIZING = ['riskPct', 'group', 'groupLabel', 'notionalPctOfEquity'];   // the shared risk budget moves when commodity calls drop out
  const strip = a => Object.fromEntries(Object.entries(a).filter(([k]) => !SIZING.includes(k)));
  for (const k of Object.keys(A)) {
    if (!SHADOW[k]) { assert.deepEqual(strip(A3[k]), strip(A[k]), `${k} must be unchanged in v3`); continue; }
    const [key, grade] = SHADOW[k], i2 = A[k].inputs.find(i => i.key === key), i3 = A3[k].inputs.find(i => i.key === key);
    assert.equal(i2.evidence, 'V'); assert.equal(i3.evidence, grade, `${k} ${key}`); assert.equal(i3.push, 0, `${k} ${key} casts no vote`); assert.equal(i3.firing, false);
    assert.equal(i3.z, i2.z); assert.equal(i3.threshold, i2.threshold);
    assert.equal(i3.shadowFiring, Math.abs(i2.z) >= i2.threshold);
    // every other input is the same reading with the same vote
    for (const j of A3[k].inputs.filter(x => x.key !== key)) assert.deepEqual(j, A[k].inputs.find(x => x.key === j.key), `${k} ${j.key}`);
    assert.ok([null, 'LOW'].includes(A3[k].confidence), `${k} has no voting validated input in v3: ${A3[k].confidence}`);
    if (i3.shadowFiring) assert.match(A3[k].why, /shadow only, no vote: .*past its tested threshold/);
  }
  assert.ok(A.XAUUSD.confidence === 'HIGH' || A.XAUUSD.confidence === 'MEDIUM'); assert.notEqual(A3.XAUUSD.confidence, A.XAUUSD.confidence);
  assert.match(A3.XAUUSD.inputs.find(i => i.key === 'dxy20').note, /in-sample only/);
  assert.match(o3.notes.join(' '), /shadow only since 2026-12-12/);
  // trades opened under v3 carry the version; v2 snapshots (no data.version) open trades exactly as before
  const t3 = updateBook([], o3.data, bars), t2 = updateBook([], out.data, bars);
  assert.ok(t3.length && t3.every(t => t.version === 'core-swingbook-3')); assert.ok(t2.every(t => !('version' in t)));
  console.log('swingBook v3 vs v2:', Object.keys(SHADOW).map(k => `${k} ${A[k].call}/${A[k].confidence ?? '-'} -> ${A3[k].call}/${A3[k].confidence ?? '-'}`).join('; ')); }
console.log('swingBook ok', out.data.counts);

// node js/core/swingBook.test.mjs
import assert from 'node:assert/strict';
import { coreStore, VERSION, VERSIONS, changeZ, gapShock, dxyChange, lifecycle, updateBook, bookStats, review, nowcastY2, groupRisk, strengthIndex, thesisCheck, stopFor, sigmaPct, ASSETS, DXY_W, RULES, Y2_PROXY, NOISE_STOP, TIMING_KEYS } from './swingBook.js';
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

// The assertions below describe core-swingbook-2 (kept reproducible); v3 (thesis, roles, stop) and v4 (commodity rules shadow) are checked at the end.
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
  // a stop touched in the first session (the bar dated entryDate) closes the trade (v2 missed it)
  const d1 = updateBook([{ ...book[0], status: 'open', days: 0, exit: undefined, exitWhy: undefined }], { ...snap, today: '2026-12-02' }, { X: [{ date: '2026-12-01', h: 100, l: 97, c: 99 }] });
  assert.equal(d1[0].exitWhy, 'stop'); assert.equal(d1[0].exitDate, '2026-12-01');
  // the v2 replay option keeps v2's book: the first-session touch is not checked
  const d1v2 = updateBook([{ ...book[0], status: 'open', days: 0, exit: undefined, exitWhy: undefined }], { ...snap, today: '2026-12-02' }, { X: [{ date: '2026-12-01', h: 100, l: 97, c: 99 }] }, { firstSessionStop: false });
  assert.notEqual(d1v2[0].exitWhy, 'stop');
  const wb = updateBook([], { today: '2026-12-01', assets: { I: { asset: 'I', sym: 'I', cls: 'IDX', call: 'LONG', confidence: 'LOW', score: 0.4, size: 0.5, lastClose: 100, stopPct: 2, sigmaDailyPct: 0.8, hold: 1, why: 'w', watchOnly: true, riskPct: 0 } } }, {});
  assert.equal(wb[0].watch, true); assert.equal(wb[0].riskPct, 0);
  assert.equal(bookStats([{ ...wb[0], status: 'closed', pnlSigma: 1 }]).all, undefined);
  const rv = review([{ asset: 'X', sym: 'X', side: 'LONG', entry: 100, sigmaPct: 1, status: 'open' }], { X: 98 }, snap);
  assert.equal(rv[0].shadowExit, true); }

// ── core-swingbook-3 (the thesis / roles / stop build) on the same fixture ──
const o3 = coreStore(fixture, { now, today, version: 'core-swingbook-3' }), M = o3.data.assets;
assert.deepEqual(checkEnvelope(o3), []);
// v3 thesis: a validated call names the input that made it, its z at entry, the threshold it fired at and the noise band; LOW calls show a lean; FLAT none
{ const t = M.USDJPY.thesis; assert.equal(t.kind, 'validated'); assert.equal(t.dir, 1); assert.equal(t.inputs[0].key, 'gapShock5');
  assert.ok(t.inputs[0].zEntry >= 1.5); assert.equal(t.inputs[0].threshold, 1.5); assert.equal(t.inputs[0].band, RULES.thesisBand); assert.equal(t.exitMode, 'shadow');
  assert.equal(M.XAUUSD.thesis.inputs[0].key, 'dxy20'); assert.equal(M.XAUUSD.thesis.dir, -1); assert.equal(M.WTI.thesis.inputs[0].key, 'us2y63');
  for (const a of Object.values(M)) { if (a.call === 'FLAT') assert.equal(a.thesis, null);
    else if (a.confidence === 'LOW') { assert.equal(a.thesis.kind, 'lean'); assert.equal(a.thesis.exitMode, 'none'); }
    else assert.equal(a.thesis.kind, 'validated', a.asset); } }
// v3 roles: X inputs are shown, Clock B inputs are timing, neither ever votes; direction lists only voting inputs; size is filled after grouping
for (const a of Object.values(M)) {
  for (const i of a.inputs) { if (TIMING_KEYS.has(i.key)) assert.equal(i.role, 'timing'); else if (i.evidence === 'X') assert.equal(i.role, 'shown'); else assert.equal(i.role, 'direction');
    if (i.role !== 'direction') assert.equal(i.push, 0, `${a.asset} ${i.key}`); }
  const roleOfKey = new Map(a.inputs.map(i => [i.key, i.role]));
  for (const k of a.roles.direction.from) assert.equal(roleOfKey.get(k), 'direction');
  if (a.call === 'FLAT') assert.equal(a.roles.size, null); else { assert.equal(a.roles.size.riskPct, a.riskPct); assert.equal(a.roles.size.group, a.group); }
  assert.ok(a.roles.timing.inputs.every(k => TIMING_KEYS.has(k)));
}
assert.ok(M.USDJPY.roles.timing.inputs.includes('str1') && M.NAS100.roles.timing.inputs.includes('mom1'));
assert.deepEqual(M.USDJPY.roles.direction.validated, ['gapShock5']);
// v3 stop: 2.5 x 20-day sigma while NOISE_STOP is empty (no untested number); a VALIDATED noise stop is used when tighter, never past the ceiling;
// a CONTEXT one is shown only
assert.deepEqual(NOISE_STOP, {}, 'NOISE_STOP must stay empty until forge/SWING_NOISE_STOP_PREREG.md is run');
for (const a of Object.values(M)) if (a.call !== 'FLAT') { assert.equal(a.stop.basis, 'sigma'); assert.ok(Math.abs(a.stopPct - RULES.stopK * a.sigmaDailyPct) < 0.01, a.asset); }
{ const cl = bars.XAU_USD.filter(b => b.complete !== false && b.date < today), g = { asset: 'XAUUSD', cls: 'METAL' }, s20 = sigmaPct(cl, 20), s63 = sigmaPct(cl, 63);
  try {
    NOISE_STOP.METAL = { lookback: 63, k: 1.0, verdict: 'VALIDATED', source: 'test' };
    const tight = stopFor(g, cl); if (s63 < RULES.stopK * s20) { assert.equal(tight.basis, 'noise'); assert.ok(Math.abs(tight.stopPct - s63) < 1e-9); }
    NOISE_STOP.METAL = { lookback: 63, k: 99, verdict: 'VALIDATED', source: 'test' };
    const wide = stopFor(g, cl); assert.equal(wide.basis, 'sigma'); assert.ok(Math.abs(wide.stopPct - RULES.stopK * s20) < 1e-9); assert.match(wide.note, /ceiling/);
    NOISE_STOP.METAL = { lookback: 63, k: 1.0, verdict: 'CONTEXT', source: 'test' };
    const ctx = stopFor(g, cl); assert.equal(ctx.basis, 'sigma'); assert.ok(ctx.noise.stopPct > 0); assert.match(ctx.note, /shown only/);
  } finally { delete NOISE_STOP.METAL; } }
// v3 thesisCheck: side x dir x z against the band
{ const th = { kind: 'validated', dir: -1, inputs: [{ key: 'dxy20', side: -1, band: 0.5 }] };   // short gold because the dollar rose (z > 0)
  assert.equal(thesisCheck(th, [{ key: 'dxy20', z: 1.8 }]).state, 'intact');
  assert.equal(thesisCheck(th, [{ key: 'dxy20', z: 0.3 }]).state, 'inside noise');
  assert.equal(thesisCheck(th, [{ key: 'dxy20', z: -0.4 }]).state, 'flipped'); assert.equal(thesisCheck(th, [{ key: 'dxy20', z: -0.4 }]).gone, true);
  assert.equal(thesisCheck(th, [{ key: 'dxy20', z: null }]).state, 'unknown'); assert.equal(thesisCheck(th, []).gone, false);
  assert.equal(thesisCheck({ kind: 'lean', inputs: [] }, []).state, 'none'); }
// v3 forward book: the thesis exit is a SHADOW beside the tested hold (swing-monitor-test3); 'live' closes on it; entry/exit features are kept
{ const th = { kind: 'validated', dir: 1, exitMode: 'shadow', inputs: [{ key: 'gapShock5', side: 1, zEntry: 2, threshold: 1.5, band: 0.5, hold: 3 }] };
  const asset = z => ({ asset: 'X', sym: 'X', cls: 'FX', call: 'LONG', confidence: 'HIGH', score: 1, size: 1, lastClose: 100, stopPct: 3, sigmaDailyPct: 1, hold: 3, why: 'w',
    thesis: th, stop: { basis: 'sigma' }, inputs: [{ key: 'gapShock5', z, push: z >= 1.5 ? 1 : 0 }, { key: 'str1', z: 0.2, push: 0 }] });
  const b = { X: [{ date: '2026-12-01', h: 100.5, l: 99.5, c: 100.2 }, { date: '2026-12-02', h: 101, l: 99, c: 99 }, { date: '2026-12-03', h: 102, l: 99, c: 101.5 }] };
  let book = updateBook([], { today: '2026-12-01', assets: { X: asset(2) } }, {});
  assert.equal(book[0].thesis.state, 'intact'); assert.deepEqual(book[0].features.x.gapShock5, [2, 1]); assert.equal(book[0].stopBasis, 'sigma');
  book = updateBook(book, { today: '2026-12-02', assets: { X: asset(1.2) } }, b);   // still past the band
  assert.equal(book[0].thesis.state, 'intact'); assert.equal(book[0].thesis.exit, undefined);
  book = updateBook(book, { today: '2026-12-03', assets: { X: asset(0.2) } }, b);   // back inside the noise band: reason gone
  assert.equal(book[0].status, 'open', 'shadow: the trade keeps the tested hold'); assert.equal(book[0].thesis.exit.state, 'inside noise');
  assert.equal(book[0].thesis.exit.px, 99); assert.equal(book[0].thesis.exit.pnlSigma, -1);
  const rv = review(book, { X: 100 }, { today: '2026-12-03', assets: { X: asset(0.2) } });
  assert.equal(rv[0].thesis.state, 'inside noise'); assert.match(rv[0].thesis.exitTaken, /^shadow exit 2026-12-02/); assert.equal(rv[0].thesis.markedForExit, false);
  book = updateBook(book, { today: '2026-12-04', assets: { X: asset(-1) } }, b);
  assert.equal(book[0].status, 'closed'); assert.equal(book[0].exitWhy, 'hold'); assert.equal(book[0].pnlSigma, 1.5); assert.deepEqual(book[0].exitFeatures.x.gapShock5, [-1, 0]);
  const st = bookStats(book).thesisExit; assert.equal(st.n, 1); assert.equal(st.fired, 1); assert.equal(st.meanSigma, -1); assert.equal(st.holdMeanSigma, 1.5); assert.equal(st.diffSigma, -2.5);
  // live: the same path closes on the thesis
  const keep = RULES.thesisExit; RULES.thesisExit = 'live';
  try { let lb = updateBook([], { today: '2026-12-01', assets: { X: asset(2) } }, {});
    lb = updateBook(lb, { today: '2026-12-02', assets: { X: asset(1.2) } }, b); lb = updateBook(lb, { today: '2026-12-03', assets: { X: asset(-0.3) } }, b);
    assert.equal(lb[0].status, 'closed'); assert.equal(lb[0].exitWhy, 'thesis'); assert.equal(lb[0].pnlSigma, -1); assert.equal(lb[0].thesis.exit.state, 'flipped');
    assert.equal(bookStats(lb).thesisExit, undefined, 'a live thesis close has no hold to compare against');
  } finally { RULES.thesisExit = keep; }
  // the hold wins on the night both fall due; an unknown read keeps the count; a v2 trade with no thesis still closes on its hold
  let hb = updateBook([], { today: '2026-12-01', assets: { X: asset(2) } }, {});
  hb = updateBook(hb, { today: '2026-12-02', assets: { X: asset(null) } }, b); assert.equal(hb[0].thesis.state, 'unknown'); assert.equal(hb[0].thesis.goneReads, 0);
  hb = updateBook(hb, { today: '2026-12-03', assets: { X: asset(1.6) } }, b); hb = updateBook(hb, { today: '2026-12-04', assets: { X: asset(0) } }, b);
  assert.equal(hb[0].exitWhy, 'hold'); assert.equal(hb[0].thesis.exit, undefined);
  const legacy = updateBook([{ id: 'L', asset: 'X', sym: 'X', cls: 'FX', side: 'LONG', entryDate: '2026-12-01', entry: 100, sigmaPct: 1, stopPct: 3, hold: 1, days: 0, status: 'open' }],
    { today: '2026-12-03', assets: {} }, b);
  assert.equal(legacy[0].exitWhy, 'hold'); assert.equal(legacy[0].thesis, undefined); }


// ── versions ──
// v2 reproduces exactly: the whole v2 envelope on this fixture is pinned (hash taken from the v2 code before v3 was added, 2026-12-12).
{ const { createHash } = await import('node:crypto');
  assert.equal(out.version, 'core-swingbook-2');
  assert.equal(createHash('sha256').update(JSON.stringify(out)).digest('hex'), '0f6ade99bb6ee48cea81072629e677dc2d192b5d24c81679a997cf99e28f6530', 'core-swingbook-2 output changed'); }
// v3 reproduces exactly: the whole v3 envelope on this fixture is pinned (hash taken from the v3 code as merged to main, commit 8bcc30a63 + later, before v4).
{ const { createHash } = await import('node:crypto');
  assert.equal(o3.version, 'core-swingbook-3'); assert.equal(o3.data.version, undefined);
  assert.equal(createHash('sha256').update(JSON.stringify(o3)).digest('hex'), '43dbe9bd98017c0c5965eb45d019c42444bba6b1fb4606bf16031889e057cb54', 'core-swingbook-3 output changed'); }
assert.equal(VERSION, 'core-swingbook-4'); assert.deepEqual(VERSIONS, ['core-swingbook-2', 'core-swingbook-3', 'core-swingbook-4']);
assert.throws(() => coreStore(fixture, { now, today, version: 'core-swingbook-9' }), /unknown version/);
// v4 differs from v3 only as intended: the commodity rules are shadow only (no vote), dxy20 is in-sample (I) on gold/silver, shadow (S) on platinum
{ const o4 = coreStore(fixture, { now, today }), A4 = o4.data.assets;
  assert.equal(o4.version, 'core-swingbook-4'); assert.equal(o4.data.version, 'core-swingbook-4'); assert.deepEqual(checkEnvelope(o4), []);
  assert.ok(o4.data.evidence.S && o4.data.evidence.I && !o3.data.evidence.S && !out.data.evidence.S);
  const SHADOW = { XAUUSD: ['dxy20', 'I'], XAGUSD: ['dxy20', 'I'], XPTUSD: ['dxy20', 'S'], WTI: ['us2y63', 'I'], BRENT: ['us2y63', 'S'], NATGAS: ['us2y63', 'S'], COPPER: ['us2y63', 'I'] };
  const SIZING = ['riskPct', 'group', 'groupLabel', 'notionalPctOfEquity'];   // the shared risk budget moves when commodity calls drop out
  const strip = a => Object.fromEntries(Object.entries(a).filter(([k]) => !SIZING.includes(k)).map(([k, v]) => [k, k === 'roles' ? { ...v, size: null } : v]));
  for (const k of Object.keys(M)) {
    if (!SHADOW[k]) { assert.deepEqual(strip(A4[k]), strip(M[k]), `${k} must be unchanged in v4`); continue; }
    const [key, grade] = SHADOW[k], i3 = M[k].inputs.find(i => i.key === key), i4 = A4[k].inputs.find(i => i.key === key);
    assert.equal(i3.evidence, 'V'); assert.equal(i4.evidence, grade, `${k} ${key}`); assert.equal(i4.push, 0, `${k} ${key} casts no vote`); assert.equal(i4.firing, false);
    assert.equal(i4.z, i3.z); assert.equal(i4.threshold, i3.threshold);
    assert.equal(i4.shadowFiring, Math.abs(i3.z) >= i3.threshold);
    // every other input is the same reading with the same vote
    for (const j of A4[k].inputs.filter(x => x.key !== key)) assert.deepEqual(j, M[k].inputs.find(x => x.key === j.key), `${k} ${j.key}`);
    assert.ok([null, 'LOW'].includes(A4[k].confidence), `${k} has no voting validated input in v4: ${A4[k].confidence}`);
    assert.notEqual(A4[k].thesis?.kind, 'validated', `${k}: a shadow rule makes no validated thesis`);
    if (i4.shadowFiring) assert.match(A4[k].why, /shadow only, no vote: .*past its tested threshold/);
  }
  assert.ok(M.XAUUSD.confidence === 'HIGH' || M.XAUUSD.confidence === 'MEDIUM'); assert.notEqual(A4.XAUUSD.confidence, M.XAUUSD.confidence);
  assert.match(A4.XAUUSD.inputs.find(i => i.key === 'dxy20').note, /in-sample only/);
  assert.match(o4.notes.join(' '), /shadow only since 2026-12-12/); assert.match(o4.notes.join(' '), /Thesis: every call/);
  // trades opened under v4 carry the version; v3 and v2 snapshots (no data.version) open trades as before
  const t4 = updateBook([], o4.data, bars), t3 = updateBook([], o3.data, bars), t2 = updateBook([], out.data, bars);
  assert.ok(t4.length && t4.every(t => t.version === 'core-swingbook-4')); assert.ok(t3.every(t => !('version' in t)) && t2.every(t => !('version' in t)));
  console.log('swingBook v4 vs v3:', Object.keys(SHADOW).map(k => `${k} ${M[k].call}/${M[k].confidence ?? '-'} -> ${A4[k].call}/${A4[k].confidence ?? '-'}`).join('; ')); }
console.log('swingBook ok', out.data.counts);

// node js/core/swingBook.test.mjs
import assert from 'node:assert/strict';
import { coreStore, changeZ, gapShock, dxyChange, lifecycle, updateBook, bookStats, review, ASSETS, DXY_W, RULES } from './swingBook.js';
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
  hy: D.map(d => ({ date: d, value: 3 + 0.01 * rnd() })), vix: D.map(d => ({ date: d, value: 15 + rnd() })) };
const swingBias = { asOf: '2026-12-06T23:00:00.000Z', data: { pairs: { USDJPY: { score: 0.6, read: 'BULLISH', decision: { crowd: null } }, EURUSD: { score: -0.6, read: 'BEARISH', decision: {} } } } };

const out = coreStore({ swingBias, y2, bars, series, prev: { assets: { USDJPY: { call: 'LONG', score: 0.5 }, XAUUSD: { call: 'LONG', score: 1 } } } }, { now, today });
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
  if (a.call !== 'FLAT') { assert.ok(a.stopPct > 0); assert.ok(a.notionalPctOfEquity > 0); assert.ok(a.hold > 0); } }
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
  const rv = review([{ asset: 'X', sym: 'X', side: 'LONG', entry: 100, sigmaPct: 1, status: 'open' }], { X: 98 }, snap);
  assert.equal(rv[0].shadowExit, true); }

console.log('swingBook ok', out.data.counts);

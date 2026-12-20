// js/oiReplay.test.mjs: the OI Replay build (js/oiReplay.js) on one real archived capture (EUR/USD, oi_raw_2026-11-23). Run: node js/oiReplay.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { replayOiDay, bookIdOf, parseMatrixHeader } from './oiReplay.js';
import { cmeCode, aggregate, monthsBetween } from './futM1.js';
import { buildOIEntry } from './oi.js';
import { buildOiProfile } from './oiProfile.js';

const fx = JSON.parse(fs.readFileSync(new URL('./oiReplay.fixture.json', import.meta.url), 'utf8'));
const quiet = async fn => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return await fn(); } finally { console.log = l; console.warn = w; } };

assert.equal(bookIdOf('0–1d'), 'd0_1'); assert.equal(bookIdOf('2-7d'), 'd2_7'); assert.equal(bookIdOf('8–45d'), 'd8_45'); assert.equal(bookIdOf('46+d'), 'd46p'); assert.equal(bookIdOf('x'), null);
assert.ok((await replayOiDay({}, { sym: 'EUR/USD' })).error, 'no ladder -> an error, not a throw');

const sigmaPct = 0.4;
const r = await quiet(() => replayOiDay(fx.cap, { sym: fx.sym, sigmaPct }));
assert.ok(!r.error, r.error);
assert.equal(r.dayMoveSource, 'forecast');
assert.ok(Math.abs(r.dayMove - r.spot * sigmaPct / 100) < 1e-9, 'one-day move = spot × forecast σ');
const srcs = new Set(r.lines.map(l => l.src));
for (const s of ['profile', 'book', 'walls']) assert.ok(srcs.has(s), `has ${s} lines`);
for (const l of r.lines) {
  assert.ok(Number.isFinite(l.price) && l.price > 0, 'finite price');
  assert.ok(Math.abs(l.price - r.spot) <= 3.5 * r.dayMove * 1.0001, `inside ±3.5σ: ${l.label} ${l.price}`);
  if (l.src === 'book') assert.ok(l.book, 'a hidden-book line names its book');
}
// like for like: the profile lines are exactly the live Profile build's (strongest book) lines, same prices
const e = await quiet(() => buildOIEntry({ pair: fx.sym, rawOI: fx.cap.rawOI, rawChg: fx.cap.rawChg, rawVol: fx.cap.rawVol, rawIV: fx.cap.rawIV, rawIVTerm: fx.cap.rawIVTerm,
  dteRaw: fx.cap.dte, spotRaw: fx.cap.spot, futuresRaw: fx.cap.futures, manualFutures: true, skipLiveQuote: true }));
const p = buildOiProfile(e.inst, { sym: fx.sym, dayMove: e.inst.spot * sigmaPct / 100, windowRm: 3.5, allBooks: true });
const want = p.levels.filter(l => !l.hidden && !['zero_gamma'].includes(l.type)).map(l => `${l.type}@${(+l.price).toPrecision(8)}`).sort();
const got = r.lines.filter(l => l.src === 'profile' && l.type !== 'zero_gamma').map(l => `${l.type}@${(+l.price).toPrecision(8)}`).sort();
assert.deepEqual(got, want);
// no forecast: the options' one-day move, never the move to the primary expiry
const r2 = await quiet(() => replayOiDay(fx.cap, { sym: fx.sym, sigmaPct: null }));
assert.ok(/options implied/.test(r2.dayMoveSource) && r2.dayMove < r.spot * 0.02, r2.dayMoveSource + ' ' + r2.dayMove);
// grains: CME quotes cents, OANDA dollars; the stored ladder is the cents original. The Profile must scale it (oiBookLegs), or no line builds.
const c = fx.corn;
const rc = await quiet(() => replayOiDay(c.cap, { sym: c.sym, sigmaPct: 1.1 }));
assert.ok(!rc.error, 'corn builds: ' + rc.error);
const cw = rc.lines.find(l => l.src === 'profile' && l.type === 'call_wall' && l.rank === 1), pw = rc.lines.find(l => l.src === 'profile' && l.type === 'put_wall' && l.rank === 1);
for (const l of rc.lines) assert.ok(Math.abs(l.price / c.cap.spot - 1) < 0.2, `corn line in dollars near spot: ${l.label} ${l.price}`);
assert.ok([c.callWall, c.putWall].some(w => [cw?.price, pw?.price].some(p => Math.abs(p - w) < 1e-6)), 'a corn Profile wall matches the stored export wall');
// DTE range: the book is rebuilt from those expiries only; whole-book lines are tagged; an empty range is an error, not a throw
assert.ok(r.expiries.length >= 2, 'the day lists its expiries');
const near = r.expiries[0];
const rn = await quiet(() => replayOiDay(fx.cap, { sym: fx.sym, sigmaPct, dteMin: near, dteMax: near }));
assert.ok(!rn.error, rn.error);
assert.deepEqual(rn.dteRange, [near, near]);
const strongIn = rn.lines.filter(l => l.src === 'profile' && !l.wholeBook && ['call_wall', 'put_wall', 'gamma_peak'].includes(l.type));
assert.ok(strongIn.length, 'the nearest expiry alone still has walls / a peak');
const sameAsAll = JSON.stringify(strongIn.map(l => l.price)) === JSON.stringify(r.lines.filter(l => l.src === 'profile' && !l.wholeBook && ['call_wall', 'put_wall', 'gamma_peak'].includes(l.type)).map(l => l.price));
assert.ok(!sameAsAll || r.strongBook === rn.strongBook, 'a one-expiry book differs from the full book unless that expiry IS the strongest book');
assert.ok((await quiet(() => replayOiDay(fx.cap, { sym: fx.sym, sigmaPct, dteMin: 9000, dteMax: 9999 }))).error, 'empty DTE range -> error');
assert.ok(r.lines.filter(l => l.src === 'walls').every(l => l.wholeBook));
// 2026-12-07 additions: the flips the planner reads, futures terms, the header settles, yesterday's positioning
assert.ok(r.flips?.main && 'gammaFlip' in r.flips.main && 'gexFlip' in r.flips.main, 'main-book flips shipped');
// 2026-12-20: the book by strike (the terminal's OI Replay tab draws it): inside the window, spot terms, same strikes as yesterday's positioning
assert.ok(r.strikes.length >= 5 && r.strikes.every(s => Math.abs(s.price - r.spot) <= 3.5 * r.dayMove * 1.0001 && s.callOI >= 0 && s.putOI >= 0 && Number.isFinite(s.netGex)), 'strikes inside the window');
assert.ok(r.positioning.every(q => r.strikes.some(s => Math.abs(s.price - q.price) < 1e-7)), 'positioning strikes are book strikes');
assert.ok(rn.strikes.reduce((a, s) => a + s.callOI + s.putOI, 0) < r.strikes.reduce((a, s) => a + s.callOI + s.putOI, 0), 'a one-expiry range holds less OI than the whole book');
assert.ok(r.lines.every(l => Number.isFinite(l.fut)), 'every line has its futures-terms price');
assert.ok(Math.abs(r.futures.spotFut - (r.spot + r.futures.basis)) < 1e-6 && r.futures.slope === 1, 'EUR/USD: futures = spot + basis');
const wf = r.lines.find(l => l.src === 'walls' && l.type === 'call_wall'); if (wf) assert.ok(Math.abs(wf.fut - (wf.price + r.futures.basis)) < 1e-6);
assert.ok(r.futures.bookUnderlying && r.futures.settles[r.futures.bookUnderlying] > 0, 'the book underlying and its settle from the header');
assert.ok(Array.isArray(r.positioning) && r.positioning.every(q => Number.isFinite(q.price) && (q.callChg || q.putChg)), 'positioning rows');
const hm = parseMatrixHeader(`	NQZ6
26738.75	NQZ6
26738.75	NQH7
27043.75
STRIKE	Q1AZ6
1 DTE	Q2BZ6
2 DTE	NQH7X
9 DTE
		C	P	C	P	C	P
26700	5	6	0	1	2	3
`);
assert.deepEqual(hm.und, [{ code: 'NQZ6', settle: 26738.75 }, { code: 'NQZ6', settle: 26738.75 }, { code: 'NQH7', settle: 27043.75 }]);
assert.deepEqual(hm.dtes, [1, 2, 9]); assert.deepEqual(hm.rows[0], { strike: 26700, cp: [[5, 6], [0, 1], [2, 3]] });
assert.equal(cmeCode('NQ_12-26'), 'NQZ6'); assert.equal(cmeCode('GC_02-27'), 'GCG7'); assert.equal(cmeCode('6E_03-27'), '6EH7'); assert.equal(cmeCode('x'), null);
assert.deepEqual(monthsBetween(Date.parse('2026-11-30T22:00:00Z'), Date.parse('2026-12-02T00:00:00Z')), ['2026-11', '2026-12']);
{ // 1m rows -> 15m London candles; a roll inside a bucket starts a new candle; winter London = UTC
  const t0 = Date.parse('2026-12-03T07:00:00Z'), row = (m, c, k = 'NQ_12-26') => ({ t: t0 + m * 60e3, o: c, h: c + 1, l: c - 1, c, v: 1, contract: k });
  const v = aggregate([row(0, 10), row(5, 12), row(14, 11), row(15, 20), row(16, 30, 'NQ_03-27')], { fromMs: t0, toMs: t0 + 3600e3, gran: 'M15' });
  assert.equal(v.length, 3); assert.equal(v[0].datetime, '2026-12-03 07:00:00'); assert.deepEqual([v[0].open, v[0].high, v[0].low, v[0].close, v[0].volume], [10, 13, 9, 11, 3]);
  assert.equal(v[2].code, 'NQH7');
  assert.equal(aggregate([{ ...row(0, 1), t: Date.parse('2026-07-01T06:00:00Z') }], { fromMs: 0, toMs: 9e15, gran: 'M15' })[0].datetime, '2026-07-01 07:00:00', 'summer: London = UTC+1');
}
{ // wall naming: the default is the live rule (calls above the capture spot, puts below); 'book' names by the biggest call / put gamma on either side
  const W = x => x.lines.filter(l => l.src !== 'walls' && /_wall$/.test(l.type));
  assert.equal(r.wallSide, 'price');
  assert.ok(W(r).every(l => (l.type === 'call_wall' ? l.price > r.spot : l.price < r.spot)), 'price side: call walls above spot, put walls below');
  const rb = await quiet(() => replayOiDay(fx.cap, { sym: fx.sym, sigmaPct, wallSide: 'book' }));
  assert.equal(rb.wallSide, 'book'); assert.ok(W(rb).length > 0);
  assert.ok(W(rb).some(l => (l.type === 'call_wall' ? l.price <= rb.spot : l.price >= rb.spot)), 'calls/puts: some wall sits on the other side of spot');
  assert.deepEqual(rb.lines.filter(l => !/_wall$/.test(l.type) && l.src === 'walls').map(l => l.price), r.lines.filter(l => !/_wall$/.test(l.type) && l.src === 'walls').map(l => l.price), 'only the Profile walls change');
}
console.log(`oiReplay: ok (${r.lines.length} lines: ${[...srcs].join(', ')})`);

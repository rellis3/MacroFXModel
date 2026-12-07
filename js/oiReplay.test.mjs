// js/oiReplay.test.mjs: the OI Replay build (js/oiReplay.js) on one real archived capture (EUR/USD, oi_raw_2026-11-23). Run: node js/oiReplay.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { replayOiDay, bookIdOf } from './oiReplay.js';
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
console.log(`oiReplay: ok (${r.lines.length} lines: ${[...srcs].join(', ')})`);

// node js/core/stateHorizon.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as H from './stateHorizon.js';
const read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8')), fix = read('./stateHorizon.fixture.json'), seed = read('./stateHorizonSeed.json');

// the study's own numbers (scripts/snr-state/lib.py, exported by panel_seed.py), to 6 decimals; the shares add up to the whole
for (const [id, f] of Object.entries(fix)) {
  const s = H.split(f.rows);
  assert.ok(Math.abs(s.explained - f.r2) < 1e-6, `${id}: ${s.explained} against the study's ${f.r2}`);
  assert.ok(Math.abs(s.shares.reduce((a, b) => a + b, 0) - s.explained) < 1e-9, `${id}: shares add up`);
  assert.deepEqual(f.cols.slice(1), H.driversOf(id).map(d => d.id), `${id}: same drivers in the same order`);
}
// the left-over move: numpy's least squares on the same rows, and the parts add up
for (const [id, f] of Object.entries(fix)) { const m = H.moveOf(f.rows); for (const k of ['total', 'explained', 'left', 'usual']) assert.ok(Math.abs(m[k] - f.move[k]) < 1e-6, `${id} ${k}: ${m[k]} against ${f.move[k]}`); assert.ok(Math.abs(m.parts.reduce((x, v) => x + v, 0) - m.explained) < 1e-9); }
// the words
assert.equal(H.wordOf(0.5), 'driver-led'); assert.equal(H.ratioOf(0.5), 1); assert.equal(H.wordOf(0.49), 'part-led'); assert.equal(H.wordOf(0.12), 'noise'); assert.equal(H.wordOf(null), null);
assert.equal(H.thirdOf(0.8, { lo: 0.3, hi: 0.6 }), 'high'); assert.equal(H.thirdOf(0.1, { lo: 0.3, hi: 0.6 }), 'low');
// a day one input misses is carried into the next row; a break of more than 7 days makes no row
const M = o => new Map(Object.entries(o)), al = H.alignRows([M({ '2026-01-05': 1, '2026-01-06': 2, '2026-01-07': 4, '2026-01-20': 9 }), M({ '2026-01-05': 1, '2026-01-07': 5, '2026-01-20': 9 })]);
assert.deepEqual(al, [{ date: '2026-01-07', v: [6, 5] }]);

// a made-up world: gold is the dollar upside down plus a little noise; NQ follows nothing
let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const now = Date.parse('2026-12-26T09:00:00Z'), days = []; for (let t = Date.parse('2026-12-24'); days.length < 170; t -= 864e5) { const w = new Date(t).getUTCDay(); if (w && w < 6) days.unshift(new Date(t).toISOString().slice(0, 10)); }
const world = usdOf => { const px = Object.fromEntries(H.MARKETS.filter(m => m.oanda).map(m => [m.id, []])), lv = {}, y2 = Object.fromEntries(['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF'].map(c => [c, []])), us10y = [], baa = [], yl = {};
  for (const d of days) { const u = usdOf();
    for (const id of Object.keys(px)) { const r = id === 'GOLD' ? -u + 0.2 * g() : /USD/.test(id) && id.length === 6 && id !== 'SPX500' ? (id.startsWith('USD') ? u : -u) + 0.3 * g() : g(); lv[id] = (lv[id] ?? 0) + r * 0.005; px[id].push({ date: d, value: 100 * Math.exp(lv[id]) }); }
    for (const c of [...Object.keys(y2), 'T', 'B']) { yl[c] = (yl[c] ?? 3) + 0.03 * g(); (c === 'T' ? us10y : c === 'B' ? baa : y2[c]).push({ date: d, value: yl[c] }); } }
  return { prices: px, y2, us10y, baa }; };
const w = world(g), env = H.coreStore({ ...w, seed }, now), by = Object.fromEntries(env.data.items.map(i => [i.id, i]));
assert.equal(env.ok, true); assert.equal(env.quality.status, 'pass'); assert.equal(env.data.items.length, 14); assert.equal(env.data.state, null);
assert.equal(by.GOLD.state, 'driver-led'); assert.equal(by.GOLD.lead, 'dollar'); assert.ok(by.GOLD.score > 1); assert.match(by.GOLD.components.find(c => c.id === 'dollar').link, /^falls on days the dollar rises$/);
assert.equal(by.NQ.state, 'noise'); assert.equal(by.NQ.lead, null); assert.equal(by.GOLD.n, 63); assert.equal(by.GOLD.asOf, '2026-12-24');
for (const i of env.data.items) assert.ok(Math.abs(i.move.explained + i.move.left - i.move.total) < 0.051, `${i.id}: the move adds up`);
assert.equal(by.WTI.lasts, false); assert.equal(by.EURUSD.lasts, true);
// a late source holds back only its own markets, and says so
const late = H.coreStore({ ...w, y2: { ...w.y2, CHF: w.y2.CHF.slice(0, -18), GBP: w.y2.GBP.slice(-40) }, seed }, now), l = Object.fromEntries(late.data.items.map(i => [i.id, i]));
assert.equal(l.USDCHF.stale, true); assert.equal(l.USDCHF.asOf, days.at(-19)); assert.equal(l.GBPUSD.state, null); assert.match(l.GBPUSD.why, /only \d+ days/); assert.equal(l.EURUSD.score, by.EURUSD.score); assert.equal(late.quality.status, 'warn');
// nothing held: withheld, never invented
const none = H.coreStore({ seed }, now); assert.equal(none.ok, false); assert.equal(none.quality.status, 'fail'); assert.ok(none.data.items.every(i => i.state === null && i.why));
// no word that says where price goes
assert.doesNotMatch(JSON.stringify([env.data.headline, env.notes, H.EVIDENCE]), /\b(buy|sell|long|short|bullish|bearish)\b/i);
console.log('state-horizon: ok');

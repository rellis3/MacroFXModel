// node js/core/vwapReturn.test.mjs: the chance of being back at VWAP, against a simulation of the thing it claims to describe.
import assert from 'node:assert/strict';
import * as R from './vwapReturn.js';
let seed = 11; const u = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
const S = 0.0004, D0 = 1.7e9 - (1.7e9 % 86400), walk = (start, n = 288, p = 100) => Array.from({ length: n }, (_, i) => { const o = p; p *= Math.exp(S * g()); return { time: start + i * 300, open: o, high: Math.max(o, p), low: Math.min(o, p), close: p, volume: 100 }; });
const days = Array.from({ length: 200 }, (_, k) => ({ dayStart: D0 - (200 - k) * 86400, bars: walk(D0 - (200 - k) * 86400) })), prof = R.profile(days);
assert.equal(R.profile(days.slice(0, 9)), null, 'too few days'); assert.equal(R.features(prof, walk(D0, 11), D0), null, 'too few bars today');
// the closed form against a driftless walk with even volume: X shrinks only because VWAP moves
const x0 = 0.003, slot = 95, P = { a: 0, b: 0, half: 60, c: 0, s: 1 }, f = { x: x0, slot, lvl: 0, loc: 0, vr: Array(48).fill(S * S), vol: Array(48).fill(1 / 96) }, o = R.oddsOf(f, P), hit = { 30: 0, 60: 0, 120: 0, 240: 0 }, N = 20000, sub = 20;
for (let k = 0; k < N; k++) { let X = x0, V = 1, T = null; for (let i = 0; i < 48 * sub && T == null; i++) { V += 1 / 96 / sub; X += S / Math.sqrt(sub) * g() - (1 / 96 / sub / V) * X; if (X <= 0) T = (i + 1) * 5 / sub; } for (const h of R.HORIZONS) if (T != null && T <= h) hit[h]++; }
for (const h of R.HORIZONS) assert.ok(Math.abs(o[h] - hit[h] / N) < 0.02, `${h} min: formula ${o[h]}, simulated ${hit[h] / N}`);
// it behaves: closer is likelier, wilder is likelier, longer is likelier, and nothing is quoted past the end of the session
assert.ok(R.oddsOf({ ...f, x: x0 / 2 }, P)[120] > o[120]); assert.ok(R.oddsOf(f, { ...P, c: 0.5 })[120] > o[120]); assert.ok(o[30] < o[60] && o[60] < o[120] && o[120] < o[240]);
{ const late = R.oddsOf({ ...f, slot: 227 }, P); assert.ok(late[120] > 0); assert.equal(late[240], null, '19:00 plus four hours is past 21:00'); }
assert.equal(R.oddsOf(null, P), null); assert.equal(R.returnOdds('NQ', prof, walk(D0, 100), D0), null, 'NQ missed the 3 point rule and is not quoted');
// on a real shape: only bars given are read, and the volume ahead is in units of the volume so far
const F = R.features(prof, walk(D0, 96), D0); assert.equal(F.slot, 95); assert.equal(F.vr.length, 48); assert.ok(Math.abs(F.vol[0] - 1 / 96) < 1e-3); assert.ok(Math.abs(F.lvl) < 0.7);
console.log('vwap return: ok');

// js/terminal/riverDraw.test.mjs: the pure parts of the river renderer (the 3D valley's density grid, the words, the price range).
// Run: node js/terminal/riverDraw.test.mjs
import assert from 'node:assert/strict';
import { densityGrid, priceRange, riverWords, bookWords } from './riverDraw.js';

const d = { ok: true, inst: 'EURUSD', k: 86, price: 1, open: 1, past: { C: [1], H: [1.01], L: [0.99] }, close: [0.98, 0.99, 1, 1.01, 1.02], library: { used: 100 },
  paths: [{ pts: [1, 1.01] }, { pts: [1, 0.99] }, { pts: [1, 1] }] };
const g = densityGrid(d, 41, [0.98, 1.02]);
assert.equal(g.rows.length, 2); assert.equal(g.nz, 41);
for (const r of g.rows) assert.ok(Math.abs(r.reduce((a, b) => a + b, 0) - 1) < 1e-9, 'each row sums to 1');
assert.ok(g.rows[0][20] > g.rows[0][10] && g.rows[0][20] === g.peak, 'all paths at the price now: the peak sits in the middle cell');
const sdOf = r => { let m = 0; r.forEach((v, j) => { m += v * j; }); let q = 0; r.forEach((v, j) => { q += v * (j - m) ** 2; }); return Math.sqrt(q); };
assert.ok(sdOf(g.rows[1]) > 2 * sdOf(g.rows[0]), 'the hill widens as the paths spread');
assert.ok(Math.abs(g.rows[1][14] - g.rows[1][26]) < 1e-9, 'paths placed symmetrically give a symmetric hill');
assert.equal(densityGrid({ paths: [] }), null);
const [lo, hi] = priceRange({ ...d, bands: [{ slot: 88, q: [0.98, 0.99, 1, 1.01, 1.02] }] }); assert.ok(lo < 0.98 && hi > 1.02, "the 90% band sits inside the range");
assert.match(riverWords({ ...d, lastSession: true, date: '2026-12-11', k: 28 }), /Markets are closed.*07:00 on 2026-12-11/);
assert.equal(bookWords({ ok: false }), null);
console.log('river renderer: ok');

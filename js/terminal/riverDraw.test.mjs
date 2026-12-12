// js/terminal/riverDraw.test.mjs: the pure parts of the river renderer (the 3D valley's density grid, the words, the price range).
// Run: node js/terminal/riverDraw.test.mjs
import assert from 'node:assert/strict';
import { densityGrid, priceRange, riverWords, bookWords, scorecardGates, scorecardWords, drawScorecard } from './riverDraw.js';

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
// the scorecard: states from the result files, and the drawing runs on every panel without throwing
const none = scorecardGates({ ok: true });
for (const k of ['q1', 'q2', 'a2', 'q3', 'q4', 'q5']) assert.equal(none[k].state, 'WAIT', `${k} waits with no results`);
const S = { ok: true, need: 60,
  realism: { insts: { EURUSD: { auc: 0.55, acf_inside: true }, GOLD: { auc: 0.62, acf_inside: false } }, gate: { auc_share: 0.5, acf_share: 0.5, pass: false } },
  oracle: { results: { clean: { '0.0': { reject_rate: 0.05 }, '0.05': { reject_rate: 0.4 }, '0.1': { reject_rate: 0.9 } }, leaky: { '0.0': { reject_rate: 0.97 } } }, gate: { clean_fp: 0.05, leaky_fp: 0.97, recovered: true, passed: true } },
  mde: { pooled: { crps_range: { skill: 0.001, ci: [-0.004, 0.006] } } },
  walkforward: { per_inst: { EURUSD: { crps_range: 0.02 }, GOLD: { crps_range: 0.015 }, NQ: { crps_range: -0.004 } }, pooled: { crps_range: { skill: 0.012, ci: [0.004, 0.02], half1: 0.01, half2: 0.014, share_inst_positive: 2 / 3 } },
    coverage90_pooled: 0.885, pit_hist: [12, 10, 9, 10, 10, 10, 9, 10, 9, 11] },
  forward: { days: [{ date: '2026-12-10', skillRange: 0.03 }, { date: '2026-12-11', skillRange: -0.01 }] } };
const G = scorecardGates(S);
assert.equal(G.q1.state, 'FAIL'); assert.equal(G.q2.state, 'PASS'); assert.equal(G.a2.state, 'LIVE'); assert.equal(G.q3.state, 'PASS'); assert.equal(G.q4.state, 'PASS');
assert.equal(G.q5.state, 'WAIT'); assert.match(G.q5.line, /2 of 60 sessions/);
assert.equal(scorecardGates({ ...S, walkforward: { ...S.walkforward, pooled: { crps_range: { ...S.walkforward.pooled.crps_range, half1: -0.001 } } } }).q4.state, 'FAIL', 'Q4 needs both halves positive');
assert.equal(scorecardGates({ ...S, realism: { ...S.realism, dev: true } }).q1.state, 'DEV', 'a dev run gives no verdict');
assert.match(scorecardWords(S), /Q1 realism: FAIL.*Q4 skill: PASS.*Q5 forward: waiting/);
const ctx = new Proxy({ measureText: t => ({ width: String(t).length * 6 }), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true });
drawScorecard(ctx, { x: 0, y: 0, w: 1200, h: 560 }, S); drawScorecard(ctx, { x: 0, y: 0, w: 600, h: 560 }, { ok: true }, { compact: true }); drawScorecard(ctx, { x: 0, y: 0, w: 600, h: 400 }, { ok: false });
const { scoreGeometry } = await import('./jarvisViewScore3D.js');
const sg = scoreGeometry(S);
assert.equal(sg.cols.length, 3); assert.ok(sg.cols[0].h > 0 && sg.cols.at(-1).h < 0, 'best market rises, a losing one sinks');
assert.ok(sg.bar > 0 && sg.noise[0] < 0 && sg.noise[1] > 0, '+1% disc above the floor; noise shell straddles it');
assert.equal(sg.orbs.length, 2); assert.ok(sg.orbs.find(o => o.k === 'GOLD').h > sg.ceil && sg.orbs.find(o => o.k === 'EURUSD').h < sg.ceil, 'AUC 0.62 over the red ring, 0.55 under');
assert.equal(sg.crown.length, 10); assert.equal(scoreGeometry({}).cols.length, 0);
console.log('river renderer: ok');

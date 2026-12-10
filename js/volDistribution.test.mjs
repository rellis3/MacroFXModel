// Parity test: js/volDistribution.js against the research chain (be3_distribution_fixture.py).
// Part 1 (committed fixture, always runs): GOLD 2026-12-01 building blocks + clock offsets + percentile ties.
// Part 2 (raw history in analysis/output/vol-term-structure-surface/engine/be3_history, not committed): rolls the state
// from the seed through every session to 2026-12-01 and checks r~, weekday factors and every value at every 5-minute
// mark of 2026-09-16 and 2026-12-01 for GOLD, EURUSD, NQ, GBPUSD. Skips with a message when the history is absent.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VD, HZ, LEVELS, GAPS, SPEED_KEYS, clockOffset, weekday, sessionCap, shapeFor, dayMean, weekdayFactor, rtilde, pct, VolDistState, dumpState, loadState } from './volDistribution.js';

const here = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(readFileSync(join(here, 'volDistribution.fixture.json'), 'utf8'));
const f64 = s => { const b = Buffer.from(s, 'base64'); return new Float64Array(b.buffer, b.byteOffset, b.length / 8); };
const rows = (a, n = VD.NMIN) => Array.from({ length: a.length / n }, (_, i) => a.subarray(i * n, (i + 1) * n));
const relClose = (a, b, tol, msg) => {
  if (b == null || !Number.isFinite(b)) { assert.ok(a == null || !Number.isFinite(a), `${msg}: expected NaN, got ${a}`); return 0; }
  const d = Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);
  assert.ok(d <= tol, `${msg}: ${a} vs ${b} (rel ${d})`);
  return d;
};
const absClose = (a, b, tol, msg) => {
  if (b == null || !Number.isFinite(b)) { assert.ok(!Number.isFinite(a), `${msg}: expected NaN, got ${a}`); return 0; }
  const d = Math.abs(a - b);
  assert.ok(d <= tol, `${msg}: ${a} vs ${b} (abs ${d})`);
  return d;
};
const maskOf = iv => { if (!iv || !iv.length) return null; const m = new Uint8Array(VD.NMIN); for (const [a, z] of iv) m.fill(1, a, z); return m; };

// ---------------------------------------------------------------- part 1: committed building blocks
for (const [d, off] of Object.entries(F.dst_off)) assert.equal(clockOffset(d), off, `clock offset ${d}`);
const r61 = rows(f64(F.r61)), rt20 = rows(f64(F.rt20));
const pool = r61.slice(0, 60).map((r, j) => ({ r, off: F.off61[j], cap: sessionCap(r), mask: maskOf(F.masks61[j]) }));
assert.equal(clockOffset(F.date), F.off);
assert.equal(weekday(F.date), F.weekday);
const shape = shapeFor(pool, F.off), shapeR = f64(F.shape);
let worst = 0;
for (let m = 0; m < VD.NMIN; m++) worst = Math.max(worst, relClose(shape[m], shapeR[m], 1e-9, `shape ${m}`));
const W = weekdayFactor(F.dmean_prev300.map((x, j) => ({ wd: F.wd_prev300[j], dmean: x })), F.weekday);
relClose(W, F.W, 1e-12, 'weekday factor');
relClose(dayMean(r61[60], sessionCap(r61[60]), shapeR, null), F.dmean_i, 1e-12, 'day mean');
const rt = rtilde(r61[60], shapeR, F.W);
for (let m = 0; m < VD.NMIN; m++) relClose(rt[m], rt20[19][m], 1e-12, `r~ ${m}`);
{ // y at every mark from the research r~ of the last 20 sessions; slot-relative 5m / 2h from the key history
  const st = new VolDistState();
  st.seedRel(F.rel_hist);
  const prevR = new Float64Array(VD.NMIN); prevR.set(f64(F.r_prev_tail), VD.NMIN - 120);
  for (let j = 0; j < 19; j++) st.end(st.begin('2026-11-03'), { r: j === 18 ? prevR : new Float64Array(VD.NMIN), rt: rt20[j], skipRel: true, skipPool: true, dmean: 1 });
  const ctx = st.begin(F.date);
  const out = st.end(ctx, { r: r61[60], rt: rt20[19], skipRel: true, skipPool: true });
  for (const v of out.marks) {
    for (const h of Object.keys(F.y)) absClose(v.y[h], F.y[h][v.b], 1e-6, `y ${h} mark ${v.b}`);
    relClose(v.rel5, F.rel5[v.b], 1e-6, `rel5 mark ${v.b}`);
    relClose(v.rel2h, F.rel2h[v.b], 1e-6, `rel2h mark ${v.b}`);
  }
  const one = st.mark(ctx, r61[60].slice(0, 700), 100);     // the running-session reader on a partial day
  absClose(one.v5, out.marks[100].v5, 1e-18, 'mark() on a partial session');
  // the server store: dump -> JSON -> load is bit-exact (the next session through both states)
  const st2 = loadState(JSON.parse(JSON.stringify(dumpState(st))));
  const a = st.end(st.begin('2026-12-02'), { r: r61[60], valid: true }), z = st2.end(st2.begin('2026-12-02'), { r: r61[60], valid: true });
  a.marks.forEach((v, i) => { for (const h of [...LEVELS, ...GAPS]) assert.ok(Object.is(v.raw[h], z.marks[i].raw[h]), `round trip ${h} mark ${i}`); });
}
{ const p = F.pct_case, s = Float64Array.from(p.pool).sort();
  p.x.forEach((x, i) => absClose(pct(s, x ?? NaN), p.p[i], 0, `pct ${i}`)); }
console.log(`volDistribution part 1: shape (worst rel ${worst.toExponential(1)}), weekday factor, r~, y_h, slot-relative 5m/2h, `
  + `percentiles and ${Object.keys(F.dst_off).length} clock offsets match the research (GOLD ${F.date})`);

// ---------------------------------------------------------------- part 2: full chain from the raw history
const HIST = join(here, '..', 'analysis', 'output', 'vol-term-structure-surface', 'engine', 'be3_history');
const NAMES = ['GOLD', 'EURUSD', 'NQ', 'GBPUSD'].filter(n => existsSync(join(HIST, `${n}.json`)));
if (!NAMES.length) {
  console.log('volDistribution part 2 SKIPPED: no raw history (run scripts/vol-term-structure/be3_distribution_fixture.py)');
} else {
  for (const name of NAMES) {
    const M = JSON.parse(readFileSync(join(HIST, `${name}.json`), 'utf8'));
    const bin = (() => { const b = readFileSync(join(HIST, `${name}.bin`)); return new Float64Array(b.buffer, b.byteOffset, b.length / 8); })();
    const R = rows(bin.subarray(0, M.n * VD.NMIN)), RT = rows(bin.subarray(M.n * VD.NMIN));
    const st = new VolDistState();
    st.seedRel(M.rel_seed);
    if (M.speed_seed) st.seedSpeed(M.speed_seed);
    const tally = { rt: 0, W: 0, dmean: 0, y: 0, rel: 0, pctExact: 0, pctTie: 0, pctN: 0, ties: [], V: 0, vExact: 0, vTie: 0, vN: 0 };
    for (let j = 0; j < M.n; j++) {
      const date = M.dates[j];
      assert.equal(clockOffset(date), M.off[j], `${name} offset ${date}`);
      const ctx = st.begin(date);
      const opts = { r: R[j], valid: M.valid[j], mask: maskOf(M.masks[String(j)]), skipRel: j < M.s_rel, skipPool: j < M.s_rel };
      if (j < M.d0) { opts.dmean = M.dmean[j]; if (j >= M.rt_from) opts.rt = RT[j - M.rt_from]; }
      else tally.W = Math.max(tally.W, relClose(ctx.W, M.W[j], 1e-12, `${name} W ${date}`));
      const live = M.targets[date] ? [0, 100, 263].map(b => st.mark(ctx, R[j].slice(0, 5 * b + 5), b)) : [];
      const out = st.end(ctx, opts);
      for (const v of live) {          // the running-session reader (minutes so far only) = the closed-session values
        const w = out.marks[v.b];
        for (const h of LEVELS) assert.ok(Object.is(v.L[h], w.L[h]), `${name} ${date} live L|${h} b${v.b}`);
        for (const p of GAPS) assert.ok(Object.is(v.G[p], w.G[p]), `${name} ${date} live G|${p} b${v.b}`);
        if (v.VP) for (const k of SPEED_KEYS) assert.ok(Object.is(v.VP[k], w.VP[k]) && Object.is(v.V[k], w.V[k]), `${name} ${date} live ${k} b${v.b}`);
      }
      if (j >= M.d0) {
        tally.dmean = Math.max(tally.dmean, relClose(out.dmean, M.dmean[j], 1e-9, `${name} dmean ${date}`));
        const ref = RT[j - M.rt_from];
        for (let m = 0; m < VD.NMIN; m++) tally.rt = Math.max(tally.rt, relClose(out.rt[m], ref[m], 1e-10, `${name} r~ ${date} ${m}`));
      }
      const T = M.targets[date];
      if (!T) continue;
      for (const v of out.marks) {
        for (const h of Object.keys(HZ)) tally.y = Math.max(tally.y, absClose(v.y[h], T.y[h][v.b], 1e-6, `${name} ${date} y|${h} mark ${v.b}`));
        tally.rel = Math.max(tally.rel, relClose(v.rel5, T.rel5[v.b], 1e-6, `${name} ${date} rel5 ${v.b}`), relClose(v.rel2h, T.rel2h[v.b], 1e-6, `${name} ${date} rel2h ${v.b}`));
        const checks = [...LEVELS.map(h => [`L|${h}`, v.L[h], T.L[h][v.b], h, v.raw[h]]), ...GAPS.map(p => [`G|${p}`, v.G[p], T.G[p][v.b], p, v.S[p]])];
        for (const [nm, a, e, series, x] of checks) {
          tally.pctN++;
          if (e == null) { assert.ok(!Number.isFinite(a), `${name} ${date} ${nm} mark ${v.b}: expected NaN got ${a}`); tally.pctExact++; continue; }
          if (Math.abs(a - e) < 1e-12) { tally.pctExact++; continue; }
          // allowed only as a near-tie: a pool value within 1e-7 of x (research sums by one long cumsum, JS by session)
          const P = ctx.pools[series];
          const n = P.length, near = Array.from(P).filter(p => Math.abs(p - x) < 1e-7).length;
          assert.ok(near > 0 && Math.abs(a - e) <= near / n + 1e-12, `${name} ${date} ${nm} mark ${v.b}: ${a} vs ${e}, no near-tie`);
          tally.pctTie++;
          tally.ties.push(`${date} ${nm} b${v.b} ${(a - e).toExponential(2)}`);
        }
        if (!T.V) continue;
        for (const k of SPEED_KEYS) {
          tally.V = Math.max(tally.V, absClose(v.V[k], T.V[k][v.b], 1e-6, `${name} ${date} ${k} mark ${v.b}`));
          const a = v.VP[k], e = T.VP[k][v.b];
          tally.vN++;
          if (e == null) { assert.ok(!Number.isFinite(a), `${name} ${date} p${k} mark ${v.b}: expected NaN got ${a}`); tally.vExact++; continue; }
          if (Math.abs(a - e) < 1e-12) { tally.vExact++; continue; }
          const P = ctx.spdPools[k], near = Array.from(P).filter(p => Math.abs(p - v.V[k]) < 1e-6).length;
          assert.ok(near > 0 && Math.abs(a - e) <= near / P.length + 1e-12, `${name} ${date} p${k} mark ${v.b}: ${a} vs ${e}, no near-tie`);
          tally.vTie++;
        }
      }
    }
    console.log(`volDistribution part 2 ${name}: ${M.n} sessions rolled; post-calendar r~ max rel diff ${tally.rt.toExponential(1)}, `
      + `W ${tally.W.toExponential(1)}, day mean ${tally.dmean.toExponential(1)}; targets ${Object.keys(M.targets).join(', ')}: `
      + `y_h max abs ${tally.y.toExponential(1)}, slot-rel ${tally.rel.toExponential(1)}, percentiles ${tally.pctExact}/${tally.pctN} exact`
      + (tally.pctTie ? `, ${tally.pctTie} near-tie(s): ${tally.ties.join('; ')}` : '')
      + (tally.vN ? `; speed V max abs ${tally.V.toExponential(1)}, speed percentiles ${tally.vExact}/${tally.vN} exact${tally.vTie ? ` + ${tally.vTie} near-tie(s)` : ''}` : '; speed not in this history file'));
  }
}

// desk-anchor-composite, HISTORY part (descriptive). Prereg: forge/DESK_ANCHOR_COMPOSITE_PREREG.md (rules not changed here).
// Arms with stored history: b fundamental pillars (macro_scorecard_history_v1, row for UTC day d-1), V1 (bias_engine_<d>), V2 (bias_engine_v2_<d>).
// Outcome: js/ccyStrengthCore.js fitStrength on the 28 OANDA pairs, start = last H1 close by the issue time, end = the h-th NY 17:00 close
// (counting d as day 1), sigma = the pair's median |log h-day move| over the 500 NY closes before d. Horizons 1/5/20.
// Tool checks first: positive control (planted IC 0.30), placebo (signal moved back k x 21 weekdays, k = 1..30), outcome engine check (FXDAY vs
// /api/core/ccy-strength), mirror. Seed 20261203. Reads raw/ written by fetch.mjs; no network.
// Run: cmd /c start /BELOWNORMAL /WAIT /B node scripts/desk-anchor-composite/score.mjs
import fs from 'node:fs';
import path from 'node:path';
import { PAIRS, CCYS, priceAt, fitStrength, usDst, ukDst } from '../../js/ccyStrengthCore.js';
import { dirOf } from '../../js/core/fundamentalCore.js';
import { pFromCI, benjaminiHochberg, mdeMeanDiff } from '../../js/preregStats.js';

const SEED = 20261203, B = 2000, HS = [1, 5, 20], HOUR = 3600e3, DAY = 86400e3;
const OUT = path.resolve('analysis/output/desk-anchor-composite'), RAW = path.join(OUT, 'raw');
const rd = f => JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));

// ── rng ──
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rng = mulberry32(SEED);
const gauss = () => { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };

// ── stats ──
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
function ranks(v) { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = new Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; }
function pearson(x, y) { const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null; }
const spearman = (x, y) => pearson(ranks(x), ranks(y));
const ac1 = a => a.length > 3 ? pearson(a.slice(0, -1), a.slice(1)) : null;
// Moving-block bootstrap (circular) of a per-day statistic. stat(idxs) -> number. Block per prereg = max(h, 21); capped at floor(n/2) (amendment A1).
function mbb(n, block, stat) {
  const b = Math.max(1, Math.min(block, Math.floor(n / 2))), out = [];
  for (let r = 0; r < B; r++) { const idx = []; while (idx.length < n) { const s = Math.floor(rng() * n); for (let k = 0; k < b && idx.length < n; k++) idx.push((s + k) % n); } const v = stat(idx); if (Number.isFinite(v)) out.push(v); }
  return { lo: q(out, 0.025), hi: q(out, 0.975), block: b, capped: b < block };
}
const r3 = v => v == null || !Number.isFinite(v) ? null : Math.round(v * 1000) / 1000;

// ── clock ──
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const dms = s => Date.parse(s + 'T00:00:00Z');
const isWkday = s => { const w = new Date(dms(s)).getUTCDay(); return w >= 1 && w <= 5; };
const london0600 = s => { const t = dms(s) + 6 * HOUR; return ukDst(t) ? t - HOUR : t; };
const ny1700 = s => { const t = dms(s) + 21 * HOUR; return usDst(t) ? t : t + HOUR; };
const ceilHour = t => Math.ceil(t / HOUR) * HOUR;
const addWkdays = (s, k) => { let t = dms(s), n = Math.abs(k); const st = k < 0 ? -DAY : DAY; while (n > 0) { t += st; if (isWkday(ymd(t))) n--; } return ymd(t); };

// ── prices ──
const H1 = {}; for (const p of PAIRS) H1[p] = rd(`h1_${p}.json`).map(([t, c]) => ({ t: t * 1000, c }));
const lastBarEnd = Math.min(...PAIRS.map(p => H1[p].at(-1).t + HOUR));
// trading closes: NY weekdays with >= 10 EUR_USD H1 bars in the 24 h ending at 17:00 NY, close already complete
const closes = []; // { date, t }
{
  const eu = H1.EUR_USD; let j = 0;
  for (let t = dms('2021-10-04'); t <= dms(ymd(lastBarEnd)); t += DAY) {
    const s = ymd(t); if (!isWkday(s)) continue; const ct = ny1700(s); if (ct > lastBarEnd) continue;
    while (j < eu.length && eu[j].t < ct - DAY) j++; let k = j, cnt = 0; while (k < eu.length && eu[k].t < ct) { cnt++; k++; }
    if (cnt >= 10) closes.push({ date: s, t: ct });
  }
}
const closePx = {}; for (const p of PAIRS) closePx[p] = closes.map(c => priceAt(H1[p], HOUR, c.t));
const firstCloseAfter = t => { let lo = 0, hi = closes.length; while (lo < hi) { const m = (lo + hi) >> 1; if (closes[m].t > t) hi = m; else lo = m + 1; } return lo; };
const sigCache = new Map();
function sigma(p, kBefore, h) { // closes strictly before index kBefore, last 500, non-overlapping h-steps (as normalMoves' ab)
  const key = `${p}|${kBefore}|${h}`; if (sigCache.has(key)) return sigCache.get(key);
  const a = closePx[p].slice(Math.max(0, kBefore - 500), kBefore).filter(Number.isFinite); let v = null;
  if (a.length >= 400) { const m = []; for (let i = h; i < a.length; i += h) { const x = Math.abs(Math.log(a[i] / a[i - h])); if (Number.isFinite(x)) m.push(x); } v = median(m); }
  sigCache.set(key, v); return v;
}
const outCache = new Map();
// mode 'issue': start = H1 close by issue time, end = h-th close counting d as day 1. mode 'ny17': start = d's own close, end = h closes later.
function outcome(tIssue, h, mode = 'issue') {
  const key = `${tIssue}|${h}|${mode}`; if (outCache.has(key)) return outCache.get(key);
  const k = firstCloseAfter(tIssue), kEnd = mode === 'issue' ? k + h - 1 : k + h; let res = null;
  if (k < closes.length && kEnd < closes.length) {
    const obs = [];
    for (const p of PAIRS) {
      const [base, quote] = p.split('_'), st = mode === 'issue' ? priceAt(H1[p], HOUR, tIssue) : closePx[p][k], en = closePx[p][kEnd];
      if (st == null || en == null) continue; obs.push({ base, quote, raw: Math.log(en / st), sigma: sigma(p, k, h) });
    }
    const f = fitStrength(obs); if (f) res = { s: Object.fromEntries(f.scores.map(x => [x.ccy, x.score])), n: f.n, end: closes[kEnd].date };
  }
  outCache.set(key, res); return res;
}

// ── arms ──
const sc = rd('scorecard_history.json'), scBy = Object.fromEntries(sc.rows.map(r => [r.d, r]));
const v1i = rd('v1_index.json').index, v2i = rd('v2_index.json').index;
const armB = [], excluded = [];
for (let t = dms('2026-09-14'); t <= dms('2026-12-03'); t += DAY) {
  const d = ymd(t); if (!isWkday(d)) continue; const row = scBy[ymd(t - DAY)];
  if (!row) { excluded.push({ d, why: 'no row d-1' }); continue; }
  if (row.ranked.some(x => (x.n ?? 0) < 3)) { excluded.push({ d, why: `row ${row.d}: a currency with < 3 pillars` }); continue; }
  const score = {}, dir = {}; for (const x of row.ranked) { score[x.ccy] = x.c; dir[x.ccy] = dirOf(x.c, 0.15); }
  armB.push({ d, tIssue: london0600(d), score, dir });
}
const W = { BULLISH: 1, BEARISH: -1, NEUTRAL: 0 };
const armV1 = v1i.map(r => ({ d: r.date, tIssue: ceilHour(Math.max(london0600(r.date), Date.parse(r.asOf))), score: Object.fromEntries(CCYS.map(c => [c, r.currencies?.[c]?.score])), dir: Object.fromEntries(CCYS.map(c => [c, W[r.currencies?.[c]?.dir] ?? 0])) }));
const armV2 = v2i.map(r => { const j = rd(`v2_${r.date}.json`), cc = j.variants.v2.currencies; return { d: r.date, phase: j.phase, tIssue: ceilHour(Math.max(london0600(r.date), Date.parse(j.issuedAt ?? r.issuedAt))), score: Object.fromEntries(CCYS.map(c => [c, cc?.[c]?.score])), dir: Object.fromEntries(CCYS.map(c => [c, W[cc?.[c]?.dir] ?? 0])) }; });
const ARMS = { b: armB, V1: armV1, V2: armV2, 'V2 forward-phase only': armV2.filter(x => x.phase === 'forward') };

// per-day rows for one arm x horizon
function dayRows(arm, h, mode = 'issue', shiftWk = 0) {
  const rows = []; let incomplete = 0, few = 0;
  for (const a of arm) {
    const d = shiftWk ? addWkdays(a.d, -shiftWk) : a.d, tIssue = shiftWk ? (a.tIssue - dms(a.d)) + dms(d) : a.tIssue;
    const o = outcome(tIssue, h, mode); if (!o) { incomplete++; continue; }
    const cs = CCYS.filter(c => Number.isFinite(a.score[c]) && Number.isFinite(o.s[c])); if (cs.length < 6) { few++; continue; }
    const ic = spearman(cs.map(c => a.score[c]), cs.map(c => o.s[c]));
    let hits = 0, nz = 0; for (const c of cs) { const dr = a.dir[c]; if (!dr || o.s[c] === 0) continue; nz++; if (Math.sign(o.s[c]) === dr) hits++; }
    rows.push({ d: a.d, ic, hits, nz, ncc: cs.length, s: o.s, a });
  }
  return { rows, incomplete, few };
}
function summarise(rows, h) {
  const n = rows.length; if (!n) return { n: 0 };
  const ics = rows.map(r => r.ic), m = mean(ics), block = Math.max(h, 21);
  const ci = n >= 4 ? mbb(n, block, idx => mean(idx.map(i => ics[i]))) : null;
  const H = rows.reduce((s, r) => s + r.hits, 0), N = rows.reduce((s, r) => s + r.nz, 0), cover = N / rows.reduce((s, r) => s + r.ncc, 0);
  const hci = n >= 4 && N ? mbb(n, block, idx => { let a = 0, b = 0; for (const i of idx) { a += rows[i].hits; b += rows[i].nz; } return b ? a / b : NaN; }) : null;
  return { n, from: rows[0].d, to: rows.at(-1).d, meanIC: r3(m), ci: ci && [r3(ci.lo), r3(ci.hi)], block: ci?.block, blockCapped: ci?.capped, ac1: r3(ac1(ics)),
    hit: N ? r3(H / N) : null, hitCI: hci && [r3(hci.lo), r3(hci.hi)], hitN: N, coverage: r3(cover) };
}

const results = { id: 'desk-anchor-composite', verdict: 'context', preregCommit: '0bb399c06', branch: 'main', ranAt: new Date().toISOString(), study: 'desk-anchor-composite', part: 'history (descriptive)', seed: SEED, B, runAt: new Date().toISOString(), lastCompleteClose: closes.at(-1).date,
  prereg: 'forge/DESK_ANCHOR_COMPOSITE_PREREG.md', toolChecks: {}, arms: {}, excluded };

// ═════ TOOL CHECKS ═════
// 1. Outcome engine check: fitStrength over today's FXDAY window from H1 vs /api/core/ccy-strength FXDAY (fetched 09:14 UTC; windows differ by < 15 min)
{
  const core = rd('core_ccy_strength_now.json'), fx = core.data.windows.fxday, t0 = Date.parse(fx.from), t1 = Math.floor(Date.parse(fx.to) / HOUR) * HOUR;
  const k = firstCloseAfter(t0 - 1), obs = [];
  for (const p of PAIRS) { const [base, quote] = p.split('_'), st = priceAt(H1[p], HOUR, t0), en = priceAt(H1[p], HOUR, t1); if (st && en) obs.push({ base, quote, raw: Math.log(en / st), sigma: sigma(p, k, 1) }); }
  const f = fitStrength(obs), mine = Object.fromEntries(f.scores.map(x => [x.ccy, x.score])), theirs = Object.fromEntries(CCYS.map(c => [c, core.data.ccys[c].fxday.score]));
  const rho = spearman(CCYS.map(c => mine[c]), CCYS.map(c => theirs[c]));
  const top = o => CCYS.reduce((a, c) => o[c] > o[a] ? c : a), bot = o => CCYS.reduce((a, c) => o[c] < o[a] ? c : a);
  const pass = rho >= 0.9 && top(mine) === top(theirs) && bot(mine) === bot(theirs);
  results.toolChecks.outcomeEngine = { window: [fx.from, new Date(t1).toISOString()], coreTo: fx.to, pairs: f.n, rho: r3(rho), mine, core: theirs, leader: [top(mine), top(theirs)], laggard: [bot(mine), bot(theirs)], rule: 'Spearman >= 0.90 and same leader and laggard', pass };
}
// 2. Positive control: planted score = normal score of the true forward-strength rank + noise, noise sd calibrated on synthetic Gaussian vectors (no outcome data) to E[IC] = 0.30
{
  const ns = Array.from({ length: 8 }, (_, i) => { const p = (i + 0.5) / 8; // inverse normal via bisection
    let lo = -5, hi = 5; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2, cdf = 0.5 * (1 + erf(m / Math.SQRT2)); if (cdf < p) lo = m; else hi = m; } return (lo + hi) / 2; });
  function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
  const synth = sd => { let s = 0; const R = 20000; for (let r = 0; r < R; r++) { const y = ns.map(x => x + sd * gauss()); s += spearman(ns, y); } return s / R; };
  let lo = 0.5, hi = 10; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (synth(m) > 0.30) lo = m; else hi = m; } const sdN = (lo + hi) / 2;
  const plant = rows => rows.map(r => { const cs = CCYS.filter(c => Number.isFinite(r.s[c])), rk = ranks(cs.map(c => r.s[c])), sc2 = {}; cs.forEach((c, i) => { sc2[c] = ns[rk[i] - 1 | 0] ?? 0; }); // tie: floor rank
    const score = Object.fromEntries(cs.map(c => [c, sc2[c] + sdN * gauss()])); return { d: r.d, tIssue: r.a.tIssue, score, dir: Object.fromEntries(cs.map(c => [c, dirOf(score[c], 0.15)])) }; });
  const pc = {};
  for (const h of HS) {
    const base = dayRows(armB, h).rows, arm = plant(base), s = summarise(dayRows(arm, h).rows, h);
    const reps = [], cover = []; for (let r = 0; r < 300; r++) { const ics = dayRows(plant(base), h).rows.map(x => x.ic); reps.push(mean(ics));
      if (r < 200) { const c2 = mbb(ics.length, Math.max(h, 21), idx => mean(idx.map(i => ics[i]))); cover.push(c2.lo <= 0.30 && 0.30 <= c2.hi ? 1 : 0); } }
    pc[h] = { n: s.n, planted: 0.30, got: s.meanIC, ci: s.ci, repMean300: r3(mean(reps)), repSD: r3(Math.sqrt(mean(reps.map(v => (v - mean(reps)) ** 2)))), ciCoverage200: r3(mean(cover)), diagnostic: 'ciCoverage200 = share of 200 replicate runs whose bootstrap CI holds 0.30 (should be ~0.95); added after the first check run, not part of the pass rule', pass: s.ci[0] <= 0.30 && 0.30 <= s.ci[1] && Math.abs(mean(reps) - 0.30) < 0.02 };
  }
  results.toolChecks.positiveControl = { noiseSD: r3(sdN), daySet: 'arm b issue days', rule: '0.30 inside the run\'s bootstrap CI, and the mean over 300 replicates within 0.30 +/- 0.02', byH: pc, pass: Object.values(pc).every(x => x.pass) };
}
// 3. Mirror: sign-reversed arm must give exactly minus the IC
{
  const flip = a => a.map(x => ({ ...x, score: Object.fromEntries(Object.entries(x.score).map(([c, v]) => [c, Number.isFinite(v) ? -v : v])), dir: Object.fromEntries(Object.entries(x.dir).map(([c, v]) => [c, -v])) }));
  const m = {}; let ok = true;
  for (const [k, arm] of Object.entries({ b: armB, V1: armV1, V2: armV2 })) for (const h of HS) {
    const a = dayRows(arm, h).rows, f = dayRows(flip(arm), h).rows; if (!a.length) continue;
    const ma = mean(a.map(r => r.ic)), mf = mean(f.map(r => r.ic)); const ha = a.reduce((s, r) => s + r.hits, 0) / a.reduce((s, r) => s + r.nz, 0) || 0, hf = f.reduce((s, r) => s + r.hits, 0) / f.reduce((s, r) => s + r.nz, 0) || 0;
    m[`${k}_${h}d`] = { ic: r3(ma), icFlipped: r3(mf), hit: r3(ha), hitFlipped: r3(hf) }; if (Math.abs(ma + mf) > 1e-9) ok = false;
  }
  results.toolChecks.mirror = { rule: 'IC(flipped) = -IC exactly; hit(flipped) = 1 - hit (when no zero-strength currencies)', cells: m, pass: ok };
}
// 4. Placebo: each arm's dated signal moved back k x 21 weekdays (k = 1..30) onto older outcomes
{
  rng = mulberry32(SEED); const pl = {}; let ok = true;
  for (const [k, arm] of Object.entries({ b: armB, V1: armV1, V2: armV2 })) for (const h of HS) {
    if (!dayRows(arm, h).rows.length) continue;
    const draws = []; for (let s = 1; s <= 30; s++) { const r = dayRows(arm, h, 'issue', 21 * s).rows; if (r.length) draws.push(mean(r.map(x => x.ic))); }
    const md = mean(draws), sdD = Math.sqrt(mean(draws.map(v => (v - md) ** 2)));
    const okCell = Math.abs(md) < 0.05 && q(draws, 0.025) < 0 && q(draws, 0.975) > 0;
    pl[`${k}_${h}d`] = { draws: draws.length, mean: r3(md), median: r3(median(draws)), min: r3(Math.min(...draws)), max: r3(Math.max(...draws)), sd: r3(sdD), drawsList: draws.map(r3), pass: okCell };
    if (!okCell) ok = false;
  }
  results.toolChecks.placebo = { rule: 'mean of the 30 date-shifted draws within +/-0.05 and their 2.5-97.5% range spans 0', cells: pl, pass: ok };
}

// ═════ ARMS (descriptive) ═════
fs.writeFileSync(path.join(OUT, 'tool_checks.json'), JSON.stringify({ seed: SEED, runAt: results.runAt, toolChecks: results.toolChecks }, null, 1));
if (process.argv[2] === 'checks') { console.log(JSON.stringify(Object.fromEntries(Object.entries(results.toolChecks).map(([k, v]) => [k, v.pass])))); process.exit(0); }
rng = mulberry32(SEED + 1);
for (const [k, arm] of Object.entries(ARMS)) {
  results.arms[k] = {};
  for (const h of HS) {
    const { rows, incomplete, few } = dayRows(arm, h), s = summarise(rows, h);
    const cell = { ...s, notYetComplete: incomplete, droppedFewCcys: few };
    if (rows.length && h > 1) { const no = rows.filter((_, i) => i % h === 0); cell.nonOverlapping = { n: no.length, meanIC: r3(mean(no.map(r => r.ic))), hit: r3(no.reduce((a, r) => a + r.hits, 0) / (no.reduce((a, r) => a + r.nz, 0) || NaN)) }; }
    const s17 = summarise(dayRows(arm, h, 'ny17').rows, h); cell.start17NY = { n: s17.n, meanIC: s17.meanIC, ci: s17.ci, hit: s17.hit };
    if (k === 'b' && rows.length >= 8) { const mid = Math.floor(rows.length / 2); cell.halves = [r3(mean(rows.slice(0, mid).map(r => r.ic))), r3(mean(rows.slice(mid).map(r => r.ic)))]; }
    if (rows.length) cell.mdeSingle = r3(mdeMeanDiff({ sd: 1 / Math.sqrt(7), n1: rows.length, deff: h }));
    const plc = results.toolChecks.placebo.cells[`${k}_${h}d`]; if (plc && rows.length) { const L = plc.drawsList; cell.placeboShareAtOrAbove = r3(L.filter(v => v >= s.meanIC).length / L.length); cell.placeboZ = r3((s.meanIC - plc.mean) / plc.sd); }
    results.arms[k][`${h}d`] = cell;
  }
}
// paired b - V1, b - V2 on common days (descriptive)
results.paired = {};
for (const [k, arm] of Object.entries({ V1: armV1, V2: armV2 })) for (const h of HS) {
  const A = Object.fromEntries(dayRows(armB, h).rows.map(r => [r.d, r.ic])), Bm = dayRows(arm, h).rows.filter(r => r.d in A);
  if (!Bm.length) continue; const diff = Bm.map(r => A[r.d] - r.ic), ci = diff.length >= 4 ? mbb(diff.length, Math.max(h, 21), idx => mean(idx.map(i => diff[i]))) : null;
  results.paired[`b-${k}_${h}d`] = { n: diff.length, meanDiff: r3(mean(diff)), ci: ci && [r3(ci.lo), r3(ci.hi)] };
}
// per-currency sign hit rate for b (descriptive, BH q 0.10 over 8 x 3)
{
  const cells = [];
  for (const h of HS) { const rows = dayRows(armB, h).rows; for (const c of CCYS) {
    const hit = r => (r.a.dir[c] && r.s[c] !== 0) ? [Math.sign(r.s[c]) === r.a.dir[c] ? 1 : 0, 1] : [0, 0];
    const H = rows.reduce((s, r) => s + hit(r)[0], 0), N = rows.reduce((s, r) => s + hit(r)[1], 0); if (N < 5) { cells.push({ ccy: c, h, n: N, hit: null }); continue; }
    const ci = mbb(rows.length, Math.max(h, 21), idx => { let a = 0, b = 0; for (const i of idx) { const [x, y] = hit(rows[i]); a += x; b += y; } return b ? a / b : NaN; });
    cells.push({ ccy: c, h, n: N, hit: r3(H / N), ci: [r3(ci.lo), r3(ci.hi)], p: ci.hi > ci.lo ? pFromCI({ est: H / N - 0.5, lo: ci.lo - 0.5, hi: ci.hi - 0.5 }) : null });
  } }
  const tested = cells.filter(x => x.p != null), bh = benjaminiHochberg(tested.map(x => x.p), 0.10); tested.forEach((x, i) => { x.p = r3(x.p); x.bhSurvivor = bh.rejected[i]; });
  results.perCurrencyB = cells;
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
console.log(JSON.stringify({ toolChecks: Object.fromEntries(Object.entries(results.toolChecks).map(([k, v]) => [k, v.pass])), last: results.lastCompleteClose }));

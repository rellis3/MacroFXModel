#!/usr/bin/env node
/**
 * priced-in-rerun: S6 of the registered analysis/market_sense_studies.mjs with the 2026-10-31 audit's fault fixed.
 * Design frozen in forge/PRICED_IN_RERUN_PREREG.md before this was written. Changes, and nothing else:
 *   1. the lead-up is |DGS2(t-1) - DGS2(t-21)| (the registered code used the decision day's own close as the end);
 *   2. decision days <= 2026-08-21 (lockbox);  3. B = 2000, seed 20261227.
 *
 *   railway run node scripts/priced-in-rerun/run.mjs        (needs OANDA_KEY)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { fetchD1 } from '../../js/volBacktestEngine.js';
import { allMeetings } from '../../js/fomcHistory.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTDIR = path.join(__dirname, '..', '..', 'analysis', 'output', 'priced-in-rerun');
const REPS = 2000, SEED = 20261227, PASS_ATR = 0.10, CUT = '2026-08-21', FROM = '2016-01-27';
const notWeekend = d => ![0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay());   // amendment A1: fetchD1 returns weekend-dated stub bars
const mulberry32 = a => () => { let t = (a += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const fmt = (x, dp = 2) => (x == null || !Number.isFinite(x) ? 'n/a' : `${x >= 0 ? '+' : ''}${x.toFixed(dp)}`);
const L = (...a) => console.log(...a);

const t = await (await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS2', { headers: { 'User-Agent': 'Mozilla/5.0 research-client' }, signal: AbortSignal.timeout(60_000) })).text();
const dgs2 = new Map(t.trim().split('\n').slice(1).map(l => l.split(',')).filter(r => Number.isFinite(parseFloat(r[1]))).map(r => [r[0], parseFloat(r[1])]));
const meetings = allMeetings().map(m => m.date).filter(d => d >= FROM && d <= CUT);
L(`FOMC decision days ${meetings[0]} -> ${meetings.at(-1)}: ${meetings.length}`);

function table(bars) {
  const rows = bars.map((x, i) => ({ i, date: x.date, h: x.high, l: x.low, c: x.close }));
  const tr = (r, p) => Math.max(r.h - r.l, Math.abs(r.h - p.c), Math.abs(r.l - p.c));
  for (let i = 1; i < rows.length; i++) rows[i].tr = tr(rows[i], rows[i - 1]);
  for (let i = 14; i < rows.length; i++) rows[i].atr = rows.slice(i - 13, i + 1).reduce((s, r) => s + r.tr, 0) / 14;
  let last = null; for (const r of rows) { const v = dgs2.get(r.date); if (v != null) last = v; r.us2y = last; }
  for (let i = 264; i < rows.length; i++) { const r = rows[i]; if (!r.atr) continue; r.day0 = (r.h - r.l) / (rows[i - 1].atr ?? r.atr); r.ok = true; }
  return { rows, byDate: new Map(rows.map(r => [r.date, r])) };
}

/** top tercile minus bottom tercile of `key`, bootstrap over meetings drawn independently in each tercile (as registered) */
function tercileTest(pts, key, seed) {
  const s = [...pts].sort((a, b) => a[key] - b[key]); const t1 = s[Math.floor(s.length / 3)][key], t2 = s[Math.floor(2 * s.length / 3)][key];
  const lo = pts.filter(p => p[key] < t1), hi = pts.filter(p => p[key] >= t2);
  const rnd = mulberry32(seed); const diffs = [];
  for (let k = 0; k < REPS; k++) { let a = 0, b = 0; for (let j = 0; j < hi.length; j++) a += hi[Math.floor(rnd() * hi.length)].day0; for (let j = 0; j < lo.length; j++) b += lo[Math.floor(rnd() * lo.length)].day0; diffs.push(a / hi.length - b / lo.length); }
  diffs.sort((a, b) => a - b);
  const est = mean(hi.map(p => p.day0)) - mean(lo.map(p => p.day0)), dl = diffs[Math.floor(REPS * 0.025)], dh = diffs[Math.floor(REPS * 0.975)];
  const p = Math.min(1, 2 * Math.min(diffs.filter(x => x <= 0).length, diffs.filter(x => x >= 0).length) / REPS);
  return { n: pts.length, nLo: lo.length, nHi: hi.length, t1, t2, loMean: mean(lo.map(p => p.day0)), hiMean: mean(hi.map(p => p.day0)), est, lo: dl, hi: dh, p, mde: 1.43 * (dh - dl) / 2 };
}

const SYMS = ['EUR_USD', 'USD_JPY', 'XAU_USD', 'SPX500_USD'];
const cells = [], controls = { alignment: {}, feature: {}, halves: {}, mirror: {} };
let si = 0;
for (const sym of SYMS) {
  const bars = (await fetchD1(sym, 5000)).filter(b => b.close > 0 && b.date <= CUT && notWeekend(b.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const T = table(bars), rows = T.rows; const pts = [];
  for (const d of meetings) {
    const r = T.byDate.get(d); if (!r?.ok) continue;
    const a = rows[r.i - 1], b = rows[r.i - 21], c = rows[r.i - 41], old = rows[r.i - 20];
    if (a?.us2y == null || b?.us2y == null || c?.us2y == null || old?.us2y == null || r.us2y == null) continue;
    const off = k => { const x = rows[r.i + k], pv = rows[r.i + k - 1]; return x && pv?.atr ? (x.h - x.l) / pv.atr : null; };
    pts.push({ date: d, pre: Math.round(Math.abs(a.us2y - b.us2y) * 100), preOld: Math.round(Math.abs(r.us2y - old.us2y) * 100), preMirror: Math.round(Math.abs(b.us2y - c.us2y) * 100),   // amendment A1: whole basis points, so ties at a cut-point are not split by float noise
      day0: r.day0, m1: off(-1), p1: off(1) });
  }
  L(`\n${sym}: ${bars.length} bars ${bars[0].date} -> ${bars.at(-1).date}; decision days scored ${pts.length} of ${meetings.length}`);
  // control 1: alignment
  const al = { minus1: mean(pts.filter(p => p.m1 != null).map(p => p.m1)), day0: mean(pts.map(p => p.day0)), plus1: mean(pts.filter(p => p.p1 != null).map(p => p.p1)) };
  al.pass = al.day0 > al.minus1 && al.day0 > al.plus1; controls.alignment[sym] = al;
  L(`  alignment control: range/ATR at -1, 0, +1 = ${al.minus1.toFixed(2)}, ${al.day0.toFixed(2)}, ${al.plus1.toFixed(2)} -> decision day widest: ${al.pass ? 'PASS' : 'FAIL'}`);
  // control 2: how much the fix moved the feature
  const terc = (key) => { const s = [...pts].sort((a, b) => a[key] - b[key]); const t1 = s[Math.floor(s.length / 3)][key], t2 = s[Math.floor(2 * s.length / 3)][key]; return p => (p[key] < t1 ? 0 : p[key] >= t2 ? 2 : 1); };
  const fOld = terc('preOld'), fNew = terc('pre'); const moved = pts.filter(p => fOld(p) !== fNew(p)).length;
  const mx = mean(pts.map(p => p.pre)), my = mean(pts.map(p => p.preOld)); const corr = pts.reduce((s, p) => s + (p.pre - mx) * (p.preOld - my), 0) / Math.sqrt(pts.reduce((s, p) => s + (p.pre - mx) ** 2, 0) * pts.reduce((s, p) => s + (p.preOld - my) ** 2, 0));
  controls.feature[sym] = { corrOldNew: +corr.toFixed(3), changedTercile: moved, of: pts.length };
  L(`  old vs new lead-up: correlation ${corr.toFixed(2)}; ${moved} of ${pts.length} meetings change tercile`);
  const main = tercileTest(pts, 'pre', SEED + si), mirror = tercileTest(pts, 'preMirror', SEED + 100 + si), old = tercileTest(pts, 'preOld', SEED + 200 + si);
  const sorted = [...pts].sort((a, b) => (a.date < b.date ? -1 : 1)), half = Math.floor(sorted.length / 2);
  const h1 = tercileTest(sorted.slice(0, half), 'pre', SEED + 300 + si), h2 = tercileTest(sorted.slice(half), 'pre', SEED + 400 + si);
  controls.halves[sym] = [+h1.est.toFixed(3), +h2.est.toFixed(3)]; controls.mirror[sym] = { est: +mirror.est.toFixed(3), lo: +mirror.lo.toFixed(3), hi: +mirror.hi.toFixed(3) };
  controls.feature[sym].oldFeatureRerun = { est: +old.est.toFixed(3), lo: +old.lo.toFixed(3), hi: +old.hi.toFixed(3) };
  L(`  MAIN  lead-up t-21..t-1: cut-points ${main.t1.toFixed(0)}/${main.t2.toFixed(0)}bp; low ${main.loMean.toFixed(2)} ATR (n ${main.nLo}) vs high ${main.hiMean.toFixed(2)} (n ${main.nHi}); diff ${fmt(main.est)} [${fmt(main.lo)}, ${fmt(main.hi)}], p ${main.p.toFixed(3)}; halves ${fmt(h1.est)} / ${fmt(h2.est)}`);
  L(`  mirror t-41..t-21: diff ${fmt(mirror.est)} [${fmt(mirror.lo)}, ${fmt(mirror.hi)}]   |   old feature, same sample: diff ${fmt(old.est)} [${fmt(old.lo)}, ${fmt(old.hi)}]`);
  cells.push({ name: `${sym}|top-minus-bottom tercile of prior 2Y repricing|decision-day range`, sym, n: main.n, nLo: main.nLo, nHi: main.nHi, cut1Bp: +main.t1.toFixed(1), cut2Bp: +main.t2.toFixed(1),
    lowMean: +main.loMean.toFixed(3), highMean: +main.hiMean.toFixed(3), est: +main.est.toFixed(3), lo: +main.lo.toFixed(3), hi: +main.hi.toFixed(3), p: +main.p.toFixed(4), mde: +main.mde.toFixed(3) });
  si++;
}
const order = [...cells].sort((a, b) => a.p - b.p); let run = 0;
order.forEach((c, j) => { run = Math.max(run, Math.min(1, c.p * (order.length - j))); c.holmP = +run.toFixed(4); });
for (const c of cells) {
  c.passesBar = c.est <= -PASS_ATR && c.hi < 0; c.oppositeClear = c.lo > 0; c.rulesOutClaim = c.lo > -PASS_ATR;
  c.verdict = c.passesBar && c.holmP < 0.05 ? 'validated' : c.rulesOutClaim ? 'null' : 'underpowered';
}
const alignOk = Object.values(controls.alignment).filter(a => a.pass).length >= 3;
const anyPass = cells.some(c => c.passesBar && c.holmP < 0.05), anyOpp = cells.some(c => c.oppositeClear), allRuledOut = cells.every(c => c.rulesOutClaim);
// amendment A1: a failed alignment control gates the verdict, as the prereg says: nothing but underpowered can be banked on it
const verdict = !alignOk ? 'underpowered' : anyPass && !anyOpp ? 'validated' : allRuledOut ? 'null' : 'underpowered';
L(`\nalignment control passes on ${Object.values(controls.alignment).filter(a => a.pass).length} of 4 instruments (needs 3): ${alignOk ? 'PASS' : 'FAIL - result not interpretable'}`);
L(`cells passing the bar and Holm: ${cells.filter(c => c.passesBar && c.holmP < 0.05).length}; opposite sign clear of zero: ${cells.filter(c => c.oppositeClear).length}; cells whose interval rules out -${PASS_ATR}: ${cells.filter(c => c.rulesOutClaim).length} of 4`);
L('ENTRY VERDICT: ' + verdict.toUpperCase() + (alignOk ? '' : ' (alignment control FAILED)'));

let preregCommit = null; try { preregCommit = execSync('git log --diff-filter=A --format=%h -1 -- forge/PRICED_IN_RERUN_PREREG.md', { cwd: path.join(__dirname, '..', '..') }).toString().trim(); } catch {}
fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(path.join(OUTDIR, 'results.json'), JSON.stringify({ id: 'priced-in-rerun', verdict, ranAt: new Date().toISOString(), seed: SEED, B: REPS, prereg: 'forge/PRICED_IN_RERUN_PREREG.md', preregCommit, branch: 'main (laptop)', amendment: 'A1 POST-HOC 2026-12-27 (bug audit): weekend stub bars dropped, lead-up rounded to whole bp, failed alignment control gates the verdict',
  lockbox: CUT, passBar: -PASS_ATR, meetings: meetings.length, alignmentControlPass: alignOk, controls, cells }, null, 1));
L('written analysis/output/priced-in-rerun/results.json');

#!/usr/bin/env node
/**
 * funding-stress-rerun: the registered analysis/funding_stress_study.mjs with the 2026-10-31 audit's faults fixed.
 * Design frozen in forge/FUNDING_STRESS_RERUN_PREREG.md before this was written. Changes from the registered script,
 * and nothing else:
 *   1. S2 reads FRED RPONTTLD (total overnight repo at the Fed's temporary operations) from 2021-07-28, the day the
 *      Standing Repo Facility opened, not RPONTSYD from 2018;
 *   2. S2 needs a take-up of $1.0bn or more (fixed in the prereg);
 *   3. an episode starts when more than GAP sessions have passed since the START of the previous episode;
 *   4. everything is cut at the lockbox, 2026-08-21; B = 2000; seed 20261227.
 *
 *   railway run node scripts/funding-stress-rerun/run.mjs        (needs OANDA_KEY)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { fetchD1 } from '../../js/volBacktestEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTDIR = path.join(__dirname, '..', '..', 'analysis', 'output', 'funding-stress-rerun');
const MIN_EVENTS = 20, THRESH_BP = 3, GAP = 10, H = 5, EDGE_BAR = 0.10, REPS = 2000, SEED = 20261227;
const CUT = '2026-08-21', SRF_OPEN = '2021-07-28', MIN_DRAW_BN = 1.0;

const notWeekend = d => ![0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay());   // amendment A1: fetchD1 returns weekend-dated stub bars
const POOL_FROM = '2018-04-02';   // amendment A1: controls come from the SOFR era only
const mulberry32 = a => () => { let t = (a += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = mulberry32(SEED);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const fmt = (x, dp = 3) => (x == null ? 'n/a' : `${x >= 0 ? '+' : ''}${x.toFixed(dp)}`);

async function fredCsv(id) {
  const t = await (await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, { headers: { 'User-Agent': 'Mozilla/5.0 research-client' }, signal: AbortSignal.timeout(60_000) })).text();
  return t.trim().split('\n').slice(1).map(l => { const [d, v] = l.split(','); return { date: d, value: parseFloat(v) }; })
    .filter(o => /^\d{4}-\d{2}-\d{2}$/.test(o.date) && Number.isFinite(o.value));
}

const sofrRaw = (await (await fetch(`https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2018-04-01&endDate=${CUT}`)).json())
  .refRates.map(r => ({ date: r.effectiveDate, med: +r.percentRate }))
  .filter(r => Number.isFinite(r.med) && r.date <= CUT).sort((a, b) => (a.date < b.date ? -1 : 1));
const ioer = await fredCsv('IOER'), iorb = await fredCsv('IORB'), srf = await fredCsv('RPONTTLD');
const floorMap = new Map([...ioer, ...iorb].map(o => [o.date, o.value]));
const srfMap = new Map(srf.filter(o => o.date >= SRF_OPEN && o.date <= CUT).map(o => [o.date, o.value]));

let lastF = null;
const days = sofrRaw.map(s => {
  if (floorMap.has(s.date)) lastF = floorMap.get(s.date);
  return lastF == null ? null : { date: s.date, medBp: Math.round((s.med - lastF) * 100), srf: srfMap.get(s.date) ?? null };
}).filter(Boolean);

const monthEnd = new Set();
for (let i = 0; i < days.length; i++) {
  const m = days[i].date.slice(0, 7);
  const sameMonth = j => j >= 0 && j < days.length && days[j].date.slice(0, 7) === m;
  let fromStart = 0; for (let j = i - 1; sameMonth(j); j--) fromStart++;
  let toEnd = 0; for (let j = i + 1; sameMonth(j); j++) toEnd++;
  if (fromStart < 2 || toEnd < 3) monthEnd.add(days[i].date);
}
const L = (...a) => console.log(...a);
L(`SOFR ${days[0].date} -> ${days.at(-1).date}, ${days.length} sessions; month-end window ${monthEnd.size}`);
const srfSessions = days.filter(d => d.date >= SRF_OPEN);
L(`Facility era ${SRF_OPEN} -> ${CUT}: ${srfSessions.length} sessions; any take-up ${srfSessions.filter(d => d.srf > 0).length}; take-up >= $${MIN_DRAW_BN}bn ${srfSessions.filter(d => d.srf >= MIN_DRAW_BN).length}`);

/** Change 3: de-cluster on episode STARTS. */
function episodes(pred) {
  const out = []; let lastStart = -Infinity;
  days.forEach((d, i) => { if (!pred(d, i)) return; if (i - lastStart > GAP) { out.push(d); lastStart = i; } });
  return out;
}
const SETUPS = {
  s1_median_ex_monthEnd: episodes(d => d.medBp >= THRESH_BP && !monthEnd.has(d.date)),
  s2_srf_drawn:          episodes(d => d.srf != null && d.srf >= MIN_DRAW_BN),
  mirror_monthEnd:       episodes(d => d.medBp >= THRESH_BP && monthEnd.has(d.date)),
};
for (const [k, v] of Object.entries(SETUPS)) L(`  ${k.padEnd(24)} ${v.length} episodes`);
L('  S2 episodes: ' + SETUPS.s2_srf_drawn.map(d => `${d.date} $${d.srf.toFixed(1)}bn${monthEnd.has(d.date) ? ' (month-end)' : ''}`).join(', '));
const s1Mid = SETUPS.s1_median_ex_monthEnd.filter(d => { const dd = +d.date.slice(8); return dd >= 14 && dd <= 18; }).length;
L(`  S1 episodes on the 14th-18th: ${s1Mid} of ${SETUPS.s1_median_ex_monthEnd.length}`);

const INSTR = [['SPX500', 'SPX500_USD'], ['EURUSD', 'EUR_USD'], ['USDJPY', 'USD_JPY']];
const loaded = {}, align = {};
for (const [name, sym] of INSTR) {
  const bars = (await fetchD1(sym, 5000)).filter(b => b.close > 0 && b.date <= CUT && notWeekend(b.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const tr = bars.map((b, i) => (i ? Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)) : b.high - b.low));
  const atr = tr.map((_, i) => (i >= 14 ? mean(tr.slice(i - 13, i + 1)) : null));
  const atrPct = atr.map((a, i) => { if (a == null || i < 250) return null; const w = atr.slice(i - 250, i).filter(x => x != null); return w.filter(x => x <= a).length / w.length; });
  loaded[name] = { bars, atr, atrPct, idx: new Map(bars.map((b, i) => [b.date, i])) };
  const miss = SETUPS.s2_srf_drawn.filter(d => !loaded[name].idx.has(d.date)).length;
  align[name] = { bars: bars.length, from: bars[0].date, to: bars.at(-1).date, s2EpisodesNotABarDate: miss };
  L(`  ${name}: ${bars.length} bars ${bars[0].date} -> ${bars.at(-1).date}; S2 episode dates that are not a bar date: ${miss}`);
}

const anchorOf = (Lx, date) => { let i = Lx.idx.get(date); if (i != null) return i; const after = Lx.bars.findIndex(b => b.date > date); return after > 0 ? after - 1 : -1; };
const fwdRange = (Lx, i) => { if (i < 0 || i + H >= Lx.bars.length || Lx.atr[i] == null) return null; const hi = Math.max(...Lx.bars.slice(i + 1, i + 1 + H).map(b => b.high)), lo = Math.min(...Lx.bars.slice(i + 1, i + 1 + H).map(b => b.low)); return (hi - lo) / Lx.atr[i]; };
const fwdRet = (Lx, i) => { if (i < 0 || i + H >= Lx.bars.length) return null; return (Lx.bars[i + H].close / Lx.bars[i].close - 1) * 100; };

function cell(Lx, setups, measure) {
  const rows = [];
  for (const s of setups) { const i = anchorOf(Lx, s.date); const v = measure(Lx, i); if (v == null || Lx.atrPct[i] == null) continue; rows.push({ i, v, q: Math.floor(Lx.atrPct[i] * 5), date: s.date }); }
  if (!rows.length) return { n: 0, planned: setups.length, untestable: true };
  const setupIdx = new Set(rows.map(r => r.i));
  const diffs = rows.map(r => {
    const pool = Lx.bars.map((_, i) => i).filter(i => Lx.bars[i].date >= POOL_FROM && Lx.atrPct[i] != null && Math.floor(Lx.atrPct[i] * 5) === r.q
      && !setupIdx.has(i) && !rows.some(x => Math.abs(x.i - i) <= GAP) && measure(Lx, i) != null);
    if (!pool.length) return null;
    // amendment A1: the control is the MEAN of every matched day, not one random draw, so no number depends on the seed's draw
    const c = mean(pool.map(i => measure(Lx, i)));
    return { d: r.v - c, s: r.v, c, date: r.date };
  }).filter(Boolean);
  if (diffs.length < 2) return { n: diffs.length, planned: setups.length, untestable: true };
  const boot = []; for (let k = 0; k < REPS; k++) { let s = 0; for (let i = 0; i < diffs.length; i++) s += diffs[Math.floor(rnd() * diffs.length)].d; boot.push(s / diffs.length); }
  boot.sort((a, b) => a - b);
  const half = Math.floor(diffs.length / 2);
  const h1 = mean(diffs.slice(0, half).map(x => x.d)), h2 = mean(diffs.slice(half).map(x => x.d));
  const est = mean(diffs.map(x => x.d));
  const p = Math.min(1, 2 * Math.min(boot.filter(x => x <= 0).length, boot.filter(x => x >= 0).length) / REPS);
  const lo = boot[Math.floor(REPS * 0.025)], hi = boot[Math.floor(REPS * 0.975)];
  return { n: diffs.length, planned: setups.length, setupMean: +mean(diffs.map(x => x.s)).toFixed(3), controlMean: +mean(diffs.map(x => x.c)).toFixed(3),
    diff: +est.toFixed(3), lo: +lo.toFixed(3), hi: +hi.toFixed(3), p: +p.toFixed(4), mde: +(1.43 * (hi - lo) / 2).toFixed(3),
    halves: [h1 == null ? null : +h1.toFixed(3), h2 == null ? null : +h2.toFixed(3)],
    untestable: diffs.length < MIN_EVENTS, rows: diffs.map(x => ({ date: x.date, setup: +x.s.toFixed(3), control: +x.c.toFixed(3) })) };
}

const cells = {};
for (const [sk, setups] of Object.entries(SETUPS)) {
  L(`\n${sk}  (${setups.length} episodes)`);
  for (const [name] of INSTR) {
    const r = cell(loaded[name], setups, fwdRange), d = cell(loaded[name], setups, fwdRet);
    cells[`${sk}|${name}|range`] = r; cells[`${sk}|${name}|dir`] = d;
    L(`  ${name.padEnd(7)} range n=${String(r.n).padStart(3)} ${r.n < 2 ? 'no read' : `${r.setupMean} vs ${r.controlMean} ATR  diff ${fmt(r.diff)} [${fmt(r.lo)}, ${fmt(r.hi)}]  p ${r.p}  halves ${fmt(r.halves[0])}/${fmt(r.halves[1])}${r.untestable ? `  BELOW FLOOR ${MIN_EVENTS}` : ''}`}`);
    L(`  ${''.padEnd(7)} dir   n=${String(d.n).padStart(3)} ${d.n < 2 ? 'no read' : `${fmt(d.setupMean, 2)}% vs ${fmt(d.controlMean, 2)}%  diff ${fmt(d.diff, 2)}% [${fmt(d.lo, 2)}, ${fmt(d.hi, 2)}]${d.untestable ? '  BELOW FLOOR' : ''}`}`);
  }
}

// Holm across the six scored range cells
const scored = ['s1_median_ex_monthEnd', 's2_srf_drawn'].flatMap(sk => INSTR.map(([n]) => `${sk}|${n}|range`)).filter(k => cells[k].p != null);
const order = [...scored].sort((a, b) => cells[a].p - cells[b].p); let run = 0;
order.forEach((k, j) => { run = Math.max(run, Math.min(1, cells[k].p * (order.length - j))); cells[k].holmP = +run.toFixed(4); });

L('\nTHE GATE and the verdict rule (prereg section 4), per setup');
const gate = {};
for (const sk of ['s1_median_ex_monthEnd', 's2_srf_drawn']) {
  const cs = INSTR.map(([n]) => cells[`${sk}|${n}|range`]);
  const testable = cs.filter(c => !c.untestable);
  const clears = testable.filter(c => c.diff >= EDGE_BAR && c.lo > 0);
  const holmOk = clears.some(c => c.holmP != null && c.holmP < 0.05);
  const halvesAgree = clears.length ? clears.every(c => c.halves[0] != null && c.halves[1] != null && Math.sign(c.halves[0]) === Math.sign(c.halves[1])) : null;
  const mirror = INSTR.map(([n]) => cells[`mirror_monthEnd|${n}|range`]).filter(c => c.n >= 2);
  const mirrorBigger = mirror.length && clears.length ? mean(mirror.map(c => c.diff)) >= mean(clears.map(c => c.diff)) : null;
  const pass = clears.length > 0 && holmOk && halvesAgree === true && mirrorBigger === false;
  const allBelowBar = testable.length === cs.length && cs.every(c => c.hi < EDGE_BAR);
  const verdict = testable.length === 0 ? 'underpowered' : pass ? 'validated' : allBelowBar ? 'null' : 'underpowered';
  gate[sk] = { episodes: SETUPS[sk].length, testableCells: testable.length, clears: clears.length, holmOk, halvesAgree, mirrorBigger, allIntervalsBelowBar: allBelowBar, verdict };
  L(`  ${sk}: episodes ${SETUPS[sk].length} (floor ${MIN_EVENTS}: ${testable.length ? 'met' : 'NOT met'}); cells clearing +${EDGE_BAR} with interval above zero: ${clears.length}; Holm: ${holmOk}; halves agree: ${halvesAgree ?? 'n/a'}; mirror bigger: ${mirrorBigger ?? 'n/a'}; every interval below +${EDGE_BAR}: ${allBelowBar} -> ${verdict.toUpperCase()}`);
}
const vs = Object.values(gate).map(g => g.verdict);
const verdict = vs.includes('validated') ? 'validated' : vs.every(v => v === 'null') ? 'null' : 'underpowered';
L('\nENTRY VERDICT: ' + verdict.toUpperCase());

let preregCommit = null; try { preregCommit = execSync('git log --diff-filter=A --format=%h -1 -- forge/FUNDING_STRESS_RERUN_PREREG.md', { cwd: path.join(__dirname, '..', '..') }).toString().trim(); } catch {}
const out = { id: 'funding-stress-rerun', verdict, ranAt: new Date().toISOString(), seed: SEED, B: REPS, prereg: 'forge/FUNDING_STRESS_RERUN_PREREG.md', preregCommit, branch: 'main (laptop)', amendment: 'A1 POST-HOC 2026-12-27 (bug audit): weekend stub bars dropped, control pool from 2018-04-02, control = mean of the matched pool',
  lockbox: CUT, passBar: EDGE_BAR, minEvents: MIN_EVENTS, minDrawBn: MIN_DRAW_BN, srfSeries: 'RPONTTLD', srfFrom: SRF_OPEN,
  span: { from: days[0].date, to: days.at(-1).date, sessions: days.length },
  facility: { sessions: srfSessions.length, anyTakeUp: srfSessions.filter(d => d.srf > 0).length, atOrAboveMin: srfSessions.filter(d => d.srf >= MIN_DRAW_BN).length },
  episodes: Object.fromEntries(Object.entries(SETUPS).map(([k, v]) => [k, v.map(d => ({ date: d.date, medBp: d.medBp, srfBn: d.srf, monthEnd: monthEnd.has(d.date) }))])),
  s1MidMonth: { on14to18: s1Mid, of: SETUPS.s1_median_ex_monthEnd.length },
  alignment: align, gate,
  cells: Object.entries(cells).map(([name, c]) => ({ name, n: c.n, est: c.diff ?? null, lo: c.lo ?? null, hi: c.hi ?? null, mde: c.mde ?? null, p: c.p ?? null, holmP: c.holmP ?? null,
    setupMean: c.setupMean ?? null, controlMean: c.controlMean ?? null, halves: c.halves ?? null, belowFloor: !!c.untestable, descriptive: !/^(s1|s2).*\|range$/.test(name),
    verdict: /^(s1|s2).*\|range$/.test(name) ? gate[name.split('|')[0]].verdict : 'context', rows: name.startsWith('s2') ? c.rows : undefined })) };
fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(path.join(OUTDIR, 'results.json'), JSON.stringify(out, null, 1));
L('written analysis/output/funding-stress-rerun/results.json');

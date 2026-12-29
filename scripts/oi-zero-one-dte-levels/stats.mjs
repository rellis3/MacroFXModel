// oi-zero-one-dte-levels, stage 4: the registered cells from the event rows. Date-clustered bootstrap, seed and B from the prereg.
//   node scripts/oi-zero-one-dte-levels/stats.mjs <events.jsonl> <levels.jsonl> <outDir>
import fs from 'node:fs';
import path from 'node:path';
import { benjaminiHochberg, pFromCI, chanceBaseline } from '../../js/preregStats.js';

const [evFile, lvFile, outDir] = process.argv.slice(2);
const SEED = 20261229, B = 2000, BAR = 5;
const ev = fs.readFileSync(evFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pct = (xs, q) => { const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };

// a cell: outcome(e) -> 1 held, 0 broke, null not scored; isReal / isCtl pick the two arms. Rates are pooled over lines; the bootstrap resamples DATES.
function cell(name, rows, isReal, isCtl, outcome, { mean = false } = {}) {
  const by = new Map();
  for (const e of rows) { const arm = isReal(e) ? 0 : isCtl(e) ? 1 : -1; if (arm < 0) continue; const y = outcome(e); if (y == null) continue;
    const d = by.get(e.date) || by.set(e.date, [0, 0, 0, 0]).get(e.date); d[arm * 2] += y; d[arm * 2 + 1] += 1; }
  const dates = [...by.keys()].sort(), D = dates.map(d => by.get(d));
  const est = idx => { let a = 0, an = 0, b = 0, bn = 0; for (const i of idx) { const d = D[i]; a += d[0]; an += d[1]; b += d[2]; bn += d[3]; } return an && bn ? [a / an, b / bn, an, bn] : null; };
  const all = est(D.map((_, i) => i)); if (!all) return { name, n: 0 };
  const k = mean ? 1 : 100, E = (all[0] - all[1]) * k;
  const r = rng(SEED), bs = [];
  for (let b = 0; b < B; b++) { const idx = D.map(() => Math.floor(r() * D.length)), x = est(idx); if (x) bs.push((x[0] - x[1]) * k); }
  const lo = pct(bs, 0.025), hi = pct(bs, 0.975), se = Math.sqrt(bs.reduce((s, v) => s + (v - E) ** 2, 0) / bs.length);
  const mid = dates[Math.floor(dates.length / 2)];
  const half = f => { const x = est(D.map((_, i) => i).filter(i => f(dates[i]))); return x ? +((x[0] - x[1]) * k).toFixed(3) : null; };
  return { name, real: +(all[0] * k).toFixed(3), ctl: +(all[1] * k).toFixed(3), E: +E.toFixed(3), lo: +lo.toFixed(3), hi: +hi.toFixed(3), se: +se.toFixed(3), mde80: +(2.8 * se).toFixed(3),
    nReal: all[2], nCtl: all[3], dates: dates.length, half1: half(d => d < mid), half2: half(d => d >= mid), p: pFromCI({ est: E, lo, hi }) };
}
const hb = e => (e.first === 'H' ? 1 : e.first === 'B' ? 0 : null);
const main = ev.filter(e => e.set === 'main'), real = e => e.kind === 'real', plc = e => e.kind === 'placebo';

const H1 = cell('H1 pooled: 0-1 day sites, first touch', main, real, plc, hb);
const control = cell('control: placebo lines vs their own shifted lines', main, plc, e => e.kind === 'placebo2', hb);
const gate = { bar: H1.E >= BAR, ciClear: H1.lo > 0, half1: H1.half1 > 0, half2: H1.half2 > 0 };
const controlOK = Math.abs(control.E) <= 2;
const verdict = !controlOK ? 'UNREADABLE (control outside +/-2pp)' : (gate.bar && gate.ciClear && gate.half1 && gate.half2) ? 'VALIDATED (in sample)' : (H1.lo > -BAR && H1.hi < BAR) ? 'NULL' : 'UNDERPOWERED';
const mirror = H1.E <= -BAR && H1.hi < 0 && H1.half1 < 0 && H1.half2 < 0;

const desc = [];
for (const t of ['cw', 'pw', 'big', 'mp']) desc.push(cell(`type ${t}`, main.filter(e => e.types.includes(t)), real, plc, hb));
desc.push(cell('0-day legs only', ev.filter(e => e.set === 'd0'), real, plc, hb));
desc.push(cell('1-day legs only', ev.filter(e => e.set === 'd1'), real, plc, hb));
desc.push(cell('0-day only, first touch BEFORE the expiry stops', ev.filter(e => e.set === 'd0' && e.beforeCut === true), real, plc, hb));
desc.push(cell('0-day only, first touch AFTER the expiry stops', ev.filter(e => e.set === 'd0' && e.beforeCut === false), real, plc, hb));
for (const c of ['fx', 'gold', 'index']) desc.push(cell(`class ${c}`, main.filter(e => e.cls === c), real, plc, hb));
for (const g of ['long', 'short']) desc.push(cell(`core gamma ${g} at the capture`, main.filter(e => e.gamma === g), real, plc, hb));
// touch 2 and later: every resolved later touch is one observation
const laterRows = []; for (const e of main) for (const ch of e.seq.slice(1)) if (ch === 'H' || ch === 'B') laterRows.push({ ...e, first: ch });
desc.push(cell('touch 2 and later', laterRows, real, plc, hb));
desc.push(cell('no 50-contract floor', ev.filter(e => e.set === 'floor0'), real, plc, hb));
desc.push(cell('200-contract floor', ev.filter(e => e.set === 'floor200'), real, plc, hb));
const dwell = cell('time beside the line: share of M1 closes within 0.10 sigma (percentage points; less = avoided)', main, real, plc, e => (e.nearShare == null ? null : e.nearShare * 100), { mean: true });
const dwellCtl = cell('time beside the line, control (placebo vs its shifted lines)', main, plc, e => e.kind === 'placebo2', e => (e.nearShare == null ? null : e.nearShare * 100), { mean: true });
const ps = desc.map(c => (Number.isFinite(c.p) ? c.p : 1)), bh = benjaminiHochberg(ps, 0.10);
desc.forEach((c, i) => { c.bh = !!bh.rejected[i]; });

// counts: what was dropped, never silently
const count = rows => { const c = { lines: rows.length, neverTouched: 0, held: 0, broke: 0, chop: 0, open: 0 }; for (const e of rows) { if (!e.first) c.neverTouched++; else if (e.first === 'H') c.held++; else if (e.first === 'B') c.broke++; else if (e.first === '?') c.chop++; else c.open++; } return c; };
const lv = fs.readFileSync(lvFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const word = verdict.startsWith('VALIDATED') ? 'validated' : verdict === 'NULL' ? 'null' : 'underpowered';
const res = { id: 'oi-zero-one-dte-levels', slug: 'oi-zero-one-dte-levels', verdict: word, verdictText: verdict, ranAt: new Date().toISOString(), seed: SEED, B, bar: BAR,
  prereg: 'forge/OI_ZERO_ONE_DTE_LEVELS_PREREG.md', preregCommit: '3a79a1da', branch: 'claude/practical-curie-12zdcl',
  cells: [{ name: H1.name, n: H1.nReal, nControl: H1.nCtl, est: H1.E, lo: H1.lo, hi: H1.hi, mde: H1.mde80, bar: BAR, p: H1.p, verdict: word, unit: 'percentage points of hold rate' }],
  gate, mirror, controlOK, H1, control, desc, dwell, dwellCtl,
  counts: { real: count(main.filter(real)), placebo: count(main.filter(plc)), placebo2: count(main.filter(e => e.kind === 'placebo2')) },
  sample: { marketDaysWithBook: lv.length, marketDaysWithMainSite: lv.filter(r => r.sets.main.length).length, marketDaysScored: new Set(main.map(e => e.date + e.sk)).size,
    dates: [...new Set(main.map(e => e.date))].sort().length, first: main.map(e => e.date).sort()[0], last: main.map(e => e.date).sort().at(-1),
    byMarket: Object.fromEntries([...new Set(main.map(e => e.sk))].map(s => [s, new Set(main.filter(e => e.sk === s).map(e => e.date)).size])) },
  chance: chanceBaseline({ tests: desc.length, passes: desc.filter(c => c.p < 0.05).length }) };
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(res, null, 1));
const row = c => `${c.name.padEnd(64)} real ${String(c.real).padStart(6)} ctl ${String(c.ctl).padStart(6)}  E ${String(c.E).padStart(7)} [${c.lo}, ${c.hi}]  halves ${c.half1} / ${c.half2}  n ${c.nReal} / ${c.nCtl}  dates ${c.dates}${c.bh ? '  BH' : ''}`;
console.log('VERDICT', verdict, JSON.stringify(gate), 'mirror', mirror, '\n' + row(H1), `SE ${H1.se} MDE ${H1.mde80}`, '\n' + row(control), '\n');
for (const c of desc) if (c.n !== 0) console.log(row(c));
console.log(row(dwell)); console.log(row(dwellCtl));
console.log(JSON.stringify(res.counts), JSON.stringify(res.sample));

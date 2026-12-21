/**
 * vol-line-cellscan (owner 2026-12-21: "use everything we have and infer where it pays"). EXPLORATORY.
 * Every combination of line x London time block x weekday x vol regime x what the reading says (each dim may be '*'),
 * three trades per cell: follow the p0 arrow, always through (travel direction), always back. Entry = close of the
 * touch's 5-min bar, exit = close 4 hours later (or the session's last bar), cost = PAIR_COST_PCT round trip once.
 * Return in day-ranges (hl_p50). Regime = today's hl_p50 against the market's trailing 250-day median (past only):
 * low < 0.85, high > 1.15. DISCOVERY on dates < 2023-11-01: a cell+trade passes if n >= 150, net > 0, and it survives
 * Benjamini-Hochberg q = 0.10 over every cell+trade tried (day-clustered t). CONFIRM on dates >= 2023-11-01, never seen
 * by the search: net > 0 with a one-sided day-clustered t > 1.65. Only confirmed cells are findings, and they are
 * exploratory until forward-tested.
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { PAIR_COST_PCT, DEFAULT_COST_PCT } from '../../js/perLineStrategy.js';
try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SURF = path.join(ROOT, 'analysis/output/vol-term-structure-surface');
const SRCS = [path.join(SURF, 'replay_levels'), path.join(process.env.LOCALAPPDATA || '', 'MacroFXModel', 'replay_levels_slim')];
const OUT = path.join(ROOT, 'analysis/output/vol-line-cellscan/broad');
const CLASS = m => ['NQ','SPX500','DE30','UK100','DOW','US2000'].includes(m) ? 'index' : ['GOLD','SILVER','COPPER','WTI','BRENT','PLATINUM','PALLADIUM'].includes(m) ? 'commodity' : 'fx';
const cost = m => PAIR_COST_PCT[m.toLowerCase()] ?? DEFAULT_COST_PCT[CLASS(m)];
const SPLIT = '2023-11-01', H = 48;
const BLK = h => h < 6 ? 'asia' : h < 9 ? 'ldn_open' : h < 12 ? 'ldn_am' : h < 15 ? 'ldn_pm' : h < 18 ? 'ny' : 'late';
const DOW = ['sun','mon','tue','wed','thu','fri','sat'];
const seen = new Map();
for (const d of SRCS) { if (!fs.existsSync(d)) continue; for (const f of fs.readdirSync(d).filter(x => /^[A-Z0-9]+_20\d\d\.json$/.test(x))) if (!seen.has(f)) seen.set(f, path.join(d, f)); }
const byMk = {}; for (const [f, p] of seen) (byMk[f.split('_')[0]] ??= []).push(p);
const rows = [];
for (const [MK, fl] of Object.entries(byMk)) {
  const c0 = cost(MK), hist = [];
  const days = []; for (const p of fl.sort()) { const J = JSON.parse(fs.readFileSync(p)); for (const [date, d] of Object.entries(J.days)) days.push([date, d]); }
  days.sort((a, b) => a[0] < b[0] ? -1 : 1);
  for (const [date, d] of days) {
    const u = d.lines?.hl_p50; if (!(u > 0) || !Array.isArray(d.c)) continue;
    const past = hist.slice(-250).sort((a, b) => a - b), med = past.length >= 60 ? past[past.length >> 1] : null; hist.push(u);
    const reg = med == null ? null : u / med < 0.85 ? 'low' : u / med > 1.15 ? 'high' : 'mid';
    if (!reg) continue;
    let last = d.c.length - 1; while (last >= 0 && d.c[last] == null) last--;
    const dow = DOW[new Date(date + 'T12:00:00Z').getUTCDay()];
    for (const e of d.ev || []) {
      if (e.kind !== 'level' || !Array.isArray(e.p0)) continue;
      let b = Math.floor(e.t / 5); while (b <= last && d.c[b] == null) b++; if (b >= last) continue;
      let x = Math.min(b + H, last); while (x > b && d.c[x] == null) x--;
      const up = e.thr > e.lv ? 1 : -1, mv = (d.c[x] - d.c[b]) / 1000 * up;          // move in the through direction, % of open
      const lean = (e.p0[0] - e.p0[1]) / 10;
      const read = lean >= 10 ? 'thr10' : lean <= -10 ? 'rej10' : 'close';
      const arrow = lean > 0 ? 1 : lean < 0 ? -1 : 0;
      rows.push({ date, h2: date >= SPLIT, line: e.line, blk: BLK(Math.floor(e.t / 60)), dow, reg, read,
        thr: (mv - c0) / u, back: (-mv - c0) / u, arr: arrow ? (arrow * mv - c0) / u : null });
    }
  }
}
const DIMS = ["line","reg"]; const KEEP = new Set(["PL90","PL75","C-90","PH90","PH75","C+90"]);
const stat = (rs, k) => { const by = {}; let n = 0, s = 0;
  for (const r of rs) { const v = r[k]; if (v == null) continue; (by[r.date] ??= [0, 0]); by[r.date][0] += v; by[r.date][1]++; n++; s += v; }
  if (n < 2) return { n, m: null, t: null };
  const m = s / n, D = Object.values(by); let ss = 0; for (const [a, c] of D) ss += (a - c * m) ** 2;
  const se = Math.sqrt(ss) / n; return { n, m, t: se > 0 ? m / se : null, days: D.length }; };
const cells = new Map();
for (const r of rows) {
  if (!KEEP.has(r.line)) continue; for (let mask = 1; mask < 4; mask += 2) { const key = DIMS.map((k, i) => mask & (1 << i) ? r[k] : '*').join('|');
    const c = cells.get(key) || { a: [], b: [] }; (r.h2 ? c.b : c.a).push(r); cells.set(key, c); }
}
const tests = [];
for (const [key, c] of cells) for (const k of ['arr', 'thr', 'back']) {
  const s1 = stat(c.a, k); if (s1.n < 150 || s1.t == null) continue;
  const p = 0.5 * Math.exp(-0.717 * Math.abs(s1.t) - 0.416 * s1.t * s1.t);   // two-sided normal approx
  tests.push({ key, k, s1, p: Math.min(1, 2 * p) });
}
tests.sort((a, b) => a.p - b.p); const m = tests.length; let cut = -1;
tests.forEach((t, i) => { if (t.p <= 0.10 * (i + 1) / m) cut = i; });
const disc = tests.filter(t => t.k === 'back');
const out = disc.map(t => { const s2 = stat(cells.get(t.key).b, t.k); return { cell: t.key, trade: t.k, h1: { n: t.s1.n, net: +t.s1.m.toFixed(4), t: +t.s1.t.toFixed(2) },
  h2: { n: s2.n, net: s2.m == null ? null : +s2.m.toFixed(4), t: s2.t == null ? null : +s2.t.toFixed(2) }, confirmed: s2.m > 0 && s2.t > 1.65 }; });
const neg = tests.slice(0, cut + 1).filter(t => t.s1.m <= 0).length;
const all = stat(rows, 'thr'), arrAll = stat(rows, 'arr');
const res = { built: new Date().toISOString(), touches: rows.length, cells: cells.size, tests: m, bh_pass_h1: cut + 1, bh_pass_positive: disc.length, bh_pass_negative: neg,
  confirmed: out.filter(x => x.confirmed).length, baseline: { always_through_net: +all.m.toFixed(4), arrow_net: +arrAll.m.toFixed(4) }, discovered: out };
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify({ ...res, discovered: undefined })); for (const x of out) console.log(x.confirmed ? 'CONFIRMED' : 'failed   ', x.trade.padEnd(5), x.cell.padEnd(40), JSON.stringify(x.h1), JSON.stringify(x.h2));

// swing-retrace-m1: the engine's clustered fib levels for every London session, from production's own function
// (js/levelSources.js swingFibLevels), with the conventions of scripts/levels/build_registry.mjs: dailyBars = the last 80
// New-York-close daily bars that closed before 00:00 London; 15-minute bars = the previous 6 calendar days.
// The only change: minConfluence 1, so every cluster comes out WITH its count. Production keeps count >= 2.
// Output ~/research_cache/swing_retrace_m1/levels/<SYM>.csv: date,source,conf,hits,price
import fs from 'fs'; import os from 'os';
import { swingFibLevels } from '../../js/levelSources.js';
import { pipSize } from '../../js/instrumentRegistry.js';
const DIR = `${os.homedir()}/research_cache/swing_retrace_m1`; fs.mkdirSync(`${DIR}/levels`, { recursive: true });
const lb = (a, x) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo; };
const bar = ([time, open, high, low, close]) => ({ time, open, high, low, close });
for (const f of (process.argv.length > 2 ? process.argv.slice(2).map(s => s + '.json') : fs.readdirSync(`${DIR}/js`))) {
  const J = JSON.parse(fs.readFileSync(`${DIR}/js/${f}`, 'utf8')), sym = J.sym;
  let pip; try { pip = pipSize(sym); } catch { pip = sym.endsWith('JPY') ? 0.01 : 0.0001; }
  const dEnd = J.d1.map(b => b[0]), mT = J.m15.map(b => b[0]), out = ['date,source,conf,hits,price'];
  let n = 0;
  for (const [date, mid] of J.sessions) {
    const k = lb(dEnd, mid + 1); if (k < 60) continue;
    const dailyBars = J.d1.slice(Math.max(0, k - 80), k).map(b => bar([b[0] - 1, b[1], b[2], b[3], b[4]]));
    const i0 = lb(mT, mid - 6 * 86400), i1 = lb(mT, mid); if (i1 - i0 < 40) continue;
    const a = swingFibLevels({ dailyBars, pipSize: pip, params: { minConfluence: 1 } });
    const b = swingFibLevels({ dailyBars: J.m15.slice(i0, i1).map(bar), pipSize: pip, params: { lookbackDays: 6, strength: 3, clusterPips: 8, minConfluence: 1 } });
    for (const [src, L] of [['swing_fib', a], ['fib15', b]]) for (const x of L) out.push(`${date},${src},${x.meta.confluence},${x.meta.hits},${+x.price.toFixed(9)}`);
    n++;
  }
  fs.writeFileSync(`${DIR}/levels/${sym}.csv`, out.join('\n'));
  console.log(sym, 'pip', pip, 'sessions', n, 'rows', out.length - 1);
}

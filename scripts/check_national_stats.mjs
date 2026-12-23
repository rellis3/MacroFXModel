// scripts/check_national_stats.mjs: read every series of js/core/nationalStats.js live and compare it with the FRED series it replaces over their common dates.
//   node scripts/check_national_stats.mjs [folder with <FRED id>.csv files] [common dates since, 2010] [key pattern]     (without a file the comparison is skipped; get one with
//   curl -o <id>.csv "https://fred.stlouisfed.org/graph/fredgraph.csv?id=<id>")
// A monthly index standing in for a quarterly y/y is averaged into quarters first, then taken as y/y: that is how the old series was made.
// Read only: no key, no write.
import { readFileSync, existsSync } from 'node:fs';
import { SPECS, fetchSeries } from '../js/core/nationalStats.js';
const dir = process.argv[2] ?? null, SINCE = process.argv[3] ?? '2010';
const fred = id => { const p = `${dir}/${id}.csv`; if (!dir || !id || !existsSync(p)) return null;
  return new Map(readFileSync(p, 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(c => c[1] !== '' && c[1] !== '.').map(c => [c[0], +c[1]])); };
const back = (d, n) => { const k = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 - n; return `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}-01`; };
const yoy = m => new Map([...m].filter(([d]) => m.has(back(d, 12))).map(([d, v]) => [d, (v / m.get(back(d, 12)) - 1) * 100]));
const quarters = m => { const q = new Map(); for (const [d] of m) if (/-(01|04|07|10)-/.test(d)) { const xs = [0, -1, -2].map(k => m.get(back(d, k))); if (xs.every(Number.isFinite)) q.set(d, (xs[0] + xs[1] + xs[2]) / 3); } return q; };
const only = process.argv[4] ? new RegExp(process.argv[4]) : null;   // a pattern on the series key
for (const [key, s] of Object.entries(SPECS).filter(([k]) => !only || only.test(k))) {
  try {
    const r = await fetchSeries(key), last = r.points.at(-1); let m = new Map(r.points.map(p => [p.date, p.value]));
    if (s.was) m = quarters(m); if (s.isIndex) m = yoy(m);
    let old = fred(s.replaces), cmp = s.replaces ? 'no FRED file' : 'nothing replaced';
    if (old) {
      if (/661S$/.test(s.replaces)) old = yoy(old);
      const d = [...old].filter(([k]) => m.has(k) && k >= SINCE).map(([k, v]) => ({ k, v, w: m.get(k), e: Math.abs(m.get(k) - v) })), w = d.reduce((a, x) => (x.e > (a?.e ?? -1) ? x : a), null);
      const med = d.map(x => x.e).sort((a, b) => a - b)[Math.floor(d.length / 2)], at3 = d.slice(-3).map(x => `${x.k.slice(0, 7)} ${x.v.toFixed(2)}/${x.w.toFixed(2)}`).join(' ');
      cmp = `old ${s.replaces} to ${[...old.keys()].at(-1)}; common ${d.length}; largest ${w?.e.toFixed(3)} (${w?.k}: ${w?.v.toFixed(2)} vs ${w?.w.toFixed(2)}), median ${med?.toFixed(3)}; last ${at3}`;
    }
    console.log(`${key} | ${r.label} | n ${r.points.length} from ${r.points[0].date} | newest ${last.date} = ${last.value} | ${cmp}`);
  } catch (e) { console.log(`${key} | FAILED | ${e.message}`); }
}

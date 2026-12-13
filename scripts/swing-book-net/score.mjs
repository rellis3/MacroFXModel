// swing-book-net-bench (forge/SWING_BOOK_NET_BENCH_PREREG.md): scores replay trade lists net of costs against a long hold and a random side.
// node scripts/swing-book-net/score.mjs <dataDir> <trades2010.json> <trades2023.json>
import fs from 'node:fs';
import { load } from '../swing-book-replay/load.mjs';
import { boot, rng } from '../swing-noise-stop/noise.mjs';
const [DIR, T1, T2] = process.argv.slice(2);
// FIN (amendment A1, cost sensitivity): CFD financing markup a year on notional (e.g. 0.0109), charged on trade and long hold alike.
const FIN = +(process.env.FIN ?? 0), OUTFILE = process.env.OUTFILE ?? 'analysis/output/swing-book-net-bench/results.json';
const { bars } = load(DIR);
const closeOn = {}; for (const [k, v] of Object.entries(bars)) closeOn[k] = new Map(v.map(b => [b.date, b.c]));
const COSTS = [0.03, 0.06], CLASSES = ['fx', 'metals', 'energy', 'indices'];
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
function score(file) {
  const tr = JSON.parse(fs.readFileSync(file)).filter(t => Number.isFinite(t.pnlSigma) && t.sigmaPct > 0);
  const rows = tr.map(t => { const c = closeOn[t.sym]?.get(t.exitDate); const longSig = Number.isFinite(c) ? (c / t.entry - 1) * 100 / t.sigmaPct : null;
    const days = (Date.parse(t.exitDate + 'T12:00:00Z') - Date.parse(t.entryDate + 'T12:00:00Z')) / 864e5 + 1;   // entry midnight -> the exit bar's closing midnight
    const fin = FIN * 100 * days / 365 / t.sigmaPct;                                                                  // % of notional in entry sigma
    return { date: t.entryDate, cls: t.cls, watch: !!t.watch, trade: t.pnlSigma - fin, long: longSig === null ? null : longSig - fin, fin, side: t.side, exitWhy: t.exitWhy }; }).filter(r => r.long !== null);
  const classes = [...new Set(rows.map(r => r.cls))];
  const out = {};
  for (const cls of classes) {
    const R = rows.filter(r => r.cls === cls); out[cls] = { n: R.length, watch: R.some(r => r.watch), finSigmaPerTrade: +(R.reduce((a, r) => a + r.fin, 0) / R.length).toFixed(3), costs: {} };
    for (const cost of COSTS) {
      const net = boot(R, ix => mean(ix.map(i => R[i].trade - cost)));
      const lng = boot(R, ix => mean(ix.map(i => R[i].long - cost)));
      const d = boot(R, ix => mean(ix.map(i => R[i].trade - R[i].long)));
      const u = rng(20261211); let ge = 0; const draws = [];
      for (let b = 0; b < 2000; b++) { const m = mean(R.map(r => (u() < 0.5 ? 1 : -1) * r.long - cost)); draws.push(m); if (m >= net.est) ge++; }
      draws.sort((a, b) => a - b);
      const f = x => ({ est: +x.est.toFixed(3), lo: +x.lo.toFixed(3), hi: +x.hi.toFixed(3) });
      const v = (net.lo > 0 && d.lo > 0 && ge / 2000 < 0.05) ? 'HOLDS' : (net.hi < 0.05 || d.hi < 0) ? 'NULL' : 'UNDERPOWERED';
      out[cls].costs[cost] = { net: f(net), hit: +(R.filter(r => r.trade - cost > 0).length / R.length).toFixed(2), longHold: f(lng), vsLong: f(d),
        randomSide: { mean: +mean(draws).toFixed(3), p95: +draws[Math.floor(0.95 * draws.length)].toFixed(3), p: +(ge / 2000).toFixed(4) }, verdict: v };
    }
  }
  return out;
}
const res = { prereg: 'forge/SWING_BOOK_NET_BENCH_PREREG.md', financingMarkup: FIN, '2010-19': score(T1), '2023-26': score(T2) };
fs.mkdirSync('analysis/output/swing-book-net-bench', { recursive: true });
fs.writeFileSync(OUTFILE, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));

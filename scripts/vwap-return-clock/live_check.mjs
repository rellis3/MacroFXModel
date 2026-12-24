// The live engine (js/core/vwapReturn.js) on ten years of the feed it runs on: OANDA CFD bars, 5 minutes, tick volume, UTC day.
//   python scripts/vwap-return-clock/live_bars.py ; node scripts/vwap-return-clock/live_check.mjs [GOLD NQ EURUSD]
// Fits the parameters on 2016-2020, then compares forecast and observed on 2021 to 2026-08-21, sampled every half hour whenever price is at least
// 1 sigma from VWAP (which is when the page shows the number). RULE, fixed before the run: a market is shown only if |forecast - observed| <= 3 points
// at every horizon. Descriptive: it carries the registered futures result over to the live feed, it is not a second test.
import fs from 'node:fs';
import * as R from '../../js/core/vwapReturn.js';
import { computeSessionVwap } from '../../js/vwapReversionEngine.js';
import { sessionRmsFromVwap } from '../../js/vwapFixedSigmaEngine.js';
const OUT = 'analysis/output/vwap-return-clock', DAY = 86400, PRIOR = 17, median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
function nm(f, x0, step, it = 400) {           // Nelder-Mead
  let S = [x0, ...x0.map((_, i) => x0.map((v, j) => v + (i === j ? step[i] : 0)))].map(x => ({ x, y: f(x) }));
  for (let k = 0; k < it; k++) {
    S.sort((a, b) => a.y - b.y); const w = S.at(-1), c = x0.map((_, j) => S.slice(0, -1).reduce((s, p) => s + p.x[j], 0) / x0.length), at = t => { const x = c.map((v, j) => v + t * (w.x[j] - v)); return { x, y: f(x) }; };
    if (Math.abs(S[0].y - w.y) < 1e-8) break;
    const r = at(-1); if (r.y < S[0].y) { const e = at(-2); S[S.length - 1] = e.y < r.y ? e : r; } else if (r.y < S.at(-2).y) S[S.length - 1] = r;
    else { const q = at(0.5); if (q.y < w.y) S[S.length - 1] = q; else S = S.map((p, i) => (i ? (x => ({ x, y: f(x) }))(p.x.map((v, j) => S[0].x[j] + 0.5 * (v - S[0].x[j]))) : p)); }
  }
  return S.sort((a, b) => a.y - b.y)[0].x;
}
const report = {};
for (const key of process.argv.slice(2).length ? process.argv.slice(2) : ['GOLD', 'NQ', 'EURUSD']) {
  const raw = fs.readFileSync(`${OUT}/live_${key}.bin`), a = new Float64Array(raw.buffer, raw.byteOffset, raw.length / 8), by = new Map();
  for (let i = 0; i < a.length; i += 6) { const d = a[i] - (a[i] % DAY); if (!by.has(d)) by.set(d, []); by.get(d).push({ time: a[i], open: a[i + 1], high: a[i + 2], low: a[i + 3], close: a[i + 4], volume: a[i + 5] }); }
  const days = [...by].map(([dayStart, bars]) => ({ dayStart, bars })).filter(d => d.bars.length >= 200);
  for (const d of days) { d.vwap = computeSessionVwap(d.bars).vwap; d.rms = sessionRmsFromVwap(d.bars, d.vwap); }
  const rows = [];
  for (let i = PRIOR; i < days.length; i++) {
    const d = days[i], prior = days.slice(i - PRIOR, i), prof = R.profile(prior), sigma = median(prior.map(x => x.rms)), yr = new Date(d.dayStart * 1000).getUTCFullYear();
    const touch = d.bars.map((b, j) => j > 0 && ((b.low <= d.vwap[j - 1] && b.high >= d.vwap[j - 1]) || Math.sign(b.close - d.vwap[j]) !== Math.sign(d.bars[j - 1].close - d.vwap[j - 1])));
    const cr = [0]; d.bars.forEach((b, j) => cr.push(cr[j] + Math.log(b.close / (j ? d.bars[j - 1].close : b.open)) ** 2));
    for (let j = 11; j < d.bars.length; j++) {
      const t = d.bars[j].time - d.dayStart + R.SLOT; if (t % 1800 || t < 3600 || t > 20 * 3600) continue;
      const z = Math.abs(d.bars[j].close - d.vwap[j]) / sigma; if (z < 1) continue;
      const f = R.features(prof, d.bars.slice(0, j + 1), d.dayStart); if (!f) continue;
      let h = j + 1; while (h < d.bars.length && !touch[h]) h++;
      const back = h < d.bars.length ? d.bars[h].time - d.bars[j].time : Infinity;                       // minutes to the end of the touching bar
      const rv = R.HORIZONS.map(T => { let e = j; while (e + 1 < d.bars.length && d.bars[e + 1].time - d.bars[j].time <= T * 60) e++; return cr[e + 1] - cr[j + 1]; });
      rows.push({ yr, z, f, y: R.HORIZONS.map(T => (t + T * 60 > R.END ? null : back <= T * 60 ? 1 : 0)), rv, hour: t / 3600 });
    }
  }
  const tr = rows.filter(r => r.yr <= 2020), te = rows.filter(r => r.yr > 2020);
  const P = v => ({ a: v[0], b: v[1], half: Math.exp(v[2]), c: v[3], s: 1 });
  const ql = v => { let s = 0, n = 0; const p = P(v); for (const r of tr) { let q = 0, j = 0; R.HORIZONS.forEach((T, i) => { for (; j < T * 60 / R.SLOT && j < r.f.vr.length; j++) q += r.f.vr[j] * Math.exp(p.c + p.a * r.f.lvl + p.b * (r.f.loc - r.f.lvl) * 0.5 ** ((j + 1) * 5 / p.half)); if (r.y[i] != null && r.rv[i] > 0 && q > 0) { const u = r.rv[i] / q; s += u - Math.log(u) - 1; n++; } }); } return s / n; };
  const v = nm(ql, [0.7, 0.5, Math.log(60), 0], [0.2, 0.3, 0.7, 0.2]);
  const ll = ([ls]) => { let s = 0, n = 0; const p = { ...P(v), s: Math.exp(ls) }; for (const r of tr) { const o = R.oddsOf(r.f, p); R.HORIZONS.forEach((T, i) => { if (r.y[i] != null && o[T] != null) { const q = Math.min(1 - 1e-4, Math.max(1e-4, o[T])); s -= Math.log(r.y[i] ? q : 1 - q); n++; } }); } return s / n; };
  const p = { ...P(v), s: Math.exp(nm(ll, [0], [0.2])[0]) }; for (const k of Object.keys(p)) p[k] = +p[k].toFixed(4);
  const table = (rs, name) => R.HORIZONS.map((T, i) => { const u = rs.map(r => [R.oddsOf(r.f, p)[T], r.y[i]]).filter(x => x[0] != null && x[1] != null); return { T, n: u.length, forecast: +(u.reduce((s, x) => s + x[0], 0) / u.length).toFixed(4), observed: +(u.reduce((s, x) => s + x[1], 0) / u.length).toFixed(4) }; });
  const T = table(te), err = Math.max(...T.map(x => Math.abs(x.forecast - x.observed)));
  const base = R.HORIZONS.map((_, i) => { const u = tr.filter(r => r.y[i] != null); return u.reduce((s, r) => s + r.y[i], 0) / u.length; });
  let e1 = 0, e0 = 0; const rel = Array.from({ length: 10 }, () => [0, 0, 0]);
  for (const r of te) { const o = R.oddsOf(r.f, p); R.HORIZONS.forEach((H, i) => { if (r.y[i] == null || o[H] == null) return; e1 += (o[H] - r.y[i]) ** 2; e0 += (base[i] - r.y[i]) ** 2; const b = rel[Math.min(9, Math.floor(o[H] * 10))]; b[0]++; b[1] += o[H]; b[2] += r.y[i]; }); }
  report[key] = { params: p, days: days.length, nTrain: tr.length, nTest: te.length, test: T, maxError: +err.toFixed(4), shown: err <= 0.03, skillVsBase: +(1 - e1 / e0).toFixed(4),
    deep: table(te.filter(r => r.z >= 2)), ny: table(te.filter(r => r.hour >= 13)), london: table(te.filter(r => r.hour >= 7 && r.hour < 13)), asia: table(te.filter(r => r.hour < 7)), reliability: rel.filter(x => x[0] > 50).map(x => [+(x[1] / x[0]).toFixed(3), +(x[2] / x[0]).toFixed(3), x[0]]) };
  const s = t => t.map(x => `${x.T}m ${(100 * x.forecast).toFixed(1)}/${(100 * x.observed).toFixed(1)}`).join('  ');
  console.log(`${key} days ${days.length} test ${te.length} params ${JSON.stringify(p)}\n  forecast/observed  ${s(T)}  max error ${(100 * err).toFixed(1)}  SHOWN ${err <= 0.03}  skill ${report[key].skillVsBase}`);
  for (const k of ['deep', 'asia', 'london', 'ny']) console.log(`  ${k.padEnd(7)}${s(report[key][k])}`); console.log('  reliability', JSON.stringify(report[key].reliability));
}
fs.writeFileSync(`${OUT}/live_check.json`, JSON.stringify(report, null, 1));

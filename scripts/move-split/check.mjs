// scripts/move-split/check.mjs <history.json from export.py>: does the daily split (js/core/moveSplit.js) account for moves on days it was not fitted on? Exploratory check of a description,
// not a forecast: the drivers are the SAME day's. The links come from the 63 sessions before each day; the move and the drivers run from 00:00 to 22:00 London.
// PASS MARK, set before the first run: on 2019-2026 a market is split only when it accounts for 25% or more of the daily variance in BOTH halves, the sign is right on 80% or more of clear days
// (half a usual day or more), and the previous day's drivers account for under 5%. A driver is named only when leaving it out costs 1 point or more.
import fs from 'node:fs';
import { inputsOf, linksFor, splitDay, driversOf } from '../../js/core/moveSplit.js';
import { changes, FX } from '../../js/core/stateHorizon.js';
const H = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), pr = Object.fromEntries(Object.entries(H.mk).map(([k, v]) => [k, v.map(([date, , value]) => ({ date, value }))])), I = inputsOf(pr, H.y2);
const day = Object.fromEntries(Object.entries(H.mk).map(([k, v]) => [k, new Map(v.filter(x => x[1]).map(([d, o, c]) => [d, Math.log(c / o)]))])); day.US2Y = new Map(Object.entries(H.y2day));
const ids = Object.keys(H.mk), cal = [...day.EURUSD.keys()].filter(d => d >= '2019-01-01').sort(), out = {};
const r2 = a => 1 - a.reduce((s, x) => s + (x.t - x.e) ** 2, 0) / a.reduce((s, x) => s + x.t ** 2, 0), rd = v => Math.round(v * 1000) / 1000;
for (const id of ids) {
  const all = [], plac = [], drop = Object.fromEntries(driversOf(id).map(d => [d, []])), prev = {};
  cal.forEach((d, i) => {
    const L = linksFor(id, I, d); if (!L) return; const mv = k => day[k]?.get(d), S = splitDay(id, L, mv); if (!S || S.missing.length) return;
    all.push({ d, t: S.units, e: S.units - S.rest / 100 / L.sd[id] });
    const p = cal[i - 1]; if (p) { const Z = splitDay(id, L, k => (k === id ? mv(k) : day[k]?.get(p))); if (Z && !Z.missing.length) plac.push({ t: Z.units, e: Z.units - Z.rest / 100 / L.sd[id] }); }
    for (const k of driversOf(id)) { const M = linksFor(id, I, d, [k]), Y = M && splitDay(id, M, mv, [k]); if (Y) drop[k].push({ t: Y.units, e: Y.units - Y.rest / 100 / M.sd[id] }); }
  });
  const a = all.filter(x => x.d < '2022-11-01'), b = all.filter(x => x.d >= '2022-11-01'), clear = all.filter(x => Math.abs(x.t) >= .5), full = r2(all);
  const r = { days: all.length, explained: rd(full), half1: rd(r2(a)), half2: rd(r2(b)), sign: rd(clear.filter(x => x.t * x.e > 0).length / clear.length), clearDays: clear.length, placebo: rd(r2(plac)), adds: Object.fromEntries(Object.entries(drop).map(([k, v]) => [k, rd(full - r2(v))])) };
  r.pass = r.half1 >= .25 && r.half2 >= .25 && r.sign >= .8 && r.placebo < .05; r.named = Object.entries(r.adds).filter(([, v]) => v >= .01).map(([k]) => k); out[id] = r;
  console.log(id.padEnd(9), r.pass ? 'PASS' : 'no  ', `explained ${r.explained} (${r.half1} / ${r.half2}) sign ${r.sign} of ${r.clearDays} placebo ${r.placebo} adds`, JSON.stringify(r.adds));
}
fs.writeFileSync('analysis/output/move-split/results.json', JSON.stringify({ id: 'move-split', label: 'exploratory, not pre-registered: same-day description', window: [cal[0], cal.at(-1)], markets: out }, null, 1));

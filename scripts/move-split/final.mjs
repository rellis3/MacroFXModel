// scripts/move-split/final.mjs <history.json>: the same check on what is shown (EARNED drivers only), and the dollar's own move on yields, shares, oil and copper. Same pass mark as check.mjs.
import fs from 'node:fs';
import { inputsOf, linksFor, splitDay, driversOf, EARNED, dollarRet } from '../../js/core/moveSplit.js';
import { FX } from '../../js/core/stateHorizon.js';
const H = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), I = inputsOf(Object.fromEntries(Object.entries(H.mk).map(([k, v]) => [k, v.map(([date, , value]) => ({ date, value }))])), H.y2); I.ret.DOLLAR = dollarRet(I.ret);
const day = Object.fromEntries(Object.entries(H.mk).map(([k, v]) => [k, new Map(v.filter(x => x[1]).map(([d, o, c]) => [d, Math.log(c / o)]))])); day.US2Y = new Map(Object.entries(H.y2day)); day.DOLLAR = dollarRet(day);
const cal = [...day.EURUSD.keys()].filter(d => d >= '2019-01-01').sort(), rd = v => Math.round(v * 1000) / 1000, r2 = a => 1 - a.reduce((s, x) => s + (x.t - x.e) ** 2, 0) / a.reduce((s, x) => s + x.t ** 2, 0), R = JSON.parse(fs.readFileSync('analysis/output/move-split/results.json')); R.shown = {};
const E = { ...EARNED, DOLLAR: ['yields', 'shares', 'oil', 'copper'], DOLLARy: ['yields'], DOLLARys: ['yields', 'shares'] };
for (const [nm, use] of Object.entries(E)) {
  const id = nm.startsWith('DOLLAR') ? 'DOLLAR' : nm, skip = driversOf(id).filter(d => !use.includes(d)), all = [];
  for (const d of cal) { const L = linksFor(id, I, d, skip), S = L && splitDay(id, L, k => day[k]?.get(d), skip); if (S && !S.missing.length) all.push({ d, t: S.units, e: S.units - S.rest / 100 / L.sd[id] }); }
  const c = all.filter(x => Math.abs(x.t) >= .5), h = [r2(all.filter(x => x.d < '2022-11-01')), r2(all.filter(x => x.d >= '2022-11-01'))], r = { use, days: all.length, explained: rd(r2(all)), half1: rd(h[0]), half2: rd(h[1]), sign: rd(c.filter(x => x.t * x.e > 0).length / c.length) };
  r.pass = h.every(v => v >= .25) && r.sign >= .8; R.shown[nm] = r; console.log(nm.padEnd(9), r.pass ? 'PASS' : 'no', JSON.stringify(r));
}
fs.writeFileSync('analysis/output/move-split/results.json', JSON.stringify(R, null, 1));

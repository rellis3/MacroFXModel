// gex-balance-mirrors-price (EXPLORATORY), part 2: the video's rule on our own captures. The balance is the day's 0DTE book (open interest fixed since the night
// before) re-priced at every minute's price; part 1 shows that is what the live balance is. Event = the first minute from 09:45 to 15:00 New York that one side is
// at least X times the other; outcome = the move from the NEXT minute's close, in that side's direction, in day sigmas. Placebo = the same day's prices with
// other days' books of the same market, moved to today's price: same bars, wrong book.
//   node scripts/gex-balance-mirrors-price/rule.mjs <market> <rawDir> <levels.jsonl> <m1Dir>      (inputs from scripts/oi-zero-one-dte-levels)
import fs from 'node:fs';
import { buildOIEntry, oiBookLegs, oiExpiryBasis } from '../../js/oi.js';
import { bsGamma } from '../../js/gammaGreeks.js';
const [sk, rawDir, lvFile, m1Dir] = process.argv.slice(2);
const days = fs.readFileSync(lvFile, 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(r => r.sk === sk && r.legs.some(l => l.dd === 0));   // the study's cleaned day list (stale and misplaced captures already out)
const m1 = JSON.parse(fs.readFileSync(`${m1Dir}/${sk}.json`, 'utf8'));
const log = console.log; console.log = console.warn = () => {};
const D = [];
for (const r of days) {
  const cap = JSON.parse(fs.readFileSync(`${rawDir}/oi_raw_${r.date}.json`, 'utf8'))[sk];
  const inst = (await buildOIEntry({ pair: sk, rawOI: cap.rawOI, rawIV: cap.rawIV || '', rawIVTerm: cap.rawIVTerm || '', spotRaw: cap.spot, futuresRaw: cap.futures, manualFutures: true, skipLiveQuote: true, minOI: 1 }))?.inst; if (!inst) continue;
  Object.assign(inst, { pair: sk, savedAtMs: cap.savedAtMs, basisAt: cap.savedAtMs, basisAtMs: cap.savedAtMs }); delete inst.basisCarry; delete inst.expiryBasis;
  if (!oiExpiryBasis(inst)?.ok) continue;
  const z = r.legs.find(l => l.dd === 0), leg = oiBookLegs(inst).legs.find(l => l.code === z.code); if (!leg) continue;
  const book = []; leg.strikes.forEach((K, i) => { if (Math.abs(K / r.spot - 1) < 0.03) { if (leg.calls[i] > 0) book.push([K - r.spot, leg.calls[i], 1]); if (leg.puts[i] > 0) book.push([K - r.spot, leg.puts[i], 0]); } });
  const bars = (m1[r.date] || []).filter(b => b[0] * 1000 >= z.cutMs - 6.5 * 3600e3 && b[0] * 1000 < z.cutMs);
  if (book.length >= 10 && bars.length > 300) D.push({ date: r.date, spot: r.spot, sigma: r.sigma, iv: leg.sigma, cut: z.cutMs, book, bars });
}
const run = (d, book, X) => {   // first minute one side is X times the other
  for (let i = 15; i < d.bars.length - 60; i++) {
    const t = d.bars[i][0] * 1000 + 60e3, S = d.bars[i][3], T = Math.max(d.cut - t, 10 * 60e3) / (365 * 864e5); let c = 0, p = 0;
    for (const [off, oi, cp] of book) { const g = (bsGamma(S, d.spot + off, T, d.iv) || 0) * oi; if (cp) c += g; else p += g; }
    const side = c >= X * p && c > 0 ? 1 : p >= X * c && p > 0 ? -1 : 0; if (!side) continue;
    const e = d.bars[i + 1][3], at = k => side * (d.bars[Math.min(i + 1 + k, d.bars.length - 1)][3] - e) / d.sigma;
    return { side, i, h30: at(30), h60: at(60), close: at(1e9), before: side * (S - d.bars[0][3]) / d.sigma };
  }
  return null;
};
for (const X of [2, 4]) D.forEach((d, n) => {
  const real = run(d, d.book, X); if (real) log(JSON.stringify({ sk, date: d.date, X, kind: 'real', ...real }));
  for (let k = 1; k <= 8; k++) { const o = D[(n + k * 7) % D.length]; if (o === d) continue; const f = d.spot / o.spot, q = run(d, o.book.map(([a, b, c]) => [a * f, b, c]), X); if (q) log(JSON.stringify({ sk, date: d.date, X, kind: 'placebo', ...q })); }
});
log(JSON.stringify({ sk, days: D.length }));

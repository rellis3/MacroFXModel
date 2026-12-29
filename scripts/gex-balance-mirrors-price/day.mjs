// gex-balance-mirrors-price (EXPLORATORY): one day's 15-minute 0DTE chain snapshots -> the calls-vs-puts gamma balance as a live tool shows it, and the
// same balance with the morning's open interest AND implied vols held fixed, so only price and the clock move.
//   node scripts/gex-balance-mirrors-price/day.mjs <SPX|ES>_<date>.json    (saved from /api/cboe-intraday or /api/fop-intraday with rows=1)
import fs from 'node:fs';
import path from 'node:path';
import { bsGamma } from '../../js/gammaGreeks.js';
const f = process.argv[2], [sym, date] = path.basename(f, '.json').split('_');
const j = JSON.parse(fs.readFileSync(f, 'utf8'));
const yymmdd = date.slice(2).replace(/-/g, ''), root = sym === 'SPX' ? 'SPXW' : '';   // SPXW = the afternoon-settled one; ES: every root expiring today
const open = Date.parse(`${date}T14:30:00Z`), close = Date.parse(`${date}T21:00:00Z`);   // 09:30 and 16:00 New York; all dates are in US winter time
const snaps = [];
for (const s of j.rows ?? []) {
  const t = Date.parse(s.t); if (t < open || t > close - 10 * 60e3 || !(s.spot > 0)) continue;
  if (snaps.length && snaps.at(-1).S === s.spot && sym === 'SPX' && snaps.length === 1) snaps.pop();   // the delayed feed still shows last night's price at the open
  const m = new Map();
  for (const r of s.rows) { const q = /^([A-Z0-9]+?)(\d{6})([CP])(\d{8})$/.exec(r[0]); if (!q || q[2] !== yymmdd || (root && q[1] !== root)) continue; m.set(q[3] + q[4], { cp: q[3], K: +q[4] / 1000, oi: r[4] || 0, iv: r[5] || 0, vol: r[3] || 0 }); }
  if (m.size >= 20) snaps.push({ t, S: s.spot, m });
}
if (snaps.length < 8) { console.log(JSON.stringify({ sym, date, n: snaps.length, skip: 'under 8 usable snapshots' })); process.exit(0); }
const near = S => o => o.iv > 0.01 && o.iv < 3 && Math.abs(o.K / S - 1) < 0.03;
const bal = (list, S, t) => { const T = Math.max(close - t, 10 * 60e3) / (365 * 864e5); let c = 0, p = 0; for (const o of list) { const g = (bsGamma(S, o.K, T, o.iv) || 0) * o.oi; if (o.cp === 'C') c += g; else p += g; } return c > 0 && p > 0 ? Math.log2(c / p) : null; };
const b0 = snaps.find(s => bal([...s.m.values()].filter(near(snaps[0].S)), s.S, s.t) != null); if (!b0) { console.log(JSON.stringify({ sym, date, n: 0, skip: "no implied vols" })); process.exit(0); }
const base = [...b0.m.values()].filter(near(snaps[0].S));   // the first snapshot whose vols are filled in
const rows = snaps.filter(s => s.t >= b0.t).map(s => { const now = [...s.m.values()].filter(near(snaps[0].S)); let same = 0, tot = 0; for (const [k, o] of s.m) { const b = snaps[0].m.get(k); if (b) { tot++; if (b.oi === o.oi) same++; } }
  return { t: new Date(s.t).toISOString().slice(11, 16), S: s.S, live: bal(now, s.S, s.t), frozen: bal(base, s.S, s.t), oiSame: same / tot }; }).filter(r => r.live != null && r.frozen != null);
console.log(JSON.stringify({ sym, date, n: rows.length, rows }));

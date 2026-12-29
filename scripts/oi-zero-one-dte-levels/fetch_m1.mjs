// oi-zero-one-dte-levels, stage 2: OANDA M1 mid bars for every market-day that has levels, through the site's /api/ohlc-range (price=M, the candles' own
// high and low). One file per market, { "YYYY-MM-DD" (UTC day of the bar): [[t, h, l, c], ...] }. Read-only; a week per request, one request at a time.
//   node scripts/oi-zero-one-dte-levels/fetch_m1.mjs <levels.jsonl> <outDir>
import fs from 'node:fs';
import path from 'node:path';
const [levelsFile, outDir] = process.argv.slice(2);
const BASE = 'https://macrofxmodel-production.up.railway.app';
fs.mkdirSync(outDir, { recursive: true });
const need = new Map();
for (const ln of fs.readFileSync(levelsFile, 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(ln); (need.get(r.sk) || need.set(r.sk, new Set()).get(r.sk)).add(r.date); }
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const get = async (url, tries = 4) => { for (let i = 0; i < tries; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(120_000) }); if (r.ok) return await r.json(); } catch { /* retry */ } await new Promise(z => setTimeout(z, 3000 * (i + 1))); } throw new Error('failed ' + url); };
for (const [sk, set] of need) {
  const f = path.join(outDir, sk.replace(/[^A-Za-z0-9]/g, '_') + '.json');
  const have = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  const days = [...set].sort().filter(d => !have[d]);
  for (let i = 0; i < days.length;) {
    // up to 3 consecutive calendar days per request (about 4,300 M1 bars)
    const from = days[i]; let j = i; while (j + 1 < days.length && Date.parse(days[j + 1]) - Date.parse(from) <= 2 * 864e5) j++;
    const to = days[j];
    const r = await get(`${BASE}/api/ohlc-range?symbol=${encodeURIComponent(sk)}&from=${from}&to=${to}&granularity=M1`);
    const by = {}; for (const v of r.values || []) { const d = new Date(v.t * 1000).toISOString().slice(0, 10); (by[d] ||= []).push([v.t, +v.high, +v.low, +v.close]); }
    for (let k = i; k <= j; k++) have[days[k]] = by[days[k]] || [];
    i = j + 1; await new Promise(z => setTimeout(z, 250));
  }
  fs.writeFileSync(f, JSON.stringify(have));
  console.log(sk, Object.keys(have).length, 'days', Object.values(have).reduce((a, b) => a + b.length, 0), 'bars');
}

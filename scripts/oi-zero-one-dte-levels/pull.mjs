// oi-zero-one-dte-levels, stage 0: pull the raw nightly option captures through the site's own read-only door (/api/core/oi-raw), one file per day.
// No keys needed, nothing written back. No price data and no outcome is read here.
//   node scripts/oi-zero-one-dte-levels/pull.mjs <outDir> [--base https://...]
import fs from 'node:fs';
import path from 'node:path';
const [outDir] = process.argv.slice(2);
const bi = process.argv.indexOf('--base');
const BASE = bi > 0 ? process.argv[bi + 1] : 'https://macrofxmodel-production.up.railway.app';
const MARKETS = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'XAU/USD', 'USD/CAD', 'USD/CHF', 'NAS100_USD', 'US30_USD', 'SPX500_USD', 'US2000_USD'];
const get = async (url, tries = 4) => { for (let i = 0; i < tries; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(60_000) }); if (r.status === 404) return null; if (r.ok) return await r.json(); } catch { /* retry */ } await new Promise(z => setTimeout(z, 1500 * (i + 1))); } throw new Error('failed ' + url); };
fs.mkdirSync(outDir, { recursive: true });
const { dates } = await get(`${BASE}/api/core/oi-raw?list=1`);
let done = 0, miss = 0;
for (const d of dates) {
  const f = path.join(outDir, `oi_raw_${d}.json`);
  if (fs.existsSync(f)) { done++; continue; }
  const day = {};
  for (const m of MARKETS) { const j = await get(`${BASE}/api/core/oi-raw?pair=${encodeURIComponent(m)}&date=${d}`); if (j?.entry) day[m] = j.entry; else miss++; await new Promise(z => setTimeout(z, 120)); }
  fs.writeFileSync(f, JSON.stringify(day)); done++;
  if (done % 10 === 0) console.log(`${done}/${dates.length} days, ${miss} market-days missing`);
}
console.log(`done: ${done} days, ${miss} market-days missing`);

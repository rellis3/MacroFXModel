// oi-zero-one-dte-levels: the archived daily vol forecast per market (annual %, made for that date before its session), through the site. Read-only.
//   node scripts/oi-zero-one-dte-levels/pull_forecast.mjs <out.json> [from] [to]
import fs from 'node:fs';
const [outFile, from = '2026-08-20', to = '2026-12-29'] = process.argv.slice(2);
const BASE = 'https://macrofxmodel-production.up.railway.app';
const out = {};
for (const p of ['eurusd', 'gbpusd', 'usdjpy', 'audusd', 'gold', 'usdcad', 'usdchf', 'nq', 'us30', 'spx500', 'us2000']) {
  const j = await (await fetch(`${BASE}/api/vol-forecast/archive/range?from=${from}&to=${to}&pair=${p}`, { signal: AbortSignal.timeout(60_000) })).json();
  out[p] = Object.fromEntries(Object.entries(j.days || {}).filter(([, v]) => v?.vol_annual > 0).map(([d, v]) => [d, v.vol_annual]));
  console.log(p, Object.keys(out[p]).length);
}
fs.writeFileSync(outFile, JSON.stringify(out));

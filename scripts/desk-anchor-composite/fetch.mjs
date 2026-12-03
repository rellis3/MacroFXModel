// desk-anchor-composite: fetch the inputs for the HISTORY (descriptive) part. GET-only on production; free OANDA bars via /api/ohlc-range.
// Writes analysis/output/desk-anchor-composite/raw/ : scorecard_history.json, v1_index.json, v2_<date>.json, h1_<PAIR>.json ([[tSec, close], ...]).
// Run at below-normal priority:  cmd /c start /BELOWNORMAL /WAIT /B node scripts/desk-anchor-composite/fetch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { PAIRS } from '../../js/ccyStrengthCore.js';

const BASE = 'https://macrofxmodel-production.up.railway.app';
const OUT = path.resolve('analysis/output/desk-anchor-composite/raw');
fs.mkdirSync(OUT, { recursive: true });
const H1_FROM = '2021-10-01';   // 500 NY-close days of sigma history before the earliest placebo date (30 x 21 weekdays before 2026-09-14)
const H1_TO = process.argv[2] || new Date().toISOString().slice(0, 10);

async function get(url) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { signal: AbortSignal.timeout(180_000) });
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    console.error('retry', r.status, url); await new Promise(s => setTimeout(s, 3000));
  }
  throw new Error('failed ' + url);
}
const save = (f, j) => fs.writeFileSync(path.join(OUT, f), JSON.stringify(j));

save('scorecard_history.json', await get(`${BASE}/api/macro-scorecard/history`));
const v1 = await get(`${BASE}/api/bias-engine?index=1`); save('v1_index.json', v1);
const v2i = await get(`${BASE}/api/bias-engine-v2?index=1`); save('v2_index.json', v2i);
for (const r of v2i.index) {
  const f = `v2_${r.date}.json`;
  if (fs.existsSync(path.join(OUT, f))) continue;
  save(f, await get(`${BASE}/api/bias-engine-v2?date=${r.date}`));
}
for (const p of PAIRS) {
  const f = `h1_${p}.json`;
  if (fs.existsSync(path.join(OUT, f)) && !process.env.REFRESH) continue;
  const j = await get(`${BASE}/api/ohlc-range?symbol=${p.replace('_', '/')}&granularity=H1&from=${H1_FROM}&to=${H1_TO}`);
  const rows = (j?.values ?? []).map(v => [v.t, +v.close]).filter(x => Number.isFinite(x[0]) && Number.isFinite(x[1]));
  save(f, rows);
  console.log(p, rows.length, rows.length ? new Date(rows[0][0] * 1e3).toISOString() : '-', rows.length ? new Date(rows.at(-1)[0] * 1e3).toISOString() : '-');
}
console.log('done');

// THE CURRENCY IMPLIED VOL THE SEALED RANGE TEST READS: analysis/output/holdout/fx_iv.json, { series: { EURUSD: [{ date, at, v }] } }, v = 30-day at-the-money, % a year.
// Only gathers inputs: no price bar is opened and nothing is scored. Run again after 2026-12-31 and before holdout_open.mjs --open.
//   railway run node scripts/forecast_history/holdout_fx_iv.mjs        (R2 keys, read only)
//
// Two sources, joined on the day: the settlement history (oi_research_book/data/iv_daily_*.parquet, column iv30, the one the chosen line was fitted with), then the
// nightly captures (R2 archive/oi_raw), read by the same functions the live site uses. `at` is when the value could be known: 22:00 UTC on a settlement day, the
// capture's own save time for a capture. A capture holding the same table as the one before is the old table saved again, so it is left out and ages out as live.
import fs from 'fs';
import { execFileSync } from 'child_process';
import { parseSettlementTermStructure } from '../../js/oi.js';
import { ivTermStructure, constantMaturityIV } from '../../js/ivMetrics.js';

export const MARKETS = { EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY', AUDUSD: 'AUD/USD', USDCAD: 'USD/CAD', USDCHF: 'USD/CHF' };
/** One capture's 30-day vol in % a year, as the live reader builds it (the term table wins only when the first box is not one). */
export function ivOfCapture(e) {
  const t = parseSettlementTermStructure(e?.rawIV) ?? parseSettlementTermStructure(e?.rawIVTerm);
  const v = t && constantMaturityIV(ivTermStructure(t)?.points); return v > 0 ? v * 100 : null;
}
/** days: [{ date, payload }] in order. */
export function fromCaptures(days, market) {
  const out = []; let prev = null;
  for (const { date, payload } of days) { const e = payload?.[market], tab = `${e?.rawIV ?? ''}|${e?.rawIVTerm ?? ''}`; if (!e || !Number.isFinite(e.savedAtMs) || tab === prev) continue; prev = tab;
    const v = ivOfCapture(e); if (v) out.push({ date, at: e.savedAtMs, v: +v.toFixed(4) }); }
  return out;
}
/** The history to its last day, captures after it. */
export const join = (hist, caps) => { const last = hist.at(-1)?.at ?? 0; return [...hist, ...caps.filter(c => c.at > last)].sort((a, b) => a.at - b.at); };

async function main() {
  const { getJSON, listKeys, r2Configured } = await import('../../js/r2Store.js'); if (!r2Configured()) throw new Error('no R2 keys: run it under `railway run`');
  const py = "import pandas as pd,json,sys\nprint(json.dumps({k:[[str(d)[:10],float(v)*100] for d,v in zip(*[pd.read_parquet(f'oi_research_book/data/iv_daily_{k[:3].lower()}_{k[3:].lower()}.parquet').dropna(subset=['iv30'])[c] for c in ('date','iv30')])] for k in sys.argv[1:]}))";
  const hist = JSON.parse(execFileSync('python', ['-c', py, ...Object.keys(MARKETS)], { maxBuffer: 1 << 26 }).toString());
  const keys = (await listKeys('archive/oi_raw/')).map(k => k.key ?? k).filter(k => /\d{4}-\d\d-\d\d\.json$/.test(k)).sort(), days = [];
  for (const k of keys) { const d = await getJSON(k); if (!d) throw new Error(`could not read ${k}`); days.push({ date: k.slice(-15, -5), payload: d.payload }); }
  const series = {};
  for (const [name, market] of Object.entries(MARKETS)) {
    const h = hist[name].map(([date, v]) => ({ date, at: Date.parse(`${date}T22:00:00Z`), v: +v.toFixed(4) })), c = fromCaptures(days, market); series[name] = join(h, c);
    const on = new Map(c.map(x => [x.date, x.v])), gaps = []; for (const x of h) { const n = new Date(Date.parse(x.date) + 864e5).toISOString().slice(0, 10); for (const d of [n]) if (on.has(d)) gaps.push(on.get(d) - x.v); } gaps.sort((a, b) => Math.abs(a) - Math.abs(b));
    const tail = series[name].filter(x => x.date > '2026-08-21'); let hole = 0; tail.forEach((x, i) => { if (i) hole = Math.max(hole, (x.at - tail[i - 1].at) / 36e5); });
    console.log(`${name}: ${h.length} settlement days to ${h.at(-1).date}, ${series[name].length - h.length} captures to ${series[name].at(-1).date}; next-morning capture against settlement on ${gaps.length} shared days, median gap ${gaps.length ? Math.abs(gaps[gaps.length >> 1]).toFixed(2) : '-'} vol; longest hole after 21 Aug ${hole.toFixed(0)}h`);
  }
  fs.writeFileSync('analysis/output/holdout/fx_iv.json', JSON.stringify({ made: new Date().toISOString(), series }) + '\n');
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('holdout_fx_iv.mjs')) main().catch(e => { console.error('STOPPED:', e.message); process.exit(1); });

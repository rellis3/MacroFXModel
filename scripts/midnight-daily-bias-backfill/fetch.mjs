// node scripts/midnight-daily-bias-backfill/fetch.mjs <outDir>
// Exploratory data pull (read-only, public): Yahoo daily FX (bars start 00:00 Europe/London; Yahoo's daily open is the
// London-midnight price, its daily close repeats the open, so a day's move is open[t+1] / open[t]) and the 2y yields
// via js/yield2y.js fetchers. Writes prices.json and leaves yields to the caller's y2.json.
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
export const PAIRS = ['EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD','EURGBP','EURJPY','EURAUD','EURCAD','GBPJPY','GBPAUD','GBPCAD','AUDJPY','CADJPY','AUDCAD'];
const out = process.argv[2] || '.';
if (import.meta.url === pathToFileURL(process.argv[1]).href) {   // pathToFileURL: the old file:// template never matched on Windows
  const px = {};
  for (const p of PAIRS) {
    const u = `https://query1.finance.yahoo.com/v8/finance/chart/${p}=X?period1=${process.env.PERIOD1 || 1449100800}&period2=1796400000&interval=1d`;
    const j = await (await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } })).json();
    const r = j.chart.result[0], q = r.indicators.quote[0];
    const day = t => new Date(t * 1e3).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
    px[p] = r.timestamp.map((t, i) => ({ d: day(t), o: q.open[i] })).filter(x => Number.isFinite(x.o) && x.o > 0);
    console.log(p, px[p].length, px[p][0].d, px[p].at(-1).d);
  }
  fs.writeFileSync(`${out}/prices.json`, JSON.stringify(px));
}

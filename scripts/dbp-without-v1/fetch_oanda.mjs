// dbp-without-v1 step 1: OANDA history, read-only, through the core's one OANDA door (js/core/oanda.js candles()).
// Writes compact JSON into DBP_DATA (default: ../dbpdata next to the worktree; never the repo, never R2).
//   railway run node scripts/dbp-without-v1/fetch_oanda.mjs            (needs OANDA_KEY; GETs only)
// Per instrument:
//   D   London-midnight alignment (as the live _fetchOandaCandles), mid      -> engine bars + DBP d1
//   H4  default alignment, mid                                                -> engine bars + DBP h4
//   W, H1 default alignment, mid (13 DBP markets)                             -> DBP w1, h1
//   M15 mid + bid/ask (13 DBP markets): sp = ask.c - bid.c                     -> outcomes and the trade rule
// Rows: [t (open ms), o, h, l, c, complete 0/1] and for M15 [t, o, h, l, c, sp].
import fs from 'node:fs';
import path from 'node:path';
import { candles, _resetStats } from '../../js/core/oanda.js';

const OUT = process.env.DBP_DATA || path.resolve('..', 'dbpdata');
fs.mkdirSync(OUT, { recursive: true });
const FROM = Date.parse('2008-06-01T00:00:00Z');
// the live engine's price names (server.js _BE_OANDA) and the DBP markets (js/deskBiasProcess.js OANDA)
const ENGINE = { EURUSD: 'EUR_USD', GBPUSD: 'GBP_USD', AUDUSD: 'AUD_USD', NZDUSD: 'NZD_USD', USDJPY: 'USD_JPY', USDCAD: 'USD_CAD', USDCHF: 'USD_CHF',
  GOLD: 'XAU_USD', SILVER: 'XAG_USD', WTI: 'WTICO_USD', COPPER: 'XCU_USD', NQ: 'NAS100_USD', SPX500: 'SPX500_USD', US30: 'US30_USD', US2000: 'US2000_USD', DE30: 'DE30_EUR', UK100: 'UK100_GBP' };
const DBP = { EURUSD: 'EUR_USD', GBPUSD: 'GBP_USD', USDJPY: 'USD_JPY', AUDUSD: 'AUD_USD', NZDUSD: 'NZD_USD', USDCAD: 'USD_CAD', USDCHF: 'USD_CHF',
  GBPJPY: 'GBP_JPY', EURJPY: 'EUR_JPY', GOLD: 'XAU_USD', NQ: 'NAS100_USD', SPX500: 'SPX500_USD', US30: 'US30_USD' };
const GMS = { M15: 15 * 60e3, H1: 3600e3, H4: 4 * 3600e3, D: 864e5, W: 7 * 864e5 };

async function pull(inst, gran) {
  const out = [], mba = gran === 'M15';
  let from = FROM, tries = 0;
  for (;;) {
    const q = { granularity: gran, from: new Date(from).toISOString(), count: 5000, price: mba ? 'MBA' : 'M', ...(gran === 'D' ? { alignmentTimezone: 'Europe/London', dailyAlignment: 0 } : {}) };
    let cs;
    try { cs = await candles(inst, q, { timeoutMs: 60_000, label: `OANDA ${inst} ${gran}` }); tries = 0; }
    catch (e) { if (++tries > 5) throw e; await new Promise(r => setTimeout(r, 2000 * tries)); continue; }
    _resetStats();   // the door keeps the last 400 bodies in memory; history does not need them
    const rows = cs.filter(c => c.mid);
    for (const c of rows) {
      const t = Date.parse(c.time), m = c.mid;
      out.push(mba ? [t, +m.o, +m.h, +m.l, +m.c, c.ask && c.bid ? +(+c.ask.c - +c.bid.c).toPrecision(6) : null] : [t, +m.o, +m.h, +m.l, +m.c, c.complete === false ? 0 : 1]);
    }
    if (!rows.length) break;
    const next = Date.parse(rows.at(-1).time) + GMS[gran];
    if (next <= from || rows.length < 2 && rows.at(-1).complete === false) break;
    from = next;
    if (from > Date.now()) break;
  }
  // dedupe by t (pages can overlap at the edge)
  const seen = new Set();
  return out.filter(r => (seen.has(r[0]) ? false : (seen.add(r[0]), true))).sort((a, b) => a[0] - b[0]);
}

const jobs = [];
const names = [...new Set([...Object.keys(ENGINE), ...Object.keys(DBP)])];
for (const n of names) {
  const inst = ENGINE[n] ?? DBP[n];
  for (const g of ['D', 'H4']) jobs.push([n, inst, g]);
  if (DBP[n]) for (const g of ['W', 'H1', 'M15']) jobs.push([n, inst, g]);
}
const only = process.argv.slice(2);
let next = 0;
const meta = fs.existsSync(path.join(OUT, 'meta.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'meta.json'), 'utf8')) : {};
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < jobs.length) {
    const [n, inst, g] = jobs[next++];
    if (only.length && !only.includes(n)) continue;
    const f = path.join(OUT, `${n}_${g}.json`);
    if (fs.existsSync(f) && !process.env.DBP_REFETCH) continue;
    try {
      const rows = await pull(inst, g);
      fs.writeFileSync(f, JSON.stringify(rows));
      meta[`${n}_${g}`] = { inst, n: rows.length, first: rows[0] ? new Date(rows[0][0]).toISOString() : null, last: rows.at(-1) ? new Date(rows.at(-1)[0]).toISOString() : null, fetchedAt: new Date().toISOString() };
      console.log(n, g, rows.length, meta[`${n}_${g}`].first, meta[`${n}_${g}`].last);
    } catch (e) { console.log(n, g, 'FAIL', e.message); meta[`${n}_${g}`] = { inst, error: e.message }; }
  }
}));
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 1));

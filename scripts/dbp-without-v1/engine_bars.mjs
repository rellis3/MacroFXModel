// dbp-without-v1: the engine's price bars from the OANDA history (D London-midnight, H4 default: what the live
// _beGather reads), in run_engine.mjs's bars_<NAME>.json format ({ d1: [[t, c]], h4: [[t, c]] }, complete bars only).
//   DBP_DATA=<dir> BEB_INP=<dir> node scripts/dbp-without-v1/engine_bars.mjs
import fs from 'node:fs';
const D = process.env.DBP_DATA, I = process.env.BEB_INP;
const NAMES = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDJPY', 'USDCAD', 'USDCHF', 'GOLD', 'NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100', 'WTI', 'COPPER'];
for (const n of NAMES) {
  const rd = g => JSON.parse(fs.readFileSync(`${D}/${n}_${g}.json`, 'utf8')).filter(r => r[5] === 1).map(r => [r[0], r[4]]);
  const d1 = rd('D'), h4 = rd('H4');
  fs.writeFileSync(`${I}/bars_${n}.json`, JSON.stringify({ d1, h4 }));
  console.log(n, d1.length, h4.length);
}

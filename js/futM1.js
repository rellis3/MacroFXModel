/**
 * FUTURES 1-MINUTE BARS from R2 (fut_m1/<ROOT>/<YYYY-MM>.parquet, uploaded from the laptop's NinjaTrader by
 * scripts/futures-m1-upload/upload.py): columns t (ms UTC, bar OPEN), o, h, l, c, v, contract (NT8 name, 'NQ_12-26').
 * Prices are the traded contract's own (no back-adjustment), the same terms as the CME strikes in the OI captures.
 *
 * Serves the OI Replay's futures candles (GET /api/oi-replay/futures). Pure apart from the reader passed in.
 */
import { parquetRead } from 'hyparquet';

export const VERSION = 'fut-m1-1';
// OI market key -> CME futures root in fut_m1/
export const FUT_ROOT = {
  'XAU/USD': 'GC', 'NAS100_USD': 'NQ', 'SPX500_USD': 'ES', 'US30_USD': 'YM', 'US2000_USD': 'RTY',
  'EUR/USD': '6E', 'GBP/USD': '6B', 'USD/JPY': '6J', 'AUD/USD': '6A', 'USD/CAD': '6C', 'USD/CHF': '6S', 'NZD/USD': '6N',
  'XAG/USD': 'SI', 'XCU/USD': 'HG', 'XPT/USD': 'PL', 'XPD/USD': 'PA', 'WTICO_USD': 'CL', 'BCO_USD': 'BZ', 'NATGAS_USD': 'NG',
  'SOYBN_USD': 'ZS', 'CORN_USD': 'ZC', 'WHEAT_USD': 'ZW',
};
const GRAN_MIN = { M1: 1, M5: 5, M15: 15, M30: 30, H1: 60 };
const MONTH_CODE = 'FGHJKMNQUVXZ';

/** NT8 contract name ('NQ_12-26', 'GC_02-27') -> CME code ('NQZ6', 'GCG7'), as the OI capture's header writes it. */
export function cmeCode(nt8) {
  const m = /^([A-Z0-9]+)_(\d{2})-(\d{2})$/.exec(String(nt8 || ''));
  return m ? `${m[1]}${MONTH_CODE[+m[2] - 1]}${+m[3] % 10}` : null;
}

/** Months 'YYYY-MM' spanning [fromMs, toMs]. */
export function monthsBetween(fromMs, toMs) {
  const out = [];
  const d = new Date(fromMs); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0);
  while (d.getTime() <= toMs) { out.push(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() + 1); }
  return out;
}

/** parquet bytes -> [{ t, o, h, l, c, v, contract }] */
export async function readMonth(buf) {
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  let rows = [];
  await parquetRead({ file: ab, columns: ['t', 'o', 'h', 'l', 'c', 'v', 'contract'], rowFormat: 'object', onComplete: d => { rows = d; } });
  return rows.map(r => ({ t: Number(r.t), o: r.o, h: r.h, l: r.l, c: r.c, v: Number(r.v), contract: r.contract }));
}

// London wall clock of a UTC ms, as 'YYYY-MM-DD HH:MM:SS' (the /api/ohlc-range convention the page reads)
const _ldn = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export function londonWall(ms) {
  const p = Object.fromEntries(_ldn.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/**
 * 1m rows -> candles of `gran` on the London wall clock, in [fromMs, toMs). A candle never spans two contracts:
 * a roll inside a bucket starts a new candle. -> [{ datetime, open, high, low, close, volume, contract, code }]
 */
export function aggregate(rows, { fromMs, toMs, gran = 'M15' }) {
  const step = (GRAN_MIN[gran] || 15) * 60_000;
  const out = [];
  let cur = null, curKey = null;
  for (const r of rows) {
    if (!(r.t >= fromMs && r.t < toMs)) continue;
    const wall = londonWall(r.t);
    const wallMs = Date.parse(wall.replace(' ', 'T') + 'Z');
    const b = Math.floor(wallMs / step) * step;
    const key = `${b}|${r.contract}`;
    if (key !== curKey) {
      if (cur) out.push(cur);
      cur = { datetime: new Date(b).toISOString().slice(0, 19).replace('T', ' '), open: r.o, high: r.h, low: r.l, close: r.c, volume: r.v, contract: r.contract, code: cmeCode(r.contract) };
      curKey = key;
    } else {
      cur.high = Math.max(cur.high, r.h); cur.low = Math.min(cur.low, r.l); cur.close = r.c; cur.volume += r.v;
    }
  }
  if (cur) out.push(cur);
  return out;
}

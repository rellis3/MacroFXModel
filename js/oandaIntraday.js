/**
 * Live OANDA intraday candle fetcher — extracted from server.js's weekly-vol
 * -backtest candle-viewer routes (_wbtFetchIntraday*) so the same tested fetch
 * logic can be reused by anything else that needs live bars at an arbitrary
 * granularity (M5/M15/M30/H1/H4/D...), not just those routes. Behavior is
 * unchanged from the original — this is a pure extraction, not a rewrite.
 */

import { candles as oandaCandlesRaw } from './core/oanda.js';   // the one OANDA price service (core layer 0)
import { WEEKLY_INSTRUMENTS } from './weeklyVolBacktestEngine.js';

// name.toLowerCase() -> OANDA instrument code, e.g. 'eurusd' -> 'EUR_USD'.
export const OANDA_INSTRUMENT_MAP = {
  ...Object.fromEntries(WEEKLY_INSTRUMENTS.map(i => [i.name.toLowerCase(), i.oanda])),
  us2000: 'US2000_USD',
};

// OANDA rejects a `to` timestamp in the future with HTTP 400 — clamp to now.
export function clampToNow(toDate) {
  const iso = toDate + 'T23:59:59Z';
  return new Date(iso).getTime() > Date.now() ? new Date().toISOString().replace(/\.\d+Z$/, 'Z') : iso;
}

// Fetch intraday candles (epoch-second times) for one OANDA instrument.
// Throws on a non-OK response with OANDA's errorMessage included.
export async function fetchIntradayOnce(oanda, gran, { from, to, count, incomplete = false } = {}) {
  // count is valid with a `from` (OANDA returns `count` candles forward) or
  // alone; it must NOT be combined with `to` (from+to defines the span).
  const q = { granularity: gran, price: 'M', from: from || null, to: to || null, count: count && !to ? count : !from && !to ? 200 : null };
  const label = (st, body) => { let msg = `OANDA HTTP ${st}`; try { const j = JSON.parse(body); if (j?.errorMessage) msg += ` — ${j.errorMessage}`; } catch { /* body not JSON */ } return msg; };
  return (await oandaCandlesRaw(oanda, q, { timeoutMs: 20_000, label }))
    .filter(c => (incomplete || c.complete !== false) && c.mid)
    .map(c => ({ time: Math.floor(new Date(c.time).getTime() / 1000), open: +c.mid.o, high: +c.mid.h, low: +c.mid.l, close: +c.mid.c, volume: +(c.volume ?? 0) || 0 }));
}

// Fetch intraday candles (epoch-second times), PAGINATED past OANDA's 5000-
// candle/request cap: walks the [from, to] window forward in time chunks so a
// multi-month M15/M5 history stitches into one ascending, de-duplicated series.
/**
 * A STAND-IN for an instrument OANDA has stopped printing (2026-12-28: its bond CFDs, dead since 2026-12-04; js/bondFutures.js hands over the exchange future).
 * The server registers one function, (oanda, gran, { fromMs, toMs, count }) -> bars in this module's shape, or null. It is asked only when OANDA's own answer
 * is empty or ends more than STAND_IN_AFTER_DAYS before the end of the window, and its bars then replace the WHOLE answer (never spliced to OANDA's old bars:
 * the two sit a few ticks apart, and a seam would read as a move). The array it returns carries `standIn` so a reader can say where its bars came from.
 */
let _standIn = null;
export const STAND_IN_AFTER_DAYS = 5;
export function setStandIn(fn) { _standIn = typeof fn === 'function' ? fn : null; }

export async function fetchIntraday(oanda, gran, opts = {}) {
  let out = [], err = null;
  try { out = await fetchIntradayOanda(oanda, gran, opts); } catch (e) { err = e; }
  if (_standIn) {
    const toMs = opts.to ? new Date(clampToNow(opts.to)).getTime() : Date.now(), last = out.length ? out[out.length - 1].time * 1000 : 0;
    if (toMs - last > STAND_IN_AFTER_DAYS * 864e5) {
      const alt = await Promise.resolve(_standIn(oanda, gran, { fromMs: opts.from ? Date.parse(opts.from + 'T00:00:00Z') : 0, toMs, count: opts.from ? null : (opts.count ?? 200) })).catch(() => null);
      if (alt?.length) { alt.standIn = true; return alt; }
    }
  }
  if (err) throw err;
  return out;
}

async function fetchIntradayOanda(oanda, gran, { from, to, count, incomplete = false } = {}) {
  const toMs = to ? new Date(clampToNow(to)).getTime() : Date.now();
  if (!from) return fetchIntradayOnce(oanda, gran, { count, incomplete });   // count-only (no range); incomplete = also return the still-forming candle (live chart)
  // OANDA rejects a from+to request spanning >5000 candles ("Maximum value for
  // 'count' exceeded") — it does NOT return the first 5000. So page with
  // from+count (5000 forward from the cursor), advancing until we pass `to`.
  let cursorMs = new Date(from + 'T00:00:00Z').getTime();
  const out = [];
  for (let page = 0; page < 24 && cursorMs < toMs; page++) {   // hard cap 24 pages
    const chunk = await fetchIntradayOnce(oanda, gran, {
      from: new Date(cursorMs).toISOString().replace(/\.\d+Z$/, 'Z'),
      count: 5000,
    });
    if (!chunk.length) break;
    let added = 0;
    for (const c of chunk) {
      if (c.time * 1000 > toMs) break;                                // past the window
      if (!out.length || c.time > out[out.length - 1].time) { out.push(c); added++; }
    }
    const lastMs = chunk[chunk.length - 1].time * 1000;
    if (lastMs >= toMs || chunk.length < 5000 || added === 0) break;  // reached `to` / caught up
    cursorMs = lastMs + 1000;
  }
  return out;
}

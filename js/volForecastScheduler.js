/**
 * Vol & Range Forecast — server-side scheduler.
 *
 * Responsibilities:
 *   - Fetch ~3 years of daily OHLC from Oanda v20 (primary) or Yahoo Finance (fallback)
 *   - Detect high-impact events via Finnhub calendar (if FINNHUB_KEY set)
 *   - Run computeForecast() for all 10 instruments
 *   - Persist results to KV: 'vol_forecast_latest' + 'vol_forecast_YYYY-MM-DD'
 *   - Maintain an in-memory cache of the latest + last 5 sessions
 *   - Schedule a daily run at VOL_FORECAST_UTC (default 22:15 UTC, Mon–Fri)
 *
 * Data source priority:
 *   1. Oanda v20 candles API (if OANDA_KEY set) — continuous mid prices, no roll distortion
 *   2. Yahoo Finance v8 chart API — free fallback
 *
 * Exports:
 *   forecastState      — live in-memory cache { latest, history }
 *   runVolForecast()   — imperative run (used by server routes too)
 *   startVolForecastScheduler() — call once at server boot
 */

import { candles as oandaCandlesRaw } from './core/oanda.js';   // the one OANDA price service (core layer 0)
import * as kv from '../kv.js';
import { computeForecast, computeForecastFromRV, detectNewsMultiplier, detectEventTagFor } from './volForecast.js';
import { fetchWeekEvents as _fetchWeekEvents, holdsDay as _holdsDay } from './econCalendar.js';
import { harShadowFields, harLogShadowFields, harIvShadowFields } from './forecastExport.js';
import { IV_INDEX_BY_INSTRUMENT } from './volForecastBench.js';
import { fetchFredSeries, forwardFillToDates } from './fredFetch.js';
import { londonMidnightSec } from './volBacktestEngine.js';
import { pathEfficiency, touchProbability, amihudIlliquidity } from './volStateEngine.js';
import { resolveCarryDrift } from './carryDrift.js';
import { RATE_DIFF_UNIVERSE } from './rateDiffEngine.js';
import { viewInstrument, lineTag } from './core/rangeLine.js';   // which daily range line the forecast was made with (switch OFF since it was built, 2026-12-23)
import { readIndex as readForecastIndex, readLatestPlain as readForecastLatestPlain, readDayPlain as readForecastDayPlain } from './core/volForecast.js';   // the core read of the forecast archive index
import { chart as yahooChart } from './core/yahoo.js';   // the one Yahoo chart client (core layer 0)
import { newestBarIsNextSession, restoreFinishedDay } from './yahooFuturesDay.js';

// HAR-RV shadow forecast (challenger σ through the incumbent band math, stored
// as `f.har` per instrument — purely additive). Kill switch: VOL_FORECAST_HAR=0.
const HAR_SHADOW_ON = process.env.VOL_FORECAST_HAR !== '0';
// HAR-RV LOG-form shadow (MD files/LEGO_MODULES.md §1ay/§1az) — the specification
// that actually reproduces the validated archive win, tracked forward on real
// live data before any decision to promote it past the level-form `f.har` shadow
// it rides alongside. Stored as `f.harLog`, purely additive. Kill switch:
// VOL_FORECAST_HARLOG=0.
const HARLOG_SHADOW_ON = process.env.VOL_FORECAST_HARLOG !== '0';
// HAR-IV shadow (COG-v2 gold σ): implied-vol-augmented HAR from the listed IV index
// (GVZ for gold), stored as `f.harIv`. Needs FRED_KEY. Kill switch: VOL_FORECAST_HARIV=0.
const HARIV_SHADOW_ON = process.env.VOL_FORECAST_HARIV !== '0';

// ── Instrument definitions ────────────────────────────────────────────────────
// oandaInstrument: Oanda v20 instrument name (primary data source)
// ticker:          Yahoo Finance ticker (fallback when OANDA_KEY not set)
// Exported so server routes that recompute a forecast (e.g. the frozen period-start
// ladder) iterate the SAME list with the same asset classes, instead of keeping a
// second copy that can drift.
export const INSTRUMENTS = [
  { name: 'GOLD',   oandaInstrument: 'XAU_USD',    ticker: 'GLD',      assetClass: 'commodity' },
  // preferYahoo: Oanda NAS100_USD CFD closes at 22:00 UTC and prices differently
  // from CME NQ futures (RTH close 17:00 ET). Yahoo NQ=F uses CME settlement,
  // matching the reference system. Without this flag NQ vol diverges badly when
  // NQ makes a big intraday move that reverses by 22:00 UTC.
  { name: 'NQ',     oandaInstrument: 'NAS100_USD',  ticker: 'NQ=F',     assetClass: 'index', preferYahoo: true },
  { name: 'EURUSD', oandaInstrument: 'EUR_USD',     ticker: 'EURUSD=X', assetClass: 'fx'        },
  { name: 'GBPUSD', oandaInstrument: 'GBP_USD',     ticker: 'GBPUSD=X', assetClass: 'fx'        },
  { name: 'USDJPY', oandaInstrument: 'USD_JPY',     ticker: 'USDJPY=X', assetClass: 'fx'        },
  { name: 'AUDUSD', oandaInstrument: 'AUD_USD',     ticker: 'AUDUSD=X', assetClass: 'fx'        },
  { name: 'NZDUSD', oandaInstrument: 'NZD_USD',     ticker: 'NZDUSD=X', assetClass: 'fx'        },
  { name: 'USDCAD', oandaInstrument: 'USD_CAD',     ticker: 'USDCAD=X', assetClass: 'fx'        },
  { name: 'USDCHF', oandaInstrument: 'USD_CHF',     ticker: 'USDCHF=X', assetClass: 'fx'        },
  { name: 'GBPJPY', oandaInstrument: 'GBP_JPY',     ticker: 'GBPJPY=X', assetClass: 'fx'        },
  // ── FX crosses ───────────────────────────────────────────────────────────────
  { name: 'EURGBP', oandaInstrument: 'EUR_GBP',     ticker: 'EURGBP=X', assetClass: 'fx'        },
  { name: 'EURJPY', oandaInstrument: 'EUR_JPY',     ticker: 'EURJPY=X', assetClass: 'fx'        },
  { name: 'EURCHF', oandaInstrument: 'EUR_CHF',     ticker: 'EURCHF=X', assetClass: 'fx'        },
  { name: 'GBPCHF', oandaInstrument: 'GBP_CHF',     ticker: 'GBPCHF=X', assetClass: 'fx'        },
  { name: 'AUDJPY', oandaInstrument: 'AUD_JPY',     ticker: 'AUDJPY=X', assetClass: 'fx'        },
  { name: 'CADJPY', oandaInstrument: 'CAD_JPY',     ticker: 'CADJPY=X', assetClass: 'fx'        },
  // Added 2026-08 — the rest of the traded cross universe. WEEKLY_INSTRUMENTS,
  // the v2 page's OANDA_SYM/CCY_PAIRS and the levels engine already knew most
  // of these; the daily forecast was the missing piece.
  { name: 'EURAUD', oandaInstrument: 'EUR_AUD',     ticker: 'EURAUD=X', assetClass: 'fx'        },
  { name: 'EURCAD', oandaInstrument: 'EUR_CAD',     ticker: 'EURCAD=X', assetClass: 'fx'        },
  { name: 'EURNZD', oandaInstrument: 'EUR_NZD',     ticker: 'EURNZD=X', assetClass: 'fx'        },
  { name: 'GBPAUD', oandaInstrument: 'GBP_AUD',     ticker: 'GBPAUD=X', assetClass: 'fx'        },
  { name: 'GBPCAD', oandaInstrument: 'GBP_CAD',     ticker: 'GBPCAD=X', assetClass: 'fx'        },
  { name: 'AUDCAD', oandaInstrument: 'AUD_CAD',     ticker: 'AUDCAD=X', assetClass: 'fx'        },
  { name: 'NZDCAD', oandaInstrument: 'NZD_CAD',     ticker: 'NZDCAD=X', assetClass: 'fx'        },
  { name: 'NZDJPY', oandaInstrument: 'NZD_JPY',     ticker: 'NZDJPY=X', assetClass: 'fx'        },
  // Added 2026-11-04 (owner: "add all 6 crosses and NOK SEK too"; prereg A13) -- the six G8 crosses the
  // daily forecast still lacked, and Scandinavia. Same path as every FX pair: ~800 OANDA D bars fetched by
  // this scheduler itself, no R2 history file needed. Ladder widths: GBPNZD, AUDNZD, AUDCHF, CADCHF and CHFJPY
  // have fitted rows in js/forecastLadderParams.js already (the 26-pair research universe); NZDCHF and the four
  // NOK/SEK pairs have none, so paramsFor() falls back to the fitted FX class default (no new constants).
  { name: 'GBPNZD', oandaInstrument: 'GBP_NZD',     ticker: 'GBPNZD=X', assetClass: 'fx'        },
  { name: 'AUDNZD', oandaInstrument: 'AUD_NZD',     ticker: 'AUDNZD=X', assetClass: 'fx'        },
  { name: 'AUDCHF', oandaInstrument: 'AUD_CHF',     ticker: 'AUDCHF=X', assetClass: 'fx'        },
  { name: 'NZDCHF', oandaInstrument: 'NZD_CHF',     ticker: 'NZDCHF=X', assetClass: 'fx'        },
  { name: 'CADCHF', oandaInstrument: 'CAD_CHF',     ticker: 'CADCHF=X', assetClass: 'fx'        },
  { name: 'CHFJPY', oandaInstrument: 'CHF_JPY',     ticker: 'CHFJPY=X', assetClass: 'fx'        },
  { name: 'EURNOK', oandaInstrument: 'EUR_NOK',     ticker: 'EURNOK=X', assetClass: 'fx'        },
  { name: 'EURSEK', oandaInstrument: 'EUR_SEK',     ticker: 'EURSEK=X', assetClass: 'fx'        },
  { name: 'USDNOK', oandaInstrument: 'USD_NOK',     ticker: 'NOK=X',    assetClass: 'fx'        },
  { name: 'USDSEK', oandaInstrument: 'USD_SEK',     ticker: 'SEK=X',    assetClass: 'fx'        },
  // ── Crypto ───────────────────────────────────────────────────────────────────
  // preferYahoo: OANDA's BTC_USD CFD isn't offered on every division (UK retail
  // accounts can't hold crypto CFDs at all), while Yahoo BTC-USD is 24/7 spot.
  // assetClass 'commodity' picks the RS-EWMA σ estimator — like gold, BTC trends
  // hard and close-to-close estimators understate its vol. Oanda-side extras
  // (live price, session tracking, M5 chart) are attempted but optional — see
  // oandaOptional in HR_INSTRUMENTS.
  { name: 'BTCUSD', oandaInstrument: 'BTC_USD',     ticker: 'BTC-USD',  assetClass: 'commodity', preferYahoo: true },
  // ── Equity indices ───────────────────────────────────────────────────────────
  // preferYahoo: Oanda CFDs settle at 22:00 UTC; Yahoo uses exchange RTH close
  // (^GSPC/^DJI/^RUT = NYSE 16:00 ET, ^GDAXI = Xetra 17:30 CET, ^FTSE = LSE 16:30 BST)
  // matching the reference system's data source convention.
  // assetClass 'index' (not 'equity') — maps to defined ASSET_PARAMS.index corrections.
  { name: 'SPX500', oandaInstrument: 'SPX500_USD',  ticker: '^GSPC',   assetClass: 'index', preferYahoo: true },
  { name: 'DE30',   oandaInstrument: 'DE30_EUR',     ticker: '^GDAXI',  assetClass: 'index', preferYahoo: true },
  { name: 'UK100',  oandaInstrument: 'UK100_GBP',    ticker: '^FTSE',   assetClass: 'index', preferYahoo: true },
  { name: 'US30',   oandaInstrument: 'US30_USD',     ticker: '^DJI',    assetClass: 'index', preferYahoo: true },
  { name: 'US2000', oandaInstrument: 'US2000_USD',   ticker: '^RUT',    assetClass: 'index', preferYahoo: true },
  // ── Commodities (2026-09-28) ─────────────────────────────────────────────────
  // assetClass 'commodity' (same class GOLD already uses) picks the RS-EWMA σ
  // estimator (ASSET_PARAMS.commodity in volForecast.js) -- appropriate for
  // these trending, gappy markets, no new per-instrument config needed. Every
  // oandaInstrument below confirmed live directly against OANDA's v3 candles
  // API before adding (not assumed) -- see the trend-following universe
  // (_TREND_UNIVERSE, server.js) for XAU/XAG/BCO/WTICO/NATGAS/XPT, already
  // proven working elsewhere in this repo; XCU/XPD/SOYBN/WHEAT/CORN/SUGAR
  // newly confirmed here. No preferYahoo -- OANDA is these instruments'
  // primary source same as every FX pair, Yahoo only as fallback.
  { name: 'SILVER',  oandaInstrument: 'XAG_USD',    ticker: 'SI=F', assetClass: 'commodity' },
  { name: 'COPPER',  oandaInstrument: 'XCU_USD',    ticker: 'HG=F', assetClass: 'commodity' },
  { name: 'PLATINUM', oandaInstrument: 'XPT_USD',   ticker: 'PL=F', assetClass: 'commodity' },
  { name: 'PALLADIUM', oandaInstrument: 'XPD_USD',  ticker: 'PA=F', assetClass: 'commodity' },
  { name: 'WTI',     oandaInstrument: 'WTICO_USD',  ticker: 'CL=F', assetClass: 'commodity' },
  { name: 'BRENT',   oandaInstrument: 'BCO_USD',    ticker: 'BZ=F', assetClass: 'commodity' },
  { name: 'NATGAS',  oandaInstrument: 'NATGAS_USD', ticker: 'NG=F', assetClass: 'commodity' },
  { name: 'SOYBEAN', oandaInstrument: 'SOYBN_USD',  ticker: 'ZS=F', assetClass: 'commodity' },
  { name: 'WHEAT',   oandaInstrument: 'WHEAT_USD',  ticker: 'ZW=F', assetClass: 'commodity' },
  { name: 'CORN',    oandaInstrument: 'CORN_USD',   ticker: 'ZC=F', assetClass: 'commodity' },
  { name: 'SUGAR',   oandaInstrument: 'SUGAR_USD',  ticker: 'SB=F', assetClass: 'commodity' },
];

const OANDA_BAR_COUNT  = 800;  // ~3 years of trading days (5000 max per Oanda request)

// ── M15 realized-vol pipeline ─────────────────────────────────────────────────
const M15_GRAN        = 'M15';
const M15_BACKFILL_MS = 2 * 365.25 * 24 * 60 * 60 * 1000;  // 2-year backfill window
const RV_MAX_DAYS     = 500;                                  // days to keep in KV
const RV_KV_PREFIX    = 'vol_rv2_';                           // v2: GK per M15 bar (was close-to-close)
const GK_ADJ_SCHED    = 2 * Math.LN2 - 1;                   // 2ln2−1 ≈ 0.3863

// Time (UTC) at which the daily forecast runs: after the OANDA D bar closes (17:00 New York = 21:00 UTC in
// EDT, 22:00 UTC in EST) plus a buffer. 22:00 sharp in EST raced the close: fetchOHLCOanda keeps only
// complete bars, so a run on the 22:00 tick could drop that day's bar. VOL_FORECAST_UTC takes "HH:MM" or an
// hour ("22" = 22:00).
const [TARGET_HOUR_UTC, TARGET_MIN_UTC = 0] = String(process.env.VOL_FORECAST_UTC ?? '22:15').split(':').map(Number);
export const volForecastPastCutoff = d => d.getUTCHours() * 60 + d.getUTCMinutes() >= TARGET_HOUR_UTC * 60 + TARGET_MIN_UTC;
const TARGET_LABEL = `${String(TARGET_HOUR_UTC).padStart(2, '0')}:${String(TARGET_MIN_UTC).padStart(2, '0')}`;

// ── In-memory cache ───────────────────────────────────────────────────────────
export const forecastState = {
  latest:    null,   // most recent forecast object
  history:   [],     // last 5 forecasts, newest first
  ohlcCache: {},     // name → OHLC bars array, kept for YZ on-demand compute
  ladderOhlcCache: {},   // name → OANDA D bars for the ladder family where they differ from ohlcCache (cash indices)
};

// Cash indices whose incumbent runs on Yahoo cash-session bars: the ladder family (and the HAR shadow, the IV-adjusted
// export) is built from OANDA NY-close bars instead, the bars its widths were fitted on (plans/DATA_SPEC.md fault 2:
// Yahoo cash σ is 14-28% low, HL p75 passed 40-58% of days). NQ joined them on 2026-12-30 (DATA_SPEC fault 36): NQ=F jumps 1-3% at every
// quarterly roll, which reads as volatility for ten sessions (1.60% against 1.36% in December 2026).
// The chosen (persistence) forecast reads these bars too since the same day; until then it was fed the cash bars.
export const LADDER_OANDA_INDICES = new Set(['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100']);
async function fetchLadderBars(cfg) {
  if (!LADDER_OANDA_INDICES.has(cfg.name) || !process.env.OANDA_KEY) return null;
  try { return await fetchOHLCOanda(cfg.oandaInstrument); }
  catch (e) { console.warn(`[VOL-FORECAST] ${cfg.name} ladder bars (OANDA) failed: ${e.message} — ladder falls back to the incumbent bars`); return null; }
}

// ── Date helpers ──────────────────────────────────────────────────────────────
const DOW_NAMES   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December'];

function nextTradingDay(from) {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

function formatSessionLabel(date) {
  const dow = DOW_NAMES[date.getUTCDay()];
  const mon = MONTH_NAMES[date.getUTCMonth()];
  return `${dow.toUpperCase()}, ${mon} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

// ── Oanda fetch (primary) ─────────────────────────────────────────────────────

async function fetchOHLCOanda(instrument) {
  const bars = (await oandaCandlesRaw(instrument, { granularity: 'D', count: OANDA_BAR_COUNT, price: 'M' }, { timeoutMs: 20_000, label: st => `Oanda HTTP ${st} for ${instrument}` }))
    .filter(c => c.complete && c.mid)
    .map(c => ({
      open:  parseFloat(c.mid.o),
      high:  parseFloat(c.mid.h),
      low:   parseFloat(c.mid.l),
      close: parseFloat(c.mid.c),
      date:  (c.time || '').slice(0, 10),   // for date-aligned IV join (HAR-IV / GVZ)
    }))
    .filter(b => b.close > 0);
  if (bars.length < 60) throw new Error(`Only ${bars.length} valid bars for ${instrument}`);
  return bars;
}

// ── Yahoo Finance fetch (fallback) ────────────────────────────────────────────
async function fetchOHLCYahoo(ticker) {
  const data = await yahooChart(ticker, 'range=3y&interval=1d', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MacroFX/1.0; +https://macrofxmodel.com)' }, label: s => `Yahoo HTTP ${s} for ${ticker}` });
  const result = data.chart?.result?.[0];
  if (!result) throw new Error(`No chart data for ${ticker}`);
  const ts = result.timestamp ?? [];
  const q  = result.indicators.quote[0];
  const bars = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open[i], h = q.high[i], l = q.low[i], c = q.close[i];
    if (o == null || h == null || l == null || c == null) continue;
    if (h <= 0 || l <= 0 || c <= 0 || o <= 0) continue;
    bars.push({ open: o, high: h, low: l, close: c, date: new Date(ts[i] * 1000).toISOString().slice(0, 10) });
  }
  if (bars.length < 60) throw new Error(`Only ${bars.length} valid bars for ${ticker}`);
  // Futures only: from 18:00 New York Yahoo overwrites the finished day with the new session (js/yahooFuturesDay.js)
  if (ticker.endsWith('=F') && newestBarIsNextSession(bars, Date.now())) {
    let hours = [];
    try {
      const r = (await yahooChart(ticker, 'range=5d&interval=60m', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MacroFX/1.0; +https://macrofxmodel.com)' }, label: s => `Yahoo HTTP ${s} for ${ticker} hourly` })).chart?.result?.[0];
      const h = r?.indicators?.quote?.[0];
      hours = (r?.timestamp ?? []).map((t, i) => ({ t: t * 1000, open: h.open[i], high: h.high[i], low: h.low[i], close: h.close[i] }));
    } catch (e) { console.warn(`[VOL-FORECAST] ${ticker} hourly bars failed: ${e.message}`); }
    const fixed = restoreFinishedDay(bars, Date.now(), hours);
    console.log(`[VOL-FORECAST] ${ticker}: the finished day ${bars.at(-1).date} ${fixed.length === bars.length ? 'rebuilt from hourly bars' : 'left out (no hourly bars)'}`);
    return fixed;
  }
  return bars;
}

// Dispatcher: Oanda if key is available, unless instrument sets preferYahoo.
// An Oanda failure (transient Cloudflare 520s, outages) retries once, then
// FALLS BACK to the instrument's Yahoo ticker instead of throwing — a dead
// Oanda edge must not blank gold + every FX pair out of the daily forecast
// while the preferYahoo indices sail through (seen live 2025-08: every
// Oanda-sourced instrument 520'd and vanished from today.html / Vol Forecast
// v2 until the next day's run). Returns { bars, source }.
async function fetchOHLC(cfg) {
  if (process.env.OANDA_KEY && !cfg.preferYahoo) {
    try {
      return { bars: await fetchOHLCOanda(cfg.oandaInstrument), source: 'oanda' };
    } catch (e1) {
      await new Promise(r => setTimeout(r, 2000));
      try {
        return { bars: await fetchOHLCOanda(cfg.oandaInstrument), source: 'oanda' };
      } catch (e2) {
        console.warn(`[VOL-FORECAST] ${cfg.name} Oanda failed twice (${e2.message}) — falling back to Yahoo ${cfg.ticker}`);
        return { bars: await fetchOHLCYahoo(cfg.ticker), source: 'yahoo-fallback' };
      }
    }
  }
  return { bars: await fetchOHLCYahoo(cfg.ticker), source: 'yahoo' };
}

// ── M15 bar fetching (batched) ────────────────────────────────────────────────
// Fetches M15 bars from `fromIso` forward in 5000-bar chunks.
// Returns the raw Oanda candle objects (with .time and .mid fields).
async function fetchM15Batched(instrument, fromIso) {
  const allBars = [];
  let cursor    = fromIso;
  const toMs    = Date.now();

  while (new Date(cursor).getTime() < toMs) {
    const bars = (await oandaCandlesRaw(instrument, { granularity: M15_GRAN, from: cursor, count: 5000, price: 'M' }, { timeoutMs: 30_000, label: st => `Oanda M15 HTTP ${st} for ${instrument}` })).filter(c => c.complete && c.mid);
    if (bars.length === 0) break;

    allBars.push(...bars);

    if (bars.length < 5000) break;   // partial batch → at current time

    // Advance cursor past last received bar
    const lastMs = new Date(bars.at(-1).time).getTime();
    cursor = new Date(lastMs + 15 * 60 * 1000).toISOString();

    await new Promise(r => setTimeout(r, 120));  // be polite to Oanda
  }

  return allBars;
}

// ── Convert M15 bars → daily realized variance ────────────────────────────────
// Chains log-returns across consecutive bars, assigns each return to the
// UTC date of the later bar, sums squared returns per day.
// Applies Garman-Klass to each M15 bar individually and sums per UTC day.
// Using each bar's own O,H,L,C rather than bar-to-bar closes means:
//   • Intraday spikes within a 15-min window are captured via H-L
//   • Missing overnight/weekend bars contribute zero (no movement assumed)
//   • No chaining required — each bar is independent
function barsToDailyRV(m15bars) {
  if (m15bars.length < 1) return [];

  const sorted = m15bars.slice().sort((a, b) => a.time.localeCompare(b.time));
  const rvMap  = new Map();

  for (const bar of sorted) {
    const h = parseFloat(bar.mid.h);
    const l = parseFloat(bar.mid.l);
    const o = parseFloat(bar.mid.o);
    const c = parseFloat(bar.mid.c);
    if (h <= 0 || l <= 0 || o <= 0 || c <= 0) continue;
    if (h < l) continue;   // bad bar

    const lnHL = Math.log(h / l);
    const lnCO = Math.log(c / o);
    if (!isFinite(lnHL) || !isFinite(lnCO) || lnHL > 0.15) continue;

    const gk   = Math.max(0.5 * lnHL * lnHL - GK_ADJ_SCHED * lnCO * lnCO, 0);
    const date = bar.time.substring(0, 10);
    rvMap.set(date, (rvMap.get(date) ?? 0) + gk);
  }

  return Array.from(rvMap.entries())
    .map(([date, rv]) => ({ date, rv }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter(d => d.rv > 0);
}

// ── Daily RV series: load from KV, backfill / update, save ───────────────────
async function getDailyRV(cfg) {
  const kvKey = RV_KV_PREFIX + cfg.name;

  // Load stored series
  let rvSeries = [];
  try {
    const raw = await kv.get(kvKey);
    if (raw) rvSeries = JSON.parse(raw);
  } catch (e) {
    console.error(`[VOL-FORECAST] RV KV read error ${cfg.name}:`, e.message);
  }

  // Check if already current (last stored date ≥ yesterday UTC)
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().substring(0, 10);
  const lastDate  = rvSeries.at(-1)?.date ?? null;
  if (lastDate && lastDate >= yesterday) {
    console.log(`[VOL-FORECAST] ${cfg.name} RV cache current (${lastDate}, ${rvSeries.length} days)`);
    return rvSeries;
  }

  // Fetch from start of last stored date (re-anchors the first return chain)
  // or from 2 years ago for a full backfill.
  const fromIso = lastDate
    ? new Date(lastDate + 'T00:00:00Z').toISOString()
    : new Date(Date.now() - M15_BACKFILL_MS).toISOString();

  const batchLabel = lastDate ? `update from ${lastDate}` : '2-year backfill';
  console.log(`[VOL-FORECAST] ${cfg.name} M15 fetch — ${batchLabel} …`);

  const newBars = await fetchM15Batched(cfg.oandaInstrument, fromIso);
  if (newBars.length === 0) {
    console.warn(`[VOL-FORECAST] ${cfg.name} M15 fetch returned no bars`);
    return rvSeries;
  }

  // Merge new daily RVs into stored series (deduplicate by date — latest wins)
  const newRVs = barsToDailyRV(newBars);
  const merged = new Map(rvSeries.map(d => [d.date, d.rv]));
  for (const { date, rv } of newRVs) merged.set(date, rv);

  rvSeries = Array.from(merged.entries())
    .map(([date, rv]) => ({ date, rv }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-RV_MAX_DAYS);

  try {
    await kv.put(kvKey, JSON.stringify(rvSeries));
    console.log(`[VOL-FORECAST] ${cfg.name} RV stored: ${rvSeries.length} days (last: ${rvSeries.at(-1)?.date})`);
  } catch (e) {
    console.error(`[VOL-FORECAST] RV KV write error ${cfg.name}:`, e.message);
  }

  return rvSeries;
}

// ── Scheduled-event fetch (news multiplier source) ────────────────────────────
// Sources the FREE ForexFactory feed via the econCalendar brick (Finnhub's
// /calendar/economic is premium and 403s on a free key — the reason the news
// multiplier was silently stuck at 1×, i.e. no event-day range widening). The
// brick returns the whole week in the app's normalized shape ({country (Finnhub
// code), event, impact, time, ms, …}); we filter to the target session's UTC
// date. `detectNewsMultiplier` reads country==='US' + impact + event, all present.
async function fetchNewsEvents(targetDate) {
  const d = targetDate.toISOString().split('T')[0];
  const res = await _fetchWeekEvents({ finnhubKey: process.env.FINNHUB_KEY });
  if (!res.ok) {
    // NULL, not []. An empty array is a positive statement that the calendar was read
    // and the day is clear, which the ladder prices at ~x0.90. A dead feed returning
    // [] would apply that quiet-day discount to every instrument with no way to tell.
    console.error(`[NEWS-EVENTS] ${d}: calendar feed unavailable — ${res.error}`);
    return null;
  }
  // The feed is ONE week, Sunday to Saturday. Monday's forecast is made on Friday night, when it still holds the week that is ending: no row for Monday then means
  // "not out yet", not "a clear day". Every Monday from at least 2 Nov 2026 was priced as a quiet day this way (lines 2 to 8% narrow). plans/DATA_SPEC.md fault 39.
  if (!_holdsDay(res.events, d)) { console.log(`[NEWS-EVENTS] ${d}: the calendar held ends before this session, so its releases are not known yet`); return null; }
  const events  = res.events.filter(e => (e.time || '').startsWith(d));
  const usEvents = events.filter(e => e.country === 'US');
  console.log(`[NEWS-EVENTS] ${d} (${res.source}): ${events.length} total, ${usEvents.length} US — ${
    usEvents.map(e => `"${e.event}" (${e.impact ?? '?'})`).join(', ') || 'none'}`);
  return events;
}

// On-demand OHLC cache warm. The daily `runVolForecast` fills `ohlcCache`, but a
// mid-day restart warms `latest` from KV WITHOUT it (ohlcCache is in-memory only)
// and skips the immediate recompute when today's forecast is already cached — so
// anything needing raw bars (the C+Z zone export) would 202 for hours until the
// next scheduled run. This fills the cache on demand via the same `fetchOHLC` path.
// Idempotent + single-flight so concurrent callers share one fetch, and partial
// (some instruments failed) is fine — the zone builder skips short series.
let _ohlcWarmInFlight = null;
// The bars the LADDER family should use: OANDA for the cash indices (fault 2), else the incumbent bars.
export async function ensureLadderOhlcCache() {
  const base = await ensureOhlcCache();
  for (const cfg of INSTRUMENTS) {
    if (LADDER_OANDA_INDICES.has(cfg.name) && !forecastState.ladderOhlcCache[cfg.name]) {
      const b = await fetchLadderBars(cfg);
      if (b) forecastState.ladderOhlcCache[cfg.name] = b;
    }
  }
  return { ...base, ...forecastState.ladderOhlcCache };
}

export async function ensureOhlcCache() {
  if (Object.keys(forecastState.ohlcCache).length > 0) return forecastState.ohlcCache;
  if (_ohlcWarmInFlight) return _ohlcWarmInFlight;
  _ohlcWarmInFlight = (async () => {
    let n = 0;
    for (const cfg of INSTRUMENTS) {
      try {
        forecastState.ohlcCache[cfg.name] = (await fetchOHLC(cfg)).bars;
        n++;
        await new Promise(r => setTimeout(r, 120));   // be polite to Oanda (matches runVolForecast)
      } catch (e) {
        console.warn(`[VOL-FORECAST] ohlc warm ${cfg.name} failed: ${e.message}`);
      }
    }
    console.log(`[VOL-FORECAST] ohlcCache warmed on demand: ${n}/${INSTRUMENTS.length}`);
    return forecastState.ohlcCache;
  })().finally(() => { _ohlcWarmInFlight = null; });
  return _ohlcWarmInFlight;
}

// Most recent good forecast entry for an instrument, searching latest → history.
// A carried entry counts (it IS the last good data) but keeps its ORIGINAL
// session date, so `carried_from` always names the session the numbers were
// actually computed for, however many failed runs it has ridden through.
function _lastGoodForecastFor(name) {
  const seen = new Set();
  for (const fc of [forecastState.latest, ...forecastState.history]) {
    if (!fc || seen.has(fc)) continue;
    seen.add(fc);
    const f = fc.instruments?.[name];
    if (f) return { f, date: f.carried_from ?? fc.session_date };
  }
  return null;
}

// ── Carry drift (the observable one) ─────────────────────────────────────────
// `driftAnatomy`'s carry block has existed since the drift work but nothing ever
// supplied it, so every live reading shipped with `carry: null`. This fills it.
//
// Both sources are read ONCE per run and shared across instruments: the broker
// snapshot is a single KV read, and the interbank legs are 8 FRED series, not 8
// per pair. Financing history is keyed by OANDA instrument name (`EUR_USD`),
// which is why `cfg.oandaInstrument` is the lookup and not `cfg.name`.
//
// Failure here must never cost a forecast — same contract as the HAR shadow
// above. Every path returns a map (possibly empty) and the caller attaches
// whatever it got, so a dead FRED key degrades the carry block to null rather
// than dropping the session's volatility numbers.
const _FINANCING_KV = 'oanda_financing_history';
// Only the newest print is used, but FRED needs a start date; a few years keeps
// the response small while still covering a series that publishes with a lag.
const RATE_FROM_DATE = '2022-01-01';

async function _loadCarryDrift() {
  const out = {};

  // 1. Broker financing — the tradeable number, captured daily.
  let broker = null, brokerDate = null;
  try {
    const raw = await kv.get(_FINANCING_KV);
    const days = raw ? (JSON.parse(raw)?.days ?? []) : [];
    const last = days.at(-1);
    if (last?.rates) { broker = last.rates; brokerDate = last.date; }
  } catch (e) { console.warn('[VOL-FORECAST] financing history unreadable:', e.message); }

  // 2. Interbank short rates — theoretical, monthly, and the leg that has gone
  //    stale before in this repo, so the date rides along for the age gate.
  const rates = {};
  const fredKey = process.env.FRED_KEY || process.env.FRED_API_KEY;
  if (fredKey) {
    for (const [ccy, seriesId] of Object.entries(RATE_DIFF_UNIVERSE)) {
      try {
        // NOTE the signature: (seriesId, fromDate, fredKey) — passing the key
        // second throws "FRED key not set" into the catch below and leaves every
        // currency silently unpriced. And it returns a date->value MAP in
        // ascending order, not an array, so the newest observation is the last
        // ENTRY rather than `.at(-1)` on something that has no such method.
        const obs = await fetchFredSeries(seriesId, RATE_FROM_DATE, fredKey);
        const last = [...(obs?.entries?.() ?? [])].at(-1);
        if (last && Number.isFinite(last[1])) rates[ccy] = { pct: last[1], asOf: last[0] };
      } catch (e) { console.warn(`[VOL-FORECAST] rate ${ccy} (${seriesId}):`, e.message); }
    }
  }

  const now = Date.now();
  for (const cfg of INSTRUMENTS) {
    // Only FX has two currency legs. Gold and the indices have no carry in this
    // sense — a synthetic leg for them would be a number with no referent.
    if (cfg.assetClass !== 'fx' || cfg.name.length !== 6) continue;
    const base = cfg.name.slice(0, 3), quote = cfg.name.slice(3, 6);
    const bf = broker?.[cfg.oandaInstrument];
    const r = resolveCarryDrift({
      pair: cfg.name, base, quote,
      // OANDA reports financing as FRACTIONS; carryDrift wants percent, the same
      // x100 `carryEngine.financingHaircut` applies to the identical field.
      broker: bf && Number.isFinite(bf.longRate) && Number.isFinite(bf.shortRate)
        ? { longRatePct: bf.longRate * 100, shortRatePct: bf.shortRate * 100, asOf: brokerDate }
        : undefined,
      interbank: (rates[base] && rates[quote])
        ? { basePct: rates[base].pct, quotePct: rates[quote].pct,
            baseAsOf: rates[base].asOf, quoteAsOf: rates[quote].asOf }
        : undefined,
      now,
    });
    if (r.source || r.refused.length) out[cfg.name] = r;
  }
  const usable = Object.values(out).filter(r => r.source).length;
  console.log(`[VOL-FORECAST] carry drift: ${usable}/${Object.keys(out).length} pairs priced`
    + (brokerDate ? ` (broker ${brokerDate})` : ' (no broker snapshot)'));
  return out;
}

// ── Core computation ──────────────────────────────────────────────────────────
export async function runVolForecast(targetDate) {
  const target = targetDate ?? new Date(_applicableSessionDate(new Date()) + 'T12:00:00Z');
  const utcDow = target.getUTCDay();

  const events  = await fetchNewsEvents(target);
  const { mult: newsMult, label: newsLabel } = detectNewsMultiplier(events ?? []);
  // The fitted ladder buckets the day rather than scaling by a one-sided multiplier
  // (it has a real, sub-1.0 value for a day with no US Major release). Derived from
  // the same event list, so the two conditioning paths can never disagree about
  // WHICH events are on — only about how to price them.
  // Tagged PER INSTRUMENT inside the loop below — an AUD pair is graded on AU
  // releases as well as US ones.

  const sessionDate  = target.toISOString().split('T')[0];
  const sessionLabel = formatSessionLabel(target);
  const dataSource   = process.env.OANDA_KEY ? 'oanda' : 'yahoo';

  // Resolved once for the whole run and handed to each instrument below.
  let carryByPair = {};
  try { carryByPair = await _loadCarryDrift(); }
  catch (e) { console.warn('[VOL-FORECAST] carry drift unavailable:', e.message); }

  const instruments = {};
  const errors      = [];
  const harivDiag   = {};   // per-IV-instrument HAR-IV outcome, surfaced in meta for live diagnosis

  for (const cfg of INSTRUMENTS) {
    try {
      const { bars: ohlc, source: instSource } = await fetchOHLC(cfg);
      forecastState.ohlcCache[cfg.name] = ohlc;
      const ladderBars = await fetchLadderBars(cfg);
      if (ladderBars) forecastState.ladderOhlcCache[cfg.name] = ladderBars;
      const eventTag = detectEventTagFor(events, cfg.name);
      const f    = computeForecast(ohlc, cfg.assetClass, newsMult,
        { instrument: cfg.name, eventTag, drift: { carry: carryByPair[cfg.name] }, ladderOhlc: ladderBars ?? undefined });
      if (HAR_SHADOW_ON) {
        // Shadow must never break the primary forecast: any HAR failure → null.
        try { f.har = harShadowFields(ohlc, cfg.assetClass, newsMult); }
        catch (e) { f.har = null; console.warn(`[VOL-FORECAST] ${cfg.name} HAR shadow failed: ${e.message}`); }
      }
      if (HARLOG_SHADOW_ON) {
        try { f.harLog = harLogShadowFields(ladderBars ?? ohlc, cfg.assetClass, newsMult); }
        catch (e) { f.harLog = null; console.warn(`[VOL-FORECAST] ${cfg.name} HAR-log shadow failed: ${e.message}`); }
      }
      // COG-v2 gold σ: HAR-IV from the GVZ implied-vol series (indices/gold that have
      // a listed IV index). Additive — attaches `f.harIv`; the primary never moves.
      if (HARIV_SHADOW_ON) {
        const code = IV_INDEX_BY_INSTRUMENT[cfg.name];
        const fredKey = process.env.FRED_KEY || process.env.FRED_API_KEY;
        if (code) {
          // Record why f.harIv did / didn't populate, so the COG-v2 fallback can be
          // diagnosed live (via meta.hariv_diag) instead of guessed across a deploy.
          if (!fredKey) { harivDiag[cfg.name] = 'no_fred_key'; }
          else if (!ohlc[0]?.date) { harivDiag[cfg.name] = 'no_bar_date'; }
          else {
            try {
              const ivMap = await fetchFredSeries(code, ohlc[0].date, fredKey);
              const ivPct = forwardFillToDates(ohlc.map(b => b.date), ivMap);
              const ivN   = ivPct.filter(Number.isFinite).length;
              f.harIv = harIvShadowFields(ohlc, ivPct, cfg.assetClass, newsMult);
              if (f.harIv) { f.harIv.iv_index = code; harivDiag[cfg.name] = `ok (${code}, ${ivN} obs)`; }
              else         { harivDiag[cfg.name] = `shadow_null (${code}, ${ivN} obs of ${ohlc.length} bars)`; }
            } catch (e) {
              f.harIv = null;
              harivDiag[cfg.name] = `fetch_failed: ${e.message}`;
              console.warn(`[VOL-FORECAST] ${cfg.name} HAR-IV shadow failed: ${e.message}`);
            }
          }
        }
      }
      f.data_source = instSource;   // per-instrument: 'oanda' | 'yahoo' | 'yahoo-fallback'
      instruments[cfg.name] = f;
      console.log(`[VOL-FORECAST]  ${cfg.name.padEnd(6)} vol=${f.vol_annual.toFixed(2)}%  HL=${f.hl_median}–${f.hl_75}%  OC=${f.oc_median}–${f.oc_75}%  ${f.har ? `har=${f.har.vol_annual.toFixed(2)}%  ` : ''}${f.harLog ? `harLog=${f.harLog.vol_annual.toFixed(2)}%  ` : ''}[${instSource}]`);
    } catch (err) {
      console.error(`[VOL-FORECAST] ${cfg.name} error: ${err.message}`);
      errors.push({ name: cfg.name, error: err.message });
      // Last line of defence: even with the Yahoo fallback dead too, DON'T drop
      // the instrument — carry the most recent good forecast forward, flagged
      // stale. A day-old vol forecast is far more useful than a vanished card
      // (daily-brief consumers skip instruments that aren't in this object).
      const prev = _lastGoodForecastFor(cfg.name);
      if (prev) {
        const { range_line: _line, ...held } = prev.f;   // an earlier session's range line does not come with it (js/core/rangeLine.js stamps, or carries, this session's own)
        instruments[cfg.name] = { ...held, stale: true, carried_from: prev.date };
        console.warn(`[VOL-FORECAST] ${cfg.name} carrying forward forecast from ${prev.date}`);
      }
    }
  }

  let forecast = {
    ok:            Object.keys(instruments).length > 0,
    session_date:  sessionDate,
    session_label: sessionLabel,
    computed_at:   new Date().toISOString(),
    instruments,
    meta: {
      dow_label:   DOW_NAMES[utcDow],
      news_flag:   newsLabel,
      news_mult:   newsMult,
      calendar_known: Array.isArray(events),   // false = made before the session's week was on the calendar: priced x1.0, and made again once it is (_calendarTick)
      data_source: dataSource,
      ...(Object.keys(harivDiag).length ? { hariv_diag: harivDiag } : {}),
      ...(errors.length ? { errors } : {}),
    },
  };

  // THE RANGE LINE (js/core/rangeLine.js): server.js hands over a stamp function; with the switch off it returns this very object, so nothing changes.
  if (typeof forecastState.stampLine === 'function') {
    try { forecast = (await forecastState.stampLine(forecast, forecastState.latest)) ?? forecast; }
    catch (e) { console.warn('[VOL-FORECAST] range line stamp failed, the export line stands:', e.message); }
  }

  // Persist to KV
  const json = JSON.stringify(forecast);
  try {
    await kv.put('vol_forecast_latest', json);
    await kv.put(`vol_forecast_${sessionDate}`, json);

    // Update compact index (used by the archive table on the dashboard).
    // Each entry: { date, label, computed_at, <instrument>: vol_annual, ... }
    const indexEntry = { date: sessionDate, label: forecast.session_label, computed_at: forecast.computed_at };
    for (const [sym, f] of Object.entries(instruments)) {
      if (f.stale) continue;   // carried-forward copy of an older session — don't record it as this session's forecast
      indexEntry[sym] = { vol: f.vol_annual, hl_med: f.hl_median, hl_75: f.hl_75, oc_med: f.oc_median, oc_75: f.oc_75 };
    }
    const idx    = (await readForecastIndex(kv)) ?? [];   // core read (js/core/volForecast.js), same parse
    const deduped = [indexEntry, ...idx.filter(e => e.date !== sessionDate)].slice(0, 120);
    await kv.put('vol_forecast_index', JSON.stringify(deduped));
  } catch (err) {
    console.error('[VOL-FORECAST] KV write error:', err.message);
  }

  // Update in-memory cache
  forecastState.latest  = forecast;
  forecastState.history = [forecast, ...forecastState.history].slice(0, 5);

  const n = Object.keys(instruments).length;
  console.log(`[VOL-FORECAST] ${sessionLabel}  ${n} instruments  source=${dataSource}  news=${newsLabel ?? '—'}`);
  return forecast;
}

// ── Session status (intraday tracking vs forecast) ────────────────────────────

// Ratio of expected |O-C| to expected H-L from BM theory: HN_P50 / BM_P50
const EXPECTED_DIRECTIONALITY = 0.6745 / 1.572 * 100;  // ~42.9%

// Anchor the open to the first H1 bar at/after London midnight (00:00
// Europe/London — 23:00 UTC in BST, 00:00 UTC in GMT). This is the SAME
// DST-safe anchor the per-line book, the volatility-bot plan and the Daily
// Brief use (`londonMidnightSec` / `fetchSessionOpenLondon`) — defined once so
// every consumer forecasts from the identical open. London midnight is a quiet
// mid-Asia hour, deliberately chosen to avoid session-open volatility.
// High = rolling max of all H1 highs since the anchor; Low = rolling min;
// Close = last available H1 bar's close (current price). For markets closed at
// the anchor (some equity indices) the first available bar becomes the anchor.
// `window` (optional) pins an explicit session: { fromSec, toSec } = that London day's midnight → next midnight.
// Default (no window) is unchanged: everything since the most recent London midnight.
async function fetchMidnightAnchoredBar(instrument, window = null) {
  const midnight = new Date((window?.fromSec ?? londonMidnightSec()) * 1000);
  const q = { granularity: 'H1', from: midnight.toISOString(), price: 'M', to: window?.toSec ? new Date(window.toSec * 1000).toISOString() : null };
  // Include incomplete bars — the in-progress hour contributes to H/L/C.
  let candles = (await oandaCandlesRaw(instrument, q, { timeoutMs: 15_000, label: 'Oanda HTTP' })).filter(c => c.mid);
  if (window?.toSec) candles = candles.filter(c => Date.parse(c.time) / 1000 < window.toSec);
  if (candles.length === 0) throw new Error('No bars since midnight');

  const open  = parseFloat(candles[0].mid.o);  // London-midnight (or first-available) anchor
  const high  = Math.max(...candles.map(c => parseFloat(c.mid.h)));
  const low   = Math.min(...candles.map(c => parseFloat(c.mid.l)));
  const last  = candles.at(-1);
  const close = parseFloat(last.mid.c);

  return {
    open, high, low, close,
    complete:    !!last.complete,
    time:        last.time,
    anchor_time: candles[0].time,
    bar_count:   candles.length,
    bars:        candles,   // raw H1 candles for reach-time computation
  };
}

function computeSessionMetrics(bar, fc, bars = []) {
  const { open: o, high: h, low: l, close: c } = bar;
  const r2 = x => Math.round(x * 100) / 100;

  const hl  = r2((h - l) / o * 100);
  const oc  = r2((c - o) / o * 100);    // signed
  const oh  = r2((h - o) / o * 100);    // always ≥ 0
  const ol  = r2((o - l) / o * 100);    // always ≥ 0
  const dir = r2(hl > 0 ? Math.abs(oc) / hl * 100 : 0);

  // vs forecast medians
  const hlVsMed = r2(hl - (fc.ladder_flat?.hl_p50 ?? fc.hl_median));
  const hlVs75  = r2(hl - (fc.ladder_flat?.hl_p75 ?? fc.hl_75));

  // ONE definition (T7b, 2026-09-22): the fitted ladder's O-H / O-L -- the lines the
  // brief prices, the bots trade and the chart draws -- so "median band reached at
  // 07:00" in the drawer is about the same line the drawer quotes. Falls back to the
  // drift-adjusted v2 targets, then the symmetric O-C, only when no ladder was built.
  const lf = fc.ladder_flat;
  const ohTargetMed = lf?.oh_p50 ?? fc.oh_v2_median ?? fc.oc_median;
  const ohTarget75  = lf?.oh_p75 ?? fc.oh_v2_75    ?? fc.oc_75;
  const olTargetMed = lf?.ol_p50 ?? fc.ol_v2_median ?? fc.oc_median;
  const olTarget75  = lf?.ol_p75 ?? fc.ol_v2_75    ?? fc.oc_75;

  // Remaining vs targets (absolute one-sided expected move)
  const ocRem = r2(Math.max(fc.oc_median - Math.abs(oc), 0));
  const ohRem = r2(Math.max(ohTargetMed - oh, 0));
  const olRem = r2(Math.max(olTargetMed - ol, 0));

  // Ratios of actual to asymmetric target (%)
  const ohRatio = r2(ohTargetMed > 0 ? oh / ohTargetMed * 100 : 0);
  const olRatio = r2(olTargetMed > 0 ? ol / olTargetMed * 100 : 0);

  // Reach times — walk H1 bars chronologically.
  // For directional levels (O-H, O-L, O-C): use bar CLOSE to avoid spike false-triggers.
  // For range levels (H-L): use rolling high/low as the range grows bar by bar.
  let ohReachedAt = null, olReachedAt = null, ocReachedAt = null;
  let oh75ReachedAt = null, ol75ReachedAt = null, oc75ReachedAt = null;
  let hlMedReachedAt = null, hl75ReachedAt = null;

  if (bars.length > 0) {
    const oc_med_p = fc.oc_median > 0 ? fc.oc_median / 100 * o : Infinity;
    const oc_75_p  = fc.oc_75    > 0 ? fc.oc_75    / 100 * o : Infinity;
    const oh_med_p = ohTargetMed  > 0 ? ohTargetMed  / 100 * o : Infinity;
    const oh_75_p  = ohTarget75   > 0 ? ohTarget75   / 100 * o : Infinity;
    const ol_med_p = olTargetMed  > 0 ? olTargetMed  / 100 * o : Infinity;
    const ol_75_p  = olTarget75   > 0 ? olTarget75   / 100 * o : Infinity;
    const hl_med_p = fc.hl_median > 0 ? fc.hl_median / 100 * o : Infinity;
    const hl_75_p  = fc.hl_75    > 0 ? fc.hl_75    / 100 * o : Infinity;

    let rollingHigh = o, rollingLow = o;

    for (const b of bars) {
      const bC = parseFloat(b.mid.c);
      const bH = parseFloat(b.mid.h);
      const bL = parseFloat(b.mid.l);
      rollingHigh = Math.max(rollingHigh, bH);
      rollingLow  = Math.min(rollingLow,  bL);
      const rollingHL = rollingHigh - rollingLow;

      if (!ohReachedAt   && (bC - o) >=  oh_med_p)            ohReachedAt   = b.time;
      if (!olReachedAt   && (o - bC) >=  ol_med_p)            olReachedAt   = b.time;
      if (!ocReachedAt   && Math.abs(bC - o) >= oc_med_p)     ocReachedAt   = b.time;
      if (!oh75ReachedAt && (bC - o) >=  oh_75_p)             oh75ReachedAt = b.time;
      if (!ol75ReachedAt && (o - bC) >=  ol_75_p)             ol75ReachedAt = b.time;
      if (!oc75ReachedAt && Math.abs(bC - o) >= oc_75_p)      oc75ReachedAt = b.time;
      if (!hlMedReachedAt && rollingHL >= hl_med_p)            hlMedReachedAt = b.time;
      if (!hl75ReachedAt  && rollingHL >= hl_75_p)             hl75ReachedAt  = b.time;
    }
  }

  // Bias
  const ohR = ohRatio / 100, olR = olRatio / 100;
  let bias, biasDetail;
  if      (olR > 1.25 && ohR < 0.55) { bias = 'Strong bearish'; biasDetail = 'downside leg dominating, upside contained'; }
  else if (ohR > 1.25 && olR < 0.55) { bias = 'Strong bullish'; biasDetail = 'upside leg dominating, downside contained'; }
  else if (olR > 1.0  && ohR < 0.75) { bias = 'Bearish bias';   biasDetail = 'downside extended'; }
  else if (ohR > 1.0  && olR < 0.75) { bias = 'Bullish bias';   biasDetail = 'upside extended'; }
  else if (ohR > 0.8  && olR > 0.8 ) { bias = 'Two-way';        biasDetail = 'both sides active'; }
  else                                 { bias = 'Neutral';        biasDetail = 'session developing'; }

  // Shape
  let shape;
  if      (dir > 65) shape = 'Highly directional';
  else if (dir > 43) shape = 'Moderate direction';
  else if (dir > 25) shape = 'Two-way / balanced';
  else               shape = 'Very two-way / choppy';

  // Outlook
  const hlConsumed = fc.hl_median > 0 ? hl / fc.hl_median : 0;
  let outlook;
  if      (hlConsumed > 0.85 && dir < 30) outlook = 'Most range consumed with little direction — likely to close near open.';
  else if (hlConsumed > 0.85 && dir > 55) outlook = 'Most range consumed directionally — trend continuation possible but extended.';
  else if (hlConsumed > 0.85)             outlook = 'Most range consumed — session likely winding down.';
  else if (hlConsumed > 0.60 && dir > 50) outlook = 'Significant range consumed directionally — watch for continuation vs. reversal.';
  else if (hlConsumed > 0.60)             outlook = 'Good range consumed — session dynamics established.';
  else if (hlConsumed < 0.25)             outlook = 'Minimal range so far — session still developing.';
  else                                     outlook = 'Moderate range consumed — more movement expected.';

  return {
    hl, oc, oh, ol, dir,
    hl_vs_med: hlVsMed, hl_vs_75: hlVs75,
    oc_rem: ocRem, oh_rem: ohRem, ol_rem: olRem,
    oh_ratio: ohRatio, ol_ratio: olRatio,
    oh_target_med: r2(ohTargetMed), oh_target_75: r2(ohTarget75),
    ol_target_med: r2(olTargetMed), ol_target_75: r2(olTarget75),
    drift_d: fc.drift_d ?? 0,
    // Full precision: rounded to 2 decimals it read 1.12 for EURUSD at 1.11799, ~20 pips off, and js/levels.js and the
    // desk pipeline build price levels from it (fixed 2026-11-03).
    anchor_open: Number.isFinite(+o) ? Number((+o).toPrecision(10)) : null,
    oh_reached_at:    ohReachedAt,
    ol_reached_at:    olReachedAt,
    oc_reached_at:    ocReachedAt,
    oh_75_reached_at: oh75ReachedAt,
    ol_75_reached_at: ol75ReachedAt,
    oc_75_reached_at: oc75ReachedAt,
    hl_med_reached_at: hlMedReachedAt,
    hl_75_reached_at:  hl75ReachedAt,
    bias, bias_detail: biasDetail, shape, outlook,
  };
}

// In-memory session cache — avoids hammering Oanda on every dashboard poll.
let _sessionCache   = null;
let _sessionCacheAt = 0;
const SESSION_TTL_MS = 90 * 1000;  // 90 seconds
// A cold cache used to start one OANDA fan-out (every instrument) per concurrent caller; callers now share the one in flight (plans/HELIX_IMPROVEMENTS.md 3.4).
let _sessionInflight = null;

export async function getSessionStatus() {
  if (!forecastState.latest)        return { ok: false, reason: 'no_forecast' };
  if (!process.env.OANDA_KEY)       return { ok: false, reason: 'no_oanda_key', message: 'Live session tracking requires Oanda API key.' };
  if (_sessionCache && (Date.now() - _sessionCacheAt) < SESSION_TTL_MS) return _sessionCache;
  if (_sessionInflight) return _sessionInflight;
  _sessionInflight = _buildSessionStatus().finally(() => { _sessionInflight = null; });
  return _sessionInflight;
}

// pinned: true = the export line whatever the forecast carries (the evening audit, a stored record scored on that line). Unstamped forecasts give one answer.
async function _buildSessionStatus({ pinned = false } = {}) {
  const fc          = forecastState.latest;
  const instruments = {};

  await Promise.all(INSTRUMENTS.map(async cfg => {
    try {
      const bar = await fetchMidnightAnchoredBar(cfg.oandaInstrument);
      const f   = fc.instruments[cfg.name];
      if (!f) return;
      const seen = pinned ? f : viewInstrument(f), tag = pinned ? null : lineTag(f);
      const sm = computeSessionMetrics(bar, seen, bar.bars);

      // Additive volatility-STATE fields (js/volStateEngine.js) — derived from
      // `sm`'s own remaining-distance fields and the bars already fetched for
      // reach-time tracking above; nothing here feeds the live bot's plan
      // (see that module's header contract). `touch_prob` is a closed-form
      // Brownian approximation, not a backtested claim — treat as a reference
      // line, not a validated signal, until a tier-style study checks it.
      const sigmaPct      = f.vol_annual > 0 ? f.vol_annual / Math.sqrt(252) : null;
      const remainingFrac = bar.bar_count != null ? Math.max(0, (24 - bar.bar_count) / 24) : null;
      const volState = {
        path_efficiency: pathEfficiency(bar.bars, bar.open),
        touch_prob: (sigmaPct > 0 && remainingFrac != null) ? {
          oc_median: touchProbability(sm.oc_rem, sigmaPct, remainingFrac),
          oh_median: touchProbability(sm.oh_rem, sigmaPct, remainingFrac),
          ol_median: touchProbability(sm.ol_rem, sigmaPct, remainingFrac),
        } : null,
        // Amihud-style illiquidity (range consumed per unit of OANDA tick
        // volume so far) — only meaningful relatively (this pair vs its own
        // history, or vs other pairs right now), see js/volStateEngine.js.
        amihud: amihudIlliquidity(bar.bars, sm.hl),
      };

      instruments[cfg.name] = {
        ...sm,
        forecast:    { hl_median: f.hl_median, hl_75: f.hl_75, oc_median: f.oc_median, oc_75: f.oc_75, hl_p50: seen.ladder_flat?.hl_p50 ?? null, hl_p75: seen.ladder_flat?.hl_p75 ?? null, ...(tag ? { line: tag } : {}) },   // hl_p50: the forecast median day range (core vol-forecast), what Helix quotes
        bar_time:    bar.time,
        anchor_time: bar.anchor_time,
        bar_count:   bar.bar_count,
        complete:    bar.complete,
        vol_state:   volState,
      };
    } catch (err) {
      instruments[cfg.name] = { error: err.message };
    }
  }));

  const result = {
    ok:            true,
    session_date:  fc.session_date,
    session_label: fc.session_label,
    fetched_at:    new Date().toISOString(),
    expected_dir:  Math.round(EXPECTED_DIRECTIONALITY * 10) / 10,
    instruments,
  };

  if (pinned) return result;   // never cached: the live readers follow the forecast's line
  _sessionCache   = result;
  _sessionCacheAt = Date.now();
  return result;
}

// ── Session audit ─────────────────────────────────────────────────────────────
// Captures the final intraday session metrics just before the daily forecast
// re-run. Stored as vol_session_YYYY-MM-DD in KV (CF-persisted) so historical
// sessions can be extracted for any captured date.

// The daily trigger fires on the first 5-min tick at/after 22:15 UTC. In BST London midnight is 23:00 UTC, so a
// delayed tick (restart, deploy, slow run) used to audit AFTER the session ended — getSessionStatus() then measured
// the NEXT session's first minutes and stored them as this session (6 of 14 records, 2026-09-15 → 10-02).
// A late audit now measures this session's own London-midnight → next-midnight window explicitly.
const _londonDateOf = (ms = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date(ms));
// 00:30 UTC is still on the London date in both BST and GMT, and before either clock change (01:00 / 02:00 local), so the
// offset read there is the one in force at that date's midnight.
const _londonMidnightOf = date => londonMidnightSec(new Date(`${date}T00:30:00Z`));

async function _sessionRecordFor(sessionDate) {
  const fc = forecastState.latest;
  if (!fc || fc.session_date !== sessionDate) {
    console.warn(`[VOL-FORECAST] Late audit for ${sessionDate} skipped: cached forecast is for ${fc?.session_date ?? 'nothing'}`);
    return null;
  }
  const next = new Date(`${sessionDate}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
  const window = { fromSec: _londonMidnightOf(sessionDate), toSec: _londonMidnightOf(next.toISOString().slice(0, 10)) };
  const instruments = {};
  await Promise.all(INSTRUMENTS.map(async cfg => {
    try {
      const f = fc.instruments[cfg.name];
      if (!f) return;
      const bar = await fetchMidnightAnchoredBar(cfg.oandaInstrument, window);
      instruments[cfg.name] = {
        ...computeSessionMetrics(bar, f, bar.bars),
        forecast:    { hl_median: f.hl_median, hl_75: f.hl_75, oc_median: f.oc_median, oc_75: f.oc_75, hl_p50: f.ladder_flat?.hl_p50 ?? null, hl_p75: f.ladder_flat?.hl_p75 ?? null },   // hl_p50: the forecast median day range (core vol-forecast), what Helix quotes
        bar_time: bar.time, anchor_time: bar.anchor_time, bar_count: bar.bar_count, complete: bar.complete,
      };
    } catch (err) { instruments[cfg.name] = { error: err.message }; }
  }));
  return { ok: true, session_date: fc.session_date, session_label: fc.session_label,
           fetched_at: new Date().toISOString(), late_audit: true, instruments };
}

async function _auditSession(sessionDate) {
  try {
    const late = _londonDateOf() > sessionDate;
    const status = late ? await _sessionRecordFor(sessionDate) : forecastState.latest?.range_line && process.env.OANDA_KEY ? await _buildSessionStatus({ pinned: true }) : await getSessionStatus();   // stamped with the chosen line: the record is still kept on the export line
    if (!status?.ok) return;
    const record = { ...status, audited_at: new Date().toISOString() };
    await kv.put(`vol_session_${sessionDate}`, JSON.stringify(record));
    console.log(`[VOL-FORECAST] Session audit saved: vol_session_${sessionDate}`);
  } catch (e) {
    console.error('[VOL-FORECAST] Session audit failed:', e.message);
  }
}

// ── Session cache warmer ──────────────────────────────────────────────────────
// Proactively refreshes the session cache every 60 s during market hours so
// that page loads always hit a warm cache rather than waiting for 20 Oanda calls.
async function _warmSessionCache() {
  if (!forecastState.latest) return;           // no forecast yet — nothing to track
  if (!process.env.OANDA_KEY) return;          // no key — session tracking disabled
  const day = new Date().getUTCDay();
  if (day === 0 || day === 6) return;          // weekend — market closed
  getSessionStatus().catch(() => {});          // refresh cache; errors are non-fatal
}

// ── Daily scheduler ───────────────────────────────────────────────────────────
// Polls every 5 minutes. Fires the run once per calendar day after TARGET_HOUR_UTC.

let _lastRunDate = null;

// Self-repair: while the served forecast is missing instruments or carrying
// stale copies forward (a data source was down during the run), retry hourly
// until it heals — including weekends, where the daily trigger never fires but
// candle history is still fetchable. Without this a partial 22:15 run is
// served untouched until the NEXT day's run.
let _lastRepairMs   = 0;
let _repairInFlight = false;

function _repairTick() {
  const inst = forecastState.latest?.instruments;
  if (!inst) return;   // nothing cached yet — the normal startup/daily path owns this
  const broken = INSTRUMENTS.some(c => !inst[c.name]) || Object.values(inst).some(f => f?.stale);
  if (!broken || _repairInFlight || Date.now() - _lastRepairMs < 60 * 60 * 1000) return;
  _lastRepairMs   = Date.now();
  _repairInFlight = true;
  console.log('[VOL-FORECAST] Partial forecast detected (missing/stale instruments) — repair run …');
  runVolForecast()
    .catch(e => console.error('[VOL-FORECAST] Repair run failed:', e.message))
    .finally(() => { _repairInFlight = false; });
}

// The FINAL audit: the 22:15 UTC audit runs 45 min before a BST session ends (complete:false), so once London's
// date has moved past the session, re-audit it through the late path (_sessionRecordFor: that session's own
// midnight-to-midnight window from bars) and overwrite. The Daily Read waits for this record before scoring.
let _pendingFinalAudit = null;
async function _finalAuditTick() {
  if (!_pendingFinalAudit || _londonDateOf() <= _pendingFinalAudit) return;
  const d = _pendingFinalAudit; _pendingFinalAudit = null;
  await _auditSession(d);
}

// Monday's forecast, made on Friday night before the new week's calendar exists, is made once more over the weekend when the calendar is out: before the session
// and never after it has opened, so the day's lines do not move while it trades.
let _lastCalendarMs = 0;
export function calendarRerunDue(latest, now, events) {
  const d = latest?.session_date, n = new Date(now), day = n.getUTCDay(); if (!d || !latest.instruments || latest.meta?.calendar_known === true) return false;
  if (!(day === 6 || (day === 0 && n.getUTCHours() < 21)) || d <= n.toISOString().slice(0, 10)) return false;
  return latest.meta?.calendar_known === undefined || _holdsDay(events, d);   // undefined: made by the older code, which called an unread day clear
}
async function _calendarTick(now = Date.now()) {
  const day = new Date(now).getUTCDay(); if ((day !== 0 && day !== 6) || _repairInFlight || now - _lastCalendarMs < 30 * 60_000 || forecastState.latest?.meta?.calendar_known === true) return;
  _lastCalendarMs = now;
  const res = await _fetchWeekEvents({ finnhubKey: process.env.FINNHUB_KEY }).catch(() => null);
  if (!calendarRerunDue(forecastState.latest, now, res?.ok ? res.events : [])) return;
  _repairInFlight = true;
  console.log(`[VOL-FORECAST] ${forecastState.latest.session_date}: making the forecast again with what the calendar now says ...`);
  await runVolForecast(new Date(forecastState.latest.session_date + 'T12:00:00Z')).catch(e => console.error('[VOL-FORECAST] Calendar run failed:', e.message)).finally(() => { _repairInFlight = false; });
}

async function _schedulerTick() {
  _repairTick();
  await _calendarTick().catch(e => console.error('[VOL-FORECAST] Calendar check failed:', e.message));
  await _finalAuditTick().catch(e => console.error('[VOL-FORECAST] Final audit failed:', e.message));
  const now = new Date();
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return;                             // skip weekends
  if (!volForecastPastCutoff(now)) return;                        // too early
  const todayStr = now.toISOString().split('T')[0];
  if (_lastRunDate === todayStr) return;                          // already ran
  _lastRunDate = todayStr;

  console.log(`[VOL-FORECAST] Daily trigger at ${now.toISOString()}`);
  // Audit today's session before computing tomorrow's forecast
  await _auditSession(todayStr);
  _pendingFinalAudit = todayStr;   // re-audited complete after London midnight (_finalAuditTick)
  runVolForecast().catch(e => console.error('[VOL-FORECAST] Daily run failed:', e.message));
}

// Returns the session date that should currently be shown:
//   Before TARGET_HOUR_UTC → the nearest upcoming trading day (today or Monday if weekend)
//   At/after TARGET_HOUR_UTC on a weekday → the NEXT trading day (today's close is in)
function _applicableSessionDate(now) {
  const d   = new Date(now);
  const day = d.getUTCDay();
  const isPastCutoff = day !== 0 && day !== 6 && volForecastPastCutoff(d);
  if (isPastCutoff) return nextTradingDay(d).toISOString().split('T')[0];
  // Before cutoff (or weekend): nearest upcoming weekday
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().split('T')[0];
}

export async function startVolForecastScheduler() {
  // Warm up from KV — latest entry first, then fill history from archive index
  try {
    const cached = await readForecastLatestPlain(kv);   // core read (js/core/volForecast.js), same plain parse
    if (cached) {
      forecastState.latest  = cached;
      forecastState.history = [cached];
      console.log(`[VOL-FORECAST] Warm from KV: ${cached.session_date}`);

      // Restore history from archive so the history table shows on first page load.
      // Fetch last 5 index entries (most-recent first) that aren't already loaded.
      const idxP = await readForecastIndex(kv);   // core read, same parse
      if (idxP) {
        const idx = idxP.slice(0, 5);
        const extra = await Promise.all(
          idx
            .filter(e => e.date !== cached.session_date)
            .slice(0, 4)
            .map(e => readForecastDayPlain(kv, e.date)
              .catch(() => null))
        );
        const valid = extra.filter(Boolean);
        if (valid.length) {
          forecastState.history = [cached, ...valid];
          console.log(`[VOL-FORECAST] History restored: ${forecastState.history.length} entries`);
        }
      }
    }
  } catch (e) {
    console.error('[VOL-FORECAST] KV warm-up error:', e.message);
  }

  // Only trigger an immediate run when we genuinely lack the currently applicable
  // forecast.  Before 22:15 UTC the applicable session is today — so a mid-day
  // restart with today's forecast cached will NOT re-run prematurely.
  const neededDate  = _applicableSessionDate(new Date());
  const cachedDate  = forecastState.latest?.session_date;
  const cachedInst  = forecastState.latest?.instruments ?? {};
  const missingFields = Object.values(cachedInst).some(f =>
    f.yz_vol_annual == null || f.hv_vol_annual == null ||
    f.ewma_vol_annual == null || f.legacy_vol_annual == null ||
    // har === undefined → shadow never attempted (pre-HAR cache) → recompute.
    // har === null      → attempted but unavailable — do NOT re-run for it.
    (HAR_SHADOW_ON && f.har === undefined) ||
    (HARLOG_SHADOW_ON && f.harLog === undefined)
  );
  // A cached forecast that is missing instruments, or serving carried-forward
  // (stale) copies of them, came from a run where a data source was down
  // (e.g. Oanda 520s took out gold + all FX). Retry on startup instead of
  // serving the partial forecast until tomorrow's scheduled run.
  const missingInstruments = cachedDate ? INSTRUMENTS.some(c => !cachedInst[c.name]) : false;
  const staleInstruments   = Object.values(cachedInst).some(f => f?.stale);
  const needsImmediateRun = !cachedDate || cachedDate !== neededDate || missingFields
    || missingInstruments || staleInstruments;

  if (needsImmediateRun) {
    const reason = !cachedDate ? 'no cache'
      : cachedDate !== neededDate ? `date mismatch (${cachedDate})`
      : missingInstruments ? 'instruments missing from cached forecast'
      : staleInstruments ? 'cached forecast has carried-forward (stale) instruments'
      : 'shadow fields missing (YZ/HV/EWMA/HAR/HAR-log)';
    console.log(`[VOL-FORECAST] ${reason} — computing on startup …`);
    _lastRepairMs = Date.now();   // the startup run IS the first repair attempt — don't double-run
    runVolForecast(new Date(neededDate + 'T12:00:00Z'))
      .catch(e => console.error('[VOL-FORECAST] Startup run failed:', e.message));
  } else {
    // Warmed from KV without a recompute → ohlcCache (in-memory) is empty, which
    // would 202 the C+Z zone export until the next scheduled run. Warm it in the
    // background so a mid-day redeploy self-heals within seconds, not hours.
    ensureOhlcCache().catch(e => console.error('[VOL-FORECAST] Startup ohlc warm failed:', e.message));
  }

  // Scheduler: check every 5 minutes
  setInterval(_schedulerTick, 5 * 60 * 1000);

  // Session cache warmer: runs every 60 s so the cache is always fresh for page loads.
  // First warm fires after 10 s to give the startup forecast run time to complete.
  setTimeout(() => {
    _warmSessionCache();
    setInterval(_warmSessionCache, 60 * 1000);
  }, 10_000);

  const src = process.env.OANDA_KEY ? 'oanda' : 'yahoo';
  console.log(`[VOL-FORECAST] Scheduler active — daily run at ${TARGET_LABEL} UTC  source=${src}`);
}

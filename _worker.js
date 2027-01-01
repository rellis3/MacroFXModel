// ============================================================
// _worker.js  -  Cloudflare Pages Worker
// Regime + Confluence Dashboard API proxy
// All routes return JSON. NEVER returns HTML.
// ============================================================

// Position-book maths lives in its own tested module. The inline version here
// counted BUCKETS rather than positions and read every instrument as 100% long.
import { summarisePositionBook } from './js/positionBookMetrics.js';
// layer-0 doors (2026-12-06): the old API layer's downloads go through the same doors as the server's own. Same request, fetch's own Response,
// logged. The /api/quote path (the Signal Copier's) and the OANDA price stream are left exactly as they were.
import { oandaRead } from './js/core/oanda.js';
import { fredFetch } from './js/core/fred.js';
import { cbFetch } from './js/core/cbDocs.js';
import { webFetch } from './js/core/web.js';
const _web = group => (url, init) => webFetch(url, init, { group });
import { cotCacheIsStale, makeSourceProbe, weeklyRows } from './js/cotFreshness.js';
// The newest report date the CFTC itself lists, for each of the two datasets /api/cot-extremes reads (one row each, at most hourly).
const _cotNewestAtSource = makeSourceProbe(() => Promise.all(['gpe5-46if', '72hh-3qpy'].map(async id => {
  const r = await _web('cftc')(`https://publicreporting.cftc.gov/resource/${id}.json?${new URLSearchParams({ '$select': 'max(report_date_as_yyyy_mm_dd) as d' })}`, { signal: AbortSignal.timeout(8000) });
  return r.ok ? String((await r.json())?.[0]?.d ?? '').slice(0, 10) : null;
})));
// When the CFTC wrote its newest report, asked at most once an hour: a holiday week publishes on another day than Friday, so the calendar cannot say. Only the time printed beside the report comes from here.
let _cotNewest = { at: 0, date: null, releasedAt: null };
async function cotNewest() {
  if (Date.now() - _cotNewest.at < 3.6e6) return _cotNewest;
  try {
    const r = await fetch('https://publicreporting.cftc.gov/resource/gpe5-46if.json?$select=report_date_as_yyyy_mm_dd,:updated_at&$order=report_date_as_yyyy_mm_dd%20DESC&$limit=1', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    const x = r.ok ? (await r.json())?.[0] : null, date = String(x?.report_date_as_yyyy_mm_dd ?? '').slice(0, 10);
    _cotNewest = date ? { at: Date.now(), date, releasedAt: x[':updated_at'] ?? null } : { ..._cotNewest, at: Date.now() };
  } catch { _cotNewest = { ..._cotNewest, at: Date.now() }; }      // no answer: the Friday rule stands
  return _cotNewest;
}
import { viewCaps, mergeCaps } from './js/capsConfig.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Auth-Token',
};

// COT cache keys — THE single source of truth, exported so `server.js` reads the
// same names this file writes. They were plain literals in both files until
// 2026-08-12 (`ddf1498`) bumped the worker's `cot_extremes_v2`→`v3` without
// touching server.js's three readers; the old key then aged out of its 7-day TTL
// and the morning brief's COT blocks plus the C+Z export's COT line silently went
// null for a week. Bump the version HERE only — never re-inline the string.
export const COT_KV = { extremes: 'cot_extremes_v3', series: 'cot_series_v2' };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

function err(msg, status = 500) {
  return json({ error: msg }, status);
}

// OANDA quotes the DAX CFD as DE30_EUR, but the dashboard's canonical key is
// DE30_USD (shared with oi_store / BETA_PAIRS / config). Remap for the OANDA
// request only — the response keeps the canonical `symbol` so frontend matching
// is unchanged. Mirrors server.js _liqGateOandaSym / _h4OandaSym. Without this,
// every DAX candle/quote request 502s at OANDA and the tab hangs on timeouts.
function oandaInstrument(symbol) {
  const s = symbol.replace('/', '_');  // EUR/USD → EUR_USD
  return s === 'DE30_USD' ? 'DE30_EUR' : s;
}

// KV key whitelist -- only these prefixes/exact keys may be read or written
// via /api/kv/get and /api/kv/set. The 'caps' key is excluded here because
// it has its own dedicated /api/config/caps route with stricter validation.
// Regime bot tags recognised by /api/regime-append, /api/regime-backfill and
// /api/regime-history. Anything else (or missing) falls back to 'v2' to
// preserve the historical default for older callers.
const REGIME_BOT_TAGS = new Set(['v1', 'v2', 'v4', 'v7']);
function normalizeBotTag(raw) {
  return REGIME_BOT_TAGS.has(raw) ? raw : 'v2';
}

function isAllowedKVKey(key) {
  // 'oi_store_py' is the automated sweep's SHADOW of oi_store (oi_recon/). It is
  // allowed here and marked persistent in kv.js, but is intentionally absent from
  // PERMANENT_KEYS below, so it carries the 48h TTL while it is only being compared.
  const EXACT = new Set(['fred', 'fred2', 'oi_store', 'oi_store_py', 'oi_store_cmdty', 'oi_expect_log', 'oi_auto_target', 'oi_sweep_last', 'journal_store', 'journal_replay_store', 'journal_running_totals', 'cot_data', 'ifo_data', 'surprise_index', 'events_today', 'sentiment', 'bot_config', 'bot_status', 'bot_credentials', 'bot_override', 'backtestsystem_status', 'backtestsystem_credentials', 'backtestsystem_live_config', 'backtestsystem_journal', 'regime_bot_config', 'regime_bot_credentials', 'regime_bot_status', 'regime_bot_v2_config', 'regime_bot_v2_credentials', 'regime_bot_v2_status', 'rgv2_force_unlock', 'regime_bot_v4_config', 'regime_bot_v4_credentials', 'regime_bot_v4_status', 'rgv4_force_unlock', 'regime_bot_v7_config', 'regime_bot_v7_credentials', 'regime_bot_v7_status', 'rgv7_force_unlock', 'regime_bot_v7_audit_log', 'gold_bot_status', 'gold_bot_config', 'gold_bot_credentials', 'dyn_anchor_config', 'dyn_anchor_credentials', 'dyn_anchor_status', 'dyn_anchor_forecast', 'da_force_unlock', 'hedge_alerts_cache', 'corr_terminal_v1', 'wt_winrate_v1', 'macro_equity_config', 'macro_equity_credentials', 'macro_equity_bot_status', 'hedge_bot_config', 'hedge_bot_credentials', 'hedge_bot_status', 'nq_qmr_status', 'nq_qmr_config', 'nq_qmr_audit', 'spx_qmr_status', 'spx_qmr_config', 'spx_qmr_audit', 'dow_qmr_status', 'dow_qmr_config', 'dow_qmr_audit', 'dax_qmr_status', 'dax_qmr_config', 'dax_qmr_audit', 'nq_qmr_validation', 'spx_qmr_validation', 'dow_qmr_validation', 'dax_qmr_validation', 'cog_signal_log', 'cog_shadow_log', 'zone_audit_history', 'volatility_bot_config', 'volatility_bot_credentials', 'volatility_bot_status', 'volatility_bot_plan', 'volatility_bot_audit_log', 'vol_force_unlock', 'range_line_bot_config', 'range_line_bot_credentials', 'range_line_bot_status', 'range_line_bot_plan', 'range_line_confluence', 'range_line_oi_live', 'range_line_oi', 'oi_history', 'range_line_bot_audit_log', 'rl_force_unlock', 'yield_spread_config', 'yield_spread_credentials', 'yield_spread_status', 'yield_spread_plan', 'yield_spread_audit', 'ys_force_unlock',
    'oi_bot_config', 'oi_bot_credentials', 'oi_bot_status', 'oi_bot_zones', 'oi_bot_trades', 'oi_force_unlock',
    'oi_bot_state', 'oi_hold_calibration', 'oi_capture_freshness',
    'oi_ripple_log', 'oi_vol_bot_config', 'oi_vol_bot_credentials', 'oi_vol_bot_status', 'oi_vol_bot_zones', 'oi_vol_bot_trade_log', 'oi_vol_bot_state',
    'oi_conf_bot_config', 'oi_conf_bot_credentials', 'oi_conf_bot_status', 'oi_conf_bot_zones', 'oi_conf_bot_trade_log', 'oi_conf_bot_state',
    'zq_path_v1',
    'laptop_jobs_v1',   // the laptop's job report every 15 min (scripts/laptop_jobs/report_jobs.py; core dataset laptop-jobs, 2026-12-12)
    'cb_rate_futures_v1',
    'residual_fx8_forward_v1',
    'xccy_basis_v1',
    'xccy_basis_hist',
    'bond_fut_m5_v1',
    'bond_fut_m15_v1',   // the laptop's IBKR bond futures, 15-minute bars (scripts/rates_line/refresh_bond_futures.py; js/bondFutures.js)
    'options_skew_v1',
    'options_skew_hist',
    'index_book_ibkr_spx_v1',
    'index_book_ibkr_ndx_v1',
    'index_book_ibkr_rut_v1',
    'index_book_ibkr_spy_v1',
    'index_book_ibkr_qqq_v1',
    'index_book_ibkr_iwm_v1',
    'terminal_stress_snaps_v1',
    'analyst_scorecard_v1',
    'thesis_reality_v1',
    'desk_paper_record_v1',
    'cb_speech_log_v1',
    'release_surprise_log_v1',
    'desk_alerts_v1', 'published_check_v1',
    'release_reaction_log_v1',
    'desk_news_record_v1',
    'news_channel_v1',
    'tg_master_all',
    'chain_stats_v1',
    'research_pod_sessions',
    'research_pod_library',
    'research_pod_feedback',
    'research_pod_cards',
    'research_pod_threads',
    'research_cases',
    'research_images',
    'research_pod_dossiers',
    'research_pod_papers',
    'research_pod_queue',
    'library_state_v1',  // Paper Library (js/libraryApi.js): reading progress, manual tags, MP3 job state
    'library_math_v1',   // Paper Library equations (js/libraryMath.js): model calls used against the cap, papers done
    'library_librarian_v1',   // Paper Library librarian (js/libraryLibrarian.js): model calls used against the 400 cap
    'research_room_talk_v1',   // Research rooms (js/researchRoom.js): short-remark model calls used against the cap
    'desk_shared_reads_v1',   // Desk shared daily reads (js/deskSharedReads.js): one market deep read per market per London day, written by the first desk user to press the button. Also in kv.js, _worker.js (both lists) and js/storeRegistry.js.
    'research_intake_queue_v1',   // Research hub drop box (js/researchHub.js): items waiting for the learn-intake skill
    'swing_marks_v1',   // the owner's submitted swing marks (js/swingMarks.js, swing-pulls.html). Also in kv.js, _worker.js (both lists) and js/storeRegistry.js.
    'yield2y_daily_v1',   // 2y government yields, daily (js/yield2y.js): the bias engine's policy fallback
    'research_brief_v1',   // Research brief translator (js/researchBrief.js): model calls used against the cap
    'library_concepts_v1',   // Paper Library concept cards (js/libraryConcepts.js): model calls used against the 400 cap, content hashes sent
    'library_figs_v1',   // Paper Library figure/table notes (js/libraryFigs.js): model calls used against the 600 cap, papers done
    'roe_registry_v1',   // Research Opportunity Engine (js/roeStore.js): one summary per laptop scan run
    'agent_settings_v1',   // Bot Config > Agents switches (js/agentSettings.js)
    'research_pod_quicktests',
    'fx_fair_value_log_v1',
    'system_reviews',
    'system_index',
    'shadow_trackers',
    'bot_system_map',
    'allocation_latest',
    'cog_legs_live_v1',
    'cog_line_live_v1',
    'release_layer1_v1',
    'release_layer2_v1',
    'fx_expiries_v1',
    'spread_episodes_v1',
    'morning_brief_intel_v1',
    'hmm_hourly_v1',
    'newsletter_archive_v1',
    'funding_read_v1',
    'bank_credit_v1',
    'world_rates_last_v1',
    'official_calendar_v1',
    'fair_value_last_v1',
    'jarvis_watch_v1',
    'helix_published_v1',
    'mpt_store_v1',
    'volatility_bot_v2_config', 'volatility_bot_v2_credentials', 'volatility_bot_v2_status',
    'volatility_bot_v2_plan', 'volatility_bot_v2_state', 'volatility_bot_v2_trade_log', 'volatility_bot_v2_decision_log', 'volatility_bot_v2_drift_history',
    'volatility_bot_v3_config', 'volatility_bot_v3_credentials', 'volatility_bot_v3_status',
    'volatility_bot_v3_state', 'volatility_bot_v3_trade_log', 'volatility_bot_v3_decision_log',
    'fib_atlas_bot_config', 'fib_atlas_bot_credentials', 'fib_atlas_bot_status',
    'fib_atlas_bot_plan', 'fib_atlas_bot_state', 'fib_atlas_bot_trade_log', 'fib_atlas_bot_decision_log',
    'fib_atlas_bot_v2_config', 'fib_atlas_bot_v2_credentials', 'fib_atlas_bot_v2_status',
    'fib_atlas_bot_v2_state', 'fib_atlas_bot_v2_trade_log', 'fib_atlas_bot_v2_decision_log',
    'motif_bot_config', 'motif_bot_credentials', 'motif_bot_status',
    'motif_bot_plan', 'motif_bot_state', 'motif_bot_decision_log', 'motif_bot_spread_stats',
    'signal_copier_config', 'signal_copier_credentials', 'signal_copier_tg_credentials', 'signal_copier_tg_login',
    'signal_copier_status', 'signal_copier_state', 'signal_copier_decision_log', 'signal_copier_signals',
    'signal_copier_backfill_report',
    'signal_copier_manual_override',   // bot page "Send to MT5" requests; an override key, so behind KV_WRITE_SECRET when set
    'egress_audit',
    'spread_profile_v1',
    'pattern_bot_state', 'pattern_bot_status', 'pattern_bot_config',
    'level_engine_bot_state', 'level_engine_bot_status', 'level_engine_fwd_log',
    'bot_allocations', 'paper_record_v1', 'daily_read_v1', 'surface_lab_v1', 'forecast_scorecard_v1', 'forecast_audit_v1', 'forecast_audit_bt_v1', 'signal_journal_v1', 'bias_engine_index', 'bias_engine_v2_index', 'desk_bias_process_index', 'fundabias_log_index']);
  const PREFIXES = ['swing_book_', 'expect_', 'ohlc_', 'ohlc5m_', 'ohlc30m_', 'quote_', 'ai_', 'compass_', 'fredhistory_', 'events_', 'event_windows_', 'arima_price_', 'gold_', 'beta_', 'rgv1_', 'rgv2_', 'rgv4_', 'rgv7_', 'trade_hist_', 'confluence_', 'vmlog_', 'oi_raw_', 'cboe_raw_', 'bot_daily_recon_', 'sched_lastrun_', 'desk_paper_', 'bias_engine_', 'swing_book_', 'desk_bias_process_', 'fundabias_log_'];
  if (EXACT.has(key)) return true;
  return PREFIXES.some(p => key.startsWith(p));
}

// Merge a bot's today_closed_trades into the persistent per-bot-per-day KV key.
// Uses position_id for deduplication so repeated status pushes are idempotent.
//
// Buckets each trade by its OWN time_close date (broker-corrected via
// tz_offset_sec, same rule as the /api/trade-history/backfill path below),
// NOT by "today" at push time. broker.serialize_closed_trades() re-sends the
// bot's last N closed trades on EVERY status push, not just newly-closed
// ones — bucketing by push time meant a trade still in that window when the
// UTC day rolled over got re-filed into the NEW day's bucket too (the old
// bucket's dedup-by-position_id never saw it, since it's a different KV
// key), producing a permanent duplicate that re-appeared every day it
// survived in the bot's list. Bucketing by the trade's own close date makes
// every push after the first a no-op for that trade, in its one true bucket.
async function mergeTradeHistory(env, botKey, trades) {
  if (!trades || !trades.length || !env.FX_SCORES) return;
  const today  = new Date().toISOString().slice(0, 10); // fallback: no time_close yet
  const byDate = {};
  for (const t of trades) {
    if (t.position_id == null) continue;
    const off  = Number(t.tz_offset_sec) || 0;
    const date = t.time_close ? new Date((t.time_close - off) * 1000).toISOString().slice(0, 10) : today;
    (byDate[date] = byDate[date] || []).push(t);
  }
  await Promise.all(Object.entries(byDate).map(async ([date, dayTrades]) => {
    const histKey = `trade_hist_${botKey}_${date}`;
    let existing  = [];
    try {
      const raw = await env.FX_SCORES.get(histKey);
      if (raw) existing = JSON.parse(raw);
    } catch(e) {}
    const seen  = new Set(existing.map(t => t.position_id));
    const toAdd = dayTrades.filter(t => !seen.has(t.position_id));
    if (!toAdd.length) return;
    await env.FX_SCORES.put(histKey, JSON.stringify([...existing, ...toAdd]));
  }));
}

// ── Daily equity rows ────────────────────────────────────────────────────────
// One row per bot per UTC day in equity_<bot>_<YYYY-MM>, from the balance the
// bot already reports on every status push. Bots need no change: the server
// keeps what they were throwing away. Row: { date, balance, equity, allocation,
// open_positions, peak }.
//
// Write discipline: status pushes arrive every ~30s from ~20 bots. Writing the
// row on each one would be ~60k KV writes a day for a value that only changes
// when a trade closes. So a row is (re)written only when the balance differs
// from the last write, or the UTC day has rolled — which is roughly "one write
// per closed trade, plus one per day", and the in-memory `_eqLast` makes the
// check free. A restart just costs one extra write per bot.
//
// `allocation` is copied ONTO the row at write time rather than looked up when
// read, so a later re-allocation cannot retroactively rewrite history
// (LIVE_BACKTEST_ALIGNMENT.md §4.2). `peak` is the running high-water mark
// across the month's rows plus whatever the prior month ended on.
const _eqLast = new Map();          // bot -> { date, balance }
let _allocCache = { at: 0, v: {} };

async function loadAllocations(env) {
  if (Date.now() - _allocCache.at < 60_000) return _allocCache.v;
  try {
    const raw = await env.FX_SCORES.get('bot_allocations');
    const j = raw ? JSON.parse(raw) : null;
    _allocCache = { at: Date.now(), v: (j && (j.data ?? j)) || {} };
  } catch (e) { _allocCache = { at: Date.now(), v: {} }; }
  return _allocCache.v;
}

async function recordEquity(env, botKey, status) {
  if (!env.FX_SCORES) return;
  const balance = Number(status.balance);
  const date = new Date().toISOString().slice(0, 10);
  const last = _eqLast.get(botKey);
  if (last && last.date === date && Math.abs(last.balance - balance) < 0.005) return;
  const month = date.slice(0, 7);
  const key = `equity_${botKey}_${month}`;
  let rows = [];
  try { const raw = await env.FX_SCORES.get(key); if (raw) rows = JSON.parse(raw); if (!Array.isArray(rows)) rows = []; } catch (e) { rows = []; }
  const alloc = await loadAllocations(env);
  const equity = Number.isFinite(Number(status.equity)) ? Number(status.equity) : null;
  const openN = Array.isArray(status.mt5_positions) ? status.mt5_positions.length : null;
  // Prior peak: the month's rows so far, else the row's own balance (a new month
  // starts its own high-water mark from wherever it opens — the reader stitches
  // months together and re-derives the true peak across the whole series).
  const prevPeak = rows.reduce((m, r) => Math.max(m, Number(r.peak) || 0, Number(r.balance) || 0), 0);
  const row = {
    date, balance: +balance.toFixed(2), equity: equity == null ? null : +equity.toFixed(2),
    allocation: Number.isFinite(Number(alloc[botKey])) ? Number(alloc[botKey]) : null,
    open_positions: openN, peak: +Math.max(prevPeak, balance).toFixed(2), at: Date.now(),
  };
  const i = rows.findIndex(r => r.date === date);
  if (i >= 0) rows[i] = row; else rows.push(row);
  rows.sort((a, b) => a.date.localeCompare(b.date));
  await env.FX_SCORES.put(key, JSON.stringify(rows));       // permanent: PERMANENT_PREFIXES has equity_
  _eqLast.set(botKey, { date, balance });
}

// ── Equity symbols sourced from OANDA (not TwelveData) ───────────────────────
// TwelveData free/grow plan doesn't include equity indices. These symbols are
// fetched entirely from OANDA (daily D candles for ohlc; M1 for quote).
const OANDA_EQUITY_SYMBOLS = new Set(['NAS100_USD']);

// ── CFTC COT parsers ─────────────────────────────────────────────────────────
// parseCFTCFile    → TFF (Financial Futures) — FX pairs + NQ equity index
// parseCFTCDisaggFile → Disaggregated — physical commodities incl. Gold
function parseCFTCFile(text) {
  // Strip HTML tags (the .htm files embed plain text in HTML scaffolding)
  const plain = text.replace(/<[^>]+>/g, '').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  const lines = plain.split(/\r?\n/);

  // Extract the report date from the file header (e.g. "...Options and Futures Combined, May 05, 2026")
  // This is the actual report date — "Changes from:" contains the PRIOR week's date.
  let reportDate = null;
  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const m = lines[i].match(/,\s*([A-Z][a-z]+ \d{1,2},\s*\d{4})\s*$/);
    if (m) { reportDate = m[1].trim(); break; }
  }

  // TFF column order (14 cols): DealerL, DealerS, DealerSp, AML, AMS, AMSp, LevL, LevS, LevSp, OthL, OthS, OthSp, NRL, NRS
  // flip=true: futures quote the foreign currency, so net sign is inverted for the USD-base dashboard pair
  const FX_MAP = [
    { name: 'EURO FX',            pair: 'EUR/USD',    flip: false },
    { name: 'BRITISH POUND',      pair: 'GBP/USD',    flip: false },
    { name: 'JAPANESE YEN',       pair: 'USD/JPY',    flip: true  },
    { name: 'AUSTRALIAN DOLLAR',  pair: 'AUD/USD',    flip: false },
    { name: 'NEW ZEALAND DOLLAR', pair: 'NZD/USD',    flip: false },
    { name: 'SWISS FRANC',        pair: 'USD/CHF',    flip: true  },
    { name: 'CANADIAN DOLLAR',    pair: 'USD/CAD',    flip: true  },
    { name: 'NASDAQ MINI',        pair: 'NAS100_USD', flip: false },
  ];

  const parseNums = line =>
    line.replace(/,/g, '').trim().split(/\s+/).map(Number).filter(n => !isNaN(n) && isFinite(n));

  const result = {};

  for (let i = 0; i < lines.length; i++) {
    const match = FX_MAP.find(m => lines[i].includes(m.name));
    if (!match) continue;

    let openInterest = null;
    for (let j = i; j < Math.min(i + 6, lines.length); j++) {
      const m = lines[j].match(/Open Interest is\s+([\d,]+)/i);
      if (m) { openInterest = parseInt(m[1].replace(/,/g, '')); break; }
    }

    let positions = null, changes = null, traders = null, changeDate = reportDate;

    for (let j = i + 1; j < Math.min(i + 35, lines.length); j++) {
      const l = lines[j].trim();
      if (!l) continue;

      const tryNums = (start) => {
        for (let k = start + 1; k < start + 4; k++) {
          const nums = parseNums(lines[k] || '');
          if (nums.length >= 12) return nums;
        }
        return null;
      };

      if (l === 'Positions') {
        positions = tryNums(j);
      } else if (l.startsWith('Changes from:')) {
        changes = tryNums(j);
      } else if (l.startsWith('Number of Traders')) {
        traders = tryNums(j);
        break;
      }
    }

    if (!positions || positions.length < 14) continue;

    const p = positions;
    const c = changes || new Array(14).fill(0);
    const t = traders || [];

    let [dealerL, dealerS] = [p[0], p[1]];
    let [amL,     amS    ] = [p[3], p[4]];
    let [levL,    levS   ] = [p[6], p[7]];

    let dealerNetChg = (c[0]||0) - (c[1]||0);
    let amNetChg     = (c[3]||0) - (c[4]||0);
    let levNetChg    = (c[6]||0) - (c[7]||0);

    let numLevL = t[6] || 0, numLevS = t[7] || 0;

    if (match.flip) {
      [dealerL, dealerS] = [dealerS, dealerL];
      [amL,     amS    ] = [amS,     amL    ];
      [levL,    levS   ] = [levS,    levL   ];
      dealerNetChg *= -1; amNetChg *= -1; levNetChg *= -1;
      [numLevL, numLevS] = [numLevS, numLevL];
    }

    const levNet    = levL - levS;
    const amNet     = amL  - amS;
    const dealerNet = dealerL - dealerS;
    const levPct    = openInterest ? Math.round(levNet / openInterest * 1000) / 10 : null;
    const grossRatio    = levS > 0 ? Math.round(levL / levS * 100) / 100 : null;
    const avgLevContracts = numLevL > 0 ? Math.round(levL / numLevL) : null;
    const crowdingPct   = openInterest ? Math.round(Math.abs(levNet) / openInterest * 100) : null;

    result[match.pair] = {
      openInterest, changeDate,
      levLong: levL, levShort: levS, levNet, levNetChg, levPct,
      numLevLong: numLevL, numLevShort: numLevS, avgLevContracts,
      amLong: amL,     amShort: amS,     amNet,     amNetChg,
      dealerLong: dealerL, dealerShort: dealerS, dealerNet, dealerNetChg,
      grossRatio, crowdingPct,
    };
  }

  return result;
}

// Parses the CFTC Disaggregated Futures report (other_lof.htm — physical commodities incl. Gold).
// Format: colon-delimited rows.  "All  :   526,987:    18,823     41,173  ..."
// Columns after OI: ProducerL, ProducerS, ProducerSp, SwapL, SwapS, SwapSp, MML, MMS, MMSp, OthL, OthS, OthSp, NrL, NrS
// Output uses same field names as parseCFTCFile so renderCOTCard works unchanged.
// _report:'disagg' tag lets the UI swap category labels (Managed Money / Swap / Producer).
function parseCFTCDisaggFile(text) {
  const plain = text.replace(/<[^>]+>/g, '').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  const lines = plain.split(/\r?\n/);

  // Extract the report date from the file header
  let reportDate = null;
  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const m = lines[i].match(/,\s*([A-Z][a-z]+ \d{1,2},\s*\d{4})\s*$/);
    if (m) { reportDate = m[1].trim(); break; }
  }

  // Parse a colon-delimited data row: "All  :   526,987:    18,823     41,173 ..."
  // Returns the numeric values as an array, ignoring the leading label and OI column.
  const parseColonRow = line => {
    const parts = line.split(':');
    if (parts.length < 3) return null;
    // parts[1] = open interest, parts[2] = position data
    const oi  = parseInt((parts[1] || '').replace(/,/g, '').trim()) || null;
    const nums = (parts[2] || '').replace(/,/g, '').trim().split(/\s+/).map(Number).filter(n => !isNaN(n) && isFinite(n));
    return { oi, nums };
  };

  // Markers: CFTC uses the exchange name line then "Code-NNNNNN" for each commodity
  // Gold = COMMODITY EXCHANGE INC., Code-088691
  const DISAGG_MAP = [
    { name: 'COMMODITY EXCHANGE INC', code: '088691', pair: 'XAU/USD' },
  ];

  const result = {};

  for (let i = 0; i < lines.length; i++) {
    const match = DISAGG_MAP.find(m => lines[i].includes(m.name) || lines[i].includes(m.code));
    if (!match) continue;

    let openInterest = null, positions = null, changes = null, numMML = 0, numMMS = 0;
    let posRowFound = false, chgRowFound = false, trdRowFound = false;

    for (let j = i; j < Math.min(i + 60, lines.length); j++) {
      const l = lines[j];
      const lt = l.trim();
      if (!lt) continue;

      // The "All" positions row — first one after the header dashes
      // Disaggregated format has 12+ cols; legacy "other" format has 8-9 cols
      if (!posRowFound && /^All\s*:/.test(lt)) {
        const parsed = parseColonRow(lt);
        if (parsed && parsed.nums.length >= 8) {
          openInterest = parsed.oi;
          positions    = parsed.nums;
          posRowFound  = true;
        }
        continue;
      }

      // Changes row — the numeric row immediately after "Changes in Commitments from:"
      if (!chgRowFound && lt.includes('Changes in Commitments from:')) {
        // Next non-empty line with numbers is the changes row
        for (let k = j + 1; k < j + 5; k++) {
          const cl = (lines[k] || '').trim();
          if (!cl) continue;
          // Changes row starts with spaces/colon, no "All"/"Old" label
          const nums = cl.replace(/,/g, '').split(/\s+/).map(Number).filter(n => !isNaN(n) && isFinite(n));
          if (nums.length >= 8) { changes = nums; chgRowFound = true; break; }
        }
        continue;
      }

      // Traders row — "All" row under "Number of Traders in Each Category"
      if (!trdRowFound && lt.includes('Number of Traders')) {
        for (let k = j + 1; k < j + 5; k++) {
          const tl = (lines[k] || '').trim();
          if (!tl) continue;
          if (/^All\s*:/.test(tl)) {
            const parsed = parseColonRow(tl);
            if (parsed && parsed.nums.length >= 2) {
              // Disaggregated: ProdL,ProdS,SwapL,SwapS,SwapSp,MML,MMS,...
              // Legacy: NonCommL,NonCommS,Comm,Total — use first two as spec traders
              numMML = parsed.nums.length >= 6 ? (parsed.nums[5] || 0) : (parsed.nums[0] || 0);
              numMMS = parsed.nums.length >= 7 ? (parsed.nums[6] || 0) : (parsed.nums[1] || 0);
              trdRowFound = true;
            }
            break;
          }
        }
        if (trdRowFound) break;
      }
    }

    if (!positions || positions.length < 8) continue;

    const p = positions;
    const c = changes || new Array(14).fill(0);

    let mmL, mmS, swapL, swapS, producerL, producerS;
    let mmNetChg, swapNetChg, producerNetChg, reportType;

    if (p.length >= 12) {
      // Disaggregated cols: ProducerL[0],ProducerS[1],ProducerSp[2],SwapL[3],SwapS[4],SwapSp[5],MML[6],MMS[7],...
      producerL = p[0]; producerS = p[1];
      swapL = p[3]; swapS = p[4];
      mmL = p[6]; mmS = p[7];
      mmNetChg       = (c[6]||0) - (c[7]||0);
      swapNetChg     = (c[3]||0) - (c[4]||0);
      producerNetChg = (c[0]||0) - (c[1]||0);
      reportType = 'disagg';
    } else {
      // Legacy "Other" LOF cols: NonCommL[0],NonCommS[1],NonCommSp[2],CommL[3],CommS[4],TotalL[5],TotalS[6],NonRepL[7],NonRepS[8]
      mmL = p[0]; mmS = p[1];          // Non-Commercial = large specs
      producerL = p[3]; producerS = p[4]; // Commercial = hedgers
      swapL = p[7]||0; swapS = p[8]||0;  // Non-Reportable (small traders)
      mmNetChg       = (c[0]||0) - (c[1]||0);
      producerNetChg = (c[3]||0) - (c[4]||0);
      swapNetChg     = (c[7]||0) - (c[8]||0);
      reportType = 'legacy';
    }

    const levNet    = mmL - mmS;
    const amNet     = swapL - swapS;
    const dealerNet = producerL - producerS;
    const levPct    = openInterest ? Math.round(levNet / openInterest * 1000) / 10 : null;
    const grossRatio = mmS > 0 ? Math.round(mmL / mmS * 100) / 100 : null;
    const avgLevContracts = numMML > 0 ? Math.round(mmL / numMML) : null;
    const crowdingPct = openInterest ? Math.round(Math.abs(levNet) / openInterest * 100) : null;

    result[match.pair] = {
      openInterest, changeDate: reportDate,
      levLong: mmL, levShort: mmS, levNet, levNetChg: mmNetChg, levPct,
      numLevLong: numMML, numLevShort: numMMS, avgLevContracts,
      amLong: swapL,     amShort: swapS,     amNet,     amNetChg: swapNetChg,
      dealerLong: producerL, dealerShort: producerS, dealerNet, dealerNetChg: producerNetChg,
      grossRatio, crowdingPct,
      _report: reportType,
    };
  }

  return result;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // OPTIONS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    // -- Global Liquidity backtest → proxy to the Railway origin -------------
    // The heavy backtest (FRED_KEY + R2 FX + engine) runs on Railway, not in
    // the Worker. Without this proxy the request falls through to static assets
    // (404), which is why the dashboard button appeared to do nothing.
    if (path.startsWith('/api/global-liquidity/')) {
      const origin = env.RAILWAY_ORIGIN || 'https://macrofxmodel-production.up.railway.app';
      try {
        const upstream = await fetch(origin + path + url.search, {
          method: request.method,
          headers: { 'Content-Type': 'application/json' },
          body: request.method === 'POST' ? await request.text() : undefined,
        });
        const body = await upstream.text();
        return new Response(body, {
          status: upstream.status,
          headers: { 'Content-Type': 'application/json', ...CORS },
        });
      } catch (e) {
        return err('backtest proxy to Railway failed: ' + (e?.message || e), 502);
      }
    }

    try {
      // -- /api/config -----------------------------------------
      if (path === '/api/config') {
        return json({
          hasFred:     !!env.FRED_KEY,
          hasAnt:      !!env.ANT_KEY,
          hasKV:       !!env.FX_SCORES,
          hasFinnhub:  !!env.FINNHUB_KEY,
          hasOanda:    !!env.OANDA_KEY,
          hasMyfxbook: !!env.MYFXBOOK_SESSION,
        });
      }

      // -- /api/quote ------------------------------------------
      // Returns { price: number } — all symbols via OANDA M1
      if (path === '/api/quote') {
        if (!env.OANDA_KEY) return err('OANDA_KEY not configured', 503);

        const symbol = url.searchParams.get('symbol');
        if (!symbol) return err('symbol param required', 400);

        const oandaBase = env.OANDA_ENV === 'practice'
          ? 'https://api-fxpractice.oanda.com'
          : 'https://api-fxtrade.oanda.com';
        const oandaSym = oandaInstrument(symbol);
        const oRes = await fetch(
          `${oandaBase}/v3/instruments/${encodeURIComponent(oandaSym)}/candles?granularity=M1&count=2&price=M`,
          { headers: { 'Authorization': `Bearer ${env.OANDA_KEY}` }, signal: AbortSignal.timeout(8_000) }
        );
        if (!oRes.ok) return err(`OANDA quote failed (${oRes.status})`, 502);
        const oData = await oRes.json();
        const last = oData.candles?.slice(-1)[0];
        if (!last?.mid?.c) return err('No OANDA candle data for quote', 502);
        return json({ price: parseFloat(last.mid.c) });
      }

      // -- /api/ohlc --------------------------------------------
      // Daily bars — 120 days for pivots, ATR, momentum — all symbols via OANDA
      if (path === '/api/ohlc') {
        if (!env.OANDA_KEY) return err('OANDA_KEY not configured', 503);

        const symbol = url.searchParams.get('symbol');
        if (!symbol) return err('symbol param required', 400);

        const oandaBase = env.OANDA_ENV === 'practice'
          ? 'https://api-fxpractice.oanda.com'
          : 'https://api-fxtrade.oanda.com';
        const oandaSym = oandaInstrument(symbol);
        const oRes = await oandaRead(
          `${oandaBase}/v3/instruments/${encodeURIComponent(oandaSym)}/candles?granularity=D&count=120&price=M`,
          { headers: { 'Authorization': `Bearer ${env.OANDA_KEY}` }, signal: AbortSignal.timeout(10_000) }
        );
        if (!oRes.ok) return err(`OANDA daily candles failed (${oRes.status})`, 502);
        const oData = await oRes.json();
        if (!oData.candles?.length) return err('No OANDA daily candle data', 502);
        const values = oData.candles
          .filter(c => c.complete && c.mid)
          .map(c => ({
            datetime: c.time.substring(0, 10),
            open:  c.mid.o,
            high:  c.mid.h,
            low:   c.mid.l,
            close: c.mid.c,
          }))
          .reverse();
        return json({ values, meta: { symbol, source: 'oanda', interval: '1day' } });
      }

      // -- /api/oanda_ohlc5m  &  /api/oanda_ohlc15m  &  /api/oanda_ohlc30m -----------
      // Oanda mid-price bars for Asia session + Monday range detection.
      // Replaces TwelveData 5m/30m — more accurate FX prices from a primary market maker.
      // ohlc15m exists solely for the Monday-vs-previous-Monday body range (calculateMondayRanges) —
      // that comparison is defined on 15m body high/low, not 30m. Other 30m consumers (ATR,
      // structural fibs, range-bias) are unaffected and keep reading ohlc30m.
      // Env vars: OANDA_KEY (required), OANDA_ENV ('practice' | 'live', default 'live')
      const _OHLC_ROUTES = {
        '/api/oanda_ohlc5m':  { granularity: 'M5',  count: 1500, ttlMs: 4 * 60 * 1000,  cacheTag: 'ohlc5m' },
        '/api/oanda_ohlc15m': { granularity: 'M15', count: 1000, ttlMs: 12 * 60 * 1000, cacheTag: 'ohlc15m' },
        '/api/oanda_ohlc30m': { granularity: 'M30', count: 700,  ttlMs: 22 * 60 * 1000, cacheTag: 'ohlc30m' },
      };
      if (_OHLC_ROUTES[path]) {
        if (!env.OANDA_KEY) return err('OANDA_KEY not configured — add it in Cloudflare Pages → Settings → Environment Variables', 503);

        const symbol = url.searchParams.get('symbol');
        if (!symbol) return err('symbol param required', 400);

        const instrument  = oandaInstrument(symbol);  // EUR/USD → EUR_USD; DE30_USD → DE30_EUR
        const { granularity, count, ttlMs: cacheTtlMs, cacheTag } = _OHLC_ROUTES[path];
        const oandaBase   = env.OANDA_ENV === 'practice'
          ? 'https://api-fxpractice.oanda.com'
          : 'https://api-fxtrade.oanda.com';

        // Server-side KV cache — prevents hammering OANDA on every dashboard load
        // and eliminates timeouts for repeat requests.
        const cacheKey    = `${cacheTag}_srv_${instrument}`;
        if (env.FX_SCORES) {
          try {
            const cached = await env.FX_SCORES.get(cacheKey);
            if (cached) {
              const { data: cachedData, ts } = JSON.parse(cached);
              if (Date.now() - ts < cacheTtlMs) return json(cachedData);
            }
          } catch {}
        }

        const oandaUrl = `${oandaBase}/v3/instruments/${encodeURIComponent(instrument)}/candles?granularity=${granularity}&count=${count}&price=M`;
        const res = await oandaRead(oandaUrl, {
          headers: { 'Authorization': `Bearer ${env.OANDA_KEY}` },
          signal: AbortSignal.timeout(20_000),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => 'Oanda error');
          return err(`Oanda ${granularity} fetch failed (${res.status}): ${errText.slice(0, 300)}`, 502);
        }

        const data = await res.json();
        if (!data.candles) return err('Oanda returned no candles', 502);

        // Normalize to TwelveData-compatible format: { values: [{ datetime, open, high, low, close }] }
        // Convert UTC timestamps → London local time so barLondonHour() works correctly during BST.
        // Filter to complete candles only (excludes the still-open current bar).
        // Reverse so newest bar is first (TwelveData convention).
        const values = data.candles
          .filter(c => c.complete && c.mid)
          .map(c => ({
            datetime: new Date(c.time).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).substring(0, 19),
            open:  c.mid.o,
            high:  c.mid.h,
            low:   c.mid.l,
            close: c.mid.c,
          }))
          .reverse();

        const result = { values, meta: { symbol, source: 'oanda', granularity } };

        if (env.FX_SCORES) {
          env.FX_SCORES.put(cacheKey, JSON.stringify({ data: result, ts: Date.now() }), { expirationTtl: 3600 }).catch(() => {});
        }

        return json(result);
      }

      // -- /api/oanda_ohlc1m  ----------------------------------
      // M1 bars for a specific trading date — used by journal day replay and
      // the Positions trade-chart modal.
      // ?symbol=EUR/USD&date=2025-05-09[&days=1]
      // days defaults to 1 (single session); up to 14 for run-to-SL/TP mode /
      // multi-day trades. OANDA rejects a from→to range implying >5000 M1
      // candles (~3.5 calendar days — the WEEKEND counts even though it has no
      // candles), so longer ranges are fetched in chunks and concatenated.
      // Returns { values: [{ datetime, open, high, low, close }] } oldest-first.
      if (path === '/api/oanda_ohlc1m') {
        if (!env.OANDA_KEY) return err('OANDA_KEY not configured', 503);

        const symbol = url.searchParams.get('symbol');
        const date   = url.searchParams.get('date');   // YYYY-MM-DD London date
        const days   = Math.min(14, Math.max(1, parseInt(url.searchParams.get('days') || '1', 10)));
        if (!symbol) return err('symbol param required', 400);
        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return err('date param required (YYYY-MM-DD)', 400);

        const instrument = oandaInstrument(symbol);
        const oandaBase  = env.OANDA_ENV === 'practice'
          ? 'https://api-fxpractice.oanda.com'
          : 'https://api-fxtrade.oanda.com';

        // from: date-1T22:00Z covers London 00:00 even in BST
        // to:   date+days T00:00Z — extended when days>1 for run-to-SL/TP mode
        const [yr, mo, dy] = date.split('-').map(Number);
        const fromDate = new Date(Date.UTC(yr, mo - 1, dy - 1, 22, 0, 0));
        let   toDate   = new Date(Date.UTC(yr, mo - 1, dy + days, 0, 0, 0));
        // OANDA rejects 'to' values in the future (e.g. requesting "today" while
        // the session is still live) — clamp to now so today's date always works.
        const now = new Date();
        if (toDate > now) toDate = now;
        // Chunk at 4800 minutes (< OANDA's 5000-candle from/to cap, computed on
        // CALENDAR minutes, weekends included). A 14-day request = 5 chunks;
        // weekend chunks just return few/no candles.
        const CHUNK_MS = 4800 * 60000;
        const candles  = [];
        for (let cs = fromDate.getTime(); cs < toDate.getTime(); cs += CHUNK_MS) {
          const ce = Math.min(cs + CHUNK_MS, toDate.getTime());
          const oandaUrl = `${oandaBase}/v3/instruments/${encodeURIComponent(instrument)}/candles`
            + `?granularity=M1&from=${encodeURIComponent(new Date(cs).toISOString())}`
            + `&to=${encodeURIComponent(new Date(ce).toISOString())}&price=M`;

          const res = await oandaRead(oandaUrl, {
            headers: { 'Authorization': `Bearer ${env.OANDA_KEY}` },
          });
          if (!res.ok) {
            const errText = await res.text().catch(() => 'Oanda error');
            return err(`Oanda M1 fetch failed (${res.status}): ${errText.slice(0, 300)}`, 502);
          }
          const data = await res.json();
          if (data.candles) candles.push(...data.candles);
        }
        if (!candles.length) return err('Oanda returned no candles', 502);

        // Convert UTC → London local datetime, filter complete candles, dedupe
        // chunk-boundary overlaps, keep oldest-first for replay.
        const seenTimes = new Set();
        const values = candles
          .filter(c => c.complete && c.mid && !seenTimes.has(c.time) && seenTimes.add(c.time))
          .map(c => ({
            datetime: new Date(c.time).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).substring(0, 19),
            open:  c.mid.o,
            high:  c.mid.h,
            low:   c.mid.l,
            close: c.mid.c,
          }));

        return json({ values, meta: { symbol, date, days, source: 'oanda', granularity: 'M1', count: values.length } });
      }

      // -- /api/oanda_stream ------------------------------------
      // SSE live price feed. Browser opens EventSource('/api/oanda_stream?symbol=EUR_USD').
      // Worker proxies Oanda pricing stream as text/event-stream.
      // Requires: OANDA_KEY, OANDA_ACCOUNT_ID, OANDA_ENV
      if (path === '/api/oanda_stream') {
        if (!env.OANDA_KEY)        return err('OANDA_KEY not configured', 503);
        if (!env.OANDA_ACCOUNT_ID) return err('OANDA_ACCOUNT_ID not configured', 503);

        const streamSym = url.searchParams.get('symbol');
        if (!streamSym) return err('symbol param required', 400);

        const streamInstrument = streamSym.replace('/', '_');
        const streamBase = env.OANDA_ENV === 'practice'
          ? 'https://stream-fxpractice.oanda.com'
          : 'https://stream-fxtrade.oanda.com';

        const streamUrl = `${streamBase}/v3/accounts/${env.OANDA_ACCOUNT_ID}/pricing/stream?instruments=${encodeURIComponent(streamInstrument)}`;

        let oandaStream;
        try {
          oandaStream = await fetch(streamUrl, {
            headers: { 'Authorization': `Bearer ${env.OANDA_KEY}`, 'Accept-Datetime-Format': 'RFC3339' },
          });
        } catch(e) {
          return err('Oanda stream connect failed: ' + e.message, 502);
        }

        if (!oandaStream.ok || !oandaStream.body) return err('Oanda stream error (' + oandaStream.status + ')', 502);

        const { readable, writable } = new TransformStream();
        const writer  = writable.getWriter();
        const encoder = new TextEncoder();
        const decoder = new TextDecoder();

        const pump = async () => {
          const reader = oandaStream.body.getReader();
          let buf = '';
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buf += decoder.decode(value, { stream: true });
              const lines = buf.split('\n');
              buf = lines.pop();
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                try {
                  const tick = JSON.parse(trimmed);
                  if (tick.type === 'PRICE' && tick.bids?.[0] && tick.asks?.[0]) {
                    const bid = parseFloat(tick.bids[0].price);
                    const ask = parseFloat(tick.asks[0].price);
                    const mid = (bid + ask) / 2;
                    const payload = JSON.stringify({ price: mid, bid, ask, time: tick.time, instrument: tick.instrument });
                    await writer.write(encoder.encode('data: ' + payload + '\n\n'));
                  } else if (tick.type === 'HEARTBEAT') {
                    await writer.write(encoder.encode(': heartbeat\n\n'));
                  }
                } catch(e) {}
              }
            }
          } catch(e) {
          } finally {
            writer.close().catch(() => {});
          }
        };

        pump();

        return new Response(readable, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }

      // -- /api/oanda_book --------------------------------------
      // Oanda positionBook — retail long/short distribution per symbol.
      // Returns { currentPrice, longPct, shortPct, sentiment } or { miss, reason }.
      // longPct = % of price-level buckets dominated by long positions (proxy for net long sentiment).
      if (path === '/api/oanda_book') {
        if (!env.OANDA_KEY) return json({ miss: true, reason: 'OANDA_KEY not set' });
        const bookSym = url.searchParams.get('symbol');
        if (!bookSym) return err('symbol param required', 400);
        const bookInstrument = bookSym.replace('/', '_');
        const bookBase = env.OANDA_ENV === 'practice'
          ? 'https://api-fxpractice.oanda.com'
          : 'https://api-fxtrade.oanda.com';
        try {
          const bookRes = await oandaRead(
            `${bookBase}/v3/instruments/${encodeURIComponent(bookInstrument)}/positionBook`,
            { headers: { 'Authorization': `Bearer ${env.OANDA_KEY}` } }
          );
          if (!bookRes.ok) return json({ miss: true, reason: `Oanda ${bookRes.status}` });
          const bookData = await bookRes.json();
          const pb = bookData.positionBook;
          if (!pb?.buckets?.length) return json({ miss: true, reason: 'No buckets' });
          // Position SHARE near spot, with the abandoned tail windowed out and its
          // size reported. The previous code here counted buckets where long > short:
          // on 2026-09-11 EUR_USD, XAU_USD, USD_JPY, GBP_USD and AUD_USD all returned
          // longPct 100 / "bullish" -- because buckets far from spot hold years-old
          // longs nobody closed, and there are hundreds of them. It measured how much
          // dead history a book had, not sentiment. See js/positionBookMetrics.js.
          const m = summarisePositionBook(pb);
          if (!m) return json({ miss: true, reason: 'No usable buckets' });
          return json({
            // Same three fields the drawer already reads, now with real numbers.
            currentPrice: m.spot, longPct: m.longPct, shortPct: m.shortPct,
            // Old labels mapped for anything still switching on them; `sentiment`
            // below is the honest one.
            sentiment: m.sentiment === 'crowded long' ? 'bullish' : m.sentiment === 'crowded short' ? 'bearish' : 'neutral',
            crowding: m.sentiment,
            near: m.near, all: m.all, staleShare: m.staleShare, usedWindow: m.usedWindow,
            pain: m.pain, overhead: m.overhead,
            time: m.time, caveats: m.caveats,
          });
        } catch(e) {
          return json({ miss: true, reason: e.message });
        }
      }

      // -- /api/fred --------------------------------------------
      // Returns { vix: { value, prev }, us10y: { value, prev }, ... }
      // Each series transformed from raw FRED observations array into
      // { value: latestValue, prev: previousValue }  -  shape the dashboard expects.
      //
      // KV caching (6h fresh TTL, stale-on-failure fallback):
      //   Previously this endpoint fired 27+ concurrent FRED requests on every
      //   client cache-miss, causing rate-limit nulls for VIX/GS10/NFCI/TIPS.
      //   Now the batch runs at most once per 6 hours server-wide; stale data
      //   is returned if FRED is rate-limited rather than propagating nulls.
      if (path === '/api/fred') {
        if (!env.FRED_KEY) return err('FRED_KEY not configured', 503);

        // All FRED fetching is done exclusively by server.js refreshFredDashboard()
        // (sequential, 600 ms per series, rate-safe). This endpoint is KV-read-only —
        // it never touches FRED directly, eliminating the concurrent-request race that
        // was rate-limiting the critical series and creating a null-data livelock.
        const FRED_KV_KEY  = 'fred_data_v3';
        const FRED_FRESH_MS = 6 * 60 * 60 * 1000;

        if (env.FX_SCORES) {
          try {
            const raw = await env.FX_SCORES.get(FRED_KV_KEY);
            if (raw) {
              const { d, t } = JSON.parse(raw);
              // Return fresh data immediately; return stale as fallback when server
              // refresh is still in progress (startup window ≤ 20 s).
              if (d && typeof d === 'object') return json(d);
            }
          } catch { /* KV read error */ }
        }

        // KV empty — server refresh not yet complete (first deploy or post-restart).
        // Return empty object; client will retry on next pair switch or page reload.
        return json({});
      }

      // -- /api/ecbsdw ------------------------------------------
      // ECB SDW daily EUR rates. No API key required.
      // Returns { estr: {value, prev}, de10y_ecb: {value, prev} }
      if (path === '/api/ecbsdw') {
        const cacheKey = 'ecbsdw_daily';
        const cached = await env.FX_SCORES?.get(cacheKey);
        if (cached) return json(JSON.parse(cached));

        async function fetchECBSeries(seriesKey) {
          const ecbUrl = `https://data-api.ecb.europa.eu/service/data/${seriesKey}?lastNObservations=5&format=jsondata`;
          const r = await cbFetch(ecbUrl, { headers: { Accept: 'application/json' } });
          if (!r.ok) return null;
          const d = await r.json();
          const obs = d?.dataSets?.[0]?.series?.['0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0']?.observations
                   ?? d?.dataSets?.[0]?.series?.['0:0:0:0:0:0:0:0:0']?.observations
                   ?? null;
          if (!obs) return null;
          const keys = Object.keys(obs).map(Number).sort((a, b) => a - b);
          if (keys.length < 2) return null;
          return { value: obs[keys[keys.length - 1]][0], prev: obs[keys[keys.length - 2]][0] };
        }

        try {
          const estr      = await fetchECBSeries('EST/B.EU000A2X2A25.WT');
          const de10y_ecb = await fetchECBSeries('YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_10Y');
          const result = { estr: estr ?? null, de10y_ecb: de10y_ecb ?? null };
          await env.FX_SCORES?.put(cacheKey, JSON.stringify(result), { expirationTtl: 43200 });
          return json(result);
        } catch(e) {
          return json({ estr: null, de10y_ecb: null, error: e.message });
        }
      }

      // -- /api/config/caps GET ---------------------------------
      // Returns current proximity cap config from KV.
      // Falls back to hardcoded defaults if not yet saved.
      if (path === '/api/config/caps' && request.method === 'GET') {
        const DEFAULTS = {
          // FX caps (5-digit pairs like EUR/USD, GBP/USD)
          fx: {
            oiAtrFrac:    0.12,   // ATR fraction for OI wall proximity
            oiPipCap:     10,     // Hard pip cap for OI walls
            pivAtrFrac:   0.10,   // ATR fraction for pivots
            pivPipCap:    8,      // Hard pip cap for pivots
            rngAtrFrac:   0.08,   // ATR fraction for range boundaries
            rngPipCap:    6,      // Hard pip cap for range boundaries
            gexAtrFrac:   0.15,   // ATR fraction for gamma flip
            gexPipCap:    12,     // Hard pip cap for gamma flip
            enhPivAtrFrac:0.10,   // ATR fraction for enhanceConfluences pivotZone
            enhPivPipCap: 8,      // Hard pip cap for enhanceConfluences pivotZone
          },
          // Gold caps (XAU/USD  -  wider pip values)
          gold: {
            oiAtrFrac:    0.12,
            oiPipCap:     8,    // dollar cap ($8), not pips -- gold uses price-point caps
            pivAtrFrac:   0.10,
            pivPipCap:    6,    // $6 -- pivot $4 from entry registers within cap
            rngAtrFrac:   0.08,
            rngPipCap:    5,    // $5
            gexAtrFrac:   0.15,
            gexPipCap:    10,   // $10
            enhPivAtrFrac:0.10,
            enhPivPipCap: 6,    // $6
          },
          // NAS100 caps (NAS100_USD  -  points, not pips)
          nas100: {
            oiAtrFrac:    0.12,
            oiPipCap:     200,  // 200 points cap
            pivAtrFrac:   0.10,
            pivPipCap:    150,
            rngAtrFrac:   0.08,
            rngPipCap:    100,
            gexAtrFrac:   0.15,
            gexPipCap:    250,
            enhPivAtrFrac:0.10,
            enhPivPipCap: 150,
          },
          confluencePriceMode:    'midpoint',
          clusterMerge:           true,
          slMaxAtrMult:           0.5,
          enableZscoreConviction: false,
          volBookRebuild:         false,   // volatility-bot nightly book rebuild (server reads this)
          levelEngineBotEnabled:  false,   // levelEngine/live_watch.py NQ level-touch alert bot (server reads this)
          updatedAt: null,
        };

        try {
          if (!env.FX_SCORES) return json(DEFAULTS);
          const stored = await env.FX_SCORES.get('caps');
          return json(viewCaps(stored ? JSON.parse(stored) : null, DEFAULTS));   // js/capsConfig.js
        } catch(e) {
          return json(DEFAULTS);
        }
      }

      // -- /api/config/caps PUT ---------------------------------
      // Saves proximity cap config to KV. Persists forever.
      if (path === '/api/config/caps' && request.method === 'PUT') {
        if (!env.FX_SCORES) return err('FX_SCORES KV namespace not bound. Add it in Cloudflare Pages -> Settings -> Functions -> KV namespace bindings, variable name: FX_SCORES', 503);
        try {
          const body = await request.json();
          // Merged over what is stored, so nothing the form does not send is lost (js/capsConfig.js).
          const storedCaps = await env.FX_SCORES.get('caps');
          const { caps: payload, error } = mergeCaps(storedCaps ? JSON.parse(storedCaps) : null, body);
          if (error) return err(error, 400);
          await env.FX_SCORES.put('caps', JSON.stringify(payload));
          return json({ ok: true, saved: payload });
        } catch(e) {
          return err('Failed to save caps: ' + e.message);
        }
      }

      // -- /api/kv/get ------------------------------------------
      // Universal KV cache reader. Returns { data, timestamp } or { miss: true }.
      // Used by the dashboard and journal to share state across devices.
      // Query: ?key=fred  or  ?key=ohlc_EURUSD  etc.
      //
      // Safe KV key whitelist: only allow known prefixes so this endpoint
      // cannot be used to read arbitrary KV entries (e.g. the caps config).
      if (path === '/api/kv/get') {
        if (!env.FX_SCORES) return json({ miss: true, reason: 'KV not bound' });
        const key = url.searchParams.get('key');
        if (!key) return err('key param required', 400);
        if (!isAllowedKVKey(key)) return err('key not permitted', 403);
        try {
          const raw = await env.FX_SCORES.get(key);
          if (!raw) return json({ miss: true });
          return json(JSON.parse(raw));
        } catch(e) {
          return json({ miss: true, reason: e.message });
        }
      }

      // -- /api/kv/set ------------------------------------------
      // Universal KV cache writer. Body: { key, data, timestamp }.
      // Dashboard writes here after every fresh API fetch, so all devices
      // share the same cached data without each hitting upstream APIs.
      if (path === '/api/kv/set' && request.method === 'POST') {
        if (!env.FX_SCORES) return json({ ok: false, reason: 'KV not bound' });
        try {
          const body = await request.json();
          const { key, data, timestamp } = body;
          if (!key) return err('key required', 400);
          if (!isAllowedKVKey(key)) return err('key not permitted', 403);
          // Auth gate for sensitive keys (credentials/config). These can overwrite
          // stored broker credentials and bot config, so when a shared secret is
          // configured (env.KV_WRITE_SECRET) writes must present it in the
          // X-Auth-Token header. The gate is OPT-IN: if no secret is set (e.g. the
          // Railway compute backend, which has none), these writes are allowed just
          // like market-data keys. Enforcing a missing secret as "always 401" would
          // silently brick every dashboard Save button — the dashboard posts no
          // token — which is exactly the bug that left the volatility bot's MT5
          // credentials unsaved (bot then attaches to the wrong terminal account).
          if (/credentials|config|override|force_unlock/.test(key)) {
            const expected = env.KV_WRITE_SECRET || '';
            if (expected) {
              const provided = request.headers.get('X-Auth-Token') || '';
              if (provided !== expected) {
                return err('unauthorized: valid X-Auth-Token required for this key', 401);
              }
            }
          }
          // Permanent keys have no TTL — they persist until explicitly overwritten.
          // Includes all user config, credentials, journals, and trained ML params.
          // Market-data keys get a 48h KV TTL as a hard safety net.
          const PERMANENT_KEYS = new Set([
            // oi_expect_log accumulates the forward record of what each level's
            // expectation claimed - it must survive, unlike oi_store_py which is a
            // deliberately expiring shadow.
            'oi_expect_log',
            // mpt_store_v1 carries the trailing hike/cut series. A 48h TTL would
            // reset the record every two days and the CHANGE is the whole point.
            'mpt_store_v1',
            // zq_path_v1 is pushed from a machine Railway cannot call back to.
            // A 48h TTL would silently empty the feed between runs.
            'zq_path_v1',
            // cb_rate_futures_v1: the laptop's IBKR pull of the other central banks' rate futures (scripts/rates_line/refresh_cb_expectations.py).
            'cb_rate_futures_v1',
            // residual_fx8_forward_v1: the FX8 residual book's forward paper record (scripts/residual-fx8-forward/record.py, forge/RESIDUAL_FX8_FORWARD_PREREG.md), pushed nightly from the laptop.
            'residual_fx8_forward_v1',
            'xccy_basis_v1',
            'xccy_basis_hist',
            'bond_fut_m15_v1',
            'bond_fut_m5_v1',
            // options_skew_*: the laptop's IBKR options-skew pull and its daily history (scripts/rates_line/refresh_options_skew.py).
            'options_skew_v1',
            'options_skew_hist',
            // index_book_ibkr_*_v1: the laptop's IBKR pull of the SPX/NDX/RUT (and SPY/QQQ/IWM) option chains, used when Cboe refuses (scripts/ibkr/refresh_index_smile.py).
            'index_book_ibkr_spx_v1',
            'index_book_ibkr_ndx_v1',
            'index_book_ibkr_rut_v1',
            'index_book_ibkr_spy_v1',
            'index_book_ibkr_qqq_v1',
            'index_book_ibkr_iwm_v1',
            // analyst_scorecard_v1: the desk analyst scorecard's day rows (js/analystScorecard.js); a forward record.
            'analyst_scorecard_v1',
            // thesis_reality_v1: the morning thesis laid against the evening, one compact row per scored day (js/thesisReality.js); a forward record.
            'thesis_reality_v1',
            // desk_paper_record_v1: paper trades on the trade watcher's own rules, one summary row per day (js/deskPaperTrades.js).
            'desk_paper_record_v1',
            'bias_engine_v2_index',   // Bias Engine V2 shadow's index; the dated records are kept by the 'bias_engine_' prefix
            // bias_engine_index: the bias engine's issue index (js/biasEngine.js); the dated issues are kept by PERMANENT_PREFIXES 'bias_engine_'.
            'bias_engine_index',
            // desk_bias_process_index / fundabias_log_index: the Desk Bias Process issue index and the FundaBias log's dates; the dated keys are kept by PERMANENT_PREFIXES.
            'desk_bias_process_index',
            'fundabias_log_index',
            // cb_speech_log_v1 / release_surprise_log_v1 / desk_alerts_v1: speech reads (paid model calls), the surprise reader's and the desk alerts' dedupe state (a reset would resend).
            'cb_speech_log_v1',
            'release_surprise_log_v1',
            'desk_alerts_v1', 'published_check_v1',
            // release_reaction_log_v1: the live release reactions (a forward record); chain_stats_v1: the day's chain statistics.
            'release_reaction_log_v1',
            // desk_news_record_v1: the news wire's reaction record and breaking-alert dedupe (js/newsImpact.js); a forward record.
            'desk_news_record_v1',
            // tg_master_all: the master kill switch for every Telegram message (js/telegramGuard.js); owner-set, must survive redeploys.
            'news_channel_v1',   // the shared news channel's own bot token + channel (js/newsChannel.js); owner-set, must survive redeploys
            'tg_master_all',
            'chain_stats_v1',
            // research_pod_*: the research pod's sessions, proposals, the owner's marks and the system cards (server writes; the owner's feedback cannot be rebuilt).
            'research_pod_sessions',
            'research_pod_library',
            'research_pod_feedback',
            'research_pod_cards',
            'research_pod_threads',
            // research_cases: one case per question to the pod, its rounds and the Head of Research's reviews (the owner's messages cannot be rebuilt).
            'research_cases',
            // research_images: the vision reading of each picture attached to a research question (js/researchImages.js); bytes in R2.
            'research_images',
            'research_pod_dossiers',
            'research_pod_papers',
            'research_pod_queue',
            'library_state_v1',  // Paper Library (js/libraryApi.js): reading progress, manual tags, MP3 job state
            'library_math_v1',   // Paper Library equations (js/libraryMath.js): model calls used against the cap, papers done
            'library_librarian_v1',   // Paper Library librarian (js/libraryLibrarian.js): model calls used against the 400 cap
            'research_room_talk_v1',   // Research rooms (js/researchRoom.js): short-remark model calls used against the cap
            'desk_shared_reads_v1',   // Desk shared daily reads (js/deskSharedReads.js): one market deep read per market per London day, written by the first desk user to press the button. Also in kv.js, _worker.js (both lists) and js/storeRegistry.js.
            'research_intake_queue_v1',   // Research hub drop box (js/researchHub.js): items waiting for the learn-intake skill
            'swing_marks_v1',   // the owner's submitted swing marks (js/swingMarks.js, swing-pulls.html). Also in kv.js, _worker.js (both lists) and js/storeRegistry.js.
            // yield2y_daily_v1: the eight currencies' 2y government yields (js/yield2y.js), the bias engine's policy fallback.
            'yield2y_daily_v1',
            'research_brief_v1',   // Research brief translator (js/researchBrief.js): model calls used against the cap
            'library_concepts_v1',   // Paper Library concept cards (js/libraryConcepts.js): model calls used against the 400 cap, content hashes sent
    'library_figs_v1',   // Paper Library figure/table notes (js/libraryFigs.js): model calls used against the 600 cap, papers done
            'roe_registry_v1',   // Research Opportunity Engine (js/roeStore.js): one summary per laptop scan run
            'agent_settings_v1',   // Bot Config > Agents switches (js/agentSettings.js)
            // research_pod_quicktests: the research lab's exploratory quick tests; fx_fair_value_log_v1: the short-term fair value's forward record.
            'research_pod_quicktests',
            'fx_fair_value_log_v1',
            'system_reviews',
            'system_index',
            'shadow_trackers',
            'bot_system_map',
            'allocation_latest',
            // cog_line_live_v1: the laptop's pushed IBKR bars for the Rates-page C.OG line; a 48h TTL would drop them between pushes.
            'cog_legs_live_v1',
            // release_layer1_v1: the laptop's pushed Release Reaction record (scripts/release_layer1/live_push.py); a 48h TTL would blank the page between pushes.
            'release_layer1_v1',
            'release_layer2_v1',
            // fx_expiries_v1: the laptop's daily FX option-expiry book (scripts/fx_expiries/fx_expiries.py); a 48h TTL would blank it over a long weekend.
            'fx_expiries_v1',
            'cog_line_live_v1',
            // spread_episodes_v1: the spread-turn episodes forward record (written by Railway; a 48h TTL would reset it).
            'spread_episodes_v1',
            // funding_read_v1: the daily funding & leverage read record (written by Railway).
            'morning_brief_intel_v1',
            'hmm_hourly_v1',
            'newsletter_archive_v1',
            'funding_read_v1',
            // bank_credit_v1: BIS bank-credit snapshot + the date each quarter was first seen (point-in-time; written by Railway).
            'bank_credit_v1',
            'world_rates_last_v1',
    'official_calendar_v1',
            'fair_value_last_v1',
            'jarvis_watch_v1',
            // helix_published_v1: the H.E.L.I.X. videos the laptop published (js/jarvis/helixBroadcast.js); its dedupe must survive a redeploy.
            'helix_published_v1',
            // macro_scorecard_history_v1 is the only time series of the scorecard's
            // composite — one row per day, accumulated, not re-derivable. Missing it
            // here means a silent 48h TTL and the record resets every two days.
            'macro_scorecard_history_v1',
            'oanda_book_history_v1',
            'pair_ledger_v1',
            'desk_tab_access_v1',
            'learn_hub_access_v1',
            'desk_workspaces_v1',
            'desk_monitors_v1',
            'desk_news_searches_v1',
            'desk_alert_rules_v1',
            'chain_read_v1',
            'eod_review_v1',
            'daily_snapshot_v1',
            'exhaustion_ladder_v1',
            'kv_write_times_v1',
            'global_read_v1',
            'paper_record_v1',
            'forecast_scorecard_v1',
            // Forecast auditor: point-in-time tags + alarm log, and the last history backtests (kv.js _CF_EXACT).
            'forecast_audit_v1', 'forecast_audit_bt_v1',
            'signal_journal_v1',
            'daily_read_v1',
            'surface_lab_v1',
            'desk_watch_v1',
            // Cboe-vs-CME forward records (kv.js _CF_EXACT): the daily snapshots and the
            // shadow paper-trade books. Neither can be rebuilt once the day has passed.
            'cboe_snap_v1', 'oi_shadow_v1',
            // oi_auto_target decides whether the nightly sweep feeds the live bots. If it
            // expired it would silently revert to the shadow default, and a fortnight of
            // intended-live captures would land nowhere the bots read.
            'oi_auto_target',
            // The heartbeat must outlive the 48h TTL or a fortnight-long outage would
            // look identical to a key that simply expired.
            'oi_sweep_last',
            // Both are FORWARD-TEST ARCHIVES built one session at a time. CME serves no
            // options history, so a day lost to a TTL is lost permanently - and both
            // were missing from isAllowedKVKey entirely, so every write was rejected
            // outright while range_line_oi_live (allowlisted) kept working and made the
            // snapshotter look healthy.
            'range_line_oi', 'oi_history',
            // Same shape of archive: the economic-surprise store is built one week at a
            // time from a feed that only ever shows the current week, so a 48h TTL would
            // quietly cap it at two days of history and the index would never leave its
            // "still collecting" state. Allow-listed in kv.js too — that is a SEPARATE
            // gate, and passing only one of them fails silently rather than with a 403.
            'econ_surprise_v1', 'macro_regime_fx_v1',
            'oi_store', 'oi_store_cmdty', 'journal_store', 'journal_replay_store', 'journal_running_totals',
            'tg_config', 'ai_alert_cfg', 'caps',
            'cot_data', 'cot_urls', 'cot_url',
            'ifo_data',
            'bot_config', 'bot_credentials',
            'regime_bot_config', 'regime_bot_credentials',
            'regime_bot_v2_config', 'regime_bot_v2_credentials',
            'regime_bot_v7_config', 'regime_bot_v7_credentials', 'regime_bot_v7_audit_log',
            'backtestsystem_live_config', 'backtestsystem_credentials',
            'gold_bot_config', 'gold_ml_params', 'gold_optimiser_last', 'gold_perf_snapshot',
            'gold_v2_config', 'gold_v2_credentials', 'gold_v2_trades',
            'confluence_bot_config', 'confluence_bot_credentials', 'confluence_bot_trades',
            'oi_bot_config', 'oi_bot_credentials', 'oi_bot_zones', 'oi_bot_trades',
            // One-shot state (double-entry protection across bot restarts) + the
            // hold-score calibration — both must outlive the 48h market-data TTL.
            'oi_bot_state', 'oi_hold_calibration',
            'oi_ripple_log', 'oi_vol_bot_config', 'oi_vol_bot_credentials', 'oi_vol_bot_zones', 'oi_vol_bot_trade_log', 'oi_vol_bot_state',
            'oi_conf_bot_config', 'oi_conf_bot_credentials', 'oi_conf_bot_trade_log', 'oi_conf_bot_state',   // OI-Conf bot (status not durable, like OI-Vol)   // OI-Vol bot (status deliberately NOT here — rewritten every ~30s)
            // Per-pair stale-capture streak (js/oiRawArchive.js oiFreshnessStreak) — a
            // 48h TTL here would reset the streak right as a real stale run was about
            // to cross tolerance, silently delaying the alert it exists to give.
            'oi_capture_freshness',
            'volatility_bot_v2_config', 'volatility_bot_v2_credentials', 'volatility_bot_v2_plan',
            'volatility_bot_v2_state', 'volatility_bot_v2_trade_log', 'volatility_bot_v2_decision_log', 'volatility_bot_v2_drift_history',
            // No volatility_bot_v3_plan — v3 computes decisions locally, nothing
            // server-side to persist (MD files/LOCAL_DECISION_ENGINE_ARCHITECTURE.md).
            'volatility_bot_v3_config', 'volatility_bot_v3_credentials',
            'volatility_bot_v3_state', 'volatility_bot_v3_trade_log', 'volatility_bot_v3_decision_log',
            'fib_atlas_bot_config', 'fib_atlas_bot_credentials', 'fib_atlas_bot_plan',
            'fib_atlas_bot_state', 'fib_atlas_bot_trade_log', 'fib_atlas_bot_decision_log',
            // No fib_atlas_bot_v2_plan — v2 computes decisions locally, nothing
            // server-side to persist (MD files/LOCAL_DECISION_ENGINE_ARCHITECTURE.md).
            'fib_atlas_bot_v2_config', 'fib_atlas_bot_v2_credentials',
            'fib_atlas_bot_v2_state', 'fib_atlas_bot_v2_trade_log', 'fib_atlas_bot_v2_decision_log',
            'motif_bot_config', 'motif_bot_credentials', 'motif_bot_plan',
            'motif_bot_state', 'motif_bot_decision_log', 'motif_bot_spread_stats',
            'signal_copier_config', 'signal_copier_credentials', 'signal_copier_tg_credentials',
            'signal_copier_state', 'signal_copier_decision_log', 'signal_copier_signals', 'signal_copier_backfill_report',
            'egress_audit',
            'spread_profile_v1',
            'hmm5m_trained_params', 'hmm5m_macro_context',
            'zone_audit_history',
            // These were allowed through isAllowedKVKey and marked persistent in
            // kv.js's _CF_EXACT, but missing here — so every write still got the
            // 48h market-data TTL and silently expired out of CF KV a couple of
            // days after the last Save, surfacing as "config forgotten on release".
            'volatility_bot_config', 'volatility_bot_credentials',
            'volatility_bot_plan', 'volatility_bot_audit_log',
            'range_line_bot_config', 'range_line_bot_credentials',
            'range_line_bot_plan', 'range_line_confluence', 'range_line_bot_audit_log',
            'yield_spread_config', 'yield_spread_credentials', 'yield_spread_plan', 'yield_spread_audit',
            'dyn_anchor_config', 'dyn_anchor_credentials',
            'macro_equity_config', 'macro_equity_credentials',
            'nq_qmr_config', 'nq_qmr_audit', 'nq_qmr_status',
            'spx_qmr_config', 'spx_qmr_audit', 'spx_qmr_status',
            'dow_qmr_config', 'dow_qmr_audit', 'dow_qmr_status',
            'dax_qmr_config', 'dax_qmr_audit', 'dax_qmr_status',
            // Committed walk-forward OOS stamps — hand-written from a recorded
            // run, so a 48h TTL would silently revert every QMR alert to
            // "⚠ UNVALIDATED" two days later with no deploy and no error.
            'nq_qmr_validation', 'spx_qmr_validation', 'dow_qmr_validation', 'dax_qmr_validation',
            // Irreplaceable primary source — a 48h TTL here would silently
            // delete hand-logged observations that cannot be recomputed.
            'cog_signal_log', 'cog_shadow_log',
            // The declared per-bot capital base. Hand-entered, irreplaceable.
            'bot_allocations',
            // levelEngine/live_watch.py's forward-track log (touch alerts + resolved
            // outcomes — the live validation record for robustness_check.py/
            // confluence_velocity.py) and its one-shot dedup state. Both were in
            // isAllowedKVKey's EXACT set and level_engine_fwd_log was in kv.js's
            // _CF_EXACT, but neither was here — level_engine_fwd_log got a 48h TTL
            // on every write (only saved from expiring by the bot's own ~60s poll
            // continuously refreshing it) and level_engine_bot_state wasn't in
            // _CF_EXACT at all, so it lived only in the ephemeral file store. A
            // same-day server bounce lost the dedup state while the log survived,
            // so the bot re-detected an already-logged/resolved touch as "new" and
            // re-sent its Telegram result — the "same message every few minutes on
            // a quiet Saturday" bug (found 2026-09-12).
            'level_engine_fwd_log', 'level_engine_bot_state',
            // Which model runs which task. It passes isAllowedKVKey on the 'ai_' PREFIX
            // (so reads and writes work) but a prefix is deliberately NOT added to
            // PERMANENT_PREFIXES below -- most ai_* keys are caches that SHOULD expire.
            // Without this exact entry the routing config would carry the 48h TTL and a
            // deliberate switch to a cheaper model would silently revert itself two days
            // later, which is the exact failure CLAUDE.md documents. Keys are never
            // stored here; they stay in Railway's environment.
            'ai_routing_v1',
          ]);
          // PERMANENT_KEYS is exact-match, which cannot express a key that
          // rotates (one per day). vmlog_* is the VuManChu forward-validation
          // record — irreplaceable once the day has passed — so it needs a
          // prefix rule or every day's log would silently expire after 48h,
          // which is precisely the failure mode documented in CLAUDE.md.
          // oi_raw_* is the irreplaceable capture: CME serves no options history, so a
          // day lost to the 48h TTL cannot be re-fetched at any price. Permanent.
          // equity_ / expect_: point-in-time records that cannot be rebuilt (see
          // kv.js isCfKey for the reasoning). Missing this line = a 48h TTL and
          // the equity curve deletes itself as it is written.
          const PERMANENT_PREFIXES = ['vmlog_', 'oi_raw_', 'cboe_raw_', 'equity_', 'expect_', 'desk_paper_', 'bias_engine_', 'swing_book_', 'desk_bias_process_', 'fundabias_log_'];
          const isPermanent = PERMANENT_KEYS.has(key)
            || PERMANENT_PREFIXES.some(p => key.startsWith(p));
          const kvOpts = isPermanent ? {} : { expirationTtl: 172800 }; // 48h
          await env.FX_SCORES.put(key, JSON.stringify({ data, timestamp }), kvOpts);
          // Persist closed trade history for bot status keys
          // Every _POS_BOTS key in bot-config.html belongs here (bar 'bot_status',
          // which merges via its own /api/bot/status endpoint below). A bot left
          // out still shows live positions but loses every closed trade the
          // moment it exits — silently, since nothing errors.
          const STATUS_KEYS = new Set(['regime_bot_status', 'gold_bot_status', 'gold_v2_status', 'confluence_bot_status', 'regime_bot_v2_status', 'regime_bot_v4_status', 'regime_bot_v7_status', 'dyn_anchor_status', 'macro_equity_bot_status', 'volatility_bot_status', 'volatility_bot_v2_status', 'volatility_bot_v3_status', 'volatility_ride_status', 'range_line_bot_status', 'oi_bot_status', 'oi_vol_bot_status', 'oi_conf_bot_status', 'backtestsystem_status', 'yield_spread_status', 'hedge_bot_status', 'position_hedge_bot_status', 'nq_qmr_status', 'spx_qmr_status', 'dow_qmr_status', 'dax_qmr_status', 'fib_atlas_bot_status', 'fib_atlas_bot_v2_status', 'motif_bot_status', 'signal_copier_status']);
          if (STATUS_KEYS.has(key) && data?.today_closed_trades?.length) {
            await mergeTradeHistory(env, key, data.today_closed_trades);
          }
          if (STATUS_KEYS.has(key) && Number.isFinite(Number(data?.balance))) {
            await recordEquity(env, key, data);
          }
          return json({ ok: true });
        } catch(e) {
          return json({ ok: false, reason: e.message });
        }
      }

      // -- /api/regime-v2/tg-test ------------------------------
      // Sends a sample entry-alert Telegram message using the current V2 config
      // and the first pair from the live status (or from config pairs list).
      if (path === '/api/regime-v2/tg-test' && request.method === 'POST') {
        if (!env.FX_SCORES) return err('KV not bound', 503);
        try {
          const cfgRaw    = await env.FX_SCORES.get('regime_bot_v2_config');
          const statusRaw = await env.FX_SCORES.get('regime_bot_v2_status');
          const tgCfgRaw  = await env.FX_SCORES.get('tg_config');

          const cfg    = cfgRaw    ? JSON.parse(cfgRaw).data    ?? JSON.parse(cfgRaw) : {};
          const status = statusRaw ? JSON.parse(statusRaw).data ?? JSON.parse(statusRaw) : {};
          const shared = tgCfgRaw  ? JSON.parse(tgCfgRaw).data  ?? JSON.parse(tgCfgRaw) : {};

          const token  = (cfg.tg_token  || '').trim() || (shared.token   || '').trim();
          const chatId = (cfg.tg_chat_id || '').trim() || (shared.chatId  || '').trim();
          if (!token || !chatId) return json({ ok: false, reason: 'No Telegram token/chat ID configured — fill in the V2 Telegram fields and save first.' });

          // Pick a pair: first from live status, else first configured pair
          const statusPairs = Object.keys(status.pairs || {});
          const cfgPairs    = cfg.pairs || ['EUR/USD'];
          const pair        = statusPairs[0] || cfgPairs[0] || 'EUR/USD';
          const pairStatus  = (status.pairs || {})[pair] || {};

          // Build a representative entry-alert message (mirrors formatter.py entry_alert)
          const regime     = pairStatus.regime || 'BULL';
          const conf       = pairStatus.confidence ?? 78.5;
          const pairDisp   = pair.replace('/', '');
          const isJpy      = pair.includes('JPY');
          const isGold     = pair === 'XAU/USD' || pair === 'NAS100_USD';
          const priceDp    = isGold ? 2 : (isJpy ? 3 : 5);
          const price      = pairStatus.price ?? 1.08500;
          const pip        = isGold ? 1.0 : (isJpy ? 0.01 : 0.0001);
          const sl         = price - pip * 15;
          const slPips     = Math.abs(price - sl) / pip;
          const paperTag   = status.paper_mode !== false ? ' [PAPER]' : '';
          const regimeLabel = { BULL: 'Bull', BEAR: 'Bear', RANGE: 'Range', CHOP: 'Chop' }[regime.toUpperCase()] || regime;
          const emoji       = { BULL: '🟢', BEAR: '🔴', RANGE: '🟡', CHOP: '⚪' }[regime.toUpperCase()] || '⚫';
          const direction   = regime === 'BULL' ? 'LONG' : 'SHORT';

          const msg = [
            `${emoji} <b>[V2 TEST] ${pairDisp} — ${direction}${paperTag}</b>`,
            `  Regime    : ${regimeLabel} (${conf.toFixed(1)}%)`,
            `  Price     : ${price.toFixed(priceDp)}`,
            `  SL        : ${sl.toFixed(priceDp)}  (${slPips.toFixed(1)}p)`,
            `  Lots      : 0.10`,
            `  Vol z     : +0.30σ`,
            `  <i>This is a test message — no real trade was opened</i>`,
          ].join('\n');

          const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: msg, parse_mode: 'HTML' }),
          });
          const tgBody = await tgRes.json();
          if (!tgRes.ok) return json({ ok: false, reason: tgBody.description || 'Telegram error' });
          return json({ ok: true, pair, message: msg });
        } catch(e) {
          return json({ ok: false, reason: e.message });
        }
      }

      // -- /api/regime-v7/tg-test --------------------------------
      // Sends a sample entry-alert Telegram message using the current V7 config
      // and the first pair from the live status (or from config pairs list).
      if (path === '/api/regime-v7/tg-test' && request.method === 'POST') {
        if (!env.FX_SCORES) return err('KV not bound', 503);
        try {
          const cfgRaw    = await env.FX_SCORES.get('regime_bot_v7_config');
          const statusRaw = await env.FX_SCORES.get('regime_bot_v7_status');
          const tgCfgRaw  = await env.FX_SCORES.get('tg_config');

          const cfg    = cfgRaw    ? JSON.parse(cfgRaw).data    ?? JSON.parse(cfgRaw) : {};
          const status = statusRaw ? JSON.parse(statusRaw).data ?? JSON.parse(statusRaw) : {};
          const shared = tgCfgRaw  ? JSON.parse(tgCfgRaw).data  ?? JSON.parse(tgCfgRaw) : {};

          const token  = (cfg.tg_token  || '').trim() || (shared.token   || '').trim();
          const chatId = (cfg.tg_chat_id || '').trim() || (shared.chatId  || '').trim();
          if (!token || !chatId) return json({ ok: false, reason: 'No Telegram token/chat ID configured — fill in the V7 Telegram fields and save first.' });

          // Pick a pair: first from live status, else first configured pair
          const statusPairs = Object.keys(status.pairs || {});
          const cfgPairs    = cfg.pairs || ['EUR/USD', 'GBP/USD', 'USD/JPY'];
          const pair        = statusPairs[0] || cfgPairs[0] || 'EUR/USD';
          const pairStatus  = (status.pairs || {})[pair] || {};

          // Build a representative entry-alert message (mirrors formatter.py entry_alert)
          const regime     = pairStatus.regime || 'BULL';
          const conf       = pairStatus.conf ?? 78.5;
          const pairDisp   = pair.replace('/', '');
          const isJpy      = pair.includes('JPY');
          const isGold     = pair === 'XAU/USD' || pair === 'NAS100_USD';
          const priceDp    = isGold ? 2 : (isJpy ? 3 : 5);
          const price      = pairStatus.entry ?? 1.08500;
          const pip        = isGold ? 1.0 : (isJpy ? 0.01 : 0.0001);
          const sl         = price - pip * 15;
          const slPips     = Math.abs(price - sl) / pip;
          const paperTag   = status.paper_mode !== false ? ' [PAPER]' : '';
          const regimeLabel = { BULL: 'Bull', BEAR: 'Bear', RANGE: 'Range', CHOP: 'Chop' }[regime.toUpperCase()] || regime;
          const emoji       = { BULL: '🟢', BEAR: '🔴', RANGE: '🟡', CHOP: '⚪' }[regime.toUpperCase()] || '⚫';
          const direction   = regime === 'BULL' ? 'LONG' : 'SHORT';

          const msg = [
            `${emoji} <b>[V7 TEST] ${pairDisp} — ${direction}${paperTag}</b>`,
            `  Regime    : ${regimeLabel} (${conf.toFixed(1)}%)`,
            `  Price     : ${price.toFixed(priceDp)}`,
            `  SL        : ${sl.toFixed(priceDp)}  (${slPips.toFixed(1)}p)`,
            `  Lots      : 0.10`,
            `  <i>This is a test message — no real trade was opened</i>`,
          ].join('\n');

          const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: msg, parse_mode: 'HTML' }),
          });
          const tgBody = await tgRes.json();
          if (!tgRes.ok) return json({ ok: false, reason: tgBody.description || 'Telegram error' });
          return json({ ok: true, pair, message: msg });
        } catch(e) {
          return json({ ok: false, reason: e.message });
        }
      }

      // -- /api/fredhistory -------------------------------------
      // Returns yield/rate history for spread chart and gold-lab reconstruction.
      // Query: ?keys=us2y,us10y,de10y,de_short (comma-separated FRED keys)
      //        ?period=90d|1y|2y|5y  (default: 90d)
      if (path === '/api/fredhistory') {
        if (!env.FRED_KEY) return err('FRED_KEY not configured', 503);

        const ALL_SERIES = {
          // Daily constant-maturity tenors. These were GS2/GS5/GS10 — FRED's
          // MONTHLY-AVERAGE series — which made every "1d / 5d / 20d" change row
          // built from them a 1-month / 5-month / 20-month change instead.
          // Kept in step with server.js's _FREDHISTORY_SERIES.
          us2y:     'DGS2',
          us5y:     'DGS5',
          us10y:    'DGS10',
          us30y:    'DGS30',   // long end -- the vote on inflation credibility, vs the 2Y's vote on the next Fed move
          dxy:      'DTWEXBGS',
          tips:     'DFII10',   // 10Y TIPS real yield — gold model Layer 1 + 2
          tips5:    'DFII5',    // 5Y TIPS real yield — more reactive to near-term policy
          bei:      'T10YIE',   // 10Y breakeven inflation — gold model breakeven decomp
          vix:      'VIXCLS',   // VIX — safe haven / regime confidence
          vix3m:    'VXVCLS',   // VIX 3-month: the term tile's sparkline + week change (was missing: n=0)
          hy:       'BAMLH0A0HYM2', // HY credit spreads — safe haven signal
          ig:       'BAMLC0A0CM',   // IG credit spreads — investment-grade OAS beside HY
          de10y:    'IRLTLT01DEM156N',
          gb10y:    'IRLTLT01GBM156N',
          jp10y:    'IRLTLT01JPM156N',
          au10y:    'IRLTLT01AUM156N',
          ca10y:    'IRLTLT01CAM156N',
          ch10y:    'IRLTLT01CHM156N',
          de_short: 'IRSTCI01DEM156N',
          gb_short: 'BOE_IUDBEDR_M',   // served from the server's KV copy (BoE Bank Rate); FRED would 400 on this id
          jp_short: 'IRSTCI01JPM156N',
          au_short: 'IR3TIB01AUM156N',
          ca_short: 'IRSTCI01CAM156N',
          ch_short: 'IR3TIB01CHM156N',   // was IRSTCI01CHM156N -- discontinued 2024-03; same swap as js/zscoreSpreadEngine.js
          // Global Liquidity engine series (global-liquidity.html / globalLiquidityEngine.js)
          walcl:      'WALCL',          // Fed total assets
          tga:        'WTREGEN',        // Treasury General Account (drains)
          rrp:        'RRPONTSYD',      // Reverse repo (drains)
          ecb_assets: 'ECBASSETSW',     // ECB total assets (EUR)
          boj_assets: 'JPNASSETS',      // BoJ total assets (JPY)
          cny_res:    'TRESEGCNM052N',  // China FX reserves (PBoC proxy)
          dexuseu:    'DEXUSEU',        // USD per EUR
          dexjpus:    'DEXJPUS',        // JPY per USD
          dexusuk:    'DEXUSUK',        // USD per GBP
          dexchus:    'DEXCHUS',        // CNY per USD
          sofr:       'SOFR',           // secured overnight financing rate
          iorb:       'IORB',           // interest on reserve balances
          ioer:       'IOER',           // the floor before 2021-07-29 (the chain's funding node splices IOER -> IORB)
          tp10:       'THREEFYTP10',    // ACM 10Y term premium -- the 10Y card's split on the chain
          fy10:       'THREEFY10',      // ACM fitted 10Y yield (term premium + expected path)
          indpro:     'INDPRO',         // industrial production (growth proxy)
          ism:        'NAPM',           // ISM manufacturing PMI (may be discontinued)
        };

        const keysParam = url.searchParams.get('keys') || 'us2y,us10y,de10y,de_short';
        const requestedKeys = keysParam.split(',').filter(k => ALL_SERIES[k]);

        const period   = url.searchParams.get('period') || '90d';
        const limitMap = { '90d': 90, '1y': 365, '2y': 730, '5y': 1825 };
        const limit    = limitMap[period] ?? 90;

        // KV cache: 6h for 90d, 12h for longer periods (data updates once per business day)
        const cacheKey = `fredhistory_${period}_${keysParam}`;
        const cacheTtl = period === '90d' ? 21600 : 43200; // 6h or 12h
        // The 90d series are held one by one (server.js refreshFredHistory + _vixTopUp), so they are read first. A joined copy kept for 6h
        // went on serving the 22 Dec VIX (17.35) for hours after the held series had the 23 Dec close (15.7): 2026-12-24.
        // Each held series is used whatever the others do: until 2027-01-01 ONE series not held yet (after a restart) threw the fresh ones away too, and the joined copy
        // served Wednesday's VIX beside the core's Thursday close.
        const held = {};
        if (period === '90d' && env.FX_SCORES) {
          for (const key of requestedKeys) {
            const raw = await env.FX_SCORES.get(`fredhistory_series_${key}`);
            if (raw) { try { const v = JSON.parse(raw); if (Array.isArray(v) && v.length) held[key] = v; } catch { /* read below */ } }
          }
          if (requestedKeys.every(k => held[k])) return json(held);
        }
        if (env.FX_SCORES) {
          const cached = await env.FX_SCORES.get(cacheKey);
          if (cached) {
            try {
              const parsed = JSON.parse(cached);
              // Validate all requested keys have data — partial caches from rate-limited
              // sessions have some empty arrays; invalidate them so they get rebuilt.
              if (requestedKeys.every(k => Array.isArray(parsed[k]) && parsed[k].length >= 20)) {
                return json({ ...parsed, ...held });
              }
              env.FX_SCORES.delete(cacheKey).catch(() => {});
            } catch {}
          }
        }

        const fetches = requestedKeys.map(async key => {
          const seriesId = ALL_SERIES[key];
          const u = `https://api.stlouisfed.org/fred/series/observations?series_id=${seriesId}&api_key=${env.FRED_KEY}&file_type=json&sort_order=desc&limit=${limit}`;
          try {
            const r = await fredFetch(u);
            const d = await r.json();
            const points = (d.observations || [])
              .filter(o => o.value && o.value !== '.')
              .map(o => ({ date: o.date, value: parseFloat(o.value) }))
              .reverse();
            return [key, points];
          } catch(e) {
            return [key, []];
          }
        });

        const results = await Promise.all(fetches);
        const payload = Object.fromEntries(results);

        // Only cache if FRED returned usable data — avoids caching empty arrays when rate-limited
        const hasData = Object.values(payload).some(arr => Array.isArray(arr) && arr.length > 0);
        if (env.FX_SCORES && hasData) {
          await env.FX_SCORES.put(cacheKey, JSON.stringify(payload), { expirationTtl: cacheTtl });
        }

        return json({ ...payload, ...held });
      }

      // -- /api/events ------------------------------------------
      // Finnhub economic calendar for next 3 days.
      // Returns flat array of event objects: { time, country, event, impact, estimate, actual, prev }
      if (path === '/api/events') {
        if (!env.FINNHUB_KEY) return json({ ok: false, reason: 'FINNHUB_KEY not configured', events: [] });
        try {
          const today  = new Date();
          const from   = today.toISOString().split('T')[0];
          const to     = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
          const url    = `https://finnhub.io/api/v1/calendar/economic?from=${from}&to=${to}&token=${env.FINNHUB_KEY}`;
          const res    = await _web('finnhub')(url, { headers: { 'User-Agent': 'MacroFXDashboard/1.0' } });
          if (!res.ok) return json({ ok: false, reason: `Finnhub ${res.status}`, events: [] });
          const data   = await res.json();
          const events = (data.economicCalendar || []).map(e => ({
            time:    e.time,
            country: e.country,
            event:   e.event,
            impact:  e.impact,
            unit:    e.unit || null,
            estimate:e.estimate,
            actual:  e.actual,
            prev:    e.prev,
          }));
          return json(events);
        } catch(e) {
          return json({ ok: false, reason: e.message, events: [] });
        }
      }

      // -- /api/surprise ----------------------------------------
      // Finnhub economic calendar for past 30 days — only events with actual + estimate.
      // Used to compute the Macro Surprise Index per currency.
      if (path === '/api/surprise') {
        if (!env.FINNHUB_KEY) return json([]);
        try {
          const to   = new Date();
          const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
          const url  = `https://finnhub.io/api/v1/calendar/economic?from=${from.toISOString().split('T')[0]}&to=${to.toISOString().split('T')[0]}&token=${env.FINNHUB_KEY}`;
          const res  = await _web('finnhub')(url, { headers: { 'User-Agent': 'MacroFXDashboard/1.0' } });
          if (!res.ok) return json([]);
          const data = await res.json();
          const obs  = (data.economicCalendar || [])
            .filter(e => e.actual != null && e.actual !== '' && e.estimate != null && e.estimate !== '')
            .map(e => ({
              time:     e.time,
              country:  e.country,
              event:    e.event,
              impact:   e.impact,
              actual:   e.actual,
              estimate: e.estimate,
              prev:     e.prev,
            }));
          return json(obs);
        } catch(e) {
          return json([]);
        }
      }

      // -- /api/analysis ----------------------------------------
      // Receives a full dashboard snapshot and returns a Claude-generated
      // trading intelligence brief as structured JSON.
      // Requires ANT_KEY env var (Anthropic API key).
      if (path === '/api/analysis' && request.method === 'POST') {
        if (!env.ANT_KEY) return err('ANT_KEY not configured  -  add it in Cloudflare Pages -> Settings -> Environment Variables (both Production and Preview scopes)', 503);
        try {
          const body = await request.json();
          const { pair, snapshot: s } = body;
          if (!pair || !s) return err('Missing pair or snapshot', 400);

          const prompt = `You are a professional FX/futures desk analyst. Analyse the following real-time dashboard snapshot for ${pair} and produce a structured trading intelligence brief. Be direct, specific, and actionable. Think like a prop trader who needs to make a decision in the next 30 minutes.

=== DASHBOARD SNAPSHOT: ${pair} ===

MACRO SCORE & TIER BREAKDOWN
Score: ${s.macroScore ?? 'N/A'} / 16  (${s.macroBias ?? 'N/A'})
Coherence: ${s.agreeCount ?? '?'}/7 tiers agree   Coherence bonus: ${s.coherenceBonus ?? 0}
Tier breakdown:
${s.tiers ? s.tiers.map(t => `  ${t.name}: ${t.score >= 0 ? '+' : ''}${t.score}  -  ${t.reading} (${t.val})`).join('\n') : '  Not available'}

VOLATILITY REGIME
Vol regime: ${s.volRegime ?? 'N/A'}  |  ATR percentile: ${s.atrPct ?? 'N/A'}th  |  ATR: ${s.atr ?? 'N/A'}
Recommended position size: ${s.positionSize ?? 'N/A'}%

PRICE & RANGE DATA
Current price: ${s.price ?? 'N/A'}
Asia range: ${s.asiaHigh ?? 'N/A'} - ${s.asiaLow ?? 'N/A'}  (${s.asiaRangePips ?? 'N/A'} pips)  *  ${s.priceVsAsia ?? 'N/A'}
Asia yesterday: ${s.asiaYestHigh ?? 'N/A'} - ${s.asiaYestLow ?? 'N/A'}
Monday range: ${s.mondayHigh ?? 'N/A'} - ${s.mondayLow ?? 'N/A'}  (${s.mondayRangePips ?? 'N/A'} pips)  *  ${s.priceVsMonday ?? 'N/A'}

DAILY PIVOTS
R3: ${s.r3 ?? 'N/A'}  |  R2: ${s.r2 ?? 'N/A'}  |  R1: ${s.r1 ?? 'N/A'}  |  PP: ${s.pp ?? 'N/A'}
S1: ${s.s1 ?? 'N/A'}  |  S2: ${s.s2 ?? 'N/A'}  |  S3: ${s.s3 ?? 'N/A'}

FIB CONFLUENCES DETECTED (${s.confluenceCount ?? 0} total shown)
${s.confluences && s.confluences.length > 0
  ? s.confluences.map(c => `  ${c.stars}* @ ${c.price}  [${c.sources}]  ${c.tight ? 'TIGHT' : 'NORMAL'}${(c.density||1) >= 2 ? ` CLUSTER×${c.density}` : ''}  dist: ${c.distPips}p  dir: ${c.direction ?? 'AT LEVEL'}  ${c.aligned ? 'v bias-aligned' : ''}  ${c.pivotMatch ? ` near ${c.pivotMatch}` : ''}`).join('\n')
  : '  None detected in current display mode'}

CME OI / OPTIONS POSITIONING
${s.oi ? `Max Pain: ${s.oi.maxPain}  |  Call Wall: ${s.oi.callWall} (${s.oi.callWallOI} OI)  |  Put Wall: ${s.oi.putWall} (${s.oi.putWallOI} OI)
P/C Ratio: ${s.oi.pcRatio}  ->  ${s.oi.pcBias}
Total Call OI: ${s.oi.totalCallOI}  |  Total Put OI: ${s.oi.totalPutOI}
OI Flow  -  calls: ${s.oi.totalCallChg ?? 'N/A'}  puts: ${s.oi.totalPutChg ?? 'N/A'}
Aggregate GEX: ${s.oi.gex ?? 'N/A'}  |  DEX: ${s.oi.dex ?? 'N/A'}  ->  ${s.oi.gexRead ?? 'N/A'}
Gamma flip level: ${s.oi.gammaFlip ?? 'N/A'}
Top strikes (strike | callOI/putOI | type):
${s.oi.topLevels ? s.oi.topLevels.slice(0,6).map(l => `  ${l.strike}  C:${l.callOI} / P:${l.putOI}  ${l.strike > s.price ? 'RESISTANCE' : 'SUPPORT'}`).join('\n') : '  N/A'}`
  : '  No OI data loaded for this pair  -  paste via  OI button'}

YIELD CURVE & MACRO SNAPSHOT
US 2s10s spread: ${s.us2s10s ?? 'N/A'} bp  ->  ${s.curveShape ?? 'N/A'}
VIX: ${s.vix ?? 'N/A'}  (prev: ${s.vixPrev ?? 'N/A'})  ${s.vix && s.vixPrev ? (s.vix > s.vixPrev ? '^ rising fear' : 'v falling fear') : ''}
HY credit spread: ${s.hy ?? 'N/A'} bp  (prev: ${s.hyPrev ?? 'N/A'} bp)
DXY: ${s.dxy ?? 'N/A'}  (prev: ${s.dxyPrev ?? 'N/A'})
AUD/JPY carry: ${s.audjpy ?? 'N/A'}  (prev: ${s.audjpyPrev ?? 'N/A'})
NFCI: ${s.nfci ?? 'N/A'}
10Y TIPS real yield: ${s.tips ?? 'N/A'}%  |  Breakeven inflation: ${s.bei ?? 'N/A'}%
Cross-asset risk sentiment: ${s.riskSentiment ?? 'N/A'}

Foreign curves: ${s.foreignCurves ?? 'N/A'}

EXECUTION QUALITY (OANDA live spread)
Spread right now: ${s.spreadPips ?? 'N/A'} pips  |  Typical: ${s.typicalSpreadPips ?? 'N/A'} pips  |  Classification: ${s.spreadClassification ?? 'N/A'}
${s.spreadClassification === 'EXTREME' ? 'WARNING: spread is extreme - do not enter, market is illiquid or pre-event' : s.spreadClassification === 'WIDE' ? 'NOTE: spread is elevated - entry cost is high, wait for normalisation or widen stop to account for it' : ''}

RETAIL CROWD POSITIONING (Myfxbook community)
Retail long: ${s.retailLongPct ?? 'N/A'}%  |  Short: ${s.retailShortPct ?? 'N/A'}%  |  Crowding: ${s.retailCrowding ?? 'N/A'}
Avg price of retail longs: ${s.avgLongPrice ?? 'N/A'}  |  Avg price of retail shorts: ${s.avgShortPrice ?? 'N/A'}
Contrarian signal vs macro bias: ${s.retailContrarian ? 'YES - retail crowd opposes macro direction (supportive for trade)' : s.retailSentiment === 'BALANCED' ? 'Crowd is balanced - neutral' : 'NO - retail crowd agrees with macro direction (crowding risk)'}

GARCH VOLATILITY FORECAST
${s.garch ? `GARCH(1,1) daily range forecast: ${s.garch.forecast}  |  68% CI: ${s.garch.ci68}  |  95% CI: ${s.garch.ci95}
Vol clustering: ${s.garch.cluster}  -  ${s.garch.clusterMsg}
Annualised sigma: ${s.garch.sigmaAnn}  |  Used today: ${s.garch.usedToday}  |  ${s.garch.remaining}` : '  GARCH not available (insufficient bar history)'}

REGIME TRANSITION RISK
${s.regimeTransition ? `Risk level: ${s.regimeTransition.risk} (score ${s.regimeTransition.score}/100)
${s.regimeTransition.consecutiveDays} consecutive days in ${s.regimeTransition.regime} vol${s.regimeTransition.compressing ? '  -  ATR compressing (pre-shock risk building)' : s.regimeTransition.expanding ? '  -  ATR expanding' : ''}
${s.regimeTransition.summary}
${s.regimeTransition.detail}` : '  Not available'}

ARMA(1,1) SPREAD FORECAST (10Y rate differential, 5-day)
${s.armaForecast ? `Direction: ${s.armaForecast.direction}  |  Confidence: ${s.armaForecast.confidence}  |  Model skill: ${s.armaForecast.skill}
1-day spread change: ${s.armaForecast.f1d ?? 'N/A'}  |  5-day spread change: ${s.armaForecast.f5d ?? 'N/A'}
Pair implication: ${s.armaForecast.pairBias}
AR(?): ${s.armaForecast.phi}  MA(?): ${s.armaForecast.theta}` : '  ARMA not available (compass data not loaded)'}

SPREAD SIGNAL ENGINE
${s.spreadSignal ? `Bias: ${s.spreadSignal.bias}  |  Type: ${s.spreadSignal.type}  |  Score: ${s.spreadSignal.score}
Fair value gap: ${s.spreadSignal.fvPips ?? 'N/A'} pips ${s.spreadSignal.fvBull ? '(undervalued  -  buy bias)' : '(overvalued  -  sell bias)'}
${s.spreadSignal.lagDetected ? '! LAG DETECTED  -  spread moved ahead of price, catch-up move likely' : ''}` : '  Signal engine not available'}

COT POSITIONING (CFTC Traders in Financial Futures — Leveraged Funds / Managed Money)
${s.cot ? `Report date: ${s.cot.reportDate ?? 'N/A'}  |  Open Interest: ${s.cot.openInterest ?? 'N/A'}
Leveraged funds net: ${s.cot.levNet ?? 'N/A'} (${s.cot.levNetChg != null ? (s.cot.levNetChg >= 0 ? '+' : '') + s.cot.levNetChg : 'N/A'} wk)  |  Net % of OI: ${s.cot.levPct != null ? s.cot.levPct.toFixed(1) + '%' : 'N/A'}
Spec traders: ${s.cot.numLevLong ?? 'N/A'} long · ${s.cot.numLevShort ?? 'N/A'} short  |  Avg size: ${s.cot.avgContracts ?? 'N/A'} contracts
Asset Mgr net: ${s.cot.amNet ?? 'N/A'} (${s.cot.amNetChg != null ? (s.cot.amNetChg >= 0 ? '+' : '') + s.cot.amNetChg : 'N/A'} wk)  |  Dealer net: ${s.cot.dealerNet ?? 'N/A'}
Gross L/S ratio: ${s.cot.grossRatio ?? 'N/A'}  |  Crowding: ${s.cot.crowdingPct != null ? s.cot.crowdingPct.toFixed(1) + '% of OI' : 'N/A'}${s.cot.crowdingPct >= 20 ? ' — EXTREME (unwind risk elevated)' : s.cot.crowdingPct >= 10 ? ' — ELEVATED' : ''}` : '  COT data not available (set CFTC URL via COT toolbar button)'}

HIGH CONFLUENCE ENTRIES (from multi-layer scanner)
${s.topEntries && s.topEntries.length > 0
  ? s.topEntries.map(e => `  ${e.stars}* ${e.direction.toUpperCase()} @ ${e.price}  Tags: ${e.tags}  SL: ${e.sl} (${e.slPips}p)  TP: ${e.tp} (${e.tpNote}${e.tpCapped ? ' - vol capped' : ''}, ${e.tpPips}p)  R:R 1:${e.rr}  Size: ${e.size}%`).join('\n')
  : '  No high-confluence entries detected'}

SESSION INTELLIGENCE
Current session: ${s.session?.name ?? 'N/A'}  |  London time: ${s.session?.londonTime ?? 'N/A'}  |  Confidence multiplier: ${s.session?.confidence ?? 'N/A'}x
Context: ${s.session?.desc ?? 'N/A'}

VOLATILITY IMPULSE (5-bar momentum)
${s.volImpulse ? `Bias: ${s.volImpulse.bias.toUpperCase()}  |  Last 5 bars avg TR vs prior 5: ${s.volImpulse.pct >= 0 ? '+' : ''}${s.volImpulse.pct.toFixed(1)}%
${s.volImpulse.bias === 'expanding' ? '→ Vol accelerating — widen stops, beware stop-hunts' : s.volImpulse.bias === 'contracting' ? '→ Vol contracting — tighter stops possible, range trades favoured' : '→ Vol stable — no regime shift signal'}` : '  Not available (< 10 daily bars)'}

USD STRENGTH COMPOSITE (cross-pair normalised)
${s.usdStrength
  ? `${s.usdStrength.label}  |  Score: ${s.usdStrength.score}  |  Pairs: ${s.usdStrength.pairsUsed}/4
Per-pair z-scores: ${s.usdStrength.perPair || 'N/A'}
${s.usdStrength.fredConflict ? '⚠ FRED DXY disagrees with price-based composite — treat composite as primary signal' : 'FRED DXY consistent with composite'}
${s.crossConflict ? `CROSS-PAIR CONFLICT: ${s.crossConflict.type.toUpperCase()} (${s.crossConflict.severity}) — ${s.crossConflict.message}  |  Size adj: ×${s.crossConflict.sizeMult}` : 'No cross-pair conflict with current signal'}`
  : '  Insufficient pair data for composite (need 2+ USD pairs loaded)'}

DOLLAR REGIME (DXY)
${s.dollarRegime ? `${s.dollarRegime.label}  |  DXY: ${s.dollarRegime.dxy ?? 'N/A'}  |  Change: ${s.dollarRegime.change != null ? (s.dollarRegime.change >= 0 ? '+' : '') + s.dollarRegime.change + '%' : 'N/A'}  |  Strength: ${s.dollarRegime.strength}` : '  DXY data not available'}

ECONOMIC EVENT RISK
${s.eventRisk && !s.eventRisk.unavailable
  ? `Risk level: ${s.eventRisk.level.toUpperCase()}  |  Size multiplier: ${s.eventRisk.sizeMult}x
${s.eventRisk.inNext4h && s.eventRisk.inNext4h.length > 0
    ? 'Events next 4h: ' + s.eventRisk.inNext4h.map(e => `${e.country} ${e.impact?.toUpperCase()||'?'} "${e.event||'—'}" ${e.time ? new Date(e.time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'}) : ''}`).join(' | ')
    : 'No events in next 4 hours'}
${Object.keys(s.eventRisk.currencyRisk||{}).length > 0
    ? 'Currency risk: ' + Object.entries(s.eventRisk.currencyRisk).map(([c,r]) => `${c}: ${r.high}H/${r.medium}M`).join(', ')
    : ''}`
  : '  Economic calendar unavailable (FINNHUB_KEY not configured)'}

MACRO SURPRISE INDEX (30-day actual vs forecast)
${s.surpriseIndex && Object.keys(s.surpriseIndex).length > 0
  ? Object.entries(s.surpriseIndex).sort((a,b) => Math.abs(b[1])-Math.abs(a[1])).map(([c,v]) => `${c}: ${v >= 0 ? '+' : ''}${v.toFixed(2)}`).join('  |  ') +
    (s.pairSurprise != null ? `\nPair net surprise: ${s.pairSurprise >= 0 ? '+' : ''}${s.pairSurprise.toFixed(2)} (positive = bullish base ccy)` : '')
  : '  Surprise index unavailable (Finnhub not configured or no data with estimates)'}

=== END SNAPSHOT ===

You are a professional FX/futures prop desk analyst. Your job is to give a SPECIFIC, CALIBRATED trading brief - not generic observations.

Rules for your response:
1. Every level you mention must be a specific price, not a description. Say "1.0847" not "near resistance".
2. Every vol / spread observation must reference the actual numbers. Say "GARCH forecasts 42 pips today, 28 used, 14 remaining" not "volatility is moderate".
3. Retail crowd data is contrarian. If 70% of retail are long and macro says short, that is a TAILWIND (squeeze fuel), say so explicitly.
4. Spread classification gates entry quality. If spread is WIDE or EXTREME, say "do not enter now, wait for spread < X pips" with the actual X.
5. avgLongPrice and avgShortPrice are real liquidity clusters. If price is approaching avgShortPrice from below, that is a resistance cluster with real stops above it. Say so.
6. The headline must be one sentence a trader can act on. Not "mixed signals suggest caution." Something like "Fade the 1.0847 Fib/retail-cluster confluence short, target 1.0812, stop 1.0858, wait for spread to normalise below 0.6 pips."
7. goodToDoNow must be specific actions, not attitudes. "Wait for price to reach 1.0847 then look for 5m bearish engulf" not "be patient".
8. avoidNow must also be specific. "Do not chase the move if price is already below 1.0830" not "avoid chasing".
9. riskWarnings must reference actual values from the snapshot. "VIX at 24 (prev 19) - rising fear, USD bid likely to persist" not "volatility risk".
10. If retailCrowding is EXTREME and retailContrarian is true, call out the squeeze setup explicitly in the headline or tradingFramework.

Respond with a single valid JSON object. No markdown. No text outside the JSON. All string values 1-2 sentences max. Max 3 items per arrays.
convictionScore MUST be an integer from 0 to 10 only (0=no conviction, 5=moderate, 10=maximum). Do not use any other scale.
tldr: plain text ~100 words, copy-paste ready brief. Use this exact format (newlines with \\n):
"[PAIR] [BIAS] [SCORE]/10 | [REGIME]\\n[1-2 sentence market read]\\nWatch: [up to 3 key levels with price and type]\\nDo: [specific action]. Avoid: [what to avoid]. Risk: [main risk or event]"

{"overallBias":"LONG|SHORT|NEUTRAL","conviction":"HIGH|MEDIUM|LOW","convictionScore":5,"headline":"","regime":{"label":"TRENDING|RANGING|BREAKOUT RISK|MEAN-REVERSION|CHOPPY","detail":""},"macroRead":"","yieldCurveRead":"","oiRead":"","garchRead":"","armaRead":"","spreadSignalRead":"","cotRead":"","sessionRead":"","dollarRegimeRead":"","eventRiskRead":"","surpriseRead":"","keyLevels":[{"price":"","type":"CALL WALL|PUT WALL|MAX PAIN|GAMMA FLIP|FIB CONFLUENCE|PIVOT|RANGE HIGH|RANGE LOW","significance":""}],"tradingFramework":"","goodToDoNow":["",""],"avoidNow":["",""],"breakoutTrigger":"","reversionTrigger":"","cleanBreakPotential":"LOW|MEDIUM|HIGH","cleanBreakRationale":"","sentimentPositioning":"","reflexivity":"","riskWarnings":["",""],"tldr":""}`;

          const antRes = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': env.ANT_KEY,
              'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
              model: 'claude-opus-5',
              max_tokens: 16000,
              system: 'You are a professional FX/futures desk analyst. You ALWAYS respond with valid complete JSON only  -  no markdown, no backticks, no text before or after the JSON object. Keep each string value to 1-2 sentences max. Arrays max 3 items. JSON must be fully closed.',
              messages: [{ role: 'user', content: prompt }]
            })
          });

          if (!antRes.ok) {
            const errTxt = await antRes.text();
            return err(`Anthropic API error ${antRes.status}: ${errTxt.slice(0, 200)}`);
          }

          const antData = await antRes.json();

          // Detect truncation before trying to parse
          if (antData.stop_reason === 'max_tokens') {
            return err('Response truncated (hit token limit)  -  please try again');
          }

          // content[0] is a THINKING block on claude-opus-5 (adaptive thinking is on by
          // default) — find the text block by type or this silently returns ''.
          const rawText = (Array.isArray(antData?.content) ? antData.content : [])
            .find(b => b?.type === 'text' && typeof b.text === 'string')?.text ?? '';
          // Strip any accidental markdown fences
          const clean = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

          let parsed;
          try {
            parsed = JSON.parse(clean);
          } catch(e) {
            return err(`JSON parse failed (stop=${antData.stop_reason}, tokens=${antData.usage?.output_tokens}): ${clean.slice(0, 400)}`);
          }

          return json({ ok: true, analysis: parsed, generatedAt: new Date().toISOString() });

        } catch(e) {
          return err('Analysis route error: ' + e.message);
        }
      }

      // -- /api/telegram/config GET -----------------------------
      // Returns whether Telegram bot credentials are stored.
      // Never returns the token itself — only chatId and configured flag.
      if (path === '/api/telegram/config' && request.method === 'GET') {
        if (!env.FX_SCORES) return json({ configured: false, reason: 'KV not bound' });
        try {
          const raw = await env.FX_SCORES.get('tg_config');
          if (!raw) return json({ configured: false });
          const cfg = JSON.parse(raw);
          return json({ configured: !!(cfg.token && cfg.chatId), chatId: cfg.chatId ?? null });
        } catch(e) {
          return json({ configured: false, reason: e.message });
        }
      }

      // -- /api/telegram/config PUT -----------------------------
      // Saves Telegram bot token + chat ID to KV.
      // Body: { token, chatId }
      if (path === '/api/telegram/config' && request.method === 'PUT') {
        if (!env.FX_SCORES) return err('KV not bound', 503);
        try {
          const body = await request.json();
          if (!body.token || !body.chatId) return err('token and chatId required', 400);
          await env.FX_SCORES.put('tg_config', JSON.stringify({
            token:  body.token.trim(),
            chatId: body.chatId.trim(),
          }));
          return json({ ok: true });
        } catch(e) {
          return err('Failed to save Telegram config: ' + e.message);
        }
      }

      // -- /api/telegram POST -----------------------------------
      // Sends a message via the configured Telegram bot.
      // Body: { message, parseMode? }
      // Reads bot token + chat ID from KV — never exposed to the browser.
      if (path === '/api/telegram' && request.method === 'POST') {
        if (!env.FX_SCORES) return err('KV not bound', 503);
        try {
          const raw = await env.FX_SCORES.get('tg_config');
          if (!raw) return json({ ok: false, error: 'Telegram not configured — add bot token and chat ID via the alert settings modal' });
          const cfg = JSON.parse(raw);
          if (!cfg.token || !cfg.chatId) return json({ ok: false, error: 'Telegram config incomplete' });

          const body = await request.json();
          const message   = body.message ?? '';
          const parseMode = body.parseMode ?? 'HTML';

          if (!message) return err('message required', 400);

          const tgRes = await fetch(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id:    cfg.chatId,
              text:       message,
              parse_mode: parseMode,
            }),
          });
          const tgData = await tgRes.json();
          if (!tgData.ok) return json({ ok: false, error: tgData.description ?? 'Telegram API error' });
          return json({ ok: true });
        } catch(e) {
          return err('Telegram send error: ' + e.message);
        }
      }

      // -- /api/cot/urls GET ------------------------------------
      // Returns stored CFTC report URLs for each asset class.
      // Migrates legacy single cot_url key transparently.
      if (path === '/api/cot/urls' && request.method === 'GET') {
        if (!env.FX_SCORES) return json({ urls: { fx: null, gold: null, equity: null } });
        const raw = await env.FX_SCORES.get('cot_urls').catch(() => null);
        if (raw) return json({ urls: JSON.parse(raw) });
        // Migrate old single-URL key
        const oldRaw = await env.FX_SCORES.get('cot_url').catch(() => null);
        const oldUrl = oldRaw ? JSON.parse(oldRaw) : null;
        return json({ urls: { fx: oldUrl, gold: null, equity: null } });
      }

      // -- /api/cot/urls PUT ------------------------------------
      // Saves CFTC report URLs. Body: { fx, gold, equity } — any can be null.
      if (path === '/api/cot/urls' && request.method === 'PUT') {
        if (!env.FX_SCORES) return err('KV not bound — add FX_SCORES namespace in Cloudflare Pages settings', 503);
        const body = await request.json().catch(() => ({}));
        const urls = { fx: body.fx || null, gold: body.gold || null, equity: body.equity || null };
        for (const [key, u] of Object.entries(urls)) {
          if (u && !u.includes('cftc.gov')) return err(`Invalid ${key} URL — must contain cftc.gov`, 400);
        }
        await env.FX_SCORES.put('cot_urls', JSON.stringify(urls));
        return json({ ok: true });
      }

      // -- /api/cot ---------------------------------------------
      // Fetches and parses CFTC COT reports for all configured URL types.
      // FX + equity → TFF parser; gold → Disaggregated parser.
      // Results are merged into a single object keyed by pair symbol.
      if (path === '/api/cot') {
        if (!env.FX_SCORES) return json({ ok: false, reason: 'KV not bound' });

        // Load stored URLs, falling back to legacy key
        let urls = { fx: null, gold: null, equity: null };
        const storedRaw = await env.FX_SCORES.get('cot_urls').catch(() => null);
        if (storedRaw) {
          urls = JSON.parse(storedRaw);
        } else {
          const oldRaw = await env.FX_SCORES.get('cot_url').catch(() => null);
          if (oldRaw) urls.fx = JSON.parse(oldRaw);
        }

        if (!urls.fx && !urls.gold && !urls.equity) {
          return json({ ok: false, reason: 'No COT URLs configured — set them on Site settings (site-settings.html#cot)' });
        }

        const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; MacroRangeDashboard)', cache: 'no-store' };
        const merged = {};
        const errors = [];

        // FX (TFF report — also covers NAS100 if equity URL not separate)
        if (urls.fx) {
          try {
            const res = await _web('cftc')(urls.fx, { headers: { 'User-Agent': UA['User-Agent'] }, cache: 'no-store' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            Object.assign(merged, parseCFTCFile(await res.text()));
          } catch(e) { errors.push(`FX: ${e.message}`); }
        }

        // Equity (TFF report — only fetch separately if URL differs from fx)
        if (urls.equity && urls.equity !== urls.fx) {
          try {
            const res = await _web('cftc')(urls.equity, { headers: { 'User-Agent': UA['User-Agent'] }, cache: 'no-store' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const eqData = parseCFTCFile(await res.text());
            // Merge only equity symbols to avoid overwriting FX data
            if (eqData['NAS100_USD']) merged['NAS100_USD'] = eqData['NAS100_USD'];
          } catch(e) { errors.push(`Equity: ${e.message}`); }
        }

        // Gold (Disaggregated report)
        if (urls.gold) {
          try {
            const res = await _web('cftc')(urls.gold, { headers: { 'User-Agent': UA['User-Agent'] }, cache: 'no-store' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            Object.assign(merged, parseCFTCDisaggFile(await res.text()));
          } catch(e) { errors.push(`Gold: ${e.message}`); }
        }

        const pairsFound = Object.keys(merged).length;
        if (pairsFound === 0) {
          return err(`Parsed 0 pairs.${errors.length ? ' Errors: ' + errors.join('; ') : ' Check URLs are correct CFTC report types.'}`, 422);
        }

        const reportDate = merged['EUR/USD']?.changeDate || merged['XAU/USD']?.changeDate || merged['NAS100_USD']?.changeDate || null;
        return json({ ok: true, data: merged, pairsFound, reportDate, errors: errors.length ? errors : undefined });
      }

      // -- /api/cot-extremes ------------------------------------------
      // Fetches the most recent 200 weekly COT reports (~3.85 years, see COT_LIMIT
      // below) from the CFTC PRE Socrata API. Computes percentile ranks and z-scores
      // against that ~200-week window for 35+ instruments across FX, metals, energy,
      // grains, equities, rates, and crypto. Cached in KV for 7 days (COT releases
      // weekly on Fridays).
      // NOTE: this used to say "3 years" — a `fromDate` cutoff was computed for that
      // but never actually applied to the query, so the real window was always this
      // row-count limit, not a date-anchored one. Comment corrected to match reality;
      // no behavior change here. A true 156-week (3yr) rolling window is a deliberate,
      // separate change — it would tighten the window and shift every computed
      // percentile/z-score, so it's not folded silently into this comment fix.
      if (path === '/api/cot-extremes') {
        const debugMode = url.searchParams.get('debug') === '1';

        const wantHist0 = (url.searchParams.get('history') || '').toUpperCase();
        const forceFresh = url.searchParams.get('refresh') === '1';

        // v3/v2: bumped when the payload shape changed (COT_LIMIT 200->156,
        // COT_MIN_HISTORY added, specShareChg added) so a stale-but-unexpired 7-day
        // cache entry from before that change can't get served under the new schema
        // — flow() filtering on specShareChg would otherwise silently show "no data"
        // against an old cached payload that never had that field, for up to 7 days.
        if (!debugMode && !forceFresh && env.FX_SCORES) {
          const cached = await env.FX_SCORES.get(COT_KV.extremes).catch(() => null);
          if (cached) {
            try {
              const { ts, data } = JSON.parse(cached);
              if (Date.now() - ts < 7 * 24 * 60 * 60 * 1000 && !cotCacheIsStale({ cachedReportDate: data?.reportDate, cachedAtMs: ts, nowMs: Date.now(), sourceReportDate: await _cotNewestAtSource(Date.now()), carried: !!data?.carried?.length })) {   // a newer CFTC report is out: recompute instead of serving last week's until the 7 days run out
                // The cached payload is deliberately LEAN — the 200-week series is stripped
                // before caching, so a `?history=` request served straight from cache would
                // return null forever and no refresh would ever fix it (that is exactly what
                // happened). Serve the series from its OWN key instead, so clicking a market
                // costs a KV read rather than a fresh CFTC fetch.
                if (wantHist0) {
                  const sraw = await env.FX_SCORES.get(COT_KV.series).catch(() => null);
                  if (sraw) {
                    try {
                      const sj = JSON.parse(sraw);
                      const hit = sj?.series?.[wantHist0];
                      if (hit) return json({ ...data, history: hit });
                    } catch(_) {}
                  }
                  // No series stored yet (cached before this existed) → fall through and
                  // recompute, which populates the key for every later request.
                } else {
                  return json(data);
                }
              }
            } catch(_) {}
          }
        }

        // Disaggregated report: metals, energy, grains, softs, livestock
        const DISAGG = [
          { name:'GOLD - COMMODITY EXCHANGE INC.',             sym:'GOLD',   label:'GOLD',      group:'metals'    },
          { name:'SILVER - COMMODITY EXCHANGE INC.',           sym:'SILVER', label:'SILVER',    group:'metals'    },
          { name:'COPPER- #1 - COMMODITY EXCHANGE INC.',        alt:['COPPER-GRADE #1 - COMMODITY EXCHANGE INC.','COPPER - COMMODITY EXCHANGE INC.'], sym:'COPPER', label:'COPPER', group:'metals' },
          { name:'PLATINUM - NEW YORK MERCANTILE EXCHANGE',    sym:'PLAT',   label:'PLATINUM',  group:'metals'    },
          { name:'PALLADIUM - NEW YORK MERCANTILE EXCHANGE',   sym:'PALL',   label:'PALLADIUM', group:'metals'    },
          { name:'WTI-PHYSICAL - NEW YORK MERCANTILE EXCHANGE',             alt:['CRUDE OIL, LIGHT SWEET - NEW YORK MERCANTILE EXCHANGE','WTI FINANCIAL CRUDE OIL - NEW YORK MERCANTILE EXCHANGE'], sym:'WTI',    label:'CRUDE OIL', group:'energy' },
          { name:'BRENT LAST DAY - NEW YORK MERCANTILE EXCHANGE',           alt:['BRENT CRUDE OIL LAST DAY - ICE FUTURES EUROPE','BRENT LAST DAY FINANCIAL - ICE FUTURES EUROPE','BRENT CRUDE OIL - ICE FUTURES EUROPE'], sym:'BRENT',  label:'BRENT',     group:'energy' },
          // 023651, the main NYMEX future. HENRY HUB (03565B) is a smaller side contract whose managed money often sits on the other side.
          { name:'NAT GAS NYME - NEW YORK MERCANTILE EXCHANGE',              alt:['NATURAL GAS - NEW YORK MERCANTILE EXCHANGE'], sym:'NATGAS', label:'NAT GAS',   group:'energy' },
          { name:'GASOLINE RBOB - NEW YORK MERCANTILE EXCHANGE',            alt:['GASOLINE BLENDSTOCK (RBOB) - NEW YORK MERCANTILE EXCHANGE','NY HARBOR RBOB GASOLINE - NEW YORK MERCANTILE EXCHANGE'], sym:'RBOB',   label:'GASOLINE',  group:'energy' },
          { name:'CORN - CHICAGO BOARD OF TRADE',              sym:'CORN',   label:'CORN',      group:'grains'    },
          { name:'WHEAT-SRW - CHICAGO BOARD OF TRADE',         sym:'WHEAT',  label:'WHEAT',     group:'grains'    },
          { name:'SOYBEANS - CHICAGO BOARD OF TRADE',          sym:'SOYS',   label:'SOYBEANS',  group:'grains'    },
          { name:'SOYBEAN OIL - CHICAGO BOARD OF TRADE',       sym:'SYBO',   label:'SOY OIL',   group:'grains'    },
          { name:'SUGAR NO. 11 - ICE FUTURES U.S.',            sym:'SUGAR',  label:'SUGAR',     group:'softs'     },
          { name:'COFFEE C - ICE FUTURES U.S.',                sym:'COFFEE', label:'COFFEE',    group:'softs'     },
          { name:'COTTON NO. 2 - ICE FUTURES U.S.',            sym:'COTTON', label:'COTTON',    group:'softs'     },
          { name:'COCOA - ICE FUTURES U.S.',                   sym:'COCOA',  label:'COCOA',     group:'softs'     },
          { name:'LIVE CATTLE - CHICAGO MERCANTILE EXCHANGE',  sym:'CATTLE', label:'CATTLE',    group:'livestock' },
          { name:'LEAN HOGS - CHICAGO MERCANTILE EXCHANGE',    sym:'HOGS',   label:'HOGS',      group:'livestock' },
        ];

        // TFF report: FX, equities, rates, crypto
        // flip=true (JPY, CAD, CHF): the CME future is long the FOREIGN currency (quoted USD per JPY), so every directional
        // field for these rows is inverted into USD-PAIR terms: positive = long USDJPY / USDCAD / USDCHF = SHORT the yen,
        // loonie or franc. Consumers that want "long the currency" (a currency card, a cross) must turn them back:
        // js/cotState.js toCcyTerms / pctToCcyTerms. MXN stays flip:false (positive = long the peso).
        const TFF = [
          { name:'EURO FX - CHICAGO MERCANTILE EXCHANGE',              sym:'EUR',   label:'EUR',         group:'fx',       flip:false },
          { name:'BRITISH POUND - CHICAGO MERCANTILE EXCHANGE',        sym:'GBP',   label:'GBP',         group:'fx',       flip:false },
          { name:'JAPANESE YEN - CHICAGO MERCANTILE EXCHANGE',         sym:'JPY',   label:'JPY',         group:'fx',       flip:true  },
          { name:'AUSTRALIAN DOLLAR - CHICAGO MERCANTILE EXCHANGE',    sym:'AUD',   label:'AUD',         group:'fx',       flip:false },
          { name:'CANADIAN DOLLAR - CHICAGO MERCANTILE EXCHANGE',      sym:'CAD',   label:'CAD',         group:'fx',       flip:true  },
          { name:'SWISS FRANC - CHICAGO MERCANTILE EXCHANGE',          sym:'CHF',   label:'CHF',         group:'fx',       flip:true  },
          { name:'NZ DOLLAR - CHICAGO MERCANTILE EXCHANGE',             alt:['NEW ZEALAND DOLLAR - CHICAGO MERCANTILE EXCHANGE'], sym:'NZD', label:'NZD', group:'fx', flip:false },
          { name:'MEXICAN PESO - CHICAGO MERCANTILE EXCHANGE',         sym:'MXN',   label:'MXN',         group:'fx',       flip:false },
          // The ICE US Dollar Index future (CFTC code 098662): the DIRECT read on dollar
          // positioning. Until this line, USD was derived on today.html as the mirror of
          // the other majors' CME futures. Quoted as dollar-per-basket, so no flip.
          { name:'USD INDEX - ICE FUTURES U.S.',                      alt:['U.S. DOLLAR INDEX - ICE FUTURES U.S.'], sym:'USD', label:'USD INDEX (DXY)', group:'fx', flip:false },
          { name:'NASDAQ MINI - CHICAGO MERCANTILE EXCHANGE',          alt:['NASDAQ-100 MINI - CHICAGO MERCANTILE EXCHANGE','E-MINI NASDAQ-100 - CHICAGO MERCANTILE EXCHANGE'], sym:'NQ', label:'NQ', group:'equities', flip:false },
          { name:'E-MINI S&P 500 - CHICAGO MERCANTILE EXCHANGE',       sym:'ES',    label:'ES (S&P500)', group:'equities', flip:false },
          { name:'DJIA x $5 - CHICAGO BOARD OF TRADE',                 sym:'YM',    label:'DOW',         group:'equities', flip:false },
          { name:'RUSSELL E-MINI - CHICAGO MERCANTILE EXCHANGE',       alt:['E-MINI RUSSELL 2000 - CHICAGO MERCANTILE EXCHANGE','RUSSELL 2000 MINI INDEX FUTURES - CHICAGO MERCANTILE EXCHANGE'], sym:'RTY', label:'RUSSELL 2K', group:'equities', flip:false },
          { name:'UST 10Y NOTE - CHICAGO BOARD OF TRADE',              alt:['10-YEAR U.S. TREASURY NOTES - CHICAGO BOARD OF TRADE','ULTRA UST 10Y - CHICAGO BOARD OF TRADE'], sym:'TY', label:'10Y T-NOTE', group:'rates', flip:false },
          { name:'UST BOND - CHICAGO BOARD OF TRADE',                  alt:['30-YEAR TREASURY BONDS - CHICAGO BOARD OF TRADE','U.S. TREASURY BONDS - CHICAGO BOARD OF TRADE'], sym:'US', label:'30Y T-BOND', group:'rates', flip:false },
          { name:'UST 2Y NOTE - CHICAGO BOARD OF TRADE',               alt:['2-YEAR U.S. TREASURY NOTES - CHICAGO BOARD OF TRADE'], sym:'TU', label:'2Y T-NOTE', group:'rates', flip:false },
          { name:'BITCOIN - CHICAGO MERCANTILE EXCHANGE',               sym:'BTC',   label:'BITCOIN',     group:'crypto',   flip:false },
        ];

        const PRE = 'https://publicreporting.cftc.gov/resource';

        const pctRank = (hist, cur) => {
          if (!hist.length) return 50;
          return Math.round(hist.filter(v => v < cur).length / hist.length * 100);
        };
        const zScore = (hist, cur) => {
          const n = hist.length;
          if (n < 2) return 0;
          const mean = hist.reduce((s, v) => s + v, 0) / n;
          const std  = Math.sqrt(hist.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
          return std > 0 ? +((cur - mean) / std).toFixed(2) : 0;
        };

        // Use Socrata's column equality URL parameter (no SoQL $where needed).
        // $order by the confirmed date field ensures most-recent COT_LIMIT rows are returned.
        // alt names tried sequentially if the primary name returns empty OR is stale.
        // Stale = latest record older than 90 days (CFTC renames instruments; old names persist but stop updating).
        // 156 weeks = a true rolling 3-year window (matches the education notes' "3-year
        // history" and the reference spec's explicit 156-week/3yr window) rather than the
        // previous fixed 200-row limit, which had drifted to ~3.85 years with no documented
        // reason. COT_MIN_HISTORY mirrors the same spec: don't produce a percentile/z-score
        // off too little history — an instrument with under 52 weeks on file gets nulls
        // instead of a number that looks precise but isn't backed by enough data.
        // Twice a week from 14 Dec 2026 (js/cotFreshness.js weeklyRows): twice the rows are asked for and one a week is kept behind the newest, so 156 is still three years.
        const COT_LIMIT = 156, COT_FETCH = 330;
        const COT_MIN_HISTORY = 52;
        const enoughHistory = sorted => sorted.length >= COT_MIN_HISTORY;
        const staleCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        async function fetchInstRows(datasetId, marketName, altNames = []) {
          const tried = [];
          for (const name of [marketName, ...altNames]) {
            const params = new URLSearchParams({
              market_and_exchange_names: name,
              '$limit': String(COT_FETCH),
              '$order': 'report_date_as_yyyy_mm_dd DESC',
            });
            try {
              const res = await _web('cftc')(`${PRE}/${datasetId}.json?${params}`, { signal: AbortSignal.timeout(12000) });
              if (!res.ok) { tried.push(`${name}(HTTP ${res.status})`); continue; }
              const d = await res.json();
              if (Array.isArray(d) && d.length > 0) {
                const latestDate = (d[0].report_date_as_yyyy_mm_dd ?? '').toString().split('T')[0];
                if (latestDate < staleCutoff) { tried.push(`${name}(stale:${latestDate})`); continue; }
                return { rows: weeklyRows([...d].sort((x, y) => String(y.report_date_as_yyyy_mm_dd ?? '').localeCompare(String(x.report_date_as_yyyy_mm_dd ?? ''))), r => r.report_date_as_yyyy_mm_dd, { keep: COT_LIMIT }), err: null };
              }
              tried.push(`${name}(empty)`);
            } catch(e) { tried.push(`${name}(timeout)`); }
          }
          return { rows: null, err: `no match: ${tried.join(' | ')}` };
        }

        // Discovery helper: returns all market names in a dataset that have data since staleCutoff.
        // Used in debug mode to identify correct current market names when an instrument is stale/missing.
        async function discoverActiveNames(datasetId) {
          try {
            const params = new URLSearchParams({
              '$select': 'market_and_exchange_names',
              '$where': `report_date_as_yyyy_mm_dd >= '${staleCutoff}T00:00:00.000'`,
              '$group': 'market_and_exchange_names',
              '$limit': '600',
            });
            const res = await _web('cftc')(`${PRE}/${datasetId}.json?${params}`, { signal: AbortSignal.timeout(15000) });
            if (!res.ok) return [];
            const d = await res.json();
            return Array.isArray(d) ? d.map(r => r.market_and_exchange_names).filter(Boolean).sort() : [];
          } catch(e) { return []; }
        }

        // Detect the date field name from a sample row (CFTC uses different names across datasets)
        const detectDate = row => {
          for (const f of ['report_date_as_yyyy_mm_dd','as_of_date_in_form_yymmdd','report_date','date'])
            if (row?.[f] !== undefined) return f;
          return null;
        };

        // Fetch all instruments in parallel (35 total, 2 datasets)
        const fetchErrors = [];
        const [disaggFetches, tffFetches] = await Promise.all([
          Promise.all(DISAGG.map(inst => fetchInstRows('72hh-3qpy', inst.name, inst.alt ?? []).then(r => ({ inst, ...r })))),
          Promise.all(TFF.map(inst   => fetchInstRows('gpe5-46if', inst.name, inst.alt ?? []).then(r => ({ inst, ...r })))),
        ]);

        // Collect rows and log any per-instrument errors
        const disaggByName = {}, tffByName = {};
        for (const { inst, rows, err } of disaggFetches) {
          if (rows?.length) disaggByName[inst.name] = rows;
          else fetchErrors.push(`disagg ${inst.sym}: ${err || 'empty'}`);
        }
        for (const { inst, rows, err } of tffFetches) {
          if (rows?.length) tffByName[inst.name] = rows;
          else fetchErrors.push(`tff ${inst.sym}: ${err || 'empty'}`);
        }

        const disaggRows = Object.values(disaggByName).flat();
        const tffRows    = Object.values(tffByName).flat();

        const pi    = n => parseInt(n) || 0;
        const mktNm = r => (r.market_and_exchange_names ?? r.contract_market_name ?? '').trim();
        const _dateF = detectDate(disaggRows[0] ?? tffRows[0] ?? null);

        // The row about four weeks before the newest, found BY DATE, not by counting rows: the CFTC sometimes publishes two reports a few days apart
        // (14 and 16 Dec 2026), and row 4 was then only about three weeks back, so one week was counted twice in every "4-week change".
        // Returns the first row at least 25 days older than the newest; with no usable dates it falls back to row 4.
        function idx4w(sorted) {
          if (!_dateF) return 4;
          const t0 = Date.parse(String(sorted[0]?.[_dateF] ?? '').split('T')[0]);
          if (!Number.isFinite(t0)) return 4;
          for (let k = 1; k < sorted.length; k++) { const t = Date.parse(String(sorted[k]?.[_dateF] ?? '').split('T')[0]); if (Number.isFinite(t) && t0 - t >= 25 * 864e5) return k; }
          return sorted.length;   // not enough history: the lookups below read undefined and give null
        }
        function sortByDate(recs) {
          if (!_dateF) return recs;
          return [...recs].sort((a, b) => (b[_dateF] ?? '').toString().localeCompare((a[_dateF] ?? '').toString()));
        }

        function processDisagg(byName, instList) {
          const results = [];
          for (const inst of instList) {
            const recs = byName[inst.name];
            if (!recs?.length) continue;
            const sorted = sortByDate(recs);
            const cur = sorted[0];
            const i4 = idx4w(sorted);
            const mmL  = r => pi(r.m_money_positions_long_all  ?? r.m_money_positions_long  ?? r.managed_money_long_all  ?? r.mm_long);
            const mmS  = r => pi(r.m_money_positions_short_all ?? r.m_money_positions_short ?? r.managed_money_short_all ?? r.mm_short);
            const pmL  = r => pi(r.prod_merc_positions_long_all ?? r.prod_merc_positions_long ?? r.producer_long_all ?? r.prod_long);
            const pmS  = r => pi(r.prod_merc_positions_short_all ?? r.prod_merc_positions_short ?? r.producer_short_all ?? r.prod_short);
            const specNets = sorted.map(r => mmL(r) - mmS(r));
            const commNets = sorted.map(r => pmL(r) - pmS(r));
            const oiSer    = sorted.map(r => pi(r.open_interest_all ?? r.open_interest));
            const h = a => a.slice(1);
            // CROWDING = net position as a SHARE of open interest, then ranked.
            //
            // `specPct` alone ranks the RAW contract count over the window, which conflates
            // "more crowded" with "bigger market": open interest itself moves a lot, so
            // 50,000 net long means different things at different times. ES is the live
            // example — its open interest sits at the 9th percentile of its own range while
            // raw spec net ranks 64th, so the two disagree about how stretched positioning
            // is. Dividing first and ranking after answers the question actually being
            // asked. The raw percentiles stay alongside so nothing downstream breaks and
            // the two reads can be compared directly.
            const specShare = specNets.map((v, k) => (oiSer[k] > 0 ? v / oiSer[k] : null));
            const commShare = commNets.map((v, k) => (oiSer[k] > 0 ? v / oiSer[k] : null));
            const clean = a => a.filter(v => v != null && Number.isFinite(v));
            const eh = enoughHistory(sorted);
            results.push({
              sym: inst.sym, label: inst.label, group: inst.group,
              specPct: eh ? pctRank(h(specNets), specNets[0]) : null, commPct: eh ? pctRank(h(commNets), commNets[0]) : null,
              specNet: specNets[0], commNet: commNets[0],
              specZ: eh ? zScore(h(specNets), specNets[0]) : null, commZ: eh ? zScore(h(commNets), commNets[0]) : null,
              // OI-normalised. `*Share` is the signed fraction of OI (as %), `*SharePct`
              // its percentile over the same window, `specShareZ` the z of that share.
              specShare: specShare[0] != null ? +(specShare[0] * 100).toFixed(2) : null,
              commShare: commShare[0] != null ? +(commShare[0] * 100).toFixed(2) : null,
              specSharePct: (eh && specShare[0] != null) ? pctRank(clean(h(specShare)), specShare[0]) : null,
              commSharePct: (eh && commShare[0] != null) ? pctRank(clean(h(commShare)), commShare[0]) : null,
              specShareZ: (eh && specShare[0] != null) ? zScore(clean(h(specShare)), specShare[0]) : null,
              // Week-over-week change in the OI-normalised share itself (percentage points),
              // not the raw contract delta CFTC reports — this week's share minus last
              // week's, matching the reference spec's flow definition exactly rather than
              // dividing a raw contract change by only this week's open interest.
              specShareChg: (specShare[0] != null && specShare[1] != null) ? +((specShare[0] - specShare[1]) * 100).toFixed(3) : null,
              // Same definition over a 4-WEEK lookback — a month of drift, which separates a
              // reading that arrived this week from one that has been grinding the same way
              // since last month. Null for the first four weeks of an instrument's history,
              // and null on any cached payload written before this field existed (the 7-day
              // cache is not version-bumped for an additive field) — the UI renders "—".
              specShareChg4w: (specShare[0] != null && specShare[i4] != null) ? +((specShare[0] - specShare[i4]) * 100).toFixed(3) : null,
              grossRatio: mmS(cur) > 0 ? +(mmL(cur) / mmS(cur)).toFixed(2) : null,
              openInterest: oiSer[0], oiPct: eh ? pctRank(h(oiSer), oiSer[0]) : null,
              // the change over the week: this report against the one kept a week before it. It was the CFTC's own change field, which since 14 Dec 2026 is the change since
              // the report two to five days earlier; that field is kept beside it as reportChg.
              weeklyChg: specNets.length > 1 ? specNets[0] - specNets[1] : pi(cur.change_in_m_money_long_all ?? cur.chg_mm_long) - pi(cur.change_in_m_money_short_all ?? cur.chg_mm_short),
              reportChg: pi(cur.change_in_m_money_long_all ?? cur.chg_mm_long) - pi(cur.change_in_m_money_short_all ?? cur.chg_mm_short),
              histLen: sorted.length, reportDate: _dateF ? (cur[_dateF] ?? '').toString().split('T')[0] : null,
              // The 200-week series is computed here to rank the current value, then was
              // thrown away — so nothing downstream could chart the trend that gives a
              // percentile its meaning. Kept on the row (oldest→newest) and stripped from
              // the default response below, since 35 instruments x 200 weeks x 3 series is
              // far too much to ship on every poll.
              _series: {
                dates: sorted.map(r => (_dateF ? (r[_dateF] ?? '').toString().split('T')[0] : null)).reverse(),
                specNet: specNets.slice().reverse(),
                commNet: commNets.slice().reverse(),
                oi: oiSer.slice().reverse(),
                specShare: specShare.map(v => (v == null ? null : +(v * 100).toFixed(3))).reverse(),
              },
            });
          }
          return results;
        }

        function processTFF(byName, instList) {
          const results = [];
          for (const inst of instList) {
            const recs = byName[inst.name];
            if (!recs?.length) continue;
            const sorted = sortByDate(recs);
            const cur = sorted[0];
            const i4 = idx4w(sorted);
            const levL = r => pi(r.lev_money_positions_long_all  ?? r.lev_money_positions_long  ?? r.leveraged_funds_long_all  ?? r.lev_long);
            const levS = r => pi(r.lev_money_positions_short_all ?? r.lev_money_positions_short ?? r.leveraged_funds_short_all ?? r.lev_short);
            const amL  = r => pi(r.asset_mgr_positions_long_all  ?? r.asset_mgr_positions_long  ?? r.asset_manager_long_all    ?? r.asset_long);
            const amS  = r => pi(r.asset_mgr_positions_short_all ?? r.asset_mgr_positions_short ?? r.asset_manager_short_all   ?? r.asset_short);
            const dlL  = r => pi(r.dealer_positions_long_all  ?? r.dealer_long);
            const dlS  = r => pi(r.dealer_positions_short_all ?? r.dealer_short);
            const specNets = sorted.map(r => inst.flip ? levS(r) - levL(r) : levL(r) - levS(r));
            const commNets = sorted.map(r => { const net = (amL(r) - amS(r)) + (dlL(r) - dlS(r)); return inst.flip ? -net : net; });
            const oiSer    = sorted.map(r => pi(r.open_interest_all ?? r.open_interest));
            const h = a => a.slice(1);
            // THE PARTICIPANT SPLIT. `commNets` above adds asset managers and dealers into one
            // number, and the page then labels the other side "Speculators". That hides the
            // distinction the TFF report exists to make. Asset managers are real money, mostly
            // hedging, and are structurally short most FX futures; leveraged funds are the
            // fast, discretionary side. They routinely sit on OPPOSITE sides, and a one-number
            // read cannot tell you which of them is stretched.
            //
            // Live example, AUD on the 2026-10-06 report: leveraged funds net +54,133 (long,
            // 84th percentile of three years) while asset managers were net -101,428 (short,
            // and the most short in TWENTY YEARS as a share of open interest). Collapsed, that
            // reads as "the market is net short". Split, it is a crowded LONG by the fast money
            // against a record real-money short. Those imply opposite things, and the merged
            // field could not say which was which.
            //
            // Flipped like specNets, so every field of a JPY/CAD/CHF row is in the same USD-pair terms.
            // Additive: specNet and commNet are untouched, so nothing downstream moves.
            const amNets  = sorted.map(r => (inst.flip ? -1 : 1) * (amL(r) - amS(r)));
            const dlNets  = sorted.map(r => (inst.flip ? -1 : 1) * (dlL(r) - dlS(r)));
            const amShare = amNets.map((v, k) => (oiSer[k] > 0 ? v / oiSer[k] : null));
            const dlShare = dlNets.map((v, k) => (oiSer[k] > 0 ? v / oiSer[k] : null));
            // CROWDING = net position as a SHARE of open interest, then ranked.
            //
            // `specPct` alone ranks the RAW contract count over the window, which conflates
            // "more crowded" with "bigger market": open interest itself moves a lot, so
            // 50,000 net long means different things at different times. ES is the live
            // example — its open interest sits at the 9th percentile of its own range while
            // raw spec net ranks 64th, so the two disagree about how stretched positioning
            // is. Dividing first and ranking after answers the question actually being
            // asked. The raw percentiles stay alongside so nothing downstream breaks and
            // the two reads can be compared directly.
            const specShare = specNets.map((v, k) => (oiSer[k] > 0 ? v / oiSer[k] : null));
            const commShare = commNets.map((v, k) => (oiSer[k] > 0 ? v / oiSer[k] : null));
            const clean = a => a.filter(v => v != null && Number.isFinite(v));
            const eh = enoughHistory(sorted);
            results.push({
              sym: inst.sym, label: inst.label, group: inst.group,
              specPct: eh ? pctRank(h(specNets), specNets[0]) : null, commPct: eh ? pctRank(h(commNets), commNets[0]) : null,
              specNet: specNets[0], commNet: commNets[0],
              specZ: eh ? zScore(h(specNets), specNets[0]) : null, commZ: eh ? zScore(h(commNets), commNets[0]) : null,
              // The two halves of commNet, each ranked on its OWN history -- the only way an
              // asset-manager short at a twenty-year extreme shows up as one.
              amNet: amNets[0], dlNet: dlNets[0],
              amShare: amShare[0] != null ? +(amShare[0] * 100).toFixed(2) : null,
              dlShare: dlShare[0] != null ? +(dlShare[0] * 100).toFixed(2) : null,
              amSharePct: (eh && amShare[0] != null) ? pctRank(clean(h(amShare)), amShare[0]) : null,
              dlSharePct: (eh && dlShare[0] != null) ? pctRank(clean(h(dlShare)), dlShare[0]) : null,
              amShareZ:   (eh && amShare[0] != null) ? zScore(clean(h(amShare)), amShare[0]) : null,
              amShareChg4w: (amShare[0] != null && amShare[i4] != null) ? +((amShare[0] - amShare[i4]) * 100).toFixed(3) : null,
              // "The two sides are pulling apart" needs its own number, because it is exactly
              // what a single collapsed column can never show. Positive = fast money and real
              // money moved FURTHER apart over the last month.
              splitChg4w: (specShare[0] != null && specShare[i4] != null && amShare[0] != null && amShare[i4] != null)
                ? +(((specShare[0] - amShare[0]) - (specShare[i4] - amShare[i4])) * 100).toFixed(3) : null,
              // OI-normalised. `*Share` is the signed fraction of OI (as %), `*SharePct`
              // its percentile over the same window, `specShareZ` the z of that share.
              specShare: specShare[0] != null ? +(specShare[0] * 100).toFixed(2) : null,
              commShare: commShare[0] != null ? +(commShare[0] * 100).toFixed(2) : null,
              specSharePct: (eh && specShare[0] != null) ? pctRank(clean(h(specShare)), specShare[0]) : null,
              commSharePct: (eh && commShare[0] != null) ? pctRank(clean(h(commShare)), commShare[0]) : null,
              specShareZ: (eh && specShare[0] != null) ? zScore(clean(h(specShare)), specShare[0]) : null,
              // Week-over-week change in the OI-normalised share itself (percentage points),
              // matching the reference spec's flow definition exactly. specNets (and so
              // specShare) already has the JPY/CAD/CHF flip baked in, so no extra sign
              // handling is needed here the way weeklyChg below needs it.
              specShareChg: (specShare[0] != null && specShare[1] != null) ? +((specShare[0] - specShare[1]) * 100).toFixed(3) : null,
              // Same definition over a 4-WEEK lookback — a month of drift, which separates a
              // reading that arrived this week from one that has been grinding the same way
              // since last month. Null for the first four weeks of an instrument's history,
              // and null on any cached payload written before this field existed (the 7-day
              // cache is not version-bumped for an additive field) — the UI renders "—".
              specShareChg4w: (specShare[0] != null && specShare[i4] != null) ? +((specShare[0] - specShare[i4]) * 100).toFixed(3) : null,
              grossRatio: levS(cur) > 0 ? +(levL(cur) / levS(cur)).toFixed(2) : null,
              openInterest: oiSer[0], oiPct: eh ? pctRank(h(oiSer), oiSer[0]) : null,
              // Flipped the same way as specNet above: JPY/CAD/CHF's CME contract is long the
              // foreign currency, so the raw long-minus-short change is inverted into the row's
              // USD-pair terms. Left unflipped here for a long time — harmless
              // as long as nothing depended on the SIGN of week-over-week change, but the flow
              // leaderboard below does exactly that, so it needed fixing first.
              weeklyChg: specNets.length > 1 ? specNets[0] - specNets[1] : (inst.flip ? -1 : 1) * (pi(cur.change_in_lev_money_long_all ?? cur.change_in_lev_money_long ?? cur.chg_lev_long) - pi(cur.change_in_lev_money_short_all ?? cur.change_in_lev_money_short ?? cur.chg_lev_short)),
              reportChg: (inst.flip ? -1 : 1) * (pi(cur.change_in_lev_money_long_all ?? cur.change_in_lev_money_long ?? cur.chg_lev_long) - pi(cur.change_in_lev_money_short_all ?? cur.change_in_lev_money_short ?? cur.chg_lev_short)),
              histLen: sorted.length, reportDate: _dateF ? (cur[_dateF] ?? '').toString().split('T')[0] : null,
              // The 200-week series is computed here to rank the current value, then was
              // thrown away — so nothing downstream could chart the trend that gives a
              // percentile its meaning. Kept on the row (oldest→newest) and stripped from
              // the default response below, since 35 instruments x 200 weeks x 3 series is
              // far too much to ship on every poll.
              _series: {
                dates: sorted.map(r => (_dateF ? (r[_dateF] ?? '').toString().split('T')[0] : null)).reverse(),
                specNet: specNets.slice().reverse(),
                commNet: commNets.slice().reverse(),
                oi: oiSer.slice().reverse(),
                specShare: specShare.map(v => (v == null ? null : +(v * 100).toFixed(3))).reverse(),
                amShare:   amShare.map(v => (v == null ? null : +(v * 100).toFixed(3))).reverse(),
              },
            });
          }
          return results;
        }

        const disaggResults = processDisagg(disaggByName, DISAGG);
        const tffResults    = processTFF(tffByName, TFF);
        const allInstruments = [...tffResults, ...disaggResults];
        const reportDate2 = allInstruments.map(i => i.reportDate).filter(Boolean).sort().reverse()[0] ?? null;

        if (debugMode) {
          // Debug mode: skip cache, return raw field names + first rows + parsed output + discovery.
          // Usage: /api/cot-extremes?debug=1
          // Discovery queries return all market names with data since staleCutoff — use these to find
          // the correct current name for any stale/missing instrument.
          const [disaggActiveNames, tffActiveNames] = await Promise.all([
            discoverActiveNames('72hh-3qpy'),
            discoverActiveNames('gpe5-46if'),
          ]);
          const disaggFields = disaggRows[0] ? Object.keys(disaggRows[0]) : [];
          const tffFields2   = tffRows[0]    ? Object.keys(tffRows[0])    : [];
          return json({
            debug: true,
            staleCutoff,
            fetchErrors,
            disagg: { count: disaggRows.length, fieldNames: disaggFields, sampleRow: disaggRows[0] ?? null },
            tff:    { count: tffRows.length,    fieldNames: tffFields2,   sampleRow: tffRows[0]    ?? null },
            parsed: { count: allInstruments.length, instruments: allInstruments },
            discovery: { staleCutoff, disaggActiveNames, tffActiveNames },
          });
        }

        if (!allInstruments.length) {
          return json({ ok: false, reason: 'No instruments parsed — CFTC field names may differ',
            diagnostic: { disaggSample: disaggRows[0] ?? null, tffSample: tffRows[0] ?? null,
              disaggCount: disaggRows.length, tffCount: tffRows.length, fetchErrors } });
        }

        // ?history=EUR returns that one instrument's full weekly series; everything else
        // is returned lean. Charting the trend behind a percentile needs the series, but
        // shipping all 35 on every poll would be a ~2MB response for a page that only
        // ever draws one at a time.
        const wantHist = wantHist0;
        const histRow = wantHist ? allInstruments.find(x => x.sym === wantHist) : null;
        const history = histRow ? { sym: histRow.sym, label: histRow.label, ...histRow._series } : null;
        const lean = allInstruments.map(({ _series, ...rest }) => rest);

        // A failed per-instrument fetch used to drop that instrument from the cache until the next rebuild (2026-11-18: EUR, JPY and CAD
        // vanished from the bias engines' COT inputs). Carry its previous row forward instead, unchanged: it keeps its own reportDate, so a
        // reader's age check still sees how old it is, and it is marked carried: true. Nothing is invented; a never-seen instrument stays absent.
        let prevSeries = null;
        const carried = [];
        if (fetchErrors.length && env.FX_SCORES) {
          try {
            const prevRaw = await env.FX_SCORES.get(COT_KV.extremes);
            const prev = prevRaw ? JSON.parse(prevRaw) : null, prevRows = prev?.data?.instruments ?? prev?.instruments ?? [];
            const have = new Set(lean.map(r => r.sym));
            for (const r of prevRows) if (r?.sym && !have.has(r.sym)) { lean.push({ ...r, carried: true }); carried.push(r.sym); }
            if (carried.length) { const sr = await env.FX_SCORES.get(COT_KV.series); prevSeries = sr ? JSON.parse(sr)?.series ?? null : null; }
          } catch { /* no previous cache: the partial result stands, its fetchErrors say why */ }
        }

        const newest = await cotNewest();
        const payload2 = { ok: true, instruments: lean, reportDate: reportDate2, ...(newest.date === reportDate2 && newest.releasedAt ? { releasedAt: newest.releasedAt } : {}),
          count: lean.length, history,
          fetchErrors: fetchErrors.length ? fetchErrors : undefined, ...(carried.length ? { carried } : {}) };

        if (env.FX_SCORES) {
          await env.FX_SCORES.put(COT_KV.extremes, JSON.stringify({ ts: Date.now(), data: payload2 }),
            { expirationTtl: 7 * 86400 }).catch(() => {});
          // Series in a SEPARATE key: keeps the hot path lean while making every
          // instrument's 200-week history a KV read away instead of a CFTC round trip.
          const series = {};
          for (const r of allInstruments) if (r._series) series[r.sym] = { sym: r.sym, label: r.label, ...r._series };
          for (const sym of carried) if (!series[sym] && prevSeries?.[sym]) series[sym] = prevSeries[sym];   // a carried row keeps its old series
          await env.FX_SCORES.put(COT_KV.series, JSON.stringify({ ts: Date.now(), series }),
            { expirationTtl: 8 * 86400 }).catch(() => {});
        }

        return json(payload2);
      }

      // -- /api/spread ------------------------------------------
      // Live bid/ask spread from OANDA pricing endpoint.
      // Query: ?symbol=EUR_USD  (underscore format)
      // Returns { symbol, bid, ask, spread, spreadPips, timestamp }
      // No caching - always fetched live for session quality gating.
      // Requires: OANDA_KEY, OANDA_ACCOUNT_ID, OANDA_ENV env vars.
      if (path === '/api/spread') {
        if (!env.OANDA_KEY)        return json({ error: 'spread_unavailable', reason: 'OANDA_KEY not set' });
        if (!env.OANDA_ACCOUNT_ID) return json({ error: 'spread_unavailable', reason: 'OANDA_ACCOUNT_ID not set' });

        const spreadSym = url.searchParams.get('symbol'); // EUR_USD format
        if (!spreadSym) return err('symbol param required', 400);

        // Pip size per symbol for spread conversion.
        // XAU_USD uses raw dollar value (1.0) so spreadPips = dollar spread.
        const SPREAD_PIP_SIZES = {
          'EUR_USD': 0.0001,
          'GBP_USD': 0.0001,
          'USD_JPY': 0.01,
          'AUD_USD': 0.0001,
          'XAU_USD': 1.0,
          'EUR_GBP': 0.0001,
          'USD_CAD': 0.0001,
          'USD_CHF': 0.0001,
          'GBP_JPY': 0.01,
        };
        const spreadPipSize = SPREAD_PIP_SIZES[spreadSym] || 0.0001;

        const spreadBase = env.OANDA_ENV === 'practice'
          ? 'https://api-fxpractice.oanda.com'
          : 'https://api-fxtrade.oanda.com';

        try {
          const spreadRes = await oandaRead(
            `${spreadBase}/v3/accounts/${env.OANDA_ACCOUNT_ID}/pricing?instruments=${encodeURIComponent(spreadSym)}`,
            { headers: { 'Authorization': `Bearer ${env.OANDA_KEY}` } }
          );
          if (!spreadRes.ok) return json({ error: 'spread_unavailable', reason: `OANDA ${spreadRes.status}` });
          const spreadData = await spreadRes.json();
          const priceEntry = spreadData.prices?.[0];
          if (!priceEntry) return json({ error: 'spread_unavailable', reason: 'No price data' });

          const bid = parseFloat(priceEntry.bids?.[0]?.price ?? 0);
          const ask = parseFloat(priceEntry.asks?.[0]?.price ?? 0);
          const rawSpread = ask - bid;
          const spreadPips = parseFloat((rawSpread / spreadPipSize).toFixed(2));

          return json({
            symbol:     spreadSym,
            bid,
            ask,
            spread:     rawSpread,
            spreadPips,
            timestamp:  priceEntry.time || new Date().toISOString(),
          });
        } catch(e) {
          return json({ error: 'spread_unavailable', reason: e.message });
        }
      }

      // -- /api/state -------------------------------------------
      // Aggregates bot_config + regime_snapshot from KV for the Python bot.
      // GET returns { bot_config, regime_snapshot: { pushed_at, fred, pairs } }
      if (path === '/api/state' && request.method === 'GET') {
        if (!env.FX_SCORES) return json({ error: 'KV not configured' }, 500);

        const ALL_PAIRS = [
          'EUR/USD','GBP/USD','USD/JPY','AUD/USD','XAU/USD',
          'EUR/GBP','USD/CAD','USD/CHF','GBP/JPY','NAS100_USD',
        ];
        const BOT_CONFIG_DEFAULT = {
          kill_switch: false,
          enabled_pairs: ['EUR/USD','GBP/USD','USD/JPY','AUD/USD','XAU/USD'],
          modules: { macro_regime:true, vol_gate:true, confluence:true, oi_walls:true, cot_filter:false, news_risk:false },
          execution: {
            tier:'balanced', bardir:'auto', wtthreshold:35,
            min_macro_score:5, min_stars:3, min_agree:3, max_trades:2, composite_threshold:0.60, prox_pips:8,
            tp1r:0.3, tp2r:1.0, trailoffset:0.7,
            max_spread_pips:3.0,
            ddlimit:3, monthlydd:5, lockout:3, cooldown:60, sizing:1.0,
          },
          position: { risk_pct:1.0, vol_high_mult:0.5, vol_low_mult:1.2 },
          sl_tp: { sl_method:'structure', tp_method:'confluence', sl_atr_mult:1.5, tp1_close_pct:50, max_sl_pips:50, max_tp_pips:100, max_lot:5.0 },
          safety: { trade_window_start:'06:05', trade_window_end:'21:00' },
          oi_walls: { oi_wall_pips:15 },
        };

        const safeParse = raw => { try { return raw ? JSON.parse(raw) : null; } catch(e) { return null; } };

        const [botConfigRaw, fredRaw, cotRaw, oiRaw, sentRaw, eventsRaw] = await Promise.all([
          env.FX_SCORES.get('bot_config').catch(() => null),
          env.FX_SCORES.get('fred').catch(() => null),
          env.FX_SCORES.get('cot_data').catch(() => null),
          env.FX_SCORES.get('oi_store').catch(() => null),
          env.FX_SCORES.get('sentiment').catch(() => null),
          env.FX_SCORES.get('events_today').catch(() => null),
        ]);

        // KV stores { data: <config>, timestamp } — unwrap before use.
        const botConfigParsed = safeParse(botConfigRaw);
        const botConfig = botConfigParsed?.data ?? botConfigParsed ?? BOT_CONFIG_DEFAULT;
        const fredData   = safeParse(fredRaw);
        const cotData    = safeParse(cotRaw);
        const oiStore    = safeParse(oiRaw);
        const sentData   = safeParse(sentRaw);

        const enabledPairs = botConfig.enabled_pairs ?? ALL_PAIRS;
        const entryFetches = await Promise.all(
          enabledPairs.map(async pair => {
            const raw = await env.FX_SCORES.get(`ai_entries_${pair.replace('/','')}`).catch(() => null);
            return [pair, safeParse(raw)];
          })
        );

        let pushedAt = null;
        const pairSnapshots = {};
        for (const [pair, entryData] of entryFetches) {
          const pairKey = pair.replace('/','');
          const ts = entryData?.timestamp ?? null;
          if (ts && (!pushedAt || ts > pushedAt)) pushedAt = ts;
          // Two storage formats — server (levels.js) writes { data: [...] },
          // browser writes { data: { entries: [...], meta: {} } }. Handle both.
          const rawEntries = Array.isArray(entryData?.data)
            ? entryData.data
            : (entryData?.data?.entries ?? []);
          pairSnapshots[pair] = {
            entries_pushed_at: ts ? new Date(ts).toISOString() : null,
            entries:      rawEntries,
            entries_meta: entryData?.data?.meta ?? {},
            cot:          cotData?.data?.[pair]  ?? null,
            oi:           oiStore?.[pair]         ?? null,
            sentiment:    sentData?.[pairKey]     ?? null,
          };
        }

        return json({
          bot_config: botConfig,
          events_today: safeParse(eventsRaw) ?? [],
          regime_snapshot: {
            pushed_at: pushedAt ? new Date(pushedAt).toISOString() : null,
            fred:  fredData?.data ?? null,
            pairs: pairSnapshots,
          },
        });
      }

      // -- /api/refresh ----------------------------------------
      // Called by the Python bot when KV entry data is stale (no browser open).
      // Touches the timestamp on all ai_entries_* KV keys so the bot's staleness
      // gate passes. Entry price levels (Fib, structure) are valid intraday.
      if (path === '/api/refresh' && request.method === 'POST') {
        if (!env.FX_SCORES) return json({ error: 'KV not configured' }, 500);

        const bcRaw = await env.FX_SCORES.get('bot_config').catch(() => null);
        const bc = bcRaw ? JSON.parse(bcRaw) : null;
        const pairs = bc?.data?.enabled_pairs ?? ['EUR/USD','GBP/USD','USD/JPY','AUD/USD','XAU/USD'];

        const now = Date.now();
        const refreshed = [], missing = [];

        for (const pair of pairs) {
          const key = `ai_entries_${pair.replace('/', '')}`;
          const raw = await env.FX_SCORES.get(key).catch(() => null);
          if (!raw) { missing.push(pair); continue; }
          try {
            const parsed = JSON.parse(raw);
            parsed.timestamp = now;
            await env.FX_SCORES.put(key, JSON.stringify(parsed));
            refreshed.push(pair);
          } catch(e) { missing.push(pair); }
        }

        return json({ ok: true, refreshed, missing, touched_at: new Date(now).toISOString() });
      }

      // -- /api/bot/status -------------------------------------
      // Python bot reports runtime status back to the dashboard (5-min TTL).
      // PUT { loop_at, paper, pairs_evaluated, errors }
      if (path === '/api/bot/status' && request.method === 'PUT') {
        if (!env.FX_SCORES) return json({ error: 'KV not configured' }, 500);
        let body;
        try { body = await request.json(); } catch(e) { return err('Invalid JSON body', 400); }
        await env.FX_SCORES.put('bot_status', JSON.stringify({ data: body, timestamp: Date.now() }), { expirationTtl: 300 });
        if (body.today_closed_trades?.length) {
          await mergeTradeHistory(env, 'bot_status', body.today_closed_trades);
        }
        return json({ ok: true });
      }

      // -- /api/bot-audit/equity ----------------------------------
      // The daily balance/equity/allocation rows recordEquity() keeps, for one
      // bot over a date range. One KV read per month touched.
      if (path === '/api/bot-audit/equity' && request.method === 'GET') {
        if (!env.FX_SCORES) return json({ ok: false, rows: [], reason: 'KV not bound' });
        const bot = url.searchParams.get('bot') || '';
        const from = url.searchParams.get('from') || new Date().toISOString().slice(0, 10);
        const to   = url.searchParams.get('to')   || from;
        if (!bot) return err('bot required', 400);
        const months = [];
        for (let m = from.slice(0, 7); m <= to.slice(0, 7); ) {
          months.push(m);
          const [y, mo] = m.split('-').map(Number);
          m = `${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}`;
          if (months.length > 60) break;
        }
        const chunks = await Promise.all(months.map(async m => {
          try { const raw = await env.FX_SCORES.get(`equity_${bot}_${m}`); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
        }));
        const rows = chunks.flat().filter(r => r && r.date >= from && r.date <= to).sort((a, b) => a.date.localeCompare(b.date));
        return json({ ok: true, bot, from, to, rows });
      }

      // -- /api/bot-audit/expectation ------------------------------
      // The frozen expect_<bot> artifact (scripts/freeze_expectation.mjs): the
      // backtest's daily series under production config + a block bootstrap of
      // every headline metric, stamped with when it was frozen and from which
      // commit. Read-only here; only the script writes it, and it never
      // overwrites silently.
      if (path === '/api/bot-audit/expectation' && request.method === 'GET') {
        if (!env.FX_SCORES) return json({ ok: false, available: false, reason: 'KV not bound' });
        const bot = url.searchParams.get('bot') || '';
        if (!bot) return err('bot required', 400);
        try {
          const raw = await env.FX_SCORES.get(`expect_${bot}`);
          if (!raw) return json({ ok: true, bot, available: false, reason: 'No expectation frozen for this bot. See scripts/freeze_expectation.mjs.' });
          const j = JSON.parse(raw); const a = j.data ?? j;
          return json({ ok: true, bot, available: true, expectation: a });
        } catch (e) { return json({ ok: false, bot, available: false, error: e.message }); }
      }

      // -- /api/bot-audit/allocations ------------------------------
      if (path === '/api/bot-audit/allocations' && request.method === 'GET') {
        if (!env.FX_SCORES) return json({ ok: false, allocations: {} });
        return json({ ok: true, allocations: await loadAllocations(env) });
      }

      // -- /api/trade-history ----------------------------------
      // Returns closed trade history across all bots for a date range.
      // GET ?from=YYYY-MM-DD&to=YYYY-MM-DD (defaults to today)
      if (path === '/api/trade-history' && request.method === 'GET') {
        if (!env.FX_SCORES) return json({ ok: false, trades: [], reason: 'KV not bound' });
        const from = url.searchParams.get('from') || new Date().toISOString().slice(0, 10);
        const to   = url.searchParams.get('to')   || from;
        // Keep in step with STATUS_KEYS in /api/kv/set — a key written but not
        // read back here is history that exists in KV and never reaches the page.
        const BOT_KEYS = ['bot_status', 'regime_bot_status', 'gold_bot_status', 'gold_v2_status', 'confluence_bot_status', 'regime_bot_v2_status', 'regime_bot_v4_status', 'regime_bot_v7_status', 'dyn_anchor_status', 'macro_equity_bot_status', 'volatility_bot_status', 'volatility_bot_v2_status', 'volatility_bot_v3_status', 'volatility_ride_status', 'range_line_bot_status', 'oi_bot_status', 'oi_vol_bot_status', 'oi_conf_bot_status', 'backtestsystem_status', 'yield_spread_status', 'hedge_bot_status', 'position_hedge_bot_status', 'nq_qmr_status', 'spx_qmr_status', 'dow_qmr_status', 'dax_qmr_status', 'fib_atlas_bot_status', 'fib_atlas_bot_v2_status', 'motif_bot_status', 'signal_copier_status'];
        const dates = [];
        const startD = new Date(from + 'T00:00:00Z');
        const endD   = new Date(to   + 'T00:00:00Z');
        for (let d = new Date(startD); d <= endD; d.setUTCDate(d.getUTCDate() + 1)) {
          dates.push(d.toISOString().slice(0, 10));
        }
        if (dates.length > 90) return err('Date range too large (max 90 days)', 400);
        const pairs = BOT_KEYS.flatMap(bk => dates.map(dt => ({ bk, dt })));
        const fetched = await Promise.all(pairs.map(async ({ bk, dt }) => {
          try {
            const raw = await env.FX_SCORES.get(`trade_hist_${bk}_${dt}`);
            if (!raw) return [];
            return JSON.parse(raw).map(t => ({ ...t, bot_key: bk, date: dt }));
          } catch(e) { return []; }
        }));
        const trades = fetched.flat().sort((a, b) => (a.time_close || 0) - (b.time_close || 0));
        return json({ ok: true, trades, from, to });
      }

      // -- /api/trade-history/annotate --------------------------
      // Merge fields INTO existing closed-trade rows, matched by position_id.
      // Used by scripts/backfill_sl_at_entry.py to attach the entry stop and R
      // to rows written before 2026-09-11. Never creates rows, never overwrites
      // a field the row already has a non-null value for — a row the live path
      // stamped with sl_source='order' is not downgraded by a later backfill
      // that could only find 'first_seen'. Reports what it touched.
      // Body: { bot_key, from, to, annotations: [{ position_id, ...fields }] }
      if (path === '/api/trade-history/annotate' && request.method === 'POST') {
        if (!env.FX_SCORES) return json({ ok: false, reason: 'KV not bound' });
        try {
          const body = await request.json();
          const { bot_key: botKey, from, to } = body;
          const ann = Array.isArray(body.annotations) ? body.annotations : [];
          if (!botKey || !from || !to || !ann.length) return err('bot_key, from, to and a non-empty annotations[] are required', 400);
          const ALLOWED = new Set(['sl_at_entry', 'tp_at_entry', 'sl_source', 'r']);
          const byId = new Map(ann.filter(a => a && a.position_id != null).map(a => [String(a.position_id), a]));
          const dates = [];
          for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) dates.push(d.toISOString().slice(0, 10));
          if (dates.length > 400) return err('range too large (max 400 days)', 400);
          let matched = 0, updated = 0, kept = 0, days = 0;
          for (const dt of dates) {
            const key = `trade_hist_${botKey}_${dt}`;
            let rows; try { const raw = await env.FX_SCORES.get(key); if (!raw) continue; rows = JSON.parse(raw); } catch (e) { continue; }
            let touched = false;
            for (const row of rows) {
              const a = byId.get(String(row.position_id)); if (!a) continue;
              matched++;
              for (const f of ALLOWED) {
                if (a[f] === undefined) continue;
                if (row[f] != null) { kept++; continue; }        // never overwrite a known value
                row[f] = a[f]; touched = true; updated++;
              }
            }
            if (touched) { await env.FX_SCORES.put(key, JSON.stringify(rows)); days++; }
          }
          return json({ ok: true, bot_key: botKey, matched, fields_updated: updated, fields_kept: kept, days_written: days });
        } catch (e) { return json({ ok: false, reason: e.message }); }
      }

      // -- /api/trade-history/backfill --------------------------
      // One-off historical backfill: merges externally-supplied closed trades
      // (e.g. pulled from MT5 deal history by a local script) into
      // trade_hist_<bot_key>_<date>, bucketed by each trade's OWN time_close
      // date. Unlike mergeTradeHistory() (used by the live status-push path,
      // which always buckets under "today"), this lets a backfill land trades
      // under the date they actually closed. Never touches the bot's live
      // status key — only appends to the trade_hist_* history buckets.
      // Body: { bot_key, trades: [{ position_id, symbol, direction, lots,
      //         open_price, close_price, profit, swap, time_open, time_close }] }
      if (path === '/api/trade-history/backfill' && request.method === 'POST') {
        if (!env.FX_SCORES) return json({ ok: false, reason: 'KV not bound' });
        try {
          const body = await request.json();
          const botKey = body.bot_key;
          const trades = body.trades;
          if (!botKey || !Array.isArray(trades) || !trades.length) {
            return err('bot_key and a non-empty trades[] are required', 400);
          }
          const byDate = {};
          for (const t of trades) {
            if (t.position_id == null || !t.time_close) continue;
            // time_close is stamped on the BROKER's clock (UTC+3 on the live
            // account), not UTC. Bucketing it raw files every trade closing in
            // the last three hours of a UTC day under TOMORROW — disagreeing
            // with the live status-push path, which corrects before it files.
            // The backfill scripts ship tz_offset_sec alongside each trade;
            // when it is absent (an older payload) fall back to no correction
            // rather than guessing an offset.
            const off = Number(t.tz_offset_sec) || 0;
            const d = new Date((t.time_close - off) * 1000).toISOString().slice(0, 10);
            (byDate[d] = byDate[d] || []).push(t);
          }
          // Each date's get+put is a real network round-trip to Cloudflare KV
          // (trade_hist_* is a persistent-CF prefix, not the local file store) —
          // run all dates concurrently instead of one-by-one, or a multi-month
          // backfill (dozens of dates) blows past any reasonable client timeout.
          const results = await Promise.all(Object.entries(byDate).map(async ([date, dayTrades]) => {
            const histKey = `trade_hist_${botKey}_${date}`;
            let existing = [];
            try {
              const raw = await env.FX_SCORES.get(histKey);
              if (raw) existing = JSON.parse(raw);
            } catch(e) {}
            const seen  = new Set(existing.map(t => t.position_id));
            const toAdd = dayTrades.filter(t => !seen.has(t.position_id));
            if (toAdd.length) {
              await env.FX_SCORES.put(histKey, JSON.stringify([...existing, ...toAdd]));
            }
            return toAdd.length;
          }));
          const added = results.reduce((s, n) => s + n, 0);
          return json({ ok: true, added, dates: Object.keys(byDate).length });
        } catch(e) {
          return json({ ok: false, reason: e.message });
        }
      }

      // -- /api/sentiment ---------------------------------------
      // Myfxbook community outlook - retail long/short positioning.
      // Returns all 5 main pairs in one call. Cached in KV for 30 min.
      // Requires: MYFXBOOK_SESSION env var (refresh monthly via browser login).
      if (path === '/api/sentiment') {
        if (!env.MYFXBOOK_SESSION) return json({ error: 'sentiment_unavailable', reason: 'MYFXBOOK_SESSION not set' });

        const SENTIMENT_TTL_MS = 30 * 60 * 1000; // 30 min

        // Check KV cache first
        if (env.FX_SCORES) {
          try {
            const cached = await env.FX_SCORES.get('sentiment');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed.savedAt && (Date.now() - parsed.savedAt) < SENTIMENT_TTL_MS) {
                return json(parsed);
              }
            }
          } catch(e) {}
        }

        const MYFXB_PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'XAUUSD'];

        try {
          const mfxRes = await _web('myfxbook')(
            `https://www.myfxbook.com/api/get-community-outlook.json?session=${encodeURIComponent(env.MYFXBOOK_SESSION)}`,
            { headers: { 'User-Agent': 'MacroFXDashboard/1.0' } }
          );
          if (!mfxRes.ok) return json({ error: 'sentiment_unavailable', reason: `Myfxbook ${mfxRes.status}` });
          const mfxData = await mfxRes.json();

          if (mfxData.error === true || mfxData.error === 'true') {
            return json({ error: 'sentiment_unavailable', reason: mfxData.message || 'Session error - refresh MYFXBOOK_SESSION' });
          }

          const symbols = mfxData.symbols?.symbol || [];
          const result = {};

          for (const sym of symbols) {
            const name = sym.name;
            if (!MYFXB_PAIRS.includes(name)) continue;

            const longPct  = parseFloat(sym.longPercentage  || sym.longsPercent  || 0) || 0;
            const shortPct = parseFloat(sym.shortPercentage || sym.shortsPercent || 0) || 0;
            const longVol  = parseFloat(sym.longVolume  || 0) || 0;
            const shortVol = parseFloat(sym.shortVolume || 0) || 0;
            const longPos  = parseInt(sym.longPositions  || 0) || 0;
            const shortPos = parseInt(sym.shortPositions || 0) || 0;
            const avgLongPrice  = parseFloat(sym.avgLongPrice  || 0) || null;
            const avgShortPrice = parseFloat(sym.avgShortPrice || 0) || null;

            const domPct   = Math.max(longPct, shortPct);
            const sentiment = longPct >= 65 ? 'LONG_HEAVY' : shortPct >= 65 ? 'SHORT_HEAVY' : 'BALANCED';
            const crowding  = domPct >= 75 ? 'EXTREME' : domPct >= 65 ? 'STRONG' : domPct >= 55 ? 'MODERATE' : 'BALANCED';

            result[name] = {
              longPct, shortPct,
              longVolume: longVol, shortVolume: shortVol,
              longPositions: longPos, shortPositions: shortPos,
              avgLongPrice, avgShortPrice,
              sentiment, crowding,
            };
          }

          const payload = { ...result, savedAt: Date.now() };

          if (env.FX_SCORES) {
            env.FX_SCORES.put('sentiment', JSON.stringify(payload), { expirationTtl: 3600 }).catch(() => {});
          }

          return json(payload);
        } catch(e) {
          return json({ error: 'sentiment_unavailable', reason: e.message });
        }
      }

      // -- /api/regime-candles ---------------------------------
      // Historical OANDA M5 candles for the regime viewer.
      // GET ?pair=EUR/USD&from=2026-05-26&to=2026-06-04
      // Returns [{time(epoch s), open, high, low, close}, ...]  newest-last.
      if (path === '/api/regime-candles') {
        if (!env.OANDA_KEY) return err('OANDA_KEY not configured', 503);
        const pair = url.searchParams.get('pair');
        const from = url.searchParams.get('from');
        const to   = url.searchParams.get('to');
        if (!pair) return err('pair param required', 400);

        const instrument = pair.replace('/', '_');
        const oandaBase  = env.OANDA_ENV === 'practice'
          ? 'https://api-fxpractice.oanda.com'
          : 'https://api-fxtrade.oanda.com';

        // OANDA: count must NOT be specified when both from and to are given.
        // Cap to at Date.now() — OANDA rejects future timestamps.
        let oandaUrl = `${oandaBase}/v3/instruments/${encodeURIComponent(instrument)}/candles?granularity=M5&price=M`;
        if (from && to) {
          const toMs  = Math.min(new Date(to + 'T23:59:59Z').getTime(), Date.now() - 5000);
          oandaUrl += `&from=${encodeURIComponent(new Date(from).toISOString())}`;
          oandaUrl += `&to=${encodeURIComponent(new Date(toMs).toISOString())}`;
        } else {
          oandaUrl += `&count=4800`;
          if (from) oandaUrl += `&from=${encodeURIComponent(new Date(from).toISOString())}`;
          if (to) {
            const toMs = Math.min(new Date(to + 'T23:59:59Z').getTime(), Date.now() - 5000);
            oandaUrl += `&to=${encodeURIComponent(new Date(toMs).toISOString())}`;
          }
        }

        const res = await oandaRead(oandaUrl, {
          headers: { 'Authorization': `Bearer ${env.OANDA_KEY}` },
          signal: AbortSignal.timeout(25_000),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => 'OANDA error');
          return err(`OANDA candles failed (${res.status}): ${errText.slice(0, 200)}`, 502);
        }
        const data = await res.json();
        if (!data.candles) return err('No candles returned', 502);

        const candles = data.candles
          .filter(c => c.mid)
          .map(c => ({
            time:  Math.floor(new Date(c.time).getTime() / 1000),
            open:  parseFloat(c.mid.o),
            high:  parseFloat(c.mid.h),
            low:   parseFloat(c.mid.l),
            close: parseFloat(c.mid.c),
          }))
          .sort((a, b) => a.time - b.time);

        return json(candles);
      }

      // -- /api/regime-append ----------------------------------
      // Bots POST their per-cycle state here.
      // Body: { bot:"v1"|"v2", ts:epoch_s, states:[{pair,regime,conf,vz,rl,decay,...}], events:[{pair,type,...}] }
      // Stored as rolling arrays in KV: rgv1_{pairsafe} / rgv2_{pairsafe}
      // Each key holds up to MAX_RECORDS state records + MAX_EVENTS events.
      if (path === '/api/regime-append' && request.method === 'POST') {
        if (!env.FX_SCORES) return err('KV not bound', 503);
        let body;
        try { body = await request.json(); } catch(e) { return err('Invalid JSON', 400); }

        const bot    = normalizeBotTag(body.bot);
        const states = Array.isArray(body.states) ? body.states : [];
        const events = Array.isArray(body.events) ? body.events : [];
        const ts     = body.ts || Math.floor(Date.now() / 1000);

        const MAX_RECORDS = 5760;  // 48h at 30s, or 96h at 60s
        const MAX_EVENTS  = 2000;

        const pairSafe = p => p.replace('/', '').replace('_', '').toLowerCase();

        const updated = [];
        for (const state of states) {
          if (!state.pair) continue;
          const kvKey = `rg${bot}_${pairSafe(state.pair)}`;
          let existing = { records: [], events: [] };
          try {
            const raw = await env.FX_SCORES.get(kvKey);
            if (raw) existing = JSON.parse(raw);
          } catch {}

          // Append new record (add ts if missing)
          const rec = { ...state, ts: state.ts || ts };
          delete rec.pair;
          existing.records.push(rec);
          if (existing.records.length > MAX_RECORDS) {
            existing.records = existing.records.slice(-MAX_RECORDS);
          }

          // Append matching events for this pair
          const pairEvents = events.filter(e => e.pair === state.pair).map(e => ({ ...e, ts: e.ts || ts }));
          if (pairEvents.length) {
            existing.events.push(...pairEvents);
            if (existing.events.length > MAX_EVENTS) {
              existing.events = existing.events.slice(-MAX_EVENTS);
            }
          }

          await env.FX_SCORES.put(kvKey, JSON.stringify(existing));
          updated.push(state.pair);
        }
        return json({ ok: true, bot, updated, ts });
      }

      // -- /api/regime-backfill --------------------------------
      // Parse script POSTs bulk historical data for one pair at a time.
      // Body: { bot:"v1"|"v2", pair:"EUR/USD", records:[...], events:[...] }
      // Merges with existing KV data (appends, deduplicates by ts, sorts).
      if (path === '/api/regime-backfill' && request.method === 'POST') {
        if (!env.FX_SCORES) return err('KV not bound', 503);
        let body;
        try { body = await request.json(); } catch(e) { return err('Invalid JSON', 400); }

        const bot    = normalizeBotTag(body.bot);
        const pair   = body.pair;
        const newRec = Array.isArray(body.records) ? body.records : [];
        const newEvt = Array.isArray(body.events)  ? body.events  : [];
        if (!pair) return err('pair required', 400);

        const pairSafe = pair.replace('/', '').replace('_', '').toLowerCase();
        const kvKey    = `rg${bot}_${pairSafe}`;

        let existing = { records: [], events: [] };
        try {
          const raw = await env.FX_SCORES.get(kvKey);
          if (raw) existing = JSON.parse(raw);
        } catch {}

        // Merge + dedupe records by ts
        const recMap = new Map();
        for (const r of [...existing.records, ...newRec]) recMap.set(r.ts, r);
        const records = [...recMap.values()].sort((a, b) => a.ts - b.ts);

        // Merge + dedupe events by ts+type+pair
        const evtMap = new Map();
        for (const e of [...existing.events, ...newEvt]) evtMap.set(`${e.ts}_${e.type}_${e.pair || pair}`, e);
        const events = [...evtMap.values()].sort((a, b) => a.ts - b.ts);

        await env.FX_SCORES.put(kvKey, JSON.stringify({ records, events }));
        return json({ ok: true, bot, pair, records: records.length, events: events.length });
      }

      // -- /api/regime-history ---------------------------------
      // Viewer fetches per-pair regime data.
      // GET ?bot=v1&pair=eurusd&from=epoch_s&to=epoch_s
      // Returns { pair, bot, records:[...], events:[...] }
      if (path === '/api/regime-history') {
        if (!env.FX_SCORES) return err('KV not bound', 503);
        const bot      = normalizeBotTag(url.searchParams.get('bot'));
        const pairSafe = (url.searchParams.get('pair') || 'eurusd').toLowerCase();
        const fromTs   = parseInt(url.searchParams.get('from') || '0');
        const toTs     = parseInt(url.searchParams.get('to')   || '9999999999');

        const kvKey = `rg${bot}_${pairSafe}`;
        let data = { records: [], events: [] };
        try {
          const raw = await env.FX_SCORES.get(kvKey);
          if (raw) data = JSON.parse(raw);
        } catch {}

        const records = data.records.filter(r => r.ts >= fromTs && r.ts <= toTs);
        const events  = data.events.filter(e => e.ts  >= fromTs && e.ts  <= toTs);

        return json({ bot, pair: pairSafe, records, events });
      }

      // -- Serve index.html for all other routes ----------------
      // Cloudflare Pages handles static asset serving automatically,
      // but if the worker intercepts non-API routes, pass through.
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });

    } catch (e) {
      console.error('Worker error:', e);
      return err(`Worker error: ${e.message}`, 500);
    }
  },
};

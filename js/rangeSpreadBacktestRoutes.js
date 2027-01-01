// js/rangeSpreadBacktestRoutes.js: the range-fib, yield-spread z-score (v1 and v2), macro-direction, range-level, yield-spread reversion and multi-spread sleeve backtests. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountRangeSpreadBacktests() where the code stood.
import { BT_M1_DIR } from './volBacktestM1Engine.js';
import { MACRO_DIR_DEFAULTS, runFullMacroDirection } from './macroDirectionEngine.js';
import { RANGE_FIB_INSTRUMENTS, FIB_LEVELS as RANGE_FIB_LEVELS, runRangeFibBacktest } from './rangeFibEngine.js';
import { RANGE_LEVEL_DEFAULTS, runFullRangeLevelEdge } from './rangeLevelEdgeEngine.js';
import { YIELD_SPREAD_DEFAULTS, runFullYieldSpread, runYieldSpreadSweep } from './yieldSpreadEngine.js';
import { ZSCORE_PAIRS, computeZScoreStats, runFullZScoreBacktest } from './zscoreSpreadEngine.js';
import { V2_DEFAULTS as ZS_V2_DEFAULTS, runFullZScoreV2Backtest } from './zscoreSpreadV2Engine.js';
import { SPREAD_DEFS as _SPREAD_DEFS, SPREAD_TYPES as _SPREAD_TYPES, runMultiSpreadSleeve, runSpreadSweep } from './multiSpreadEngine.js';
import fs from 'fs';
import path from 'path';
import { splitTradesByDate as zsSplitTradesByDate } from './zscoreConfidenceCore.js';

export function mountRangeSpreadBacktests(app, { __dirname, _m1CacheStatus, getM1CandleWindow }) {
// ── Range-Fib Backtest (STRIPPED) ─────────────────────────────────────────────
// The bare range-extension strategy — no confluence, no indicators, no modules.
// One pair, synchronous (M1 is cached after first load). Engine: js/rangeFibEngine.js
app.get('/api/range-fib/meta', (_req, res) => {
  res.json({ ok: true, instruments: RANGE_FIB_INSTRUMENTS, fibLevels: RANGE_FIB_LEVELS });
});

app.post('/api/range-fib/run', async (req, res) => {
  const b = req.body || {};
  const pair = String(b.pair || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!RANGE_FIB_INSTRUMENTS.includes(pair)) {
    return res.status(400).json({ ok: false, error: `Unknown pair: ${b.pair}` });
  }
  const opts = {
    dateFrom:      b.dateFrom || '',
    dateTo:        b.dateTo   || '',
    levelSource:   b.levelSource || 'asia',          // 'asia' | 'monday' | 'both'
    tradeZone:     b.tradeZone   || 'outside',       // 'outside' | 'both'
    enabledFibs:   Array.isArray(b.enabledFibs) ? b.enabledFibs.map(Number) : null,
    slMult:        b.slMult       != null ? parseFloat(b.slMult)       : 0.5,
    minSlPips:     b.minSlPips     != null ? parseFloat(b.minSlPips)     : 5,
    tpMode:        b.tpMode || 'structural',         // 'structural' | 'rr' | 'midpoint'
    tpR:           b.tpR          != null ? parseFloat(b.tpR)           : 2.0,
    tpBufPips:     b.tpBufPips     != null ? parseFloat(b.tpBufPips)     : 5,
    tradeHourFrom: b.tradeHourFrom != null ? parseInt(b.tradeHourFrom)  : 6,
    tradeHourTo:   b.tradeHourTo   != null ? parseInt(b.tradeHourTo)    : 22,
    spreadPips:    b.spreadPips    != null ? parseFloat(b.spreadPips)    : 0.8,
    slippagePips:  b.slippagePips  != null ? parseFloat(b.slippagePips)  : 0.5,
    // Confluence filter (mirrors indicator Display Mode)
    confluenceMode:       b.confluenceMode || 'all',          // 'all' | 'strong' | 'strongest'
    confluenceThreshPips: b.confluenceThreshPips != null ? parseFloat(b.confluenceThreshPips) : null,
    tightPct:             b.tightPct        != null ? parseFloat(b.tightPct)        : 10,
    confluencePrice:      b.confluencePrice || 'lowest',      // 'lowest' | 'highest' | 'midpoint'
    // Stop mode + session timezone + Monday timeframe (overlooked indicator features)
    slMode:        b.slMode || 'range',                       // 'range' | 'atr'
    atrPeriod:     b.atrPeriod  != null ? parseInt(b.atrPeriod)    : 14,
    atrMult:       b.atrMult    != null ? parseFloat(b.atrMult)    : 1.5,
    atrTfMin:      b.atrTfMin   != null ? parseInt(b.atrTfMin)     : 30,
    sessionTz:     b.sessionTz || 'london',                   // 'london' (faithful) | 'utc'
    mondayTfMin:   b.mondayTfMin != null ? parseInt(b.mondayTfMin) : 15,
  };
  try {
    const { trades, stats, params } = await runRangeFibBacktest(pair, opts, BT_M1_DIR);
    res.json({ ok: true, pair, trades, stats, params });
  } catch (e) {
    console.error('[range-fib/run]', e.message);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── Yield Spread Z-Score Backtest ─────────────────────────────────────────────
// USDJPY/EURUSD mean-reversion into the Asia range, triggered by a rolling
// yield-spread z-score overshoot. Engine: js/zscoreSpreadEngine.js

const ZS_BT_DATA_DIR = path.join(__dirname, 'VolRangeForecaster', 'data', 'zscore');

function _latestZsBtFile() {
  if (!fs.existsSync(ZS_BT_DATA_DIR)) return null;
  const files = fs.readdirSync(ZS_BT_DATA_DIR)
    .filter(f => f.startsWith('zscore_bt_') && f.endsWith('.json'))
    .sort().reverse();
  return files.length ? path.join(ZS_BT_DATA_DIR, files[0]) : null;
}

const zsJobs = new Map();

function _purgeStaleZsJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of zsJobs) if (job.startedAt < cutoff) zsJobs.delete(id);
}

app.post('/api/zscore-backtest/run', (req, res) => {
  if (!process.env.FRED_KEY) {
    return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch yield spread data' });
  }
  const {
    dateFrom = '', dateTo = '', pair = '',
    zWindow = '90', fibLevelMode = 'all', entryWindow = '6', zCeiling = '',
    thresholds = {}, invert = {},
  } = req.body || {};

  const opts = {
    dateFrom: dateFrom || undefined, dateTo: dateTo || undefined,
    zWindow:      parseInt(zWindow)      || 90,
    fibLevelMode,
    entryWindow:  parseInt(entryWindow)  || 6,
    zCeiling:     parseFloat(zCeiling)   || Infinity,
    thresholds: Object.fromEntries(Object.keys(ZSCORE_PAIRS).map(k =>
      [k, parseFloat(thresholds[k]) || ZSCORE_PAIRS[k].defaultThreshold])),
    invert: Object.fromEntries(Object.keys(ZSCORE_PAIRS).map(k =>
      [k, invert[k] === true || invert[k] === 'true'])),
  };

  const pairsToRun = pair
    ? [pair.toLowerCase()].filter(p => ZSCORE_PAIRS[p])
    : Object.keys(ZSCORE_PAIRS);

  if (!pairsToRun.length) {
    return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  }

  const jobId     = `zs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();

  _purgeStaleZsJobs();
  zsJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { trades, perPair, combined, log } = await runFullZScoreBacktest(opts, pairsToRun);

      if (!trades.length) {
        zsJobs.set(jobId, { status: 'error', error: 'No trades generated — check date range, M1 data, and FRED_KEY', log, startedAt });
        return;
      }

      if (!fs.existsSync(ZS_BT_DATA_DIR)) fs.mkdirSync(ZS_BT_DATA_DIR, { recursive: true });
      const ts      = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 15);
      const outFile = path.join(ZS_BT_DATA_DIR, `zscore_bt_${ts}.json`);
      fs.writeFileSync(outFile, JSON.stringify({ trades, perPair, combined, opts }, null, 0) + '\n');

      zsJobs.set(jobId, {
        status: 'done', startedAt,
        result: {
          ok: true,
          message: `Z-Score backtest complete — ${trades.length} trades`,
          perPair, combined, log,
          file: path.basename(outFile),
        },
      });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[zscore-backtest/run]', msg, e?.stack ?? '');
      zsJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/zscore-backtest/status/:jobId', (req, res) => {
  const job = zsJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

app.get('/api/zscore-backtest', (_req, res) => {
  const file = _latestZsBtFile();
  if (!file) return res.status(404).json({ ok: false, error: 'No Z-Score backtest results found — run a backtest first' });
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    res.json({ ok: true, perPair: data.perPair, combined: data.combined, opts: data.opts, file: path.basename(file) });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/zscore-backtest/trades', (_req, res) => {
  const file = _latestZsBtFile();
  if (!file) return res.json({ ok: false, error: 'No Z-Score backtest results found — run a backtest first' });
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    res.json({ ok: true, trades: data.trades, file: path.basename(file) });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/zscore-backtest/candles/:pair', async (req, res) => {
  const pair = req.params.pair.toLowerCase().replace(/[^a-z0-9]/g, '');
  const { from, to } = req.query;
  try {
    const { candles, liveFilled } = await getM1CandleWindow(pair, from, to);
    if (!candles.length) return res.status(404).json({ ok: false, error: `No M1 data for ${pair} ${from ?? ''}…${to ?? ''} — check R2 credentials/local parquet, or OANDA_KEY for recent data` });
    res.json({ ok: true, pair, n: candles.length, candles, liveFilled });
  } catch (e) {
    console.error('[zscore-backtest/candles]', e.message);
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/zscore-backtest/diagnose', (_req, res) => {
  const m1 = _m1CacheStatus();
  res.json({
    ok: true,
    fredKey: !!process.env.FRED_KEY,
    r2:      !!(process.env.R2_ACCESS_KEY && process.env.R2_SECRET_KEY),
    m1Cached: Object.fromEntries(Object.keys(ZSCORE_PAIRS).map(k =>
      [k, m1.pairs.includes(ZSCORE_PAIRS[k].label)])),
  });
});

app.get('/api/zscore-backtest/pairs', (_req, res) => {
  res.json({
    ok: true,
    pairs: Object.fromEntries(Object.entries(ZSCORE_PAIRS).map(([k, v]) =>
      [k, { label: v.label, pairDisplay: v.pairDisplay, defaultThreshold: v.defaultThreshold }])),
  });
});

// ── Z-Score V2 — confidence-scored (A/B vs the v1 binary gate) ─────────────────
// Runs BOTH engines over the same window and returns the A/B: v1 (yield-spread z
// as a HARD GATE) vs v2 (z demoted to one weighted CONFIDENCE factor alongside a
// risk-off veto, approach-velocity and fib-depth; fade geometry sets direction).
// Headline is the OOS card. Engines: js/zscoreSpreadV2Engine.js + js/zscoreConfidenceCore.js
const zsV2Jobs = new Map();

function _purgeStaleZsV2Jobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of zsV2Jobs) if (job.startedAt < cutoff) zsV2Jobs.delete(id);
}

app.get('/api/zscore-v2/defaults', (_req, res) => {
  res.json({ ok: true, defaults: ZS_V2_DEFAULTS,
    pairs: Object.fromEntries(Object.entries(ZSCORE_PAIRS).map(([k, v]) =>
      [k, { label: v.label, pairDisplay: v.pairDisplay }])) });
});

app.post('/api/zscore-v2/run', (req, res) => {
  if (!process.env.FRED_KEY) {
    return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch yield-spread + risk-off data' });
  }
  const b = req.body || {};
  const num = (v, d) => (v === '' || v == null || isNaN(parseFloat(v))) ? d : parseFloat(v);
  const opts = {
    dateFrom: b.dateFrom || undefined,
    dateTo:   b.dateTo   || undefined,
    zWindow:       parseInt(b.zWindow) || 90,
    entryWindow:   parseInt(b.entryWindow) || 6,
    splitFrac:     num(b.splitFrac,     ZS_V2_DEFAULTS.splitFrac),
    confThreshold: num(b.confThreshold, ZS_V2_DEFAULTS.confThreshold),
    zGateMin:      num(b.zGateMin,      ZS_V2_DEFAULTS.zGateMin),
    velWin:        parseInt(b.velWin) || ZS_V2_DEFAULTS.velWin,
    velRef:        num(b.velRef,        ZS_V2_DEFAULTS.velRef),
    slFrac:        num(b.slFrac,        ZS_V2_DEFAULTS.slFrac),
    minRR:         num(b.minRR,         ZS_V2_DEFAULTS.minRR),
    eventVeto:     b.eventVeto == null ? ZS_V2_DEFAULTS.eventVeto : (b.eventVeto === true || b.eventVeto === 'true'),
    eventDates:    Array.isArray(b.eventDates) ? b.eventDates : ZS_V2_DEFAULTS.eventDates,
    // Ablation-friendly weights: any 0 removes that factor from the composite.
    weights: (b.weights && typeof b.weights === 'object')
      ? Object.fromEntries(Object.keys(ZS_V2_DEFAULTS.weights).map(k =>
          [k, num(b.weights[k], ZS_V2_DEFAULTS.weights[k])]))
      : ZS_V2_DEFAULTS.weights,
    invert: Object.fromEntries(Object.keys(ZSCORE_PAIRS).map(k =>
      [k, b.invert?.[k] === true || b.invert?.[k] === 'true'])),
  };
  const pairsToRun = b.pair
    ? [String(b.pair).toLowerCase()].filter(p => ZSCORE_PAIRS[p])
    : Object.keys(ZSCORE_PAIRS);
  if (!pairsToRun.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${b.pair}` });

  const jobId = `zsv2_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleZsV2Jobs();
  zsV2Jobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      // Baseline (v1 gate) and v2 (confidence) over the same window/pairs.
      const v1Opts = { dateFrom: opts.dateFrom, dateTo: opts.dateTo, zWindow: opts.zWindow,
        entryWindow: opts.entryWindow, invert: opts.invert,
        thresholds: Object.fromEntries(Object.keys(ZSCORE_PAIRS).map(k => [k, ZSCORE_PAIRS[k].defaultThreshold])) };
      const [baseline, v2] = await Promise.all([
        runFullZScoreBacktest(v1Opts, pairsToRun),
        runFullZScoreV2Backtest(opts, pairsToRun),
      ]);
      // v1's engine returns a POOLED `combined` with no IS/OOS split — reshape it to
      // the same {all,is,oos:{stats}} the page expects so the OOS A/B actually renders.
      const bSplit = zsSplitTradesByDate(baseline.trades, opts.splitFrac);
      const baselineCombined = {
        all: { stats: computeZScoreStats(baseline.trades) },
        is:  { stats: computeZScoreStats(bSplit.is) },
        oos: { stats: computeZScoreStats(bSplit.oos) },
        splitDate: bSplit.splitDate,
      };
      zsV2Jobs.set(jobId, {
        status: 'done', startedAt,
        result: {
          ok: true,
          message: `Z-Score V2 A/B complete — baseline ${baseline.trades.length} trades, v2 ${v2.trades.length} trades`,
          baseline: { combined: baselineCombined, perPair: baseline.perPair, log: baseline.log },
          v2:       { combined: v2.combined, perPair: v2.perPair, log: v2.log },
          opts,
        },
      });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[zscore-v2/run]', msg, e?.stack ?? '');
      zsV2Jobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/zscore-v2/status/:jobId', (req, res) => {
  const job = zsV2Jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// ── Macro-Direction predictiveness (falsification-first, before levels/z) ──────
// Does the macro DIRECTION call lead forward FX drift at all? Engine:
// js/macroDirectionEngine.js + js/macroDirectionCore.js. No levels, no z-gate.
const macroDirJobs = new Map();
function _purgeStaleMacroDirJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of macroDirJobs) if (job.startedAt < cutoff) macroDirJobs.delete(id);
}

app.get('/api/macro-direction/defaults', (_req, res) => {
  res.json({ ok: true, defaults: MACRO_DIR_DEFAULTS,
    pairs: Object.fromEntries(Object.entries(ZSCORE_PAIRS).map(([k, v]) => [k, { label: v.label, pairDisplay: v.pairDisplay }])) });
});

app.post('/api/macro-direction/run', (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch macro data' });
  const b = req.body || {};
  const num = (v, d) => (v === '' || v == null || isNaN(parseFloat(v))) ? d : parseFloat(v);
  const opts = {
    dateFrom: b.dateFrom || undefined,
    dateTo:   b.dateTo   || undefined,
    changeWindow: parseInt(b.changeWindow) || MACRO_DIR_DEFAULTS.changeWindow,
    costPct:      num(b.costPct,   MACRO_DIR_DEFAULTS.costPct),
    splitFrac:    num(b.splitFrac, MACRO_DIR_DEFAULTS.splitFrac),
    weights: (b.weights && typeof b.weights === 'object')
      ? { carry: num(b.weights.carry, 1), real: num(b.weights.real, 1), risk: num(b.weights.risk, 1) }
      : MACRO_DIR_DEFAULTS.weights,
  };
  const pairsToRun = b.pair
    ? [String(b.pair).toLowerCase()].filter(p => ZSCORE_PAIRS[p])
    : Object.keys(ZSCORE_PAIRS);
  if (!pairsToRun.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${b.pair}` });

  const jobId = `md_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleMacroDirJobs();
  macroDirJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { perPair, pooled, log } = await runFullMacroDirection(opts, pairsToRun);
      macroDirJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, perPair, pooled, log, opts } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[macro-direction/run]', msg, e?.stack ?? '');
      macroDirJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});

app.get('/api/macro-direction/status/:jobId', (req, res) => {
  const job = macroDirJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// ── Range-Level edge (does a 5m range level have ANY standalone edge vs placebo?) ──
// No macro, no z — just "does price respect the level more than a shifted placebo".
// Engine: js/rangeLevelEdgeEngine.js + js/rangeLevelCore.js
const rangeLvlJobs = new Map();
function _purgeStaleRangeLvlJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of rangeLvlJobs) if (job.startedAt < cutoff) rangeLvlJobs.delete(id);
}

app.get('/api/range-level-edge/defaults', (_req, res) => {
  res.json({ ok: true, defaults: RANGE_LEVEL_DEFAULTS,
    pairs: Object.fromEntries(Object.entries(ZSCORE_PAIRS).map(([k, v]) => [k, { label: v.label, pairDisplay: v.pairDisplay }])) });
});

app.post('/api/range-level-edge/run', (req, res) => {
  const b = req.body || {};
  const num = (v, d) => (v === '' || v == null || isNaN(parseFloat(v))) ? d : parseFloat(v);
  const opts = {
    dateFrom: b.dateFrom || undefined,
    dateTo:   b.dateTo   || undefined,
    confluenceTolPips: num(b.confluenceTolPips, RANGE_LEVEL_DEFAULTS.confluenceTolPips),
    barrierFrac:       num(b.barrierFrac,       RANGE_LEVEL_DEFAULTS.barrierFrac),
    spreadPips:        num(b.spreadPips,        RANGE_LEVEL_DEFAULTS.spreadPips),
    splitFrac:         num(b.splitFrac,         RANGE_LEVEL_DEFAULTS.splitFrac),
  };
  const pairsToRun = b.pair ? [String(b.pair).toLowerCase()].filter(p => ZSCORE_PAIRS[p]) : Object.keys(ZSCORE_PAIRS);
  if (!pairsToRun.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${b.pair}` });

  const jobId = `rl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleRangeLvlJobs();
  rangeLvlJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    try {
      const { perPair, pooled, log } = await runFullRangeLevelEdge(opts, pairsToRun);
      rangeLvlJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, perPair, pooled, log, opts } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[range-level-edge/run]', msg, e?.stack ?? '');
      rangeLvlJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});

app.get('/api/range-level-edge/status/:jobId', (req, res) => {
  const job = rangeLvlJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// ── yield-spread mean-reversion (the clean replication of the colleague's ACTUAL bot) ───
// Enter on |spread-z| ≥ threshold in the z-direction, exit on z-reversion to ±zExit
// or max-hold. No levels. Engine: js/yieldSpreadEngine.js + js/yieldSpreadCore.js
const yieldSpreadJobs = new Map();
function _purgeStaleYieldSpreadJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of yieldSpreadJobs) if (job.startedAt < cutoff) yieldSpreadJobs.delete(id);
}

app.get('/api/yield-spread/defaults', (_req, res) => {
  res.json({ ok: true, defaults: YIELD_SPREAD_DEFAULTS,
    pairs: Object.fromEntries(Object.entries(ZSCORE_PAIRS).map(([k, v]) => [k, { label: v.label, pairDisplay: v.pairDisplay }])) });
});

app.post('/api/yield-spread/run', (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch yield-spread data' });
  const b = req.body || {};
  const num = (v, d) => (v === '' || v == null || isNaN(parseFloat(v))) ? d : parseFloat(v);
  const opts = {
    dateFrom: b.dateFrom || undefined,
    dateTo:   b.dateTo   || undefined,
    zWindow:        parseInt(b.zWindow) || 252,
    entryThreshold: num(b.entryThreshold, YIELD_SPREAD_DEFAULTS.entryThreshold),
    zExit:          num(b.zExit,          YIELD_SPREAD_DEFAULTS.zExit),
    maxHoldDays:    parseInt(b.maxHoldDays) || YIELD_SPREAD_DEFAULTS.maxHoldDays,
    costPct:        num(b.costPct,         YIELD_SPREAD_DEFAULTS.costPct),
    splitFrac:      num(b.splitFrac,       YIELD_SPREAD_DEFAULTS.splitFrac),
    autoOrient:     b.autoOrient == null ? true : (b.autoOrient === true || b.autoOrient === 'true'),
    pubLagUsDays:      b.pubLagUsDays === '' || b.pubLagUsDays == null ? 2 : (parseInt(b.pubLagUsDays) || 0),
    pubLagForeignDays: b.pubLagForeignDays === '' || b.pubLagForeignDays == null ? 45 : (parseInt(b.pubLagForeignDays) || 0),
    invert: Object.fromEntries(Object.keys(ZSCORE_PAIRS).map(k => [k, b.invert?.[k] === true || b.invert?.[k] === 'true'])),
    includeTrades: b.includeTrades === true || b.includeTrades === 'true',   // research: return the trade list
  };
  const pairsToRun = b.pair ? [String(b.pair).toLowerCase()].filter(p => ZSCORE_PAIRS[p]) : Object.keys(ZSCORE_PAIRS);
  if (!pairsToRun.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${b.pair}` });

  const jobId = `ys_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleYieldSpreadJobs();
  yieldSpreadJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    try {
      const { perPair, combined, log } = await runFullYieldSpread(opts, pairsToRun);
      yieldSpreadJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, perPair, combined, log, opts } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[yield-spread/run]', msg, e?.stack ?? '');
      yieldSpreadJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});

app.get('/api/yield-spread/status/:jobId', (req, res) => {
  const job = yieldSpreadJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// Robustness sweep across (entry threshold × z-window) — is a good cell a broad plateau
// or a lucky spike? Same job map/pattern as /run.
app.post('/api/yield-spread/sweep', (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch yield-spread data' });
  const b = req.body || {};
  const num = (v, d) => (v === '' || v == null || isNaN(parseFloat(v))) ? d : parseFloat(v);
  const opts = {
    dateFrom: b.dateFrom || undefined, dateTo: b.dateTo || undefined,
    zExit: num(b.zExit, YIELD_SPREAD_DEFAULTS.zExit),
    maxHoldDays: parseInt(b.maxHoldDays) || YIELD_SPREAD_DEFAULTS.maxHoldDays,
    costPct: num(b.costPct, YIELD_SPREAD_DEFAULTS.costPct),
    splitFrac: num(b.splitFrac, YIELD_SPREAD_DEFAULTS.splitFrac),
    autoOrient: b.autoOrient == null ? true : (b.autoOrient === true || b.autoOrient === 'true'),
    pubLagUsDays: b.pubLagUsDays === '' || b.pubLagUsDays == null ? 2 : (parseInt(b.pubLagUsDays) || 0),
    pubLagForeignDays: b.pubLagForeignDays === '' || b.pubLagForeignDays == null ? 45 : (parseInt(b.pubLagForeignDays) || 0),
  };
  const jobId = `yss_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleYieldSpreadJobs();
  yieldSpreadJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    try {
      const result = await runYieldSpreadSweep(opts, {});
      yieldSpreadJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...result, opts } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[yield-spread/sweep]', msg, e?.stack ?? '');
      yieldSpreadJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});

// ── Multi-spread sleeve (MD files/MULTI_SPREAD_SLEEVE.md) — pre-registered, ISOLATED.
// Generalizes the validated y2 sleeve above to a y10 tenor + the diversification
// diagnostics (z-correlation, trade overlap, equal-risk combined Sharpe). Same
// async-job pattern as /api/yield-spread/* (copied deliberately, not shared —
// CLAUDE.md's house-conventions note: "copy an existing block"). NOT linked from
// any dashboard until Bar A/B clear on real data — same posture as js/mve/.
const multiSpreadJobs = new Map();
function _purgeStaleMultiSpreadJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of multiSpreadJobs) if (job.startedAt < cutoff) multiSpreadJobs.delete(id);
}

app.get('/api/multi-spread-sleeve/defaults', (_req, res) => {
  res.json({ ok: true, spreadTypes: _SPREAD_TYPES, defs: _SPREAD_DEFS,
    pairs: Object.fromEntries(Object.entries(ZSCORE_PAIRS).map(([k, v]) => [k, { label: v.label, pairDisplay: v.pairDisplay }])) });
});

app.post('/api/multi-spread-sleeve/run', (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch multi-spread data' });
  const b = req.body || {};
  const num = (v, d) => (v === '' || v == null || isNaN(parseFloat(v))) ? d : parseFloat(v);
  const opts = {
    dateFrom: b.dateFrom || undefined, dateTo: b.dateTo || undefined,
    zWindow: parseInt(b.zWindow) || 252,
    entryThreshold: num(b.entryThreshold, 2.75),
    zExit: num(b.zExit, 1.5),
    maxHoldDays: parseInt(b.maxHoldDays) || 20,
    costPct: num(b.costPct, 0.02),
    splitFrac: num(b.splitFrac, 0.6),
    autoOrient: b.autoOrient == null ? true : (b.autoOrient === true || b.autoOrient === 'true'),
    overlapWindowDays: parseInt(b.overlapWindowDays) || 2,
    periodsPerYear: num(b.periodsPerYear, 252),   // daily stream annualization, not a per-trade one — see js/multiSpreadEngine.js's runMultiSpreadSleeve comment
  };
  const jobId = `mss_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleMultiSpreadJobs();
  multiSpreadJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    try {
      const result = await runMultiSpreadSleeve(opts);
      multiSpreadJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...result, opts } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[multi-spread-sleeve/run]', msg, e?.stack ?? '');
      multiSpreadJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});

app.get('/api/multi-spread-sleeve/status/:jobId', (req, res) => {
  const job = multiSpreadJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// Robustness sweep for the y10 tenor only (y2's own sweep already lives at
// /api/yield-spread/sweep) — is a good cell a broad plateau or a lucky spike?
app.post('/api/multi-spread-sleeve/sweep', (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch multi-spread data' });
  const b = req.body || {};
  const opts = { dateFrom: b.dateFrom || undefined, dateTo: b.dateTo || undefined };
  const jobId = `msss_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleMultiSpreadJobs();
  multiSpreadJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    try {
      const result = await runSpreadSweep('y10', opts, {});
      multiSpreadJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...result, opts } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[multi-spread-sleeve/sweep]', msg, e?.stack ?? '');
      multiSpreadJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});
}

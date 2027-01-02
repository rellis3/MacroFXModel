// js/asiaRangeBacktestRoutes.js: the Asia range fibonacci confluence and range-extension backtests. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountAsiaRangeBacktests() where the code stood.
import { ASIA_INSTRUMENTS, runFullAsiaRangeBacktest } from './asiaRangeEngine.js';
import { BT_M1_DIR } from './volBacktestM1Engine.js';
import { CONFLUENCE_MODULES } from './confluenceModules.js';
import { RANGE_EXT_INSTRUMENTS, runRangeExtBacktest, summarizeRangeExt } from './rangeExtEngine.js';
import fs from 'fs';
import path from 'path';

export function mountAsiaRangeBacktests(app, { __dirname }) {
// ── Asia Range Fibonacci Confluence Backtest ──────────────────────────────────

const ASIA_BT_DATA_DIR = path.join(__dirname, 'VolRangeForecaster', 'data', 'asia');

function _latestAsiaBtFile() {
  if (!fs.existsSync(ASIA_BT_DATA_DIR)) return null;
  const files = fs.readdirSync(ASIA_BT_DATA_DIR)
    .filter(f => f.startsWith('asia_bt_') && f.endsWith('.json'))
    .sort().reverse();
  return files.length ? path.join(ASIA_BT_DATA_DIR, files[0]) : null;
}

const arJobs = new Map();

function _purgeStaleArJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of arJobs) if (job.startedAt < cutoff) arJobs.delete(id);
}

app.post('/api/asia-range-backtest/run', (req, res) => {
  const {
    dateFrom = '', dateTo = '', pair = '',
    confluencePips = '2.0', tightPct = '10',
    levelFilter = 'tight', levelSource = 'asia', tradeZone = 'outside',
    slMult = '0.5', tpMode = '0.5',
    tradeHourFrom = '6', tradeHourTo = '14',
    showMonday = 'true',
    // New: ATR-based SL/TP
    slMode = 'range_mult',
    atrSlMult = '1.5', atrTpMult = '2.0', atrPeriods = '14',
    // Exit geometry + cross-session overlay (vol-forecaster transfer)
    exitMode = 'standard', crossSessionMerge = 'false', mergeFactor = '0.30',
    // New: confluence modules
    zoneRadiusPips = '3',
    minConfluenceScore = '0',
    confluenceModules: confModsCfg = {},
    // Indicator OB/OS thresholds
    zScoreBuyThresh  = '-1.5', zScoreSellThresh = '1.5',  zScoreLength = '20',
    smiBuyThresh     = '-40',  smiSellThresh    = '40',   smiKLength   = '10',
    // Confluence Priority mode
    confluencePriorityMode = 'false', priorityTopN = '5',
    // WaveTrend at-touch confirmation
    wtConfirmMode    = 'false', wtDivergenceMode = 'false',
    wtBuyThresh      = '-40',   wtSellThresh     = '40',
    wtN1             = '10',    wtN2             = '21',    wtDivLookback = '30',
  } = req.body || {};

  // Build enabled module list from the registry
  const confluenceMods = CONFLUENCE_MODULES.filter(m => {
    const v = confModsCfg[m.id];
    return v === true || v === 'true';
  });

  const opts = {
    dateFrom, dateTo,
    confluenceThreshPips: parseFloat(confluencePips) || 2.0,
    tightPct:             parseFloat(tightPct)       || 10.0,
    levelFilter,
    levelSource,
    tradeZone,
    slMult:               parseFloat(slMult)         || 0.5,
    tpMode,
    tradeHourFrom:        parseInt(tradeHourFrom)    || 6,
    tradeHourTo:          parseInt(tradeHourTo)      || 14,
    showMonday:           showMonday !== 'false',
    slMode,
    atrSlMult:            parseFloat(atrSlMult)      || 1.5,
    atrTpMult:            parseFloat(atrTpMult)      || 2.0,
    atrPeriods:           parseInt(atrPeriods)        || 14,
    exitMode,
    crossSessionMerge:    crossSessionMerge === 'true',
    mergeFactor:          parseFloat(mergeFactor)     || 0.30,
    zoneRadiusPips:       parseFloat(zoneRadiusPips)  || 3,
    minConfluenceScore:   parseFloat(minConfluenceScore) || 0,
    confluenceMods,
    // Indicator OB/OS thresholds
    zScoreBuyThresh:   parseFloat(zScoreBuyThresh)  || -1.5,
    zScoreSellThresh:  parseFloat(zScoreSellThresh) ||  1.5,
    zScoreLength:      parseInt(zScoreLength)        ||  20,
    smiBuyThresh:      parseFloat(smiBuyThresh)      || -40,
    smiSellThresh:     parseFloat(smiSellThresh)     ||  40,
    smiKLength:        parseInt(smiKLength)           ||  10,
    // Confluence Priority mode
    confluencePriorityMode: confluencePriorityMode === 'true',
    priorityTopN:           parseInt(priorityTopN)   ||  5,
    // WaveTrend at-touch confirmation
    wtConfirmMode:    wtConfirmMode    === 'true',
    wtDivergenceMode: wtDivergenceMode === 'true',
    wtBuyThresh:      parseFloat(wtBuyThresh)  || -40,
    wtSellThresh:     parseFloat(wtSellThresh) ||  40,
    wtN1:             parseInt(wtN1)            ||  10,
    wtN2:             parseInt(wtN2)            ||  21,
    wtDivLookback:    parseInt(wtDivLookback)   ||  30,
  };

  const pairsToRun = pair
    ? [pair.toLowerCase()].filter(p => ASIA_INSTRUMENTS.includes(p))
    : ASIA_INSTRUMENTS;

  if (!pairsToRun.length) {
    return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  }

  const jobId     = `ar_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();

  _purgeStaleArJobs();
  arJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      let currentPair = null;
      const { trades, log } = await runFullAsiaRangeBacktest(
        {
          ...opts,
          onProgress: ({ pair: p, i, total }) => {
            currentPair = p;
            const job = arJobs.get(jobId);
            if (job) arJobs.set(jobId, { ...job, currentPair: p, pairsDone: i, pairsTotal: total });
          },
        },
        pairsToRun,
        BT_M1_DIR,
      );

      if (!trades.length) {
        arJobs.set(jobId, { status: 'error', error: 'No trades generated — check M1 data availability', log, startedAt });
        return;
      }

      if (!fs.existsSync(ASIA_BT_DATA_DIR)) fs.mkdirSync(ASIA_BT_DATA_DIR, { recursive: true });
      const ts      = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 15);
      const outFile = path.join(ASIA_BT_DATA_DIR, `asia_bt_${ts}.json`);
      fs.writeFileSync(outFile, JSON.stringify(trades, null, 0) + '\n');

      arJobs.set(jobId, {
        status: 'done', startedAt,
        result: {
          ok:      true,
          message: `Asia Range backtest complete — ${trades.filter(t => t.filled).length} filled trades`,
          log,
          file:    path.basename(outFile),
        },
      });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[asia-range-backtest/run]', msg, e?.stack ?? '');
      arJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/asia-range-backtest/status/:jobId', (req, res) => {
  const job = arJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running',
      elapsed:     Math.round((Date.now() - job.startedAt) / 1000),
      currentPair: job.currentPair  ?? null,
      pairsDone:   job.pairsDone   ?? 0,
      pairsTotal:  job.pairsTotal  ?? null });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

app.get('/api/asia-range-backtest/trades', (_req, res) => {
  const file = _latestAsiaBtFile();
  if (!file) return res.json({ ok: false, error: 'No Asia Range backtest results found — run a backtest first' });
  try {
    const raw    = fs.readFileSync(file, 'utf8');
    const trades = JSON.parse(raw);
    res.json({ ok: true, trades, file: path.basename(file) });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── Range-Extension Strategy (Asia extensions + confidence brain) ─────────────
// Levels = Asia session range extensions (fibProjection ladder). The brain
// (rangeExtConfidence) ranks the day's levels on state (vol regime, day-type,
// Asia-range wideness, two-session alignment, extension multiple) and trades the
// top-N, choosing fade vs follow from state. Runs BOTH arms — baseline (every
// level, fade) and treatment (brain) — and returns the A/B on OOS expectancy.
// Engine: js/rangeExtEngine.js  •  spec: RANGE_EXTENSION_STRATEGY.md
const RANGE_EXT_DATA_DIR = path.join(__dirname, 'VolRangeForecaster', 'data', 'range_ext');
const rxJobs = new Map();
function _purgeStaleRxJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of rxJobs) if (job.startedAt < cutoff) rxJobs.delete(id);
}
app.post('/api/range-ext/run', (req, res) => {
  const b = req.body || {};
  const opts = {
    dateFrom: b.dateFrom || '', dateTo: b.dateTo || '',
    topN: parseInt(b.topN) || 3,
    minConfidence: b.minConfidence != null ? parseFloat(b.minConfidence) : 0.5,
    direction: ['auto', 'fade', 'follow'].includes(b.direction) ? b.direction : 'auto',
    slMult: parseFloat(b.slMult) || 0.75,
    tpMode: b.tpMode === 'rr' ? 'rr' : 'structural',
    tpR: parseFloat(b.tpR) || 1.5,
    maxTradeMult: parseFloat(b.maxTradeMult) || 4.0,
    levelSource: ['asia', 'monday', 'both'].includes(b.levelSource) ? b.levelSource : 'asia',
    holdDays: Math.max(1, Math.min(20, parseInt(b.holdDays) || 1)),
    touchGate: ['none', 'spike', 'nogrind'].includes(b.touchGate) ? b.touchGate : 'none',
    // multi-day holds walk a much bigger window → default to 30m bars for speed
    // (matches the validation run); intraday stays 5m. Overridable.
    walkTfMin: parseInt(b.walkTfMin) || ((parseInt(b.holdDays) || 1) > 1 ? 30 : 5),
    tradeHourFrom: parseInt(b.tradeHourFrom) || 6,
    tradeHourTo: parseInt(b.tradeHourTo) || 20,
    sessionTz: b.sessionTz === 'london' ? 'london' : 'utc',
  };
  const pairsToRun = b.pair
    ? [String(b.pair).toLowerCase()].filter(p => RANGE_EXT_INSTRUMENTS.includes(p))
    : RANGE_EXT_INSTRUMENTS;
  if (!pairsToRun.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${b.pair}` });

  const jobId = `rx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleRxJobs();
  rxJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const prog = (arm) => ({ pair, i, total }) => {
        const job = rxJobs.get(jobId);
        if (job) rxJobs.set(jobId, { ...job, arm, currentPair: pair, pairsDone: i, pairsTotal: total });
      };
      const base = await runRangeExtBacktest({ ...opts, mode: 'all', onProgress: prog('baseline') }, pairsToRun);
      const treat = await runRangeExtBacktest({ ...opts, mode: 'gated', onProgress: prog('treatment') }, pairsToRun);
      const result = {
        ok: true,
        params: { ...opts, pairs: pairsToRun.length },
        baseline: summarizeRangeExt(base.trades),
        treatment: summarizeRangeExt(treat.trades),
        log: { baseline: base.log, treatment: treat.log },
      };
      if (!fs.existsSync(RANGE_EXT_DATA_DIR)) fs.mkdirSync(RANGE_EXT_DATA_DIR, { recursive: true });
      const ts = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 15);
      fs.writeFileSync(path.join(RANGE_EXT_DATA_DIR, `range_ext_${ts}.json`),
        JSON.stringify({ result, trades: treat.trades }, null, 0) + '\n');
      rxJobs.set(jobId, { status: 'done', startedAt, result });
    } catch (e) {
      console.error('[range-ext/run]', e?.message, e?.stack ?? '');
      rxJobs.set(jobId, { status: 'error', error: e?.message || String(e), startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});
app.get('/api/range-ext/status/:jobId', (req, res) => {
  const job = rxJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running',
    elapsed: Math.round((Date.now() - job.startedAt) / 1000),
    arm: job.arm ?? null, currentPair: job.currentPair ?? null,
    pairsDone: job.pairsDone ?? 0, pairsTotal: job.pairsTotal ?? null });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});
app.get('/api/range-ext/trades', (_req, res) => {
  try {
    if (!fs.existsSync(RANGE_EXT_DATA_DIR)) return res.json({ ok: false, error: 'No range-ext results yet — run a backtest first' });
    const files = fs.readdirSync(RANGE_EXT_DATA_DIR).filter(f => f.startsWith('range_ext_') && f.endsWith('.json')).sort().reverse();
    if (!files.length) return res.json({ ok: false, error: 'No range-ext results yet — run a backtest first' });
    const data = JSON.parse(fs.readFileSync(path.join(RANGE_EXT_DATA_DIR, files[0]), 'utf8'));
    res.json({ ok: true, trades: data.trades || [], file: files[0] });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
}

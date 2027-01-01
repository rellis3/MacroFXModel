// js/researchBacktestRoutes.js: the older research backtest and diagnostic routes (EMA cross, Rank-IC, vol benchmark, coverage, Hurst, book stress, forecast v2, VRP, gold-miners, decision zone and engine, Max Copier, Strategy Lab). Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountResearchBacktests() where the code stood.
import { INSTRUMENTS as BT_INSTRUMENTS, fetchD1 as _btFetchD1 } from './volBacktestEngine.js';
import { BT_M1_DIR, loadM1ForPair } from './volBacktestM1Engine.js';
import { DECISION_INSTRUMENTS, runDecisionSuite } from './macroFxDecisionEngine.js';
import { GMA_DEFAULTS, runGoldMinerArbSuite } from './goldMinerArbEngine.js';
import { MAXCOPIER_DEFAULTS, EXIT_MODES as MAXCOPIER_EXIT_MODES, MAXCOPIER_INSTRUMENTS, runMaxCopierSuite, traceMaxCopierPair } from './maxCopierEngine.js';
import { RANKIC_INSTRUMENTS, runRankICSuite } from './rankICEngine.js';
import { RANKIC_LIVE_INSTRUMENTS, runRankICLiveSuite } from './rankICLiveEngine.js';
import { STRESS_WINDOWS, allocationCompare, stressReplay } from './bookStress.js';
import { V2_INSTRUMENTS, runForecastV2Suite } from './volBacktestV2Engine.js';
import { VRP_INSTRUMENTS, runVRPSuite } from './fxVolCarryEngine.js';
import { ZONE_INSTRUMENTS, runZoneSuite } from './macroFxZoneEngine.js';
import { GAUNTLET_SPECS as _GAUNTLET_SPECS, SIGNALS as _LAB_SIGNALS, runGauntlet as _runStrategyGauntlet } from './strategyLabEngine.js';
import { IV_INDEX_BY_INSTRUMENT as _IV_INDEX, ivVarSeries as _ivVarSeries, benchCtx, runBench as runVolBench, sigmaSeriesForExport } from './volForecastBench.js';
import { buildAllExports, forecastFields } from './forecastExport.js';
import { coverageFromBars } from './forecastCoverage.js';
import { deskSnapshot } from './analyticsDesk.js';
import express from 'express';
import { benchInstrument as hurstBenchInstrument, poolBench as hurstPoolBench } from './hurstBench.js';

export function mountResearchBacktests(app, { fetchFredSeries, forwardFillAlign }) {
// ── EMA-crossover A/B vs momentum (is buy/sell-on-cross any good?) ────────────
// Injects an EMA-15/50/100 crossover as the SIGNAL into the SAME trend primitive
// and A/Bs it against the momentum signal — basket + single-pair + buy&hold
// floor, costed, with IS/OOS validation. Daily closes built from M1 here; the
// engine is pure. Same async-job pattern.
const emaAbJobs = new Map();
function _purgeStaleEmaAbJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, j] of emaAbJobs) if (j.startedAt < cutoff) emaAbJobs.delete(id);
}
const EMA_AB_DEFAULT_PAIRS = ['eurusd', 'gbpusd', 'usdjpy', 'audusd', 'usdcad', 'usdchf', 'nzdusd', 'gold'];
function _dailyClosesFromPacked(packed) {
  const out = []; let curDay = null, lastClose = null;
  for (let i = 0; i < packed.n; i++) {
    const d = Math.floor(packed.times[i] / 86400);
    if (curDay === null) curDay = d;
    if (d !== curDay) { out.push(lastClose); curDay = d; }
    lastClose = packed.closes[i];
  }
  if (lastClose != null) out.push(lastClose);
  return out;
}

app.post('/api/trend-ema-ab/run', express.json({ limit: '256kb' }), (req, res) => {
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const spans = Array.isArray(b.spans) && b.spans.length === 3 ? b.spans.map(Number) : [15, 50, 100];
  const costBp = num(b.costBp, 2);
  const pairs = Array.isArray(b.pairs) && b.pairs.length
    ? b.pairs.map(p => String(p).toLowerCase().replace('/', '')) : EMA_AB_DEFAULT_PAIRS;

  const jobId = `ema_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleEmaAbJobs();
  emaAbJobs.set(jobId, { status: 'running', startedAt, pairsTotal: pairs.length, pairsDone: 0 });

  (async () => {
    try {
      const { compareTrendSignals, emaIsOosSplit, withEmaSignal } = await import('./trendFollowEmaEngine.js');
      const { isOosSplit, robustness } = await import('./trendFollowEngine.js');
      const markets = [];
      for (const p of pairs) {
        let packed; try { packed = await loadM1ForPair(p, BT_M1_DIR); } catch { packed = null; }
        if (packed && packed.n) markets.push({ symbol: p.toUpperCase(), closes: _dailyClosesFromPacked(packed) });
        const j = emaAbJobs.get(jobId); if (j) { j.pairsDone++; emaAbJobs.set(jobId, j); }
      }
      if (markets.length < 3) { emaAbJobs.set(jobId, { status: 'error', error: `need ≥3 markets with M1, got ${markets.length}`, startedAt }); return; }
      const ab = compareTrendSignals(markets, { costBp }, spans);
      const oosMom = isOosSplit(markets, { costBp });
      const oosEma = emaIsOosSplit(markets, { costBp });
      const robMom = robustness(markets, { costBp });
      const robEma = robustness(withEmaSignal(markets, spans), { costBp });
      emaAbJobs.set(jobId, { status: 'done', startedAt, result: {
        spans, costBp, pairs: markets.map(m => m.symbol),
        basket: { momentum: ab.momentum.portfolio, emaCross: ab.emaCross.portfolio },
        perPair: ab.momentum.markets.map((mm, i) => ({ symbol: mm.symbol, momentum: mm.sharpe,
          emaCross: ab.emaCross.markets[i].sharpe, buyHold: ab.buyHold[i]?.buyHoldSharpe,
          emaTurnover: ab.emaCross.markets[i].avgTurnoverPerYear })),
        costSensitivity: { momentum: robMom.costSensitivity, emaCross: robEma.costSensitivity },
        oos: { momentum: oosMom, emaCross: oosEma }, momentumRead: robMom.read, subPeriods: robMom.subPeriods,
      } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[trend-ema-ab/run]', msg, e?.stack ?? '');
      emaAbJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/trend-ema-ab/status/:jobId', (req, res) => {
  const job = emaAbJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000),
                      pairsDone: job.pairsDone, pairsTotal: job.pairsTotal });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// ── Rank-IC Diagnostic (does a score sort the forward outcome?) ──────────────
// Spearman rank-IC of the day-type classifier scores (composite T + its
// component estimators + the regime/momentum directional call) vs the realized
// forward window, on a true IS/OOS split. Pure math lives in rankICEngine.js
// (importing dayTypeCore + volBacktestEngine — no copies); this route fetches D1
// and loops. Same async-job pattern as /api/honest-forecast/run.
const ricJobs = new Map();
function _purgeStaleRicJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of ricJobs) if (job.startedAt < cutoff) ricJobs.delete(id);
}

app.post('/api/rank-ic/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    horizon: ['daily', 'weekly', 'monthly'].includes(b.horizon) ? b.horizon : 'daily',
    win:     Math.min(Math.max(Math.round(num(b.win, 14)), 5), 60),
    oosFrac: Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    slopeThresh: num(b.slopeThresh, 0.002),
  };

  const instFilter = b.pair
    ? RANKIC_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : undefined;

  const jobId     = `ric_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleRicJobs();
  ricJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, summary, log } = await runRankICSuite(opts, instFilter ?? RANKIC_INSTRUMENTS);
      if (!results.length) {
        ricJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt });
        return;
      }
      ricJobs.set(jobId, { status: 'done', result: { results, summary, log, opts }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[rank-ic/run]', msg, e?.stack ?? '');
      ricJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/rank-ic/status/:jobId', (req, res) => {
  const job = ricJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Rank-IC Diagnostic — LIVE entry scores (Asia-range, M1 gap-filled) ───────
// Grades the actual live star / signalScore / day-type-T / vol-pos / approach-vel
// against realized trade pnl, by driving asiaRangeEngine over M1 (parquet snapshot
// gap-filled to now from OANDA live) through the SAME entryGradeCore/rangeBiasCore
// bricks the live bot uses. Pure grading lives in rankICLiveEngine.js. Async-job.
const riclJobs = new Map();
function _purgeStaleRiclJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of riclJobs) if (job.startedAt < cutoff) riclJobs.delete(id);
}

app.post('/api/rank-ic-live/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — needed for M1 gap-fill / OANDA data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    oosFrac:  Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    dateFrom: b.dateFrom || '',
    dateTo:   b.dateTo   || '',
    gapFill:  b.gapFill !== false && b.gapFill !== 'false',   // default on
    nowSec:   Math.floor(Date.now() / 1000),
  };

  const pairFilter = b.pair
    ? RANKIC_LIVE_INSTRUMENTS.filter(p => p.toUpperCase() === String(b.pair).toUpperCase())
    : undefined;

  const jobId     = `ricl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleRiclJobs();
  riclJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, summary, log } = await runRankICLiveSuite(opts, pairFilter ?? RANKIC_LIVE_INSTRUMENTS);
      if (!results.length) {
        riclJobs.set(jobId, { status: 'error', error: 'No results generated (no M1 data?)', log, startedAt });
        return;
      }
      riclJobs.set(jobId, { status: 'done', result: { results, summary, log, opts }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[rank-ic-live/run]', msg, e?.stack ?? '');
      riclJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/rank-ic-live/status/:jobId', (req, res) => {
  const job = riclJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Vol-Forecast Benchmark (σ-estimator OOS scorecard) ───────────────────────
// Scores each σ estimator (EWMA / HV / Yang-Zhang / GARCH / HAR-RV) by how well it
// predicts each instrument's realised range, on one IS/OOS split (QLIKE + MSE).
// Pure scoring lives in volForecastBench.js; this route only fetches D1 and loops.
// Same async-job pattern as the other backtests.
const vfbJobs = new Map();
function _purgeStaleVfbJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of vfbJobs) if (job.startedAt < cutoff) vfbJobs.delete(id);
}

// Per-instrument listed IV index (GVZ/VXN/OVX/EVZ…) → per-bar daily variance,
// aligned to the D1 bar dates (forward-filled over gaps), for the HAR-IV estimator.
// Returns null when the instrument has no index / no FRED_KEY / fetch fails, so the
// bench simply runs without HAR-IV for that instrument (graceful, no throw).
async function _ivVarForBars(instName, bars) {
  const code = _IV_INDEX[String(instName).toUpperCase()];
  const fredKey = process.env.FRED_KEY || process.env.FRED_API_KEY;
  if (!code || !fredKey || !bars?.length) return { ivVar: null, code: code || null };
  try {
    const map = await fetchFredSeries(code, bars[0].date, fredKey);
    if (!map || map.size < 60) return { ivVar: null, code };
    const ivPct = forwardFillAlign(bars.map(b => b.date), map);   // annualised IV %, per bar
    return { ivVar: _ivVarSeries(ivPct), code };
  } catch { return { ivVar: null, code }; }
}

app.post('/api/vol-forecast-bench/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const oosFrac = Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6);
  const proxy   = ['gk', 'sq', 'parkinson'].includes(b.proxy) ? b.proxy : 'gk';
  const instFilter = b.pair
    ? BT_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : BT_INSTRUMENTS;

  const jobId     = `vfb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleVfbJobs();
  vfbJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const results = [], log = [];
      const exportInstruments = {}, winners = {};
      let latestDate = '';
      for (const inst of instFilter) {
        try {
          const bars = await _btFetchD1(inst.oanda);
          if (!bars || bars.length < 200) { log.push(`${inst.name}: too few bars (${bars?.length ?? 0})`); continue; }
          const { ivVar, code: ivCode } = await _ivVarForBars(inst.name, bars);
          const bench = runVolBench(bars, inst.assetClass, { oosFrac, proxy, ivVar });
          results.push({ name: inst.name, assetClass: inst.assetClass, ivIndex: ivCode, ...bench });
          log.push(`${inst.name}: best=${bench.best} (${bench.nBars} bars)`);
          if (bench.matched) {
            const m = bench.matched;
            log.push(`  ${inst.name} HAR-IV[${ivCode}] matched OOS QLIKE: harIV ${m.harIV.oos.qlike?.toFixed(4)} vs harRV ${m.harRV.oos.qlike?.toFixed(4)} → ${m.ivBeatsRvOos ? `IV WINS (${m.oosQlikeImprovementPct}%)` : 'no gain'} (n=${m.nCommon})`);
          } else if (ivCode) {
            log.push(`  ${inst.name}: IV index ${ivCode} unavailable/short — HAR-IV skipped`);
          }
          // Export the OOS-winning estimator's forecast through the forecaster's own
          // band math, so the text drops into the same Pine indicator (forecastExport.js).
          if (bench.best) {
            const ctx = benchCtx(bars, inst.assetClass, { proxy, ivVar });
            const { series, sigmaFwd } = sigmaSeriesForExport(bars, bench.best, ctx);
            if (Number.isFinite(sigmaFwd) && series.length >= 60) {
              exportInstruments[inst.name] = forecastFields(series, sigmaFwd, bars, inst.assetClass);
              winners[inst.name] = bench.best;
              const d = bars[bars.length - 1].date; if (d > latestDate) latestDate = d;
            }
          }
        } catch (e) {
          log.push(`${inst.name}: ${e?.message || e}`);
        }
      }
      if (!results.length) { vfbJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt }); return; }
      const exports = Object.keys(exportInstruments).length
        ? buildAllExports({ session_label: latestDate || 'latest', instruments: exportInstruments })
        : null;
      vfbJobs.set(jobId, { status: 'done', result: { results, log, exports, winners, opts: { oosFrac, proxy } }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[vol-forecast-bench/run]', msg, e?.stack ?? '');
      vfbJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/vol-forecast-bench/status/:jobId', (req, res) => {
  const job = vfbJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Forecast Interval Coverage (does HL75 hold ~75% of days?) ────────────────
// Grades the live band math as the frequencies it promises: realized range vs
// hl50/hl75 and |close−open| vs ocMed/oc75, no-lookahead, per instrument and
// per year, plus a GPD read on how hard hl75 breaks when it breaks. Pure
// scoring lives in forecastCoverage.js (imports the forecaster's own
// computeBands — never a copy); this route only fetches D1 and loops.
const fcvJobs = new Map();
function _purgeStaleFcvJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of fcvJobs) if (job.startedAt < cutoff) fcvJobs.delete(id);
}

app.post('/api/forecast-coverage/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const warmup     = Math.min(Math.max(num(b.warmup, 60), 20), 250);
  const rollWindow = Math.min(Math.max(num(b.rollWindow, 250), 60), 1000);
  const instFilter = b.pair
    ? BT_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : BT_INSTRUMENTS;
  const includeRolling = !!b.pair;   // the drift trace is per-pair detail, too heavy for all-26

  const jobId     = `fcv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleFcvJobs();
  fcvJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const results = [], log = [];
      for (const inst of instFilter) {
        try {
          const bars = await _btFetchD1(inst.oanda);
          if (!bars || bars.length < 200) { log.push(`${inst.name}: too few bars (${bars?.length ?? 0})`); continue; }
          const { rolling, ...cov } = coverageFromBars(bars, inst.assetClass, { warmup, rollWindow });
          results.push({ name: inst.name, assetClass: inst.assetClass, ...cov, ...(includeRolling ? { rolling } : {}) });
          log.push(`${inst.name}: n=${cov.n} hl75=${(cov.bands.hl75.cov * 100).toFixed(1)}% (z=${cov.bands.hl75.z.toFixed(2)})`);
        } catch (e) {
          log.push(`${inst.name}: ${e?.message || e}`);
        }
      }
      if (!results.length) { fcvJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt }); return; }
      fcvJobs.set(jobId, { status: 'done', result: { results, log, opts: { warmup, rollWindow } }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[forecast-coverage/run]', msg, e?.stack ?? '');
      fcvJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/forecast-coverage/status/:jobId', (req, res) => {
  const job = fcvJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Hurst estimator A/B (LEGO_MODULES §3 drift #11) ─────────────────────────
// Measures the claim "the live range-bias Hurst feature is saturated" on real
// D1: reading distribution, the vote each estimator produces at the LIVE
// thresholds, how often they disagree, and — the question that decides it —
// whether either reading predicts forward trend character (rank IC, IS/OOS).
// Pure scoring in hurstBench.js; this route fetches D1 and loops.
const hbJobs = new Map();
function _purgeStaleHbJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of hbJobs) if (job.startedAt < cutoff) hbJobs.delete(id);
}

app.post('/api/hurst-bench/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const window  = Math.min(Math.max(num(b.window, 250), 60), 1000);
  const forward = Math.min(Math.max(num(b.forward, 20), 5), 120);
  const step    = Math.min(Math.max(num(b.step, 5), 1), 20);
  const oosFrac = Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6);
  const instFilter = b.pair
    ? BT_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : BT_INSTRUMENTS;

  const jobId = `hb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleHbJobs();
  hbJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const results = [], log = [];
      for (const inst of instFilter) {
        try {
          const bars = await _btFetchD1(inst.oanda);
          if (!bars || bars.length < 400) { log.push(`${inst.name}: too few bars (${bars?.length ?? 0})`); continue; }
          const r = hurstBenchInstrument(bars, { window, forward, step, oosFrac });
          if (!r) { log.push(`${inst.name}: insufficient rows after windowing`); continue; }
          results.push({ name: inst.name, assetClass: inst.assetClass, ...r });
          log.push(`${inst.name}: incumbent med=${r.incumbent.dist.median.toFixed(3)} (dominant vote ${(r.incumbent.votes.dominantShare * 100).toFixed(0)}%), dfa med=${r.dfa.dist.median.toFixed(3)}, disagree ${(r.disagreeShare * 100).toFixed(0)}%`);
        } catch (e) { log.push(`${inst.name}: ${e?.message || e}`); }
      }
      if (!results.length) { hbJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt }); return; }
      hbJobs.set(jobId, { status: 'done', result: { results, pooled: hurstPoolBench(results), log, opts: { window, forward, step, oosFrac } }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[hurst-bench/run]', msg, e?.stack ?? '');
      hbJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/hurst-bench/status/:jobId', (req, res) => {
  const job = hbJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Book stress + allocation (Phase 4; SYSTEM_ASSESSMENT §2.4 / #6) ──────────
// POST sleeve return series → crisis-window replay (does diversification
// evaporate exactly when needed?) + allocation geometry. Pure engine in
// bookStress.js. Synchronous: the math is cheap, the caller supplies the data.
app.post('/api/book-stress/run', express.json({ limit: '8mb' }), (req, res) => {
  try {
    const b = req.body ?? {};
    const sleeves = b.sleeves;
    if (!sleeves || typeof sleeves !== 'object' || !Object.keys(sleeves).length) {
      return res.status(400).json({ ok: false, error: 'body.sleeves required: { name: { dates: [], returns: [] } }' });
    }
    const periodsPerYear = Number.isFinite(+b.periodsPerYear) ? +b.periodsPerYear : 252;
    const replay = stressReplay(sleeves, { periodsPerYear });
    const alloc  = allocationCompare(sleeves, { periodsPerYear });
    res.json({ ok: true, replay, alloc, windows: STRESS_WINDOWS });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

// Market-backdrop sleeves for the stress page when no strategy series is at
// hand: per-instrument BUY-AND-HOLD D1 returns. Clearly labelled as the market
// backdrop, NOT strategy performance — it answers "were these instruments
// correlated in the crisis", not "did the book make money".
app.get('/api/book-stress/market-sleeves', async (req, res) => {
  try {
    if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
    const names = String(req.query.pairs || 'EURUSD,GBPUSD,USDJPY,AUDUSD,GOLD,NQ')
      .split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 12);
    const sleeves = {};
    for (const nm of names) {
      const inst = BT_INSTRUMENTS.find(i => i.name === nm);
      if (!inst) continue;
      const bars = await _btFetchD1(inst.oanda);
      if (!bars || bars.length < 200) continue;
      const dates = [], returns = [];
      for (let i = 1; i < bars.length; i++) {
        if (!(bars[i - 1].close > 0) || !(bars[i].close > 0)) continue;
        dates.push(bars[i].date);
        returns.push(bars[i].close / bars[i - 1].close - 1);
      }
      sleeves[nm] = { dates, returns };
    }
    if (!Object.keys(sleeves).length) return res.status(404).json({ ok: false, error: 'no instruments resolved' });
    res.json({ ok: true, sleeves, note: 'buy-and-hold market backdrop, NOT strategy returns' });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

// ── Analytics Desk (per-instrument desk-view snapshot) ───────────────────────
// One live GET per instrument (same shape as /api/forecast-drift/:pair):
// fetches D1 and composes the existing bricks — bands, regime, day-type T,
// Hurst, OU half-life, range z, entropy shift, EVT tail — via analyticsDesk.js.
// Everything except the bands is CONTEXT; the page renders the labels.
app.get('/api/analytics-desk/:pair', async (req, res) => {
  try {
    if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
    const inst = BT_INSTRUMENTS.find(i => i.name === String(req.params.pair || '').toUpperCase());
    if (!inst) return res.status(404).json({ ok: false, error: `Unknown instrument: ${req.params.pair}` });
    const bars = await _btFetchD1(inst.oanda);
    const snap = deskSnapshot(bars ?? [], inst.assetClass);
    res.json({ ok: snap.ok, name: inst.name, ...snap });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

// ── Vol/Range Forecast Backtester v2 (adaptive selector) ─────────────────────
// Horizon-agnostic core (forecastCore.js): daily / weekly / 20-day. Compares the
// adaptive day-type selector vs fixed fade75/fadeMed/follow legs on one IS/OOS
// split. Same async-job pattern.
const v2Jobs = new Map();
function _purgeStaleV2Jobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of v2Jobs) if (job.startedAt < cutoff) v2Jobs.delete(id);
}

app.post('/api/vol-backtest-v2/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const horizon = ['daily', 'weekly', 'monthly'].includes(b.horizon) ? b.horizon : 'daily';
  const opts = {
    horizon,
    dateFrom:   b.dateFrom || '',
    dateTo:     b.dateTo   || '',
    slMult:     num(b.slMult, 1.5),
    oosFrac:    Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    fadeMedMax: num(b.fadeMedMax, 0.30),
    fade75Max:  num(b.fade75Max, 0.55),
    erWindow:   num(b.erWindow, 14),
    slopeThresh: num(b.slopeThresh, 0.002),
  };
  if (b.costPct !== undefined && b.costPct !== '') opts.costPct = num(b.costPct, undefined);
  if (b.slipPct !== undefined && b.slipPct !== '') opts.slipPct = num(b.slipPct, undefined);

  const instFilter = b.pair
    ? V2_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : undefined;

  const jobId     = `v2_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleV2Jobs();
  v2Jobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, log } = await runForecastV2Suite(opts, instFilter ?? V2_INSTRUMENTS);
      if (!results.length) {
        v2Jobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt });
        return;
      }
      v2Jobs.set(jobId, { status: 'done', result: { results, log, opts }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[vol-backtest-v2/run]', msg, e?.stack ?? '');
      v2Jobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/vol-backtest-v2/status/:jobId', (req, res) => {
  const job = v2Jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── FX/Gold Vol-Carry (VRP) Backtester — CME CVOL implied vs realized vol ────
// Tests the VRP-gated selector (js/fxVolCarryEngine.js) against always-fade /
// always-follow at the same exhaustion band, IS/OOS, on EURUSD/GBPUSD/USDJPY/
// AUDUSD/USDCAD/USDCHF/GOLD. CVOL data is the static snapshot in
// js/data/cmeCvolEod.json — no live feed, so this route only needs OANDA for
// the D1 price bars. Same async-job pattern as vol-backtest-v2.
const vrpJobs = new Map();
function _purgeStaleVrpJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of vrpJobs) if (job.startedAt < cutoff) vrpJobs.delete(id);
}

app.post('/api/fx-vol-carry/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    dateFrom: b.dateFrom || '',
    dateTo: b.dateTo || '',
    slMult: num(b.slMult, 1.5),
    oosFrac: Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    richZ: num(b.richZ, 0.5),
    cheapZ: num(b.cheapZ, -0.5),
    zPeriod: Math.round(Math.min(Math.max(num(b.zPeriod, 252), 60), 756)),
    slopeThresh: num(b.slopeThresh, 0.002),
  };
  if (b.costPct !== undefined && b.costPct !== '') opts.costPct = num(b.costPct, undefined);
  if (b.slipPct !== undefined && b.slipPct !== '') opts.slipPct = num(b.slipPct, undefined);

  const instFilter = b.pair
    ? VRP_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : undefined;

  const jobId = `vrp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleVrpJobs();
  vrpJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, log, cvolMeta, cboeMeta } = await runVRPSuite(opts, instFilter ?? VRP_INSTRUMENTS);
      if (!results.length) {
        vrpJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt });
        return;
      }
      vrpJobs.set(jobId, { status: 'done', result: { results, log, opts, cvolMeta, cboeMeta }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[fx-vol-carry/run]', msg, e?.stack ?? '');
      vrpJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/fx-vol-carry/status/:jobId', (req, res) => {
  const job = vrpJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Gold vs Gold-Miners (GDX/Gold) stat-arb backtester ───────────────────────
// Owner-supplied spec mechanised over goldMinerArbEngine.js — rolling
// hedge-ratio z-score, an Engle-Granger-style cointegration gate (reusing
// hedgeSignalV2Engine's OU half-life primitive, not a new ADF implementation),
// scale-in/scale-out tranches, VIX macro filter, $ risk sizing, IS/OOS A/B vs
// a naive baseline. Gold leg is OANDA XAU_USD (spot proxy for GC futures —
// see goldMinerArbEngine.js header for why); GDX + VIX are Yahoo daily bars.
// Same async-job pattern as vol-backtest-v2 / hedge-signals-v2.
const gmaJobs = new Map();
function _purgeStaleGmaJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of gmaJobs) if (job.startedAt < cutoff) gmaJobs.delete(id);
}

app.post('/api/gold-miner-arb/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch XAU_USD (gold leg)' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = { ...GMA_DEFAULTS };
  if (b.start) opts.start = String(b.start);
  opts.accountEquity = num(b.accountEquity, GMA_DEFAULTS.accountEquity);
  opts.riskPct = Math.min(Math.max(num(b.riskPct, GMA_DEFAULTS.riskPct), 0.001), 0.10);
  opts.oosFrac = Math.min(Math.max(num(b.oosFrac, GMA_DEFAULTS.oosFrac), 0.1), 0.6);
  opts.vixMax = num(b.vixMax, GMA_DEFAULTS.vixMax);
  opts.costBpsRoundTrip = num(b.costBpsRoundTrip, GMA_DEFAULTS.costBpsRoundTrip);
  opts.entryZ1 = num(b.entryZ1, GMA_DEFAULTS.entryZ1);
  opts.entryZ2 = num(b.entryZ2, GMA_DEFAULTS.entryZ2);
  opts.entryZ3 = num(b.entryZ3, GMA_DEFAULTS.entryZ3);
  opts.stopZ = num(b.stopZ, GMA_DEFAULTS.stopZ);
  opts.timeStopBars = num(b.timeStopBars, GMA_DEFAULTS.timeStopBars);
  opts.requireCointegration = b.requireCointegration !== false;

  const jobId     = `gma_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleGmaJobs();
  gmaJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const result = await runGoldMinerArbSuite(opts);
      gmaJobs.set(jobId, { status: 'done', result, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[gold-miner-arb/run]', msg, e?.stack ?? '');
      gmaJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/gold-miner-arb/status/:jobId', (req, res) => {
  const job = gmaJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── MacroFX Decision-Zone backtester (the 20-doc "MacroFXModel" price-only core).
//    Tests the spec's central claim (Ch 5): do confluence Decision Zones beat
//    isolated levels OOS, and does the state selector beat a fixed fade/follow?
//    Same async-job pattern as vol-backtest-v2. ──
const zoneJobs = new Map();
function _purgeStaleZoneJobs() {
  const cutoff = Date.now() - 60 * 60_000; // 1h TTL
  for (const [id, job] of zoneJobs) if (job.startedAt < cutoff) zoneJobs.delete(id);
}

app.post('/api/macrofx-zone/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    dateFrom:    b.dateFrom || '',
    dateTo:      b.dateTo   || '',
    oosFrac:     Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    minSources:  Math.min(Math.max(Math.round(num(b.minSources, 2)), 2), 5),
    clusterPips: Math.max(num(b.clusterPips, 10), 1),
    fadeMax:     Math.min(Math.max(num(b.fadeMax, 0.45), 0), 1),
    reachMult:   Math.max(num(b.reachMult, 1.5), 0.25),
    slMult:      Math.max(num(b.slMult, 1.5), 0.25),
    rr:          Math.max(num(b.rr, 1.5), 0.25),
    erWindow:    Math.round(num(b.erWindow, 14)),
    accountSize: Math.max(num(b.accountSize, 10000), 1),
    riskPct:     Math.max(num(b.riskPct, 1.0), 0.01),
    asiaAnchor:  b.asiaAnchor === true || b.asiaAnchor === 'true' || b.asiaAnchor === 1 || b.asiaAnchor === '1',
    regrBands:   !(b.regrBands === false || b.regrBands === 'false' || b.regrBands === 0 || b.regrBands === '0'),
    regrLookback: Math.max(Math.round(num(b.regrLookback, 80)), 20),
  };
  if (b.costPct !== undefined && b.costPct !== '') opts.costPct = num(b.costPct, undefined);
  if (b.slipPct !== undefined && b.slipPct !== '') opts.slipPct = num(b.slipPct, undefined);

  const instFilter = b.pair
    ? ZONE_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : undefined;

  const jobId     = `zone_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleZoneJobs();
  zoneJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, log } = await runZoneSuite(opts, instFilter ?? ZONE_INSTRUMENTS);
      if (!results.length) {
        zoneJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt });
        return;
      }
      zoneJobs.set(jobId, { status: 'done', result: { results, log, opts }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[macrofx-zone/run]', msg, e?.stack ?? '');
      zoneJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/macrofx-zone/status/:jobId', (req, res) => {
  const job = zoneJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── MacroFX Decision Engine (the ASSEMBLED system): state-directed + confidence-
//    gated + trade-managed, A/B'd head-to-head against the v1 naked skeleton.
//    Same async-job pattern. ──
const decisionJobs = new Map();
function _purgeStaleDecisionJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of decisionJobs) if (job.startedAt < cutoff) decisionJobs.delete(id);
}

app.post('/api/macrofx-decision/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    dateFrom:    b.dateFrom || '',
    dateTo:      b.dateTo   || '',
    oosFrac:     Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    minSources:  Math.min(Math.max(Math.round(num(b.minSources, 2)), 2), 5),
    clusterPips: Math.max(num(b.clusterPips, 10), 1),
    followMin:   Math.min(Math.max(num(b.followMin, 0.55), 0), 1),
    fadeMax:     Math.min(Math.max(num(b.fadeMax, 0.38), 0), 1),
    confThresh:  Math.min(Math.max(num(b.confThresh, 0.5), 0), 1),
    reachMult:   Math.max(num(b.reachMult, 1.5), 0.25),
    slMult:      Math.max(num(b.slMult, 1.5), 0.25),
    partialFrac: Math.min(Math.max(num(b.partialFrac, 0.5), 0), 1),
    beAtR:       Math.max(num(b.beAtR, 1.0), 0.1),
    trailR:      Math.max(num(b.trailR, 1.0), 0.1),
    asiaAnchor:  b.asiaAnchor === true || b.asiaAnchor === 'true' || b.asiaAnchor === 1 || b.asiaAnchor === '1',
    regrBands:   !(b.regrBands === false || b.regrBands === 'false' || b.regrBands === 0 || b.regrBands === '0'),
    accountSize: Math.max(num(b.accountSize, 10000), 1),
    riskPct:     Math.max(num(b.riskPct, 1.0), 0.01),
  };
  if (b.costPct !== undefined && b.costPct !== '') opts.costPct = num(b.costPct, undefined);
  if (b.slipPct !== undefined && b.slipPct !== '') opts.slipPct = num(b.slipPct, undefined);

  const instFilter = b.pair
    ? DECISION_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : undefined;

  const jobId = `dec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleDecisionJobs();
  decisionJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, log } = await runDecisionSuite(opts, instFilter ?? DECISION_INSTRUMENTS);
      if (!results.length) {
        decisionJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt });
        return;
      }
      decisionJobs.set(jobId, { status: 'done', result: { results, log, opts }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[macrofx-decision/run]', msg, e?.stack ?? '');
      decisionJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/macrofx-decision/status/:jobId', (req, res) => {
  const job = decisionJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Max Copier strategy backtester (M1 event engine; runs off local/R2 parquet,
//    no OANDA D1 needed). Three exit modes A/B'd on the same signals, IS/OOS. ──
const maxCopierJobs = new Map();
function _purgeStaleMaxCopierJobs() {
  const cutoff = Date.now() - 60 * 60_000; // 1h TTL
  for (const [id, job] of maxCopierJobs) if (job.startedAt < cutoff) maxCopierJobs.delete(id);
}

function _parseMaxCopierOpts(b) {
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const D = MAXCOPIER_DEFAULTS;
  return {
    donchianLookback: Math.round(num(b.donchianLookback, D.donchianLookback)),
    impulseAtrMult:   num(b.impulseAtrMult, D.impulseAtrMult),
    consolBars:       Math.round(num(b.consolBars, D.consolBars)),
    consolMaxAtr:     num(b.consolMaxAtr, D.consolMaxAtr),
    vaDepth:          Math.min(Math.max(num(b.vaDepth, D.vaDepth), 0.05), 0.5),
    entryTimeout:     Math.round(num(b.entryTimeout, D.entryTimeout)),
    stopAtrBuffer:    num(b.stopAtrBuffer, D.stopAtrBuffer),
    requireDivergence: b.requireDivergence === undefined ? D.requireDivergence : !!b.requireDivergence,
    divergenceSource: b.divergenceSource === 'rsi' ? 'rsi' : 'wavetrend',
    nPositions:       Math.min(Math.max(Math.round(num(b.nPositions, D.nPositions)), 1), 10),
    maxHoldBarsM15:   Math.round(num(b.maxHoldBarsM15, D.maxHoldBarsM15)),
    tpR:              num(b.tpR, D.tpR),
    mmMult:           num(b.mmMult, D.mmMult),
    ladderR:          num(b.ladderR, D.ladderR),
    trailAtrMult:     num(b.trailAtrMult, D.trailAtrMult),
    trailStartR:      num(b.trailStartR, D.trailStartR),
    oosFrac:          Math.min(Math.max(num(b.oosFrac, D.oosFrac), 0.1), 0.6),
  };
}

app.post('/api/max-copier/run', express.json({ limit: '256kb' }), (req, res) => {
  const b = req.body ?? {};
  const opts = _parseMaxCopierOpts(b);

  const pair = b.pair ? String(b.pair).toLowerCase() : '';
  const instruments = pair && MAXCOPIER_INSTRUMENTS.includes(pair)
    ? [pair] : MAXCOPIER_INSTRUMENTS;

  const jobId     = `mc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleMaxCopierJobs();
  maxCopierJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, pooled, log } = await runMaxCopierSuite(opts, instruments);
      if (!results.length) {
        maxCopierJobs.set(jobId, { status: 'error', error: 'No results generated (no M1 data reachable?)', log, startedAt });
        return;
      }
      maxCopierJobs.set(jobId, { status: 'done', result: { results, pooled, log, opts, exitModes: MAXCOPIER_EXIT_MODES }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[max-copier/run]', msg, e?.stack ?? '');
      maxCopierJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/max-copier/status/:jobId', (req, res) => {
  const job = maxCopierJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// Chart-replay trace for ONE instrument over a window (shares the job Map + the
// /status endpoint above — the client knows whether it asked for a suite or trace).
app.post('/api/max-copier/trace', express.json({ limit: '256kb' }), (req, res) => {
  const b = req.body ?? {};
  const pair = String(b.pair || '').toLowerCase();
  if (!MAXCOPIER_INSTRUMENTS.includes(pair)) {
    return res.status(400).json({ ok: false, error: `pair must be one of the 26 instruments (got "${pair}")` });
  }
  const opts = _parseMaxCopierOpts(b);
  const mode = MAXCOPIER_EXIT_MODES.includes(b.mode) ? b.mode : 'fixed_r';
  const window = { fromDate: b.fromDate || '', toDate: b.toDate || '', mode };

  const jobId = `mct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleMaxCopierJobs();
  maxCopierJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const trace = await traceMaxCopierPair(pair, opts, window);
      if (trace.error) { maxCopierJobs.set(jobId, { status: 'error', error: trace.error, startedAt }); return; }
      maxCopierJobs.set(jobId, { status: 'done', result: { trace }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'trace error';
      console.error('[max-copier/trace]', msg, e?.stack ?? '');
      maxCopierJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

// ── Strategy Lab — the spec-driven gauntlet backtester ───────────────────────
// Runs the 12 famous retail strategies (+ buy&hold benchmark + tsmom incumbent)
// as SPECS through one honest code path: close-only signals, costs on turnover,
// one shared chronological split date, deflated Sharpe across every variant
// tried. Pure engine js/strategyLabEngine.js; data fetched here via OANDA D1.
// Same async-job pattern as vol-backtest-v2.
const LAB_DEFAULT_UNIVERSE = [
  'EUR_USD', 'GBP_USD', 'USD_JPY', 'AUD_USD', 'USD_CAD', 'USD_CHF', 'NZD_USD',
  'XAU_USD', 'NAS100_USD', 'SPX500_USD',
];
const LAB_ALLOWED_INSTRUMENTS = new Set([
  ...LAB_DEFAULT_UNIVERSE,
  'EUR_GBP', 'EUR_JPY', 'GBP_JPY', 'AUD_JPY', 'EUR_AUD', 'EUR_CHF', 'AUD_NZD',
  'XAG_USD', 'US30_USD', 'DE30_EUR', 'UK100_GBP', 'JP225_USD', 'BCO_USD', 'WTICO_USD',
]);
const _labJobs = new Map();
function _purgeStaleLabJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of _labJobs) if (job.startedAt < cutoff) _labJobs.delete(id);
}

app.post('/api/strategy-lab/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data (runs on Railway)' });
  }
  const b = req.body ?? {};
  const universe = (Array.isArray(b.universe) && b.universe.length ? b.universe : LAB_DEFAULT_UNIVERSE)
    .map(s => String(s).toUpperCase().trim())
    .filter(s => LAB_ALLOWED_INSTRUMENTS.has(s))
    .slice(0, 20);
  if (!universe.length) return res.status(400).json({ ok: false, error: 'no valid instruments in universe' });
  const opts = {
    direction: b.direction === 'longshort' ? 'longshort' : 'longflat',
    costBp: Math.min(Math.max(Number(b.costBp) || 2, 0), 50),
    oosFrac: Math.min(Math.max(Number(b.oosFrac) || 0.3, 0.1), 0.6),
    sweep: b.sweep !== false,
  };
  const specs = Array.isArray(b.signals) && b.signals.length
    ? _GAUNTLET_SPECS.filter(s => s.benchmark || b.signals.includes(s.signal))
    : _GAUNTLET_SPECS;

  const jobId = `lab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleLabJobs();
  _labJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const markets = [], skipped = [];
      for (const sym of universe) {
        try {
          const bars = await _btFetchD1(sym, 5000);
          if (bars && bars.length >= 400) markets.push({ symbol: sym, bars });
          else skipped.push(`${sym} (${bars?.length ?? 0} bars)`);
        } catch (e) { skipped.push(`${sym} (${e.message})`); }
      }
      if (markets.length < 2) {
        _labJobs.set(jobId, { status: 'error', error: `only ${markets.length} markets fetched`, log: skipped, startedAt });
        return;
      }
      const result = _runStrategyGauntlet(markets, specs, opts);
      result.skipped = skipped;
      _labJobs.set(jobId, { status: 'done', result, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[strategy-lab/run]', msg, e?.stack ?? '');
      _labJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/strategy-lab/status/:jobId', (req, res) => {
  const job = _labJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', result: job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// The spec catalogue (for the page's strategy picker — no data fetch needed).
app.get('/api/strategy-lab/specs', (_req, res) => {
  res.json({
    ok: true,
    universeDefault: LAB_DEFAULT_UNIVERSE,
    universeAllowed: [...LAB_ALLOWED_INSTRUMENTS],
    specs: _GAUNTLET_SPECS.map(s => ({
      name: s.name, signal: s.signal, benchmark: !!s.benchmark,
      defaults: _LAB_SIGNALS[s.signal].defaults, sweep: _LAB_SIGNALS[s.signal].sweep,
    })),
  });
});
}

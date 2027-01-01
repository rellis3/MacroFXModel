// js/cogV2HistoricalRoutes.js: the COG v2 historical run. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountCogV2Historical() where the code stood.
import { COG_DATA_DEFAULTS as COG_DATA_DEFAULTS_CFG, COG_EXECUTION, COG_INTRADAY_SCHEDULE, COG_RISK_SCORE, COG_RISK_TIERS, COG_STOP_MODELS, COG_THRESHOLD1_SCORE } from './cogConfig.js';
import { COG_V2_CONFIDENCE, COG_V2_ENTRY_DEADLINE_MINUTE, COG_V2_IMPULSE_PARAMS, COG_V2_MIN_SETUP_PERSIST_BARS, COG_V2_NY_OPEN_MINUTE, COG_V2_RISK_NOTE, COG_V2_SETUP_HYSTERESIS, COG_V2_SETUP_NOTE, COG_V2_SLOW_SMOOTH, COG_V2_TRIGGER_SCORE, COG_V2_TRIGGER_WINDOW } from './cogV2Config.js';
import { monteCarloBootstrap as cogMonteCarloBootstrap, outOfSampleSplit as cogOutOfSampleSplit, walkForwardStability as cogWalkForwardStability, computePerformanceReport as computeCogPerformanceReport } from './nasdaqPerformance.js';
import { computeExitScore } from './cogExitEngine.js';
import express from 'express';
import fs from 'fs';
import { generateSyntheticIntradayCogDataset } from './cogDataSources.js';
import { instrument } from './instrumentRegistry.js';
import { loadHistoricalCogDataset } from './cogHistoricalDataLoader.js';
import path from 'path';
import { runV2Backtest } from './cogStateEngine.js';
import { winRate } from './metricsCore.js';

export function mountCogV2Historical(app, { COG_V2_DATA_DIR, _capInfinity, _computeMAEMFE, _confBuckets, _dailyEquitySeriesFromEvent, _matchConfToTrades, _purgeStaleCogV2Jobs, _tradesWithDayIndex, _v2GateHitRateSummary, cogV2Jobs }) {
// ── /api/cog-v2/run-historical ────────────────────────────────────────────────
// Exactly the same async-job pattern as /api/cog-v2/run but uses
// loadHistoricalCogDataset (OANDA M5 + FRED/Yahoo macro) instead of
// generateSyntheticIntradayCogDataset. Reuses cogV2Jobs and the existing
// /api/cog-v2/status/:jobId poller — same jobId namespace, one map.
//
// Required env vars: OANDA_KEY (loaded from process.env — NEVER logged here).
// Optional: OANDA_ENV ('live' | 'practice', default 'live').
app.post('/api/cog-v2/run-historical', express.json({ limit: '1mb' }), (req, res) => {
  const oandaKey = process.env.OANDA_KEY;
  if (!oandaKey) {
    return res.status(400).json({ ok: false, error: 'OANDA_KEY not set — set it in server environment variables' });
  }

  const body = req.body || {};
  const start = body.start || COG_DATA_DEFAULTS_CFG.backtestStart;
  const end = body.end || undefined;
  const instrument = body.instrument || 'NAS100_USD';
  const oandaEnv = process.env.OANDA_ENV || 'live';
  const accountEquity = Number.isFinite(+body.accountEquity) ? +body.accountEquity : 100000;
  const instrumentKey = body.instrumentKey || undefined;
  const stopModelId = body.stopModelId || undefined;
  const requestedTier = body.requestedTier || undefined;

  const jobId = `cogv2hist_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();

  _purgeStaleCogV2Jobs();
  cogV2Jobs.set(jobId, { status: 'running', startedAt, phase: `Fetching OANDA M5 candles for ${instrument} [${start} → ${end || 'today'}]…` });

  (async () => {
    try {
      const dataset = await loadHistoricalCogDataset({
        start, end, instrument,
        oandaKey,      // from process.env — never logged
        oandaEnv,
        onProgress: p => {
          const job = cogV2Jobs.get(jobId);
          if (job) job.phase = p.phase || 'Loading historical data…';
        },
      });

      cogV2Jobs.get(jobId).phase = 'Running V2 persistent state engine on real data…';
      const result = runV2Backtest(dataset, { accountEquity, instrumentKey, stopModelId, requestedTier });

      cogV2Jobs.get(jobId).phase = 'Computing performance, MAE/MFE and confidence calibration…';
      const daily = _dailyEquitySeriesFromEvent(result);
      const dayIndexByDate = new Map(daily.dates.map((d, i) => [d, i]));
      const reportTrades = _tradesWithDayIndex(result.trades, dayIndexByDate);
      const performance = computeCogPerformanceReport({ dates: daily.dates, equityCurve: daily.equity, trades: reportTrades });
      const monteCarlo = cogMonteCarloBootstrap(reportTrades);
      const walkForward = cogWalkForwardStability({ dates: daily.dates, equityCurve: daily.equity, trades: reportTrades });
      const outOfSample = cogOutOfSampleSplit({ dates: daily.dates, equityCurve: daily.equity, trades: reportTrades });
      const gateHitRates = _v2GateHitRateSummary(result);

      // Extended historical-only metrics
      const tradesWithConf = _matchConfToTrades(result.trades, result.journal);
      const maeMfe = _computeMAEMFE(result.trades, dataset.ohlc);
      const tradesEnriched = result.trades.map((t, idx) => ({
        ...t,
        confScore: tradesWithConf[idx].confScore,
        mae: maeMfe[idx].mae,
        mfe: maeMfe[idx].mfe,
      }));

      const longCount  = result.trades.filter(t => t.direction === 'LONG').length;
      const shortCount = result.trades.filter(t => t.direction === 'SHORT').length;
      const completedTrades = result.trades.filter(t => Number.isFinite(t.pnlR));
      const winners = completedTrades.filter(t => t.pnlR > 0);
      const losers  = completedTrades.filter(t => t.pnlR <= 0);

      const payload = _capInfinity({
        runAt: new Date().toISOString(),
        synthetic: false,
        dataSource: 'historical_oanda',
        engine: 'v2',
        instrument,
        dateRange: dataset.dateRange,
        options: { accountEquity, instrumentKey: instrumentKey || 'primary', stopModelId: stopModelId || COG_EXECUTION.defaultStopModel, requestedTier: requestedTier || COG_EXECUTION.defaultTier },
        gate1bCoverage: dataset.gate1bCoverage,
        fetchSummary: dataset.fetchSummary,
        intradayBarCount: result.dates.length,
        tradingDayCount: dataset.daily.dates.length,
        trades: tradesEnriched,
        equityCurve: daily.dates.map((d, i) => ({ date: d, equity: daily.equity[i], equityDollars: daily.equityDollars[i] })),
        journal: result.journal,
        performance, monteCarlo, walkForward, outOfSample, gateHitRates,
        dirAgreement: result.dirAgreement,
        historicalMetrics: {
          tradeCount: result.trades.length,
          longCount, shortCount,
          completedCount: completedTrades.length,
          winnerCount: winners.length,
          loserCount:  losers.length,
          winRate:     completedTrades.length ? winners.length / completedTrades.length : null,
          avgWinR:     winners.length ? winners.reduce((s, t) => s + t.pnlR, 0) / winners.length : null,
          avgLossR:    losers.length  ? losers.reduce((s, t) => s + t.pnlR, 0)  / losers.length  : null,
          expectancy:  completedTrades.length ? completedTrades.reduce((s, t) => s + t.pnlR, 0) / completedTrades.length : null,
          avgMAE:      maeMfe.filter(m => m.mae != null).length ? maeMfe.filter(m => m.mae != null).reduce((s, m) => s + m.mae, 0) / maeMfe.filter(m => m.mae != null).length : null,
          avgMFE:      maeMfe.filter(m => m.mfe != null).length ? maeMfe.filter(m => m.mfe != null).reduce((s, m) => s + m.mfe, 0) / maeMfe.filter(m => m.mfe != null).length : null,
          confBuckets: _confBuckets(tradesWithConf),
        },
      });

      if (!fs.existsSync(COG_V2_DATA_DIR)) fs.mkdirSync(COG_V2_DATA_DIR, { recursive: true });
      const ts = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 15);
      const outFile = path.join(COG_V2_DATA_DIR, `cog_v2_hist_${ts}.json`);
      fs.writeFileSync(outFile, JSON.stringify(payload, null, 0) + '\n');

      cogV2Jobs.set(jobId, { status: 'done', startedAt, result: { ok: true, data: payload, file: path.basename(outFile) } });
      console.log(`[cog-v2/hist] job ${jobId} done (${Math.round((Date.now() - startedAt) / 1000)}s) — ${payload.trades.length} trades, ${payload.tradingDayCount} trading days`);
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown error in historical backtest';
      console.error('[cog-v2/run-historical]', msg, e?.stack ?? '');
      cogV2Jobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

// Same "no black boxes" discipline as /api/cog-threshold/config: every
// threshold/weight the V2 UI renders must trace back to either V1's
// cogConfig.js (Setup/Risk gates reuse that math unmodified) or
// cogV2Config.js (the Trigger Gate's own new constants).
app.get('/api/cog-v2/config', (_req, res) => {
  res.json({
    ok: true,
    setup: { score: COG_THRESHOLD1_SCORE, hysteresis: COG_V2_SETUP_HYSTERESIS, slowSmooth: COG_V2_SLOW_SMOOTH, note: COG_V2_SETUP_NOTE },
    risk: { score: COG_RISK_SCORE, riskTiers: COG_RISK_TIERS, stopModels: COG_STOP_MODELS, note: COG_V2_RISK_NOTE },
    trigger: { score: COG_V2_TRIGGER_SCORE, window: COG_V2_TRIGGER_WINDOW, impulseParams: COG_V2_IMPULSE_PARAMS, nyOpenMinute: COG_V2_NY_OPEN_MINUTE, entryDeadlineMinute: COG_V2_ENTRY_DEADLINE_MINUTE },
    confidence: COG_V2_CONFIDENCE,
    minSetupPersistBars: COG_V2_MIN_SETUP_PERSIST_BARS,
    execution: COG_EXECUTION,
    dataDefaults: COG_DATA_DEFAULTS_CFG,
    intradaySchedule: COG_INTRADAY_SCHEDULE,
  });
});

// Live snapshot: same Phase-1 convention as /api/cog-threshold/live — a
// synthetic intraday dataset generated through TODAY (end defaults to now
// inside generateSyntheticIntradayCogDataset -> generateSyntheticCogDataset),
// reporting the last bar's already-client-shaped gate snapshots
// (setupSnapshots/riskSnapshots/triggerSnapshots — built once by
// cogStateEngine.js, never re-derived here) plus whatever trade is open.
// A trade still open at the dataset's last bar always closes the backtest
// loop with reason END_OF_HISTORY_OPEN (see cogStateEngine.js) — detected
// and re-reported as the live open trade exactly like the V1 endpoint does.
app.get('/api/cog-v2/live', (req, res) => {
  try {
    const seed = Number.isFinite(+req.query.seed) ? +req.query.seed : 42;
    const accountEquity = Number.isFinite(+req.query.accountEquity) ? +req.query.accountEquity : 100000;
    const instrumentKey = req.query.instrumentKey || undefined;
    const stopModelId = req.query.stopModelId || undefined;
    const requestedTier = req.query.requestedTier || undefined;
    const lookbackBars = Number.isFinite(+req.query.lookbackBars) ? +req.query.lookbackBars : 300;
    // Unlike /run (a real backtest, full history from COG_DATA_DEFAULTS_CFG.
    // backtestStart is the point), this route only needs enough bars to warm
    // up the longest rolling window any V2 gate uses — Risk's 252-trading-day
    // percentile/correlation lookbacks (cogConfig.js COG_RISK_SCORE) are the
    // longest. ~545 calendar days (~1.5y) clears that with margin while
    // keeping per-bar intraday generation fast enough for a live monitor that
    // re-hits this on every page load and 60s auto-refresh tick; full history
    // back to 2014 here would mean generating a decade+ of 5-minute bars on
    // every single poll.
    const defaultStart = new Date(Date.now() - 545 * 86_400_000).toISOString().slice(0, 10);
    const start = req.query.start || defaultStart;

    const dataset = generateSyntheticIntradayCogDataset({ start, seed });
    const result = runV2Backtest(dataset, { accountEquity, instrumentKey, stopModelId, requestedTier });

    const lastIndex = result.dates.length - 1;
    const lastTrade = result.trades[result.trades.length - 1] || null;
    const isOpenNow = !!lastTrade && lastTrade.reason === 'END_OF_HISTORY_OPEN';
    const closedTrades = isOpenNow ? result.trades.slice(0, -1) : result.trades;

    let openTrade = null;
    if (isOpenNow) {
      const entryDayIdx = lastTrade.entryDayIdx;
      const lastDayIdx = result.dayIndexForBar[lastIndex];
      const liveExit = computeExitScore(
        { gate1: result.threshold1Series[lastTrade.entryIndex], gate1B: result.threshold1Series[lastTrade.entryIndex], gate2: result.gate2Series[entryDayIdx], gate3: result.gate3Series[entryDayIdx] },
        { gate1: result.threshold1Series[lastIndex], gate1B: result.threshold1Series[lastIndex], gate2: result.gate2Series[lastDayIdx], gate3: result.gate3Series[lastDayIdx] },
        lastTrade.direction
      );
      openTrade = { ...lastTrade, liveExit };
    }

    const startIdx = Math.max(0, result.journal.length ? result.journal.findIndex(j => j.index >= lastIndex - lookbackBars) : -1);
    const recentJournal = startIdx === -1 ? [] : result.journal.slice(startIdx);

    const payload = _capInfinity({
      asOf: result.dates[lastIndex],
      asOfTime: result.minuteOfDay[lastIndex],
      synthetic: true,
      options: { seed, accountEquity, instrumentKey: instrumentKey || 'primary', stopModelId: stopModelId || COG_EXECUTION.defaultStopModel, requestedTier: requestedTier || COG_EXECUTION.defaultTier },
      setup: result.setupSnapshots[lastIndex],
      risk: result.riskSnapshots[lastIndex],
      trigger: result.triggerSnapshots[lastIndex],
      openTrade,
      recentTrades: closedTrades.slice(-20).reverse(),
      journal: recentJournal,
      equity: { multiple: result.equityCurve[lastIndex], dollars: result.equityCurveDollars[lastIndex] },
    });

    res.json({ ok: true, data: payload });
  } catch (e) {
    console.error('[cog-v2/live]', e?.message ?? e, e?.stack ?? '');
    res.status(500).json({ ok: false, error: e?.message || 'Unknown engine error' });
  }
});
}

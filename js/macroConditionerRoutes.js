// js/macroConditionerRoutes.js: the macro-conditioner study: does the risk regime add to day character beyond σ. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountMacroConditioner() where the code stood.
import { WEEKLY_INSTRUMENTS as WBT_INSTRUMENTS } from './weeklyVolBacktestEngine.js';
import { MACRO_FRED_SERIES as _MACRO_FRED_SERIES, macroContextByDate as _macroContextByDate } from './macroCore.js';
import { analyzePair as _mcondAnalyzePair, summarizeRows as _mcondSummarize, verdict as _mcondVerdict } from './macroConditionerEngine.js';
import { volSigmaSeries as _volSigmaSeries } from './forecastCore.js';
import { buildLondonDaily } from './volEstimatorAB.js';
import express from 'express';

export function mountMacroConditioner(app, { _intradayForAB, fetchFredSeries }) {
// ── Macro-Conditioner — does the risk regime add to day-character BEYOND σ? ───
//    The honest question, NOT "fade here": holding forecast σ fixed (tercile
//    bucket), does macroCore's VIX+HY risk regime still move the day's character
//    (expansion rate / day-efficiency)? Flat within a bucket ⇒ REDUNDANT with σ
//    (the expected null); separates ⇒ a real INCREMENTAL state signal. Async job
//    over FX majors; pools rows for the pooled-FX verdict. FRED VIX+HY joined by
//    London date via macroContextByDate (publication-lag honest, frozen thresholds).
const macroCondJobs = new Map();
const _MCOND_MAJORS = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'USDJPY'];
app.post('/api/macro-conditioner/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
  if (!process.env.FRED_KEY)  return res.status(500).json({ ok: false, error: 'FRED_KEY not set' });
  const { pair = '', isFrac, minSpread, minN } = req.body || {};
  let insts = WBT_INSTRUMENTS.filter(i => _MCOND_MAJORS.includes(i.name));
  if (pair) insts = insts.filter(i => i.name === pair.toUpperCase());
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `mcond_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of macroCondJobs) if (j.startedAt < Date.now() - 60 * 60_000) macroCondJobs.delete(id);
  macroCondJobs.set(jobId, { status: 'running', startedAt });
  const opts = {
    isFrac:    Number.isFinite(+isFrac)    ? +isFrac    : 0.5,
    minSpread: Number.isFinite(+minSpread) ? +minSpread : 0.05,
    minN:      Number.isFinite(+minN)      ? +minN      : 30,
    assetClass: 'fx',
  };
  (async () => {
    const perPair = {}, log = [];
    try {
      // 1) FRED VIX + HY → macroCore fredHistory shape ({ vix:[{date,value}…asc], hy:[…] })
      //    Both are DAILY business-day series since 2010 (~4000 obs expected). A short
      //    response (partial FRED read) truncates the regime window and silently biases
      //    the whole test, so fetch with a size-sanity retry and LOG each series' span.
      const fromDate = '2010-01-01';
      const _fetchFredSane = async (sid, minObs) => {
        let m = await fetchFredSeries(sid, fromDate, process.env.FRED_KEY);
        if (m.size < minObs) {                            // suspiciously short → one retry
          log.push(`FRED ${sid}: only ${m.size} obs (<${minObs}) — retrying once`);
          try { const m2 = await fetchFredSeries(sid, fromDate, process.env.FRED_KEY); if (m2.size > m.size) m = m2; } catch { /* keep first */ }
        }
        return m;
      };
      const vixMap = await _fetchFredSane(_MACRO_FRED_SERIES.vix, 1500);
      const hyMap  = await _fetchFredSane(_MACRO_FRED_SERIES.hy,  1500);
      const toArr = m => [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([date, value]) => ({ date, value }));
      const fredHistory = { vix: toArr(vixMap), hy: toArr(hyMap) };
      const span = a => a.length ? `${a[0].date}→${a[a.length - 1].date}` : 'none';
      log.push(`FRED vix: ${fredHistory.vix.length} obs (${span(fredHistory.vix)}) · hy: ${fredHistory.hy.length} obs (${span(fredHistory.hy)})`);
      if (fredHistory.hy.length < 1500 || fredHistory.vix.length < 1500)
        log.push('⚠ short FRED series — regime window is truncated; verdict may read INSUFFICIENT_COVERAGE (a broken join, not a null).');
      // 2) regime map — market-wide (VIX+HY), so compute ONCE and reuse for every pair.
      const ctxByDate = _macroContextByDate('EURUSD', fredHistory, { to: Date.now() });
      const regimeByDate = {};
      for (const [d, v] of Object.entries(ctxByDate)) regimeByDate[d] = v.macro.regime;
      const regDates = Object.keys(regimeByDate).sort();
      const nOff = Object.values(regimeByDate).filter(r => r === 'RISK_OFF').length;
      log.push(`regime days ${regDates.length} (${regDates[0] || '—'}→${regDates[regDates.length - 1] || '—'}) · risk-off ${nOff}`);
      // 3) per pair: London-daily + causal σ + join regime → σ-controlled conditional
      const pooledRows = [];
      for (const cfg of insts) {
        try {
          const { bars, src } = await _intradayForAB(cfg);
          const daily = buildLondonDaily(bars);
          if (daily.length < 150) { log.push(`${cfg.name}: only ${daily.length} daily bars`); continue; }
          const sig = _volSigmaSeries(daily, 'fx');
          const series = {
            date:  daily.map(d => d.date),  open: daily.map(d => d.open),
            high:  daily.map(d => d.high),  low:  daily.map(d => d.low),
            close: daily.map(d => d.close), sigma: Array.from(sig),
          };
          const r = _mcondAnalyzePair(series, regimeByDate, opts);
          if (r.insufficient) { log.push(`${cfg.name}: insufficient (${r.nDays}d regime-covered)`); continue; }
          pooledRows.push(...r._rows); delete r._rows;      // pool, then strip from wire payload
          r.src = src; perPair[cfg.name] = r;
          const cov = r.coverage;
          log.push(`${cfg.name}: ${r.nDays}d covered / ${cov.priceDays}d price (${Math.round(cov.coveredFrac * 100)}%, ${cov.firstRegimeDate}→${cov.lastRegimeDate}) · ${r.verdict.label} (${r.verdict.bucketsAgreeing}/${r.verdict.bucketsEvaluable} agree/eval) · src ${src}`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perPair);
      if (!names.length) { macroCondJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      const pooledSummary = _mcondSummarize(pooledRows);
      const pooledDates = pooledRows.map(r => r.date).sort();
      const pooledCoverage = { regimeDays: pooledRows.length, firstRegimeDate: pooledDates[0] || null, lastRegimeDate: pooledDates[pooledDates.length - 1] || null };
      const pooled = { nDays: pooledRows.length, summary: pooledSummary, verdict: _mcondVerdict(pooledSummary, opts), coverage: pooledCoverage };
      log.push(`POOLED FX: ${pooledRows.length}d · ${pooled.verdict.label} (${pooled.verdict.bucketsAgreeing}/${pooled.verdict.bucketsEvaluable} σ-buckets agree/evaluable)`);
      macroCondJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, perPair, pooled, pairs: names, log } });
    } catch (e) { macroCondJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/macro-conditioner/status/:jobId', (req, res) => {
  const job = macroCondJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});
}

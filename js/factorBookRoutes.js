// js/factorBookRoutes.js: the multi-factor book, the trend plus yield-spread factor blend, trend-following v2 sizing, the momentum-reversion blend and the credit to risk-vol lead-lag study. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountFactorBook() where the code stood.
import { DEFAULTS as _TREND_DEFAULTS, buildPortfolioReturns as _trendBuildPortfolio, portfolioReturnsByDate as _trendReturnsByDate } from './trendFollowEngine.js';
import { alignByDate as _alignByDate, runCreditLeadLag as _runCreditLeadLag } from './creditLeadLagEngine.js';
import { blendStreams as _blendStreams } from './streamBlend.js';
import { fetchD1 as _btFetchD1 } from './volBacktestEngine.js';
import { alignSeries as _carryAlignSeries, runCarryBasket } from './carryEngine.js';
import { combineFactors as _combineFactors } from './multiFactorEngine.js';
import { runTrendAB as _runTrendAB } from './trendFollowV2Engine.js';
import express from 'express';
import { getPerLineBook } from './forecastAnalyserStore.js';
import { instrument } from './instrumentRegistry.js';
import { runFullYieldSpread } from './yieldSpreadEngine.js';
import { runVolForecast } from './volForecastScheduler.js';

export function mountFactorBook(app, { CACHE_MAX_PARAM, CARRY_FUNDING_FRED, CARRY_UNIVERSE, _TREND_UNIVERSE, capMap, fetchFredSeries, fetchOandaD1Range }) {
// ── Multi-Factor Book: combine the replicated factors into one diversified book ─
// Runs the trend-following basket AND the FX-carry factor, takes each engine's
// costed daily return stream, and blends them with multiFactorEngine (equal-risk,
// vol-targeted, no-lookahead). The point is the diversification: trend pays in
// crises, carry bleeds in them, so the blend's Sharpe should beat either leg IF
// both legs are alive. Honest by construction — a dead leg drags the blend and the
// read says so. VRP (vix-vol-carry) is a Python-only backtest and is NOT wired in
// yet; the engine is factor-agnostic, so it's a one-leg addition once exposed in JS.
// Same async-job pattern as /api/trend-ema-ab/run. Needs OANDA_KEY + FRED_KEY.
const mfJobs = new Map();
function _purgeStaleMfJobs() { const cut = Date.now() - 60 * 60_000; for (const [id, j] of mfJobs) if (j.startedAt < cut) mfJobs.delete(id); }

app.post('/api/multi-factor/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ ok: false, error: 'OANDA_KEY not configured (runs on Railway)' });
  if (!process.env.FRED_KEY)  return res.status(503).json({ ok: false, error: 'FRED_KEY not configured (needed for carry interbank rates)' });
  const b = req.body ?? {};
  const num = (v, lo, hi, d) => { const x = +v; return Number.isFinite(x) ? Math.min(Math.max(x, lo), hi) : d; };
  const volTargetPort = num(b.volTargetPort, 0.02, 0.40, 0.10);
  const costBp = num(b.costBp, 0, 50, 2);

  const jobId = `mf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleMfJobs();
  mfJobs.set(jobId, { status: 'running', startedAt, step: 'starting', legsTotal: 2, legsDone: 0 });
  const bump = (patch) => { const j = mfJobs.get(jobId); if (j) mfJobs.set(jobId, { ...j, ...patch }); };

  (async () => {
    try {
      const factors = [];
      const legs = {};

      // ── Leg 1: Trend-following basket ────────────────────────────────────────
      bump({ step: 'fetching trend universe' });
      const trendPrices = {};
      const trendSkipped = [];
      for (const sym of _TREND_UNIVERSE) {
        try {
          const bars = await _btFetchD1(sym, 5000);
          if (bars && bars.length >= 300) trendPrices[sym] = bars.map(x => ({ t: x.date, v: x.close })).filter(p => Number.isFinite(p.v) && p.v > 0);
          else trendSkipped.push(`${sym} (${bars?.length ?? 0} bars)`);
        } catch (e) { trendSkipped.push(`${sym} (${e.message})`); }
      }
      // Inner-join on the common trading calendar so the trend stream carries real dates
      // (the basket engine index-aligns; date-aligning here removes that ambiguity before blending).
      const tAlign = _carryAlignSeries(trendPrices);
      const tMarkets = tAlign.ccys.map(sym => ({ symbol: sym, closes: tAlign.cols[sym] }));
      if (tMarkets.length >= 3 && tAlign.dates.length >= 300) {
        const pr = _trendBuildPortfolio(tMarkets, { ..._TREND_DEFAULTS, volTargetPort, costBp });
        if (pr.ok) {
          factors.push({ name: 'Trend', dates: tAlign.dates.slice(-pr.scaled.length), dailyRet: pr.scaled });
          legs.trend = { ok: true, markets: tMarkets.map(m => m.symbol), skipped: trendSkipped, bars: pr.scaled.length, first: tAlign.dates[tAlign.dates.length - pr.scaled.length], last: tAlign.dates[tAlign.dates.length - 1] };
        } else legs.trend = { ok: false, error: pr.error, skipped: trendSkipped };
      } else legs.trend = { ok: false, error: `only ${tMarkets.length} trend markets / ${tAlign.dates.length} common dates`, skipped: trendSkipped };
      bump({ legsDone: 1, step: 'fetching carry universe' });

      // ── Leg 2: FX-carry factor ───────────────────────────────────────────────
      const from = '2005-01-01';
      const priceByCcy = {}, rateByCcy = {};
      try { rateByCcy.USD = await fetchFredSeries(CARRY_FUNDING_FRED, from, process.env.FRED_KEY); } catch (e) { legs.carry = { ok: false, error: `USD funding rate: ${e.message}` }; }
      if (rateByCcy.USD) {
        await Promise.all(CARRY_UNIVERSE.map(async u => {
          try {
            const bars = await fetchOandaD1Range(u.inst, from);
            priceByCcy[u.ccy] = bars.map(x => ({ t: x.date, v: u.invert ? 1 / x.close : x.close })).filter(p => Number.isFinite(p.v) && p.v > 0);
          } catch { /* skip this ccy */ }
          try { const rm = await fetchFredSeries(u.fred, from, process.env.FRED_KEY); if (rm.size) rateByCcy[u.ccy] = rm; } catch { /* skip */ }
        }));
        const carry = runCarryBasket(priceByCcy, rateByCcy, { targetVol: volTargetPort, costBps: costBp, returnDaily: true });
        if (!carry.error && carry.daily && carry.daily.dates.length >= 300) {
          factors.push({ name: 'Carry', dates: carry.daily.dates, dailyRet: carry.daily.ret });
          legs.carry = { ok: true, ccys: carry.ccys, bars: carry.daily.dates.length, first: carry.first, last: carry.last, standalone: carry.all };
        } else legs.carry = { ok: false, error: carry.error || 'carry produced no daily series' };
      }
      bump({ legsDone: 2, step: 'blending' });

      if (factors.length < 2) { mfJobs.set(jobId, { status: 'error', startedAt, error: `need ≥2 live factors to blend; got ${factors.length}`, legs }); return; }

      const book = _combineFactors(factors, { volTargetPort });
      mfJobs.set(jobId, { status: 'done', startedAt, result: {
        params: { volTargetPort, costBp },
        legs,
        book,
        note: 'Each leg is already costed by its own engine. The blend adds only slow factor-weight turnover. VRP (vix-vol-carry) is Python-only and not yet a leg. OANDA/FRED data; interbank carry is an upper bound (retail swap haircut applies — see /api/fx-carry).',
      } });
    } catch (e) {
      const msg = e?.message || String(e);
      console.error('[multi-factor/run]', msg, e?.stack ?? '');
      mfJobs.set(jobId, { status: 'error', startedAt, error: msg });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/multi-factor/status/:jobId', (req, res) => {
  const job = mfJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000), step: job.step, legsDone: job.legsDone, legsTotal: job.legsTotal });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, legs: job.legs });
});

// ── /api/factor-blend — Trend + YIELD-SPREAD book (the two vetted-here sleeves) ─
// Same blending machinery as /api/multi-factor, but Leg 2 is the validated
// yield-spread mean-reversion (standalone OOS ~1.1) instead of the FX-carry factor
// (which tested dead here). Trend pays in trends, yield-spread fades rate
// dislocations — near-uncorrelated, so the blend should beat either leg IF both are
// alive. The yield-spread leg uses its FLAT-sized daily stream (the validated honest
// series; z-tier sizing is backwards) at the robust config (|z|≥2.0, 90d window,
// orient-on, pub lags). Each leg is already costed by its own engine. Railway only.
const fbJobs = new Map();
function _purgeStaleFbJobs() { const cut = Date.now() - 60 * 60_000; for (const [id, j] of fbJobs) if (j.startedAt < cut) fbJobs.delete(id); }
app.post('/api/factor-blend/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ ok: false, error: 'OANDA_KEY not configured (runs on Railway)' });
  if (!process.env.FRED_KEY)  return res.status(503).json({ ok: false, error: 'FRED_KEY not configured (needed for yield-spread rates)' });
  const b = req.body ?? {};
  const num = (v, lo, hi, d) => { const x = +v; return Number.isFinite(x) ? Math.min(Math.max(x, lo), hi) : d; };
  const volTargetPort = num(b.volTargetPort, 0.02, 0.40, 0.10);
  const costBp = num(b.costBp, 0, 50, 2);
  const jobId = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleFbJobs();
  fbJobs.set(jobId, { status: 'running', startedAt, step: 'starting', legsTotal: 2, legsDone: 0 });
  const bump = (patch) => { const j = fbJobs.get(jobId); if (j) fbJobs.set(jobId, { ...j, ...patch }); };
  res.json({ ok: true, jobId });

  (async () => {
    try {
      const factors = [];
      const legs = {};

      // ── Leg 1: Trend-following basket (identical to /api/multi-factor) ────────
      bump({ step: 'fetching trend universe' });
      const trendPrices = {}; const trendSkipped = [];
      for (const sym of _TREND_UNIVERSE) {
        try {
          const bars = await _btFetchD1(sym, 5000);
          if (bars && bars.length >= 300) trendPrices[sym] = bars.map(x => ({ t: x.date, v: x.close })).filter(p => Number.isFinite(p.v) && p.v > 0);
          else trendSkipped.push(`${sym} (${bars?.length ?? 0} bars)`);
        } catch (e) { trendSkipped.push(`${sym} (${e.message})`); }
      }
      const tAlign = _carryAlignSeries(trendPrices);
      const tMarkets = tAlign.ccys.map(sym => ({ symbol: sym, closes: tAlign.cols[sym] }));
      if (tMarkets.length >= 3 && tAlign.dates.length >= 300) {
        const pr = _trendBuildPortfolio(tMarkets, { ..._TREND_DEFAULTS, volTargetPort, costBp });
        if (pr.ok) {
          factors.push({ name: 'Trend', dates: tAlign.dates.slice(-pr.scaled.length), dailyRet: pr.scaled });
          legs.trend = { ok: true, markets: tMarkets.map(m => m.symbol), skipped: trendSkipped, bars: pr.scaled.length };
        } else legs.trend = { ok: false, error: pr.error, skipped: trendSkipped };
      } else legs.trend = { ok: false, error: `only ${tMarkets.length} trend markets / ${tAlign.dates.length} common dates`, skipped: trendSkipped };
      bump({ legsDone: 1, step: 'running yield-spread book' });

      // ── Leg 2: Yield-spread mean-reversion (flat-sized daily stream) ──────────
      try {
        const ys = await runFullYieldSpread({ returnDaily: true, zWindow: 90, entryThreshold: 2.0, zExit: 1.5, maxHoldDays: 20, pubLagUsDays: 2, pubLagForeignDays: 45, autoOrient: true });
        const d = ys?.combined?.daily;
        if (d && d.dates?.length >= 300) {
          factors.push({ name: 'YieldSpread', dates: d.dates, dailyRet: d.dailyReturns });
          legs.yieldSpread = { ok: true, bars: d.dates.length, first: d.dates[0], last: d.dates[d.dates.length - 1], standalone: ys.combined.portfolioSharpe, nTrades: ys.combined.nTrades };
        } else legs.yieldSpread = { ok: false, error: `yield-spread produced no daily series (${d?.dates?.length ?? 0} dates)` };
      } catch (e) { legs.yieldSpread = { ok: false, error: e.message }; }
      bump({ legsDone: 2, step: 'blending' });

      if (factors.length < 2) { fbJobs.set(jobId, { status: 'error', startedAt, error: `need ≥2 live factors to blend; got ${factors.length}`, legs }); return; }

      const book = _combineFactors(factors, { volTargetPort });
      fbJobs.set(jobId, { status: 'done', startedAt, result: {
        params: { volTargetPort, costBp }, legs, book,
        note: 'Trend + yield-spread. Each leg is already costed by its own engine. Yield-spread leg = FLAT-sized validated daily stream (|z|≥2.0/90d/orient-on/pub-lags). Overlap window = yield-spread M1 availability (~2015+). OANDA/FRED on Railway.',
      } });
    } catch (e) {
      console.error('[factor-blend/run]', e?.message, e?.stack ?? '');
      fbJobs.set(jobId, { status: 'error', startedAt, error: e?.message || String(e) });
    }
  })();
});
app.get('/api/factor-blend/status/:jobId', (req, res) => {
  const job = fbJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000), step: job.step, legsDone: job.legsDone, legsTotal: job.legsTotal });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, legs: job.legs });
});

// ── Trend-following v2: forecast-σ sizing A/B ────────────────────────────────
// Same universe/data as /api/trend/backtest, but runs BOTH sizing variants —
// v1 trailing 63d stdev vs the forecaster's σ (fx→Yang-Zhang, index→GARCH,
// commodity→HV20, the live forecaster's exact math via volSigmaSeries) — and
// judges them on the pre-registered criteria in js/trendFollowV2Engine.js.
// Read-only research; trades nothing, feeds no bot.
function _trendAssetClass(sym) {
  if (/^(XAU|XAG|XPT|XPD|BCO|WTICO|NATGAS|SOYBN|WHEAT|CORN|SUGAR)/.test(sym)) return 'commodity';
  if (/(100|30|40|225|500)_/.test(sym)) return 'index';
  return 'fx';
}
const _trendV2Cache = new Map();
app.get('/api/trend-v2/backtest', async (req, res) => {
  const costBp = req.query.costBp != null ? Number(req.query.costBp) : _TREND_DEFAULTS.costBp;
  const longShort = req.query.longShort !== '0';
  const volTargetPort = req.query.volTargetPort != null ? Number(req.query.volTargetPort) : _TREND_DEFAULTS.volTargetPort;
  const key = `${costBp}|${longShort}|${volTargetPort}`;
  try {
    const hit = _trendV2Cache.get(key);
    if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000 && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    if (!process.env.OANDA_KEY) return res.status(502).json({ ok: false, error: 'OANDA_KEY not configured' });
    const markets = [];
    const skipped = [];
    for (const sym of _TREND_UNIVERSE) {
      try {
        const bars = await _btFetchD1(sym, 5000);
        if (bars && bars.length >= 300) markets.push({ symbol: sym, bars, assetClass: _trendAssetClass(sym) });
        else skipped.push(`${sym} (${bars?.length ?? 0} bars)`);
      } catch (e) { skipped.push(`${sym} (${e.message})`); }
    }
    if (markets.length < 3) return res.status(502).json({ ok: false, error: `only ${markets.length} markets fetched`, skipped });
    const result = _runTrendAB(markets, { costBp, longShort, volTargetPort });
    result.universe = { requested: _TREND_UNIVERSE.length, used: markets.map(m => `${m.symbol}:${m.assetClass}`), skipped };
    if (result.ok) { _trendV2Cache.set(key, { at: Date.now(), data: result }); capMap(_trendV2Cache, CACHE_MAX_PARAM); }
    res.status(result.ok ? 200 : 502).json(result);
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Force re-compute (admin / manual trigger).
app.post('/api/vol-forecast/refresh', async (_req, res) => {
  res.json({ ok: true, status: 'running', message: 'Recompute triggered — poll /api/vol-forecast in ~30s' });
  runVolForecast().catch(e => console.error('[VOL-FORECAST] Manual refresh error:', e.message));
});

// ── /api/combine/mom-rev — momentum × reversion diversification blend ──────────
// The honest "risk is the edge" test: take two ALREADY-VALIDATED daily return
// streams — the diversified trend book (/api/trend, time-series momentum) and the
// per-line fade book (intraday mean-reversion, 33/33 pairs OOS) — and measure
// whether combining them yields a higher risk-adjusted return than either alone.
// It only does when their returns are lowly/negatively correlated (drawdowns don't
// coincide). This creates NO new edge; it measures diversification between two
// existing ones. Both streams' daily returns are scaled to a common daily vol
// first, so the blend weights are RISK weights (equal-weight == equal-risk).
// Pure math in js/streamBlend.js (unit-tested); here we assemble the two real
// series server-side. Needs OANDA_KEY (trend D1) + a stored per-line book (R2) —
// 502 in the sandbox is env, not a bug.
const _blendCache = new Map();
app.get('/api/combine/mom-rev', async (req, res) => {
  const horizon = String(req.query.horizon || 'daily');
  const key = `momrev|${horizon}`;
  try {
    const hit = _blendCache.get(key);
    if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000 && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    // 1) Fade book daily series (stored) — book.equity is [{date,pnl}] summed across pairs.
    const book = await getPerLineBook(horizon);
    const fade = (book?.equity || []).filter(e => e && e.date != null && Number.isFinite(e.pnl))
      .map(e => ({ date: e.date, ret: e.pnl }));
    if (fade.length < 100) {
      return res.status(502).json({ ok: false, error: `per-line book has ${fade.length} daily points for horizon "${horizon}" — rebuild the Book first`, needs: 'stored per-line book (R2)' });
    }
    // 2) Trend book daily series (live D1) — reuse the trend universe + engine.
    if (!process.env.OANDA_KEY) return res.status(502).json({ ok: false, error: 'OANDA_KEY not configured', needs: 'OANDA_KEY (trend D1)' });
    const markets = [], skipped = [];
    for (const sym of _TREND_UNIVERSE) {
      try {
        const bars = await _btFetchD1(sym, 5000);
        if (bars && bars.length >= 300) markets.push({ symbol: sym, closes: bars.map(b => b.close), dates: bars.map(b => b.date) });
        else skipped.push(`${sym} (${bars?.length ?? 0})`);
      } catch (e) { skipped.push(`${sym} (${e.message})`); }
    }
    if (markets.length < 3) return res.status(502).json({ ok: false, error: `only ${markets.length} trend markets fetched`, skipped });
    const tr = _trendReturnsByDate(markets, {});
    if (!tr.ok) return res.status(502).json({ ok: false, error: `trend series: ${tr.error}` });
    const trend = tr.series;   // [{date,ret}]

    // 3) Scale each stream to a common daily vol (1%) so blend weights = risk weights.
    const norm = (series) => {
      const rs = series.map(x => x.ret).filter(Number.isFinite);
      const m = rs.reduce((s, x) => s + x, 0) / (rs.length || 1);
      let v = 0; for (const x of rs) v += (x - m) ** 2;
      const sd = Math.sqrt(v / Math.max(1, rs.length - 1)) || 1;
      const k = 0.01 / sd;
      return series.map(x => ({ date: x.date, ret: x.ret * k }));
    };
    // Weight grid labelled A=trend(momentum), B=fade(reversion): w = weight on trend.
    const rep = _blendStreams(norm(trend), norm(fade));
    if (!rep.ok) return res.status(502).json({ ok: false, error: rep.error });

    const out = {
      ok: true,
      horizon,
      legend: { A: 'trend book (time-series momentum, /api/trend)', B: 'per-line fade book (intraday reversion)' },
      note: 'Streams vol-normalised to 1% daily before blending, so weight w is the RISK weight on momentum (1−w on reversion). corr is the crux; maxSharpe is in-sample-optimistic — read equalWeight & riskParity as the honest blend.',
      bookGeneratedAt: book.generatedAt || null,
      trendUniverse: markets.map(m => m.symbol),
      trendSkipped: skipped,
      ...rep,
    };
    _blendCache.set(key, { at: Date.now(), data: out });
    res.json(out);
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── Credit → risk-vol lead-lag study (async-job) ──────────────────────────────
// Does credit-spread Δ (HY OAS) lead a risk instrument's realized vol, beyond
// vol's own persistence? Proven for NQ (default); parameterised so the SAME
// study can be replicated on the risk-FX pairs the TDE actually trades and on
// other risk indices — the honest generalisation test before any TDE promotion.
// Pure engine js/creditLeadLagEngine.js; here we fetch the real data (FRED HY OAS
// full history + OANDA daily bars for the chosen target), align by date, and run
// it. Needs FRED_KEY + OANDA_KEY (Railway) — 403/empty in the sandbox is env.
// Allowlist of risk targets — the proven NQ, a replication index (SPX), and the
// risk-FX pairs credit is meant to gate in the TDE. Value = display label.
const CREDIT_LL_TARGETS = {
  NAS100_USD: 'NQ (Nasdaq)', SPX500_USD: 'S&P 500', DE30_EUR: 'DAX',
  EUR_USD: 'EUR/USD', AUD_USD: 'AUD/USD', NZD_USD: 'NZD/USD', USD_JPY: 'USD/JPY',
};
const _creditLLJobs = new Map();
function _purgeStaleCreditLLJobs() {
  const now = Date.now();
  for (const [id, j] of _creditLLJobs) if (now - (j.startedAt ?? 0) > 30 * 60_000) _creditLLJobs.delete(id);
}
app.post('/api/credit-leadlag/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — cannot fetch HY OAS history' });
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch target bars' });
  const b = req.body ?? {};
  const instrument = CREDIT_LL_TARGETS[b.instrument] ? b.instrument : 'NAS100_USD';
  const opts = {
    horizon: Math.min(20, Math.max(2, parseInt(b.horizon ?? 5))),
    maxLag:  Math.min(20, Math.max(3, parseInt(b.maxLag ?? 10))),
    oosFrac: Math.min(0.5, Math.max(0.2, parseFloat(b.oosFrac ?? 0.35))),
    fromDate: /^\d{4}-\d{2}-\d{2}$/.test(b.fromDate ?? '') ? b.fromDate : '2013-01-01',
  };
  const jobId = `cll_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  _purgeStaleCreditLLJobs();
  _creditLLJobs.set(jobId, { status: 'running', startedAt: Date.now() });
  (async () => {
    try {
      // FRED HY OAS (full history) → [{date,value}] ascending
      const hyMap = await fetchFredSeries('BAMLH0A0HYM2', opts.fromDate, process.env.FRED_KEY);
      const hySeries = [...hyMap.entries()].map(([date, value]) => ({ date, value })).sort((a, c) => a.date < c.date ? -1 : 1);
      // OANDA target daily bars → [{date, value:close}]
      const bars = await _btFetchD1(instrument, 4000);
      const tgtSeries = (bars ?? []).map(bar => ({ date: bar.date, value: bar.close }));
      if (hySeries.length < 100 || tgtSeries.length < 100) {
        _creditLLJobs.set(jobId, { status: 'error', error: `thin source data (HY ${hySeries.length}, ${instrument} ${tgtSeries.length})`, startedAt: Date.now() });
        return;
      }
      const aligned = _alignByDate(hySeries, tgtSeries);   // inner-join on common business days
      const result = _runCreditLeadLag(aligned.a, aligned.b, opts);
      result.meta = { instrument, instrumentLabel: CREDIT_LL_TARGETS[instrument],
        hyObs: hySeries.length, targetObs: tgtSeries.length, alignedRows: aligned.dates.length,
        firstDate: aligned.dates[0], lastDate: aligned.dates[aligned.dates.length - 1], opts };
      _creditLLJobs.set(jobId, { status: 'done', result, startedAt: Date.now() });
    } catch (e) {
      _creditLLJobs.set(jobId, { status: 'error', error: e?.message ?? String(e), startedAt: Date.now() });
    }
  })();
  res.json({ ok: true, jobId });
});
// Expose the allowlist so the page can build its target selector.
app.get('/api/credit-leadlag/targets', (_req, res) => res.json({ ok: true, targets: CREDIT_LL_TARGETS }));
app.get('/api/credit-leadlag/status/:jobId', (req, res) => {
  const job = _creditLLJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done')    return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});
}

// js/econTrendRoutes.js: the cross-sectional economic trend study. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountEconTrend() where the code stood.
import { CSI_DEFAULTS, buildCsi, creditVega, evaluateCsi, runCsiOverlay } from './creditStressCore.js';
import { ECON_TREND_DEFAULTS, evaluateEconTrend, runEconTrend, runEconTrendPlacebo } from './econTrendCore.js';
import { ECON_UNIVERSE, buildFundamentals as buildEconFundamentals } from './econTrendEngine.js';
import { buildCsiInputs } from './creditStressEngine.js';
import { runTrendBasket } from './trendBasketEngine.js';

export function mountEconTrend(app, { CACHE_MAX_PARAM, TREND_UNIVERSE, capMap, fetchOandaD1Range }) {
// ── /api/econ-trend — cross-sectional ECONOMIC trend (fundamentals-only signal) ─
// The pre-registered test in ECON_TREND_TEST.md: trend of FUNDAMENTALS relative to
// USD (short rate / 10Y yield / unemployment, publication-lagged) ranks currencies;
// long top-2, short bottom-2, monthly rebalance — runTrendBasket machinery via the
// directionAt hook, judged against a seeded random-ranking placebo. Price is never
// a signal input. Frozen pass/fail is computed server-side (evaluateEconTrend).
const _econTrendCache = new Map();
app.get('/api/econ-trend', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ error: 'OANDA_KEY not configured (runs on Railway)' });
  if (!process.env.FRED_KEY) return res.status(503).json({ error: 'FRED_KEY not configured (runs on Railway)' });
  const clamp = (x, lo, hi, dflt) => Number.isFinite(x) ? Math.min(Math.max(x, lo), hi) : dflt;
  const rebalDays = clamp(parseInt(req.query.rebal), 5, 63, ECON_TREND_DEFAULTS.rebalDays);
  const targetVol = clamp(parseFloat(req.query.targetVol), 0.02, 0.40, ECON_TREND_DEFAULTS.targetVol);
  const costBps   = clamp(parseFloat(req.query.cost), 0, 50, ECON_TREND_DEFAULTS.costBps);
  const placebos  = clamp(parseInt(req.query.placebos), 0, 500, ECON_TREND_DEFAULTS.placeboRuns);
  const cacheKey = `et_${rebalDays}_${targetVol}_${costBps}_${placebos}`;
  const cached = _econTrendCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 3600_000) return res.json(cached.data);
  try {
    const from = '2005-01-01';
    const seriesByCcy = {}, priceAvailability = [];
    await Promise.all(TREND_UNIVERSE.map(async u => {
      try {
        const bars = await fetchOandaD1Range(u.inst, from);
        const s = bars.map(b => ({ t: b.date, v: u.invert ? 1 / b.close : b.close })).filter(x => Number.isFinite(x.v) && x.v > 0);
        seriesByCcy[u.ccy] = s;
        priceAvailability.push({ ccy: u.ccy, inst: u.inst, bars: s.length, first: s[0]?.t ?? null, last: s[s.length - 1]?.t ?? null });
      } catch (e) { priceAvailability.push({ ccy: u.ccy, inst: u.inst, error: e.message }); }
    }));
    const { fundamentals, availability: fredAvailability } = await buildEconFundamentals(process.env.FRED_KEY, '2004-01-01');
    const opts = { rebalDays, targetVol, costBps, placeboRuns: placebos };
    const result = runEconTrend(seriesByCcy, fundamentals, opts);
    if (result.error) return res.status(500).json({ error: result.error, priceAvailability, fredAvailability });
    const placebo = placebos > 0 ? runEconTrendPlacebo(seriesByCcy, opts) : { sharpes: [], summary: null };
    const evaluation = evaluateEconTrend(result, placebo.sharpes, opts);
    const data = {
      ...result, placebo: placebo.summary, evaluation,
      priceAvailability, fredAvailability,
      universe: Object.keys(ECON_UNIVERSE),
    };
    _econTrendCache.set(cacheKey, { data, ts: Date.now() });
    capMap(_econTrendCache, CACHE_MAX_PARAM);
    res.json(data);
  } catch (err) {
    console.error('[econ-trend]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── /api/credit-stress — CSI risk-overlay test (pre-registered) ───────────────
// CREDIT_STRESS_TEST.md: CSI = equal-weight 252d rolling z of (Baa−Aaa quality
// slope, Baa−10Y credit spread, VIX — Moody's series since the 2026-07-18 data
// amendment; ICE OAS history is FRED-restricted), frozen gate tiers ×1/×0.5/×0
// at z 1/2, applied as-of
// ≤ t−1. Question: does the CSI gate beat (a) no gate and (b) a VIX-only gate,
// OOS, on the PRIMARY target (equal-weight long-ccy basket)? Trend basket is the
// reported SECONDARY. A risk overlay, not alpha — verdict computed server-side.
const _csiCache = new Map();
app.get('/api/credit-stress', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ error: 'OANDA_KEY not configured (runs on Railway)' });
  if (!process.env.FRED_KEY) return res.status(503).json({ error: 'FRED_KEY not configured (runs on Railway)' });
  const clamp = (x, lo, hi, dflt) => Number.isFinite(x) ? Math.min(Math.max(x, lo), hi) : dflt;
  const zWindow = clamp(parseInt(req.query.zWindow), 60, 504, CSI_DEFAULTS.zWindow);
  const cacheKey = `csi_${zWindow}`;
  const cached = _csiCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 3600_000) return res.json(cached.data);
  try {
    const from = '2005-01-01';
    const seriesByCcy = {}, priceAvailability = [];
    await Promise.all(TREND_UNIVERSE.map(async u => {
      try {
        const bars = await fetchOandaD1Range(u.inst, from);
        const s = bars.map(b => ({ t: b.date, v: u.invert ? 1 / b.close : b.close })).filter(x => Number.isFinite(x.v) && x.v > 0);
        seriesByCcy[u.ccy] = s;
        priceAvailability.push({ ccy: u.ccy, inst: u.inst, bars: s.length, first: s[0]?.t ?? null, last: s[s.length - 1]?.t ?? null });
      } catch (e) { priceAvailability.push({ ccy: u.ccy, inst: u.inst, error: e.message }); }
    }));
    const basket = runTrendBasket(seriesByCcy, { returnDaily: true });
    if (basket.error) return res.status(500).json({ error: basket.error, priceAvailability });

    const { components, vixSeries, availability: fredAvailability } = await buildCsiInputs(process.env.FRED_KEY, '2004-01-01');
    const opts = { zWindow };
    const csi = buildCsi(components, opts);
    const vixZ = buildCsi({ vix: vixSeries }, opts);   // same machinery, single component

    const primary = runCsiOverlay({ dates: basket.dates, returns: basket.benchReturns }, csi.series, vixZ.series, opts);
    const secondary = runCsiOverlay({ dates: basket.dates, returns: basket.dailyReturns }, csi.series, vixZ.series, opts);
    const evaluation = evaluateCsi(primary);

    // downsample the CSI for the chart (~500 points)
    const step = Math.max(1, Math.floor(csi.series.length / 500));
    const csiSampled = csi.series.filter((_, i) => i % step === 0 || i === csi.series.length - 1)
      .map(p => ({ d: p.d, v: +p.v.toFixed(3) }));
    const latest = csi.series[csi.series.length - 1] ?? null;

    // "Credit Vega" — diagnostic only (NOT part of the frozen gate/verdict):
    // rolling beta of Δ(Baa credit spread, bps) on Δ(VIX pts), pctl-labelled.
    const vega = creditVega(components.credit, components.vix);
    const vStep = Math.max(1, Math.floor(vega.series.length / 400));
    const vegaSampled = vega.series.filter((_, i) => i % vStep === 0 || i === vega.series.length - 1);

    const data = {
      params: { zWindow, tiers: CSI_DEFAULTS.tiers, isFrac: CSI_DEFAULTS.isFrac, gateCostBps: CSI_DEFAULTS.gateCostBps },
      first: basket.first, last: basket.last, nDays: basket.nDays,
      current: latest ? { date: latest.d, csi: +latest.v.toFixed(2), exposure: latest.v >= 2 ? 0 : latest.v >= 1 ? 0.5 : 1, componentZ: csi.componentZ } : null,
      primary, secondary, evaluation,
      csiSeries: csiSampled,
      vega: { current: vega.current, series: vegaSampled },
      priceAvailability, fredAvailability,
    };
    _csiCache.set(cacheKey, { data, ts: Date.now() });
    capMap(_csiCache, CACHE_MAX_PARAM);
    res.json(data);
  } catch (err) {
    console.error('[credit-stress]', err.message);
    res.status(500).json({ error: err.message });
  }
});
}

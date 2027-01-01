// js/mveRoutes.js: the Market Valuation Engine (MVE) routes, its book layer (factor audit, sized backtest, forward paper tracker) and the daily band-fade study. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountMve() where the code stood.
import { BOOK_SLEEVE_CONFIG as _MVE_BOOK_CFG, runBookFactorAudit as _mveBookAudit } from './mve/bookFactorEngine.js';
import { SUPPORTED as _MVE_SUPPORTED, fetchContext as _mveFetchContext, fetchPriceOnly as _mveFetchPriceOnly, runLiveMVE as _runLiveMVE } from './mve/liveAdapter.js';
import { fetchD1 as _btFetchD1 } from './volBacktestEngine.js';
import { readForward as _mveForwardRead, runForwardTick as _mveForwardTick } from './mve/bookForwardEngine.js';
import { poolConsistency as _mvePoolConsistency, validateInstrument as _mveValidate, validateInstrumentWithRegimeSplit as _mveValidateFull, validateMechanicalAnchor as _mveValidateMechanical } from './mve/validateInstrument.js';
import { runSystemBacktest as _mveSystemBacktest } from './mve/bookSystemEngine.js';
import { getJSON as _r2GetJSON, r2Configured as _r2Ok, putJSON as _r2PutJSON } from './r2Store.js';
import { runBandFade as _runBandFade } from './bandFade/bandFadeEngine.js';
import { scoreVolPredictsForwardReturn as _scoreVolPredictsForwardReturn, scoreVolPredictsForwardVol as _scoreVolPredictsForwardVol, volOuDiagnostic as _volOuDiagnostic } from './volReversionCore.js';
import { validateResidualReversion as _validateResidualReversion } from './residualReversionCore.js';
import { deflatedSharpe } from './rangeLineAnalyser.js';
import { instrument } from './instrumentRegistry.js';

export function mountMve(app, { _scheduleDailyLondon, fetchFredSeries, svcEnabled, svcRun }) {
// ── Market Valuation Engine (MVE) — live fair value / mispricing ─────────────
// Additive, isolated read-only endpoint. Sources real OANDA D1 + FRED macro via
// the SAME fetchers the rest of the server uses, runs js/mve/* (fair-value
// regression → ensemble → OU convergence → confidence) and returns the valuation.
// Does NOT feed any live signal/bot — surfacing only, per MVE_RUN_GUIDE.md §6.
// 1h in-memory cache to avoid hammering OANDA/FRED.
const _mveCache = new Map();   // sym → { at, data }
const _MVE_TTL = 60 * 60 * 1000;

app.get('/api/mve', (_req, res) => {
  res.json({ ok: true, supported: _MVE_SUPPORTED, usage: '/api/mve/:sym  (e.g. /api/mve/EURUSD, /api/mve/XAUUSD)' });
});

app.get('/api/mve/:sym', async (req, res) => {
  const sym = req.params.sym;
  const useSSM = req.query.ssm === '1' || req.query.ssm === 'true';
  const regime = typeof req.query.regime === 'string' ? req.query.regime : 'NEUTRAL';
  const cacheKey = `${sym}|${useSSM}|${regime}`;
  try {
    const hit = _mveCache.get(cacheKey);
    if (hit && Date.now() - hit.at < _MVE_TTL && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    const v = await _runLiveMVE({
      sym,
      deps: { fetchD1: _btFetchD1, fetchFred: fetchFredSeries, fredKey: process.env.FRED_KEY },
      regime, useSSM,
    });
    if (v && v.ok) _mveCache.set(cacheKey, { at: Date.now(), data: v });
    res.status(v && v.ok ? 200 : 502).json(v);
  } catch (e) {
    res.status(500).json({ ok: false, instrument: sym, error: e.message });
  }
});

// MVE out-of-sample validation — does the mispricing PREDICT forward returns?
// Walk-forward, no-lookahead IC per horizon + deflated-Sharpe of a z-fade rule.
// This is the gate: a NULL verdict here means the fair value is not tradeable and
// must NOT be wired into any signal. Longer history (count=1500) + 6h cache.
const _mveValCache = new Map();
app.get('/api/mve-validate/:sym', async (req, res) => {
  const sym = req.params.sym;
  try {
    const hit = _mveValCache.get(sym);
    if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000 && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    const built = await _mveFetchContext({
      sym, deps: { fetchD1: _btFetchD1, fetchFred: fetchFredSeries, fredKey: process.env.FRED_KEY },
      count: 5000, fromDate: '2004-01-01',   // pull the full OANDA D1 history (~20y) for statistical power
    });
    if (!built.ok) return res.status(502).json(built);
    const report = _mveValidate(built.ctx);
    report.dataSource = built.dataSource;
    if (report.ok) _mveValCache.set(sym, { at: Date.now(), data: report });
    res.status(report.ok ? 200 : 502).json(report);
  } catch (e) {
    res.status(500).json({ ok: false, instrument: sym, error: e.message });
  }
});

// MVE full validation — /api/mve-validate/:sym's report PLUS the two pieces added
// in MD files/RESIDUAL_REVERSION_FX_TEST.md: a 2022-24 rate-divergence-supercycle
// regime split (CLAUDE.md: "disaggregate before declaring a pooled null") and a
// cost overlay (the validated yield-spread sleeve's own 0.02% round-trip
// assumption — an ASSUMPTION here, not a measured spread/ATR gate). Same
// underlying fetch/fit as /api/mve-validate/:sym (shares its 6h cache key space
// only in spirit, not literally — this has its own cache so the two endpoints'
// TTLs don't fight). Reused by analysis/residual_reversion_fx.mjs — one function,
// not two copies (Lego Principle 1).
const _mveValFullCache = new Map();
app.get('/api/mve-validate-full/:sym', async (req, res) => {
  const sym = req.params.sym;
  try {
    const hit = _mveValFullCache.get(sym);
    if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000 && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    const built = await _mveFetchContext({
      sym, deps: { fetchD1: _btFetchD1, fetchFred: fetchFredSeries, fredKey: process.env.FRED_KEY },
      count: 5000, fromDate: '2004-01-01',
    });
    if (!built.ok) return res.status(502).json(built);
    const report = _mveValidateFull(built.ctx);
    report.dataSource = built.dataSource;
    if (report.ok) _mveValFullCache.set(sym, { at: Date.now(), data: report });
    res.status(report.ok ? 200 : 502).json(report);
  } catch (e) {
    res.status(500).json({ ok: false, instrument: sym, error: e.message });
  }
});

// MVE mechanical-anchor validation — the KALMAN branch (Garin's dog/owner "moving
// fair value"): price's own recent path only, no macro factors, so no FRED_KEY
// needed at all — OANDA D1 is the only dependency. Same gate discipline as
// /api/mve-validate/:sym (walk-forward, no-lookahead, benchmark-relative icEdge,
// deflated Sharpe) via the shared scoreMispricing tail, just a different fair-value
// source. See MVE_RUN_GUIDE.md §10b.
const _mveValMechCache = new Map();
app.get('/api/mve-validate-mechanical/:sym', async (req, res) => {
  const sym = req.params.sym;
  try {
    const hit = _mveValMechCache.get(sym);
    if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000 && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    const built = await _mveFetchPriceOnly({ sym, deps: { fetchD1: _btFetchD1 }, count: 5000 });
    if (!built.ok) return res.status(502).json(built);
    const report = _mveValidateMechanical(built.price, { instrument: sym });
    report.dataSource = built.dataSource;
    if (report.ok) _mveValMechCache.set(sym, { at: Date.now(), data: report });
    res.status(report.ok ? 200 : 502).json(report);
  } catch (e) {
    res.status(500).json({ ok: false, instrument: sym, error: e.message });
  }
});

// Vol mean-reversion (js/volReversionCore.js) — the institutional VRP/OU claim
// tested directly on the instrument's OWN realized vol, not "does price revert to a
// fair value" (both price branches above are NULL). OANDA D1 only, no FRED_KEY.
// `diagnostic` = does vol-richness mean-revert at all (κ/half-life, a standalone
// fact); `forecast` = does the z-scored reading beat vol's own raw-level persistence
// at predicting forward realized vol (the real, narrower claim — see the module's
// header comment on why a negative result here doesn't mean "vol doesn't revert").
// `priceReturn` = the third claim ("vol spike → bounce"), completed 2026-07-28 —
// block-bootstrap significance vs the predictor's own serial dependence, Bonferroni-
// corrected across horizons (see volReversionCore.js's header + test file for why the
// original circular-shift attempt didn't calibrate and what fixed it).
const _volReversionCache = new Map();
app.get('/api/vol-reversion/:sym', async (req, res) => {
  const sym = req.params.sym;
  try {
    const hit = _volReversionCache.get(sym);
    if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000 && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    const built = await _mveFetchPriceOnly({ sym, deps: { fetchD1: _btFetchD1 }, count: 5000 });
    if (!built.ok) return res.status(502).json(built);
    const diagnostic = _volOuDiagnostic(built.price);
    const forecast = _scoreVolPredictsForwardVol(built.price);
    const priceReturn = _scoreVolPredictsForwardReturn(built.price);
    const out = { ok: true, instrument: sym, diagnostic, forecast, priceReturn, dataSource: built.dataSource };
    _volReversionCache.set(sym, { at: Date.now(), data: out });
    res.json(out);
  } catch (e) {
    res.status(500).json({ ok: false, instrument: sym, error: e.message });
  }
});

// Minimal-DOF residual mean-reversion (js/residualReversionCore.js) — the PRICE-ONLY
// AR(1)-residual branch, an independent re-test of the unconditional reversion
// question (NOT the MVE macro-factor residual, which is a documented FX NULL). The
// signal is the bare SIGN of the standardized AR(1) residual, benchmarked against a
// trailing-mean anchor z-score built the SAME way — only the EDGE over that spurious
// baseline (icEdge) is real signal. OANDA D1 only, no FRED_KEY. Chronological IS/OOS
// split, costs ON, deflated Sharpe across the hold×threshold sweep. Unit-tested on
// synthetic data (js/residualReversionCore.test.mjs, 11/11): random walk → NULL,
// AR(1) → reversion real but no edge over the trailing mean. See
// MD files/RESIDUAL_REVERSION_MINIMAL_TEST.md.
const _residRevCache = new Map();
app.get('/api/residual-reversion/:sym', async (req, res) => {
  const sym = req.params.sym;
  try {
    const hit = _residRevCache.get(sym);
    if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000 && req.query.fresh !== '1') {
      return res.json({ ...hit.data, cached: true });
    }
    const built = await _mveFetchPriceOnly({ sym, deps: { fetchD1: _btFetchD1 }, count: 5000 });
    if (!built.ok) return res.status(502).json(built);
    const report = _validateResidualReversion(built.price, { instrument: sym, costRt: 0.0002 });
    report.dataSource = built.dataSource;
    if (report.ok) _residRevCache.set(sym, { at: Date.now(), data: report });
    res.status(report.ok ? 200 : 502).json(report);
  } catch (e) {
    res.status(500).json({ ok: false, instrument: sym, error: e.message });
  }
});

// Pooled cross-instrument view — a slow reversion edge can't be proven on one
// instrument, so we look for the SAME positive slow-horizon icEdge WITH an
// above-coin-flip hit rate across partly-independent instruments (sign-only is a
// coin flip). Runs each (cached) and summarizes.
app.get('/api/residual-reversion-all', async (_req, res) => {
  try {
    const SYMS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'XAUUSD', 'NQ'];
    const SLOW = [20, 60];
    const rows = [];
    for (const sym of SYMS) {
      const hit = _residRevCache.get(sym);
      let report;
      if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000) report = hit.data;
      else {
        const built = await _mveFetchPriceOnly({ sym, deps: { fetchD1: _btFetchD1 }, count: 5000 });
        if (!built.ok) { rows.push({ instrument: sym, ok: false, error: built.error }); continue; }
        report = _validateResidualReversion(built.price, { instrument: sym, costRt: 0.0002 });
        if (report.ok) _residRevCache.set(sym, { at: Date.now(), data: report });
      }
      if (!report?.ok) { rows.push({ instrument: sym, ok: false, error: report?.error || 'unavailable' }); continue; }
      const slow = SLOW.map(H => report.perHorizon[H]).filter(h => h && h.icEdge != null);
      const best = slow.sort((a, b) => b.icEdge - a.icEdge)[0] || {};
      rows.push({ instrument: sym, ok: true, slowIcEdge: best.icEdge ?? null, slowHitRate: best.hitRate ?? null,
                  slowHorizon: best.n != null ? SLOW.find(H => report.perHorizon[H] === best) : null,
                  deflatedSharpe: report.strategy.deflatedSharpe, verdict: report.verdict });
    }
    const scored = rows.filter(r => r.ok && r.slowIcEdge != null);
    const n = scored.length;
    const real = scored.filter(r => r.slowIcEdge > 0.03 && (r.slowHitRate ?? 0) > 0.50);
    const tradeable = real.filter(r => (r.deflatedSharpe ?? 0) >= 0.60);
    const signOnly = scored.filter(r => r.slowIcEdge > 0.03).length;
    const meanEdge = n ? +(scored.reduce((s, r) => s + r.slowIcEdge, 0) / n).toFixed(4) : null;
    const meanHit = n ? +(scored.reduce((s, r) => s + (r.slowHitRate ?? 0), 0) / n).toFixed(3) : null;
    const consistent = real.length >= Math.max(3, Math.ceil(n * 0.6)) && tradeable.length >= 2;
    const read = consistent
      ? `CONSISTENT: ${real.length}/${n} instruments show a positive slow-horizon icEdge WITH an above-coin-flip hit rate (${tradeable.length} tradeable) — cross-sectional evidence of a real reversion edge.`
      : `NULL / INCONSISTENT: only ${real.length}/${n} clear both a positive icEdge AND a >50% hit rate (mean hit ${meanHit}). ${signOnly}/${n} positive on sign alone — a coin-flip outcome at this magnitude (mean icEdge ${meanEdge}). No tradeable reversion edge — do NOT wire in.`;
    res.json({ ok: true, consistency: { instruments: n, realEvidence: real.length, tradeable: tradeable.length, positiveSignOnly: signOnly, meanSlowIcEdge: meanEdge, meanSlowHitRate: meanHit, consistent, read }, instruments: rows });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// MVE cross-instrument validation — the pooled evidence view. A slow macro signal
// can't be proven on one instrument's Sharpe (too few independent 20–60 bar windows),
// but if the SAME horizon-rising icEdge shows up across partly-independent instruments,
// that consistency is the real evidence. Runs each (cached) and summarizes.
app.get('/api/mve-validate-all', async (_req, res) => {
  try {
    const out = [];
    for (const sym of _MVE_SUPPORTED) {
      const hit = _mveValCache.get(sym);
      let report;
      if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000) report = hit.data;
      else {
        const built = await _mveFetchContext({
          sym, deps: { fetchD1: _btFetchD1, fetchFred: fetchFredSeries, fredKey: process.env.FRED_KEY },
          count: 5000, fromDate: '2004-01-01',
        });
        if (!built.ok) { out.push({ instrument: sym, ok: false, error: built.error }); continue; }
        report = _mveValidate(built.ctx);
        report.dataSource = built.dataSource;
        if (report.ok) _mveValCache.set(sym, { at: Date.now(), data: report });
      }
      // Best icEdge at a "slow" horizon (≥20 bars) — where a macro anchor should work.
      const slow = report.ok ? Object.entries(report.perHorizon)
        .filter(([h, r]) => +h >= 20 && r.icEdge != null)
        .sort((a, b) => b[1].icEdge - a[1].icEdge)[0] : null;
      out.push({
        instrument: sym, ok: report.ok, verdict: report.verdict,
        slowHorizon: slow ? +slow[0] : null, slowIcEdge: slow ? slow[1].icEdge : null,
        slowHitRate: slow ? slow[1].hitRate : null,
        deflatedSharpe: report.strategy?.deflatedSharpe ?? null,
      });
    }
    // Honest pooled read — requires magnitude AND >50% hit rate, states chance baseline.
    const consistency = _mvePoolConsistency(out);
    res.json({ ok: true, instruments: out, consistency });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── MVE Phase 7 — book layer (MD files/MVE_BOOK_FACTOR_AUDIT.md) ─────────────
// Factor audit of the validated spread sleeves in CURRENCY space: how much of the
// y2 / y10 / combined book is really a bet on the shared currency factors, and does
// the edge survive the factor-neutral version of the same book (OOS)? Also runs the
// currency PCA residual loop (education test #1) as an information-only shadow.
// Async-job pattern (M1 for 7 majors + FRED for 2 tenors takes a few minutes).
// Read-only research: feeds no live signal, bot or dashboard decision. 6h result cache.
const _mveBookJobs = new Map();
let _mveBookCache = null;   // { at, result }
app.get('/api/mve-book/defaults', (_req, res) => res.json({ ok: true, sleeveConfig: _MVE_BOOK_CFG }));
app.post('/api/mve-book/run', (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — the book audit needs FRED for the spread sleeves' });
  const fresh = req.body && (req.body.fresh === true || req.body.fresh === 'true');
  if (!fresh && _mveBookCache && Date.now() - _mveBookCache.at < 6 * 60 * 60 * 1000) {
    const jobId = `mvb_cached_${_mveBookCache.at}`;
    _mveBookJobs.set(jobId, { status: 'done', startedAt: _mveBookCache.at, result: { ...(_mveBookCache.result), cached: true } });
    return res.json({ ok: true, jobId, cached: true });
  }
  for (const [id, job] of _mveBookJobs) if (Date.now() - job.startedAt > 60 * 60_000) _mveBookJobs.delete(id);
  const running = [..._mveBookJobs.entries()].find(([, j]) => j.status === 'running');
  if (running) return res.json({ ok: true, jobId: running[0], alreadyRunning: true });
  if ([..._mveSysJobs.values()].some(j => j.status === 'running')) return res.status(409).json({ ok: false, error: 'a system-backtest job is running — try again when it finishes' });
  const jobId = `mvb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _mveBookJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    try {
      const result = { ok: true, ...(await _mveBookAudit({})) };
      _mveBookCache = { at: Date.now(), result };
      _mveBookJobs.set(jobId, { status: 'done', startedAt, result });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[mve-book/run]', msg, e?.stack ?? '');
      _mveBookJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/mve-book/status/:jobId', (req, res) => {
  const job = _mveBookJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// ── MVE book layer — sized system backtest (MD files/MVE_BOOK_SYSTEM_BACKTEST.md) ──
// The factor-neutral spread book as a system: 10% vol target, 5× gross cap, CAGR /
// Sharpe / drawdown / trade list, four variants on the same trades. Async job, 6h
// cache, never alongside another book job (each loads M1 for every major).
const _mveSysJobs = new Map();
let _mveSysCache = null;
app.post('/api/mve-book/system/run', (req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set — the system backtest needs FRED for the spread sleeves' });
  const fresh = req.body && (req.body.fresh === true || req.body.fresh === 'true');
  if (!fresh && _mveSysCache && Date.now() - _mveSysCache.at < 6 * 60 * 60 * 1000) {
    const jobId = `mvs_cached_${_mveSysCache.at}`;
    _mveSysJobs.set(jobId, { status: 'done', startedAt: _mveSysCache.at, result: { ..._mveSysCache.result, cached: true } });
    return res.json({ ok: true, jobId, cached: true });
  }
  for (const [id, job] of _mveSysJobs) if (Date.now() - job.startedAt > 60 * 60_000) _mveSysJobs.delete(id);
  const running = [..._mveSysJobs.entries()].find(([, j]) => j.status === 'running');
  if (running) return res.json({ ok: true, jobId: running[0], alreadyRunning: true });
  if ([..._mveBookJobs.values()].some(j => j.status === 'running')) return res.status(409).json({ ok: false, error: 'a book-audit job is running — try again when it finishes' });
  const jobId = `mvs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _mveSysJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    try {
      const result = await _mveSystemBacktest({});
      _mveSysCache = { at: Date.now(), result };
      _mveSysJobs.set(jobId, { status: 'done', startedAt, result });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[mve-book/system]', msg, e?.stack ?? '');
      _mveSysJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/mve-book/system/status/:jobId', (req, res) => {
  const job = _mveSysJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// ── Band fade, daily (MD files/BAND_FADE_DAILY.md) ─────────────────────────────
// Price at a vol band → back to EMA20 fair value, on daily bars across 25 FX pairs +
// gold: stage 1 bucket test vs a shuffled null, stage 2 a vol-targeted book vs a
// random-entry control. Async job, 6h cache; reads M1 (R2 / parquet), writes nothing.
const _bandFadeJobs = new Map();
let _bandFadeCache = null;
app.post('/api/band-fade/run', (req, res) => {
  const fresh = req.body && (req.body.fresh === true || req.body.fresh === 'true');
  if (!fresh && _bandFadeCache && Date.now() - _bandFadeCache.at < 6 * 60 * 60 * 1000) {
    const jobId = `bf_cached_${_bandFadeCache.at}`;
    _bandFadeJobs.set(jobId, { status: 'done', startedAt: _bandFadeCache.at, result: { ..._bandFadeCache.result, cached: true } });
    return res.json({ ok: true, jobId, cached: true });
  }
  for (const [id, job] of _bandFadeJobs) if (Date.now() - job.startedAt > 60 * 60_000) _bandFadeJobs.delete(id);
  const running = [..._bandFadeJobs.entries()].find(([, j]) => j.status === 'running');
  if (running) return res.json({ ok: true, jobId: running[0], alreadyRunning: true });
  const jobId = `bf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _bandFadeJobs.set(jobId, { status: 'running', startedAt, stage: 'loading M1' });
  (async () => {
    try {
      const result = await _runBandFade({ progress: m => { const j = _bandFadeJobs.get(jobId); if (j) j.stage = m; } });
      _bandFadeCache = { at: Date.now(), result };
      _bandFadeJobs.set(jobId, { status: 'done', startedAt, result });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[band-fade]', msg, e?.stack ?? '');
      _bandFadeJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/band-fade/status/:jobId', (req, res) => {
  const job = _bandFadeJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', stage: job.stage || null, elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});

// ── MVE book layer — forward paper tracker (MD files/MVE_BOOK_FORWARD_TRACKER.md) ─
// Daily 07:15 London (after the 00:05 M1 tail top-up and the 00:30 rebuild):
// appends yesterday's close for the factor-neutral combined spread book to an
// append-only R2 log. Same code path as the audit above. Paper only, no orders.
// One tick at a time, and never alongside a book-audit job (both load M1 for
// every major — the concurrent-memory failure mode RAILWAY_SERVICE_FLAGS.md warns about).
const _mveFwdStore = { getJSON: k => _r2GetJSON(k), putJSON: (k, o) => _r2PutJSON(k, o) };
let _mveFwdRun = null;   // { startedAt, promise, result?, error? }
function _mveFwdTick(source) {
  if (_mveFwdRun && !_mveFwdRun.done) return _mveFwdRun;
  if ([..._mveBookJobs.values(), ..._mveSysJobs.values()].some(j => j.status === 'running')) {
    return { done: true, error: 'a book-audit or system-backtest job is running — try again when it finishes' };
  }
  const run = { startedAt: Date.now(), done: false, source };
  run.promise = _mveForwardTick(_mveFwdStore)
    .then(r => { run.result = r; console.log(`[mve-book-forward] ${source}: close ${r.date} appended=${r.appended} status=${r.summary.status}`); })
    .catch(e => { run.error = e?.message || String(e); console.error('[mve-book-forward]', run.error, e?.stack ?? ''); })
    .finally(() => { run.done = true; });
  _mveFwdRun = run;
  return run;
}
if (process.env.FRED_KEY && _r2Ok() && svcEnabled('mveBookForward')) {
  _scheduleDailyLondon(7, 15, () => svcRun('mveBookForward', () => _mveFwdTick('scheduled').promise));
  console.log('[mve-book-forward] daily tick armed at 07:15 London (SVC_MVE_BOOK_FORWARD=0 to disable)');
}
app.get('/api/mve-book/forward', async (_req, res) => {
  try {
    const out = await _mveForwardRead(_mveFwdStore);
    const r = _mveFwdRun;
    res.json({ ...out, running: !!(r && !r.done), lastRun: r ? { startedAt: r.startedAt, done: r.done, source: r.source, error: r.error || null, appended: r.result?.appended ?? null, reason: r.result?.reason ?? null } : null,
      scheduled: !!(process.env.FRED_KEY && _r2Ok() && svcEnabled('mveBookForward')) });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
app.post('/api/mve-book/forward/run', (_req, res) => {
  if (!process.env.FRED_KEY) return res.status(500).json({ ok: false, error: 'FRED_KEY not set' });
  if (!_r2Ok()) return res.status(500).json({ ok: false, error: 'R2 not configured — the forward log must live in R2' });
  const r = _mveFwdTick('manual');
  if (r.error && r.done && !r.startedAt) return res.status(409).json({ ok: false, error: r.error });
  res.json({ ok: true, running: !r.done, startedAt: r.startedAt });
});
}

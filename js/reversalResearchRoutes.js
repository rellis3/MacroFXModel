// js/reversalResearchRoutes.js: the reversal research routes: reversal points, reversal-fade, COG-fade, forecast accuracy and reversion proof. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountReversalResearch() where the code stood.
import { WEEKLY_INSTRUMENTS as WBT_INSTRUMENTS } from './weeklyVolBacktestEngine.js';
import { cogFade as _cogFade } from './cogFadeEngine.js';
import { forecastAccuracy as _forecastAccuracy } from './forecastAccuracyEngine.js';
import { reversalFade as _reversalFade } from './reversalFadeEngine.js';
import { reversalStudy as _reversalStudy } from './reversalPointResearch.js';
import { reversionProof as _reversionProof } from './reversionProofEngine.js';
import express from 'express';

export function mountReversalResearch(app, { _intradayForAB, _loadForgeVolCompare }) {
// ── Reversal-Point Research — a SEPARATE calc: where does price ACTUALLY reverse?
// Extracts intraday reversal swings (that held) and measures them vs the London-open
// (O-C anchor) + the running extreme (H-L dynamic anchor). Full M1 history per pair.
const revJobs = new Map();
app.post('/api/reversal-study/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
  const { pair = '', revFrac } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of revJobs) if (j.startedAt < Date.now() - 60 * 60_000) revJobs.delete(id);
  revJobs.set(jobId, { status: 'running', startedAt });
  const opts = { revFrac: Number.isFinite(+revFrac) ? +revFrac : 0.25 };
  (async () => {
    const perPair = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const { bars, src } = await _intradayForAB(cfg);   // M5 (chunked) or H1 fallback
          const rs = _reversalStudy(bars, opts);
          if (rs.insufficient) { log.push(`${cfg.name}: insufficient (${rs.nDays}d)`); continue; }
          rs.src = src; rs.type = cfg.assetClass || 'fx';
          perPair[cfg.name] = rs;
          log.push(`${cfg.name}: ${rs.nDays}d ${rs.nReversals} revs, run P50 ${rs.runFromExtremePct.p50}% vs medRange ${rs.medRangePct}% (src ${src})`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perPair);
      if (!names.length) { revJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      revJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, revFrac: opts.revFrac, perPair, pairs: names, log } });
    } catch (e) { revJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/reversal-study/status/:jobId', (req, res) => {
  const job = revJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Reversal-Fade — the falsification test: does fading at k×median (per-pair, k
//    from IS dominant reversals) beat fading at the median (k=1), after cost, OOS? ──
const revFadeJobs = new Map();
app.post('/api/reversal-fade/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
  const { pair = '', revFrac, isFrac, trailWin } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `revf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of revFadeJobs) if (j.startedAt < Date.now() - 60 * 60_000) revFadeJobs.delete(id);
  revFadeJobs.set(jobId, { status: 'running', startedAt });
  const opts = {
    revFrac: Number.isFinite(+revFrac) ? +revFrac : 0.25,
    isFrac: Number.isFinite(+isFrac) ? +isFrac : 0.5,
    trailWin: Number.isFinite(+trailWin) ? +trailWin : 252,
  };
  (async () => {
    const perPair = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const { bars, src } = await _intradayForAB(cfg);   // M5 (chunked) or H1 fallback
          const rf = _reversalFade(bars, { ...opts, pair: cfg.name });
          if (rf.insufficient) { log.push(`${cfg.name}: insufficient (${rf.reason || rf.nDays + 'd'})`); continue; }
          rf.src = src;
          perPair[cfg.name] = rf;
          const bo = rf.base.confirm.oos, to = rf.test.confirm.oos;
          log.push(`${cfg.name}: k ${rf.kIS} · confirm OOS Sharpe base ${bo.sharpe}(${bo.trades}) → test ${to.sharpe}(${to.trades}) (src ${src})`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perPair);
      if (!names.length) { revFadeJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      revFadeJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, perPair, pairs: names, log } });
    } catch (e) { revFadeJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/reversal-fade/status/:jobId', (req, res) => {
  const job = revFadeJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── COG-Fade — the confirmatory check: fade at COG's OWN (reproduced) median/75th σ
//    line, costed, IS/OOS. His median = raw Feller ≈ our median, so the prior is null;
//    this runs it cleanly at his exact calibrated placement, per pair. ──
const cogFadeJobs = new Map();
app.post('/api/cog-fade/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
  const { pair = '', isFrac } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `cogf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of cogFadeJobs) if (j.startedAt < Date.now() - 60 * 60_000) cogFadeJobs.delete(id);
  cogFadeJobs.set(jobId, { status: 'running', startedAt });
  const opts = { isFrac: Number.isFinite(+isFrac) ? +isFrac : 0.5 };
  (async () => {
    const perPair = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const { bars, src } = await _intradayForAB(cfg);
          const cf = _cogFade(bars, { ...opts, pair: cfg.name });
          if (cf.insufficient) { log.push(`${cfg.name}: insufficient (${cf.nDays}d)`); continue; }
          cf.src = src;
          perPair[cfg.name] = cf;
          const mo = cf.median.confirm.oos, po = cf.p75.confirm.oos;
          log.push(`${cfg.name}: median confirm OOS Sharpe ${mo.sharpe}(${mo.trades}) · 75th ${po.sharpe}(${po.trades}) (src ${src})`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perPair);
      if (!names.length) { cogFadeJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      cogFadeJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, perPair, pairs: names, log } });
    } catch (e) { cogFadeJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/cog-fade/status/:jobId', (req, res) => {
  const job = cogFadeJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Forecast Accuracy — range-magnitude accuracy (±5% hit + exceed rate) per
//    calibration (Feller / COG / recal) vs naive, AND the exhaustion/fade panel. ──
const facJobs = new Map();
app.post('/api/forecast-accuracy/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
  const { pair = '', band } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `fac_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of facJobs) if (j.startedAt < Date.now() - 60 * 60_000) facJobs.delete(id);
  facJobs.set(jobId, { status: 'running', startedAt });
  const opts = { band: Number.isFinite(+band) ? +band : 0.05 };
  (async () => {
    const perPair = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const { bars, src } = await _intradayForAB(cfg);
          // Reuses the SAME cached export `/api/vol-forecast/compare-forge/:date`
          // reads (`_loadForgeVolCompare()`) — one file, one 5-min cache, read
          // twice from two different routes rather than loaded/parsed twice.
          const forgeAll = _loadForgeVolCompare();
          const key = cfg.name.toLowerCase();
          let forgeByDate = null;
          if (forgeAll) {
            forgeByDate = {};
            for (const [date, byPair] of Object.entries(forgeAll)) {
              const v = byPair[key];
              if (v) forgeByDate[date] = v;
            }
          }
          const fa = _forecastAccuracy(bars, { ...opts, pair: cfg.name, forgeByDate });
          if (fa.insufficient) { log.push(`${cfg.name}: insufficient (${fa.nDays}d)`); continue; }
          fa.src = src;
          perPair[cfg.name] = fa;
          const A = fa.panelA, B = fa.panelB;
          const forgeLog = A.forge ? ` / forge ${A.forge.hlExceed}% (n=${A.forge.nDays})` : '';
          log.push(`${cfg.name}: HL exceed feller ${A.feller.hlExceed}% / cog ${A.cog.hlExceed}% / recal ${A.recal.hlExceed}%${forgeLog} · reversal ${B.reversalOverMedian}× median (src ${src})`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perPair);
      if (!names.length) { facJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      facJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, perPair, pairs: names, log } });
    } catch (e) { facJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/forecast-accuracy/status/:jobId', (req, res) => {
  const job = facJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Reversion Proof — transparent per-day reversion-vs-line for ONE pair. Emits every
//    day's raw numbers (line, actual high/low, gap, win); the /day route returns that
//    London day's M1 candles so the page can draw the line on the candles. ──
const revProofJobs = new Map();
app.post('/api/reversion-proof/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
  const { pair = 'EURUSD', tolPips } = req.body || {};
  const cfg = WBT_INSTRUMENTS.find(i => i.name === pair.toUpperCase());
  if (!cfg) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `revp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of revProofJobs) if (j.startedAt < Date.now() - 60 * 60_000) revProofJobs.delete(id);
  revProofJobs.set(jobId, { status: 'running', startedAt });
  const opts = { pair: cfg.name, tolPips: Number.isFinite(+tolPips) ? +tolPips : 5 };
  (async () => {
    try {
      const { bars, src } = await _intradayForAB(cfg);
      const out = _reversionProof(bars, opts);
      if (out.insufficient) { revProofJobs.set(jobId, { status: 'error', error: `insufficient data (${out.nDays}d)`, startedAt }); return; }
      out.src = src;
      revProofJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...out } });
    } catch (e) { revProofJobs.set(jobId, { status: 'error', error: e?.message || String(e), startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/reversion-proof/status/:jobId', (req, res) => {
  const job = revProofJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});
}

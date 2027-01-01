// js/fillRealismRoutes.js: the fill-realism ladder and the honest-policy portfolio (COG's cell selection on honest 1-minute fills). Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountFillRealism() where the code stood.
import { BT_M1_DIR } from './volBacktestM1Engine.js';
import { WEEKLY_INSTRUMENTS as WBT_INSTRUMENTS, loadM1Resampled as _loadM1ForAB } from './weeklyVolBacktestEngine.js';
import { londonMidnightSec as _btLondonMidnightSec } from './volBacktestEngine.js';
import { fillRealismLadder as _fillRealismLadder } from './fillRealismEngine.js';
import { honestPolicy as _honestPolicy, netPortfolio as _netPortfolio } from './honestPolicyEngine.js';
import { pipSize as _pipSize } from './instrumentRegistry.js';
import { candles as _pxCandles } from './core/oanda.js';
import { sizePortfolio as _sizePortfolio } from './positionSizerEngine.js';
import express from 'express';
import fs from 'fs';

export function mountFillRealism(app, { fillJobs }) {
// ── Fill-Realism ladder — is the per-line tearsheet's Sharpe a fill artifact? ──
// Runs the SAME projected-band fade (computeBands+simulateEntry) at a LADDER of
// bar resolutions (1/15/60-min) per instrument. If OOS Sharpe collapses as bars
// get finer toward 1-min truth, the ~3.1 tearsheet is a coarse-bar / mark-to-close
// artifact. Heavy (streams M1 per step); run one pair first, then the book.
app.post('/api/fill-realism/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY && !fs.existsSync(BT_M1_DIR)) return res.status(500).json({ ok: false, error: 'No M1 source (OANDA_KEY / R2 / local parquet)' });
  const { pair = '', isFrac, steps } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const stepList = Array.isArray(steps) && steps.length ? steps.map(Number).filter(n => n > 0) : [1, 15, 60];
  const jobId = `fill_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of fillJobs) if (j.startedAt < Date.now() - 60 * 60_000) fillJobs.delete(id);
  fillJobs.set(jobId, { status: 'running', startedAt });
  const opts = { isFrac: Number.isFinite(+isFrac) ? +isFrac : 0.5 };
  (async () => {
    const perPair = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const barsByStep = {};
          for (const st of stepList) {
            try {
              const bars = await _loadM1ForAB(cfg.name.toLowerCase(), st);
              if (bars && bars.length > 2000) barsByStep[String(st)] = bars;
            } catch { /* skip this granularity */ }
          }
          if (Object.keys(barsByStep).length < 2) { log.push(`${cfg.name}: <2 granularities loaded`); continue; }
          const r = _fillRealismLadder(barsByStep, { ...opts, pair: cfg.name, assetClass: cfg.assetClass || 'fx' });
          if (r.insufficient) { log.push(`${cfg.name}: insufficient (${r.reason || 'data'})`); continue; }
          perPair[cfg.name] = r;
          const perS = r.steps.map(s => `${s}m ${r.perStep[s].oos.sharpe}(zd${r.perStep[s].zeroDurPct}%)`).join(' → ');
          log.push(`${cfg.name}: ${perS} · retained ${r.fracRetained} → ${r.artifact ? 'ARTIFACT' : 'holds'}`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perPair);
      if (!names.length) { fillJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      fillJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, steps: stepList, perPair, pairs: names, log } });
    } catch (e) { fillJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/fill-realism/status/:jobId', (req, res) => {
  const job = fillJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Honest-Policy Portfolio — COG's cell-selection on HONEST 1-min fills ──────
// Reproduces both COG-book ingredients (per-cell fade/follow/skip selection +
// multi-pair portfolio) but with honest 1-min TP/SL touch order — no favourable
// mark-to-close. If the netted equity curve is flat/negative, the selection needs
// the optimistic marking to exist; if it rises, it's a real conditional edge.
const honestJobs = new Map();
app.post('/api/honest-policy/run', express.json({ limit: '16kb' }), (req, res) => {
  if (!process.env.OANDA_KEY && !fs.existsSync(BT_M1_DIR)) return res.status(500).json({ ok: false, error: 'No M1 source (OANDA_KEY / R2 / local parquet)' });
  const { pair = '', isFrac, marginPct, minCellTrades, conditionOnVel } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `hon_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of honestJobs) if (j.startedAt < Date.now() - 60 * 60_000) honestJobs.delete(id);
  honestJobs.set(jobId, { status: 'running', startedAt });
  const opts = {
    isFrac: Number.isFinite(+isFrac) ? +isFrac : 0.5,
    marginPct: Number.isFinite(+marginPct) ? +marginPct : 0,
    minCellTrades: Number.isFinite(+minCellTrades) ? +minCellTrades : 30,
    conditionOnVel: conditionOnVel !== false,   // COG's line×approach-velocity cells (default on)
  };
  (async () => {
    const perPair = {}, selStreams = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const bars = await _loadM1ForAB(cfg.name.toLowerCase(), 1);   // TRUE 1-min M1
          if (!bars || bars.length < 20000) { log.push(`${cfg.name}: too few M1 bars`); continue; }
          const r = _honestPolicy(bars, { ...opts, pair: cfg.name, assetClass: cfg.assetClass || 'fx' });
          if (r.insufficient) { log.push(`${cfg.name}: insufficient (${r.nSessions}d)`); continue; }
          perPair[cfg.name] = { assetClass: r.assetClass, nKept: r.nKept, nCells: r.nCells, keptCells: r.keptCells, selected: { sharpe: r.selected.sharpe, days: r.selected.days, expectancy: r.selected.expectancy }, all: r.all };
          selStreams[cfg.name] = r.selected.byDate;
          log.push(`${cfg.name}: kept ${r.nKept}/${r.nCells} [${r.keptCells.map(c => c.key).join(',')}] · sel OOS Sharpe ${r.selected.sharpe}(${r.selected.days}d) · trade-all ${r.all.sharpe}`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perPair);
      if (!names.length) { honestJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      const portfolio = _netPortfolio(selStreams);
      honestJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, perPair, pairs: names, portfolio, log } });
    } catch (e) { honestJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/honest-policy/status/:jobId', (req, res) => {
  const job = honestJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});
// Position sizer — vol-based sizing off the forecast range. Pure engine passthrough,
// enriched with each pair's pip. POST { equity, riskPct, stopMult, maxHeatPct,
// positions:[{pair, rangePct, price?}] }. No forecast coupling — the range is supplied.
app.post('/api/position-size', express.json({ limit: '64kb' }), (req, res) => {
  try {
    const { equity, riskPct, stopMult, maxHeatPct, positions = [] } = req.body || {};
    if (!(+equity > 0) || !(+riskPct > 0)) return res.status(400).json({ ok: false, error: 'equity and riskPct (>0) required' });
    const enriched = positions.map(p => {
      let pip = p.pip; if (pip == null) { try { pip = _pipSize(p.pair); } catch { pip = null; } }
      return { pair: p.pair, rangePct: +p.rangePct, price: p.price != null ? +p.price : null, pip };
    });
    const out = _sizePortfolio({ equity: +equity, riskPct: +riskPct, stopMult: +stopMult || 1, maxHeatPct: maxHeatPct != null ? +maxHeatPct : null, positions: enriched });
    res.json({ ok: true, ...out });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
// One London day's M1 candles for the proof chart. ?pair=EURUSD&date=YYYY-MM-DD
app.get('/api/reversion-proof/day', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(500).json({ ok: false, error: 'OANDA_KEY not set' });
  const pair = String(req.query.pair || '').toUpperCase();
  const date = String(req.query.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ ok: false, error: 'date must be YYYY-MM-DD' });
  const cfg = WBT_INSTRUMENTS.find(i => i.name === pair);
  if (!cfg) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  try {
    const startSec = _btLondonMidnightSec(new Date(date + 'T12:00:00Z'));   // London midnight of the date
    const fromIso = new Date(startSec * 1000).toISOString();
    const toIso = new Date((startSec + 24 * 3600) * 1000).toISOString();
    let cs; try { cs = await _pxCandles(cfg.oanda, { granularity: 'M1', price: 'M', from: fromIso, to: toIso }, { timeoutMs: 30_000 }); }
    catch (e) { if (!e.status) throw e; return res.status(502).json({ ok: false, error: `OANDA M1 ${e.status}: ${(e.body || '').slice(0, 160)}` }); }
    const bars = cs
      .filter(c => c.complete !== false && c.mid)
      .map(c => ({ t: Math.floor(new Date(c.time).getTime() / 1000), open: +c.mid.o, high: +c.mid.h, low: +c.mid.l, close: +c.mid.c }))
      .filter(b => b.open > 0);
    res.json({ ok: true, pair, date, bars });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
}

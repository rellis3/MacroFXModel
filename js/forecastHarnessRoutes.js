// js/forecastHarnessRoutes.js: the honest forecast and live validation harnesses, the market-sense studies, and the trend-flip and VWAP reversion backtests. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountForecastHarnesses() where the code stood.
import { BT_M1_DIR, loadM1ForPair } from './volBacktestM1Engine.js';
import { HONEST_INSTRUMENTS, runHonestSuite } from './honestForecastEngine.js';
import { DEFAULTS as TREND_FLIP_DEFAULTS, runTrendFlipSummarized } from './trendFlipEngine.js';
import { fetchD1 as _btFetchD1 } from './volBacktestEngine.js';
import express from 'express';
import fs from 'fs';
import { instrument, oandaSymbol, resolveKey } from './instrumentRegistry.js';
import path from 'path';
import { runLiveValidation } from './liveValidationCore.js';
import { spawn } from 'child_process';

export function mountForecastHarnesses(app, { __dirname }) {
// ── Honest Forecast Harness ─────────────────────────────────────────────────
// Re-tests the daily vol/range forecast under honest fills + costs + a true
// IS/OOS split, and compares fade vs follow vs regime-gated entry at the
// exhaustion band. Same async-job pattern as /api/vol-backtest/run.
const hfJobs = new Map();
function _purgeStaleHfJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of hfJobs) if (job.startedAt < cutoff) hfJobs.delete(id);
}

app.post('/api/honest-forecast/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    dateFrom:      b.dateFrom || '',
    dateTo:        b.dateTo   || '',
    slMult:        num(b.slMult, 1.5),
    slopeThresh:   num(b.slopeThresh, 0.002),
    oosFrac:       Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    breachReclaim: b.breachReclaim === true || b.breachReclaim === 'true',
  };
  if (b.costPct !== undefined && b.costPct !== '') opts.costPct = num(b.costPct, undefined);
  if (b.slipPct !== undefined && b.slipPct !== '') opts.slipPct = num(b.slipPct, undefined);

  const instFilter = b.pair
    ? HONEST_INSTRUMENTS.filter(i => i.name === String(b.pair).toUpperCase())
    : undefined;

  const jobId     = `hf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleHfJobs();
  hfJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const { results, log } = await runHonestSuite(opts, instFilter ?? HONEST_INSTRUMENTS);
      if (!results.length) {
        hfJobs.set(jobId, { status: 'error', error: 'No results generated', log, startedAt });
        return;
      }
      hfJobs.set(jobId, { status: 'done', result: { results, log, opts }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[honest-forecast/run]', msg, e?.stack ?? '');
      hfJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/honest-forecast/status/:jobId', (req, res) => {
  const job = hfJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Market-Sense Studies (market-sense.html) ─────────────────────────────
// Runs analysis/market_sense_studies.mjs as a child process — the exact
// reviewed, pre-registered CLI harness behind MD files/MARKET_SENSE_TESTS.md
// (Lego Principle 1: import/execute the real thing, never a reimplementation
// that could drift from it). Needs OANDA_KEY — only reachable on Railway,
// sandboxed dev sessions 403. Same async-job pattern as /api/honest-forecast/*.
//
// S13–S16 are listed but marked `disabled`: their pre-registrations are in
// the MD file, but their harness code was removed from this script on
// 2026-09-18 (commit 32e04da, an unrelated "Batch 2" run) and has not been
// re-added — the catalog says so honestly rather than silently omitting them.
const MARKET_SENSE_STUDIES = [
  { id: 'S1',  title: 'VIX term structure inverts → the week gets wide' },
  { id: 'S2',  title: 'Stocks and bonds falling together (corr(SPX, Δ10Y) < −0.20)' },
  { id: 'S3',  title: 'Front-end shock (|Δ2Y 5d| top decile) → FX 5-day range' },
  { id: 'S4',  title: 'Oil 20d move ≥±10% → breakeven change, next 5/10/20 sessions' },
  { id: 'S5',  title: 'Broken-link resolution over the next 20 sessions (base rates)' },
  { id: 'S6',  title: '"Priced in": decision-day range vs the prior 2Y repricing' },
  { id: 'S7',  title: 'Data surprise |z| → release-session range, by family' },
  { id: 'S8',  title: 'Rotation: |NAS100 − US2000| 20d relative return, top decile' },
  { id: 'S9',  title: 'Two moves after the Fed: day 0 vs the next 5 / 20 sessions' },
  { id: 'S10', title: 'Crowded short in long bonds into the Fed' },
  { id: 'S11', title: 'Price vs 10Y yield spread: divergence vs alignment' },
  { id: 'S12', title: 'After FOMC: lead-up × surprise → SPX/dollar/gold (base-rate table)' },
  { id: 'S13', title: 'Does watching more pairs add breadth? (N vs N_eff)', disabled: true, note: 'pre-registered only — harness code not currently in the file' },
  { id: 'S14', title: 'Does a multi-year regime break precede anything?', disabled: true, note: 'pre-registered only — harness code not currently in the file' },
  { id: 'S15', title: 'The non-reaction: a big surprise, no move', disabled: true, note: 'pre-registered only — harness code not currently in the file' },
  { id: 'S16', title: 'Weird × technical, the conjunction', disabled: true, note: 'pre-registered only — harness code not currently in the file' },
  { id: 'S17', title: 'Gold/oil ratio (ln WTI/gold, 126d z): extreme → which leg gives way?' },
  { id: 'S18', title: 'AI-capex names vs 30Y yield: is MSFT’s yield-beta measurably smaller?' },
  { id: 'S19', title: 'Dispersion RESET: does a normalizing spread mean the theme is breaking?', note: 'D2 — executes the D1 harness with its mirror arm; needs no OANDA key of its own' },
];
const MS_RUNNABLE = new Set(MARKET_SENSE_STUDIES.filter(s => !s.disabled).map(s => s.id));
const MS_SCRIPT = path.join(__dirname, 'analysis', 'market_sense_studies.mjs');
const MS_OUT = path.join(__dirname, 'analysis', 'output', 'market_sense_studies.json');
const msJobs = new Map();
function _purgeStaleMsJobs() {
  const cutoff = Date.now() - 3 * 60 * 60_000;   // studies fetch CFTC/econ-surprise history too; give runs room
  for (const [id, job] of msJobs) if (job.startedAt < cutoff) msJobs.delete(id);
}
function _readMsOutput() {
  try { return JSON.parse(fs.readFileSync(MS_OUT, 'utf8')); } catch { return null; }
}

app.get('/api/market-sense/studies', (req, res) => res.json({ ok: true, studies: MARKET_SENSE_STUDIES }));

app.get('/api/market-sense/last', (req, res) => res.json({ ok: true, result: _readMsOutput() }));

app.post('/api/market-sense/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data (only runs where OANDA is reachable, e.g. Railway production)' });
  }
  const requested = Array.isArray(req.body?.studies) ? req.body.studies.filter(id => MS_RUNNABLE.has(id)) : [];
  const arg = requested.length && requested.length < MS_RUNNABLE.size ? requested.join(',') : '';   // empty -> the script runs everything it has

  const jobId = `ms_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleMsJobs();
  msJobs.set(jobId, { status: 'running', startedAt, log: [] });

  const child = spawn(process.execPath, arg ? [MS_SCRIPT, arg] : [MS_SCRIPT], { cwd: __dirname, env: process.env });
  let buf = '';
  const pushLines = chunk => {
    buf += chunk;
    const lines = buf.split('\n');
    buf = lines.pop();
    if (lines.length) msJobs.get(jobId)?.log.push(...lines);
  };
  child.stdout.on('data', d => pushLines(d.toString()));
  child.stderr.on('data', d => pushLines(d.toString()));
  child.on('error', e => msJobs.set(jobId, { status: 'error', startedAt, log: msJobs.get(jobId)?.log ?? [], error: e.message }));
  child.on('close', code => {
    const job = msJobs.get(jobId);
    if (!job) return;
    if (buf) job.log.push(buf);
    if (code === 0) {
      msJobs.set(jobId, { status: 'done', startedAt, log: job.log, result: _readMsOutput(), ranStudies: requested.length ? requested : [...MS_RUNNABLE] });
    } else {
      msJobs.set(jobId, { status: 'error', startedAt, log: job.log, error: `market_sense_studies.mjs exited with code ${code}` });
    }
  });

  res.json({ ok: true, jobId, ranStudies: requested.length ? requested : [...MS_RUNNABLE] });
});

app.get('/api/market-sense/status/:jobId', (req, res) => {
  const job = msJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  const elapsed = Math.round((Date.now() - job.startedAt) / 1000);
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed, log: job.log });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', elapsed, log: job.log, result: job.result, ranStudies: job.ranStudies });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, elapsed, log: job.log });
});

// ── Live Validation Harness ──────────────────────────────────────────────
// Runs js/liveValidationCore.js's runLiveValidation (also used by
// education/jordan_impulse_range_backtest/scripts/live_validation_harness.mjs
// — one shared core, per Lego Principle 1) against real OANDA M1 data.
// Only reachable on Railway (or anywhere OANDA_KEY actually resolves) —
// sandboxed dev sessions 403. Same async-job pattern as /api/honest-forecast/*.
const lvJobs = new Map();
function _purgeStaleLvJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of lvJobs) if (job.startedAt < cutoff) lvJobs.delete(id);
}

app.post('/api/live-validation/run', express.json({ limit: '64kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch live OANDA data' });
  }
  const pair = req.body?.pair === 'nq' ? 'nq' : req.body?.pair === 'gold' ? 'gold' : null;
  if (!pair) return res.status(400).json({ ok: false, error: 'pair must be gold|nq' });

  const jobId = `lv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleLvJobs();
  lvJobs.set(jobId, { status: 'running', startedAt, log: [] });

  (async () => {
    try {
      const job = lvJobs.get(jobId);
      const result = await runLiveValidation(pair, { onLog: msg => job.log.push(msg) });
      lvJobs.set(jobId, { status: 'done', result, startedAt, log: job.log });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[live-validation/run]', msg, e?.stack ?? '');
      lvJobs.set(jobId, { status: 'error', error: msg, startedAt, log: lvJobs.get(jobId)?.log ?? [] });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/live-validation/status/:jobId', (req, res) => {
  const job = lvJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000), log: job.log });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', result: job.result, log: job.log });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Trend-Flip Engine ────────────────────────────────────────────────────────
// HTF-bias-gated discrete flip entry (dayTypeCore, not the nulled EMA-stack
// idea) + ATR stop/fixed-RR target, walked on real M1 path. Single instrument
// per run (stage 1-3 of the honest-backtest discipline — no multi-pair sweep
// yet). Same async-job pattern as /api/honest-forecast.
const tfJobs = new Map();
function _purgeStaleTfJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, job] of tfJobs) if (job.startedAt < cutoff) tfJobs.delete(id);
}

app.post('/api/trend-flip/run', express.json({ limit: '256kb' }), (req, res) => {
  if (!process.env.OANDA_KEY) {
    return res.status(500).json({ ok: false, error: 'OANDA_KEY not set — cannot fetch D1 data' });
  }
  const b = req.body ?? {};
  const key = resolveKey(b.pair);
  if (!key) return res.status(400).json({ ok: false, error: `Unknown instrument "${b.pair}"` });

  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    dateFrom:    b.dateFrom || '',
    dateTo:      b.dateTo   || '',
    htfWin:      num(b.htfWin, TREND_FLIP_DEFAULTS.htfWin),
    htfThresh:   num(b.htfThresh, TREND_FLIP_DEFAULTS.htfThresh),
    ltfMinutes:  num(b.ltfMinutes, TREND_FLIP_DEFAULTS.ltfMinutes),
    ltfWin:      num(b.ltfWin, TREND_FLIP_DEFAULTS.ltfWin),
    weakThresh:  num(b.weakThresh, TREND_FLIP_DEFAULTS.weakThresh),
    ltfThresh:   num(b.ltfThresh, TREND_FLIP_DEFAULTS.ltfThresh),
    atrPeriod:   num(b.atrPeriod, TREND_FLIP_DEFAULTS.atrPeriod),
    atrMult:     num(b.atrMult, TREND_FLIP_DEFAULTS.atrMult),
    rr:          num(b.rr, TREND_FLIP_DEFAULTS.rr),
    oosFrac:     Math.min(Math.max(num(b.oosFrac, TREND_FLIP_DEFAULTS.oosFrac), 0.1), 0.6),
  };
  if (b.costPct !== undefined && b.costPct !== '') opts.costPct = num(b.costPct, undefined);
  if (b.slipPct !== undefined && b.slipPct !== '') opts.slipPct = num(b.slipPct, undefined);

  const jobId     = `tf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleTfJobs();
  tfJobs.set(jobId, { status: 'running', startedAt });

  (async () => {
    try {
      const assetClass = instrument(key).assetClass;
      const dailyBars = await _btFetchD1(oandaSymbol(key), 5000);
      if (!dailyBars?.length) throw new Error(`No D1 bars for ${key}`);
      const m1Packed = await loadM1ForPair(key, BT_M1_DIR);
      if (!m1Packed?.n) throw new Error(`No M1 data for ${key}`);

      const result = runTrendFlipSummarized(key, dailyBars, m1Packed, assetClass, opts);
      tfJobs.set(jobId, { status: 'done', result: { ...result, opts }, startedAt });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[trend-flip/run]', msg, e?.stack ?? '');
      tfJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/trend-flip/status/:jobId', (req, res) => {
  const job = tfJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── VWAP Reversion backtest (is VWAP a tradeable intraday fair-value level?) ──
// Runs the three modes (band_fade / vwap_bounce / band_follow) across pairs on
// real M1, true IS/OOS split, costs ON. Pooled per-trade t-stat (annualisation-
// free) + per-pair OOS Sharpe distribution. Engine is pure; M1 loaded here.
// Same async-job pattern as /api/honest-forecast/run.
const vwapJobs = new Map();
function _purgeStaleVwapJobs() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [id, j] of vwapJobs) if (j.startedAt < cutoff) vwapJobs.delete(id);
}
const VWAP_DEFAULT_PAIRS = ['eurusd', 'usdjpy', 'gbpusd', 'audusd', 'usdcad', 'usdchf', 'nzdusd', 'eurjpy', 'gbpjpy', 'gold'];
const _vwMean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const _vwStd  = a => { if (a.length < 2) return 0; const m = _vwMean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
function _vwPooled(arr) {
  const n = arr.length, m = _vwMean(arr), s = _vwStd(arr);
  return { n, mean: +m.toFixed(5), t: +(s > 0 ? m / (s / Math.sqrt(n)) : 0).toFixed(2),
           win: +(100 * arr.filter(x => x > 0).length / (n || 1)).toFixed(1), total: +arr.reduce((a, b) => a + b, 0).toFixed(2) };
}

app.post('/api/vwap-reversion/run', express.json({ limit: '256kb' }), (req, res) => {
  const b = req.body ?? {};
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const opts = {
    sessionAnchor: ['day', 'week', 'month'].includes(b.sessionAnchor) ? b.sessionAnchor : 'day',
    entryK:  num(b.entryK, 2.0),
    slK:     num(b.slK, 1.5),
    oosFrac: Math.min(Math.max(num(b.oosFrac, 0.4), 0.1), 0.6),
    costPct: b.costPct !== undefined && b.costPct !== '' ? num(b.costPct, 0.012) : 0.012,
    dateFrom: b.dateFrom || null, dateTo: b.dateTo || null,
  };
  const pairs = Array.isArray(b.pairs) && b.pairs.length
    ? b.pairs.map(p => String(p).toLowerCase().replace('/', ''))
    : (b.pair ? [String(b.pair).toLowerCase().replace('/', '')] : VWAP_DEFAULT_PAIRS);

  const jobId = `vw_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  _purgeStaleVwapJobs();
  vwapJobs.set(jobId, { status: 'running', startedAt, pairsTotal: pairs.length, pairsDone: 0 });

  (async () => {
    try {
      const { runVwapReversion, VWAP_MODES } = await import('./vwapReversionEngine.js');
      const pool = {}; for (const m of VWAP_MODES) pool[m] = { is: [], oos: [], perPairOosSharpe: [], pairsPos: 0, nPairs: 0 };
      const perPair = [];
      for (const pair of pairs) {
        let packed; try { packed = await loadM1ForPair(pair, BT_M1_DIR); } catch { packed = null; }
        if (!packed || !packed.n) { perPair.push({ pair, error: 'no M1 data' }); continue; }
        const row = { pair };
        for (const mode of VWAP_MODES) {
          const recs = runVwapReversion(packed, { ...opts, mode });
          const filled = recs.filter(r => r.filled).sort((a, z) => (a.date < z.date ? -1 : 1));
          if (!filled.length) { row[mode] = null; continue; }
          const cut = Math.floor(filled.length * (1 - opts.oosFrac));
          const splitDate = filled[cut]?.date;
          const isR = filled.filter(r => r.date < splitDate).map(r => r.pnl_pct);
          const oosR = filled.filter(r => r.date >= splitDate).map(r => r.pnl_pct);
          const oosStat = _vwPooled(oosR);
          const oosSharpe = _vwStd(oosR) > 0 ? _vwMean(oosR) / _vwStd(oosR) : 0;
          row[mode] = { is: _vwPooled(isR), oos: oosStat, oosSharpe: +oosSharpe.toFixed(3) };
          pool[mode].is.push(...isR); pool[mode].oos.push(...oosR);
          pool[mode].perPairOosSharpe.push(oosSharpe); pool[mode].nPairs++;
          if (oosSharpe > 0) pool[mode].pairsPos++;
        }
        perPair.push(row);
        const j = vwapJobs.get(jobId); if (j) { j.pairsDone++; vwapJobs.set(jobId, j); }
      }
      const summary = {};
      for (const m of VWAP_MODES) {
        const ps = [...pool[m].perPairOosSharpe].sort((a, z) => a - z);
        const med = ps.length ? (ps.length % 2 ? ps[ps.length >> 1] : (ps[(ps.length >> 1) - 1] + ps[ps.length >> 1]) / 2) : 0;
        summary[m] = { is: _vwPooled(pool[m].is), oos: _vwPooled(pool[m].oos),
                       oosMedianPairSharpe: +med.toFixed(3), pairsPos: pool[m].pairsPos, nPairs: pool[m].nPairs };
      }
      vwapJobs.set(jobId, { status: 'done', startedAt, result: { summary, perPair, opts, pairs } });
    } catch (e) {
      const msg = e?.message || String(e) || 'Unknown engine error';
      console.error('[vwap-reversion/run]', msg, e?.stack ?? '');
      vwapJobs.set(jobId, { status: 'error', error: msg, startedAt });
    }
  })();

  res.json({ ok: true, jobId });
});

app.get('/api/vwap-reversion/status/:jobId', (req, res) => {
  const job = vwapJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') {
    return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000),
                      pairsDone: job.pairsDone, pairsTotal: job.pairsTotal });
  }
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error });
});
}

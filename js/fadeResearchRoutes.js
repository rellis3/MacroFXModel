// js/fadeResearchRoutes.js: the fade research routes: forecast-style fade, pooled VuManChu fade, the σ A/B, the fade viewer and index RV-HAR σ. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountFadeResearch() where the code stood.
import { BT_M1_DIR } from './volBacktestM1Engine.js';
import { WEEKLY_INSTRUMENTS as WBT_INSTRUMENTS, loadM1Resampled as _loadM1ForAB } from './weeklyVolBacktestEngine.js';
import { fetchM1Range as _btFetchM1Range } from './volBacktestEngine.js';
import { fetchM1Gap as _fetchM1Gap } from './m1GapFill.js';
import { forecastStyleFade as _forecastStyleFade } from './forecastStyleFadeEngine.js';
import { inspectSession as _inspectSession, poolPortfolio as _poolPortfolio, pooledFade as _pooledFade, sigmaSeriesForSessions as _sigmaSeriesForSessions } from './pooledFadeEngine.js';
import { resampleTo as _resampleTo } from './barUtils.js';
import { rvHarSigma as _rvHarSigma } from './indexRvHar.js';
import { sessionsAt as _sessionsAt } from './fillRealismEngine.js';
import express from 'express';
import fs from 'fs';

export function mountFadeResearch(app, { _intradayForAB }) {
// ── Forecast-Style Fade — which forecaster's lines fade best? ─────────────────
// Runs the WT+VWAP-confirmed fade/follow against bands from 6 forecasters ×
// 4 line types, pools the matrix (trade-weighted) across all instruments.
const styleJobs = new Map();
app.post('/api/forecast-style-fade/run', express.json({ limit: '8kb' }), (req, res) => {
  if (!process.env.OANDA_KEY && !fs.existsSync(BT_M1_DIR)) return res.status(500).json({ ok: false, error: 'No M1 source (OANDA_KEY / R2 / local parquet)' });
  const { pair = '', isFrac, stopPips, trailR } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `style_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of styleJobs) if (j.startedAt < Date.now() - 60 * 60_000) styleJobs.delete(id);
  styleJobs.set(jobId, { status: 'running', startedAt });
  const opts = { isFrac: Number.isFinite(+isFrac) ? +isFrac : 0.5, stopPips: Number.isFinite(+stopPips) ? +stopPips : 5, trailR: Number.isFinite(+trailR) ? +trailR : 2.0 };
  (async () => {
    const perInst = {}, log = [];
    let BASES = null, LINES = null;
    // trade-weighted accumulators: pooled[basis][line][action] = { sumExpN, n, sumWinN }
    const pooled = {};
    try {
      for (const cfg of insts) {
        try {
          const { bars, src } = await _intradayForAB(cfg);
          const r = _forecastStyleFade(bars, { ...opts, pair: cfg.name, assetClass: cfg.assetClass || 'fx' });
          if (r.insufficient) { log.push(`${cfg.name}: insufficient (${r.nSessions}d)`); continue; }
          BASES = r.bases; LINES = r.lines;
          perInst[cfg.name] = { assetClass: r.assetClass, best: r.best };
          for (const b of r.bases) { pooled[b] ||= {}; for (const L of r.lines) { pooled[b][L] ||= { fade: { sumExpN: 0, n: 0, sumWinN: 0 }, follow: { sumExpN: 0, n: 0, sumWinN: 0 } };
            for (const act of ['fade', 'follow']) { const c = r.matrix[b][L][act]; if (c.n > 0 && c.exp != null) { const p = pooled[b][L][act]; p.sumExpN += c.exp * c.n; p.n += c.n; p.sumWinN += (c.win ?? 0) * c.n; } } } }
          log.push(`${cfg.name}: best ${r.best ? r.best.basis + '/' + r.best.line + '/' + r.best.action + ' exp ' + r.best.exp : '—'} (src ${src})`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perInst);
      if (!names.length) { styleJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      const matrix = {}; let best = null;
      for (const b of BASES) { matrix[b] = {}; for (const L of LINES) { matrix[b][L] = {};
        for (const act of ['fade', 'follow']) { const p = pooled[b][L][act]; const exp = p.n ? +(p.sumExpN / p.n).toFixed(4) : null; const win = p.n ? +(p.sumWinN / p.n).toFixed(1) : null; matrix[b][L][act] = { n: p.n, exp, win }; if (p.n >= 100 && exp != null && (best == null || exp > best.exp)) best = { basis: b, line: L, action: act, n: p.n, exp, win }; } } }
      styleJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, bases: BASES, lines: LINES, matrix, best, perInst, pairs: names, log } });
    } catch (e) { styleJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/forecast-style-fade/status/:jobId', (req, res) => {
  const job = styleJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Pooled VuManChu Fade — the trader's full method, validated on 1-min ────────
// VuManChu (WT+VWAP) on the 1-min chart; the trader's real exit (5-pip vol stop →
// trail from trailR·R → open target, close EOD); every confirmed trade across all
// instruments pooled into ONE equity curve, confirmed vs blind, cost ×1/×2/×3.
const poolJobs = new Map();
app.post('/api/pooled-fade/run', express.json({ limit: '8kb' }), (req, res) => {
  if (!process.env.OANDA_KEY && !fs.existsSync(BT_M1_DIR)) return res.status(500).json({ ok: false, error: 'No M1 source (OANDA_KEY / R2 / local parquet)' });
  const { pair = '', isFrac, stopPips, trailR, requireVwap } = req.body || {};
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : WBT_INSTRUMENTS;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `pool_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of poolJobs) if (j.startedAt < Date.now() - 60 * 60_000) poolJobs.delete(id);
  poolJobs.set(jobId, { status: 'running', startedAt });
  const opts = {
    isFrac: Number.isFinite(+isFrac) ? +isFrac : 0.5,
    stopPips: Number.isFinite(+stopPips) ? +stopPips : 5,
    trailR: Number.isFinite(+trailR) ? +trailR : 2.0,
    requireVwap: requireVwap !== false,
  };
  (async () => {
    const perInst = {}, confByInst = {}, blindByInst = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const bars = await _loadM1ForAB(cfg.name.toLowerCase(), 1);   // TRUE 1-min M1
          if (!bars || bars.length < 20000) { log.push(`${cfg.name}: too few M1 bars`); continue; }
          const r = _pooledFade(bars, { ...opts, pair: cfg.name, assetClass: cfg.assetClass || 'fx' });
          if (r.insufficient) { log.push(`${cfg.name}: insufficient (${r.nSessions}d)`); continue; }
          perInst[cfg.name] = { assetClass: r.assetClass, confirmed: r.perInst.confirmed, blind: r.perInst.blind };
          confByInst[cfg.name] = { cost: r.cost, trades: r.confirmedOOS };
          blindByInst[cfg.name] = { cost: r.cost, trades: r.blindOOS };
          log.push(`${cfg.name}: conf ${r.perInst.confirmed.n}t exp ${r.perInst.confirmed.exp} sh ${r.perInst.confirmed.sharpe} · blind exp ${r.perInst.blind.exp}`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perInst);
      if (!names.length) { poolJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      const confirmed = { x1: _poolPortfolio(confByInst, 1), x2: _poolPortfolio(confByInst, 2), x3: _poolPortfolio(confByInst, 3) };
      const blind = { x1: _poolPortfolio(blindByInst, 1), x2: _poolPortfolio(blindByInst, 2), x3: _poolPortfolio(blindByInst, 3) };
      poolJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, pairs: names, perInst, confirmed, blind, log } });
    } catch (e) { poolJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/pooled-fade/status/:jobId', (req, res) => {
  const job = poolJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── σ A/B — does a better-calibrated σ lift the fade on indices+gold? ──────────
// The horse race found HAR-RV far better than the platform's GARCH/HV for indices
// & gold — and those were the fade's WEAKEST instruments. This runs the SAME
// confirmed pooled fade under platform σ vs HAR σ, side by side, to test whether
// better-placed bands actually lift the edge (accuracy → edge, or not).
const volAbJobs = new Map();
app.post('/api/pooled-fade/volcompare', express.json({ limit: '8kb' }), (req, res) => {
  if (!process.env.OANDA_KEY && !fs.existsSync(BT_M1_DIR)) return res.status(500).json({ ok: false, error: 'No M1 source (OANDA_KEY / R2 / local parquet)' });
  const { pair = '', isFrac, stopPips, trailR } = req.body || {};
  // default universe = the instruments the horse race flagged (indices + gold)
  const NONFX = WBT_INSTRUMENTS.filter(i => (i.assetClass === 'index' || i.assetClass === 'commodity'));
  const insts = pair ? WBT_INSTRUMENTS.filter(i => i.name === pair.toUpperCase()) : NONFX;
  if (!insts.length) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  const jobId = `volab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of volAbJobs) if (j.startedAt < Date.now() - 60 * 60_000) volAbJobs.delete(id);
  volAbJobs.set(jobId, { status: 'running', startedAt });
  const opts = {
    isFrac: Number.isFinite(+isFrac) ? +isFrac : 0.5,
    stopPips: Number.isFinite(+stopPips) ? +stopPips : 5,
    trailR: Number.isFinite(+trailR) ? +trailR : 2.0,
    requireVwap: true,
  };
  (async () => {
    const perInst = {}, platByInst = {}, harByInst = {}, log = [];
    try {
      for (const cfg of insts) {
        try {
          const bars = await _loadM1ForAB(cfg.name.toLowerCase(), 1);   // TRUE 1-min
          if (!bars || bars.length < 20000) { log.push(`${cfg.name}: too few M1 bars`); continue; }
          const ac = cfg.assetClass || 'fx';
          const plat = _pooledFade(bars, { ...opts, pair: cfg.name, assetClass: ac, volSource: 'platform' });
          const har = _pooledFade(bars, { ...opts, pair: cfg.name, assetClass: ac, volSource: 'har' });
          if (plat.insufficient || har.insufficient) { log.push(`${cfg.name}: insufficient`); continue; }
          perInst[cfg.name] = { assetClass: ac, platform: plat.perInst.confirmed, har: har.perInst.confirmed };
          platByInst[cfg.name] = { cost: plat.cost, trades: plat.confirmedOOS };
          harByInst[cfg.name] = { cost: har.cost, trades: har.confirmedOOS };
          log.push(`${cfg.name}: platform sh ${plat.perInst.confirmed.sharpe} (n${plat.perInst.confirmed.n}) → HAR sh ${har.perInst.confirmed.sharpe} (n${har.perInst.confirmed.n})`);
        } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
      }
      const names = Object.keys(perInst);
      if (!names.length) { volAbJobs.set(jobId, { status: 'error', error: 'No pairs evaluated', log, startedAt }); return; }
      const platform = { x1: _poolPortfolio(platByInst, 1), x2: _poolPortfolio(platByInst, 2), x3: _poolPortfolio(platByInst, 3) };
      const har = { x1: _poolPortfolio(harByInst, 1), x2: _poolPortfolio(harByInst, 2), x3: _poolPortfolio(harByInst, 3) };
      volAbJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, ...opts, pairs: names, perInst, platform, har, log } });
    } catch (e) { volAbJobs.set(jobId, { status: 'error', error: e?.message || String(e), log, startedAt }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/pooled-fade/volcompare/status/:jobId', (req, res) => {
  const job = volAbJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Fade Viewer — inspect ONE session: forecast bands, the candle path, and the ──
// engine's read of every level (touched? confirmed? entry/exit/outcome). A trust
// tool: see whether the engine finds the fades correctly, chart + table.
const inspectJobs = new Map();
app.post('/api/fade-inspect/run', express.json({ limit: '8kb' }), (req, res) => {
  if (!process.env.OANDA_KEY && !fs.existsSync(BT_M1_DIR)) return res.status(500).json({ ok: false, error: 'No M1 source (OANDA_KEY / R2 / local parquet)' });
  const { pair = '', date = '', volSource = 'platform' } = req.body || {};
  const cfg = WBT_INSTRUMENTS.find(i => i.name === (pair || '').toUpperCase());
  if (!cfg) return res.status(400).json({ ok: false, error: `Unknown pair: ${pair}` });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ ok: false, error: 'date must be YYYY-MM-DD' });
  const jobId = `insp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  for (const [id, j] of inspectJobs) if (j.startedAt < Date.now() - 60 * 60_000) inspectJobs.delete(id);
  inspectJobs.set(jobId, { status: 'running', startedAt });
  (async () => {
    const log = [];
    try {
      let bars = await _loadM1ForAB(cfg.name.toLowerCase(), 1);   // TRUE 1-min (parquet snapshot)
      if (!bars || bars.length < 20000) { inspectJobs.set(jobId, { status: 'error', error: 'Too few M1 bars', startedAt, log }); return; }
      const ac = cfg.assetClass || 'fx';
      let sess = _sessionsAt(bars, 22);
      // The parquet snapshot is frozen (ends whenever it was last uploaded). If the
      // requested day is past its end, gap-fill the window from OANDA live M1 so the
      // viewer can show recent/yesterday's session (same source the plan producer uses).
      const parquetLast = sess.at(-1)?.date;
      if (!sess.some(s => s.date === date) && date > (parquetLast || '') && process.env.OANDA_KEY) {
        const lastSec = bars.at(-1).time;
        const nowSec = Math.floor(Date.now() / 1000);
        const toSec = Math.min(nowSec, Math.floor(Date.parse(`${date}T23:00:00Z`) / 1000));
        log.push(`Parquet ends ${parquetLast}; gap-filling ${cfg.oanda} M1 from OANDA → ${date}…`);
        const gap = await _fetchM1Gap(cfg.oanda, lastSec + 60, toSec, _btFetchM1Range, { onLog: m => log.push(m) });
        if (gap.length) { bars = bars.concat(gap); sess = _sessionsAt(bars, 22); log.push(`Appended ${gap.length} live M1 bars (now ends ${sess.at(-1)?.date}).`); }
      }
      const idx = sess.findIndex(s => s.date === date);
      if (idx < 0) { inspectJobs.set(jobId, { status: 'error', error: `No session on ${date} — data covers ${sess[0]?.date}…${sess.at(-1)?.date}${process.env.OANDA_KEY ? ' (weekend/holiday, or future?)' : '. OANDA_KEY not set, so live days past the parquet snapshot cannot be fetched.'}`, startedAt, log }); return; }
      if (idx < 40) { inspectJobs.set(jobId, { status: 'error', error: 'Date too early — need ≥40 prior sessions for σ warmup', startedAt, log }); return; }
      const d1 = sess.map(s => ({ open: s.open, high: s.high, low: s.low, close: s.close }));
      const vs = volSource === 'har' ? 'har' : 'platform';
      const sig = _sigmaSeriesForSessions(sess, d1, ac, vs);
      const insp = _inspectSession(sess[idx], sig[idx], { pair: cfg.name, assetClass: ac });
      if (insp.insufficient) { inspectJobs.set(jobId, { status: 'error', error: 'Session had too few bars to inspect', startedAt, log }); return; }
      // candles for the chart — the session's own 1-min bars
      const candles = sess[idx].bars.map(b => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }));
      const live = date > (parquetLast || '');
      inspectJobs.set(jobId, { status: 'done', startedAt, result: { ok: true, volSource: vs, live, dataThrough: sess.at(-1)?.date, ...insp, candles, prevClose: sess[idx - 1]?.close ?? null, log } });
    } catch (e) { inspectJobs.set(jobId, { status: 'error', error: e?.message || String(e), startedAt, log }); }
  })();
  res.json({ ok: true, jobId });
});
app.get('/api/fade-inspect/status/:jobId', (req, res) => {
  const job = inspectJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found or expired' });
  if (job.status === 'running') return res.json({ ok: true, status: 'running', elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  if (job.status === 'done') return res.json({ ok: true, status: 'done', ...job.result });
  return res.status(500).json({ ok: false, status: 'error', error: job.error, log: job.log });
});

// ── Index RV-HAR σ — the VALIDATED realized-vol HAR (5-min path), for the COG ──
// export + COG chart index lines. Loads the 5-min parquet + gap-fills from OANDA to
// now (so σ is current, not the stale snapshot), builds realised variance from the
// intraday PATH, runs the forward-HAR machinery. Returns annualised σ per index +
// nDays + dataThrough; the client applies a plausibility guard vs GARCH. Cached in
// memory by London date so repeat page loads are instant. Index instruments only.
const _rvHarCache = { date: null, data: null };
const _indexInsts = () => WBT_INSTRUMENTS.filter(i => (i.assetClass === 'index'));
let _rvHarJob = null;
app.get('/api/vol-forecast/rv-har', async (req, res) => {
  const todayISO = new Date().toISOString().slice(0, 10);
  if (_rvHarCache.date === todayISO && _rvHarCache.data && !req.query.force) return res.json({ ok: true, cached: true, ...(_rvHarCache.data) });
  if (!process.env.OANDA_KEY && !fs.existsSync(BT_M1_DIR)) return res.status(500).json({ ok: false, error: 'No M1 source (OANDA_KEY / R2 / local parquet)' });
  if (_rvHarJob) { try { const d = await _rvHarJob; return res.json({ ok: true, ...d }); } catch (e) { return res.status(500).json({ ok: false, error: e?.message || String(e) }); } }
  _rvHarJob = (async () => {
    const indices = {}, log = [];
    const nowSec = Math.floor(Date.now() / 1000);
    for (const cfg of _indexInsts()) {
      try {
        let bars = await _loadM1ForAB(cfg.name.toLowerCase(), 5);   // 5-min parquet (snapshot)
        if (!bars || bars.length < 2000) { log.push(`${cfg.name}: too few 5m bars (${bars?.length || 0})`); continue; }
        // gap-fill to now from OANDA (1-min → resampled to 5-min) so σ is current
        if (process.env.OANDA_KEY) {
          const lastSec = bars.at(-1).time;
          if (nowSec - lastSec > 3600) {
            const gap1m = await _fetchM1Gap(cfg.oanda, lastSec + 60, nowSec, _btFetchM1Range, { onLog: m => log.push(`${cfg.name}: ${m}`) });
            if (gap1m.length) { const gap5 = _resampleTo(gap1m, 5).filter(b => b.time > lastSec); bars = bars.concat(gap5); log.push(`${cfg.name}: +${gap5.length} live 5m bars`); }
          }
        }
        const r = _rvHarSigma(bars);
        if (r.insufficient) { log.push(`${cfg.name}: insufficient (${r.nDays}d)`); continue; }
        indices[cfg.name] = { volAnnual: r.volAnnual, nDays: r.nDays, dataThrough: r.lastDate };
        log.push(`${cfg.name}: RV-HAR σ ${r.volAnnual}% (through ${r.lastDate}, ${r.nDays}d)`);
      } catch (e) { log.push(`${cfg.name}: ${e?.message}`); }
    }
    const data = { indices, computedAt: new Date().toISOString(), dateISO: todayISO, log };
    _rvHarCache.date = todayISO; _rvHarCache.data = data;
    return data;
  })();
  try { const d = await _rvHarJob; res.json({ ok: true, ...d }); }
  catch (e) { res.status(500).json({ ok: false, error: e?.message || String(e) }); }
  finally { _rvHarJob = null; }
});
}

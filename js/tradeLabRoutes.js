// js/tradeLabRoutes.js: the Trade Lab research page backend and the VuManChu two-timeframe pane. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountTradeLab() where the code stood.
import { AGREE_MODES as VM_AGREE_MODES, TF_SECONDS as VM_TF_SECONDS, renderVumanchuMtfPNG, renderVumanchuMtfSVG, vumanchuMtfCaption } from './vumanchuMtf.js';
import { vumanchuMtfData } from './vumanchuMtf.js';   // missed by the 2027-01-01 move (a `...name` use): added
import { MIN_BARS as VM_MIN_BARS, renderVumanchuPNG, vumanchuCaption } from './vumanchuChart.js';
import { resampleTo as _resampleTo } from './barUtils.js';
import express from 'express';
import { findImpulseRetracements } from './impulseRetracementGeometry.js';
import fs from 'fs';
import { instrument } from './instrumentRegistry.js';
import { loadFullArchivePacked, loadTradeLabBars } from './tradeLabDataSource.js';
import path from 'path';
import { resampleBars as plResampleBars } from './patternEngine.js';
import { runImpulseEmaRange } from './impulseEmaRangeV1Engine.js';
import { winRate } from './metricsCore.js';

export function mountTradeLab(app, { _VM_GRAN, __dirname, _fetchVumanchuBars, _vmChartCache, sendTelegramPhoto, state }) {
// ── Trade Lab — visual research page backend ──────────────────────────────────
// GET  /api/trade-lab/candles?instrument=gold|nq&from=<iso>&to=<iso>[&tf=1]
//   Serves real M1 bars for the requested window, stitching the frozen R2
//   archive with a LIVE OANDA (then Yahoo) fetch for anything the archive
//   doesn't reach yet — see js/tradeLabDataSource.js. Optionally resamples to
//   `tf` minutes. Live fetch failures are reported in the response, never
//   silently swallowed (`liveStatus`/`liveError`).
app.get('/api/trade-lab/candles', async (req, res) => {
  try {
    const instrument = req.query.instrument === 'nq' ? 'nq' : req.query.instrument === 'gold' ? 'gold' : null;
    if (!instrument) return res.status(400).json({ error: 'instrument must be gold|nq' });
    const fromSec = Math.floor(new Date(String(req.query.from || '')).getTime() / 1000);
    const toSec = Math.floor(new Date(String(req.query.to || '')).getTime() / 1000);
    if (!Number.isFinite(fromSec) || !Number.isFinite(toSec) || toSec <= fromSec) {
      return res.status(400).json({ error: 'from/to must be valid ISO timestamps with to > from' });
    }
    if (toSec - fromSec > 45 * 86400) return res.status(400).json({ error: 'window too large (max 45 days) — the trade lab is for zoomed-in trade review, not full-history backtesting' });

    const tfMin = Math.max(1, Math.min(60, Number(req.query.tf) || 1));
    const { bars, source, archiveTo, liveStatus, liveError } = await loadTradeLabBars(instrument, fromSec, toSec);
    const outBars = tfMin === 1 ? bars : _resampleTo(bars, tfMin);
    res.json({
      instrument, tf: tfMin, from: fromSec, to: toSec,
      source, archiveTo, liveStatus, liveError,
      bars: outBars,
    });
  } catch (err) {
    console.error('[trade-lab/candles]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// GET /api/trade-lab/geometry?instrument=gold|nq
//   Serves the precomputed full-10-year-archive geometry summary (unsupervised
//   k-means clusters, size-vs-retrace buckets, EMA-agreement stats — see
//   education/jordan_trade_geometry/RESULTS.md for how these were produced).
//   Static file read, cached in memory — this is context for the research
//   panel, not recomputed per request.
const _tradeLabGeomCache = new Map();
app.get('/api/trade-lab/geometry', (req, res) => {
  const instrument = req.query.instrument === 'nq' ? 'nq' : req.query.instrument === 'gold' ? 'gold' : null;
  if (!instrument) return res.status(400).json({ error: 'instrument must be gold|nq' });
  try {
    if (!_tradeLabGeomCache.has(instrument)) {
      const p = path.join(__dirname, 'education', 'jordan_trade_geometry', 'data', `${instrument}.geometry.json`);
      _tradeLabGeomCache.set(instrument, JSON.parse(fs.readFileSync(p, 'utf8')));
    }
    res.json(_tradeLabGeomCache.get(instrument));
  } catch (err) {
    res.status(404).json({ error: `geometry summary not found for ${instrument}: ${err.message}` });
  }
});

// POST /api/trade-lab/geometry-window — body: { instrument, from, to, tf? }
//   Runs the SAME impulse/retracement detector (js/impulseRetracementGeometry.js)
//   on just the requested window's bars, so the chart can overlay real detected
//   impulses + their turning points directly on whatever's currently loaded —
//   a small, bounded computation (a window of weeks, not the 10y archive), so
//   this is a plain synchronous request, not the async-job pattern.
app.post('/api/trade-lab/geometry-window', express.json({ limit: '8kb' }), async (req, res) => {
  try {
    const { instrument, from, to, tf = 1 } = req.body ?? {};
    const key = instrument === 'nq' ? 'nq' : instrument === 'gold' ? 'gold' : null;
    if (!key) return res.status(400).json({ error: 'instrument must be gold|nq' });
    const fromSec = Math.floor(new Date(String(from)).getTime() / 1000);
    const toSec = Math.floor(new Date(String(to)).getTime() / 1000);
    if (!Number.isFinite(fromSec) || !Number.isFinite(toSec) || toSec <= fromSec) {
      return res.status(400).json({ error: 'from/to must be valid ISO timestamps with to > from' });
    }
    const { bars, source, liveStatus, liveError } = await loadTradeLabBars(key, fromSec, toSec);
    const tfMin = Math.max(1, Math.min(60, Number(tf) || 1));
    const workBars = tfMin === 1 ? bars : _resampleTo(bars, tfMin);
    const occurrences = findImpulseRetracements(workBars, {});
    res.json({ instrument: key, tf: tfMin, source, liveStatus, liveError, nBars: workBars.length, occurrences });
  } catch (err) {
    console.error('[trade-lab/geometry-window]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// GET /api/trade-lab/similar-trades?instrument=gold|nq&dir=up|down[&refSize=3.4][&outcome=continued][&limit=24][&sort=recent|closest]
//   Scans the FULL 10-year archive once (cached in memory per instrument —
//   ~65k occurrences at M5, ~200ms to compute, see js/impulseRetracementGeometry.js)
//   and returns the trades matching the CURRENT one's shape (same direction,
//   closest impulse size) so the page can browse other real historical
//   examples that look like it — not just the one window currently loaded.
const _tradeLabArchiveOccCache = new Map();   // instrument -> Promise<Occurrence[]>
async function _archiveOccurrences(instrument) {
  if (!_tradeLabArchiveOccCache.has(instrument)) {
    _tradeLabArchiveOccCache.set(instrument, (async () => {
      const packed = await loadFullArchivePacked(instrument);
      if (!packed || !packed.n) return [];
      const bars = plResampleBars(packed, 5);   // M5 — matches education/jordan_trade_geometry's own analysis
      return findImpulseRetracements(bars, {});
    })());
  }
  return _tradeLabArchiveOccCache.get(instrument);
}
app.get('/api/trade-lab/similar-trades', async (req, res) => {
  try {
    const instrument = req.query.instrument === 'nq' ? 'nq' : req.query.instrument === 'gold' ? 'gold' : null;
    if (!instrument) return res.status(400).json({ error: 'instrument must be gold|nq' });
    const dir = req.query.dir === 'down' ? 'down' : req.query.dir === 'up' ? 'up' : null;
    if (!dir) return res.status(400).json({ error: 'dir must be up|down' });
    const outcome = ['continued', 'invalidated', 'timeout', 'any'].includes(req.query.outcome) ? req.query.outcome : 'continued';
    const refSize = Number(req.query.refSize);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 24));
    const sort = req.query.sort === 'recent' ? 'recent' : 'closest';

    const all = await _archiveOccurrences(instrument);
    let matches = all.filter(o => o.dir === dir && (outcome === 'any' || o.outcome === outcome));
    if (sort === 'closest' && Number.isFinite(refSize)) {
      matches = matches.slice().sort((a, b) => Math.abs(a.legAtrMult - refSize) - Math.abs(b.legAtrMult - refSize));
    } else {
      matches = matches.slice().sort((a, b) => b.time - a.time);   // most recent first
    }
    res.json({
      instrument, dir, outcome, refSize: Number.isFinite(refSize) ? refSize : null, total: matches.length,
      trades: matches.slice(0, limit).map(o => ({
        aTime: o.aTime, bTime: o.bTime, turnTime: o.turnTime,
        aPrice: o.aPrice, bPrice: o.bPrice, dir: o.dir,
        legAtrMult: +o.legAtrMult.toFixed(3), retraceFrac: +o.retraceFrac.toFixed(4),
        outcome: o.outcome, emaAgreeAtTurn: o.emaAgreeAtTurn,
      })),
    });
  } catch (err) {
    console.error('[trade-lab/similar-trades]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// GET /api/trade-lab/strategy-trades?instrument=gold|nq[&outcome=win|loss|all][&limit=20][&offset=0][&sort=recent|oldest]
//   Every trade the MECHANISED continuation rule (js/impulseEmaRangeV1Engine.js
//   — impulse detected, EMA agrees, retracement band entry, structural stop,
//   fixed RR target) would have taken across the full 10-year archive. This is
//   "assume the rule is correct, show me everywhere it would have fired" —
//   the honest backtest already ran (education/jordan_impulse_range_backtest/
//   RESULTS.md — net negative, Sharpe -5.99/-2.49) — this endpoint is the
//   visual/browsing companion to that, not a claim the rule is profitable.
//   Cached in memory per instrument (the engine takes a few seconds to run
//   over 10 years of M1 — too slow to redo per request).
const _tradeLabStrategyCache = new Map();   // instrument -> Promise<trades[]>
async function _strategyTrades(instrument) {
  if (!_tradeLabStrategyCache.has(instrument)) {
    _tradeLabStrategyCache.set(instrument, (async () => {
      const packed = await loadFullArchivePacked(instrument);
      if (!packed || !packed.n) return [];
      const { trades } = runImpulseEmaRange(packed, { instrument });
      // entryFrac: where the entry sits between the leg's origin and extreme —
      // the same retraceFrac measure used everywhere else on this page, plus a
      // one-line "which Fib zone" description for the trade list.
      return trades.map(t => {
        const span = t.legExtreme - t.legOrigin;
        const entryFrac = span !== 0 ? Math.abs(t.legExtreme - t.entry) / Math.abs(span) : null;
        const pct = entryFrac != null ? Math.round(entryFrac * 100) : null;
        const fibText = pct == null ? 'n/a'
          : pct <= 45 ? `near the 38.2% retracement (${pct}%)`
          : pct <= 70 ? `near the 61.8% golden-pocket retracement (${pct}%)`
          : `deep, near the 88.6% retracement (${pct}%)`;
        return { ...t, entryFrac: entryFrac != null ? +entryFrac.toFixed(4) : null, fibText };
      });
    })());
  }
  return _tradeLabStrategyCache.get(instrument);
}
app.get('/api/trade-lab/strategy-trades', async (req, res) => {
  try {
    const instrument = req.query.instrument === 'nq' ? 'nq' : req.query.instrument === 'gold' ? 'gold' : null;
    if (!instrument) return res.status(400).json({ error: 'instrument must be gold|nq' });
    const outcomeFilter = ['win', 'loss', 'all'].includes(req.query.outcome) ? req.query.outcome : 'all';
    const sort = req.query.sort === 'oldest' ? 'oldest' : 'recent';
    const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const all = await _strategyTrades(instrument);
    let filtered = outcomeFilter === 'all' ? all : all.filter(t => t.outcome === outcomeFilter);
    filtered = sort === 'oldest' ? filtered : filtered.slice().reverse();
    res.json({
      instrument, outcomeFilter, sort, total: filtered.length,
      winRate: all.length ? +(all.filter(t => t.outcome === 'win').length / all.length * 100).toFixed(1) : null,
      trades: filtered.slice(offset, offset + limit),
    });
  } catch (err) {
    console.error('[trade-lab/strategy-trades]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// POST /api/vumanchu/chart/send — push the pane to Telegram on demand.
// Body: { symbol, tf?, bars?, caption?, token?, chatId? } (creds default to the
// monitor's configured bot). Used by the dashboard's "Send to Telegram" button.
app.post('/api/vumanchu/chart/send', express.json({ limit: '4kb' }), async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ error: 'OANDA_KEY not configured' });
  const { symbol, tf = 'M15', bars: nBars = 160, caption = '', token, chatId } = req.body ?? {};
  const tok = token || state.tg?.token, cid = chatId || state.tg?.chatId;
  if (!symbol) return res.status(400).json({ error: 'symbol required' });
  if (!tok || !cid) return res.status(400).json({ error: 'No Telegram credentials configured' });
  const gran = String(tf).toUpperCase();
  if (!_VM_GRAN.has(gran)) return res.status(400).json({ error: `Unsupported tf: ${gran}` });
  try {
    const displayBars = Math.min(1000, Math.max(VM_MIN_BARS, Number(nBars) || 160));
    const bars = await _fetchVumanchuBars(symbol, gran, Math.min(4900, displayBars + 240));
    if (bars.length < VM_MIN_BARS) return res.status(422).json({ error: `Only ${bars.length} bars at ${gran}` });
    const opts = { displayBars, title: symbol, subtitle: `${gran} · ${displayBars} bars`, width: 1100, height: 400 };
    const png = renderVumanchuPNG(bars, opts);
    const cap = [vumanchuCaption(bars, opts), String(caption).slice(0, 600)].filter(Boolean).join('\n');
    const ok = await sendTelegramPhoto(tok, cid, png, cap);
    res.json({ ok, bytes: png.length, caption: cap });
  } catch (err) {
    console.error('[vumanchu/chart/send]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// ── VuManChu MTF — two timeframes on one pane ─────────────────────────────────
// GET /api/vumanchu/mtf?symbol=EUR/USD&fast=M5&slow=M30[&bars=200]
//   [&agree=level|direction|zone][&format=png|svg|json][&w=&h=&tz=]
//
// The x-axis is the FAST timeframe; the slow wave is step-held onto it CAUSALLY
// (each fast bar shows the last CLOSED slow bar), so the picture never shows a
// slow reading before it existed. See js/vumanchuMtf.js for why `level` is the
// default rather than the more intuitive `direction`.
//
// Sizing is the real constraint. The slow series needs its OWN warm-up, so it
// must reach back over the whole fast window PLUS that warm-up — hence the
// span-based count below rather than "same number of bars".
const _MTF_WARM_SLOW = 220;   // slow bars of warm-up beyond the visible span
app.get('/api/vumanchu/mtf', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ error: 'OANDA_KEY not configured' });
  const symbol = req.query.symbol;
  if (!symbol) return res.status(400).json({ error: 'symbol param required' });
  const fastTf = String(req.query.fast || 'M5').toUpperCase();
  const slowTf = String(req.query.slow || 'M30').toUpperCase();
  for (const [k, v] of [['fast', fastTf], ['slow', slowTf]]) {
    if (!_VM_GRAN.has(v)) return res.status(400).json({ error: `Unsupported ${k} tf: ${v} (${[..._VM_GRAN].join('/')})` });
  }
  const fastSec = VM_TF_SECONDS[fastTf], slowSec = VM_TF_SECONDS[slowTf];
  if (!(slowSec > fastSec)) {
    return res.status(400).json({ error: `slow (${slowTf}) must be a COARSER timeframe than fast (${fastTf})` });
  }
  const format = String(req.query.format || 'png').toLowerCase();
  if (!['png', 'svg', 'json'].includes(format)) return res.status(400).json({ error: 'format must be png|svg|json' });
  const agree = String(req.query.agree || 'level');
  if (!VM_AGREE_MODES.includes(agree)) return res.status(400).json({ error: `agree must be ${VM_AGREE_MODES.join('|')}` });

  const clamp = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : dflt; };
  const displayBars = clamp(req.query.bars, VM_MIN_BARS, 1000, 200);
  const opts = {
    displayBars, agreeMode: agree,
    width:  clamp(req.query.w, 320, 2400, 1200),
    height: clamp(req.query.h, 200, 1200, 460),
    tzOffsetMin: clamp(req.query.tz, -840, 840, 0),
    fastSec, slowSec, fastLabel: fastTf, slowLabel: slowTf,
    title: String(req.query.title || symbol).slice(0, 40),
  };

  const fastCount = Math.min(4900, displayBars + 240);
  // Slow bars needed to span the fast window, plus the slow series' own warm-up.
  const slowCount = Math.min(4900, Math.ceil(fastCount * fastSec / slowSec) + _MTF_WARM_SLOW);
  const cacheKey = `mtf_${format}_${symbol}_${fastTf}_${slowTf}_${JSON.stringify(opts)}`;
  const ttl = fastSec >= 3600 ? 5 * 60_000 : 45_000;
  const hit = _vmChartCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < ttl) {
    if (format === 'json') return res.json(hit.data);
    res.type(format === 'svg' ? 'image/svg+xml' : 'image/png');
    res.set('Cache-Control', `public, max-age=${Math.floor(ttl / 1000)}`);
    return res.send(hit.data);
  }

  try {
    const [fastBars, slowBars] = await Promise.all([
      _fetchVumanchuBars(symbol, fastTf, fastCount),
      _fetchVumanchuBars(symbol, slowTf, slowCount),
    ]);
    for (const [k, b] of [[fastTf, fastBars], [slowTf, slowBars]]) {
      if (b.length < VM_MIN_BARS) return res.status(422).json({ error: `Only ${b.length} ${k} bars available; need ≥${VM_MIN_BARS}` });
    }
    const data = format === 'json'
      ? { symbol, ...vumanchuMtfData(fastBars, slowBars, opts), caption: vumanchuMtfCaption(fastBars, slowBars, opts) }
      : format === 'svg' ? renderVumanchuMtfSVG(fastBars, slowBars, opts)
      : renderVumanchuMtfPNG(fastBars, slowBars, opts);
    _vmChartCache.set(cacheKey, { data, ts: Date.now() });
    if (_vmChartCache.size > 120) _vmChartCache.delete(_vmChartCache.keys().next().value);
    if (format === 'json') return res.json(data);
    res.type(format === 'svg' ? 'image/svg+xml' : 'image/png');
    res.set('Cache-Control', `public, max-age=${Math.floor(ttl / 1000)}`);
    return res.send(data);
  } catch (err) {
    console.error('[vumanchu/mtf]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// POST /api/vumanchu/mtf/send — push the MTF pane to Telegram.
app.post('/api/vumanchu/mtf/send', express.json({ limit: '4kb' }), async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ error: 'OANDA_KEY not configured' });
  const { symbol, fast = 'M5', slow = 'M30', bars: nBars = 200, agree = 'level', caption = '', token, chatId } = req.body ?? {};
  const tok = token || state.tg?.token, cid = chatId || state.tg?.chatId;
  if (!symbol) return res.status(400).json({ error: 'symbol required' });
  if (!tok || !cid) return res.status(400).json({ error: 'No Telegram credentials configured' });
  const fastTf = String(fast).toUpperCase(), slowTf = String(slow).toUpperCase();
  if (!_VM_GRAN.has(fastTf) || !_VM_GRAN.has(slowTf)) return res.status(400).json({ error: 'Unsupported timeframe' });
  const fastSec = VM_TF_SECONDS[fastTf], slowSec = VM_TF_SECONDS[slowTf];
  if (!(slowSec > fastSec)) return res.status(400).json({ error: `slow (${slowTf}) must be coarser than fast (${fastTf})` });
  if (!VM_AGREE_MODES.includes(String(agree))) return res.status(400).json({ error: `agree must be ${VM_AGREE_MODES.join('|')}` });
  try {
    const displayBars = Math.min(1000, Math.max(VM_MIN_BARS, Number(nBars) || 200));
    const fastCount = Math.min(4900, displayBars + 240);
    const slowCount = Math.min(4900, Math.ceil(fastCount * fastSec / slowSec) + _MTF_WARM_SLOW);
    const [fastBars, slowBars] = await Promise.all([
      _fetchVumanchuBars(symbol, fastTf, fastCount),
      _fetchVumanchuBars(symbol, slowTf, slowCount),
    ]);
    if (fastBars.length < VM_MIN_BARS || slowBars.length < VM_MIN_BARS) {
      return res.status(422).json({ error: `Not enough bars (${fastBars.length} ${fastTf}, ${slowBars.length} ${slowTf})` });
    }
    const opts = { displayBars, agreeMode: String(agree), fastSec, slowSec, fastLabel: fastTf, slowLabel: slowTf, title: symbol, width: 1100, height: 420 };
    const png = renderVumanchuMtfPNG(fastBars, slowBars, opts);
    const cap = [vumanchuMtfCaption(fastBars, slowBars, opts), String(caption).slice(0, 500)].filter(Boolean).join('\n');
    const ok = await sendTelegramPhoto(tok, cid, png, cap);
    res.json({ ok, bytes: png.length, caption: cap });
  } catch (err) {
    console.error('[vumanchu/mtf/send]', err.message);
    res.status(502).json({ error: err.message });
  }
});
}

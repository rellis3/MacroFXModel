// js/qmrGoldJournalRoutes.js: the NQ-QMR parameter optimizer and walk-forward retrain, the gold backtest trades store and the gold live trade journal. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the body below is the old server.js text, not re-indented. server.js calls mountQmrGoldJournal() where the code stood.
import express from 'express';
import fs from 'fs';
import { instrument } from './instrumentRegistry.js';
import path from 'path';

export function mountQmrGoldJournal(app, { NQ_QMR_DEFAULTS, NQ_QMR_INSTRUMENTS, QMR_COSTS, QMR_TIMING, __dirname, _computeNqQmr, _getNqQmrBars, _qmrBothSidesRows, _qmrStats }) {
// ── NQ-QMR parameter optimizer ────────────────────────────────────────────────
app.get('/api/nq-qmr/optimize', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ ok: false, error: 'OANDA_KEY not set' });
  try {
    const bars = await _getNqQmrBars();
    console.log(`[nq-qmr opt] ${bars.length} H1 bars — grid search`);

    const grid = {
      gate1Threshold:  [0.55, 0.60, 0.65, 0.70, 0.75],
      gate2MinMovePct: [0.08, 0.10, 0.15, 0.20, 0.25],  // 0.05 removed — near-zero disables gate2 selectivity
      stopMultiplier:  [0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60],
      minRangePct:     [0.10, 0.12, 0.15, 0.20, 0.25],
      riskPct:         [1.00],
      tpPct:           [0, 0.75, 1.00, 1.25, 1.50, 2.00],  // 0=EOD; 1.0=2R; 1.5=3R; 2.0=4R
    };
    // Max trades cap: configs with >400 trades (~80/yr) sacrifice selectivity — skip them.
    const MAX_N = 400;

    const results = [];
    for (const gate1Threshold of grid.gate1Threshold) {
      for (const gate2MinMovePct of grid.gate2MinMovePct) {
        for (const stopMultiplier of grid.stopMultiplier) {
          for (const minRangePct of grid.minRangePct) {
            for (const riskPct of grid.riskPct) {
              for (const tpPct of grid.tpPct) {
                const cfg = { gate1Threshold, gate2MinMovePct, stopMultiplier, minRangePct, riskPct, tpPct };
                const result = _computeNqQmr(bars, cfg);
                const s = result.stats;
                if (s.n < 30 || s.n > MAX_N || s.cagr <= 0 || s.maxDD <= 0 || s.sharpe <= 0) continue;
                // Score: Sharpe × √CAGR / MaxDD — rewards consistency and growth, punishes drawdown
                const score = s.sharpe * Math.sqrt(s.cagr) / s.maxDD;
                results.push({ cfg, stats: s, score: +score.toFixed(4) });
              }
            }
          }
        }
      }
    }

    const totalGrid = grid.gate1Threshold.length * grid.gate2MinMovePct.length
                    * grid.stopMultiplier.length * grid.minRangePct.length
                    * grid.riskPct.length * grid.tpPct.length;
    results.sort((a, b) => b.score - a.score);
    const top5      = results.slice(0, 5);
    const totalRuns = results.length;
    console.log(`[nq-qmr opt] ${totalRuns}/${totalGrid} valid configs evaluated, top score=${top5[0]?.score}`);
    res.json({ ok: true, top5, totalRuns, totalGrid });
  } catch (err) {
    console.error('[nq-qmr opt]', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── NQ-QMR Walk-Forward Retrain ──────────────────────────────────────────────
app.get('/api/nq-qmr/walkforward-retrain', async (req, res) => {
  if (!process.env.OANDA_KEY) return res.status(503).json({ ok: false, error: 'OANDA_KEY not set' });
  try {
    // Instrument-aware (2026-07-28). Gold moves in much smaller % ranges than
    // the equity indices, so a grid centred on NQ's scale would search a region
    // gold never occupies — its live defaults are gate2 0.05 / stop 0.30 /
    // minRange 0.10 / tp 0.80 against NQ's 0.10 / 0.50 / 0.15 / 1.50. Same
    // protocol, scale-appropriate search.
    const instrument = NQ_QMR_INSTRUMENTS.has(req.query.instrument) ? req.query.instrument : 'NAS100_USD';
    const bars = await _getNqQmrBars(instrument);
    const GOLD_LIKE = instrument === 'XAU_USD';
    const wfGrid = GOLD_LIKE ? {
      gate1Threshold:  [0.55, 0.60, 0.65, 0.70],
      gate2MinMovePct: [0.03, 0.05, 0.08],
      stopMultiplier:  [0.35, 0.40, 0.45, 0.50, 0.55],
      minRangePct:     [0.08, 0.10, 0.15],
      riskPct:         [1.00],
      tpPct:           [0.60, 0.80, 1.00],
    } : {
      gate1Threshold:  [0.55, 0.60, 0.65, 0.70],
      gate2MinMovePct: [0.08, 0.10, 0.15],
      stopMultiplier:  [0.35, 0.40, 0.45, 0.50, 0.55],
      minRangePct:     [0.12, 0.15, 0.20],
      riskPct:         [1.00],
      tpPct:           [0, 1.00, 1.25, 1.50, 2.00],   // 0 = NO target, run to EOD. Excluding it was a real hole: the full-sample sweep shows no-target beats every TP on Sharpe AND drawdown, so every prior walk-forward selected the best of a set that omitted the best option.
    };
    function addMonths(d, m) { const r = new Date(d); r.setUTCMonth(r.getUTCMonth() + m); return r; }
    const allDates  = [...new Set(bars.map(b => b.t.substring(0, 10)))].sort();
    const firstDate = new Date(allDates[0] + 'T00:00:00Z');
    const lastDate  = new Date(allDates[allDates.length - 1] + 'T00:00:00Z');
    // IS=12mo, OOS=6mo, step=3mo
    const windows = [];
    let wStart = new Date(firstDate);
    while (true) {
      const isEnd  = addMonths(wStart, 12);
      const oosEnd = addMonths(isEnd, 6);
      if (oosEnd > lastDate) break;
      windows.push({
        isStart: wStart.toISOString().substring(0, 10),
        isEnd:   isEnd.toISOString().substring(0, 10),
        oosEnd:  oosEnd.toISOString().substring(0, 10),
      });
      wStart = addMonths(wStart, 3);
    }
    function barsInRange(from, to) {
      return bars.filter(b => b.t.substring(0, 10) >= from && b.t.substring(0, 10) < to);
    }
    // mode=bothsides walks the BOTH-SIDES construction instead of the
    // directional one: on each selected day take BOTH directions at half size,
    // so total risk and total notional (hence total cost) are unchanged. Its
    // in-sample numbers are strong (NQ Sharpe 0.91 -> 1.63, win rate 31.5% ->
    // 50.4%) precisely because the direction call measured at zero — removing a
    // coin flip removes its variance without touching the mean. This runs it
    // through the same IS/OOS protocol so that claim gets an honest number
    // instead of an in-sample one.
    const mode = req.query.mode === 'bothsides' ? 'bothsides' : 'directional';
    // Cost is now MEASURED, not assumed (see /api/nq-qmr/spread-check), so the
    // walk-forward must be runnable at the measured level - otherwise the only
    // out-of-sample number we have is priced at a spread that does not exist.
    const wfEod  = req.query.eodHour != null ? parseInt(req.query.eodHour) : QMR_TIMING.eodHour;
    const wfCost = req.query.costPct != null ? parseFloat(req.query.costPct) : QMR_COSTS.costPct;
    const wfSlip = req.query.stopSlipPct != null ? parseFloat(req.query.stopSlipPct) : QMR_COSTS.stopSlipPct;

    // Half-size both-sides book from a showControl run. Cost is charged exactly
    // once: r_a = (m_a - c)*L and r_b = (m_b - c)*L, so (r_a + r_b)/2 =
    // ((m_a + m_b)/2 - c)*L — half the notional per leg, one position's cost.
    // Uses the SHARED _qmrBothSidesRows (joint walk) so the walk-forward and the
    // tearsheet can never quote numbers from different maths again.
    function bothSidesStats(r, subBars, c) {
      const rows = _qmrBothSidesRows(subBars, r, c).map(x => ({ date: x.date, tradeReturn: x.ret }));
      let eq = 1; const curve = [];
      for (const t of rows) { eq *= (1 + t.tradeReturn / 100); curve.push({ date: t.date, equity: eq }); }
      return { stats: _qmrStats(rows, curve, eq), trades: rows, curve };
    }
    const evaluate = (bars, cfg) => {
      const full = mode === 'bothsides'
        ? { ...NQ_QMR_DEFAULTS, ...cfg, eodHour: wfEod, costPct: wfCost, stopSlipPct: wfSlip, showControl: true }
        : { ...cfg, eodHour: wfEod, costPct: wfCost, stopSlipPct: wfSlip };
      const r = _computeNqQmr(bars, full);
      return mode === 'bothsides' ? { ...r, ...bothSidesStats(r, bars, full) } : r;
    };

    function findBest(subBars) {
      let best = null;
      for (const g1 of wfGrid.gate1Threshold)
      for (const g2 of wfGrid.gate2MinMovePct)
      for (const sm of wfGrid.stopMultiplier)
      for (const mr of wfGrid.minRangePct)
      for (const rp of wfGrid.riskPct)
      for (const tp of wfGrid.tpPct) {
        const cfg = { gate1Threshold: g1, gate2MinMovePct: g2, stopMultiplier: sm, minRangePct: mr, riskPct: rp, tpPct: tp };
        const r   = evaluate(subBars, cfg);
        const s   = r.stats;
        if (s.n < 8 || s.cagr <= 0 || s.maxDD <= 0 || s.sharpe <= 0) continue;
        const score = s.sharpe * Math.sqrt(s.cagr) / s.maxDD;
        if (!best || score > best.score) best = { cfg, stats: s, score };
      }
      return best;
    }
    const results  = [];
    let baseEq = 1.0;
    const oosCurve = [];
    for (const w of windows) {
      const isBars  = barsInRange(w.isStart, w.isEnd);
      const oosBars = barsInRange(w.isEnd, w.oosEnd);
      const best = findBest(isBars);
      if (!best) { results.push({ isStart: w.isStart, isEnd: w.isEnd, oosEnd: w.oosEnd, bestCfg: null, isStats: null, oosStats: null }); continue; }
      const oosR = evaluate(oosBars, best.cfg);
      for (const p of oosR.curve) {
        oosCurve.push({ date: p.date, equity: +(baseEq * p.equity).toFixed(6) });
      }
      if (oosR.curve.length) baseEq *= oosR.curve[oosR.curve.length - 1].equity;
      results.push({ isStart: w.isStart, isEnd: w.isEnd, oosEnd: w.oosEnd, bestCfg: best.cfg, isStats: best.stats, oosStats: oosR.stats });
    }
    console.log(`[nq-qmr wf-retrain] ${results.length} windows, OOS curve pts: ${oosCurve.length}`);
    res.json({ ok: true, instrument, mode, eodHour: wfEod, costPct: wfCost, stopSlipPct: wfSlip, windows: results, oosCurve });
  } catch (err) {
    console.error('[nq-qmr wf-retrain]', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── Gold backtest trades store ────────────────────────────────────────────────
// In-memory store; persists for the lifetime of the process.
const goldBacktestStore = { trades: [], savedAt: null };

app.post('/api/gold-backtest/trades', express.json({ limit: '20mb' }), (req, res) => {
  const { trades } = req.body ?? {};
  if (!Array.isArray(trades)) return res.status(400).json({ ok: false, error: 'trades array required' });
  goldBacktestStore.trades  = trades;
  goldBacktestStore.savedAt = new Date().toISOString();
  console.log(`[gold-bt] saved ${trades.length} trades for viewer`);
  res.json({ ok: true, n: trades.length });
});

app.get('/api/gold-backtest/trades', (req, res) => {
  if (!goldBacktestStore.trades.length) {
    return res.status(404).json({ ok: false, error: 'No trades found — run the backtester first' });
  }
  res.json({ ok: true, trades: goldBacktestStore.trades, savedAt: goldBacktestStore.savedAt });
});

// ── Gold live trade journal (CSV → JSON) ─────────────────────────────────────
// Reads Gold/logs/gold_trades.csv and returns all rows as structured JSON.
app.get('/api/gold/trades', async (req, res) => {
  const csvPath = path.join(__dirname, 'Gold', 'logs', 'gold_trades.csv');
  try {
    const raw = await fs.promises.readFile(csvPath, 'utf8');
    const lines = raw.trim().split('\n');
    if (lines.length < 2) return res.json({ ok: true, trades: [] });
    const headers = lines[0].split(',');
    const trades = lines.slice(1).map(line => {
      // composition field may contain commas — split on first N-1 delimiters only
      const parts = line.split(',');
      const row = {};
      headers.forEach((h, i) => {
        const v = (parts[i] ?? '').trim();
        row[h.trim()] = isNaN(v) || v === '' ? v : parseFloat(v);
      });
      // composition is the last column and may have had commas — rejoin overflow parts
      if (parts.length > headers.length) {
        row['composition'] = parts.slice(headers.length - 1).join(',').trim();
      }
      return row;
    }).filter(r => r.zone_id);
    res.json({ ok: true, trades, count: trades.length });
  } catch (err) {
    res.status(404).json({ ok: false, error: err.message });
  }
});
}

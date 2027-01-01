// js/goldJournalRoutes.js: the gold backtest trades store and the gold live trade journal. Moved unchanged from server.js on 2027-01-01 (plans/SERVER_SPLIT_PLAN.md);
// the NQ-QMR optimizer and walk-forward retrain that sat with them were retired the same day (archive/js/qmr_cog_v3_retired_2027-01-01.js.txt);
// the body below is the old server.js text, not re-indented. server.js calls mountGoldJournal() where the code stood.
import express from 'express';
import fs from 'fs';
import path from 'path';

export function mountGoldJournal(app, { __dirname }) {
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

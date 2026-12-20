// js/exhaustionLadderWorker.js: ONE MARKET'S EXHAUSTION-LADDER FIT, in a worker thread of its own (2026-12-20).
//
// WHY: the weekly refit (server.js POST /api/exhaustion-ladder/run) fitted all 28 markets in the server's own heap, one after another. Each market's
// 5-minute history (about 815,000 bars from the M1 parquet) and its fit left more behind than the collector cleared before the next began: measured
// locally, the heap after each fit went 401 -> 503 -> 560 -> 791 MB over four markets, and on Railway the 19 Dec run took the server to 5 GB and left it
// at 3 GB until the next deploy. Here each market runs in its own worker with a capped heap; when the worker ends, everything it held goes with it.
// Same loader (loadM1Resampled, 5-minute), same engine (exhaustionLadder), same options, same compact result: the numbers do not change.
//
// In: workerData = { pair: 'EURUSD', opts }. Out: one message, { c } (the compact fit), { insufficient, reason, nDays }, { noM1: true } (the caller
// falls back to H1 itself, as before) or { error }.
import { parentPort, workerData } from 'node:worker_threads';
import { loadM1Resampled } from './weeklyVolBacktestEngine.js';
import { exhaustionLadder, compactLadder } from './exhaustionLadderEngine.js';

const { pair, opts } = workerData ?? {};
try {
  let bars = null;
  try { bars = await loadM1Resampled(String(pair).toLowerCase(), 5); } catch { bars = null; }
  if (!bars || bars.length <= 5000) parentPort.postMessage({ noM1: true });
  else {
    const e = exhaustionLadder(bars, { ...opts, pair });
    bars = null;
    parentPort.postMessage(e.insufficient ? { insufficient: true, reason: e.reason ?? null, nDays: e.nDays ?? null } : { c: compactLadder(e) });
  }
} catch (e) { parentPort.postMessage({ error: String(e?.message ?? e).slice(0, 300) }); }

// js/nightlyWalk.js: the two nightly walks (session path, session handoff) as one pure step each, and nightlyWalk() which runs one in a worker thread.
// Why a worker: js/nightlyWalkWorker.js. Read by js/sessionPathRoutes.js and js/sessionHandoffRoutes.js.
import { Worker } from 'node:worker_threads';
import { sessionPathWalk } from './sessionPathEngine.js';
import { buildSessionPathBook } from './sessionPathReport.js';
import { sessionHandoffWalk } from './sessionHandoffEngine.js';
import { buildContinuationBook, buildVolClusterBook } from './sessionHandoffReport.js';

export const WALKS = {
  path(packed, { instrument, assetClass }) { const { rows, coverage } = sessionPathWalk(packed, { instrument, assetClass }); return { nRows: rows.length, coverage, book: buildSessionPathBook(rows) }; },
  handoff(packed, { instrument, assetClass }) { const { rows, coverage } = sessionHandoffWalk(packed, { instrument, assetClass }); return { nRows: rows.length, coverage, continuationBook: buildContinuationBook(rows), volClusterBook: buildVolClusterBook(rows) }; },
};
/** Run one walk off the server's thread. Rejects with the walk's own error, or when the worker dies. */
export function nightlyWalk(kind, packed, { instrument, assetClass }) {
  const { n, times, opens, highs, lows, closes, volumes } = packed;
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./nightlyWalkWorker.js', import.meta.url), { workerData: { kind, instrument, assetClass, packed: { n, times, opens, highs, lows, closes, volumes } } });
    w.once('message', m => (m.error ? reject(new Error(m.error)) : resolve(m.out)));
    w.once('error', reject); w.once('exit', c => reject(new Error(`the walk's worker ended early (exit ${c})`)));   // no effect once a message has settled it
  });
}

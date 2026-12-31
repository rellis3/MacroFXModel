// js/nightlyWalkWorker.js: ONE MARKET'S NIGHTLY WALK, in a worker thread of its own (2026-12-31).
//
// WHY: the 00:30 rebuild walked about 3.8 million one-minute bars per market on the server's own thread, so the site and the bots got no answer for up to a minute or
// more at a time, for 34 markets twice over. On 31 Dec that froze the live site for most of an hour and a read that timed out inside a freeze took the server down.
// Same walk, same book, same options as the two route files called before: the numbers do not change (js/nightlyWalk.test.mjs holds the two ways against each other).
//
// In: workerData = { kind: 'path' | 'handoff', packed, instrument, assetClass }. Out: one message, { out } or { error }.
import { parentPort, workerData } from 'node:worker_threads';
import { WALKS } from './nightlyWalk.js';
try { parentPort.postMessage({ out: WALKS[workerData.kind](workerData.packed, workerData) }); }
catch (e) { parentPort.postMessage({ error: String(e?.message ?? e).slice(0, 300) }); }

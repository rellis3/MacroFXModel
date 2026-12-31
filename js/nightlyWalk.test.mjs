// The nightly walks give the same book in a worker as on the calling thread. node --test js/nightlyWalk.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { WALKS, nightlyWalk } from './nightlyWalk.js';
/** A seeded random walk of one-minute bars, Monday to Friday: 260 sessions. */
function bars(days = 260) {
  let s = 7; const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) - 0.5, T = [], O = [], H = [], L = [], C = []; let p = 1.1;
  for (let d = 0; d < days * 1.4; d++) { const t0 = Date.UTC(2025, 0, 6 + d) / 1000, wd = new Date(t0 * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue;
    for (let m = 0; m < 1320; m++) { const o = p; p += r() * 0.0002; T.push(t0 + m * 60); O.push(o); C.push(p); H.push(Math.max(o, p) + 0.00003); L.push(Math.min(o, p) - 0.00003); } }
  return { n: T.length, times: Int32Array.from(T), opens: Float32Array.from(O), highs: Float32Array.from(H), lows: Float32Array.from(L), closes: Float32Array.from(C), volumes: new Float32Array(T.length) };
}
const P = bars(), o = { instrument: 'EURUSD', assetClass: 'fx' };
for (const kind of ['path', 'handoff']) test(`${kind}: the worker's answer is the same as the calling thread's, and the caller's bars are left alone`, async () => {
  const a = WALKS[kind](P, o), b = await nightlyWalk(kind, P, o);
  assert.ok(a.nRows > 100, `${a.nRows} rows`); assert.deepEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(a))); assert.equal(P.times.length, P.n);
});
test('a walk that fails says why, and the server lives on', async () => { await assert.rejects(nightlyWalk('path', { n: 5 }, o), /./); });

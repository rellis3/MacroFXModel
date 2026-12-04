// js/core/curve.test.mjs: the core yield-curve dataset (js/core/curve.js). Run: node js/core/curve.test.mjs
import assert from 'node:assert/strict';
import * as CV from './curve.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-04T12:00:00Z');
const row = (o = {}) => ({ latestSlope: 0.29, latestLong: 4.97, latestShort: 4.68, latestDate: '2026-11-01', longDate: '2026-11-01', shortDate: '2026-11-01', z: -1.11, score: -0.44, inverted: false, ...o });
const st = (o = {}) => ({ byCcy: { USD: row(), ...o }, availability: {}, generatedAt: '2026-12-04T06:00:00Z' });

const c = CV.coreStore(st(), now);
assert.deepEqual(checkEnvelope(c), []);
assert.equal(c.data.ccys.USD.slope, 0.29); assert.equal(c.data.ccys.USD.z, -1.11); assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// slope not long - short, or an inverted flag against the sign, is withheld; legs of different months only warn
const bad = CV.coreStore(st({ A: row({ latestSlope: 1.5 }), B: row({ inverted: true }), C: row({ longDate: '2026-10-01' }), D: row({ latestLong: 497, latestShort: 496.71 }) }), now);
assert.equal(bad.data.ccys.A.slope, null); assert.equal(bad.data.ccys.B.slope, null);
assert.equal(bad.data.ccys.C.slope, 0.29);
assert.equal(bad.data.ccys.D.slope, null);   // a units fault (497%)

// stale: newest month long gone
assert.equal(CV.coreStore(st({ USD: row({ latestDate: '2026-06-01' }) }), now).stale, true);

// compare: exact against the same store, a changed value differs
assert.equal(CV.compare(c, { ok: true, ...st() }, now).summary.differ, 0);
assert.equal(CV.compare(c, { ok: true, ...st({ USD: row({ z: -1.2 }) }) }, now).summary.differ, 1);

// the read
assert.equal((await CV.readStore({ get: async () => JSON.stringify(st()) })).byCcy.USD.latestSlope, 0.29);
await assert.rejects(CV.readStore({ get: async () => { throw new Error('down'); } }));
console.log('core curve: ok');

// node js/core/nqRates.test.mjs
import assert from 'node:assert/strict';
import * as N from './nqRates.js';
import { checkEnvelope } from './registry.js';
import { describe } from '../nqRatesResidual.js';
const NOW = Date.parse('2026-12-23T07:00:00Z');
const mon = (r2, date = '2026-12-21') => ({ window: 120, latest: { date, r2, b2y: 0.78, bslope: -0.1 }, read: describe({ r2, b2y: 0.078, z20: 1.6 }), source: 'FRED' });
const e = N.coreStore(mon(0.0645), NOW);
assert.equal(e.data.line, "Rates explain 6% of Nasdaq's moves over 120 days (to 21 Dec): not trading on rates right now");
assert.equal(e.stale, false); assert.deepEqual(checkEnvelope(e), []); assert.match(e.data.evidence, /context only/);
assert.match(N.coreStore(mon(0.31), NOW).data.line, /trading as a rates asset$/); assert.match(N.coreStore(mon(0.12), NOW).data.line, /rates explain part of the move$/);
// the banked-NULL catch-up gap is never passed on
assert.ok(!/lagging|ahead of|implied/.test(e.data.line)); assert.equal(e.data.gap, undefined);
assert.equal(N.coreStore(mon(0.06, '2026-12-10'), NOW).stale, true);
const bad = N.coreStore(mon(1.4), NOW); assert.equal(bad.data.line, null); assert.equal(bad.ok, false); assert.equal(bad.quality.status, 'fail');
const none = N.coreStore(null, NOW); assert.equal(none.ok, false); assert.deepEqual(checkEnvelope(none), []);
console.log('core nq-rates: ok');

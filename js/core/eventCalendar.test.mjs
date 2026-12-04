// js/core/eventCalendar.test.mjs: the core economic calendar dataset (js/core/eventCalendar.js). Run: node js/core/eventCalendar.test.mjs
import assert from 'node:assert/strict';
import * as EC from './eventCalendar.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-03T12:00:00Z');
const e = (o = {}) => ({ country: 'US', event: 'CPI m/m', impact: 'high', time: '13:30', ms: Date.parse('2026-12-04T13:30:00Z'), estimate: '0.2%', prev: '0.3%', actual: null, ...o });
const res = (events = [e(), e({ event: 'Jobless Claims', impact: 'medium', ms: Date.parse('2026-12-02T13:30:00Z'), actual: '220K' })], o = {}) => ({ ok: true, source: 'forexfactory', error: null, events, ...o });

const c = EC.coreStore(res(), now);
assert.deepEqual(checkEnvelope(c), []);
assert.equal(c.data.n, 2); assert.equal(c.data.released, 1); assert.equal(c.data.nextHigh.length, 1); assert.equal(c.data.byImpact.high, 1);
assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// a failed pull with cached rows warns, with nothing fails; repeats and bad rows warn; a quiet week is not a failure
assert.equal(EC.coreStore(res(undefined, { ok: false, error: 'FF 503' }), now).quality.status, 'warn');
assert.equal(EC.coreStore(res([], { ok: false, error: 'FF 503' }), now).quality.status, 'fail');
assert.equal(EC.coreStore(res([e(), e()]), now).quality.status, 'warn');
assert.equal(EC.coreStore(res([]), now).quality.status, 'pass');

// compare: same count and same upcoming high set agree; a missing event differs
const feed = { health: { detail: '2 scheduled this week, 5 rows released today' }, ahead: [{ date: '2026-12-04', events: [{ event: 'CPI m/m', ms: e().ms }] }] };
assert.equal(EC.compare(c, feed, now).summary.differ, 0);
assert.equal(EC.compare(c, { ...feed, ahead: [] }, now).summary.differ, 1);
console.log('core event-calendar: ok');

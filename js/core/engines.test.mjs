// js/core/engines.js: the wrapped engines (like for like). Run: node js/core/engines.test.mjs
import assert from 'node:assert/strict';
import { ENGINES, wrap, engineQuality, asOfOf } from './engines.js';
import { envelope, checkEnvelope, DATASETS } from './registry.js';

const now = Date.parse('2026-12-03T12:00:00Z');
for (const k of Object.keys(ENGINES)) assert.ok(DATASETS[k], `${k} registered`);
const p = { ok: true, fetchedAt: '2026-12-03T10:00:00Z', rows: [1, 2] };
const env = wrap('tot-board', p, { envelope, now });
assert.deepEqual(checkEnvelope(env), []);
assert.equal(env.data, p);   // the payload, untouched
assert.equal(env.layer, 3); assert.equal(env.quality.status, 'pass'); assert.equal(env.asOf, '2026-12-03T10:00:00.000Z');
assert.equal(engineQuality('tot-board', { ok: false, error: 'x' }, now).status, 'fail');
assert.equal(engineQuality('tot-board', { ...p, errors: { 'US 2y': 'HTTP 500' } }, now).status, 'warn');
assert.equal(engineQuality('tot-board', { ...p, warning: 'rebuild failed' }, now).status, 'warn');
assert.equal(engineQuality('tot-board', { ...p, fetchedAt: '2026-12-04T12:00:00Z' }, now).status, 'fail');   // dated in the future
assert.equal(engineQuality('tot-board', { ok: true }, now).status, 'fail');   // empty
assert.equal(asOfOf({ at: 1764756000000 }), new Date(1764756000000).toISOString());
{ // holds: market-live with no markets fails inside an open FX week, passes at the weekend and when filled (2026-12-09)
  const wed = Date.parse('2026-12-09T12:00:00Z'), sat = Date.parse('2026-12-12T12:00:00Z'), ml = { ok: true, date: '2026-12-09', at: wed, markets: {}, ccy: [] };
  assert.equal(engineQuality('market-live', ml, wed, { schedule: false }).status, 'fail');
  assert.equal(engineQuality('market-live', ml, sat, { schedule: false }).status, 'pass');
  assert.equal(engineQuality('market-live', { ...ml, markets: { EUR_USD: {} } }, wed, { schedule: false }).status, 'pass');
}
console.log('core engines: ok');

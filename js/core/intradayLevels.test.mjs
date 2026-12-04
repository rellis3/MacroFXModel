// js/core/intradayLevels.test.mjs: the core intraday structural levels dataset (js/core/intradayLevels.js). Run: node js/core/intradayLevels.test.mjs
import assert from 'node:assert/strict';
import * as IL from './intradayLevels.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-04T12:00:00Z');
const inst = (o = {}) => ({ pip: 0.0001, date: '2026-12-04', levels: [{ price: 1.08, source: 'prior_hilo' }, { price: 1.085, source: 'pivots' }, { price: 1.09, source: 'fib15' }], ...o });
const art = (ins = { eurusd: inst() }, gen = '2026-12-04T06:17:00Z') => ({ data: { strategy: 'range-line-confluence', generatedAt: gen, tolFrac: 0.1, confLookback: 5, instruments: ins }, timestamp: 1 });

const c = IL.coreStore(art(), now);
assert.deepEqual(checkEnvelope(c), []);
assert.equal(c.data.instruments.eurusd.n, 3); assert.equal(c.data.instruments.eurusd.bySource.pivots, 1);
assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// a bad price is withheld; an unknown family or a far level only warns; stale when the build stopped
const b = IL.coreStore(art({ a: inst({ levels: [{ price: NaN, source: 'pivots' }] }), b: inst({ levels: [{ price: 1.08, source: 'mystery' }] }), c: inst({ levels: [{ price: 1.08, source: 'pivots' }, { price: 108, source: 'pivots' }, { price: 1.09, source: 'pivots' }] }) }), now);
assert.equal(b.data.instruments.a.levels, null); assert.ok(b.data.instruments.a.withheld);
assert.equal(b.data.instruments.b.n, 1); assert.ok(b.data.instruments.c.levels);
assert.equal(IL.coreStore(art(undefined, '2026-11-20T06:00:00Z'), now).stale, true);

// compare: exact against the old route body, a moved level differs
assert.equal(IL.compare(c, { ok: true, confluence: art().data }, now).summary.agree, 1);
assert.equal(IL.compare(c, { ok: true, confluence: art({ eurusd: inst({ levels: [{ price: 1.081, source: 'prior_hilo' }] }) }).data }, now).summary.differ, 1);

// the reads: wrapper kept for the route; levels unwrapped like the readers
const kv = { get: async () => JSON.stringify(art()) };
assert.equal((await IL.readArtifact(kv)).timestamp, 1);
assert.equal((await IL.readConfluence(kv)).strategy, 'range-line-confluence');
assert.equal(await IL.readConfluence({ get: async () => null }), null);
const down = { get: async () => { throw new Error('down'); } };
await assert.rejects(IL.readArtifact(down)); assert.equal(await IL.readArtifact(down, { kvSafe: true }), null);
console.log('core intraday-levels: ok');

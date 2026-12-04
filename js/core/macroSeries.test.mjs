// js/core/macroSeries.test.mjs: the core macro market series dataset (js/core/macroSeries.js). Run: node js/core/macroSeries.test.mjs
import assert from 'node:assert/strict';
import * as MS from './macroSeries.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-04T12:00:00Z');
const days = (n, end = '2026-12-03', f = i => 18 + Math.sin(i) * 0.5) => { const out = [], d = new Date(`${end}T00:00:00Z`); while (out.length < n) { if (![0, 6].includes(d.getUTCDay())) out.unshift(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() - 1); } return out.map((date, i) => ({ date, value: +f(i).toFixed(4) })); };
const months = (n, end = '2026-10-01') => { const out = [], d = new Date(`${end}T00:00:00Z`); for (let i = 0; i < n; i++) { out.unshift({ date: d.toISOString().slice(0, 10), value: 3 + i * 0.01 }); d.setUTCMonth(d.getUTCMonth() - 1); } return out; };

const c = MS.coreStore({ series: { vix: days(90), de10y: months(90) }, errors: {} }, now);
assert.deepEqual(checkEnvelope(c), []);
assert.equal(c.data.series.vix.n, 90); assert.equal(c.data.series.vix.last.date, '2026-12-03'); assert.equal(c.data.newest, '2026-12-03');
assert.equal(c.stale, false); assert.equal(c.quality.status, 'pass');
assert.equal(c.data.series.us2y.missing, 'not in the cache');
assert.equal(c.data.series.de10y.last.date, '2026-10-01');

// out-of-order dates are withheld; a huge last move only warns
const bad = days(90); [bad[10], bad[11]] = [bad[11], bad[10]];
const jumpy = days(90); jumpy[89] = { ...jumpy[89], value: 80 };
const b = MS.coreStore({ series: { vix: bad, hy: jumpy } }, now);
assert.equal(b.data.series.vix.last, null); assert.ok(b.data.series.vix.withheld);
assert.equal(b.data.series.hy.last.value, 80);
assert.equal(b.quality.status, 'fail');

// stale: the daily series stopped a fortnight ago
assert.equal(MS.coreStore({ series: { vix: days(90, '2026-11-18') } }, now).stale, true);

// compare: same day must match exactly; different days are timing
const dash = { vix: { value: c.data.series.vix.last.value, asOf: '2026-12-03' }, de10y: { value: 9, asOf: '2026-09-01' } };
const cm = MS.compare(c, dash, now);
assert.equal(cm.summary.agree, 1); assert.equal(cm.summary.differ, 0); assert.equal(cm.summary.missing, 1);
assert.equal(MS.compare(c, { vix: { value: 1, asOf: '2026-12-03' } }, now).summary.differ, 1);

// the reads: the readers' own parse rule; unknown keys refuse
const kv = { get: async k => (k === 'fredhistory_series_vix' ? JSON.stringify(days(3)) : null) };
assert.equal((await MS.readSeries(kv, 'vix')).length, 3);
assert.equal(await MS.readSeries(kv, 'hy'), null);
await assert.rejects(MS.readSeries(kv, 'nope'));
const down = { get: async () => { throw new Error('down'); } };
await assert.rejects(MS.readSeries(down, 'vix'));
assert.equal(await MS.readSeries(down, 'vix', { kvSafe: true }), null);
const all = await MS.readAll(down); assert.equal(all.errors.vix, 'down');
// the dashboard cache: parsed, not unwrapped
assert.deepEqual(await MS.readDash({ get: async () => JSON.stringify({ d: { vix: { value: 18 } }, t: 1 }) }), { d: { vix: { value: 18 } }, t: 1 });
assert.equal(await MS.readDash({ get: async () => null }), null);
assert.equal(await MS.readDash(down, { kvSafe: true }), null);
await assert.rejects(MS.readDash(down));
console.log('core macro-series: ok');

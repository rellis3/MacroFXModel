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

// withNewerRows: a dashboard row behind the history moves to its day and keeps the fetched row; the rest are untouched
{
  const { withNewerRows } = await import('./macroSeries.js');
  const hy = { value: 3.58, prev: 3.57, asOf: '2026-12-22', prevAsOf: '2026-12-21' }, d = { hy, us10y: { value: 5.02, prev: 5.02, asOf: '2026-12-22', prevAsOf: '2026-12-21' }, copper: { value: 5, prev: 4 }, bei: { value: null, asOf: null } };
  const series = { hy: [{ date: '2026-12-22', value: 3.58 }, { date: '2026-12-23', value: 3.55 }], us10y: [{ date: '2026-12-21', value: 5.01 }], bei: [{ date: '2026-12-23', value: 2.17 }], copper: [{ date: '2026-12-23', value: 9 }], ig: null };
  const r = withNewerRows(d, series);
  assert.deepEqual(r.moved, ['hy']);
  assert.deepEqual(r.d.hy, { value: 3.55, prev: 3.58, asOf: '2026-12-23', prevAsOf: '2026-12-22', source: 'FRED', fred: hy });
  assert.equal(r.d.us10y, d.us10y); assert.equal(r.d.copper, d.copper); assert.equal(d.hy, hy);
  const again = withNewerRows(r.d, { hy: [...series.hy, { date: '2026-12-24', value: 3.5 }] }, { sources: { hy: 'X' } });
  assert.deepEqual(again.d.hy.fred, hy); assert.equal(again.d.hy.source, 'X');          // the fetched row, never a nested copy
  assert.equal(withNewerRows(d, {}).d, d);
}

// a slower copy coming in again does not take away a newer day already held (server.js _keepNewer, 1 Jan 2027)
{ const fred = [{ date: '2026-12-29', value: 4.85 }, { date: '2026-12-30', value: 4.83 }], held = [...fred, { date: '2026-12-31', value: 4.98 }];
  assert.equal(MS.withNewerCloses(fred, held, { tol: 0.06 }).at(-1).date, '2026-12-31');
  assert.equal(MS.withNewerCloses([...fred, { date: '2026-12-31', value: 4.98 }, { date: '2027-01-04', value: 5 }], held).at(-1).date, '2027-01-04', 'the new copy wins once it is ahead');
  assert.equal(MS.withNewerCloses([fred[0], { date: '2026-12-30', value: 4.2 }], held).at(-1).date, '2026-12-30', 'they disagree on the shared day: nothing is joined'); }

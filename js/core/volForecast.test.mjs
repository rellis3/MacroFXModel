// js/core/volForecast.test.mjs: the core vol-forecast dataset (js/core/volForecast.js). Run: node js/core/volForecast.test.mjs
import assert from 'node:assert/strict';
import * as VF from './volForecast.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-04T12:00:00Z');
const ins = (o = {}) => ({ vol_annual: 12, vol_pct: 40, vol_vov: 10, hl_median: 0.6, hl_75: 0.8, oc_median: 0.3, oc_75: 0.5, oh_median: 0.3, oh_75: 0.5, ol_median: 0.3, ol_75: 0.5,
  news_mult: 1.1, ladder: { sigma_daily_pct: 0.5, sigma_used_pct: 0.52, event_tag: 'NFP', event_mult: 1.04, params_source: 'fitted' }, drift_read: { text: 'Neutral' }, data_source: 'oanda', ...o });
const fc = (o = {}) => ({ ok: true, session_date: '2026-12-04', session_label: 'Fri', computed_at: '2026-12-04T05:30:00Z', instruments: { EURUSD: ins(), ...o } });

const c = VF.coreStore(fc(), now);
assert.deepEqual(checkEnvelope(c), []);
const e = c.data.instruments.EURUSD;
assert.equal(e.vol_annual, 12); assert.equal(e.hl_median, 0.6); assert.equal(e.ladder.event_tag, 'NFP'); assert.equal(e.drift, 'Neutral');
assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// out-of-order lines are withheld; a units fault on vol is withheld; a high but possible vol only warns
const bad = VF.coreStore(fc({ A: ins({ hl_median: 0.9, hl_75: 0.8 }), B: ins({ vol_annual: 900 }), C: ins({ vol_annual: 180 }) }), now);
assert.equal(bad.data.instruments.A.hl_median, null); assert.ok(bad.data.instruments.A.withheld);
assert.equal(bad.data.instruments.B.vol_annual, null);
assert.equal(bad.data.instruments.C.vol_annual, 180);

// stale and future
assert.equal(VF.coreStore({ ...fc(), session_date: '2026-11-25' }, now).stale, true);
assert.equal(VF.coreStore({ ...fc(), computed_at: '2026-12-05T05:30:00Z' }, now).quality.status, 'fail');

// compare: exact against the same forecast, a changed value differs, a different session is flagged
assert.equal(VF.compare(c, fc(), now).summary.differ, 0);
assert.equal(VF.compare(c, fc({ EURUSD: ins({ hl_median: 0.61 }) }), now).summary.differ, 1);
assert.equal(VF.compare(c, { ...fc(), session_date: '2026-12-03' }, now).summary.differ, 1);

// the one read
const fake = v => ({ get: async () => { if (v instanceof Error) throw v; return v; } });
assert.equal((await VF.readLatest(fake(JSON.stringify(fc())))).session_date, '2026-12-04');
await assert.rejects(VF.readLatest(fake(new Error('down'))));   // throws, as the readers' own read did
assert.equal((await VF.readLatest(fake(JSON.stringify({ data: fc() })))).session_date, '2026-12-04');
// the dated reads: same parse, keyed by date, kvSafe swallows only the KV failure
{
  const store = { 'vol_forecast_2026-12-03': JSON.stringify(fc()), 'vol_session_2026-12-03': JSON.stringify({ data: { audited_at: 'x' } }) };
  const kv = { get: async k => (k === 'vol_forecast_2026-12-05' ? Promise.reject(new Error('down')) : k === 'vol_session_bad' ? '{bad' : store[k] ?? null) };
  assert.equal((await VF.readDay(kv, '2026-12-03')).session_date, '2026-12-04');
  assert.deepEqual(await VF.readSession(kv, '2026-12-03'), { audited_at: 'x' });
  assert.equal(await VF.readDay(kv, '2026-12-04'), null);
  await assert.rejects(VF.readDay(kv, '2026-12-05'));
  assert.equal(await VF.readDay(kv, '2026-12-05', { kvSafe: true }), null);
  await assert.rejects(VF.readSession(kv, 'bad', { kvSafe: true }));
}
// the archive index and C.OG reference reads: plain JSON, never unwrapped; jsonSafe skips a malformed day; kvSafe a failed read
{
  const store = { vol_forecast_index: JSON.stringify([{ date: '2026-12-03' }]), vol_reference_index: JSON.stringify([{ date: '2026-12-02' }]),
    'vol_reference_2026-12-02': JSON.stringify({ date: '2026-12-02', text: 'x', data: 'not unwrapped' }), 'vol_reference_2026-12-01': '{bad' };
  const k = { get: async key => store[key] ?? null }, dn = { get: async () => { throw new Error('down'); } };
  assert.deepEqual(await VF.readIndex(k), [{ date: '2026-12-03' }]);
  assert.deepEqual(await VF.readReferenceIndex(k), [{ date: '2026-12-02' }]);
  assert.equal((await VF.readReference(k, '2026-12-02')).data, 'not unwrapped');
  assert.equal(await VF.readReference(k, '2026-11-30'), null);
  await assert.rejects(VF.readReference(k, '2026-12-01'));
  assert.equal(await VF.readReference(k, '2026-12-01', { jsonSafe: true }), null);
  await assert.rejects(VF.readIndex(dn)); assert.equal(await VF.readIndex(dn, { kvSafe: true }), null);
}
// plain reads: never unwrap .data (the archive routes and the scheduler never did)
{
  const k = { get: async key => ({ vol_forecast_latest: JSON.stringify({ data: 1, session_date: 'x' }), 'vol_forecast_2026-12-03': JSON.stringify({ data: 2 }), 'vol_session_2026-12-03': '{bad', vol_hit_rates: JSON.stringify({ computed_at: 'y' }) })[key] ?? null };
  assert.deepEqual(await VF.readLatestPlain(k), { data: 1, session_date: 'x' });
  assert.deepEqual(await VF.readDayPlain(k, '2026-12-03'), { data: 2 });
  assert.equal(await VF.readDayPlain(k, '2026-12-02'), null);
  await assert.rejects(VF.readSessionPlain(k, '2026-12-03'));
  assert.equal(await VF.readSessionPlain(k, '2026-12-03', { jsonSafe: true }), null);
  assert.equal((await VF.readHitRates(k)).computed_at, 'y');
}
console.log('core vol-forecast: ok');

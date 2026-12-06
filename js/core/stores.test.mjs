// js/core/stores.test.mjs: the core's store door serves held keys verbatim, refuses others, and counts reads.
import assert from 'node:assert/strict';
import { isHeld, heldKeys, readRaw, readStats, _resetStats } from './stores.js';

const kv = { data: new Map([['oi_store', '{"data":{"EURUSD":{"spot":1.1}},"timestamp":1}']]), get(k) { return Promise.resolve(this.data.get(k) ?? null); } };
const bad = { get() { return Promise.reject(new Error('kv down')); } };

// the held set comes from the core modules' own constants
for (const k of ['oi_store', 'oi_store_cmdty', 'oi_history', 'vol_forecast_latest', 'range_line_confluence', 'cot_series_v2', 'fred_data_v3', 'yield_curve_v1', 'cpi_v1', 'cb_rate_futures_v1', 'yield2y_daily_v1'])
  assert.ok(isHeld(k), k);
for (const k of ['vol_forecast_2026-12-04', 'vol_session_2026-12-04', 'vol_reference_2026-12-04', 'fredhistory_series_dgs10']) assert.ok(isHeld(k), k);
for (const k of ['oi_bot_config', 'oi_bot_credentials', 'yield_spread_credentials', 'vol_forecast_x', '', null]) assert.ok(!isHeld(k), String(k));
assert.ok(heldKeys().includes('oi_history'));

_resetStats();
assert.equal(await readRaw(kv, 'oi_store', { who: 't' }), kv.data.get('oi_store'));   // byte for byte
assert.equal(await readRaw(kv, 'oi_history'), null);                                 // absent -> null
await assert.rejects(readRaw(kv, 'oi_bot_credentials'), e => e.status === 404);    // not held -> refused
await assert.rejects(readRaw(bad, 'oi_store'), /kv down/);                         // plain: throws like kv.get
assert.equal(await readRaw(bad, 'oi_store', { kvSafe: true }), null);               // kvSafe: null
await readRaw(kv, 'vol_forecast_2026-12-04', { who: 'p' });
const s = readStats();
assert.equal(s.refused, 1);
assert.equal(s.byKey.oi_store.by.t, 1);
assert.ok(s.byKey['vol_forecast_<date>'], JSON.stringify(Object.keys(s.byKey)));
console.log('stores ok');

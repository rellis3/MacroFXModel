// js/core/oi.test.mjs: the core OI dataset (js/core/oi.js). Run: node js/core/oi.test.mjs
import assert from 'node:assert/strict';
import * as OI from './oi.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-04T12:00:00Z');
const row = (o = {}) => ({ pair: 'EUR/USD', spot: 1.08, futures: 1.0804, basis: 0.0004, priceScale: 1, oiAsOf: '2026-12-03', savedAtMs: now - 5 * 36e5,
  maxPain: 1.12, callWall: 1.09, putWall: 1.07, callWallOI: 1000, putWallOI: 900, gammaFlip: 1.09, exposures: { gex: -1, dex: 2 }, fullBook: { gex: -3, regime: 'BREAKOUT' },
  pcRatio: 0.9, totalCallOI: 100, totalPutOI: 90, expectedMove: { move: 0.005, pct: 0.4, upper: 1.085, lower: 1.075, dte: 0.4 }, ivDynamics: { atmIV: 7 },
  primaryExpiry: { code: 'EUUZ6' }, dte: 0, ...o });

// values copied unchanged
const c = OI.coreStore({ store: { 'EUR/USD': row() } }, now);
assert.deepEqual(checkEnvelope(c), []);
const m = c.data.markets['EUR/USD'];
assert.equal(m.maxPain, 1.12); assert.equal(m.callWall, 1.09); assert.equal(m.gex, -1); assert.equal(m.regime, 'BREAKOUT'); assert.equal(m.atmIV, 7); assert.equal(m.expiry, 'EUUZ6');
assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// commodities only where the main store has no key
const c2 = OI.coreStore({ store: { 'EUR/USD': row() }, cmdty: { 'EUR/USD': row({ maxPain: 9 }), BCO_USD: row({ pair: 'BCO_USD', spot: 90, basis: -2, maxPain: 92, callWall: 95, putWall: 88, gammaFlip: 91 }) } }, now);
assert.equal(c2.data.markets['EUR/USD'].maxPain, 1.12); assert.ok(c2.data.markets.BCO_USD);

// an empty book is withheld (fail), a scale fault on max pain is withheld, a far wall only warns
const bad = OI.coreStore({ store: { A: row({ totalCallOI: 0, totalPutOI: 0 }), B: row({ maxPain: 108 }), C: row({ callWall: 1.40 }) } }, now);
assert.equal(bad.data.markets.A.maxPain, null); assert.ok(bad.data.markets.A.withheld);
assert.equal(bad.data.markets.B.maxPain, null);
assert.equal(bad.data.markets.C.callWall, 1.40);
assert.equal(bad.quality.items?.C?.status ?? 'warn', 'warn');

// stale: settlement a week old
assert.equal(OI.coreStore({ store: { 'EUR/USD': row({ oiAsOf: '2026-11-26' }) } }, now).stale, true);

// compare against the old route body: exact
const cmp = OI.compare(c, { data: { 'EUR/USD': row() } });
assert.equal(cmp.summary.differ, 0); assert.ok(cmp.summary.checks > 0); assert.equal(cmp.summary.agree, cmp.summary.checks);
assert.equal(OI.compare(c, { data: { 'EUR/USD': row({ maxPain: 1.13 }) } }).summary.differ, 1);
// a re-based store between the reads is not a disagreement
const moved = OI.compare(c, { data: { 'EUR/USD': row({ basisAt: now, spot: 1.081 }) } });
assert.equal(moved.summary.differ, 0); assert.equal(moved.summary.missing, 1);

// the one read: wrapped or bare, failed read null
const fake = map => ({ get: async k => { const v = map[k]; if (v instanceof Error) throw v; return v ?? null; } });
assert.deepEqual(await OI.readStores(fake({ oi_store: JSON.stringify({ data: { X: 1 } }), oi_store_cmdty: JSON.stringify({ Y: 2 }) })), { store: { X: 1 }, cmdty: { Y: 2 } });
assert.deepEqual(await OI.readStores(fake({ oi_store: new Error('down') })), { store: null, cmdty: null });
// readKey: only the OI keys; kvSafe swallows only the KV failure
await assert.rejects(OI.readKey(fake({}), 'other_key'));
assert.deepEqual(await OI.readKey(fake({ oi_history: JSON.stringify({ data: { EURUSD: [1] } }) }), 'oi_history'), { EURUSD: [1] });
assert.equal(await OI.readKey(fake({ oi_history: new Error('down') }), 'oi_history', { kvSafe: true }), null);
await assert.rejects(OI.readKey(fake({ oi_history: new Error('down') }), 'oi_history'));
await assert.rejects(OI.readKey(fake({ oi_store_cmdty: '{bad' }), 'oi_store_cmdty', { kvSafe: true }));
console.log('core oi: ok');

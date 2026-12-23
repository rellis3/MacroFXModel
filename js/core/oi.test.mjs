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
assert.equal(m.maxPain, 1.12); assert.equal(m.callWall, 1.09); assert.equal(m.gex, -1); assert.equal(m.atmIV, 7); assert.equal(m.expiry, 'EUUZ6');
assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// the one gamma state sits on every market; without a strike book it says so, and the stored full-book label is not passed off as it
assert.equal(m.gamma.state, null); assert.match(m.gamma.why, /no strike/); assert.equal(m.regime, null); assert.equal(m.fullBookGex, -3); assert.ok(c.data.gammaDefinition && c.data.gammaAssumption);
// commodities only where the main store has no key
const c2 = OI.coreStore({ store: { 'EUR/USD': row() }, cmdty: { 'EUR/USD': row({ maxPain: 9 }), BCO_USD: row({ pair: 'BCO_USD', spot: 90, basis: -2, maxPain: 92, callWall: 95, putWall: 88, gammaFlip: 91 }) } }, now);
assert.equal(c2.data.markets['EUR/USD'].maxPain, 1.12); assert.ok(c2.data.markets.BCO_USD);

// an empty book is withheld (fail), a scale fault on max pain is withheld, a far wall only warns
const bad = OI.coreStore({ store: { A: row({ totalCallOI: 0, totalPutOI: 0 }), B: row({ maxPain: 108 }), C: row({ callWall: 1.40 }) } }, now);
assert.equal(bad.data.markets.A.maxPain, null); assert.ok(bad.data.markets.A.withheld); assert.equal(bad.data.markets.A.gamma.state, null); assert.match(bad.data.markets.A.gamma.why, /failed its check/);
assert.equal(bad.data.markets.B.maxPain, null);
assert.equal(bad.data.markets.C.callWall, 1.40);
assert.equal(bad.quality.items?.C?.status ?? 'warn', 'warn');

// stale: settlement a week old
assert.equal(OI.coreStore({ store: { 'EUR/USD': row({ oiAsOf: '2026-11-26' }) } }, now).stale, true);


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
// a lopsided front expiry does not withhold a whole book with both sides (GBP/USD, 2026-12-22); a book of a few dozen contracts is withheld as thin (the Dow)
{
  const { qualityOf, marketOf, coreStore } = await import('./oi.js');
  const m = (o, bookOI) => ({ key: 'X', oiAsOf: '2026-12-22', spot: 1.27, callWall: 1.28, putWall: 1.26, maxPain: 1.27, totalCallOI: 792, totalPutOI: 35842, pcRatio: 45.26, gamma: { bookOI }, ...o }), now = Date.parse('2026-12-23T12:00:00Z');
  if (qualityOf(m({}, { calls: 20430, puts: 71125 }), now).status !== 'warn') throw new Error('a real lopsided expiry must warn, not fail');
  if (qualityOf(m({}, { calls: 100, puts: 71125 }), now).status !== 'fail') throw new Error('one side missing from the whole book must fail');
  const thin = qualityOf(m({ callWall: 0, putWall: 0, pcRatio: 0.2 }, { calls: 40, puts: 0 }), now);
  if (thin.status !== 'fail' || !/only 40 contracts/.test(JSON.stringify(thin.issues))) throw new Error('a thin book must say so');
}

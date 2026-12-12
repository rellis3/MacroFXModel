// js/core/econLevels.test.mjs: the core economic level series dataset (js/core/econLevels.js). Run: node js/core/econLevels.test.mjs
import assert from 'node:assert/strict';
import * as EL from './econLevels.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-04T12:00:00Z');
const stores = (o = {}) => ({
  cpi: { byCcy: { USD: { dims: { headlineLevel: { latestYoy: 3.1, latestDate: '2026-10-01' }, coreLevel: { latestYoy: 3.0, latestDate: '2026-10-01' } }, cadence: 'monthly' }, GBP: { dims: { headlineLevel: { latestYoy: 3.6, latestDate: '2026-11-18' } } } }, generatedAt: '2026-11-28T14:00:00Z' },
  gdp: { byCcy: { USD: { latestGrowth: 0.74, latestDate: '2026-07-01', cadence: 'quarterly' } }, generatedAt: '2026-12-04T10:00:00Z' },
  labor: { byCcy: { USD: { dims: { unemploymentTrend: { latestLevel: 4.4, latestDate: '2026-10-01' }, wageGrowth: { latestYoyPct: 3.8, latestDate: '2026-10-01' } }, cadence: 'monthly' } } },
  ...o,
});
const c = EL.coreStore({ stores: stores() }, now);
assert.deepEqual(checkEnvelope(c), []);
assert.equal(c.data.ccys.USD.cpiHeadline.value, 3.1); assert.equal(c.data.ccys.USD.gdpGrowth.value, 0.74); assert.equal(c.data.ccys.USD.gdpGrowth.cadence, 'quarterly');
assert.equal(c.data.ccys.GBP.cpiHeadline.date, '2026-11-18'); assert.equal(c.data.ccys.USD.unemployment.value, 4.4);
assert.equal(c.quality.status, 'pass'); assert.equal(c.stale, false);

// a units fault (CPI 310%) is withheld; a high but possible print only warns; a long-dead series fails the schedule
const bad = EL.coreStore({ stores: stores({ cpi: { byCcy: { USD: { dims: { headlineLevel: { latestYoy: 310, latestDate: '2026-10-01' }, coreLevel: { latestYoy: 18, latestDate: '2026-10-01' } } }, NZD: { dims: { headlineLevel: { latestYoy: 2, latestDate: '2023-01-01' } } } } } }) }, now);
assert.equal(bad.data.ccys.USD.cpiHeadline.value, null); assert.ok(bad.data.ccys.USD.cpiHeadline.withheld);
assert.equal(bad.data.ccys.USD.cpiCore.value, 18);
assert.equal(bad.data.ccys.NZD.cpiHeadline.value, null);


// the read: plain JSON, no unwrap; kvSafe
const kv = { get: async k => (k === 'cpi_v1' ? JSON.stringify({ data: 'kept', byCcy: {} }) : null) };
assert.equal((await EL.readEngine(kv, 'cpi')).data, 'kept');
assert.equal(await EL.readEngine(kv, 'gdp'), null);
await assert.rejects(EL.readEngine(kv, 'nope'));
const down = { get: async () => { throw new Error('down'); } };
await assert.rejects(EL.readEngine(down, 'cpi')); assert.equal(await EL.readEngine(down, 'cpi', { kvSafe: true }), null);
assert.equal((await EL.readAll(down)).errors.cpi, 'down');
assert.deepEqual(EL.byCcyDataAsOf({ byCcy: { USD: { latestDate: '2026-11-01' }, EUR: { latestDate: '2026-10-01' }, NZD: { latestDate: null } }, generatedAt: '2026-12-11T23:32:00Z' }), { asOf: '2026-10-01', newestDataDate: '2026-11-01' });
assert.deepEqual(EL.byCcyDataAsOf(null), { asOf: null, newestDataDate: null });
console.log('core econ-levels: ok');

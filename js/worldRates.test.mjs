// Tests for js/worldRates.js.   node js/worldRates.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCbpol, parseCbpolDaily, mergeDaily, worldRates, byIsoNumeric, AREAS, EURO_MEMBERS, overlayOfficial , lastGood, parseCbpolBulk, bisSeries } from './worldRates.js';
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const csv = readFileSync(new URL('../tests/fixtures/world_rates/cbpol_sample.csv', import.meta.url), 'utf8');
t('parses the real BIS CSV (quoted fields with commas)', () => {
  const b = parseCbpol(csv); assert.deepEqual(Object.keys(b).sort(), ['AR', 'MX', 'TR', 'US', 'XM']);
  assert.ok(b.MX.length >= 12); assert.ok(b.MX.every((x, i) => !i || x.period > b.MX[i - 1].period));
  assert.throws(() => parseCbpol('a,b\n1,2'));
});
t('cycle, changes, staleness and the euro area on the map', () => {
  const w = worldRates(parseCbpol(csv));
  assert.equal(w.banks.MX.iso, '484'); assert.equal(w.banks.MX.name, 'Mexico'); assert.equal(typeof w.banks.MX.change12m, 'number');
  assert.equal(w.banks.AR.stale, true); assert.equal(w.summary.banks, 4);
  const map = byIsoNumeric(w); assert.equal(map['484'].area, 'MX'); assert.equal(map['276'].area, 'XM'); assert.equal(map['250'].ccy, 'EUR');
  const syn = worldRates({ US: [{ period: '2026-01', rate: 4 }, { period: '2026-04', rate: 4.5 }], JP: [{ period: '2025-04', rate: 1 }, { period: '2026-01', rate: 0.5 }, { period: '2026-04', rate: 0.5 }] });
  assert.equal(syn.banks.US.cycle, 'hiking'); assert.equal(syn.banks.JP.cycle, 'on hold after cuts'); assert.equal(syn.banks.JP.change12m, -0.5);
});
t('every area has a name and currency; codes unique', () => {
  const isos = Object.values(AREAS).map(a => a[0]).filter(Boolean); assert.equal(new Set(isos).size, isos.length); assert.equal(EURO_MEMBERS.length, 20);
});
t('the daily series brings the newest month up to the last published day', () => {
  const m = { US: [{ period: '2026-08', rate: 4.375 }, { period: '2026-09', rate: 4.125 }, { period: '2026-10', rate: 4.125 }] };
  const d = parseCbpolDaily('FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE\nD,US,2026-11-20,3.875\nD,US,2026-11-24,3.875\nD,ZZ,2026-11-24,1\nM,US,2026-11,9\n');
  assert.equal(d.US.length, 2);
  const g = mergeDaily(m, d), w = worldRates(g.byArea, { lastDay: g.lastDay });
  assert.equal(w.asOf, '2026-11'); assert.equal(w.asOfDay, '2026-11-24'); assert.equal(w.banks.US.rate, 3.875); assert.equal(w.banks.US.asOfDay, '2026-11-24');
  assert.equal(w.banks.US.change3m, -0.5); assert.match(w.source, /daily/);
  const only = worldRates(m); assert.equal(only.asOfDay, null); assert.equal(only.banks.US.asOfDay, null); assert.match(only.source, /monthly$/);
});
t('overlayOfficial: a newer own-series rate replaces the lagging BIS one (the Fed at 3.875 "on hold" two days after a hike)', () => {
  const wr = { asOf: '2026-12', asOfDay: '2026-12-08', source: 'BIS', banks: {
    US: { area: 'US', rate: 3.875, asOf: '2026-12', asOfDay: '2026-12-08', change3m: 0, change12m: 0.25, cycle: 'on hold', stale: false, spark: [3.625, 3.875] },
    XM: { area: 'XM', rate: 2.5, asOf: '2026-12', asOfDay: '2026-12-08', change3m: 0, change12m: 0.5, cycle: 'on hold after hikes', stale: false },
    CA: { area: 'CA', rate: 2.5, asOf: '2026-12', asOfDay: '2026-12-07', change3m: 0.25, change12m: 0.25, cycle: 'hiking', stale: false } }, summary: {} };
  const o = overlayOfficial(wr, { USD: { rate: 4.125, asOf: '2026-12-11', source: 'DFEDTARL-DFEDTARU' }, EUR: { rate: 2.5, asOf: '2026-12-11' }, CAD: { rate: 2.75, asOf: '2026-12-05' } });
  assert.equal(o.banks.US.rate, 4.125); assert.equal(o.banks.US.bisRate, 3.875); assert.equal(o.banks.US.asOfDay, '2026-12-11'); assert.equal(o.banks.US.change3m, 0.25); assert.equal(o.banks.US.cycle, 'hiking'); assert.match(o.banks.US.official, /BIS not yet updated/);
  assert.equal(o.banks.XM, wr.banks.XM, 'same rate: untouched'); assert.equal(o.banks.CA, wr.banks.CA, 'an own-series date not after the BIS day: untouched');
  assert.equal(o.summary.hiking, 2); assert.equal(o.overlaid, 1); assert.equal(wr.banks.US.rate, 3.875, 'input not mutated');
  assert.equal(overlayOfficial(wr, {}), wr);
});
{
  let clock = 0, fail = true, saved = null, calls = 0;
  const make = () => lastGood({ now: () => clock, ttlMs: 100, retryMs: 10, load: async () => saved, save: async d => { saved = d; },
    build: async () => { calls++; if (fail) throw new Error('BIS HTTP 503'); return { ok: true, fetchedAt: `t${clock}` }; } });
  let read = make();
  await assert.rejects(read(), /503/, 'nothing ever saved: the error is thrown');
  fail = false; assert.deepEqual(await read(), { ok: true, fetchedAt: 't0' }); assert.deepEqual(saved, { ok: true, fetchedAt: 't0' });
  fail = true; clock = 200; read = make();                                   // a restart during an outage
  const old = await read(); assert.equal(old.savedCopy, true); assert.equal(old.fetchedAt, 't0'); assert.equal(old.warning, 'BIS HTTP 503');
  const c = calls; clock = 205; await read(); assert.equal(calls, c, 'not retried before retryMs');
  fail = false; clock = 211; const fresh = await read(); assert.equal(fresh.savedCopy, undefined); assert.equal(fresh.fetchedAt, 't211');
  n++;
}
{
  const csv = '\uFEFF"FREQ","REF_AREA","TITLE","2026-11","2026-12-18","2026-12-21"\n"M","US","a, b","3.875","",""\n"D","US","a","","3.875","4.125"\n"D","XX","a","","NaN",""\n';
  const b = parseCbpolBulk(csv, { monthStart: '2025-08', dayStart: '2026-09-15' });
  assert.deepEqual(b, { monthly: { US: [{ period: '2026-11', rate: 3.875 }] }, daily: { US: [{ period: '2026-12-18', rate: 3.875 }, { period: '2026-12-21', rate: 4.125 }] } });
  const down = async () => { throw new Error('BIS HTTP 503'); };
  const r = await bisSeries({ getText: down, getBulkCsv: async () => csv, now: Date.parse('2026-12-24') });
  assert.equal(r.viaBulk, true); assert.equal(r.lastDay.US, '2026-12-21'); assert.deepEqual(r.byArea.US.at(-1), { period: '2026-12', rate: 4.125 });
  await assert.rejects(bisSeries({ getText: down, getBulkCsv: async () => { throw new Error('HTTP 404'); } }), /503; BIS bulk file: HTTP 404/);
  n++;
}
console.log(`worldRates: ${n} tests passed`);

import test from 'node:test'; import assert from 'node:assert/strict';
import { realTen, realCells, inflationWhen } from './realTen.js';
const IN = { yields: [{ ccy: 'USD', y10: 5.21, y10AsOf: '2026-12-31' }, { ccy: 'AUD', y10: 4.823, y10AsOf: '2026-12-23' }, { ccy: 'GBP', y10: 5.0402, y10AsOf: '2026-12-17' }], levels: { USD: { cpiHeadline: { value: 3.73, date: '2026-11-01' } }, AUD: { cpiHeadline: { value: 4.9, date: '2026-11-25' } }, GBP: { cpiHeadline: { value: 3.6, date: '2026-12-16' } } },
  monthly: { CHF: { latestY10: 0.58, latestCpiYoy: 1.48, latestDate: '2026-11-01' }, USD: { latestY10: 4.97, latestCpiYoy: 3.73, latestDate: '2026-11-01' } }, indexed: [{ id: 'US_REAL_10Y', value: 3.01, date: '2026-12-31' }, { id: 'AU_REAL_10Y', value: 2.66, date: '2026-12-23' }] };
test('one sum for every country, and the protected bond in its own place', () => {
  const R = realTen(IN); assert.equal(R.USD.value, 1.48); assert.equal(R.AUD.value, -0.08); assert.equal(R.GBP.value, 1.44); assert.equal(R.CHF.value, -0.9); assert.equal(R.CHF.monthly, true); assert.equal(R.USD.monthly, false);
  assert.equal(R.USD.indexed.value, 3.01); assert.equal(R.AUD.indexed.value, 2.66); assert.equal(R.GBP.indexed, undefined); assert.equal(R.NZD, undefined);
  const C = realCells(R); assert.equal(C.USD.text, '+1.48%'); assert.equal(C.AUD.text, '\u22120.08%'); assert.match(C.CHF.sub, /Nov 2026 average/); assert.match(C.AUD.title, /less inflation 4\.9% \(out 25 Nov\)/); assert.deepEqual(realCells(realTen({})), {});
});
test('an inflation date says whether it is the month measured or the day it came out', () => {
  assert.deepEqual(inflationWhen({ date: '2026-11-01' }), { kind: 'month', text: 'Nov 2026' }); assert.deepEqual(inflationWhen({ date: '2026-12-13' }), { kind: 'out', text: 'out 13 Dec' });
  assert.equal(inflationWhen({ date: '2026-07-01', cadence: 'quarterly', release: { period: 'Q3 2026' } }).text, 'Q3 2026'); assert.equal(inflationWhen(null), null);
});

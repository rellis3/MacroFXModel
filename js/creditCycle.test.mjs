// node js/creditCycle.test.mjs
import assert from 'node:assert/strict';
import { parseGap, parseDsr, creditCycle, gapBand } from './creditCycle.js';

const gapCsv = '\uFEFFFREQ,BORROWERS_CTY,TC_BORROWERS,TC_LENDERS,CG_DTYPE,TITLE,2025-Q2,2026-Q1,2026-Q2\nQ,US,P,A,C,"a, b",-12,-10,-9.4\nQ,US,P,A,B,trend,150,151,152\nQ,JP,P,A,C,x,1,,11\n';
const dsrCsv = 'FREQ,BORROWERS_CTY,DSR_BORROWERS,2025-Q2,2026-Q2\nQ,US,P,14.5,14.2\nQ,US,H,9,9\n';
const b = creditCycle({ gap: parseGap(gapCsv), dsr: parseDsr(dsrCsv) });
assert.equal(b.period, '2026-Q2'); assert.equal(b.asOf, '2026-06-30');
const us = b.rows.find(r => r.area === 'US'), jp = b.rows.find(r => r.area === 'JP');
assert.deepEqual([us.gap.value, us.gap.chg1y, us.gap.pctile, us.band], [-9.4, 2.6, 100, 'below trend']);
assert.deepEqual([us.dsr.value, us.dsr.chg1y, us.dsr.pctile], [14.2, -0.3, 50]);
assert.equal(jp.band, 'far above trend'); assert.equal(jp.dsr, null);
assert.deepEqual([gapBand(2), gapBand(0), gapBand(null)], ['above trend', 'near trend', null]);
assert.throws(() => parseGap('nope,nope\n1,2'), /unexpected header/);
console.log('creditCycle: passed');

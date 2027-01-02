// node --test js/nzMonthly.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { parseNzMonthly, nzMonthlyLine, nzMonthlyUrl, readNzMonthly, SAVED } from './nzMonthly.js';
const HEAD = 'DATAFLOW,REF_AREA,FREQ,MEASURE,UNIT_MEASURE,ACTIVITY,ADJUSTMENT,TRANSFORMATION,TIME_HORIZ,METHODOLOGY,TIME_PERIOD,OBS_VALUE,OBS_STATUS,UNIT_MULT,DECIMALS,BASE_PER';
const row = (m, p, v) => `OECD.SDD.STES:DSD_STES@DF_FINMARK(4.0),NZL,M,${m},PA,_Z,_Z,_Z,_Z,N,${p},${v},A,0,2,`;
// the file as the OECD sent it on 1 Jan 2027: rows in no order
const CSV = [HEAD, row('IRLT', '2026-09', 4.94), row('IR3TIB', '2026-10', 3.25), row('IRLT', '2026-11', 4.78), row('IR3TIB', '2026-11', 3.19), row('IRLT', '2026-10', 5.01)].join('\n');
test('the newest month of each rate is read, whatever order the file is in', () => {
  const m = parseNzMonthly(CSV); assert.equal(m.ok, true); assert.equal(m.cadence, 'monthly'); assert.deepEqual(m.y10, { value: 4.78, period: '2026-11', prev: 5.01 }); assert.deepEqual(m.m3, { value: 3.19, period: '2026-11', prev: 3.25 });
});
test('the line says monthly, names the month, and says there is no daily yield', () => {
  const s = nzMonthlyLine(parseNzMonthly(CSV)); assert.match(s, /^New Zealand, monthly only: its 10-year government yield averaged 4\.78% in November 2026 \(down from 5\.01% the month before\), and its 3-month bank rate averaged 3\.19% in November 2026/); assert.match(s, /No daily yield is held/);
  assert.doesNotMatch(s, /2-year/);
});
test('a file that is not data gives nothing, and no line', () => { const m = parseNzMonthly('<html>blocked</html>'); assert.equal(m.ok, false); assert.equal(nzMonthlyLine(m), ''); assert.match(nzMonthlyUrl(Date.parse('2027-01-01')), /NZL\.M\.IRLT\+IR3TIB.*startPeriod=2025-11/); });
test('a service that fails on and off is asked again, and one that stays down leaves the saved month, never nothing', async () => {
  let n = 0; const wait = async () => {}, down = async () => { n++; throw new Error('HTTP 500'); }; assert.deepEqual(await readNzMonthly(down, { wait }), SAVED); assert.equal(n, 3); assert.match(nzMonthlyLine(SAVED), /in November 2026/);
  let k = 0; const m = await readNzMonthly(async () => { if (k++ < 1) throw new Error('HTTP 500'); return CSV; }, { wait }); assert.equal(m.saved, undefined); assert.equal(m.y10.value, 4.78); assert.equal((await readNzMonthly(down, { wait })).saved, undefined, 'the answer held beats the saved copy');
});

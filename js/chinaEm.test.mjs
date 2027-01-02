// China and emerging markets board (owner yes 2026-12-28). node --test js/chinaEm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChinaEm, spreadRead } from './chinaEm.js';
import { chinaEmHtml } from './terminal/chinaEmView.js';

const now = Date.UTC(2026, 11, 28);
const KH = 'REF_AREA,FREQ,MEASURE,UNIT_MEASURE,ACTIVITY,ADJUSTMENT,TRANSFORMATION,TIME_PERIOD,OBS_VALUE';
const keiCsv = [KH, 'CHN,M,IRLT,PA,_Z,_Z,_Z,2025-10,1.8', 'CHN,M,IRLT,PA,_Z,_Z,_Z,2026-09,1.68', 'CHN,M,IRLT,PA,_Z,_Z,_Z,2026-10,1.65',
  'CHN,M,EX,GR,_T,Y,G1,2026-11,-1.49', 'CHN,M,EX,GR,_T,Y,GY,2026-10,36.81', 'CHN,M,EX,GR,_T,Y,GY,2026-11,28.58', 'CHN,M,BCICP,PB,C,Y,_Z,2026-11,-1.2'].join('\n');
const CH = 'REF_AREA,FREQ,METHODOLOGY,MEASURE,UNIT_MEASURE,EXPENDITURE,ADJUSTMENT,TRANSFORMATION,TIME_PERIOD,OBS_VALUE';
const cpiCsv = [CH, 'CHN,M,N,CPI,PA,_T,N,GY,2026-10,0.7', 'CHN,M,N,CPI,PA,_T,N,GY,2026-11,0.6', 'BRA,M,N,CPI,PA,_T,N,GY,2026-11,4.82', 'MEX,M,N,CPI,PA,_T,N,GY,2024-07,5.57'].join('\n');
const daily = (n, f) => Array.from({ length: n }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, 23) - (n - 1 - i) * 864e5).toISOString().slice(0, 10), value: f(i) }));
const wr = { ok: true, banks: { CN: { rate: 3, asOfDay: '2026-12-19', change12m: 0, cycle: 'on hold' }, BR: { rate: 13.75, asOfDay: '2026-12-21', cycle: 'on hold after cuts' }, MX: { rate: 6.25, asOfDay: '2026-12-21', cycle: 'cutting' } } };
const em = { ok: true, pairs: { USDCNH: { ok: true, last: 6.6809, date: '2026-12-24', chg5d: -0.49, chg20d: 0.29 } } };

test('China: each reading with the month it belongs to; exports are the year-on-year series, not the month-on-month one', () => {
  const d = buildChinaEm({ keiCsv, cpiCsv, wr, em, now });
  assert.deepEqual([d.china.policy.rate, d.china.y10.value, d.china.y10.date, d.china.y10.yearAgo, d.china.cpi.value, d.china.exports.value, d.china.exports.prev, d.china.confidence.value, d.china.cnh.last],
    [3, 1.65, '2026-10', 1.8, 0.6, 28.58, 36.81, -1.2, 6.6809]);
  assert.equal(d.china.y10.behind, false);
});

test('an inflation print the source stopped updating is left out and named, and no real rate is drawn from it', () => {
  const d = buildChinaEm({ keiCsv, cpiCsv, wr, em, now }), by = Object.fromEntries(d.em.rows.map(r => [r.id, r]));
  assert.deepEqual([by.BR.cpi.value, by.BR.real], [4.82, 8.93]);
  assert.deepEqual([by.MX.cpi, by.MX.cpiEnded, by.MX.real, by.MX.policy.rate], [null, '2024-07', null, 6.25]);
  assert.equal(by.IN.policy, null);
  assert.match(chinaEmHtml(d), /ended Jul 24/);
});

test('a credit spread: basis points, the 20-session change and its place in the last year', () => {
  const s = spreadRead(daily(300, i => 1.5 + i * 0.001), now);
  assert.deepEqual([s.bp, s.date, s.chg20d, s.pct1y, s.hi1y], [180, '2026-12-23', 2, 100, 180]);
  assert.equal(spreadRead(daily(10, () => 2), now), null);
});

test('a source that did not answer leaves a dash and is named; nothing held at all is not ok', () => {
  const d = buildChinaEm({ keiCsv: null, cpiCsv, wr, em, corp: daily(300, () => 1.93), errors: { 'OECD key indicators': 'HTTP 503' }, now });
  assert.equal(d.china.y10, null); assert.equal(d.ok, true);
  const h = chinaEmHtml(d);
  assert.match(h, /Did not answer: OECD key indicators/); assert.match(h, /193bp/); assert.match(h, /a balance, not a PMI|the OECD file did not answer/);
  assert.equal(buildChinaEm({ now }).ok, false); assert.equal(chinaEmHtml(buildChinaEm({ now })), '');
});

test('BIS consumer prices fill an economy whose OECD series ended; a current OECD figure is kept', async () => {
  const { bisCpiSeries } = await import('./chinaEm.js');
  const H = 'STRUCTURE,STRUCTURE_ID,ACTION,FREQ:Frequency,REF_AREA:Reference area,UNIT_MEASURE:Unit of measure,TIME_PERIOD:Time period or range,OBS_VALUE:Observation Value,UNIT_MULT:Unit Multiplier';
  const row = (a, n, unit, p, v) => `dataflow,BIS:WS_LONG_CPI(1.0): Consumer prices statistics,I,M: Monthly,${a}: ${n},"${unit}",${p},${v},0: Units,,,`;
  const Y = '771: Year-on-year changes, in per cent', I = '628: Index, 2010 = 100';
  const csv = [H, row('MX', 'Mexico', Y, '2026-10', 3.75), row('MX', 'Mexico', Y, '2026-11', 3.877458), row('MX', 'Mexico', I, '2026-11', 201.8), row('BR', 'Brazil', Y, '2026-11', 9.99),
    'dataflow,BIS:WS_LONG_CPI(1.0): Consumer prices statistics,I,A: Annual,MX: Mexico,"' + Y + '",2025,4.1,0: Units', row('MX', 'Mexico', Y, '2014-12', 4)].join('\n');
  const bis = bisCpiSeries(csv);
  assert.deepEqual(bis.MX, [{ date: '2026-10-01', value: 3.75 }, { date: '2026-11-01', value: 3.877458 }], 'monthly year-on-year rows only, from 2015');
  const by = Object.fromEntries(buildChinaEm({ cpiCsv, bisCpi: bis, wr, em, now }).em.rows.map(r => [r.id, r]));
  assert.deepEqual([by.MX.cpi.value, by.MX.cpi.source, by.MX.real, by.MX.cpiEnded], [3.88, 'BIS', 2.37, undefined]);
  assert.deepEqual([by.BR.cpi.value, by.BR.cpi.source], [4.82, undefined], 'the OECD figure stands while it is current');
});

test('ChinaBond: the page\'s table gives the day\'s 10-year and 2-year; a page without it gives nothing; the board uses it ahead of the monthly average', async () => {
  const { chinaBondYields } = await import('./chinaEm.js'), td = a => a.map(x => `<td>${x}</td>`).join(' ');
  const page = `<li>&nbsp;10Yr </li><div id="gjqxData"><table><tr>${td(['Date', 'Maturity', 'Yield(%)', 'Daily Change(BP)', 'Monthly Change (BP)', 'Annual Change(BP)'])}</tr><tr><td rowspan="9">2026-12-31</td>${td(['2Yr', '1.10', '2.92', '-10.00', '-25.84'])}</tr><tr>${td(['10Yr', '1.56', '0.52', '-1.99', '-28.32'])}</tr></table></div>`;
  const y = chinaBondYields(page); assert.deepEqual(y, { date: '2026-12-31', y2: { value: 1.1, bp: 2.92, bp1y: -25.84 }, y10: { value: 1.56, bp: 0.52, bp1y: -28.32 } });
  assert.equal(chinaBondYields('<html>busy</html>'), null); assert.equal(chinaBondYields(page.replace('Yield(%)', 'Price')), null);
  const d = buildChinaEm({ keiCsv, cpiCsv, wr, em, cgb: y, now }); assert.match(chinaEmHtml(d), /1\.56%<\/span>[\s\S]*\+0\.01 on the day[\s\S]*31 Dec/); assert.match(d.note, /central bond depository/); assert.match(buildChinaEm({ keiCsv, now }).note, /monthly average/);
});

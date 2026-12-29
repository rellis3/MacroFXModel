// node --test js/terminal/fxPerfCore.test.mjs: the FX performance table and the currency matrix, on fixed fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanBars, shiftDate, refIndex, pctOver, range52, perfRow, usdValues, crossMatrix, buildFxPerformance, FX_PERF_ROWS, MATRIX_CCYS, groupOfRow } from './fxPerfCore.js';
import { DESK_UNIVERSE } from '../deskPack.js';
import { tableHtml, matrixHtml, sortRows, rangeBar, cardHtml } from './fxPerfView.js';

// weekdays from 2025-11-03 to 2026-11-27, close = 1 + i/1000 (a straight line), high/low +-0.002
function line(start = '2025-11-03', end = '2026-11-27', f = i => 1 + i / 1000) {
  const out = []; let i = 0;
  for (let d = start; d <= end; d = shiftDate(d, { days: -1 })) { const wd = new Date(`${d}T12:00:00Z`).getUTCDay(); if (wd === 0 || wd === 6) continue; const c = f(i++); out.push({ date: d, open: c, high: c + 0.002, low: c - 0.002, close: c }); }
  return out;
}

test('the rows are the desk universe: seven USD majors, every desk cross, gold and silver', () => {
  assert.deepEqual(FX_PERF_ROWS.slice(0, 7), DESK_UNIVERSE.fx_majors);
  assert.deepEqual(FX_PERF_ROWS.slice(7, -2), DESK_UNIVERSE.fx_crosses);
  assert.deepEqual(FX_PERF_ROWS.slice(-2), ['GOLD', 'SILVER']);
  assert.equal(groupOfRow('EURUSD'), 'major'); assert.equal(groupOfRow('AUDNZD'), 'cross'); assert.equal(groupOfRow('GOLD'), 'metal');
});

test('dates: a month back clamps the day; reference bars are on or before the target', () => {
  assert.equal(shiftDate('2026-03-31', { months: 1 }), '2026-02-28');
  assert.equal(shiftDate('2026-11-27', { days: 7 }), '2026-11-20');
  assert.equal(shiftDate('2026-11-27', { months: 3 }), '2026-08-27');
  const b = cleanBars([{ date: '2026-11-27', close: 3 }, { date: '2026-11-20', close: 2 }, { date: '2026-11-19', close: 1 }, { date: 'bad', close: 9 }, { date: '2026-11-26', close: null }]);
  assert.deepEqual(b.map(x => x.date), ['2026-11-19', '2026-11-20', '2026-11-27']);
  assert.equal(refIndex(b, '1d'), 1);
  assert.equal(refIndex(b, '1w'), 1);           // 2026-11-20 is exactly a week back
  assert.equal(refIndex(b, '1m'), -1);          // the history does not reach a month
  assert.equal(pctOver(b, '1w'), 50);
});

test('a row: last close, 1d / 1w / 1m / 3m / YTD, and the 1y range', () => {
  const bars = line();
  const r = perfRow('EURUSD', bars);
  const last = bars.at(-1).close, at = d => bars.findLast(x => x.date <= d).close;
  assert.equal(r.lastDate, '2026-11-27'); assert.equal(r.last, +last.toFixed(5));
  assert.equal(r['1d'], +((last / bars.at(-2).close - 1) * 100).toFixed(2));
  assert.equal(r['1w'], +((last / at('2026-11-20') - 1) * 100).toFixed(2));
  assert.equal(r['1m'], +((last / at('2026-10-27') - 1) * 100).toFixed(2));
  assert.equal(r['3m'], +((last / at('2026-08-27') - 1) * 100).toFixed(2));
  assert.equal(r.ytd, +((last / at('2025-12-31') - 1) * 100).toFixed(2));
  // a rising line closes near the top of its 1y range (the high is last + 0.002)
  assert.ok(r.pos52 > 0.98 && r.pos52 <= 1, String(r.pos52));
  assert.equal(r.hi52, +(last + 0.002).toFixed(5));
  const flat = range52([{ date: '2026-11-27', close: 1, high: 1, low: 1 }]); assert.equal(flat.pos, null);
  assert.equal(perfRow('GBPUSD', []).ok, false);
});

test('the matrix: row against column, from the USD legs, on common dates', () => {
  const dates = ['2026-11-25', '2026-11-26', '2026-11-27'];
  const mk = (vals) => dates.map((date, i) => ({ date, close: vals[i] }));
  const bars = { EURUSD: mk([1.10, 1.10, 1.12]), GBPUSD: mk([1.30, 1.30, 1.30]), USDJPY: mk([150, 150, 147]), AUDUSD: mk([0.65, 0.65, 0.65]), NZDUSD: mk([0.6, 0.6, 0.6]), USDCAD: mk([1.4, 1.4, 1.4]), USDCHF: mk([0.8, 0.8, 0.8]) };
  const v = usdValues(bars);
  assert.equal(v.USD.get('2026-11-27'), 1); assert.ok(Math.abs(v.JPY.get('2026-11-27') - 1 / 147) < 1e-12);
  const m = crossMatrix(v, '1d');
  assert.ok(m.ok); assert.equal(m.from, '2026-11-26'); assert.equal(m.to, '2026-11-27');
  const I = c => MATRIX_CCYS.indexOf(c);
  assert.equal(m.cells[I('EUR')][I('USD')], 1.82);                         // EUR/USD 1.10 -> 1.12
  assert.equal(m.cells[I('USD')][I('JPY')], -2);                           // USD/JPY 150 -> 147
  assert.equal(m.cells[I('EUR')][I('JPY')], +((1.12 * 147 / (1.10 * 150) - 1) * 100).toFixed(2));   // EUR/JPY from its legs
  assert.equal(m.cells[I('EUR')][I('EUR')], null);
  assert.equal(m.cells[I('GBP')][I('CAD')], 0);
  // the row average is the mean of its seven cells
  const row = m.cells[I('EUR')].filter(x => x != null); assert.equal(m.avg[I('EUR')], +(row.reduce((s, x) => s + x, 0) / 7).toFixed(2));
  assert.equal(crossMatrix(v, 'ytd').ok, false);
  delete bars.USDCHF; assert.equal(crossMatrix(usdValues(bars), '1d').ok, false);
});

// 2026-12-29: EUR/GBP read -0.20% in the table and -0.18% in the matrix beside it, on the same two closes: the matrix rebuilt every cross from its dollar pairs
test('the matrix and the table are one calculation: a quoted cross uses its own closes both ways round', () => {
  const bars = Object.fromEntries(FX_PERF_ROWS.map((n, k) => [n, line().map((b, i) => ({ ...b, close: b.close * (1 + ((i * 7 + k * 13) % 11) / 5000) }))]));
  const d = buildFxPerformance(bars, { now: Date.parse('2026-11-29T12:00:00Z') });
  for (const w of ['1d', '1w', '1m']) { const m = d.matrix[w]; let n = 0;
    for (const r of d.rows) { const i = m.ccys.indexOf(r.name.slice(0, 3)), j = m.ccys.indexOf(r.name.slice(3)); if (i < 0 || j < 0) continue; n++; assert.equal(m.cells[i][j], r[w], `${r.name} ${w}`); assert.ok(Math.abs((1 + m.cells[i][j] / 100) * (1 + m.cells[j][i] / 100) - 1) < 2e-4); }
    assert.equal(n, 28); }
});

test('the payload: the last close is dated, a market behind it is named, a missing market says why', () => {
  const bars = Object.fromEntries(FX_PERF_ROWS.map(n => [n, line()]));
  bars.EURNOK = line('2025-11-03', '2026-11-26'); delete bars.SILVER;
  const d = buildFxPerformance(bars, { now: Date.parse('2026-11-29T12:00:00Z'), errors: { SILVER: 'HTTP 504' } });
  assert.equal(d.lastClose, '2026-11-27'); assert.deepEqual(d.behind, [{ name: 'EURNOK', lastDate: '2026-11-26' }]);
  assert.equal(d.rows.find(r => r.name === 'SILVER').why, 'not loaded: HTTP 504');
  assert.ok(d.matrix['1d'].ok && d.matrix.ytd.ok && d.matrix['1w'].ok && d.matrix['1m'].ok);
  assert.equal(d.rows.length, FX_PERF_ROWS.length);
});

test('the view: sortable, the range bar, colour only on % changes, the matrix window', () => {
  const bars = Object.fromEntries(FX_PERF_ROWS.map((n, k) => [n, line('2025-11-03', '2026-11-27', i => (k % 2 ? 1 + i / 1000 : 2 - i / 1000))]));
  const d = buildFxPerformance(bars, { now: 0 });
  const s = sortRows(d.rows, { key: '1d', dir: -1 }); assert.ok(s[0]['1d'] >= s.at(-1)['1d']);
  assert.ok(sortRows([{ name: 'A', '1d': null }, { name: 'B', '1d': 1 }], { key: '1d', dir: 1 })[0].name === 'B');   // a missing value sinks either way
  const h = tableHtml(d, { sort: { key: 'ytd', dir: -1 }, group: 'major' });
  assert.equal((h.match(/<tr data-name=/g) ?? []).length, 7);
  assert.ok(h.includes('aria-sort="descending"'));
  assert.ok(/class="n (up|dn)"/.test(h));
  assert.ok(!/<td class="n (up|dn)">[\d.]+<\/td>/.test(h), 'the Last column is never coloured');
  assert.ok(rangeBar({ pos52: 0.25, lo52: 1, hi52: 2 }).includes('left:25%'));
  assert.ok(matrixHtml(d, '1w').includes('<th class="n">JPY</th>'));
  const c = cardHtml(d, { win: 'ytd' });
  assert.ok(c.includes('data-surface="panel.world.fxperf"') && c.includes('data-surface="panel.world.fxmatrix"') && /Fri,? 27 Nov 2026/.test(c));
  assert.ok(c.includes('data-win="ytd" aria-pressed="true"'));
});

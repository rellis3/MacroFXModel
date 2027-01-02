// node --test js/terminal/worldMonitorCore.test.mjs: the world monitor on fixed fixtures (levels, changes in % and bp, the z of the 1d move, as-of and staleness).
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekdaysBehind, moveZ, seriesRow, dxySeries, buildWorldMonitor, OANDA_OF, EQUITY, COMMODITIES, FX, YIELDS, londonDay, noClose } from './worldMonitorCore.js';
import { shiftDate, cleanBars } from './fxPerfCore.js';
import { worldMonitorHtml, asOfHtml, bp, sourcesHtml } from './worldMonitorView.js';
import { dxyFrom } from '../dxyIce.js';

// weekday series ending on `end`, value = f(i)
function series(end = '2026-11-27', n = 300, f = i => 100 + i) {
  const out = []; let d = end;
  while (out.length < n) { const wd = new Date(`${d}T12:00:00Z`).getUTCDay(); if (wd !== 0 && wd !== 6) out.push(d); d = shiftDate(d, { days: 1 }); }
  return out.reverse().map((date, i) => ({ date, close: f(i), high: f(i), low: f(i) }));
}
const NOW = Date.parse('2026-11-29T12:00:00Z');   // a Sunday

test('weekdays behind: Friday is current on Sunday and Monday; Thursday is one behind on Monday', () => {
  assert.equal(weekdaysBehind('2026-11-27', '2026-11-29'), 0);
  assert.equal(weekdaysBehind('2026-11-27', '2026-11-30'), 0);
  assert.equal(weekdaysBehind('2026-11-26', '2026-11-30'), 1);
  assert.equal(weekdaysBehind('2026-11-20', '2026-11-30'), 5);
  assert.equal(londonDay(NOW), '2026-11-29');
});

test('a holiday is not a missed close: Christmas for everything, the 24th for the DAX, a UK bank holiday for gilts', () => {
  assert.equal(weekdaysBehind('2026-12-24', '2026-12-28'), 0);
  const row = (id, d, today) => seriesRow(id, id, series(d), { today, source: 'oanda' });
  assert.equal(row('EURUSD', '2026-12-24', '2026-12-26').stale, false); assert.equal(row('EURUSD', '2026-12-23', '2026-12-26').behind, 1);
  assert.equal(row('DE30', '2026-12-23', '2026-12-25').stale, false); assert.equal(row('SPX500', '2026-12-23', '2026-12-25').stale, true);
  assert.equal(row('GBP10y', '2026-12-24', '2026-12-29').behind, 0);   // Boxing Day falls on Saturday, kept on Monday the 28th
});

test('the z of the 1d move: against the past year of 1d moves, null with too little history', () => {
  // alternating +1 / -1 % moves, then a +3 % day: the sd of the past moves is ~1, so z is ~3
  const b = []; let v = 100; const s = series('2026-11-27', 260, () => 0);
  for (let i = 0; i < s.length; i++) { if (i) v *= i === s.length - 1 ? 1.03 : (i % 2 ? 1.01 : 0.99); b.push({ date: s[i].date, close: v }); }
  const z = moveZ(cleanBars(b), 'pct');
  assert.ok(z > 2.8 && z < 3.2, String(z));
  assert.equal(moveZ(cleanBars(b.slice(-50)), 'pct'), null);
  // yields: bp moves
  const y = cleanBars(series('2026-11-27', 260, i => 4 + (i % 2 ? 0.05 : 0) + (i === 259 ? 0.15 : 0)));
  assert.ok(moveZ(y, 'bp') > 2, 'a 15-20bp day against 5bp wiggles is large');
});

test('a row: level, 1d / 1w / YTD in % for prices and bp for yields, as-of and stale', () => {
  const p = seriesRow('SPX500', 'S&P 500', series(), { today: '2026-11-29', source: 'oanda' });
  assert.equal(p.asOf, '2026-11-27'); assert.equal(p.level, 399); assert.equal(p.d1, +((399 / 398 - 1) * 100).toFixed(2));
  assert.equal(p.w1, +((399 / 394 - 1) * 100).toFixed(2)); assert.equal(p.stale, false);
  const y = seriesRow('USD2y', 'US 2y', series('2026-11-25', 300, i => 4 + i / 1000).map(b => ({ date: b.date, value: b.close })), { unit: 'bp', today: '2026-12-02', staleAfter: 2, dp: 3 });
  assert.equal(y.d1, 0.1); assert.equal(y.w1, 0.5); assert.equal(y.unit, 'bp');
  assert.equal(y.behind, 3); assert.equal(y.stale, true);   // Friday 27, Monday 30 and Tuesday 1 missing on Wednesday 2 Dec; Thursday 26 is Thanksgiving, no Treasury close
  // 2026-12-29: the chip gives the age in the site's one unit, trading days since the print (25 Nov to 2 Dec: 26 Nov, 27 Nov, 30 Nov, 1 Dec), the words
  // Data status and Rates use; the closes this market itself missed (3, Thanksgiving out) stay in the hover
  assert.ok(asOfHtml(y, '2026-12-02').includes('4 trading days old')); assert.match(asOfHtml(y, '2026-12-02'), /3 closes of its own market missed/);
  assert.equal(bp(-3.25), '−3.3bp');   // rounds half away from zero in display
});

test('the dollar index is rebuilt from its six legs on dates all six printed', () => {
  const legs = { EURUSD: 1.1, USDJPY: 150, GBPUSD: 1.3, USDCAD: 1.4, USDSEK: 10.5, USDCHF: 0.8 };
  const bars = Object.fromEntries(Object.entries(legs).map(([k, v]) => [k, [{ date: '2026-11-26', close: v }, { date: '2026-11-27', close: v * 1.01 }]]));
  bars.USDSEK = bars.USDSEK.slice(0, 1);   // SEK did not print on the 27th
  const d = dxySeries(bars);
  assert.equal(d.length, 1); assert.equal(d[0].date, '2026-11-26');
  assert.ok(Math.abs(d[0].close - dxyFrom({ eurusd: 1.1, usdjpy: 150, gbpusd: 1.3, usdcad: 1.4, usdsek: 10.5, usdchf: 0.8 })) < 1e-9);
});

test('the payload: five sections, labelled dollar rows, UK yield labelled 5y, sources with as-of, missing listed', () => {
  const bars = Object.fromEntries(Object.keys(OANDA_OF).map(n => [n, series()]));
  delete bars.HK33;
  const yields = Object.fromEntries(YIELDS.map(([c]) => [c, { y2: series('2026-11-26', 300, i => 3 + i / 1000).map(b => ({ date: b.date, value: b.close })), y10: series('2026-11-26', 300, i => 4 + i / 1000).map(b => ({ date: b.date, value: b.close })) }]));
  const broad = series('2026-11-20', 300, i => 120 + i / 100).map(b => ({ date: b.date, value: b.close }));
  const d = buildWorldMonitor({ bars, yields, broad, errors: { HK33: 'HTTP 404' }, now: NOW });
  assert.deepEqual(d.sections.map(s => s.id), ['equity', 'rates', 'dollar', 'commodities', 'fx']);
  const sec = id => d.sections.find(s => s.id === id);
  assert.equal(sec('equity').rows.length, EQUITY.length - 1);
  assert.equal(sec('commodities').rows.length, COMMODITIES.length); assert.equal(sec('fx').rows.length, FX.length);
  assert.deepEqual(sec('dollar').rows.map(r => r.id), ['DXY', 'BROAD']);
  assert.match(sec('dollar').rows[0].label, /ICE/); assert.match(sec('dollar').rows[1].label, /Fed/);
  assert.ok(sec('rates').rows.some(r => r.label === 'UK 2y') && !sec('rates').rows.some(r => r.label === 'UK 5y'));   // core 2y store since 2026-12-03
  assert.ok(sec('rates').rows.every(r => r.unit === 'bp'));
  assert.ok(sec('rates').rows.some(r => r.label === 'Euro area AAA 2y') && sec('rates').rows.some(r => r.label === 'Germany 10y') && !sec('rates').rows.some(r => r.label === 'Germany 2y'));
  assert.match(worldMonitorHtml(d), /not the cash close/); assert.match(sec('equity').rows.find(r => r.id === 'JP225').label, /CFD/); assert.ok(!d.sources.some(s => /Yahoo/.test(s.label)));
  assert.equal(d.sources.find(s => s.id === 'broad').stale, false);   // weekly: 4 weekdays behind is normal
  assert.equal(d.sources.find(s => s.id === 'oanda').asOf, '2026-11-27');
  assert.deepEqual(d.missing, [{ key: 'HK33', why: 'HTTP 404' }]);
  const h = worldMonitorHtml(d);
  assert.ok(h.includes('data-surface="panel.world.monitor"') && h.includes('Government yields') && h.includes('changes in bp'));
  assert.ok(h.includes('1 not loaded'));
  assert.ok(!/wm-z[^"]*(up|dn)/.test(h), 'the z is never green or red');
  assert.ok(worldMonitorHtml({ ok: false, error: 'x' }).includes('x'));
});

// 2026-12-29: "OANDA 28 Dec · stale" on Tuesday morning. The last finished close is not stale before the next one exists, and one row behind does not make its source stale.
test('a source is stale only when its newest close is behind; one older row is counted beside it', () => {
  const tue = Date.parse('2026-12-29T07:59:00Z'), bars = Object.fromEntries(Object.keys(OANDA_OF).map(n => [n, series('2026-12-28')]));
  // HK33, not AU200: since 2026-12-29 Sydney's Boxing Day (kept on Monday 28 Dec) is not a missed close
  bars.HK33 = series('2026-12-24');
  const o = buildWorldMonitor({ bars, yields: {}, broad: null, errors: {}, now: tue }).sources.find(s => s.id === 'oanda');
  assert.equal(o.asOf, '2026-12-28'); assert.equal(o.stale, false); assert.equal(o.older, 1); assert.match(sourcesHtml({ sources: [o] }), /1 row late: Hang Seng CFD/); assert.doesNotMatch(sourcesHtml({ sources: [o] }), /stale/);
  // a weekend and Christmas Day between: Thursday's close on Saturday is still the last close
  const sat = buildWorldMonitor({ bars: Object.fromEntries(Object.keys(OANDA_OF).map(n => [n, series('2026-12-24')])), yields: {}, broad: null, errors: {}, now: Date.parse('2026-12-26T10:00:00Z') }).sources[0];
  assert.equal(sat.stale, false);
  // a close really missed: Monday's close still the newest on Wednesday
  assert.equal(buildWorldMonitor({ bars, yields: {}, broad: null, errors: {}, now: Date.parse('2026-12-30T10:00:00Z') }).sources[0].stale, true);
});

test('Sydney keeps Boxing Day on Monday 28 Dec: the ASX is not late on Tuesday; a row inside its lag still says its age', () => {
  assert.equal(noClose('AU200', '2026-12-28'), true); assert.equal(noClose('AU200', '2026-08-31'), false, 'the UK summer bank holiday is not an Australian one');
  assert.match(asOfHtml({ asOf: '2026-12-23', behind: 2, stale: false }, '2026-12-29'), /trading days old/); assert.doesNotMatch(asOfHtml({ asOf: '2026-12-23', behind: 2, stale: false }, '2026-12-29'), /gold/);
});

test('the Shanghai Composite is its own row with its own source, and is absent when the feed is', () => {
  const w = china => buildWorldMonitor({ bars: { SPX500: series() }, china, now: NOW }), row = x => x.sections.flatMap(s => s.rows).find(q => q.id === 'SSEC');
  assert.equal(row(w(series())).asOf, '2026-11-27'); assert.equal(row(w(series())).source, 'china'); assert.ok(w(series()).sources.some(s => s.id === 'china')); assert.equal(row(w(null)), undefined);
});

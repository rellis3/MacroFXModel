import test from 'node:test';
import assert from 'node:assert/strict';
import { worldEconomies, worldEconomiesHtml, monthOf, BANK_AIM } from './worldEconomies.js';

const esc = s => String(s);
const gdp = { byCcy: { USD: { latestGrowth: 0.8, latestDate: '2026-07-01', z: 0.5, recessionFlag: false }, GBP: { latestGrowth: -0.2, latestDate: '2026-04-01', z: -1, recessionFlag: true }, EUR: { latestGrowth: 0.3, latestDate: '2026-07-01', z: 0, recessionFlag: false } } };
const cpi = { byCcy: { USD: { dims: { headlineLevel: { latestYoy: 4.0, latestDate: '2026-09-01', target: 2 }, coreLevel: { latestYoy: 2.8, latestDate: '2026-09-01', target: 2 } } }, EUR: { dims: { headlineLevel: { latestYoy: 2.1, latestDate: '2026-09-01', target: 2 } } }, GBP: { dims: {}, discontinued: {} }, CHF: { dims: { headlineLevel: { latestYoy: 0.2, latestDate: '2026-09-01', target: 2 } } } } };
const labor = { byCcy: { USD: { dims: { unemploymentTrend: { latestLevel: 4.2, latestDate: '2026-09-01' }, wageGrowth: { latestYoyPct: 3.0, latestDate: '2026-09-01' } } }, EUR: { dims: { unemploymentTrend: { latestLevel: 6.3, latestDate: '2026-08-01' } } } } };
const curve = { byCcy: { USD: { latestSlope: 0.34, latestDate: '2026-09-01' }, JPY: { latestSlope: -0.1, latestDate: '2026-09-01' } } };

test('rows carry the raw prints and leave missing feeds null', () => {
  const w = worldEconomies({ gdp, cpi, labor, curve });
  const gb = w.rows.find(r => r.ccy === 'GBP'), us = w.rows.find(r => r.ccy === 'USD');
  assert.equal(w.rows.length, 8);
  assert.equal(gb.inflation, null);
  assert.equal(us.inflation.head, 4.0);
  assert.equal(us.inflation.core, 2.8);
  assert.equal(us.jobs.unemp, 4.2);
  assert.equal(w.rows.find(r => r.ccy === 'NZD').growth, null);
});

test('cross lines compare economies and name the squeezed, flagged and inverted', () => {
  const t = worldEconomies({ gdp, cpi, labor, curve }).lines.join(' ');
  assert.match(t, /Headline inflation is highest in USD \(4\.0%\) and lowest in CHF \(0\.2%\)/);
  assert.match(t, /strongest in USD .* weakest in GBP/);
  assert.match(t, /Wages are growing slower than prices in USD/);
  assert.match(t, /recession flag is on for GBP/);
  assert.match(t, /inverted .* in JPY/);
});

// 2026-12-29: growth and jobs moved to the euro area's own series (the engines moved on 27 and 28 Dec), so only the curve, spending, confidence and trade still say Germany
test('EUR growth and jobs are the euro area, the curve is named as Germany; each bank keeps its own aim', () => {
  const w = worldEconomies({ gdp: { byCcy: { ...gdp.byCcy, EUR: { latestGrowth: 9, latestDate: '2026-07-01', recessionFlag: false } } }, cpi, labor: { byCcy: { ...labor.byCcy, EUR: { dims: { ...labor.byCcy.EUR.dims, wageGrowth: { latestYoyPct: 1 } } } } }, curve });
  assert.match(w.lines.join(' '), /strongest in EUR \(\+9/); assert.match(w.lines.join(' '), /slower than prices in USD and EUR,/);
  assert.match(worldEconomies({ curve: { byCcy: { EUR: { latestSlope: -0.2, latestDate: '2026-09-01' } } } }).lines.join(' '), /inverted .* in EUR \(Germany\)/);
  assert.equal(BANK_AIM.CHF.text, 'below 2%'); assert.deepEqual([BANK_AIM.AUD.lo, BANK_AIM.AUD.hi], [2, 3]);
});

test('no line implies a direction', () => {
  const t = worldEconomies({ gdp, cpi, labor, curve }).lines.join(' ');
  assert.doesNotMatch(t, /will |likely|expect|forecast|should/i);
});

test('table shows no feed rather than a guess, and the month each print describes', () => {
  const h = worldEconomiesHtml(worldEconomies({ gdp, cpi, labor, curve }), esc, '2026-11-01');
  assert.match(h, /no feed/);
  assert.match(h, /Sep/);
  assert.match(h, /recession flag/);
  assert.match(h, /−10bp/);
  assert.equal(worldEconomiesHtml(null, esc), '');
});

test('monthOf adds the year only when it differs', () => {
  assert.equal(monthOf('2026-09-01', '2026-11-01'), 'Sep');
  assert.equal(monthOf('2025-12-01', '2026-11-01'), 'Dec 25');
  assert.equal(monthOf(null), '');
});

test('withOfficial: the country picker\'s official figure replaces the engine\'s, a release day is said as one, and an older quarter never replaces a newer', async () => {
  const { withOfficial } = await import('./worldEconomies.js');
  const w = withOfficial(worldEconomies({ gdp, cpi, labor, curve }), [
    { ccy: 'GBP', gdp: { v: 0.6, date: '2026-07-01', src: 'Final GDP q/q' }, cpi: null, core: null, unemp: { v: 4.7, date: '2026-12-15', released: true, src: 'print' }, wages: null },
    { ccy: 'USD', gdp: { v: 9, date: '2026-04-01', src: 'an older print' }, cpi: null, core: null, unemp: null, wages: null }]);
  const gb = w.rows.find(r => r.ccy === 'GBP'), us = w.rows.find(r => r.ccy === 'USD');
  assert.equal(gb.growth.v, 0.6); assert.equal(gb.jobs.unemp, 4.7); assert.equal(us.growth.v, 0.8); assert.equal(us.inflation.head, 4.0);
  assert.match(worldEconomiesHtml(w, esc, '2026-12-29'), /4\.7% <small>out of work<\/small>.*out 15 Dec/);
});

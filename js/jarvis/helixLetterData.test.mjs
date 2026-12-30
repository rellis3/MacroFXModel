// node js/jarvis/helixLetterData.test.mjs
import assert from 'node:assert/strict';
import { levelsBlock, positioningBlock, optionsBlock, chartsBlock, freshCharts, gradeWatch, parkinson } from './helixLetterData.js';

// THE LEVELS MAP: prices from the open and the % moves; options levels only without a data warning
const sr = { data: { instruments: { EURUSD: { date: '2026-12-11', dayOpen: 1.1, prior: { pdh: 1.105, pdl: 1.095, pdc: 1.099 } }, NQ: { date: '2026-12-11', dayOpen: 20000, prior: {} } } } };
const vf = { data: { instruments: { EURUSD: { oh_median: 0.3, ol_median: 0.3, oh_75: 0.5, ol_75: 0.5, hl_median: 0.6 } } } };
const oi = { data: { markets: { 'EUR/USD': { gammaFlip: 1.102, callWall: 1.11, putWall: 1.09, oiAsOf: '2026-12-10', atmIV: 8 }, NAS100_USD: { gammaFlip: 1, dataWarning: 'stale' } } } };
const rows = [{ key: 'EURUSD', oc: 0.1, oh: 0.2, ol: 0.05 }, { key: 'NQ', oc: -1, oh: 0, ol: 1.2 }];
const L = levelsBlock(rows, vf, oi, sr, { list: [{ pair: 'EURUSD', k: 1.1, n: 1e9 }, { pair: 'EURUSD', k: 1.105, n: 2e9 }] });
const eu = L.markets.find(m => m.key === 'EURUSD'), nq = L.markets.find(m => m.key === 'NQ');
assert.equal(eu.price, 1.1011); assert.equal(eu.reachUp, 1.1033); assert.equal(eu.reachDn, 1.0967); assert.equal(eu.hi, 1.1022); assert.equal(eu.lo, 1.09945);
assert.equal(eu.where, 'inside its typical day'); assert.equal(eu.flipSide, 'below');
assert.equal(eu.expiry.k, 1.105, 'the biggest expiry');
assert.ok(eu.levels.some(l => l.id === 'callWall' && l.kind === 'options'));
assert.equal(nq.flip, null, 'a data warning keeps the options levels off'); assert.equal(nq.lo, 19760);
assert.equal(levelsBlock([], vf, oi, { data: { instruments: {} } }), null);

// POSITIONING: most extreme first, crowded labels at 90 / 10
const P = positioningBlock({ data: { reportDate: '2026-12-01', markets: { EUR: { key: 'EUR', pct: 8, netPctOI: -6.9, week: { pp: -0.8 } }, GOLD: { key: 'GOLD', pct: 55, netPctOI: 20, week: { pp: 1 } }, XXX: { key: 'XXX', pct: 1 } } } });
assert.deepEqual(P.rows.map(x => x.key), ['EUR', 'GOLD']); assert.equal(P.rows[0].extreme, 'crowded short'); assert.equal(P.rows[1].extreme, null);

// CHEAP OR DEAR: Parkinson from daily ranges; a constant 1% range is about 9.5% a year
assert.ok(Math.abs(parkinson(Array(20).fill(1)) - 9.53) < 0.05);
assert.equal(parkinson([1, 2]), null);
const O = optionsBlock(oi, { rows: [{ key: 'EURUSD', spark: Array(20).fill(0.5) }] }, k => k);
assert.equal(O.rows.length, 1); assert.equal(O.rows[0].label, 'dear', '8% implied against 4.8% realised'); assert.equal(O.rows[0].ratio, 1.68);
assert.equal(O.rows[0].rv, 4.8);

// CHART OF THE DAY: the default pick is the series nearest its window's edge
const pts = (f, n = 60) => Array.from({ length: n }, (_, i) => [`2026-10-${String(i % 28 + 1).padStart(2, '0')}`, f(i)]);
const C = chartsBlock({ series: { hy: { points: pts(i => 3 + i / 100) }, vix: { points: pts(i => 15 + Math.sin(i)) }, nope: { points: pts(i => i) } } });
assert.equal(C.pick, 'hy'); assert.equal(C.series.hy.rank, 100); assert.ok(!C.series.nope);
assert.equal(chartsBlock({ series: {} }), null);

// THE WATCH LEVELS, graded
const g = gradeWatch([{ level: { market: 'EURUSD', price: 1.1, side: 'above' } }, { level: { market: 'EURUSD', price: 1.1, side: 'sideways' } }, { level: { market: 'XXX', price: 1, side: 'above' } }, {}], L);
assert.equal(g.length, 1); assert.equal(g[0].met, true); assert.equal(g[0].now, 1.1011);

// A STORED ISSUE'S CHART: the close that was out before its day joins the line; the day's own close, or a series that no longer agrees, does not
{
  const pts = Array.from({ length: 30 }, (_, i) => [`2026-11-${String(i + 1).padStart(2, '0')}`, 16 + (i % 3)]), old = chartsBlock({ series: { vix: { points: pts } } }), last = pts.at(-1);
  const f = freshCharts(old, { series: { vix: { points: [last, ['2026-12-23', 15.68], ['2026-12-24', 14]] } } }, '2026-12-24');
  assert.equal(f.series.vix.last, 15.68); assert.equal(f.series.vix.lastDate, '2026-12-23'); assert.equal(f.series.vix.min, 15.68); assert.equal(f.series.vix.points.length, 31); assert.equal(f.pick, old.pick);
  assert.equal(freshCharts(old, { series: { vix: { points: [[last[0], 99], ['2026-12-23', 15.68]] } } }, '2026-12-24'), old); assert.equal(freshCharts(old, null, '2026-12-24'), old);
}

console.log('helixLetterData: ok');

// 2026-12-30: the Letter's map draws the terminal's lines (QLIKE) where that board is for the market's day; another day's board is not used
{ const day = sr.data.instruments.EURUSD.date ?? null, q = { session: day ?? 'x', levels: { EURUSD: { oh_p50: 0.2, oh_p75: 0.37, ol_p50: 0.21, ol_p75: 0.37, hl_p50: 0.48 } } };
  const row = b => (b?.markets ?? b)?.find?.(x => x.key === 'EURUSD'), a = row(levelsBlock(rows, vf, oi, sr, null, q)), o = row(levelsBlock(rows, vf, oi, sr, null, { ...q, session: '1999-01-01' })), n = row(levelsBlock(rows, vf, oi, sr));
  assert.equal(a.usualRange, 0.48); assert.ok(Math.abs(a.reachUp / a.open - 1.002) < 1e-4); if (day) assert.equal(o.usualRange, n.usualRange); }

import test from 'node:test';
import assert from 'node:assert/strict';
import { firstHalfHour, recordOf, lean, dataScenario, cbScenario, buildScenarios, CAVEAT, MIN_SIDE } from './releaseScenarios.js';

const row = (fam, s, m30, t = '2025-01-10T13:30:00Z') => ({ family: fam, surprise: s, t, M: { usdcad: { m30 }, dx: { m30: -m30 } } });
const rows = [...Array(6)].map((_, i) => row('CAJOBS', 1, -0.1 - i * 0.01)).concat([...Array(5)].map((_, i) => row('CAJOBS', -1, i < 4 ? 0.12 : -0.05)), [row('CAJOBS', 0, 0.5), row('NFP', 1, 1)]);
const hist = { found: true, first: '2016-01-08', last: '2026-12-04', summary: { withForecast: 40, above: 18, inline: 3, below: 19 } };

test('firstHalfHour counts each side, skips zero surprises and other families, needs MIN_SIDE each side', () => {
  const d = firstHalfHour(rows, 'CAJOBS', 'usdcad');
  assert.deepEqual([d.hot.n, d.hot.up, d.hot.down, d.cold.n, d.cold.up, d.cold.down], [6, 0, 6, 5, 4, 1]);
  assert.equal(d.hot.m30, -0.125);
  assert.equal(firstHalfHour(rows.filter(x => x.surprise !== -1 || Math.random() > 2).slice(0, 9), 'CAJOBS', 'usdcad'), null);   // cold side 3 < MIN_SIDE
  assert.equal(MIN_SIDE, 5);
  assert.equal(firstHalfHour(rows, 'ECB', 'eurusd'), null);
});

test('lean says a side only when two thirds moved one way', () => {
  assert.deepEqual(lean({ n: 6, up: 0, down: 6 }), { up: false, k: 6, n: 6 });
  assert.equal(lean({ n: 6, up: 3, down: 3 }), null);
  assert.deepEqual(lean({ n: 5, up: 4, down: 1 }), { up: true, k: 4, n: 5 });
});

test('a data release: record, size, both cases with n, and the caveat always follows a direction', () => {
  const x = { event: 'Employment Change', ccy: 'CAD', ms: Date.parse('2026-12-18T13:30:00Z'), forecast: '10.0K', previous: '66.6K', hist: { key: 'USDCAD', x30: 3.1, n: 29 } };
  const s = dataScenario(x, { relRows: rows, history: hist });
  assert.equal(s.family, 'CAJOBS'); assert.equal(s.direction.id, 'usdcad');
  assert.equal(s.cases.length, 2);
  assert.match(s.cases[0].text, /stronger than forecast, USD\/CAD fell in the first 30 minutes 6 times out of 6/);
  assert.match(s.cases[1].text, /weaker than forecast, USD\/CAD rose in the first 30 minutes 4 times out of 5/);
  assert.ok(s.lines.includes(CAVEAT));
  assert.ok(s.lines.some(l => /above forecast 18 times, in line 3 and below 19, out of 40/.test(l)));
  assert.ok(s.lines.some(l => /about 3.1 times an ordinary half hour/.test(l)));
  assert.ok(!s.lines.some(l => /\b(buy|sell|long|short)\b/i.test(l)), 'never a call');
});

test('a release with too little two-sided history says so and carries no direction or caveat', () => {
  const s = dataScenario({ event: 'CPI m/m', ccy: 'USD', ms: 0, forecast: '0.3%' }, { relRows: rows, history: null });
  assert.equal(s.family, 'CPI'); assert.equal(s.direction, null); assert.equal(s.cases.length, 0);
  assert.ok(!s.lines.includes(CAVEAT)); assert.ok(s.lines.some(l => /not hold enough prints/.test(l)));
});

test('a central bank: consensus record, priced change, size, and never a direction', () => {
  const s = cbScenario({ event: 'Official Bank Rate', ccy: 'GBP', ms: 0, forecast: '3.75%', previous: '4.00%', priced: { m3: { bp: -31 } } },
    { history: { found: true, first: '2015-02-05', summary: { withForecast: 60, above: 1, inline: 57, below: 2 } }, size: { x30: 6.2, n: 21 } });
  assert.equal(s.kind, 'cb'); assert.equal(s.direction, null); assert.equal(s.cases.length, 0);
  assert.ok(s.lines.some(l => /matched the consensus 57 times and surprised 3 \(1 higher, 2 lower\)/.test(l)));
  assert.ok(s.lines.some(l => /about 31 basis points of cuts/.test(l)));
  assert.ok(s.lines.some(l => /6.2 times an ordinary half hour/.test(l)));
});

test('buildScenarios orders by time and survives a failing history lookup', () => {
  const blk = { start: '2026-12-14', explain: [{ event: 'Employment Change', ccy: 'CAD', ms: 2, hist: null }], meetings: [{ event: 'Main Refinancing Rate', ccy: 'EUR', ms: 1 }] };
  const out = buildScenarios(blk, { relRows: rows, historyOf: () => { throw new Error('x'); } });
  assert.deepEqual(out.rows.map(r => r.kind), ['cb', 'data']);
  assert.equal(recordOf(null), null);
});

test('the family can come from a print at the same minute (the UK jobs report leads with unemployment)', () => {
  const gb = [...Array(5)].map(() => ({ family: 'GBJOBS', surprise: 1, t: '2025-01-01', M: { gbpusd: { m30: 0.1 } } })).concat([...Array(5)].map(() => ({ family: 'GBJOBS', surprise: -1, t: '2025-02-01', M: { gbpusd: { m30: -0.1 } } })));
  const s = dataScenario({ event: 'Unemployment Rate', ccy: 'GBP', ms: 0, also: [{ event: 'Average Earnings Index 3m/y' }] }, { relRows: gb });
  assert.equal(s.family, 'GBJOBS'); assert.equal(s.direction.id, 'gbpusd'); assert.equal(s.cases[0].up, 5);
});

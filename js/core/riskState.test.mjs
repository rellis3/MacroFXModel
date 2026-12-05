// node js/core/riskState.test.mjs
import assert from 'node:assert/strict';
import { coreStore, parseComponent, directionOf } from './riskState.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-02T12:00:00Z');
const drivers = [
  { key: 'vixLevel', label: 'VIX vs its 1-year range', reading: 'VIX 19.3, 73th percentile of the year', d: -1, w: 0.25, contrib: -0.25, source: 'CBOE VIX daily', asOf: '2026-12-01T23:59:00.000Z' },
  { key: 'vixTerm', label: 'VIX / VIX3M', reading: '0.93 (contango)', d: 0, w: 0.25, contrib: 0, asOf: '2026-12-01T23:59:00.000Z' },
  { key: 'credit', label: 'HY credit spread, 20-day change', reading: 'HY OAS 3.60% +17bp in 20 days', d: 0, w: 0.25, contrib: 0, asOf: '2026-11-30T23:59:00.000Z' },
  { key: 'spxTrend', label: 'S&P 500, 20-day return', reading: '+0.3% in 20 sessions', d: 0, w: 0.25, contrib: 0, asOf: '2026-12-02T00:00:00.000Z' },
];
const bias = { ok: true, date: '2026-12-02', issuedAt: '2026-12-02T05:32:50.076Z', asOf: '2026-12-02T05:32:50.076Z', version: 'theory-v1', live: false,
  risk: { score: -0.25, coverage: 1, drivers, missing: [] } };
const flags = { ok: true, computed_at: '2026-12-02T11:45:00Z', level: 'CALM', active: 0, available: 5, note: 'calm',
  flags: [{ key: 'vix_level', label: 'VIX elevated', on: false, value: 19.26, asOf: '2026-12-01' }, { key: 'vix_term', label: 'VIX curve backwardated', on: false, value: 0.927, asOf: '2026-12-01' },
    { key: 'evz_stress', label: 'FX IV', on: null, value: null }], move: { level: 89.43, pct1y: 77, chg5: -9.4, chg20: -10.9, asOf: '2026-12-02' } };

// parsing the bias engine's readings (unicode minus included)
assert.deepEqual(parseComponent('vixLevel', 'VIX 19.3, 73th percentile of the year'), { level: 19.3, pct1y: 73 });
assert.deepEqual(parseComponent('credit', 'HY OAS 3.60% −12bp in 20 days'), { hyOasPct: 3.6, chg20bp: -12 });
assert.deepEqual(parseComponent('spxTrend', '−2.1% in 20 sessions'), { ret20Pct: -2.1 });
assert.deepEqual(parseComponent('vixTerm', '1.04 (inverted: near-term fear)'), { ratio: 1.04 });
assert.deepEqual(parseComponent('vixTerm', null), {});

// direction: the bias engine's labelOf on R
assert.equal(directionOf({ score: -0.25, coverage: 1, drivers }).direction, 'neutral');
assert.equal(directionOf({ score: -0.75, coverage: 1, drivers: [{ contrib: -0.5 }, { contrib: -0.25 }] }).direction, 'risk-off');
assert.equal(directionOf({ score: 1, coverage: 1, drivers: [{ contrib: 0.5 }, { contrib: 0.5 }] }).direction, 'risk-on');
assert.equal(directionOf({ score: 1, coverage: 0.25, drivers: [{ contrib: 1 }] }).direction, 'neutral');
assert.equal(directionOf(null).direction, null);

const core = coreStore({ bias, flags }, now);
assert.deepEqual(checkEnvelope(core), []);
assert.equal(core.ok, true);
assert.equal(core.stale, false, core.staleWhy);
assert.equal(core.data.direction, 'neutral');
assert.equal(core.data.score, -0.25);
assert.equal(core.data.components.vixLevel.level, 19.3);
assert.equal(core.data.components.credit.chg20bp, 17);
assert.equal(core.data.alarm.level, 'CALM');
assert.equal(core.data.alarm.move.level, 89.43);
assert.equal(core.asOf, '2026-12-02T00:00:00.000Z');
assert.equal(core.sources[0].id, 'bias_engine_2026-12-02');
assert.ok(core.sources.some(s => s.id === '/api/risk-flags'));
// stale: an issue older than 74h, or no flags
assert.equal(coreStore({ bias: { ...bias, issuedAt: '2026-11-28T05:30:00Z' }, flags }, now).stale, true);
assert.match(coreStore({ bias, flags: null }, now).staleWhy, /no risk flags/);
const empty = coreStore({}, now);
assert.deepEqual(checkEnvelope(empty), []);
assert.equal(empty.ok, false);
assert.equal(empty.data.direction, null);
// missing drivers carried with why
assert.equal(coreStore({ bias: { ...bias, risk: { ...bias.risk, missing: [{ key: 'spxTrend', label: 'S&P', w: 0.25, why: 'no SPX500 daily closes' }] } }, flags }, now).data.components.spxTrend.missing, 'no SPX500 daily closes');

console.log('riskState core: ok');

// owner 2026-12-03: the neutral band is |R| < 0.3
{
  const { directionOf, NEUTRAL_R } = await import('./riskState.js');
  const assert = (await import('node:assert/strict')).default;
  assert.equal(NEUTRAL_R, 0.3);
  assert.equal(directionOf({ score: -0.25, coverage: 1, drivers: [{ contrib: -0.25 }] }).direction, 'neutral');
  assert.equal(directionOf({ score: -0.4, coverage: 1, drivers: [{ contrib: -0.4 }] }).direction, 'risk-off');
  assert.equal(directionOf({ score: 0.35, coverage: 1, drivers: [{ contrib: 0.35 }] }).direction, 'risk-on');
  assert.equal(directionOf({ score: 0.6, coverage: 0.25, drivers: [{ contrib: 0.6 }] }).direction, 'neutral');
  console.log('riskState band 0.3: ok');
}


// the quant check (js/core/quality.js): an impossible VIX withholds the direction; R must equal the sum of its contributions
{
  const { coreStore: cs } = await import('./riskState.js');
  const NOW = Date.parse('2026-12-03T12:00:00Z');
  const drv = (key, d, reading, asOf = '2026-12-02T23:59:00Z') => ({ key, label: key, d, w: 0.25, contrib: d * 0.25, asOf, reading });
  const mk = (vix, score) => ({ date: '2026-12-03', issuedAt: '2026-12-03T05:32:00Z', risk: { score, coverage: 1, drivers: [
    drv('vixLevel', -1, `VIX ${vix}, 63th percentile of the year`), drv('vixTerm', 0, '0.91 (contango)'), drv('credit', 0, 'HY OAS 3.51% +11bp in 20 days'), drv('spxTrend', -1, '−2.6% in 20 sessions')], missing: [] } });
  const flags = { ok: true, flags: [{ key: 'vix_level', value: 18.4, asOf: '2026-12-02' }] };
  const ok = cs({ bias: mk(18.4, -0.5), flags }, NOW);
  assert.equal(ok.quality.status, 'pass'); assert.equal(ok.data.direction, 'risk-off');
  const bad = cs({ bias: mk(0.184, -0.5), flags }, NOW);                                // VIX held as a fraction
  assert.equal(bad.quality.status, 'fail'); assert.equal(bad.data.direction, null); assert.equal(bad.data.score, null); assert.match(bad.data.withheld, /outside what is possible/);
  const sum = cs({ bias: mk(18.4, -0.75), flags }, NOW);                                // R does not add up
  assert.equal(sum.quality.byKey.R, 'fail'); assert.equal(sum.data.direction, null);
  const xv = cs({ bias: mk(19.4, -0.5), flags }, NOW);                                 // flags disagree by 1 point on the same date
  assert.equal(xv.quality.byKey.vixLevel, 'warn'); assert.equal(xv.data.direction, 'risk-off');
  assert.deepEqual(checkEnvelope(bad), []);
  console.log('riskState quality: ok');
}

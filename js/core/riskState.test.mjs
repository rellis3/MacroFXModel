// node js/core/riskState.test.mjs
import assert from 'node:assert/strict';
import { coreStore, parseComponent, shownReading, directionOf } from './riskState.js';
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
assert.equal(shownReading('spxTrend', '+0.5% in 20 sessions', 'bias-engine-v1'), '+0.5% over 20 daily bars, Sunday evenings counted (about 17 trading days)');
assert.equal(shownReading('spxTrend', '+2.8% in 20 sessions', 'bias-engine-v1-wd'), '+2.8% in 20 sessions'); assert.equal(shownReading('credit', 'HY OAS 3.6% +17bp in 20 days'), 'HY OAS 3.6% +17bp in 20 days');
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

// ── the core's own R equals the bias engine's R on the same inputs (step 1 of retiring V1) ──────────────────────────────────────────────────
{
  const { riskInputs, computeR, rRecordKey } = await import('./riskState.js');
  const { buildBiasRecord } = await import('../biasEngine.js');
  const days = n => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2025, 10, 1) + i * 864e5).toISOString().slice(0, 10)).filter(d => ![0, 6].includes(new Date(d).getUTCDay()));
  const ds = days(420), wave = (i, a, b) => a + b * Math.sin(i / 7) + i * 0.002;
  const vix = ds.map((date, i) => ({ date, value: +wave(i, 17, 4).toFixed(2) })), vix3m = ds.map((date, i) => ({ date, value: +wave(i, 19, 3).toFixed(2) }));
  const hy = ds.map((date, i) => ({ date, value: +wave(i, 3.1, 0.4).toFixed(2) }));
  const spxD1 = ds.map((date, i) => ({ t: Date.parse(`${date}T00:00:00Z`) - 3600e3, c: 5000 * (1 + 0.03 * Math.sin(i / 11)) + i, complete: true }));
  for (const issueDate of ['2026-11-20', '2026-12-04', ds.at(-1)]) {
    const issueMs = Date.parse(`${issueDate}T05:30:00Z`);
    for (const vixSource of ['CBOE', 'FRED cache (CBOE: down)']) {
      const risk = riskInputs({ vix, vix3m, hy, vixSource }, issueDate);
      const v1 = buildBiasRecord({ asOf: new Date(issueMs).toISOString(), risk, prices: { d1: { SPX500: spxD1 }, h4: {} } }).risk;
      assert.deepEqual(computeR({ risk, spxD1 }, issueMs), v1, `core R = V1 R on ${issueDate} (${vixSource})`);
      assert.equal(v1.coverage, 1, 'all four drivers present, so the comparison is not of two empty records');
    }
  }
  const r = riskInputs({ vix: [{ date: '2026-12-03', value: 20 }, { date: '2026-12-04', value: 99 }], vix3m: [{ date: '2026-12-03', value: 25 }] }, '2026-12-04');
  assert.equal(r.vix.level, 20); assert.equal(r.vixTerm.ratio, 0.8); assert.equal(r.vix.asOf, '2026-12-03T23:59:00.000Z');   // the issue day's own close is not known yet
  assert.equal(r.hy, undefined);                                                                                                 // fewer than 21 HY points: no credit driver
  assert.equal(computeR({ risk: {}, spxD1: [] }, Date.parse('2026-12-04T05:30:00Z')).coverage, 0);
  assert.equal(rRecordKey('2026-12-04'), 'core_risk_r_2026-12-04');
  console.log('riskState core R = bias engine R: ok');
}

// ── core-risk-r-2: weekend (Sunday-stub) daily bars dropped; r-1 unchanged ──────────────────────────────────────────────────────────────────
{
  const { computeR, R_VERSIONS, R_RECORD } = await import('./riskState.js');
  const { buildBiasRecord, WD_VERSION } = await import('../biasEngine.js');
  const { createHash } = await import('node:crypto'), H = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
  assert.deepEqual(R_VERSIONS, ['core-risk-r-1', 'core-risk-r-2']); assert.equal(R_RECORD.version, 'core-risk-r-1');
  // London-aligned D bars: one per weekday at 00:00 London plus a short Sunday bar (opens Sunday 00:00 London, holds Sunday 23:00-24:00 trading)
  const issueMs = Date.parse('2026-12-11T05:30:00Z'), spxD1 = [];
  for (let t = Date.parse('2026-06-01T00:00:00Z'); t < issueMs - 864e5; t += 864e5) {
    const wd = new Date(t).getUTCDay(); if (wd === 6) continue;
    spxD1.push({ t: t - 3600e3, c: 6000 + 40 * Math.sin(t / 864e5 / 9) + (t - Date.parse('2026-06-01T00:00:00Z')) / 864e5, complete: true });
  }
  const risk = { vix: { level: 20, pct1y: 60, asOf: '2026-12-10T23:59:00.000Z' }, vixTerm: { ratio: 0.95, asOf: '2026-12-10T23:59:00.000Z' }, hy: { chg20bp: 10, level: 3.2, asOf: '2026-12-10T23:59:00.000Z' } };
  const r1 = computeR({ risk, spxD1 }, issueMs), r1b = computeR({ risk, spxD1 }, issueMs, { version: 'core-risk-r-1' }), r2 = computeR({ risk, spxD1 }, issueMs, { version: 'core-risk-r-2' });
  assert.equal(H(r1), H(r1b), 'default is r-1');
  assert.deepEqual(r1, buildBiasRecord({ asOf: new Date(issueMs).toISOString(), risk, prices: { d1: { SPX500: spxD1 }, h4: {} } }).risk, 'r-1 still equals bias-engine-v1');
  assert.deepEqual(r2, buildBiasRecord({ asOf: new Date(issueMs).toISOString(), risk, prices: { d1: { SPX500: spxD1 }, h4: {} } }, { version: WD_VERSION }).risk, 'r-2 equals bias-engine-v1-wd');
  // r-2's 20 sessions are 20 weekdays: the return reads from 2026-11-12 (20 weekdays before 12-10); r-1 reaches only to 11-16 (Sunday stubs count)
  const wkd = spxD1.filter(b => ![0, 6].includes(new Date(b.t + 12 * 3600e3).getUTCDay()));
  const want2 = (wkd.at(-1).c / wkd.at(-21).c - 1) * 100, want1 = (spxD1.at(-1).c / spxD1.at(-21).c - 1) * 100;
  assert.equal(new Date(wkd.at(-21).t + 12 * 3600e3).toISOString().slice(0, 10), '2026-11-12');
  assert.match(r2.drivers.find(d => d.key === 'spxTrend').reading, new RegExp(`${Math.abs(want2).toFixed(1)}%`));
  assert.match(r1.drivers.find(d => d.key === 'spxTrend').reading, new RegExp(`${Math.abs(want1).toFixed(1)}%`));
  // only the S&P driver can differ
  for (const k of ['vixLevel', 'vixTerm', 'credit']) assert.deepEqual(r2.drivers.find(d => d.key === k), r1.drivers.find(d => d.key === k));
  assert.throws(() => computeR({ risk, spxD1 }, issueMs, { version: 'core-risk-r-9' }), /unknown version/);
  console.log('riskState core-risk-r-2: ok');
}

// closes are old by trading sessions, not hours (2026-12-28): the 24 December close on Monday the 28th has no session missed (Christmas Day, then a weekend)
{
  const xmas = d => ({ bias: { ...bias, date: d, issuedAt: `${d}T05:32:00Z`, asOf: `${d}T05:32:00Z`, risk: { ...bias.risk, drivers: drivers.map(x => ({ ...x, asOf: '2026-12-24T23:59:00.000Z' })) } },
    flags: { ...flags, computed_at: `${d}T10:00:00Z`, flags: flags.flags.map(f => (f.asOf ? { ...f, asOf: '2026-12-24' } : f)), move: { ...flags.move, asOf: '2026-12-24' } } });
  const mon = coreStore(xmas('2026-12-28'), Date.parse('2026-12-28T11:00:00Z'));
  assert.equal(mon.stale, false, mon.staleWhy);
  const wed = coreStore(xmas('2026-12-30'), Date.parse('2026-12-30T11:00:00Z'));
  assert.equal(wed.stale, true); assert.match(wed.staleWhy, /2 trading sessions old \(max 1 missed\)/);
}

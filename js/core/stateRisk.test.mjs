// node js/core/stateRisk.test.mjs
import assert from 'node:assert/strict';
import { coreStore as riskStore } from './riskState.js';
import { coreStore, WORDS, COMPONENTS, EVIDENCE, STOCK_BOND, stockBondOf } from './stateRisk.js';
import { checkEnvelope } from './registry.js';
import { checkState, dayRecord } from './stateContract.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const now = Date.parse('2026-12-02T12:00:00Z');
const mk = (score, ds) => {
  const keys = ['vixLevel', 'vixTerm', 'credit', 'spxTrend'], readings = ['VIX 19.3, 73th percentile of the year', '0.93 (contango)', 'HY OAS 3.60% +17bp in 20 days', '+0.3% in 20 sessions'];
  const drivers = keys.map((key, i) => ({ key, label: key, reading: readings[i], d: ds[i], w: 0.25, contrib: ds[i] * 0.25, source: 's', asOf: i === 2 ? '2026-11-30T23:59:00.000Z' : '2026-12-01T23:59:00.000Z' }));
  return { ok: true, date: '2026-12-02', issuedAt: '2026-12-02T05:32:50.076Z', asOf: '2026-12-02T05:32:50.076Z', version: 'theory-v1', live: false, risk: { score, coverage: 1, drivers, missing: [] } };
};
const flags = { ok: true, computed_at: '2026-12-02T11:45:00Z', level: 'CALM', active: 0, available: 5, note: 'calm',
  flags: [{ key: 'vix_level', label: 'VIX elevated', on: false, value: 19.26, asOf: '2026-12-01' }], move: { level: 89.43, pct1y: 77, chg5: -9.4, chg20: -10.9, asOf: '2026-12-02' } };

// like for like: state and score ARE the core risk state's, in every case
for (const [score, ds] of [[-0.25, [-1, 0, 0, 0]], [-0.75, [-2, -1, 0, 0]], [1, [2, 1, 1, 0]], [0, [1, -1, 0, 0]]]) {
  const rs = riskStore({ bias: mk(score, ds), flags }, now), e = coreStore({ riskState: rs }, now, '2026-12-02');
  assert.deepEqual(checkEnvelope(e), []);
  assert.deepEqual(checkState(e.data), []);
  assert.equal(e.layer, 3);
  assert.equal(e.data.state, rs.data.direction);
  assert.equal(e.data.score, rs.data.score);
  assert.ok(e.data.state === null || WORDS.includes(e.data.state));
  assert.equal(e.quality.status, rs.quality.status === 'pass' ? 'pass' : e.quality.status);
  assert.equal(e.stale, rs.stale);
}

// components: the four drivers, each with its window; values are the numbers behind the driver; disagree = drivers on the other pole
const rs = riskStore({ bias: mk(-0.5, [-2, -1, 0, 1]), flags }, now), e = coreStore({ riskState: rs }, now, '2026-12-02');
assert.equal(e.data.state, 'risk-off');
assert.deepEqual(e.data.components.map(c => c.id), COMPONENTS.map(c => c.id));
assert.ok(e.data.components.every(c => c.held && c.window && c.asOf));
assert.deepEqual(e.data.components.map(c => c.value), [73, 0.93, 17, 0.3]);
assert.deepEqual(e.data.components.map(c => c.state), ['risk-off', 'risk-off', 'neutral', 'risk-on']);
assert.deepEqual(e.data.disagree, ['spxTrend']);
assert.equal(e.data.alarm.level, 'CALM');
assert.equal(e.data.construction, 'market-prices');
assert.equal(e.data.from.dataset, 'risk-state');
assert.equal(e.data.changed, null);

// "changed" comes from the saved days
const idx = [{ date: '2026-11-30', state: 'neutral' }, { date: '2026-12-01', state: 'risk-off' }];
assert.deepEqual(coreStore({ riskState: rs, index: idx }, now, '2026-12-02').data.changed, { from: 'neutral', on: '2026-12-01' });

// a missing driver is carried as not held, with the reason
const b = mk(-0.5, [-2, 0, 0, 0]); b.risk.drivers.pop(); b.risk.missing = [{ key: 'spxTrend', label: 'S&P 500', w: 0.25, why: 'no bars' }]; b.risk.coverage = 0.75;
const e2 = coreStore({ riskState: riskStore({ bias: b, flags }, now) }, now, '2026-12-02');
assert.deepEqual(e2.data.components.at(-1), { id: 'spxTrend', name: 'Equities (S&P 500)', held: false, why: 'no bars', window: 'return over 20 daily bars', value: null, state: null, asOf: null, source: null });

// no core risk state: not ok, stale, no state, quality fails, and the envelope is still whole
const e0 = coreStore({ riskState: null }, now, '2026-12-02');
assert.deepEqual(checkEnvelope(e0), []);
assert.equal(e0.ok, false); assert.equal(e0.stale, true); assert.equal(e0.data.state, null); assert.equal(e0.quality.status, 'fail');

// a withheld risk state (its quality failed) stays withheld here
const bad = mk(-0.5, [-2, 0, 0, 0]); bad.risk.score = -9;
const rsBad = riskStore({ bias: bad, flags }, now), e3 = coreStore({ riskState: rsBad }, now, '2026-12-02');
assert.equal(rsBad.data.direction, null);
assert.equal(e3.data.state, null); assert.equal(e3.data.score, null); assert.equal(e3.quality.status, 'fail');

// the day record keeps the alarm tier and the issue date
const rec = dayRecord(e, '2026-12-02', now);
assert.equal(rec.alarm, 'CALM'); assert.equal(rec.issueDate, '2026-12-02'); assert.equal(rec.engine, 'state-risk'); assert.equal(rec.state, 'risk-off');

// the stock-bond line: names the fear only when the link is clear and both moves are big enough; never touches the word, the score or disagree
const sb = (corr, stocksPct, bondsPct) => stockBondOf({ corr, stocksPct, bondsPct, n: 20, asOf: '2026-12-01' }).state;
assert.equal(sb(-0.7, -4, 3), 'growth-fear'); assert.equal(sb(-0.7, 4, -3), 'growth-relief'); assert.equal(sb(-0.7, 4, 3), 'opposite'); assert.equal(sb(-0.7, -0.5, 3), 'opposite');
assert.equal(sb(0.3, -4, -3), 'inflation-fear'); assert.equal(sb(0.5, 4, 3), 'inflation-relief'); assert.equal(sb(0.5, -4, 0.2), 'together'); assert.equal(sb(0.29, -4, -3), 'no-link'); assert.equal(sb(-0.29, -4, 3), 'no-link');
assert.equal(sb(0.5, undefined, undefined), 'together');
const eS = coreStore({ riskState: rs, stockBond: { corr: 0.5, stocksPct: -4, bondsPct: -3, n: 20, asOf: '2026-12-01' } }, now, '2026-12-02');
assert.equal(eS.data.stockBond.state, 'inflation-fear'); assert.ok(STOCK_BOND.words.includes(eS.data.stockBond.state)); assert.deepEqual(checkEnvelope(eS), []);
for (const k of ['state', 'score', 'disagree', 'components']) assert.deepEqual(eS.data[k], e.data[k], k);
assert.equal(eS.quality.status, e.quality.status); assert.equal(dayRecord(eS, '2026-12-02', now).stockBond.state, 'inflation-fear');
assert.equal(e.data.stockBond.held, false); assert.equal(e.data.stockBond.state, null); assert.equal(dayRecord(e, '2026-12-02', now).stockBond, null);

// every evidence id is a real Evidence Book entry and its verdict is the ledger's
const byId = new Map(DESK_EVIDENCE.map(x => [x.id, x]));
for (const ev of EVIDENCE) { assert.ok(byId.has(ev.id), ev.id); assert.equal(String(byId.get(ev.id).verdict).toLowerCase(), ev.verdict, ev.id); }
console.log('state risk: ok');

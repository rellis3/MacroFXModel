// node js/deskAnchor.test.mjs
import assert from 'node:assert/strict';
import { snapshot, inWindow, key, INDEX_KEY, CCYS } from './deskAnchor.js';

assert.equal(key('2026-12-04'), 'desk_anchor_2026-12-04');
assert.ok(INDEX_KEY.startsWith('desk_anchor_'));
assert.equal(inWindow(5, 59), false);
assert.equal(inWindow(6, 0), true);
assert.equal(inWindow(6, 29), true);
assert.equal(inWindow(6, 30), false);

const fxf = {
  at: '2026-12-04T06:01:00.000Z', deadband: 0.25, asOf: { carry: { USD: '2026-12-03' } }, errors: {},
  rows: [{ ccy: 'JPY', composite: { z: -0.61234, n: 5, of: 6 }, factors: { carry: { z: -1.2 }, value: { z: 0.9 } } }],
};
const core = { ok: true, version: 'core-fund-1', builtAt: '2026-12-04T06:00:00Z', asOf: '2026-12-03T00:00:00Z', stale: false,
  data: { currencies: { JPY: { composite: 0.41, dimMeanComposite: 0.3, dir: 1, rank: 2, factorsScored: 5, asOf: '2026-12-02', stale: [], pillars: { rates: { score: 0.5, coverage: 2, of: 3 } } } } } };
const s = snapshot({ date: '2026-12-04', fxf, core, refs: { v1Date: '2026-12-04' }, now: Date.parse('2026-12-04T06:05:00Z') });
assert.equal(s.date, '2026-12-04');
assert.deepEqual(Object.keys(s.currencies), CCYS);
assert.equal(s.currencies.JPY.factors.z, -0.612);
assert.equal(s.currencies.JPY.factors.byFactor.carry, -1.2);
assert.equal(s.currencies.JPY.fundamental.composite, 0.41);
assert.equal(s.currencies.JPY.fundamental.pillars.rates.score, 0.5);
assert.equal(s.currencies.USD.factors, null);
assert.equal(s.factors.deadband, 0.25);
assert.equal(s.refs.v1Date, '2026-12-04');
assert.deepEqual(s.missing, []);

const empty = snapshot({ date: '2026-12-04', fxf: null, core: { ok: false } });
assert.deepEqual(empty.missing, ['fx-factors', 'fundamental-core']);
console.log('deskAnchor: ok');

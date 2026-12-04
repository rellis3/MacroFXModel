// js/core/sessionRefs.test.mjs: session references held per named definition, copied from the readers' own arithmetic, and their compare.
import assert from 'node:assert/strict';
import { refsOf, coreStore, compare } from './sessionRefs.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok ', name); };
// 2026-12-04 is GMT: London midnight = 00:00 UTC
const date = '2026-12-04', mid = Date.parse('2026-12-04T00:00:00Z') / 1000, now = Date.parse('2026-12-04T20:00:00Z');
const bar = (h, m, o, hi, lo, c) => ({ time: mid + h * 3600 + m * 60, open: o, high: hi, low: lo, close: c });
const m1 = [bar(0, 0, 1.10, 1.101, 1.099, 1.100), bar(5, 59, 1.100, 1.104, 1.100, 1.103), bar(6, 30, 1.103, 1.106, 1.102, 1.105),
  bar(8, 0, 1.105, 1.107, 1.104, 1.106), bar(13, 0, 1.106, 1.110, 1.095, 1.108)];
const asiaBars = m1.slice(0, 2);
const d1 = [{ date: '2026-11-30', open: 1.09, high: 1.1, low: 1.08, close: 1.095 }, { date: '2026-12-03', open: 1.095, high: 1.102, low: 1.093, close: 1.1 }];

ok('each definition as its readers compute it', () => {
  const r = refsOf({ m1, asiaBars, d1, date, midSec: mid, nowSec: now / 1000 });
  assert.equal(r.dayOpen, 1.10); assert.equal(r.open0800, 1.105);
  assert.deepEqual([r.asia0006.high, r.asia0006.low, r.asia0006.open, r.asia0006.last], [1.104, 1.099, 1.10, 1.103]);
  assert.equal(r.asia0007, undefined);   // retired: one Asia, 00-06 London (owner 2026-12-04)
  assert.deepEqual(r.london0712, { high: 1.107, low: 1.104 });
  assert.deepEqual(r.ny12, { high: 1.110, low: 1.095 });
  assert.deepEqual(r.prior, { pdh: 1.102, pdl: 1.093, pdc: 1.1, pdDate: '2026-12-03', wo: 1.09 });
  assert.equal(r.partial.asia0006, false); assert.equal(r.partial.ny12, true);
});
ok('a high below its low is withheld', () => {
  const c = coreStore({ byInst: { EURUSD: { m1: [bar(8, 0, 1.1, 1.09, 1.11, 1.1)], asiaBars: null, d1 } }, date, midSec: mid }, now);
  assert.ok(c.data.instruments.EURUSD.withheld);
});
ok('compare: exact against the digest and market-live refs; sessions in u', () => {
  const c = coreStore({ byInst: { EURUSD: { m1, asiaBars, d1 } }, date, midSec: mid }, now);
  const u = 0.002, open = 1.10;
  const ml = { markets: { EURUSD: { open, u, ref: { pdh: 1.102, pdl: 1.093, pdc: 1.1, wo: 1.09 }, sess: { asia: { hiU: 2, loU: -0.5 }, london: { hiU: 3.5, loU: 2 }, ny: { hiU: 5, loU: -2.5 } } } } };
  const cmp = compare(c, { asiaToday: { instruments: { EURUSD: { high: 1.104, low: 1.099 } } }, marketLive: ml }, now);
  assert.equal(cmp.summary.differ, 0, JSON.stringify(cmp.rows.filter(r => r.verdict !== 'agree')));
  assert.equal(cmp.summary.agree, 12);
});
console.log(`${n} passed`);

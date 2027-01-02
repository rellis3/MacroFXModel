import test from 'node:test'; import assert from 'node:assert/strict';
import { legsSince, sinceSay } from './gapSince.js';
const y = (level, date, estimated = false) => ({ y2: { newest: { level, date, estimated } } }), rr = { data: { ccys: { EUR: y(3.01, '2026-12-30', true), USD: y(4.98, '2026-12-31') }, pairs: { EURUSD: { ok: true, bp: -182.4, date: '2026-12-30', legs: { a: { ccy: 'EUR', level: 3.0059 }, b: { ccy: 'USD', level: 4.83 } } } } } };
test('the newer leg is said beside the gap, with its date, and never folded into it', () => {
  assert.deepEqual(legsSince(rr, 'EURUSD'), [{ ccy: 'USD', bp: 15, level: 4.98, from: '2026-12-30', to: '2026-12-31', side: -1, would: -197.4 }]);
  assert.match(sinceSay(rr, 'EURUSD'), /Since 30 Dec the US 2-year yield has risen 0\.15 points to 4\.98% \(31 Dec\)\. The euro-area figure for that day is not out: if it did not move, the gap is about 1\.97 points, not 1\.82\./);
});
test('nothing newer, a tiny step or no pair says nothing', () => { assert.equal(sinceSay(rr, 'GBPUSD'), ''); assert.equal(sinceSay(null, 'EURUSD'), ''); const q = structuredClone(rr); q.data.ccys.USD.y2.newest.level = 4.84; assert.equal(sinceSay(q, 'EURUSD'), ''); q.data.ccys.USD.y2.newest.date = '2026-12-30'; assert.deepEqual(legsSince(q, 'EURUSD'), []); });

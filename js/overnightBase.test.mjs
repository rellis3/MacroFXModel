// 2026-12-30: the priced path is measured from the overnight rate the futures settle on (js/policyRates.js overnightSpread, js/terminal/cbPricingCore.js), not from a
// range midpoint or an assumed gap; and the reading helpers of the same review (one big day in a window, the rate half of a statement headline).
//   node --test js/overnightBase.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { overnightSpread } from './policyRates.js';
import { spreadOf, baseText } from './terminal/cbPricingCore.js';
import { bigDayOf } from './curveBoardCore.js';
import { rateOnly } from './terminal/cbBoardCore.js';
import { taylorSummary, taylorHtml } from './terminal/macroModelsView.js';

const days = (n, v, from = '2026-12-14') => Array.from({ length: n }, (_, i) => ({ date: new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10), value: v }));

test('the overnight gap is the median of the last five prints, each against the policy rate of its own day', () => {
  const on = [...days(5, 4.14)]; on[3].value = 4.2;
  const r = overnightSpread(on, [{ date: '2026-12-10', value: 4.125 }]);
  assert.equal(r.overnightSpread, 0.015); assert.equal(r.overnight, 4.14); assert.equal(r.overnightAsOf, '2026-12-18');
  // a rate decision inside the window: prints before it are held against the old rate
  const mv = [{ date: '2026-12-14', value: 3.89 }, { date: '2026-12-15', value: 3.89 }, { date: '2026-12-16', value: 4.14 }];
  assert.equal(overnightSpread(mv, [{ date: '2026-12-01', value: 3.875 }, { date: '2026-12-16', value: 4.125 }]).overnightSpread, 0.015);
  assert.equal(overnightSpread(days(5, 4.6), [{ date: '2026-12-10', value: 4.125 }]), null, 'a gap past 15bp is a wrong series, not a base');
});
test('a bank without a measured rate keeps the assumed gap and says so', () => {
  assert.deepEqual(spreadOf({ spread: -0.063 }, {}), { spread: -0.063, measured: false });
  assert.deepEqual(spreadOf({ spread: 0 }, { overnightSpread: 0.015 }), { spread: 0.015, measured: true });
  assert.match(baseText({ ccy: 'USD', policy: 4.125, base: { overnight: 4.14, spreadBp: 1.5, measured: true } }), /effective fed funds rate, 4\.14%.*1\.5bp above/);
});
test('one day that made most of a window is named; an even drift is not', () => {
  const p = [['2026-12-01', 0.10], ['2026-12-02', 0.24], ['2026-12-03', 0.25], ['2026-12-04', 0.26]];
  assert.equal(bigDayOf(p, '2026-12-01').date, '2026-12-02');
  assert.equal(bigDayOf([['2026-12-01', 0.10], ['2026-12-02', 0.13], ['2026-12-03', 0.16], ['2026-12-04', 0.19]], '2026-12-01'), null);
});
test('a statement headline keeps its rate half and drops the currency verdict', () => {
  const t = rateOnly('ECB raised rates by 25bp and signalled more, a EUR-positive signal.');
  assert.match(t, /raised rates by 25bp/); assert.doesNotMatch(t, /positive/);
});
test('the Taylor fold draws with a dated market column', () => {
  const row = { ccy: 'AUD', bank: 'RBA', missing: ['jobs'], ruleLessPolicyBp: 60, marketLessPolicyBp: -47, rule: 5.4, inputs: { market: { rate: 4.38, month: '2027-11', asOf: '2026-12-29T17:30:00Z', source: 'x' }, policy: { rate: 4.85 } } };
  assert.match(taylorSummary({ ok: true, of: 1, rows: [row] }), /RBA/);
  assert.match(taylorHtml({ ok: true, of: 1, rows: [row], marketAsOf: '2026-12-29T17:30:00Z' }), /29 Dec, 17:30 UTC/);
});

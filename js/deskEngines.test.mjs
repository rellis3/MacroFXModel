import test from 'node:test';
import assert from 'node:assert/strict';
import { engineSections } from './deskEngines.js';
test('engine sections: the bias engine (V1) and the Bias process are no longer passed to the Head, whatever the caller hands in (prereg A26, one bias system)', () => {
  const be = { asOf: '2026-11-28T06:30Z', currencies: { JPY: { dir: 'BULLISH', score: 0.71, drivers: [{ label: 'Real yield', contrib: 0.3 }] } } };
  const bp = { date: '2026-11-29', markets: { EURUSD: { call: { dir: 'BEARISH', conviction: 3, by: 'system' } }, USDCAD: { system: { dir: 'NEUTRAL' } } } };
  assert.deepEqual(engineSections(be, bp), []);
  const fxf = { rows: [{ ccy: 'USD', composite: { z: 0.62, n: 5, of: 6 }, factors: {} }] }, s = engineSections(be, bp, fxf);
  assert.equal(s.length, 1, 'only the factor scorecard is left');
  assert.doesNotMatch(JSON.stringify(s), /Bias engine|Bias process|BULLISH|BEARISH/);
  assert.deepEqual(engineSections(null, null), []);
});

test('engine sections: the factor scorecard per currency, composite with coverage and each z (prereg A21)', () => {
  const fxf = { at: '2026-11-29T23:00Z', rows: [{ ccy: 'USD', composite: { z: 0.62, n: 5, of: 6 }, factors: { carry: { z: 1.2 }, value: { z: -0.4 }, surprise: { z: null } } }, { ccy: 'NZD', composite: null, factors: {} }] };
  const s = engineSections(null, null, fxf);
  assert.equal(s.length, 1);
  assert.equal(s[0][1].currencies.USD, 'composite +0.62 (5/6); carry +1.20, value -0.40');
  assert.equal(s[0][1].currencies.NZD, 'composite: too few factors');
});

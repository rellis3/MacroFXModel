import test from 'node:test';
import assert from 'node:assert/strict';
import { engineSections } from './deskEngines.js';
test('engine sections: per-currency engine read with its top drivers, per-market process call; nothing when neither loaded', () => {
  const be = { asOf: '2026-11-28T06:30Z', currencies: { JPY: { dir: 'BULLISH', score: 0.71, drivers: [{ label: 'Real yield', contrib: 0.3 }, { label: 'Policy path', contrib: -0.1 }, { label: 'COT', contrib: 0.2 }] } } };
  const bp = { date: '2026-11-29', markets: { EURUSD: { call: { dir: 'BEARISH', conviction: 3, by: 'system' } }, USDCAD: { system: { dir: 'NEUTRAL' } }, X: {} } };
  const s = engineSections(be, bp);
  assert.equal(s.length, 2);
  assert.equal(s[0][1].currencies.JPY, 'BULLISH +0.71; top: Real yield +0.30, COT +0.20');
  assert.deepEqual(s[1][1].markets, { EURUSD: 'BEARISH c3 (system)', USDCAD: 'NEUTRAL' });
  assert.deepEqual(engineSections(null, null), []);
});

test('engine sections: the factor scorecard per currency, composite with coverage and each z (prereg A21)', () => {
  const fxf = { at: '2026-11-29T23:00Z', rows: [{ ccy: 'USD', composite: { z: 0.62, n: 5, of: 6 }, factors: { carry: { z: 1.2 }, value: { z: -0.4 }, surprise: { z: null } } }, { ccy: 'NZD', composite: null, factors: {} }] };
  const s = engineSections(null, null, fxf);
  assert.equal(s.length, 1);
  assert.equal(s[0][1].currencies.USD, 'composite +0.62 (5/6); carry +1.20, value -0.40');
  assert.equal(s[0][1].currencies.NZD, 'composite: too few factors');
});

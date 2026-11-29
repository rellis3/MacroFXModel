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

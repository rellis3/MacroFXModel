// node js/terminal/optionsView.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pairBookSay } from './optionsView.js';
test('pairBookSay: how far to the live expiry, the dearer side, a lopsided expiry', () => {
  const now = Date.parse('2026-12-31T11:00:00Z'), m = { key: 'GBP/USD', expiry: 'X', dte: 5, savedAt: '2026-12-31T06:00:00Z', expectedMove: { pct: 0.94 }, totalPutOI: 36293, totalCallOI: 1250, gamma: { bookOI: { puts: 59942, calls: 19171 } } };
  const t = pairBookSay(m, { pairRr: -0.62, tenor: '1m' }, now);
  assert.match(t, /about 0\.9% either way by the main expiry/); assert.match(t, /Puts cost more than calls/); assert.match(t, /nearly all puts \(36,293 against 1,250\)/);
  assert.equal(pairBookSay(null, null, now), '');
});

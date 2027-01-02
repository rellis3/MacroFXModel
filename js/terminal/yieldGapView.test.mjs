import test from 'node:test'; import assert from 'node:assert/strict';
import { html, gapRows, fxOf } from './yieldGapView.js';
import { fxOver } from '../marketBoards.js';
const R = [{ ccy: 'USD', y10: 5.21 }, { ccy: 'GBP', gap10ToUs: 5, gapToUs: -32.7, gapChg20d: -24.1, gapAsOf: '2026-12-17', gapFrom20d: '2026-11-18', fxChg20d: -2.65, fxChgGap: -1.1 }, { ccy: 'JPY', gap10ToUs: -226.6, gapToUs: -295.8, gapChg20d: -7.9, gapAsOf: '2026-12-24', fxChg20d: -1.31 }];
test('both gaps, the month and the currency over the same days; the US has no row', () => {
  assert.deepEqual(gapRows(R).map(r => r.ccy), ['JPY', 'GBP']); assert.deepEqual(fxOf(R[1]), { v: -1.1, same: true }); assert.deepEqual(fxOf(R[2]), { v: -1.31, same: false });
  const h = html(R, { now: Date.parse('2027-01-01T20:00:00Z') }); assert.match(h, /18 Nov to 17 Dec/); assert.match(h, /pound \u22121\.1%<\/b><small>same days/); assert.match(h, /yen \u22121\.3%<\/b><small>its last 20 closes/); assert.match(h, /lost 0\.24/); assert.match(h, /publisher paused/); assert.match(h, /publisher closed/); assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal(html([]), '');
});
test('a currency\'s move is taken between the gap\'s own two dates', () => {
  const s = [{ date: '2026-11-17', value: 1.30 }, { date: '2026-11-18', value: 1.32 }, { date: '2026-12-16', value: 1.29 }, { date: '2026-12-17', value: 1.2804 }, { date: '2026-12-31', value: 1.2 }];
  assert.equal(fxOver(s, '2026-11-18', '2026-12-17'), -3); assert.equal(fxOver(s, '2020-01-01', '2026-12-17'), null); assert.equal(fxOver(null, 'a', 'b'), null); assert.equal(fxOver(s, '2026-11-18', null), null);
});

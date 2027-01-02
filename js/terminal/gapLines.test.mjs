import test from 'node:test'; import assert from 'node:assert/strict';
import { gapLines } from './macroFoldLines.js';
test('one plain line a country: the month\'s gap in points beside the currency, most behind first, the US left out', () => {
  const L = gapLines([{ ccy: 'USD', gapChg20d: 0 }, { ccy: 'EUR', gapChg20d: -6, fxChg20d: -2.73, asOf: '2026-12-29' }, { ccy: 'GBP', gapChg20d: -24, fxChg20d: -2.65, asOf: '2026-12-17' }, { ccy: 'AUD', gapChg20d: 10, fxChg20d: -1 }, { ccy: 'CAD', gapChg20d: null }]);
  assert.deepEqual(L.map(x => x.ccy), ['GBP', 'EUR', 'AUD']);
  assert.equal(L[0].text, 'The UK: fell behind the US by 0.24 points, and the pound fell 2.6% against the dollar.'.replace('2.6', (2.65).toFixed(1)));
  assert.match(L[2].text, /gained on the US by 0\.10 points.*fell 1\.0% against the dollar, the other way\./); assert.deepEqual(gapLines(null), []);
});

// node js/terminal/macroFoldLines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { gapWithFx } from './macroFoldLines.js';
test('gapWithFx: counts who went with their yield gap and names who did not', () => {
  const r = (ccy, gapChg20d, fxChg20d) => ({ ccy, gapChg20d, fxChg20d });
  assert.match(gapWithFx([r('USD', null, null), r('EUR', -5, -2), r('GBP', -24, -2), r('JPY', -8, 1)]), /2 of 3 currencies went with their gap; JPY went the other way/);
  assert.match(gapWithFx([r('EUR', -5, -2), r('GBP', -24, -2), r('JPY', -8, -1)]), /3 of 3 currencies went with their gap\. That is background/);
  // 2027-01-02: the currency over the gap's own days decides it, where the server gives one
  const s = (c, g, f, x) => ({ ...r(c, g, f), fxChgGap: x }); assert.match(gapWithFx([s('EUR', -5, -2, 1), s('GBP', -24, -2, -1), s('JPY', -8, -1, -1)]), /2 of 3 currencies went with their gap over the same days; EUR went the other way/);
  assert.equal(gapWithFx([r('EUR', -5, -2)]), '');
});

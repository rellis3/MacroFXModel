// node js/terminal/macroFoldLines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { gapWithFx } from './macroFoldLines.js';
test('gapWithFx: counts who went with their yield gap and names who did not', () => {
  const r = (ccy, gapChg20d, fxChg20d) => ({ ccy, gapChg20d, fxChg20d });
  assert.match(gapWithFx([r('USD', null, null), r('EUR', -5, -2), r('GBP', -24, -2), r('JPY', -8, 1)]), /2 of 3 currencies.*\(EUR and GBP\); JPY went the other way/);
  assert.match(gapWithFx([r('EUR', -5, -2), r('GBP', -24, -2), r('JPY', -8, -1)]), /3 of 3.*over a month the two have moved together/);
  assert.equal(gapWithFx([r('EUR', -5, -2)]), '');
});

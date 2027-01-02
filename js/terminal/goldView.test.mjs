// node --test js/terminal/goldView.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { goldSay } from './goldView.js';
const b = (a, e, err = 3) => ({ fit: { n: 20, window: 20, actualPct: a, fittedPct: e, unexplainedPct: a - e, errPct: err } });
test('the answer on gold: inside the normal miss is not called strength; outside it says how far', () => {
  assert.match(goldSay(b(-0.9, -2.3)).head, /about what the dollar and real yields say/); assert.match(goldSay(b(2, -2.5)).head, /holding up better/); assert.match(goldSay(b(2, -2.5)).text, /1\.5 times the usual miss.*supporting/); assert.match(goldSay(b(-9, -1)).head, /much weaker/); assert.equal(goldSay({ fit: null }), null);
});

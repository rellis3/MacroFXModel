// node --test js/terminal/riverPair.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { placeSay, wordsOf } from './riverPair.js';
const d = { ok: true, inst: 'EURUSD', date: '2026-12-31', lastSession: true, k: 28, done: 88, price: 1.06, close: [1.052, 1.057, 1.06, 1.063, 1.068], past: { C: [1.06, 1.0533] } };
test('a finished day says where it ended among days like it; a day in progress does not', () => {
  assert.match(placeSay(d), /^It finished higher than 10 in 100 days like it\.$/); assert.match(wordsOf(d), /^Thursday finished at 1\.05330, inside the nine-in-ten band, near its bottom/); assert.equal(placeSay({ ...d, lastSession: false }), ''); assert.match(placeSay({ ...d, past: { C: [1.05] } }), /one of the unusual ones/); assert.equal(placeSay(null), '');
});

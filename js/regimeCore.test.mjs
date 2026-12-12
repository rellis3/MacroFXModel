// Tests for js/regimeCore.js REGIME_WORDS.   node js/regimeCore.test.mjs
import assert from 'node:assert/strict';
import { REGIME_WORDS } from './regimeCore.js';

// The 'usual' line must say what the desk's own table (MD files/REGIME.md, 2007-26) shows, not the 1970-2024 notes it contradicted.
assert.doesNotMatch(REGIME_WORDS.reflation.usual, /growth stocks have not/);
assert.match(REGIME_WORDS.reflation.usual, /Nasdaq/);
assert.match(REGIME_WORDS.deflation.usual, /gold has risen/);
assert.doesNotMatch(REGIME_WORDS.goldilocks.usual, /gold and the dollar have not/);
for (const [k, w] of Object.entries(REGIME_WORDS)) { assert.match(w.usual, /this desk's 2007-26 data/, k); assert.ok(w.textbook, `${k} keeps the textbook line, labelled separately`); }
console.log('regimeCore: ok');

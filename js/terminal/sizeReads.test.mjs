// node js/terminal/sizeReads.test.mjs
import assert from 'node:assert/strict';
import { pressureHtml, assetHtml } from './sizeReads.js';
const env = { ok: true, stale: false, data: { line: 'Bigger-day signals: 0 of 3 on (closes of 22 Dec)', words: 'No tested reason.', rows: [{ label: 'A <b>', value: 'VIX 17', on: false, closes: 'closes of 22 Dec', effect: 'x', grade: 'validated: passed', evidenceIds: ['vix-inversion'] }] } };
const h = pressureHtml(env);
assert.match(h, /0 of 3 on \(closes of 22 Dec\)/); assert.match(h, /validated: passed/); assert.match(h, /A &lt;b&gt;/); assert.match(h, /never which way/);
assert.equal(pressureHtml(undefined), ''); assert.match(pressureHtml(null), /not available/); assert.match(pressureHtml({ ...env, stale: true, staleWhy: 'old' }), /old closes/);
const touch = { ok: true, stale: false, data: { markets: { EURUSD: { line: 'Touched x at 05:49: 12% chance', evidence: 'tested' } }, words: {} } }, rates = { ok: true, stale: false, data: { line: 'Rates explain 6%', evidence: 'context only' } };
assert.match(assetHtml('EURUSD', { touch, rates }), /12% chance/); assert.ok(!/Rates explain/.test(assetHtml('EURUSD', { touch, rates })));
assert.match(assetHtml('NQ', { touch, rates }), /Rates explain 6% · context only/); assert.equal(assetHtml('SPX500', { touch, rates }), '', 'the rates study covers the Nasdaq only');
assert.equal(assetHtml('EURUSD', { touch: { ...touch, stale: true } }), ''); assert.equal(assetHtml('NQ'), '');
console.log('terminal size reads: ok');

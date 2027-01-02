// Tests for js/terminal/priceRuler.js. Run: node --test js/terminal/priceRuler.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { rulerOf, rulerSay, rulerHtml } from './priceRuler.js';
const D = { now: 3576, open: 3521, hi: 3594, lo: 3509, pct: 1.62, pins: [{ side: 'put', price: 3488.8, big: true }, { side: 'call', price: 3588.8, big: false }, { side: 'call', price: 3988, big: true }] };
test('everything sits in price order on one scale, and a wall far beyond the day is left off', () => {
  const r = rulerOf(D); assert.equal(r.pins.length, 2); for (const [a, b] of [[3488.8, 3509], [3509, 3521], [3521, 3576], [3576, 3588.8]]) assert.ok(r.at(a) < r.at(b)); assert.ok(r.at(3488.8) >= 0 && r.at(3594) <= 100); assert.equal(rulerOf({ ...D, hi: null }), null);
});
test('inside, been outside, and outside are told apart', () => {
  assert.equal(rulerOf(D).out, 'been'); assert.equal(rulerOf({ ...D, now: 3585 }).out, 'above'); assert.equal(rulerOf({ ...D, hi: 3577 }).out, 'in'); assert.match(rulerSay(rulerOf(D), 'Gold'), /within 1\.62% .* It is up 1\.56% today, inside that stretch now, though it was outside it earlier in the day\./); assert.match(rulerSay(rulerOf({ ...D, pct: null }), 'Gold'), /^Gold is up 1\.56% today\.$/);
});
test('the picture explains the dealers in words and keeps the full sentences', () => {
  const h = rulerHtml({ r: rulerOf(D), name: 'Gold', px: v => v.toFixed(1), dealers: 'short', crowd: 'Big funds are net long.', say: [{ key: 'far', text: 'Going by option prices' }] }); assert.match(h, /short gamma/); assert.match(h, /Going by option prices/); assert.match(h, /behaved no differently/); assert.ok(!/—/.test(h)); assert.equal(rulerHtml({ r: null }), '');
});
test('a shut market is said in the past: where the day ended against what options expected', () => {
  const r = rulerOf({ now: 3576, open: 3521, hi: 3590, lo: 3510, pct: 1.62, pins: [] });
  assert.match(rulerSay(r, 'Gold', true), /It ended up 1\.56%, just inside that stretch, after going beyond it during the day\.$/); assert.doesNotMatch(rulerSay(r, 'Gold', true), /today|now/);
});

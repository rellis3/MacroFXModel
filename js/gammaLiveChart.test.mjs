// node --test js/gammaLiveChart.test.mjs : the live gamma chart's shared maths (OI Lab v2 and the Desk Terminal's Options tab).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { deriveBook, gexCurve, parseProfileText, profileBars, barNearest, gammaField, candleRows, OANDA } from './gammaLiveChart.js';

const strikes = [90, 95, 100, 105, 110];
const entry = { spot: 100, refMove: { move: 5 }, gexFlip: 98, maxPain: 100, callWall: 105, putWall: 95,
  gexLadder: { strikes, series: [{ dte: 1, net: [0, -8, 0, 10, 0] }, { dte: 30, net: [0, 0, 50, 0, 0] }, { rest: true, net: [1, 1, 1, 1, 1] }] } };

test('the book: near uses the expiries within 3 days, whole book uses all; no ladder says so', () => {
  const n = deriveBook(entry, true), a = deriveBook(entry, false);
  assert.deepEqual(n.use, [0]); assert.deepEqual(a.use, [0, 1, 2]); assert.equal(n.rm, 5); assert.equal(n.cw, 105); assert.ok(Math.abs(a.share.reduce((x, y) => x + y, 0) - 100) < 1e-9);
  assert.equal(deriveBook({ spot: 100 }).L, null); assert.equal(deriveBook(null), null);
});
test('the bands: green at the long strike, red at the short one, and the Profile rows win when they are loaded', () => {
  const D = deriveBook(entry), f = gammaField(D), at = (F, P) => F.field.reduce((b, x) => (Math.abs(x.P - P) < Math.abs(b.P - P) ? x : b)).v;
  assert.equal(f.field.src, 'page'); assert.ok(at(f, 105) > 0 && at(f, 95) < 0); assert.deepEqual(f.peaks.map(p => Math.round(p.P)).sort(), [105, 95]);
  const bars = profileBars({ meta: { binw: '2' }, G: [{ p: 95, v: 900 }, { p: 105, v: -900 }] }, 1), g = gammaField(D, bars, true);
  assert.equal(g.field.src, 'profile'); assert.ok(at(g, 95) > 0 && at(g, 105) < 0); assert.equal(gammaField(D, bars, false).field.src, 'page');
  assert.deepEqual(gammaField(deriveBook({ spot: 1 })).field, []);
});
test('the Profile paste: meta, lines and by-price rows; junk lines are skipped', () => {
  const p = parseProfileText('OI PROFILE\nM|regime|PIN|book|0-1DTE|binw|10\r\nL|call_wall|105|CALL WALL 1|0.9\nL|bad|x|y|1\nG|100|500\nG|110|-200\nO|100|1000\nZ|1|2');
  assert.equal(p.meta.regime, 'PIN'); assert.deepEqual(p.lines, [{ type: 'call_wall', price: 105, label: 'CALL WALL 1', strength: 0.9 }]);
  const b = profileBars(p, 7); assert.equal(b.step, 10); assert.equal(b.stamp, 7); assert.equal(b.G.length, 2); assert.equal(profileBars({ meta: {} }, 1), null);
  assert.equal(barNearest(b.G, 108, 10), -200); assert.equal(barNearest(b.G, 130, 10), 0);
});
test('no raw book: no curve, never a throw; candles ascend without repeats', () => {
  assert.equal(gexCurve('NAS100_USD', entry, 90, 110), null);
  assert.deepEqual(candleRows([{ t: 2, open: '2', high: '3', low: '1', close: '2' }, { t: 1, open: 1, high: 1, low: 1, close: 1 }, { t: 2, open: 9, high: 9, low: 9, close: 9 }]).map(c => [c.time, c.open]), [[1, 1], [2, 2]]);
  assert.equal(OANDA['XAU/USD'], 'XAU_USD');
});
test('GUARD: both pages draw from this file; neither keeps its own copy', () => {
  const lab = fs.readFileSync(new URL('../oi-dashboard-v2.html', import.meta.url), 'utf8'), panel = fs.readFileSync(new URL('./terminal/gammaLivePanel.js', import.meta.url), 'utf8');
  assert.match(lab, /from '\.\/js\/gammaLiveChart\.js'/); assert.match(panel, /from '\.\.\/gammaLiveChart\.js'/);
  for (const fn of ['gexCurve', 'parseProfileText', 'paintBands', 'paintCurve', 'paintStrengthBars']) assert.doesNotMatch(lab, new RegExp(`function ${fn}\\(`));
});

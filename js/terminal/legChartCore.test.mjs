// node --test js/terminal/legChartCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { rollBars, withoutRolls, carriedBars, scaleKey, plainLeg, twinOf, priceDecimals, rollingCorr, visibleSpan, legPrices, lineRaw, PRESETS, neededLegs } from './legChartCore.js';

test('visibleSpan clamps to the data and refuses a window too short to test', () => {
  assert.deepEqual(visibleSpan({ from: -5.2, to: 400.4 }, 300), { from: 0, to: 299 });
  assert.equal(visibleSpan({ from: 10, to: 50 }, 300), null);
  assert.equal(visibleSpan(null, 300), null);
});
test('rollingCorr: a line that equals the price changes correlates ~1 at lag 0, and the lag sign matches the Shift', () => {
  let s = 99; const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 - 0.5; };
  const steps = Array.from({ length: 400 }, rnd), line = []; let a = 0; for (const d of steps) { a += d; line.push(a); }
  const px = [100]; for (let i = 1; i < 400; i++) px.push(px[i - 1] * Math.exp(steps[i - 3 >= 0 ? i - 3 : 0] * 0.01));   // price follows the line 3 bars later
  const r3 = rollingCorr(line, px, 96, 3).filter(p => p.r != null), r0 = rollingCorr(line, px, 96, 0).filter(p => p.r != null);
  assert.ok(r3.at(-1).r > 0.95, 'lag +3 = line leads price by 3');
  assert.ok(Math.abs(r0.at(-1).r) < 0.4);
});
test('legPrices: nothing without a leg, and never carries past the end of the leg data', () => {
  assert.deepEqual(legPrices(null, [0, 900], 900), [null, null]);
  const L = { m15: [{ t: 0, o: 96, h: 96, l: 96, c: 96 }, { t: 900, o: 96, h: 96, l: 96, c: 96 }] };
  const out = legPrices(L, [0, 900, 1800, 2700], 900);
  assert.equal(out[1], 96); assert.equal(out[3], null);
});
test('lineRaw: the C.OG spread is the SOFR rate minus the Euribor rate in bp (Euribor 3.95, SOFR 4.20 -> +25)', () => {
  const legs = { I2: { m15: [{ t: 0, o: 96.05, h: 96.05, l: 96.05, c: 96.05 }] }, SR32: { m15: [{ t: 0, o: 95.8, h: 95.8, l: 95.8, c: 95.8 }] } };
  const r = lineRaw(PRESETS[0], legs, [0], 900);
  assert.ok(Math.abs(r[0] - 25) < 1e-9, String(r[0]));
  assert.deepEqual(neededLegs(PRESETS[0]), ['I2', 'SR32']);
});

test('rollBars marks the bar where a rolling leg changes contract, and the correlation leaves it out', () => {
  const T = i => Date.UTC(2026, 11, 14, 22) / 1000 + i * 3600, bar = (t, c) => ({ t, o: c, h: c, l: c, c });
  const times = [0, 1, 2, 3, 4].map(T);
  const legs = { I2: { h1: times.map(t => bar(t, 96.8)), m15: [], segments: [{ contract: 'IH7', start: '2026-09-14 00:00' }, { contract: 'IM7', start: '2026-12-14 01:00' }] },
    SR32: { h1: times.map((t, i) => bar(t, i < 2 ? 95.69 : 95.41)), m15: [], segments: [{ contract: 'SR3Z6', start: '2026-09-15 00:00' }, { contract: 'SR3H7', start: '2026-12-15 00:00' }] } };
  const raw = lineRaw(PRESETS[0], legs, times, 3600), rolls = rollBars(PRESETS[0], legs, times, 3600, raw);
  assert.deepEqual(rolls.map(r => [r.i, r.leg, r.from, r.to, r.day, Math.round(r.step)]), [[2, 'SR32', 'SR3Z6', 'SR3H7', '2026-12-15', 28]], 'the Euribor roll is before the first bar, so it is not on the chart');
  assert.equal(withoutRolls(raw, rolls)[2], null); assert.equal(withoutRolls(raw, rolls)[1], raw[1]); assert.equal(withoutRolls(raw, []), raw);
});
test('carriedBars counts bars that hold no print of their own', () => {
  const b = (t, c) => ({ t, o: c, h: c, l: c, c }), legs = { Y_US2: { m15: [], h1: [b(0, 4.8), b(10800, 4.9)] } };
  assert.deepEqual(carriedBars(PRESETS.find(p => p.id === 'us2y'), legs, [0, 3600, 7200, 10800], 3600), { n: 2, of: 4 });
});
test('one axis for nominal yields; anything else keeps its own scale', () => {
  const k = id => scaleKey(PRESETS.find(p => p.id === id));
  assert.equal(k('us2y'), k('us10y')); assert.equal(k('us2y'), k('de10')); assert.notEqual(k('us2y'), k('real10')); assert.notEqual(k('cog'), k('curve'));
});
test('plain leg names carry no exchange code; a hand-built copy of a chip is named as one', () => {
  assert.equal(plainLeg({ name: 'I2', stitched: true, label: 'Euribor I2! rolling (2nd quarterly, stitched like TradingView)' }), 'Euribor, 2nd contract');
  assert.equal(plainLeg({ name: 'SR32', stitched: true, label: 'SOFR SR32! rolling (2nd quarterly, stitched like TradingView)' }), 'SOFR, 2nd contract');
  assert.equal(plainLeg({ name: 'GBL1', stitched: true, label: 'Bund (German 10y) GBL1 rolling (front contract, unadjusted)' }), 'Bund, front contract');
  assert.equal(plainLeg({ name: 'IH7', label: 'Euribor 3M Mar27 (ICE IH7) = what I2! showed in the video week' }), 'Euribor 3M Mar27');
  assert.equal(plainLeg({ name: 'Y_US2', label: 'US 2y Treasury yield (%)' }), 'US 2y Treasury yield');
  assert.equal(twinOf({ a: 'I2', b: 'SR32', asRate: true, invert: true, inBps: true })?.id, 'cog'); assert.equal(twinOf({ a: 'SR32', b: 'I2', asRate: true, invert: true, inBps: true }), null);
  assert.equal(priceDecimals(1.07), 4); assert.equal(priceDecimals(157.2), 2); assert.equal(priceDecimals(27800), 1);
});
test('legPrices: a daily close stamped off the hour still draws on hourly candles', () => {
  const T0 = Date.UTC(2026, 11, 23, 19) / 1000, L = { m15: [], h1: [{ t: T0 + 5400, o: 2.86, h: 2.86, l: 2.86, c: 2.86 }, { t: T0 + 91800, o: 2.87, h: 2.87, l: 2.87, c: 2.87 }] };
  assert.deepEqual(legPrices(L, [T0, T0 + 3600, T0 + 7200, T0 + 90000], 3600), [null, 2.86, 2.86, 2.87]);
});

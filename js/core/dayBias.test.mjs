// node js/core/dayBias.test.mjs: the 1-day bias engine's inputs, score and replay probability (js/core/dayBias.js).
import assert from 'node:assert/strict';
import * as DB from './dayBias.js';
import W from './dayBiasWeights.json' with { type: 'json' };

// 30 bars drifting up, last bar closing at its high: positive trend, yesterday up, close at the top of the range
const bars = Array.from({ length: 30 }, (_, i) => { const o = 100 * Math.exp(0.002 * i + 0.003 * Math.sin(i)); return { date: `2026-11-${String(i + 1).padStart(2, '0')}`, o, h: o * 1.004, l: o * 0.996, c: o * 1.004 }; });
const p = DB.priceInputs(bars);
assert.ok(p.sig > 0); assert.equal(p.CLOC, 1, 'closed at the high'); assert.ok(p.MOM20 > 0);
assert.equal(DB.priceInputs(bars.slice(0, 10)), null, 'under 21 opens: no call');

// FRED: only obs dated before today count
const ser = { us2y: Array.from({ length: 80 }, (_, i) => ({ date: `2026-0${1 + Math.floor(i / 28)}-${String(1 + (i % 28)).padStart(2, '0')}`, value: 4 + 0.01 * Math.sin(i) })) };
ser.us2y.push({ date: '2026-12-07', value: 9 });
const r = DB.rateInputs(ser, '2026-12-07');
assert.ok(Math.abs(r.US2Y1) < 3, 'the 9.00 print dated today is not used'); assert.equal(r.VIX1, null, 'missing series reads null');

// the call: weights from the replay file, probability = the replay hit rate for the class and strength
const z = Object.fromEntries(W.inputs.map(k => [k, 0])); z.REV1 = 2;
const c = DB.callFor('EURUSD', 'FX', z);
const own = W.assets.EURUSD, s = own.w.REV1 * 2 / own.sd;
assert.equal(c.score, Math.round(s * 1000) / 1000); assert.equal(c.view, s > 0 ? 'LONG' : 'SHORT');
assert.equal(c.prob, W.hitRates[`FX/${c.strength}`].hit); assert.equal(c.weights, 'own');
assert.equal(DB.callFor('WTI', 'ENERGY', z).weights, 'all-market pool', 'no history: the all-market pool');
assert.equal(DB.callFor('EURUSD', 'FX', {}).view, 'NO DATA');
assert.deepEqual(c.layers.map(l => l.id), ['price', 'dollar', 'rates']);
console.log('dayBias: ok');

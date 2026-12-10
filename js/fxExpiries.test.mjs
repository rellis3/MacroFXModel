// node js/fxExpiries.test.mjs
import assert from 'node:assert/strict';
import { nearSpot, headlineExpiries, expiriesScript, expiriesDeskText, sizeWords, sizeShort, instOf, dayOf } from './fxExpiries.js';

const day = { date: '2026-12-11', pairs: {
  EURUSD: { strikes: [{ k: 1.09, n: 1.4e9, c: 9, cap: true }, { k: 1.0925, n: 300e6, c: 2 }, { k: 1.12, n: 2e9, c: 5 }, { k: 1.088, n: 100e6, c: 1 }] },
  USDJPY: { strikes: [{ k: 155, n: 800e6, c: 4 }, { k: 156.5, n: 900e6, c: 3 }] },
  GBPUSD: { strikes: [{ k: 1.3, n: 500e6, c: 2 }] },
} };
const spot = { EURUSD: 1.0912, USDJPY: 155.2 };

assert.equal(sizeWords(1.4e9), '1.4 billion'); assert.equal(sizeWords(650e6), '650 million'); assert.equal(sizeShort(1.4e9, 'EUR'), '€1.4bn'); assert.equal(instOf('EURUSD'), 'EUR_USD');
const ns = nearSpot(day, spot);
assert.deepEqual(ns.map(x => `${x.pair}@${x.k}`), ['EURUSD@1.09', 'USDJPY@155', 'EURUSD@1.0925'], 'within 0.8% and 250m, biggest first; 156.5 (0.84%) and 1.12 too far, 1.088 too small; no spot, no pair');
assert.equal(ns[0].pips, -12); assert.equal(ns[1].pips, -20);
const h = headlineExpiries(day, spot);
assert.deepEqual(h.map(x => x.pair), ['EURUSD', 'USDJPY'], 'one per pair, biggest first');
const s = expiriesScript(h);
assert.equal(s, "Option expiries today, from trades reported to the US data repository: 1.4 billion or more euros at 1.0900 in euro dollar, 12 pips below the price; and 800 million dollars at 155.00 in dollar yen, 20 pips below the price. Most expire at ten o'clock New York time. Where they sit, not which way the market goes.");
assert.doesNotMatch(s, /\b(buy|sell|bullish|bearish|will rise|will fall|magnet|pin)\b/i, 'description only');
assert.equal(expiriesScript([]), null);
assert.match(expiriesDeskText(h), /EURUSD 1\.0900 €1\.4bn\+ \(-12 pips from spot 1\.0912\)/);
assert.equal(dayOf({ days: [day] }, '2026-12-11'), day); assert.equal(dayOf(null, 'x'), null);
console.log('fxExpiries: ok');

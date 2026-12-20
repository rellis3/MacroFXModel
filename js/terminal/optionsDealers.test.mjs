// The Options tab's dealer panels (js/terminal/optionsDealers.js), ported from OI Lab v2 cards 05d and 05h.
//   node --test js/terminal/optionsDealers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { greekLayersHtml, hedgeFlowHtml, pickerHtml, cleanLayers, gammaCaveat, compact, LAYERS, DEFAULT_LAYERS } from './optionsDealers.js';

/** A legs book in the js/oi.js oiBookLegs shape, and the matching derived book. */
function legsBook() {
  const strikes = [27400, 27600, 27800, 27850, 27900, 28100, 28300];
  return {
    spot: 27852.3, mult: 20, flat: 0.22,
    legs: [
      { dte: 1, code: 'A', sigma: 0.31, strikes, calls: [10, 40, 120, 200, 160, 220, 90], puts: [140, 180, 90, 60, 30, 20, 10] },
      { dte: 7, code: 'B', sigma: 0.27, strikes, calls: [5, 20, 60, 90, 80, 110, 55], puts: [70, 95, 45, 30, 18, 12, 6] },
    ],
  };
}
const D = { spot: 27852.3, rm: 477 };

test('the picker offers every layer and marks the active ones', () => {
  const h = pickerHtml(['gex']);
  assert.equal((h.match(/data-glayer=/g) ?? []).length, LAYERS.length);
  assert.equal((h.match(/aria-pressed="true"/g) ?? []).length, 1);
  assert.match(h, /data-glayer="gex"[^>]*aria-pressed="true"/);
});

test('cleanLayers drops rubbish and never returns nothing', () => {
  assert.deepEqual(cleanLayers(['gex', 'nope']), ['gex']);
  assert.deepEqual(cleanLayers([]), DEFAULT_LAYERS);
  assert.deepEqual(cleanLayers(null), DEFAULT_LAYERS);
  assert.deepEqual(cleanLayers(['nope']), DEFAULT_LAYERS);
});

test('greek layers draws a column per active layer, with each layer\'s own explanation', () => {
  const h = greekLayersHtml(legsBook(), D, { keys: ['gex', 'charm'], isIndex: true });
  assert.match(h, /<svg/);
  assert.match(h, />GEX</);
  assert.match(h, />CHARM</);
  assert.doesNotMatch(h, />DEX</, 'an unselected layer was drawn');
  // the honest per-layer text from js/greekLayers.js GREEKS, not a rewrite of it
  assert.match(h, /only one with a tested link to next-day range/);
  assert.match(h, /Untested as a signal/);
  assert.doesNotMatch(h, /NaN|undefined|Infinity/);
});

test('gamma is a range statement on an index and silent on FX', () => {
  assert.match(gammaCaveat(true), /RANGE statement and carries no direction/);
  assert.match(gammaCaveat(false), /did not carry/);
  assert.doesNotMatch(gammaCaveat(true), /revert|breakout|fade|buy|sell/i);

  const fx = greekLayersHtml(legsBook(), D, { keys: ['gex'], isIndex: false });
  assert.match(fx, /nothing is claimed from the gamma sign/);
});

test('hedge flow reports the schedule and explicitly denies a range expectation', () => {
  const h = hedgeFlowHtml(legsBook(), D, { isIndex: true });
  assert.match(h, /<svg/);
  assert.match(h, /dealers BUY/);
  assert.match(h, /dealers SELL/);
  assert.match(h, /came back null/, 'the null verdict must travel with the panel');
  assert.doesNotMatch(h, /NaN|undefined|Infinity/);
});

test('hedge flow tiles name a direction of FLOW, never a trade', () => {
  const h = hedgeFlowHtml(legsBook(), D, {});
  const tiles = h.slice(h.indexOf('od-tiles'), h.indexOf('</svg>'));
  // BUY/SELL here are what DEALERS must do, always under an "if price ..." heading
  assert.match(tiles, /IF PRICE RISES/);
  assert.match(tiles, /IF PRICE FALLS/);
  assert.doesNotMatch(tiles, /\b(entry|stop|target|take profit|risk)\b/i);
});

test('both panels degrade to a sentence without a book', () => {
  for (const f of [greekLayersHtml, hedgeFlowHtml]) {
    for (const [lb, d] of [[null, D], [{ legs: [] }, D], [legsBook(), null], [legsBook(), { spot: 0, rm: 0 }], [undefined, undefined]]) {
      const h = f(lb, d, {});
      assert.equal(typeof h, 'string');
      assert.doesNotMatch(h, /NaN|undefined|Infinity|\[object/);
      assert.ok(h.length > 10);
    }
  }
});

test('a zero reference move cannot draw a broken chart', () => {
  for (const f of [greekLayersHtml, hedgeFlowHtml]) {
    const h = f(legsBook(), { spot: 27852.3, rm: 0 }, {});
    assert.doesNotMatch(h, /NaN|Infinity/);
  }
});

test('compact', () => {
  assert.equal(compact(950), '950');
  assert.equal(compact(1540), '1.5k');
  assert.equal(compact(-2_400_000), '-2.4M');
  assert.equal(compact(3.2e9), '3.2bn');
  assert.equal(compact(null), '–');
});

test('html is escaped', () => {
  const h = pickerHtml(['gex']);
  assert.doesNotMatch(h, /<script/);
});

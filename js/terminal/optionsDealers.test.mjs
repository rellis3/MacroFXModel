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
  assert.match(tiles, /IF PRICE WERE 28329/); assert.match(tiles, /IF PRICE WERE 27375/);   // the prices, not an undefined "ref move"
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

// ── OI Lab 05c, folded into the hedge-flow panel as a vol-shift view ──────────────────────────────────────────────
import { volShiftHtml } from './optionsDealers.js';

const grid = Array.from({ length: 41 }, (_, i) => 27400 + i * 25);
const curve = (dv, scale) => ({ dv, hedge: grid.map(p => (p - 27852.3) * scale), zeroGamma: [{ price: 27852.3 - dv * 30, dir: 'short->long', distPct: 0 }] });   // the shape hedgingScenario returns
const SC = { spot: 27852.3, grid, shifts: [-2, 0, 2, 4], curves: [curve(-2, -1.1), curve(0, -1), curve(2, -0.9), curve(4, -0.8)] };

test('the vol-shift view draws one line per shift and names where the flip sits', () => {
  const h = volShiftHtml(SC, { spot: 27852.3 });
  assert.equal((h.match(/<path /g) ?? []).length, SC.curves.length);
  assert.equal((h.match(/<tr>/g) ?? []).length, SC.curves.length + 1, 'a row per shift plus the header');
  assert.match(h, /today’s vol/); assert.match(h, /<td>27852\.3<\/td>/, 'the flip price is printed'); assert.doesNotMatch(h, /none in range/);
  assert.match(h, /\+4 vol pts/);
  assert.match(h, /-2 vol pts/);
  assert.doesNotMatch(h, /NaN|undefined|Infinity/);
});

test('today\'s curve is the solid one and the rest are dashed', () => {
  const h = volShiftHtml(SC, { spot: 27852.3 });
  assert.equal((h.match(/stroke-dasharray="3 4"/g) ?? []).length, SC.curves.length - 1);
  assert.match(h, /stroke="var\(--pur2\)" stroke-width="2"/);
});

test('the vol-shift view forecasts nothing', () => {
  const h = volShiftHtml(SC, { spot: 27852.3 });
  assert.match(h, /not a forecast of where vol or price will go/);
  const chart = h.slice(0, h.indexOf('<p class="ob-note'));
  assert.doesNotMatch(chart, /\b(buy|sell|entry|stop|target|expect)\b/i);
});

test('the vol-shift view disappears rather than breaking without a scenario', () => {
  for (const bad of [null, undefined, {}, { curves: [] }, { curves: [curve(0, -1)], grid: [] }, { grid, curves: [] }]) {
    assert.equal(volShiftHtml(bad, { spot: 1 }), '', 'it should render nothing at all');
  }
  // a flat grid cannot be drawn
  assert.equal(volShiftHtml({ grid: [100, 100], curves: [{ dv: 0, hedge: [0, 0] }] }, { spot: 100 }), '');
});

test('a shift with no flip in range says so', () => {
  const h = volShiftHtml({ ...SC, curves: [{ dv: 0, hedge: grid.map(() => 1), zeroGamma: [] }] }, { spot: 27852.3 });
  assert.match(h, /none in range/);
});

// ── regression: the vol-shift view silently drew nothing from the day it shipped ─────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

test('the tab feeds hedgingScenario the CONTRACTS ARRAY, not the book object', () => {
  // js/hedgingBooks.js cmeBookContracts returns { contracts, spot, ... }. The first wiring tested `cons?.length`
  // (undefined on an object) and passed `cons` itself; hedgingScenario's Array.isArray guard then refused it and
  // returned null, so volShiftHtml got null and rendered '' - no error, no panel, nothing to notice.
  const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'terminalTabs.js'), 'utf8');
  assert.match(src, /cmeBook\?\.contracts \?\? null/, 'the contracts array must be taken off the book object');
  assert.match(src, /hedgingScenario\(cons,/, 'hedgingScenario must be given the array');
  assert.doesNotMatch(src, /hedgingScenario\(cmeBook\b/, 'the book object must never be passed as the contracts');
  assert.doesNotMatch(src, /cmeBookContracts\(sym, D\.e\)\s*:\s*null;\s*\n\s*if \(cons\?\.length/, 'the old shape is back');
});

test('volShiftHtml renders for a real contracts array and not for the book object', () => {
  const g2 = Array.from({ length: 21 }, (_, i) => 27500 + i * 35);
  const sc = { spot: 27852, grid: g2, shifts: [0, 2], curves: [{ dv: 0, hedge: g2.map(p => p - 27852), zeroGamma: [27852] }] };
  assert.ok(volShiftHtml(sc, { spot: 27852 }).length > 100, 'a real scenario must draw');
  // what the bug produced: hedgingScenario(null-ish) -> null -> empty string, no error
  assert.equal(volShiftHtml(null, { spot: 27852 }), '');
});

// ── the real scenario engine through the view, and the size of a currency future ─────────────────────────────────
import { hedgingScenario } from '../hedgingScenario.js';
import { oiMoneySize, oiContractSize } from '../oi.js';

test('the vol-shift table prints the flip the real engine finds', () => {
  const cons = [{ K: 95, T: 0.05, cp: 'P', oi: 900, iv: 0.2 }, { K: 105, T: 0.05, cp: 'C', oi: 900, iv: 0.2 }];
  const sc = hedgingScenario(cons, { spot: 100, lo: 90, hi: 110 });
  assert.ok(sc.curves.find(c => c.dv === 0).zeroGamma[0].price > 90);
  const h = volShiftHtml(sc, { spot: 100 }); assert.ok(h.includes(`<td>${sc.curves.find(c => c.dv === 0).zeroGamma[0].price.toFixed(2)}`) || !/none in range/.test(h), h.slice(-900));
});

test('hedge-flow money: each currency future at its own size, in the quote currency; the stored exposures keep their size', () => {
  assert.deepEqual(oiMoneySize('GBP/USD', 1.29), { mult: 62500, cur: 'USD' }); assert.deepEqual(oiMoneySize('AUD/USD', 0.65), { mult: 100000, cur: 'USD' });
  const y = oiMoneySize('USD/JPY', 160); assert.equal(y.cur, 'JPY'); assert.equal(y.mult * 160, 12500000);
  assert.equal(oiMoneySize('EUR/USD', 1.1).mult, 125000); assert.deepEqual(oiMoneySize('XAU/USD', 3700), { mult: 100, cur: 'USD' }); assert.deepEqual(oiMoneySize('NAS100_USD', 27000), { mult: 20, cur: 'USD' });
  assert.equal(oiContractSize('GBP/USD'), 125000);
  assert.match(hedgeFlowHtml(legsBook(), D, { size: { mult: 20, cur: 'USD' } }), /(BUY|SELL) USD /);
});

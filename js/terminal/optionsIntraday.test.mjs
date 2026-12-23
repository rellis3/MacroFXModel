// The Options tab's through-the-day panel (js/terminal/optionsIntraday.js), ported from OI Lab v2 card 05g.
//   node --test js/terminal/optionsIntraday.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceDayHtml, buildSurface, atPrice, NT, NP } from './optionsIntraday.js';

const D = { spot: 27852.3, rm: 477 };
function contracts() {
  const out = [];
  for (const K of [27500, 27700, 27850, 27900, 28000, 28200]) {
    out.push({ K, T: 0.02, iv: 0.31, oi: 800, cp: 'C' });
    out.push({ K, T: 0.02, iv: 0.33, oi: 600, cp: 'P' });
    out.push({ K, T: 0.004, iv: 0.40, oi: 400, cp: 'C' });   // expires inside the window
  }
  return out;
}

test('the surface is 31 columns of 61 rows, centred on spot', () => {
  const S = buildSurface(contracts(), { spot: D.spot, refMove: D.rm });
  assert.equal(S.gamma.length, NT);
  assert.equal(S.gamma[0].length, NP);
  assert.equal(S.charm.length, NT);
  assert.ok(S.grid[0] < D.spot && S.grid[NP - 1] > D.spot);
  assert.ok(Math.abs((S.grid[0] + S.grid[NP - 1]) / 2 - D.spot) < 1, 'not centred on spot');
});

test('a contract that expires inside the window stops contributing', () => {
  // the window is 7.5 hours = ~8.6e-4 years, so this leg is gone roughly two thirds of the way across.
  // (gross gamma across the whole book is NOT a good probe: at-the-money gamma explodes as expiry nears,
  // so a book can get "hotter" overall even as legs drop out.)
  const only = [{ K: 27850, T: 0.0005, iv: 0.3, oi: 1000, cp: 'C' }];
  const S = buildSurface(only, { spot: D.spot, refMove: D.rm });
  const gross = k => S.gamma[k].reduce((a, v) => a + Math.abs(v), 0);
  assert.ok(gross(0) > 0, 'the leg contributed nothing even at the start');
  assert.equal(gross(NT - 1), 0, 'an expired leg still contributed in the last column');
});

test('buildSurface refuses a book it cannot use rather than inventing one', () => {
  for (const bad of [null, undefined, [], 'x']) assert.equal(buildSurface(bad, { spot: 100 }), null);
  assert.equal(buildSurface(contracts(), { spot: 0 }), null);
  assert.equal(buildSurface(contracts(), { spot: NaN }), null);
  // every contract outside the price window
  assert.equal(buildSurface([{ K: 1e6, T: 0.02, iv: 0.3, oi: 10, cp: 'C' }], { spot: 100 }), null);
});

test('a zero reference move still gives a usable window', () => {
  const S = buildSurface(contracts(), { spot: D.spot, refMove: 0 });
  assert.ok(S, 'no surface built');
  assert.ok(S.grid[NP - 1] > S.grid[0]);
});

test('atPrice sums only the band around spot', () => {
  const S = buildSurface(contracts(), { spot: D.spot, refMove: D.rm });
  assert.equal(typeof atPrice(S, S.gamma, 0), 'number');
  assert.equal(atPrice(null, null, 0), 0);
  assert.equal(atPrice(S, S.gamma, 999), 0);
});

test('the panel says the columns are arithmetic, not a forecast', () => {
  const h = surfaceDayHtml(contracts(), D, { isIndex: true });
  assert.match(h, /held fixed across the columns/);
  assert.match(h, /not a forecast of the day/);
  assert.match(h, /untested as a signal/, 'charm must carry its own verdict');
  assert.doesNotMatch(h, /NaN|undefined|Infinity/);
});

test('gamma is market-aware: a range sentence on an index, silent on FX', () => {
  assert.match(surfaceDayHtml(contracts(), D, { isIndex: true }), /RANGE statement on the equity indices/);
  const fx = surfaceDayHtml(contracts(), D, { isIndex: false });
  assert.match(fx, /did not carry/);
  assert.doesNotMatch(fx, /RANGE statement on the equity indices/);
});

test('the chart carries no trade language', () => {
  const h = surfaceDayHtml(contracts(), D, { isIndex: true });
  const chart = h.slice(0, h.indexOf('<p class="ob-note'));
  assert.doesNotMatch(chart, /\b(entry|stop loss|target|take profit|signal)\b/i);
});

test('an empty or broken book degrades to a sentence', () => {
  for (const bad of [null, undefined, [], [{ K: 1e9, T: 1, iv: 1, oi: 1, cp: 'C' }]]) {
    const h = surfaceDayHtml(bad, D, {});
    assert.equal(typeof h, 'string');
    assert.doesNotMatch(h, /NaN|undefined|Infinity|\[object/);
    assert.ok(h.length > 10);
  }
});

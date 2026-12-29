// The Options tab's day-ahead map (js/terminal/optionsAhead.js), ported from OI Lab v2 card 02.
//   node --test js/terminal/optionsAhead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dayAheadHtml, mergeWalls, priceWindow, horizonPillsHtml, pickHorizon, HORIZONS, DEFAULT_H, AHEAD_NOTE } from './optionsAhead.js';

const steps = Array.from({ length: 12 }, (_, i) => {
  const s = (i + 1) * 40;
  return { p50Up: 27852 + s * 0.6, p50Dn: 27852 - s * 0.6, p75Up: 27852 + s, p75Dn: 27852 - s };
});
const R = {
  ok: true, horizonMin: 60, anchor: 27852.3, cone: { steps },
  walls: [
    { price: 28225.4, type: 'call wall', calibrated: 0.22, medBarsToTouch: 9 },
    { price: 27725.3, type: 'put wall', calibrated: 0.61, medBarsToTouch: 4 },
    { price: 27725.3, type: 'max pain', calibrated: 0.55, medBarsToTouch: 6 },
    { price: 27900.0, type: 'gamma peak', calibrated: 0.015, medBarsToTouch: 2 },
    { price: 99999.0, type: 'far', calibrated: 0.9, medBarsToTouch: 1 },
  ],
};

test('walls at one price merge into one level keeping both names and the stronger reach', () => {
  const w = mergeWalls(R.walls);
  const pw = w.find(x => Math.abs(x.price - 27725.3) < 0.01);
  assert.deepEqual(pw.types.sort(), ['max pain', 'put wall']);
  assert.equal(pw.calibrated, 0.61, 'the higher reach wins');
  assert.equal(pw.medBarsToTouch, 4, 'and brings its own timing');
  assert.equal(mergeWalls([]).length, 0);
  assert.equal(mergeWalls([{ price: NaN }]).length, 0);
});

test('the price window contains the cone and is centred on the anchor', () => {
  const w = priceWindow(27852.3, steps);
  assert.ok(w.lo < 27852.3 - 480 && w.hi > 27852.3 + 480);
  assert.ok(Math.abs((w.hi + w.lo) / 2 - 27852.3) < 1, 'not centred on the anchor');
  assert.equal(priceWindow(NaN, steps), null);
  assert.equal(priceWindow(100, []), null, 'no cone, no window');
});

// 2026-12-29: a level inside the drawn range is drawn whatever its reach (the review found levels two pips from the price missing), with its number beside it
test('levels far outside the window are not drawn; every one inside it is', () => {
  const h = dayAheadHtml(R, { ref: 27852.3 });
  assert.doesNotMatch(h, /99999/, 'a level far outside the cone was drawn');
  assert.match(h, />27900\.0 <tspan[^>]*>2% gamma peak/);
  assert.match(h, /28225\.4/);
  assert.match(h, /27725\.3/);
});

test('a reach number is never called a hit rate, a chance of holding, or a signal', () => {
  const h = dayAheadHtml(R, { ref: 27852.3 });
  // the note is html-escaped in the panel, so match a distinctive escaped-safe slice of it
  assert.ok(AHEAD_NOTE.includes('null against placebo levels'));
  assert.match(h, /null against placebo levels/);
  assert.match(h, /how often those paths REACH it/);
  assert.match(h, /never been scored/, 'the calibration caveat must travel with the panel');
  // the trade verbs are checked on the CHART only: the note deliberately uses them to deny them
  // ("nothing here says price will stop, turn or hold anywhere")
  const chart = h.slice(0, h.indexOf('<p class="ob-note'));
  assert.doesNotMatch(chart, /\b(hit rate|chance of holding|will hold|will reject|bounce|target|entry|stop)\b/i);
  // the tooltip says "reach it", not "touch and hold"
  assert.match(h, /of simulated paths reach it/);
});

test('horizon pills', () => {
  assert.equal(pickHorizon(48), 48);
  assert.equal(pickHorizon(999), DEFAULT_H);
  assert.equal(pickHorizon(null), DEFAULT_H);
  const h = horizonPillsHtml(48);
  assert.equal((h.match(/data-ahead=/g) ?? []).length, HORIZONS.length);
  assert.equal((h.match(/aria-pressed="true"/g) ?? []).length, 1);
  assert.match(h, /data-ahead="48"[^>]*aria-pressed="true"/);
});

test('bad or empty payloads degrade to a sentence', () => {
  for (const bad of [null, undefined, {}, { ok: false, error: 'no book' }, { ok: true }, { ok: true, cone: { steps: [] }, anchor: 1 }]) {
    const h = dayAheadHtml(bad, {});
    assert.equal(typeof h, 'string');
    assert.doesNotMatch(h, /NaN|undefined|Infinity|\[object/);
  }
  assert.match(dayAheadHtml({ ok: false, error: 'no book' }), /no book/);
});

test('a cone with missing quartiles still draws the half it has', () => {
  const half = { ...R, cone: { steps: steps.map(s => ({ p50Up: s.p50Up, p50Dn: s.p50Dn })) } };
  const h = dayAheadHtml(half, { ref: 27852.3 });
  assert.match(h, /<svg/);
  assert.doesNotMatch(h, /NaN|undefined/);
});

test('html is escaped', () => {
  const h = dayAheadHtml({ ...R, walls: [{ price: 27900, type: '<script>x</script>', calibrated: 0.5, medBarsToTouch: 3 }] }, { ref: 27852.3 });
  assert.doesNotMatch(h, /<script>/);
  assert.match(dayAheadHtml({ ok: false, error: '<b>bad</b>' }), /&lt;b&gt;/);
});

test('the band starts at the price and widens, and currency levels are not folded into one (2026-12-29)', () => {
  const h = dayAheadHtml(R, { ref: 27852.3 }), d = /<path d="([^"]+)" fill="var\(--blue\)" opacity="\.14"/.exec(h)[1], xs = [...d.matchAll(/[ML]([\d.]+),([\d.]+)/g)].map(m => [+m[1], +m[2]]), n = R.cone.steps.length;
  assert.equal(xs.length, 1 + 2 * n); assert.equal((d.match(/M/g) ?? []).length, 1, 'one outline');
  for (let i = 1; i <= n; i++) assert.equal(xs[i][0], xs[2 * n + 1 - i][0], 'each top point has its bottom point at the same time');
  const gap = i => xs[2 * n + 1 - i][1] - xs[i][1]; assert.ok(gap(1) > 0 && gap(n) > gap(1), 'widest at the far end');
  assert.deepEqual(mergeWalls([{ price: 1.0715, type: 'a' }, { price: 1.0665, type: 'b' }, { price: 1.0715, type: 'c' }]).map(w => [w.price, w.types.length]), [[1.0715, 2], [1.0665, 1]]);
});

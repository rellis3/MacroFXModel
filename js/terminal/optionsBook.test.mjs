// The Options tab's book panels (js/terminal/optionsBook.js), ported from OI Lab v2 cards 03, 04, 05, 05b and A.
//   node --test js/terminal/optionsBook.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { zonesHtml, expiryHtml, gammaPriceHtml, rippleHtml, heatHtml, priceBuckets, sourceAt, pctl, px, RIPPLE_BUCKETS, DESCRIPTIVE_NOTE } from './optionsBook.js';

/** A small book in the deriveBook shape: 9 strikes around 27850, three expiries. */
function book() {
  const strikes = [27450, 27600, 27725, 27850, 27900, 28000, 28125, 28225, 28400];
  const mk = (dte, rest, net) => ({ dte, rest, net });
  const ser = [
    mk(0, false, [-20, 40, 180, 90, 60, 30, 120, 200, 15]),
    mk(2, false, [-10, 25, 90, 45, 30, 20, 70, 110, 10]),
    mk(null, true, [5, 10, 20, 15, 10, 10, 25, 40, 30]),
  ];
  const D = {
    e: {}, L: { strikes, series: ser }, ser, spot: 27852.3, rm: 477,
    use: [0, 1, 2], nearUse: [0, 1], idx: strikes.map((_, i) => i),
    total: 1000, share: [52, 30, 18], nearShare: 82,
    flip: 26443.5, mp: 27600, cw: 28225, pw: 27725,
  };
  return D;
}
const PEAKS = [
  { P: 28225, v: 320 }, { P: 28125, v: 190 }, { P: 27900, v: 70 },
  { P: 27725, v: 270 }, { P: 27600, v: -110 }, { P: 27450, v: -35 },
];

test('zones: three each side, spot row between, strongest first going out', () => {
  const h = zonesHtml(book(), PEAKS);
  const rows = h.match(/<tr/g) ?? [];
  assert.equal(rows.length, 1 + 3 + 1 + 3, 'header + 3 above + spot + 3 below');
  assert.match(h, /ob-spot/);
  // above spot descends toward it, so 28225 is printed before 27900
  assert.ok(h.indexOf('28225') < h.indexOf('27900'));
  // below spot runs away from it
  assert.ok(h.indexOf('27725') < h.indexOf('27450'));
});

test('zones: long gamma and short gamma are the only words, never a direction or a hit rate', () => {
  const h = zonesHtml(book(), PEAKS);
  assert.match(h, /long gamma/);
  assert.match(h, /short gamma/);
  assert.match(h, /no more often than at made-up levels/);
  assert.doesNotMatch(h, /\b\d+% (chance|hit|of the time)\b/i);
  // the trade verbs are checked on the TABLE only: the note deliberately contains "hold" and "break" to deny them
  const table = h.slice(0, h.indexOf('<p class="ob-note'));
  assert.doesNotMatch(table, /\b(hold|bounce|reject|break|target|fade|buy|sell)\b/i);
});

test('expiry: one segment per series, near ones marked, share printed', () => {
  const h = expiryHtml(book());
  assert.equal((h.match(/class="ob-seg/g) ?? []).length, 3);
  assert.equal((h.match(/ob-seg on/g) ?? []).length, 2, 'two series are within three days');
  assert.match(h, /82\.0%/);
  assert.match(h, /later/);
});

test('priceBuckets splits the span, and near is exactly the near-expiry series', () => {
  const D = book();
  const B = priceBuckets(D, { nb: 12 });
  assert.equal(B.nb, 12);
  assert.equal(B.tot.length, 12);
  assert.ok(B.lo < D.spot && B.hi > D.spot);
  // tot - near must equal the series NOT in nearUse, bucket by bucket. (|near| can exceed |tot|:
  // the later expiries can carry the opposite sign, so a subset is not a smaller magnitude.)
  const rest = new Array(12).fill(0);
  D.L.strikes.forEach((k, i) => {
    if (k < B.lo || k >= B.hi) return;
    const b = Math.min(11, Math.floor((k - B.lo) / B.bw));
    D.ser.forEach((s, j) => { if (!D.nearUse.includes(j)) rest[b] += s.net[i] || 0; });
  });
  for (let i = 0; i < 12; i++) assert.ok(Math.abs((B.tot[i] - B.near[i]) - rest[i]) < 1e-9, `bucket ${i} does not split`);
  assert.ok(B.near.some(v => v !== 0), 'the near series contributed nothing at all');
});

test('gamma by price: one row per bucket, spot/flip/max-pain tagged, no NaN', () => {
  const h = gammaPriceHtml(book(), { width: 760 });
  assert.match(h, /<svg/);
  assert.match(h, /spot 27852\.3<\/tspan>/);
  assert.doesNotMatch(h, /NaN|undefined|Infinity/);
  assert.match(h, /long gamma/);
  assert.match(h, /short gamma/);
});

test('ripple: without a per-expiry book it says so rather than drawing nothing', () => {
  assert.match(rippleHtml(book(), null), /No per-expiry book/);
  assert.match(rippleHtml(book(), { rows: [] }), /No per-expiry book/);
});

test('ripple: draws a key and one label per bucket present', () => {
  const rows = [
    { strike: 27725, absByBucket: { d0_1: 120, d2_7: 40 } },
    { strike: 27850, absByBucket: { d0_1: 60, d8_45: 30 } },
    { strike: 28225, absByBucket: { d0_1: 200, d46p: 25, unk: 5 } },
  ];
  const h = rippleHtml(book(), { rows });
  assert.match(h, /ob-key/);
  for (const b of RIPPLE_BUCKETS) assert.ok(h.includes(b.label), `missing ${b.label}`);
  assert.doesNotMatch(h, /NaN|undefined/);
});

test('heat: a cell per strike-expiry pair near spot, capped', () => {
  const h = heatHtml(book(), { width: 900, maxStrikes: 5 });
  const cells = (h.match(/<rect /g) ?? []).length;
  assert.ok(cells > 0 && cells <= 5 * 3, `unexpected cell count ${cells}`);
  assert.doesNotMatch(h, /NaN|undefined/);
});

test('every panel degrades to a sentence on an empty or broken book', () => {
  for (const f of [D => zonesHtml(D, []), expiryHtml, gammaPriceHtml, D => rippleHtml(D, null), heatHtml]) {
    for (const bad of [null, undefined, {}, { L: null }, { L: { strikes: [] }, ser: [] }]) {
      const h = f(bad);
      assert.equal(typeof h, 'string');
      assert.doesNotMatch(h, /NaN|undefined|Infinity|\[object/);
    }
  }
});

test('a zero-width reference move cannot produce a broken chart', () => {
  const D = { ...book(), rm: 0 };
  assert.doesNotMatch(gammaPriceHtml(D), /NaN|Infinity/);
  assert.doesNotMatch(rippleHtml(D, { rows: [{ strike: 27850, absByBucket: { d0_1: 10 } }] }), /NaN|Infinity/);
});

test('helpers', () => {
  assert.equal(pctl([1, 2, 3, 4, 5], 0.5), 3);
  assert.equal(pctl([], 0.5), 0);
  assert.equal(px(27852.34, 27852), '27852.3');
  assert.equal(px(1.061234, 1.06), '1.0612');
  assert.equal(px(null), '–');
  assert.equal(sourceAt(book(), 28225), '0d', 'the 0 DTE series carries the most gamma at the call wall');
  assert.equal(sourceAt(null, 1), '–');
});

test('html is escaped', () => {
  const D = book();
  D.ser = [{ dte: '<script>', rest: false, net: D.ser[0].net }];
  D.share = [100]; D.nearUse = [0];
  assert.doesNotMatch(expiryHtml(D), /<script>/);
});

test('the descriptive note is on every drawn panel', () => {
  const D = book();
  for (const h of [zonesHtml(D, PEAKS), gammaPriceHtml(D), heatHtml(D),
    rippleHtml(D, { rows: [{ strike: 27850, absByBucket: { d0_1: 10 } }] })]) {
    assert.ok(h.includes(DESCRIPTIVE_NOTE), 'a panel shipped without its verdict');
  }
});

test('a book with nothing inside three days says so and never calls a later expiry near', () => {
  const D0 = { ...book(), nearUse: [], nearNone: true, nearShare: 0 }; D0.ser = D0.ser.map((s, i) => (i < 2 ? { ...s, dte: 6 + i * 8 } : s));
  assert.match(expiryHtml(D0), /Nothing in this book expires within three days \(the nearest has 6 days\)/); assert.doesNotMatch(expiryHtml(D0), /ob-seg on/);
  assert.match(gammaPriceHtml(D0), /No bright bars: nothing in this book expires within three days/);
});

test('one listed strike shifted by each expiry is one row of the strike map (2026-12-29)', async () => {
  const { groupStrikes } = await import('./optionsBook.js');
  const strikes = [3607.0, 3607.2, 3607.7, 3612.0, 3612.2, 3612.7, 3617.0], mk = on => ({ dte: 1, rest: false, net: strikes.map((_, i) => (on.includes(i) ? 10 + i : 0)) });
  const D = { spot: 3610, L: { strikes }, ser: [mk([0, 3, 6]), mk([1, 4]), mk([2, 5])] };
  assert.deepEqual(groupStrikes(D).map(g => g.ids), [[0, 1, 2], [3, 4, 5], [6]]);
});

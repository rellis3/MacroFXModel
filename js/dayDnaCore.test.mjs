// node js/dayDnaCore.test.mjs — Day DNA (js/dayDnaCore.js): the creature is fully determined by the day's prices.
import assert from 'node:assert/strict';
import * as D from './dayDnaCore.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };

// a seeded walk of weekday bars in the /api/ohlc-range shape (prices as strings, as OANDA sends them)
function fixture(n = 300, seed = 7) {
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out = []; let px = 1.1; const d = new Date('2025-10-01T12:00:00Z');
  while (out.length < n) {
    const dow = d.getUTCDay();
    const date = d.toISOString().slice(0, 10);
    const open = px + (rnd() - 0.5) * 0.001, close = open + (rnd() - 0.5) * 0.012;
    const high = Math.max(open, close) + rnd() * 0.004, low = Math.min(open, close) - rnd() * 0.004;
    out.push({ datetime: `${date} 00:00:00`, t: 0, open: open.toFixed(5), high: high.toFixed(5), low: low.toFixed(5), close: close.toFixed(5), volume: 1000 });
    if (dow !== 0 && dow !== 6) px = close;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}
const raw = fixture(), days = D.toDays(raw), all = D.build(days);
const BOUNDS = { size: [0, 1], strength: [0, 1], mood: [0, 1], top: [0, 1], bottom: [0, 1], tail: [-1, 1], dir: [-1, 1] };
const bounded = (t, where) => {
  for (const [k, [lo, hi]] of Object.entries(BOUNDS)) assert.ok(Number.isFinite(t[k]) && t[k] >= lo && t[k] <= hi, `${where}: ${k} = ${t[k]}`);
  assert.equal(typeof t.spiky, 'boolean'); assert.equal(typeof t.sleepy, 'boolean');
  assert.ok(!(t.spiky && t.sleepy), `${where}: spiky and sleepy together`);
};

check('toDays drops weekends, parses strings, sorts and de-duplicates', () => {
  assert.ok(days.length > 150 && days.length < raw.length);
  assert.ok(days.every(d => { const w = new Date(`${d.date}T12:00:00Z`).getUTCDay(); return w >= 1 && w <= 5; }));
  assert.ok(days.every(d => typeof d.open === 'number' && d.high >= d.low));
  assert.ok(days.every((d, i) => !i || d.date > days[i - 1].date));
  assert.equal(D.toDays([...raw, ...raw]).length, days.length);
  assert.deepEqual(D.toDays(null), []);
  assert.deepEqual(D.toDays([{ datetime: '2026-03-02 00:00:00', open: 'x', high: 1, low: 1, close: 1 }]), []);
});

check('traits are bounded and finite on normal days', () => {
  all.forEach(d => bounded(d.traits, d.date));
  const t = all[100].traits;
  assert.ok(t.ratio > 0 && t.medianRange > 0 && t.historyDays === 20);
  assert.ok(Math.abs(t.strength + t.top + t.bottom - 1) < 1e-9, 'body + wicks should make up the range');
});

check('the day itself is never inside its own median', () => {
  const i = 60, before = days.slice(i - 20, i);
  const a = D.traits(days[i], before), b = D.traits({ ...days[i], high: days[i].high + 1 }, before);
  assert.equal(a.medianRange, b.medianRange);
  assert.equal(a.medianRange, D.median(before.map(d => d.high - d.low)));
});

check('a zero-range day', () => {
  const t = D.traits({ date: '2026-03-02', open: 1.1, high: 1.1, low: 1.1, close: 1.1 }, days.slice(0, 30));
  bounded(t, 'zero range');
  assert.equal(t.dir, 0); assert.equal(t.strength, 0); assert.equal(t.mood, 0.5); assert.equal(t.ratio, 0); assert.equal(t.sleepy, true);
  assert.ok(D.glyph(t).includes('<svg'));
});

check('a day with missing history', () => {
  for (const h of [[], undefined, null, days.slice(0, 2)]) {
    const t = D.traits(days[50], h);
    bounded(t, 'no history');
    assert.equal(t.ratio, null, 'no median, so no ratio is claimed');
    assert.equal(t.medianRange, null); assert.equal(t.spiky, false); assert.equal(t.sleepy, false); assert.equal(t.tail, 0);
  }
  bounded(D.traits({}, []), 'empty day'); bounded(D.traits(null, []), 'null day');
  assert.equal(all[0].traits.ratio, null);
});

check('spiky above twice the median, sleepy below half, tail follows the gap', () => {
  const h = Array.from({ length: 20 }, (_, i) => ({ date: `d${i}`, open: 100, high: 101, low: 99, close: 100 }));   // median range 2
  const big = D.traits({ open: 100, high: 103, low: 98, close: 102 }, h), small = D.traits({ open: 100, high: 100.4, low: 99.6, close: 100.1 }, h);
  assert.equal(big.spiky, true); assert.equal(big.sleepy, false); assert.equal(big.ratio, 2.5); assert.equal(big.size, 1);
  assert.equal(small.sleepy, true); assert.equal(small.spiky, false); assert.ok(small.size < 1e-9);
  const edge = D.traits({ open: 100, high: 102, low: 98, close: 100 }, h);
  assert.equal(edge.spiky, false, 'exactly twice is not above twice');
  assert.equal(D.traits({ open: 101, high: 102, low: 100, close: 101 }, h).tail, 0.5);
  assert.equal(D.traits({ open: 90, high: 91, low: 89, close: 90 }, h).tail, -1);
  assert.equal(big.dir, 1); assert.equal(D.traits({ open: 102, high: 103, low: 98, close: 100 }, h).dir, -1);
});

check('glyph is deterministic and well-formed SVG', () => {
  for (const d of all) {
    const a = D.glyph(d.traits), b = D.glyph({ ...d.traits });
    assert.equal(a, b);
    assert.ok(a.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') && a.endsWith('</svg>'), d.date);
    assert.ok(!/NaN|undefined|Infinity|null/.test(a), `${d.date}: bad number in the SVG`);
    // every tag opened is closed: self-closing shapes plus one <svg> pair
    const opens = (a.match(/<[a-z]+[\s>]/g) ?? []).length, selfClosed = (a.match(/\/>/g) ?? []).length, closes = (a.match(/<\/[a-z]+>/g) ?? []).length;
    assert.equal(opens, selfClosed + closes, `${d.date}: unbalanced tags`);
    assert.equal((a.match(/"/g) ?? []).length % 2, 0, `${d.date}: odd number of quotes`);
    for (const m of a.matchAll(/(?:cx|cy|x|y)="(-?[\d.]+)"/g)) assert.ok(+m[1] >= -2 && +m[1] <= 102, `${d.date}: drawn outside the box (${m[0]})`);
  }
  const t = all[100].traits;
  assert.notEqual(D.glyph(t), D.glyph({ ...t, mood: 1 - t.mood }), 'the mouth should follow mood');
  assert.notEqual(D.glyph(t), D.glyph({ ...t, dir: -t.dir || 1 }), 'the colour should follow direction');
  assert.ok(D.glyph({ ...t, spiky: true }).includes('<polygon'));
  assert.ok(D.glyph(t, { title: 'a <b> & "c"' }).includes('<title>a &lt;b&gt; &amp; &quot;c&quot;</title>'));
  assert.ok(D.glyph(t, { px: 200 }).includes('width="200"'));
});

check('twins excludes the day itself and is sorted nearest first', () => {
  for (const d of [all[30], all[120], all.at(-1)]) {
    const tw = D.twins(d, all);
    assert.equal(tw.length, 5);
    assert.ok(tw.every(x => x.day.date !== d.date), 'the day is its own twin');
    assert.ok(tw.every((x, i) => !i || x.distance >= tw[i - 1].distance));
    const best = Math.min(...all.filter(x => x.date !== d.date).map(x => D.distance(d.traits, x.traits)));
    assert.equal(tw[0].distance, best);
    assert.deepEqual(D.twins(d, all).map(x => x.day.date), tw.map(x => x.day.date));
  }
  assert.deepEqual(D.twins(all[3], [all[3]]), []);
  assert.deepEqual(D.twins(null, all), []);
  assert.equal(D.twins(all[3], all, 2).length, 2);
});

check('the wall: month blocks, a row per week, Monday to Friday', () => {
  const w = D.wall(all);
  assert.ok(w.length >= 9);
  assert.ok(w.every((m, i) => !i || m.key > w[i - 1].key));
  assert.equal(w.flatMap(m => m.weeks.flatMap(k => k.cells.filter(Boolean))).length, all.length, 'every day appears exactly once');
  for (const m of w) for (const k of m.weeks) {
    assert.equal(k.cells.length, 5);
    k.cells.forEach((c, i) => { if (c) { assert.equal(new Date(`${c.date}T12:00:00Z`).getUTCDay(), i + 1); assert.equal(c.date.slice(0, 7), m.key); } });
  }
  assert.match(w[0].label, /^[A-Z][a-z]+ \d{4}$/);
  assert.deepEqual(D.wall([]), []); assert.deepEqual(D.wall(null), []);
});

check('the legend names every drawn trait', () => {
  const t = all[100].traits;
  for (const f of D.FEATURES) assert.ok(f.key in t, `${f.key} is in the legend but not in the traits`);
});

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`dayDnaCore.test.mjs: ok (${all.length} days drawn)`);

// js/core/multiverse.test.mjs: the live cloud (js/core/multiverse.js) gives the Python reference's numbers
// (scripts/multiverse-engine/common.py, fixture written by scripts/multiverse-engine/test_multiverse.py), plus its own rules.
// Run: node js/core/multiverse.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from './multiverse.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(fs.readFileSync(path.join(here, 'multiverse.fixture.json'), 'utf8'));
const lib = M.decodeLibrary(fx.library);
const close = (a, b, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`);

// 1. parity with Python on every fixture case (k = 0, 28, 48, 60; cloud and clock)
const j = fx.upto, S = lib.slots;
for (const c of fx.cases) {
  const sf = M.soFar(lib.C, lib.H, lib.L, c.k, j * S);
  close(sf.range, c.today.range, 1e-12, `range so far k=${c.k}`);
  close(sf.rv, c.today.rv, 1e-12, `rv so far k=${c.k}`);
  const out = M.cloud(lib, { upto: j, today: c.today, k: c.k, price: 1, sigma: 1e-9, clock: c.clock, nPaths: 10 });
  close(out.ess, c.ess, 1e-6, `ess k=${c.k} clock=${c.clock}`);
  out.closeZ.forEach((v, i) => close(v, c.close_q[i], 1e-12, `close q${i} k=${c.k} clock=${c.clock}`));
  out.rangeZ.forEach((v, i) => close(v, c.range_q[i], 1e-12, `range q${i} k=${c.k} clock=${c.clock}`));
  const w1 = M.weights(lib, j, c.today, c.k, c.clock), w = new Float64Array(2 * j); w.set(w1); w.set(w1, j);
  close(M.wcrps(M.futures(lib, j, c.k).close, w, c.y), c.crps_close, 1e-12, `crps k=${c.k}`);
}

// 2. symmetry: the 22:00 close band is mirror-symmetric about the price now, so the median is the price now
const today = { ...fx.cases[2].today };
const out = M.cloud(lib, { upto: j, today, k: 48, price: 1.1, sigma: 0.004, levels: [1.105, 1.095, 1.2], nPaths: 40 });
close(Math.log(out.close[0] / 1.1), -Math.log(out.close[4] / 1.1), 1e-12, 'symmetric 5/95');
close(out.touch[0].p, out.touch[1].p, 0.02, 'touch odds symmetric for symmetric levels');
assert.ok(out.touch[2].p <= out.touch[0].p, 'a farther level is no more likely');
assert.equal(out.bands.length, S - 48);
assert.equal(out.paths.length, 40);
assert.ok(out.paths.every(p => p.pts.length === S - 48));
for (const b of out.bands) assert.ok(b.q[0] <= b.q[1] && b.q[1] <= b.q[2] && b.q[2] <= b.q[3] && b.q[3] <= b.q[4]);

// 2b. every drawn path carries the six numbers the kernel judged its day on, and they MULTIPLY BACK to the weight the
// engine actually used (js/terminal/riverTree.js explainPath reads these to say why a future is in the picture).
assert.ok(out.kernel?.bwVolmom && out.todayK?.date === today.date, 'the cloud carries its kernel and today, so a reader can redo the sum');
const wAll = M.weights(lib, j, today, 48);
for (const f of ['w', 'volmom', 'range', 'rv', 'tag', 'wd', 'ageYears']) assert.ok(out.paths.every(p => Number.isFinite(p[f])), `every path carries ${f}`);
const { explainPath } = await import('../terminal/riverTree.js');
for (const p of out.paths.slice(0, 12)) {
  const e = explainPath(p, out.todayK, out.kernel);
  close(e.weight, wAll[lib.dates.indexOf(p.date)], 2e-5, `${p.date}: the explanation multiplies back to the engine's own weight`);
  assert.equal(e.parts.length, 6, 'six parts, one per thing the kernel measures');
}
assert.ok(out.paths.some(p => p.mirror) && out.paths.some(p => !p.mirror), 'both a session and its mirror are drawn');
close(out.paths.find(p => p.mirror).w, wAll[lib.dates.indexOf(out.paths.find(p => p.mirror).date)], 2e-5, 'a mirror carries its day\'s weight');

// 3. determinism and point in time: same inputs, same cloud; upto limits the days used
assert.deepEqual(M.cloud(lib, { upto: j, today, k: 48, price: 1.1, sigma: 0.004, nPaths: 20 }).paths,
  M.cloud(lib, { upto: j, today, k: 48, price: 1.1, sigma: 0.004, nPaths: 20 }).paths);
assert.ok(M.cloud(lib, { upto: 10, today, k: 48, price: 1.1, sigma: 0.004, nPaths: 20 }).paths.every(p => lib.dates.indexOf(p.date) < 10));

// 4. CRPS helpers: weighted CRPS of a point mass is |x - y|; quantile CRPS of a tight sample is near it
close(M.wcrps(Float64Array.from([2]), Float64Array.from([1]), 0.5), 1.5, 1e-12);
const qv = Array.from({ length: 99 }, () => 0);
close(M.crpsFromQuantiles(qv, 1), 1, 1e-9);
close(M.percentileOf([1, 2, 3], 2, [0.25, 0.5, 0.75]), 50, 1e-9);

// 5. live sessions from bars: London slots, BST, forming slot excluded, sigma from the previous 10 complete sessions only
const bars = [], t0 = Date.UTC(2026, 5, 1, 23, 0) / 1000;   // 2026-06-02 00:00 London (BST)
for (let d = 0; d < 16; d++) for (let s = 0; s < 88; s++) {
  const t = t0 + d * 86400 + s * 900, wdUtc = new Date((t + 3600) * 1000).getUTCDay();
  if (wdUtc === 0 || wdUtc === 6) continue;
  const p = 1 + 0.001 * Math.sin(d * 7 + s / 5);
  bars.push({ t, o: p, h: p * 1.0002, l: p * 0.9998, c: p });
}
const nowMs = (t0 + 15 * 86400 + 30 * 900 + 60) * 1000;       // day 15, 30 slots done (+1 min into slot 30)
const sess = M.sessionsFromBars(bars, nowMs);
const last = sess[sess.length - 1];
assert.equal(M.londonParts(t0 * 1000).mins, 0);
assert.equal(last.done, 30);
assert.equal(last.C.length, 30);
assert.ok(sess.slice(0, -1).every(s => s.done === 88));
const sg = M.sigmaFor(sess, last.date);
assert.ok(sg && sg.sigma > 0 && sg.sessions >= 10);
assert.equal(M.sigmaFor(sess, sess[5].date), null);

// 6. calendar tag
const ev = [{ country: 'US', event: 'CPI y/y', impact: 'High', time: Date.UTC(2026, 5, 10, 12, 30) }];
assert.equal(M.tagFor('EURUSD', '2026-06-10', ev), M.TAGS.us_t1);
assert.equal(M.tagFor('EURGBP', '2026-06-10', ev), M.TAGS.none);
assert.equal(M.tagFor('GOLD', '2026-06-11', ev), M.TAGS.none);
assert.equal(M.tagFor('EURGBP', '2026-06-10', [{ country: 'GB', event: 'GDP m/m', impact: 'high', time: Date.UTC(2026, 5, 10, 6) }]), M.TAGS.high);
assert.deepEqual(M.instCcys('NQ'), ['USD']);

// 7. the server-built library (libraryFromBars) matches common.py sessions_from_bars + build_library + live_export
{
  const B = fx.build, bars = B.bars.map(([t, o, h, l, c]) => ({ t, o, h, l, c }));
  const got = M.libraryFromBars(B.inst, bars, { before: B.before, source: 'test', nowMs: Date.UTC(2026, 11, 1), tagOf: d => B.tagDates[d] ?? 0 });
  const e = B.export;
  assert.deepEqual(got.dates, e.dates, 'same sessions kept (thin day dropped, clock change handled)');
  assert.deepEqual(got.tag, e.tag); assert.deepEqual(got.wd, e.wd);
  for (const k of ['sigma', 'volmom']) got[k].forEach((x, i) => assert.ok(Math.abs(x - e[k][i]) <= 1e-12 * Math.abs(e[k][i]), `${k}[${i}]`));
  for (const k of ['c', 'h', 'l']) {
    const a = M.decodeLibrary({ ...e, [k]: got[k] })[k.toUpperCase()], b = M.decodeLibrary(e)[k.toUpperCase()];
    let off = 0; a.forEach((x, i) => { const d = Math.abs(x - b[i]); assert.ok(d <= 0.0011, `${k}[${i}]`); if (d > 0) off++; });
    assert.ok(off <= 2, `${k}: ${off} values off by one unit (rounding ties only)`);
  }
}

// 8. the book: legs on the same dates keep their co-movement; the independent draw breaks it
{
  const today = { ...fx.cases[2].today }, base = { lib, upto: fx.upto, today, k: fx.cases[2].k, price: 1.1, sigma: 0.004, size: 1, stopPct: 0.5 };
  const nostop = { ...base, stop: null };
  const same = M.bookCloud([M.legOutcomes({ ...nostop, inst: 'A', side: 1 }), M.legOutcomes({ ...nostop, inst: 'B', side: 1 })], { minDates: 10, nInd: 20000, seed: 't' });
  assert.ok(same.ok); assert.ok(Math.abs(same.comovement - Math.SQRT2) < 0.15, `two copies of one leg: ${same.comovement} ~ sqrt 2`);
  assert.ok(Math.abs(same.q[0] + same.q[4]) < 0.02 * same.q[4], 'no stops: symmetric up to the log-to-percent curve');
  const hedge = M.bookCloud([M.legOutcomes({ ...nostop, inst: 'A', side: 1 }), M.legOutcomes({ ...nostop, inst: 'B', side: -1 })], { minDates: 10 });
  assert.ok(hedge.q.every(x => Math.abs(x) < 1e-12) && hedge.comovement < 0.01, 'long and short the same market cancel on every date');
  const tight = M.legOutcomes({ ...base, inst: 'A', side: 1, stop: 1.1 * Math.exp(-0.004 * 0.5) });
  const one = M.bookCloud([tight], { minDates: 10 });
  assert.ok(one.legs[0].pStop > 0 && Math.abs(one.pAnyStop - one.legs[0].pStop) < 1e-12 && one.pTwoStops === 0);
  assert.ok(one.q[0] >= M.legOutcomes({ ...nostop, inst: 'A', side: 1 }).R.reduce((a, b) => Math.min(a, b), 0) - 1e-12, 'a stop caps the loss');
  const gone = M.legOutcomes({ ...base, inst: 'A', side: 1, stop: 1.2 });
  assert.ok(gone.already && gone.R.every(x => x === 0), 'a trade already through its stop is out');
  assert.equal(M.bookCloud([gone, tight], { minDates: 10 }).legs[0].already, true);
  assert.equal(M.bookCloud([tight]).ok, false, 'too few shared dates is said, not drawn');
}

// 9. the chosen path: no lean leaves the cloud symmetric; a lean tilts it to exactly that share; the line is a real past session
{
  const t9 = { ...fx.cases[2].today }, base = { upto: j, today: t9, k: 48, price: 1.1, sigma: 0.004 };
  const c0 = M.chosenPath(lib, { ...base, pUp: 0.5 });
  close(c0.theta, 0, 0, 'no lean, no tilt'); close(c0.pUpCloud, 0.5, 1e-9, 'the mirrored cloud closes up half the time');
  assert.equal(c0.z.length, S - 48); assert.equal(c0.pts.length, S - 48); assert.ok(lib.dates.includes(c0.date), 'the line is a real past session');
  assert.ok(c0.runners.length > 0 && c0.runners.every(r => r.pts.length === S - 48));
  const c1 = M.chosenPath(lib, { ...base, pUp: 0.6 });
  assert.ok(c1.theta > 0); close(c1.pUpCloud, 0.6, 1e-6, 'tilted to the lean');
  assert.ok(Math.log(c1.closeTilted[2] / 1.1) >= Math.log(c0.closeTilted[2] / 1.1) - 1e-12, 'the tilted median does not fall');
  const c2 = M.chosenPath(lib, { ...base, pUp: 0.6 });
  assert.deepEqual(c2.z, c1.z, 'deterministic');
  // 2026-12-30: the line on the screen passes over a holiday and says which day the plain pick was; nothing else about the path set moves, and without skip nothing changes at all
  const c3 = M.chosenPath(lib, { ...base, pUp: 0.6, skip: dt => dt === c1.date });
  assert.notEqual(c3.date, c1.date); assert.equal(c3.passed, c1.date); assert.equal(c1.passed, undefined); assert.ok(c3.runners.every(r => r.date !== c1.date));
  assert.deepEqual([c3.theta, c3.pUpCloud, c3.closeTilted], [c1.theta, c1.pUpCloud, c1.closeTilted]);
  assert.equal(M.chosenPath(lib, { ...base, pUp: 0.6, skip: () => true }).date, c1.date, 'every day barred: the plain pick stands');
  const lean = M.leanFromOutlook({ horizons: { h1: { view: 'SHORT', prob: 0.6 }, h5: { view: 'NEUTRAL', prob: 0.5 } } }, 1);
  close(lean.pUp, 0.4, 1e-6, 'a 60% short is a 40% up'); assert.equal(lean.layers.length, 2);
  close(M.leanFromOutlook({ horizons: { h20: { view: 'LONG', prob: 0.6 } } }, 1).zDay ?? M.leanFromOutlook({ horizons: { h20: { view: 'LONG', prob: 0.6 } } }, 1).z, M.normInv(0.6) / Math.sqrt(20), 1e-12, 'a 20-day view is spread over 20 days');
  close(M.leanFromOutlook(null).pUp, 0.5, 1e-9, 'no outlook, no lean');
}

// ── bundleState: the state a bundle of futures stands in, from the library's TRUE highs and lows ──────────────────────
// (owner 2026-12-14: "keep it on how far, build the junction base rates"). The subtle part is the mirror: a mirrored
// path's high is its day's LOW negated, and getting that backwards silently reports the wrong bucket on half the tree.
{
  const SL = 88, N = 2;
  const C = new Float64Array(N * SL), H = new Float64Array(N * SL), L = new Float64Array(N * SL);
  // day 0 walks up 0.1 a slot with a +/-0.05 wick; day 1 is flat
  for (let s = 0; s < SL; s++) { C[s] = 0.1 * (s + 1); H[s] = C[s] + 0.05; L[s] = C[s] - 0.05; }
  const tl = { inst: 'T', slots: SL, slotMin: 15, n: N, C, H, L, dates: ['2026-01-01', '2026-01-02'] };
  const k = 2, price = 100, sigma = 0.01, base = C[k - 1];
  const up = { j: 0, mirror: false, pts: [] }, dn = { j: 0, mirror: true, pts: [] };

  const a = M.bundleState(tl, [up], [0], { k, s: 4, price, sigma });
  // slots 2..4: highs 0.35/0.45/0.55 over base 0.2 -> 0.35; lows 0.25/0.35/0.45 - 0.2 -> 0.05
  close(a.hi, price * Math.exp(sigma * 0.35), 1e-9, 'the running high is the library H, not the close');
  close(a.lo, price * Math.exp(sigma * 0.05), 1e-9, 'and the running low is the library L');
  close(a.px, price * Math.exp(sigma * (C[4] - base)), 1e-9, 'the price at the slot is the close');
  // the close sits a wick (0.05) below the high of a 0.30-wide range, so 5/6 of the way up, in price terms
  close(a.posFrac, 0.8331, 1e-3, 'a day walking up sits near the top of its own range, a wick below the high');

  const b = M.bundleState(tl, [dn], [0], { k, s: 4, price, sigma });
  // the mirror of the same day: its high is -(L) and its low is -(H), so the range is the SAME width, reflected
  // equal in LOG space, not in price: exp is convex, so the mirror sitting lower maps the same sigma-width to a slightly
  // smaller price width (0.2994 vs 0.3006 here). The state is read in ADR units of price, so this is the honest shape.
  close(Math.log(b.hi / b.lo), Math.log(a.hi / a.lo), 1e-12, 'a mirrored day has the same range width in log space');
  assert.ok(b.range < a.range, 'and a slightly smaller one in price, because it sits lower');
  close(b.hi, price * Math.exp(sigma * -0.05), 1e-9, 'the mirror high comes from the day\'s LOW negated');
  close(b.lo, price * Math.exp(sigma * -0.35), 1e-9, 'and the mirror low from its HIGH negated');
  close(b.posFrac, 1 - 0.8331, 2e-3, 'and its mirror sits the same distance up from the bottom');

  // the day already run is part of the session range and is a measurement, not a path
  const c = M.bundleState(tl, [up], [0], { k, s: 4, price, sigma, dayHi: price * 1.5, dayLo: price * 0.5 });
  close(c.hi, price * 1.5, 1e-9, 'the realised high stands if it is higher');
  close(c.lo, price * 0.5, 1e-9, 'and the realised low if it is lower');

  assert.equal(M.bundleState(tl, [up], [], { k, s: 4, price, sigma }), null, 'an empty bundle has no state');
  assert.equal(M.bundleState(tl, [{ mirror: false }], [0], { k, s: 4, price, sigma }), null, 'a path with no library row is skipped');
  assert.equal(M.bundleState(tl, [up], [0], { k, s: 1, price, sigma }), null, 'a slot before now has no state');
}

console.log(`multiverse core: ok (${fx.cases.length} parity cases with the Python reference)`);

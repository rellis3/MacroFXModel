// js/core/swings.js against the study's Python function (scripts/swing-retrace-m1/lib.py, strict) on a stored fixture, and the rules live use depends on.
import assert from 'node:assert/strict'; import fs from 'node:fs';
import { SIZES, newState, step, openLeg, swingsOf, dailySigmas, nyOffset, tradingDay } from './swings.js';

const F = JSON.parse(fs.readFileSync(new URL('./swings.fixture.json', import.meta.url), 'utf8'));
let total = 0;
for (const [sym, m] of Object.entries(F.markets)) {
  const k = 10 ** m.dec, fix = x => +(x / k).toFixed(m.dec); let t = m.t0, c = 0;
  const bars = m.c.map((dc, i) => { t += m.dt[i] * 900; c += dc; return { t, h: fix(c + m.up[i]), l: fix(c - m.dn[i]), c: fix(c) }; });
  let q = 0; const by = new Map(bars.map(b => { while (q + 1 < m.sigma.length && m.sigma[q + 1][0] <= b.t) q++; return [b.t, m.sigma[q][1]]; })), sg = x => by.get(x);
  const { swings } = swingsOf(bars, sg, F.sizes);
  F.sizes.forEach((z, i) => {
    assert.deepEqual(swings[i].map(w => [w.at, Math.round(w.price * k), w.side === 'high' ? 1 : -1]), m.swings[i], `${sym} size ${z}: same swings as Python`); total += swings[i].length;
    for (const w of swings[i]) assert.ok(w.knownAt > w.at, 'a swing is known only after it happened');
    // it could not have been known a bar earlier, and later bars never change it
    for (const w of swings[i].slice(-3)) { const n = bars.findIndex(b => b.t === w.knownAt), has = j => swingsOf(bars.slice(0, j), sg, [z]).swings[0].some(x => x.at === w.at && x.price === w.price); assert.ok(has(n + 1)); assert.ok(!has(n)); }
  });
  // a restart: saving the state as JSON half way gives the same swings
  let s = newState(0.5); const got = []; bars.forEach((b, i) => { if (i === bars.length >> 1) s = JSON.parse(JSON.stringify(s)); const w = step(s, b, sg(b.t)); if (w) got.push(w); });
  assert.deepEqual(got, swings[F.sizes.indexOf(0.5)], `${sym}: save and restore`);
  const leg = openLeg(s); assert.equal(leg.confirmed, false); assert.ok(leg.givenBack >= 0 && leg.givenBack <= 1, `${sym}: given back ${leg.givenBack}`);
}
assert.ok(total > 300, `enough swings compared (${total})`);

// the fault the study had: the threshold shrinks after the low, so the leg is confirmed late; it must end on the true low, not on the confirming bar
{ const s = newState(1), P = [[100, .05], [106, .05], [102, .05], [103.5, .05], [103, .02]], out = P.map(([p, g], i) => step(s, { t: i, h: p, l: p, c: p }, g)).filter(Boolean);
  assert.deepEqual(out.map(w => [w.side, w.price, w.at, w.knownAt]), [['high', 106, 1, 4]]); assert.deepEqual([openLeg(s).to, openLeg(s).toAt], [102, 2]); }
// no sigma yet: no swing
{ const s = newState(1); assert.equal(step(s, { t: 1, h: 2, l: 1, c: 1 }, null), null); assert.equal(openLeg(s), null); }

// New York clock changes (2026: 8 March 07:00 UTC, 1 November 06:00 UTC) and the 17:00 day roll
const u = x => Date.parse(x + 'Z') / 1000;
assert.deepEqual(['2026-03-08T06:59', '2026-03-08T07:00', '2026-11-01T05:59', '2026-11-01T06:00'].map(x => nyOffset(u(x)) / 3600), [5, 4, 4, 5]);
for (let x = u('2016-01-01T00:30'); x < u('2027-12-31T00:00'); x += 86400 * 9.25) { const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(x * 1000); assert.equal(new Date((x - nyOffset(x)) * 1000).getUTCHours(), h); }
assert.equal(tradingDay(u('2026-07-01T21:00')), tradingDay(u('2026-07-01T20:59')) + 1);

// sigma: the day's own close is never in it; a weekend stub inherits and adds nothing
{ const mon = tradingDay(u('2026-01-05T12:00')), days = []; for (let i = 0, p = 100; i < 60; i++) { const w = (mon + i + 4) % 7; if (w === 6) continue; p *= 1 + ((i * 37) % 11 - 5) / 1000; days.push({ day: mon + i, n: w === 0 ? 30 : 1400, close: p }); }
  const a = dailySigmas(days), last = days.at(-1).day, b = dailySigmas(days.map(d => d.day === last ? { ...d, close: d.close * 2 } : d)); assert.equal(a.get(last), b.get(last)); assert.ok(a.get(last) > 0); assert.equal(a.get(days[20].day), null);
  const real = dailySigmas(days.filter(d => d.n > 60)); for (const d of days) if (d.n > 60) assert.equal(a.get(d.day), real.get(d.day)); }
assert.deepEqual(SIZES, [...SIZES].sort((x, y) => x - y));
console.log(`swings: ${total} swings on ${Object.keys(F.markets).length} markets equal the study's`);

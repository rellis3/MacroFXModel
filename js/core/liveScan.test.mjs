// node js/core/liveScan.test.mjs: the live scan on synthetic bars.
import assert from 'node:assert/strict';
import * as L from './liveScan.js';
const DAY = 86400, D0 = Date.UTC(2026, 11, 23) / 1000; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
const day = (start, base, n = 288) => Array.from({ length: n }, (_, i) => { const m = base + 0.003 * Math.sin((i / 288) * Math.PI * 2), o = m + rnd() * 0.0002, c = m + rnd() * 0.0002; return { time: start + i * 300, open: o, close: c, high: Math.max(o, c) + 0.0001, low: Math.min(o, c) - 0.0001, volume: 10 }; });
const hist = []; for (let k = 15; k >= 1; k--) hist.push(...day(D0 - k * DAY, 1.1));
const h = L.history(hist, D0);
assert.equal(h.days, 15); assert.ok(h.adr > 0.005 && h.adr < 0.008); assert.ok(h.sigma > 0); assert.equal(h.prior.date, '2026-12-22');
assert.ok(h.prior.lo <= h.prior.val && h.prior.val <= h.prior.poc && h.prior.poc <= h.prior.vah && h.prior.vah <= h.prior.hi);
assert.ok(h.turns.length >= 2, 'the same high and low, day after day, are turning prices'); assert.ok(h.turns.every(t => t.tests >= 3));
// no lookahead: bars at or after the day start change nothing
assert.deepEqual(L.history([...hist, ...day(D0, 1.5)], D0), h);
assert.equal(L.history([], D0), null); assert.equal(L.history(hist.slice(-50), D0), null, 'a stub day is not a prior day');
// a stretched day: flat then a run up
const today = Array.from({ length: 120 }, (_, i) => { const c = 1.1 + (i > 90 ? (i - 90) * 0.00018 : 0); return { time: D0 + i * 300, open: c, close: c, high: c + 0.0001, low: c - 0.0001, volume: 10 }; });
const now = D0 + 120 * 300, m = L.scanMarket(h, today, now);
assert.ok(m.z > 2, `stretched: ${m.z}`); assert.ok(m.vwap < m.last); assert.equal(m.ema.side, 'above'); assert.equal(m.ema.cross.dir, 'up'); assert.ok(m.ema.cross.at <= now * 1000);
assert.ok(m.levels.every((l, i, a) => !i || Math.abs(l.dist) >= Math.abs(a[i - 1].dist)), 'nearest first'); assert.ok(m.levels.some(l => l.kind === 'pdh') && m.levels.some(l => l.kind === 'asiah'));
assert.ok(m.levels.filter(l => l.kind === 'turn').every(l => (l.label === 'resistance') === (l.price > m.last)));
assert.equal(L.scanMarket(h, today.slice(0, 3), now), null); assert.equal(L.scanMarket(null, today, now), null); assert.equal(L.scanMarket(h, [], now), null);
// a bar after `now` is never read
assert.deepEqual(L.scanMarket(h, [...today, { ...today.at(-1), time: now + 300, close: 9 }], now), m);
// the same clock on earlier days
assert.equal(h.clock.rng[20].length, 15); assert.ok(h.clock.rng[47][0] >= h.clock.rng[10][0], 'a range only grows'); assert.ok(L.usualHour(h, now) > 0); assert.equal(L.usualHour(null, now), null);
assert.deepEqual(m.rank.z, { more: 0, n: 15 }, 'no earlier day had been this far from VWAP by now'); assert.ok(L.scanMarket(h, day(D0, 1.1).slice(0, 120), now).rank.rng.more > 0);
const c = L.chartOf(h, today, now); assert.equal(c.bars.length, 120); assert.equal(c.bars[0].length, 6); assert.ok(c.emaSeries.length > 20); assert.equal(c.bars.at(-1)[5], m.vwap);
// the chance of being back at VWAP: only for a checked market, past 1 sigma, on fresh closed bars
assert.equal(m.back, null, 'no market named'); assert.equal(L.scanMarket(h, today, now, 'NQ').back, null, 'NQ missed the 3 point rule');
const g = L.scanMarket(h, today, now, 'GOLD').back; assert.ok(g[30] <= g[60] && g[60] <= g[120] && g[240] >= g[120] && g[240] < 1, JSON.stringify(g));
assert.equal(L.scanMarket(h, today, now + 3600, 'GOLD').back, null, 'a shut market');
assert.deepEqual(L.scanMarket(h, today.map((b, i) => (i === 119 ? { ...b, forming: true } : b)), now, 'GOLD').back, L.backAtVwap('GOLD', h, today.slice(0, 119), now, m.z), 'the unfinished bar is not used');
assert.deepEqual(L.closesAt([{ time: 0, close: 1 }, { time: 600, close: 2 }, { time: 900, close: 3 }], 900, 1000), [{ t: 0, c: 2 }], 'an unfinished 15 minutes is not a bar');
const s = L.shape([{ time: '2026-12-23T00:05:00Z', volume: 5, complete: false, mid: { o: '1', h: '2', l: '0.5', c: '1.5' } }, { time: '2026-12-23T00:00:00Z', volume: 3, complete: true, mid: { o: '1', h: '1', l: '1', c: '1' } }, { time: 'x' }]);
assert.equal(s.length, 2); assert.equal(s[1].forming, true); assert.equal(s[0].volume, 3);
console.log('live scan: ok');

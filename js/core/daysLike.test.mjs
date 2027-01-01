import test from 'node:test'; import assert from 'node:assert/strict';
import { build, daysOf, releaseDays, compare, dayOf, coreStore, testedToday, MIN_N, BACK } from './daysLike.js';
const DAY = 86400, start = Date.UTC(2022, 0, 2, 22) / 1000;
// 900 weekdays; days with a release are twice the size, nothing else matters
const iso = i => dayOf(start + i * DAY), wk = i => ![0, 6].includes(new Date(`${iso(i)}T12:00:00Z`).getUTCDay());
const idx = Array.from({ length: 1260 }, (_, i) => i).filter(wk), rel = i => i % 5 === 1;
const wob = i => 1 + 0.2 * Math.sin(i * 12.9898), bars = idx.map((i, k) => { const w = 0.005 * wob(i) * (rel(i) ? 2 : 1); return { time: start + i * DAY, open: 1, high: 1 + w, low: 1 - w, close: k % 2 ? 1.001 : 0.999 }; });
const store = idx.flatMap(i => [{ country: 'US', event: rel(i) ? 'CPI m/m' : 'Retail Sales m/m', impact: 'high', ms: Date.parse(`${iso(i)}T13:30:00Z`) }]);
const vix = Object.fromEntries(idx.map(i => [iso(i), i % 40 < 20 ? 14 : 18])), today = iso(idx.at(-1));
const run = o => build({ market: 'GOLD', bars, vix, store, ccys: ['USD'], today, todayEvents: [{ ccy: 'USD', event: 'CPI m/m', impact: 'high', ms: Date.parse(`${today}T13:30:00Z`) }], ...o });

test('a real difference is found with its sample size, and a condition that does nothing is called the same', () => {
  const d = run(); assert.equal(d.ok, true); const by = Object.fromEntries(d.each.map(e => [e.key, e]));
  assert.equal(by.rel.value, true); assert.equal(by.rel.word, 'bigger'); assert.ok(by.rel.pct > 60 && by.rel.lo > 0, JSON.stringify(by.rel)); assert.equal(by.vix.word, 'same', JSON.stringify(by.vix));
  assert.ok(d.together.n >= MIN_N); assert.deepEqual(run(), d, 'the same data gives the same answer');
});
test('nothing from the day itself is used: changing today, or the closing VIX of a day, never changes that day\'s own conditions', () => {
  const big = releaseDays(store, ['USD']), a = daysOf({ bars, vix, big, today }), wild = bars.map((b, i) => (i === bars.length - 1 ? { ...b, high: 9, low: 0.1 } : b));
  assert.deepEqual(daysOf({ bars: wild, vix, big, today }), a, 'today\'s own bar is not read');
  const x = a.rows[100], v2 = { ...vix, [x.day]: 80 }, y = daysOf({ bars, vix: v2, big, today }).rows[100]; assert.equal(y.vix, x.vix); assert.equal(a.rows[0].day, dayOf(bars[BACK].time));
});
test('a month the store does not cover is unknown, never "no release"', () => {
  const hole = store.filter(r => { const m = new Date(r.ms).toISOString().slice(0, 7); return m < '2023-03' || m > '2023-08'; }), f = releaseDays(hole, ['USD']);
  assert.equal(f('2023-05-10'), null); assert.equal(typeof f('2024-01-10'), 'boolean'); assert.equal(releaseDays(hole, ['USD', 'JPY'])('2024-01-10'), null);
});
test('a tested condition shows only while it is on, only where it applies, and never a fragile one', () => {
  const e = [{ id: 'forecast-miss-month-end-fx', active: true, grade: 'ROBUST' }, { id: 'nq-down-week', active: true, grade: 'FRAGILE' }, { id: 'vix-inversion', active: false, grade: 'PLAUSIBLE' }];
  assert.match(testedToday('EURUSD', e)[0].text, /first two sessions of a month/); assert.deepEqual(testedToday('GOLD', e), []); assert.deepEqual(testedToday('NQ', e), []); assert.equal(testedToday('EURUSD', e).length, 1);
});
test('too few days says so, conditions are dropped by name, and a group that is everything has no comparison', () => {
  const rows = Array.from({ length: 300 }, (_, i) => ({ day: iso(i), r: 1, up: i % 2 === 0 }));
  assert.equal(compare(rows.slice(0, 10), rows).word, 'few'); assert.equal(compare(rows, rows).word, 'nocomp'); assert.equal(compare([], rows).word, 'none');
  assert.equal(build({ market: 'X', bars: bars.slice(0, 50), vix, store, today }).ok, false);
  const e = coreStore(run(), { now: 0 }); assert.equal(e.dataset, 'days-like'); assert.equal(e.data.market, 'GOLD'); assert.equal(coreStore({ ok: false, market: 'X', why: 'none' }, { now: 0 }).ok, false);
});

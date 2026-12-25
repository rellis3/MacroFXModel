import test from 'node:test';
import assert from 'node:assert/strict';
import { walkModel, renderWalk } from './optionsView.js';

const series = (dates, px) => dates.map((d, i) => [d, px + i]);
const base = dates => ({ series: series(dates, 4100), state: { date: '2026-11-09', close: 4141, sigmaDailyPct: 1 }, expiries: [], bands: [] });
const D = ['2026-10-30', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];

test('the price line runs on to the now dot when the series ends before today (a weekend gap)', () => {
  const m = walkModel(base(D), { points: [] });
  assert.equal(m.ser.at(-1)[0], '2026-11-09');
  assert.equal(m.ser.at(-1)[1], 4141);
  assert.equal(m.ser.length, D.length + 1);
  assert.equal(m.serT.at(-1), m.tNow, 'the last point of the line is the now dot');
});

test('when the series already ends today, its last point follows the live price instead of adding a second point', () => {
  const sm = base([...D, '2026-11-09']); sm.series.at(-1)[1] = 4100;
  const m = walkModel(sm, { points: [] });
  assert.equal(m.ser.length, D.length + 1);
  assert.equal(m.ser.at(-1)[1], 4141);
});

test('the source series is not changed, and the drawn line ends exactly at the now dot', () => {
  const sm = base(D); const before = JSON.stringify(sm.series);
  const m = walkModel(sm, { points: [] });
  assert.equal(JSON.stringify(sm.series), before);
  const r = renderWalk(m);
  const hist = /<path d="(M[^"]+)" fill="none" stroke="var\(--pur2\)" stroke-width="2"\/>/.exec(r.svg);
  assert.ok(hist, 'the price line is drawn');
  const lastPt = hist[1].split('L').at(-1).split(',').map(Number);
  assert.ok(Math.abs(lastPt[0] - r.X(m.tNow)) < 0.2 && Math.abs(lastPt[1] - r.Y(4141)) < 0.2, `the line ends at the now dot, got ${lastPt}`);
});

// ── each expiry on its own, from today's price (2026-12-25) ──
import { expiryMarks, placeExpiries, freshExpiries, priceTag } from './optionsView.js';
const lad = ks => ks.map(k => [k, 100, 100, 0, 0]);
test('one expiry never moves the next, and equal contracts at every strike give the grey tick itself', () => {
  const near = { expiry: '2026-11-20', dte: 11, totalOI: 2000, ladder: lad([4300, 4310]) }, far = { expiry: '2026-12-29', dte: 50, totalOI: 3000, ladder: lad([3900, 4000, 4100, 4200, 4300]) };
  const o = { close: 4100, anchor: 'gammaCentre', includeThin: true, vol: 0.01, date: '2026-11-09', maxDte: 200 }, a = expiryMarks([near, far], o), b = expiryMarks([far], o);
  assert.equal(a.points[1].px, b.points[0].px); assert.ok(Math.abs(b.points[0].even - b.points[0].px) < 1e-9); assert.equal(a.points[1].strength, 0.6);
});
test('gold: a far expiry is placed with its own future\'s gap; an older capture is left as it is', () => {
  const entry = { savedAtMs: Date.parse('2026-12-24T06:45:00Z'), expiryBasis: { ok: true, stored: 15, cols: [{ code: 'OGF7', basis: 15 }, { code: 'OGZ7', basis: 173 }] } };
  const e = (code, date = '2026-12-24') => ({ code, date, expiry: '2027-01-01', maxPain: 3900, centrePx: 3900, zones: [{ px: 3900 }], ladder: [[3900, 1, 1]] });
  const r = placeExpiries({ ok: true, expiries: [e('OGF7'), e('OGZ7'), e('OGZ7', '2026-12-14')] }, entry);
  assert.deepEqual(r.expiries.map(x => x.maxPain), [3900, 3742, 3900]); assert.equal(r.expiries[1].ladder[0][0], 3742); assert.equal(r.placed, 1);
  assert.equal(placeExpiries({ ok: true, expiries: [] }, { ...entry, expiryBasis: { ok: false } }).placed, undefined);
});
test('a book the captures dropped is left out and named; a shut market is not live', () => {
  const now = Date.parse('2026-12-25T12:00:00Z'), f = freshExpiries({ ok: true, oanda: 'EUR_USD', expiries: [{ code: 'X', date: '2026-12-14', expiry: '2026-12-29' }, { code: 'Y', date: '2026-12-24', expiry: '2026-12-30' }] }, { now });
  assert.equal(f.expiries.length, 1); assert.match(f.old[0], /29 Dec \(last captured 14 Dec\)/);
  assert.match(priceTag({ livePrice: { at: '2026-12-24T18:00:00Z' } }, { live: true }, now), /Last price \(24 Dec/); assert.equal(priceTag({ livePrice: { at: '2026-12-25T11:50:00Z' } }, { live: true }, now), 'Live');
});

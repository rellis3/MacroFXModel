// The desk's swing track (js/deskSwingTrack.js): hold the midnight call while it keeps its side, close when it changes.
//   node --test js/deskSwingTrack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { decisionTimes, callsAt, priceAt, replay, summarise, byInstrument, londonMs } from './deskSwingTrack.js';
import { SLOTS, DAY_SLOTS, scoreUpdates } from './deskUpdate.js';

const H = 36e5;
const iso = ms => new Date(ms).toISOString();
const card = (rating, u = 1) => ({ rating, size: 1, levels: { open: 100, up: { p50: 100 + u, p75: 100 + 2 * u }, down: { p50: 100 - u, p75: 100 - 2 * u } } });
const book = (date, instruments, hh = 7, mm = 40) => ({ date, finishedAt: iso(londonMs(date, hh, mm)), instruments });
// hourly bars from Mon 2026-11-30 00:00 London to Sat 12-05, price = 100 + step per hour, spread 0.02
const hourly = (from, hours, f) => Array.from({ length: hours }, (_, i) => { const t = londonMs(from, 0) + i * H, p = f(i); return { t, o: p, c: p, sp: 0.02 }; });

test('decisions are trading midnights: Tuesday to Friday, and Monday (on Friday\'s call); never Saturday or Sunday', () => {
  const t = decisionTimes('2026-11-27', '2026-12-04');   // Fri .. Fri
  assert.deepEqual(t.map(x => x.date), ['2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
  assert.equal(iso(t[1].ms), '2026-11-30T00:00:00.000Z');   // London midnight in winter = UTC midnight
  assert.equal(iso(decisionTimes('2026-07-01', '2026-07-01')[0].ms), '2026-06-30T23:00:00.000Z');   // summer: 23:00 UTC
});

test('the call at midnight: the latest book written before it, with only the updates written before it (evening included)', () => {
  const books = [book('2026-12-01', { EURUSD: card('LONG'), GOLD: card('SHORT') }), book('2026-12-02', { EURUSD: card('SHORT'), GOLD: card('SHORT') })];
  const updates = { '2026-12-01': { slots: {
    london: { at: iso(londonMs('2026-12-01', 8, 6)), changes: [{ instrument: 'GOLD', to: 'FLAT' }] },
    evening: { at: iso(londonMs('2026-12-01', 22, 16)), changes: [{ instrument: 'EURUSD', to: 'STRONG_LONG' }] } } } };
  const c = callsAt(books, updates, londonMs('2026-12-02', 0));
  assert.equal(c.date, '2026-12-01');
  assert.deepEqual(c.cards, { EURUSD: 'STRONG_LONG', GOLD: 'FLAT' });
  assert.deepEqual(c.from, { EURUSD: 'evening', GOLD: 'london' });
  // an evening update saved after midnight does not count for that midnight
  const late = { '2026-12-01': { slots: { evening: { at: iso(londonMs('2026-12-02', 0, 10)), changes: [{ instrument: 'EURUSD', to: 'SHORT' }] } } } };
  assert.equal(callsAt(books, late, londonMs('2026-12-02', 0)).cards.EURUSD, 'LONG');
  // the next midnight reads the next day's book
  assert.equal(callsAt(books, updates, londonMs('2026-12-03', 0)).cards.EURUSD, 'SHORT');
  assert.equal(callsAt(books, updates, londonMs('2026-11-30', 0)), null);
  // a book re-run after an update: that update belonged to the earlier copy and does not apply
  const rerun = [book('2026-12-01', { EURUSD: card('LONG'), GOLD: card('SHORT') }, 15, 0)];
  assert.deepEqual(callsAt(rerun, updates, londonMs('2026-12-02', 0)).cards, { EURUSD: 'STRONG_LONG', GOLD: 'SHORT' });
});

test('price at an instant: the open of the first bar at or after it, up to 12 h later (a shut market fills at its next open)', () => {
  const bars = [{ t: 0, o: 1, c: 1 }, { t: 5 * H, o: 2, c: 2, sp: 0.1 }];
  assert.deepEqual(priceAt(bars, 1), { px: 2, sp: 0.1, t: 5 * H });
  assert.equal(priceAt(bars, 6 * H), null);
  assert.equal(priceAt(bars, -13 * H), null);
  assert.equal(priceAt([], 0), null);
});

test('replay: open on a side, hold while the side stays (LONG -> STRONG_LONG), close on FLAT, close and reverse on a flip', () => {
  const books = [
    book('2026-11-30', { EURUSD: card('LONG', 0.5), GOLD: card('SHORT', 2) }),
    book('2026-12-01', { EURUSD: card('STRONG_LONG', 0.5), GOLD: card('FLAT', 2) }),
    book('2026-12-02', { EURUSD: card('SHORT', 0.5), GOLD: card('FLAT', 2) }),
    book('2026-12-03', { EURUSD: card('SHORT', 0.5), GOLD: card('FLAT', 2) }),
  ];
  const bars = { EURUSD: hourly('2026-11-30', 24 * 5, i => 100 + i / 24), GOLD: hourly('2026-11-30', 24 * 5, i => 200 - i / 24) };
  const times = decisionTimes('2026-11-30', '2026-12-04');
  const r = replay({ books, bars, times, nowMs: londonMs('2026-12-04', 12) });
  // Mon 00:00 has no book yet; Tue 00:00 opens EURUSD long (100+1) and GOLD short (199)
  const eu = r.trades.filter(t => t.instrument === 'EURUSD'), au = r.trades.filter(t => t.instrument === 'GOLD');
  assert.equal(au.length, 1); assert.equal(au[0].dir, -1); assert.equal(au[0].exit.cause, 'went flat');
  assert.equal(au[0].entry.date, '2026-12-01'); assert.equal(au[0].exit.ms, londonMs('2026-12-02', 0));
  assert.equal(au[0].pct > 0, true, 'gold fell, the short made money');
  assert.equal(au[0].u, 0.5, 'one day of 1.0 move over a unit of 2');
  assert.equal(eu.length, 1, 'the STRONG_LONG upgrade held the same trade');
  assert.deepEqual([eu[0].dir, eu[0].exit.cause, eu[0].entry.date, eu[0].exit.ms], [1, 'flipped', '2026-12-01', londonMs('2026-12-03', 0)]);
  assert.equal(eu[0].days, 2); assert.equal(eu[0].u, 4, '2.0 over a unit of 0.5');
  assert.equal(eu[0].uNet, 3.96, 'half the spread at each end: 0.02 / 0.5');
  // the reverse short is still open and marked at the last bar
  assert.equal(r.open.length, 1); assert.deepEqual([r.open[0].instrument, r.open[0].dir, r.open[0].exit], ['EURUSD', -1, null]);
  assert.ok(r.open[0].pct < 0);
  const s = summarise(r.trades);
  assert.deepEqual([s.n, s.wins, s.hit], [2, 2, 1]);
  assert.equal(byInstrument(r.trades, r.open).EURUSD.open, 1);
});

test('Monday acts on Friday\'s last call, the evening update included', () => {
  const books = [book('2026-11-27', { EURUSD: card('LONG') })];
  const updates = { '2026-11-27': { slots: { evening: { at: iso(londonMs('2026-11-27', 22, 15)), changes: [{ instrument: 'EURUSD', to: 'SHORT' }] } } } };
  const bars = { EURUSD: hourly('2026-11-30', 30, () => 100) };
  const r = replay({ books, updates, bars, times: decisionTimes('2026-11-28', '2026-11-30'), nowMs: londonMs('2026-11-30', 12) });
  assert.equal(r.open.length, 1); assert.deepEqual([r.open[0].dir, r.open[0].entry.from, r.open[0].entry.date], [-1, 'evening', '2026-11-30']);
});

test('a market with no price is a gap, retried at the next midnight; nothing is invented', () => {
  const books = [book('2026-11-30', { EURUSD: card('LONG') })];
  const r = replay({ books, bars: {}, times: decisionTimes('2026-12-01', '2026-12-02'), nowMs: londonMs('2026-12-02', 12) });
  assert.equal(r.trades.length + r.open.length, 0);
  assert.deepEqual(r.gaps.map(g => g.date), ['2026-12-01', '2026-12-02']);
});

test('the evening slot exists, sits after the scored day, and is not in the 21:00 update score', () => {
  assert.deepEqual([SLOTS.evening.hh, SLOTS.evening.mm], [22, 15]);
  assert.deepEqual(DAY_SLOTS, ['london', 'ny']);
  const run = { head: { book: { instruments: { EURUSD: card('LONG') } } } };
  const s = scoreUpdates(run, { slots: { evening: { at: iso(londonMs('2026-12-01', 22, 15)), changes: [{ instrument: 'EURUSD', to: 'SHORT' }] } } }, {}, '2026-12-01');
  assert.deepEqual(s.slots, {});
});

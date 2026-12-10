// Tests for js/deskUpdate.js (synthetic bars only).   node js/deskUpdate.test.mjs
import assert from 'node:assert/strict';
import { slotMs, marketSince, marketText, liveView, scoreUpdates, releaseSlotDue, releaseText, orderedSlots, isBigRelease, pricedAtMeeting } from './deskUpdate.js';
import { londonMs } from './deskScore.js';
import { validateSessionUpdate } from './deskSchemas.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const L = { open: 100, up: { p50: 101, p75: 102, p90: 103 }, down: { p50: 99, p75: 98, p90: 97 } };
const D = '2026-11-04';
// one bar a minute from 00:00 London, price a straight line a -> b over `mins` minutes
const path = (a, b, mins = 1260) => { const s = londonMs(D, 0) / 1000; return Array.from({ length: mins }, (_, i) => { const p = a + (b - a) * i / (mins - 1); return { time: s + i * 60, open: p, high: p + 0.05, low: p - 0.05, close: p }; }); };
const book = { instruments: { EURUSD: { rating: 'SHORT', size: 1, levels: L }, GOLD: { rating: 'LONG', size: 0.5, levels: L }, NQ: { rating: 'FLAT', size: 0, levels: L } } };

t('slots sit at 08:05 and 14:35 London', () => {
  assert.equal(new Date(slotMs(D, 'london')).toISOString(), '2026-11-04T08:05:00.000Z');
  assert.equal(new Date(slotMs(D, 'ny')).toISOString(), '2026-11-04T14:35:00.000Z');
});

t('market since the open: now, since 08:00, range and the lines touched, in u', () => {
  const m = marketSince(book.instruments, { EURUSD: path(100, 97.5), GOLD: path(100, 100.4) }, D, londonMs(D, 14, 35));
  assert.deepEqual(m.EURUSD, { nowU: -1.74, since8U: -0.78, highU: 0.05, lowU: -1.79, touched: ['down p50'] });   // 98.26 at 14:35: past p50 (99), short of p75 (98)
  assert.deepEqual(m.GOLD.touched, []);
  assert.equal(m.NQ, undefined, 'no bars, no row');
  assert.match(marketText(m, liveView(book, null)), /EURUSD: book SHORT size 1 · now -1\.\d+ u from the open/);
});

t('an update keeps only real, reasoned changes; the live view applies them, later slots winning; the book is untouched', () => {
  const view0 = liveView(book, null);
  const v = validateSessionUpdate({ headline: 'Short EUR done', changes: [{ instrument: 'EURUSD', to: 'SHORT', size: 0.4, why: 'p75 reached' }, { instrument: 'GOLD', to: 'LONG', why: 'same' }, { instrument: 'NQ', to: 'SHORT', why: '' }, { instrument: 'XYZ', to: 'LONG', why: 'x' }] }, view0);
  assert.deepEqual(v.value.changes, [{ instrument: 'EURUSD', to: 'SHORT', size: 0.4, why: 'p75 reached' }]);
  assert.equal(v.notes.length, 3);
  const ups = { slots: { london: { changes: v.value.changes }, ny: { changes: [{ instrument: 'EURUSD', to: 'FLAT', size: 0, why: 'gate cleared' }] } } };
  const live = liveView(book, ups);
  assert.deepEqual([live.EURUSD.rating, live.EURUSD.size, live.EURUSD.from, live.EURUSD.was], ['FLAT', 0, 'ny', 'SHORT']);
  assert.equal(book.instruments.EURUSD.rating, 'SHORT'); assert.equal(book.instruments.EURUSD.size, 1);
});

t('evening: each change scored from its update to 21:00, size-weighted, new view minus old', () => {
  const run = { head: { book } };
  // EURUSD falls 2 u from 14:35 to 21:00 London; a NY flip SHORT -> FLAT gives up that move
  const bars = { EURUSD: path(100, 98) };
  const s = scoreUpdates(run, { slots: { ny: { at: new Date(londonMs(D, 14, 35)).toISOString(), changes: [{ instrument: 'EURUSD', to: 'FLAT', size: 0, why: 'x' }] } } }, bars, D);
  const r = s.slots.ny.changes[0];
  assert.ok(r.Rold > 0.5 && r.Rnew === 0 && r.delta < 0);
  assert.equal(s.slots.ny.hurt, 1); assert.match(s.label, /descriptive/);
  const s2 = scoreUpdates(run, { slots: { london: { changes: [{ instrument: 'GOLD', to: 'SHORT', why: 'x' }] } } }, {}, D);
  assert.equal(s2.slots.london.changes[0].missing, 'no bars');
});

t('release slots: a big print opens one 25-90 min later; not covered by a fixed slot, not before the book, at most three, tried once', () => {
  const d = '2026-12-09', fomc = londonMs(d, 19), book = londonMs(d, 7);
  const row = (ms, ccy, country, event, actual = '1') => ({ ms, ccy, country, event, surprise: { actual } });
  const log = [row(fomc, 'USD', 'US', 'Federal Funds Rate', '4.25%'), row(fomc, 'USD', 'US', 'FOMC Statement'), row(londonMs(d, 10), 'GBP', 'GB', 'Claimant Count Change')];
  assert.equal(isBigRelease(log[0]), true); assert.equal(isBigRelease(log[2]), false);
  const due = releaseSlotDue({ log, date: d, now: fomc + 30 * 60e3, updates: {}, bookAt: book });
  assert.equal(due.slot, `release-${fomc}`); assert.equal(due.label, 'After the Fed decision');
  assert.equal(releaseSlotDue({ log, date: d, now: fomc + 10 * 60e3, updates: {}, bookAt: book }), null);              // too early
  assert.equal(releaseSlotDue({ log, date: d, now: fomc + 120 * 60e3, updates: {}, bookAt: book }), null);             // window passed
  assert.equal(releaseSlotDue({ log, date: d, now: fomc + 30 * 60e3, updates: { tries: { [due.slot]: 1 } }, bookAt: book }), null);   // tried once
  assert.equal(releaseSlotDue({ log, date: d, now: fomc + 30 * 60e3, updates: {}, bookAt: fomc + 60e3 }), null);       // book written after it
  const cap = { tries: { 'release-1': 1, 'release-2': 1, 'release-3': 1 } };
  assert.equal(releaseSlotDue({ log, date: d, now: fomc + 30 * 60e3, updates: cap, bookAt: book }), null);              // three a day
  const cpi = londonMs(d, 13, 30), lg = [row(cpi, 'USD', 'US', 'CPI m/m', '0.3%')];
  assert.equal(releaseSlotDue({ log: lg, date: d, now: cpi + 30 * 60e3, updates: {}, bookAt: book }), null);           // the 14:35 New York slot reads it
});

t('release text: print, consensus, size, what the morning priced and the first half hour against usual', () => {
  const ms = londonMs('2026-12-09', 19);
  const rows = [{ ms, ccy: 'USD', country: 'US', event: 'Federal Funds Rate', surprise: { actual: '4.25%', estimate: '4.25%', size: 'in line', direction: 'in line', z: 0 },
    markets: [{ label: 'EUR/USD', unit: '%', m30: -0.31, usual30: 0.1 }, { label: 'Gold', unit: '%', m30: -1.8, usual30: 0.3 }] }];
  const txt = releaseText(rows, { USD: { stepBp: 23, probMove: 0.92 } });
  assert.match(txt, /^19:00 London: US Federal Funds Rate: 4\.25% against 4\.25% expected \(in line, \+?0 z/);
  assert.match(txt, /Priced this morning: \+23bp at this meeting \(92% chance of a 25bp move\)/);
  assert.match(txt, /EUR\/USD -0\.31% \(3\.1x its usual half hour\), Gold -1\.8% \(6\.0x/);
  assert.match(releaseText([]), /no tracked release/);
  assert.deepEqual(pricedAtMeeting({ banks: { USD: { path: { meetings: [{ date: '2026-12-09', stepBp: 23, probMove: 0.92 }] } } } }, 'USD', '2026-12-09'), { stepBp: 23, probMove: 0.92 });
});

t('slots in time order: a release slot between the fixed ones applies in its place in the live view', () => {
  const d = '2026-12-09', rel = `release-${londonMs(d, 19)}`;
  const ups = { date: d, slots: { evening: { at: new Date(londonMs(d, 22, 15)).toISOString(), changes: [{ instrument: 'EURUSD', to: 'FLAT', size: 0 }] },
    [rel]: { at: new Date(londonMs(d, 19, 30)).toISOString(), changes: [{ instrument: 'EURUSD', to: 'LONG', size: 1 }] } } };
  assert.deepEqual(orderedSlots(ups, d).map(x => x[0]), [rel, 'evening']);
  assert.equal(liveView(book, ups).EURUSD.rating, 'FLAT');
  assert.equal(liveView(book, { date: d, slots: { [rel]: ups.slots[rel] } }).EURUSD.from, rel);
});

console.log(`deskUpdate: ${n} tests passed`);

import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYERS, LAYER_IDS, LAYERS_KEY, loadLayers, saveLayers, ccysOf, ccyOfEvent, barStep, snapBar, releaseMarkers, sessionMarkers, touchMarkers, mergeMarkers, eventLines } from './kchartEvents.js';

const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const rowsFrom = (t0, n, step) => Array.from({ length: n }, (_, i) => ({ time: t0 + i * step, open: 1, high: 1, low: 1, close: 1 }));
const T = Date.UTC(2026, 11, 16, 7, 0) / 1000;      // Wed 16 Dec 2026, 07:00 London (GMT)

test('layers: each has a switch and a title; the choice is remembered, defaults fill the rest, a bad store never throws', () => {
  assert.equal(new Set(LAYER_IDS).size, LAYERS.length);
  for (const l of LAYERS) assert.ok(l.label && l.title.length > 20 && typeof l.on === 'boolean', l.id);
  const st = mem(); assert.deepEqual(loadLayers(st), Object.fromEntries(LAYERS.map(l => [l.id, l.on])));
  assert.equal(saveLayers(st, { ...loadLayers(st), walls: true, releases: false }), true);
  assert.equal(loadLayers(st).walls, true); assert.equal(loadLayers(st).releases, false); assert.equal(loadLayers(st).sessions, true);
  st.m.set(LAYERS_KEY, '{bad'); assert.equal(loadLayers(st).releases, true);
  const blocked = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(loadLayers(blocked).sessions, true); assert.equal(saveLayers(blocked, {}), false); assert.equal(loadLayers(null).touches, false);
});
test('which releases belong to a market: both legs of a pair, an index\'s home currency, the dollar otherwise', () => {
  assert.deepEqual(ccysOf('EURUSD'), ['EUR', 'USD']); assert.deepEqual(ccysOf('gbpjpy'), ['GBP', 'JPY']);
  assert.deepEqual(ccysOf('NQ'), ['USD']); assert.deepEqual(ccysOf('GOLD'), ['USD']); assert.deepEqual(ccysOf('DE30'), ['EUR']); assert.deepEqual(ccysOf('UK100'), ['GBP']); assert.deepEqual(ccysOf('BTCUSD'), ['USD']);
  assert.equal(ccyOfEvent({ country: 'US' }), 'USD'); assert.equal(ccyOfEvent({ country: 'EU' }), 'EUR'); assert.equal(ccyOfEvent({ country: 'gb' }), 'GBP'); assert.equal(ccyOfEvent({ ccy: 'JPY', country: 'US' }), 'JPY'); assert.equal(ccyOfEvent({ country: 'ZZ' }), null);
});
test('a moment snaps to the candle it falls in, and to nothing outside the candles on screen', () => {
  const rows = rowsFrom(T, 10, 900);
  assert.equal(barStep(rows), 900); assert.equal(barStep([]), 0);
  assert.equal(snapBar(rows, T), T); assert.equal(snapBar(rows, T + 899), T); assert.equal(snapBar(rows, T + 900), T + 900);
  assert.equal(snapBar(rows, T - 1), null); assert.equal(snapBar(rows, T + 10 * 900), null); assert.equal(snapBar([], T), null); assert.equal(snapBar(rows, NaN), null);
});
test('release markers: high impact only, this market\'s currencies only, one per candle', () => {
  const rows = rowsFrom(T, 40, 900), at = m => (T + m * 60) * 1000;
  const ev = [{ country: 'US', event: 'CPI m/m', impact: 'high', ms: at(390) }, { country: 'US', event: 'Core CPI m/m', impact: 'high', ms: at(391) }, { country: 'US', event: 'Crude inventories', impact: 'medium', ms: at(400) },
    { country: 'GB', event: 'GDP m/m', impact: 'high', ms: at(0) }, { country: 'EU', event: 'ECB rate decision', impact: 'High', ms: at(375) }, { country: 'US', event: 'NFP', impact: 'high', ms: at(99999) }, { country: 'US', event: 'bad', impact: 'high' }];
  const eu = releaseMarkers(ev, 'EURUSD', rows, 'gold');
  assert.deepEqual(eu.map(m => m.text), ['EUR ECB rate decision', 'USD CPI m/m +1']);
  assert.ok(eu.every(m => m.color === 'gold' && m.position === 'aboveBar' && m.layer === 'releases'));
  assert.deepEqual(releaseMarkers(ev, 'GBPJPY', rows).map(m => m.text), ['GBP GDP m/m']);
  assert.deepEqual(releaseMarkers(null, 'NQ', rows), []); assert.deepEqual(releaseMarkers(ev, 'NQ', []), []);
});
test('session markers: London 08:00 and New York 09:30 in each city\'s own clock; none on candles longer than an hour', () => {
  const m15 = sessionMarkers(rowsFrom(T, 4 * 24, 900));                 // 07:00 London for 24 hours
  assert.deepEqual(m15.map(m => m.text), ['London', 'New York']);
  assert.equal(m15[0].time, T + 3600); assert.equal(m15[1].time, T + 7.5 * 3600);      // 08:00 London; 09:30 New York = 14:30 London in winter
  assert.deepEqual(sessionMarkers(rowsFrom(T, 24, 3600)).map(m => [m.text, (m.time - T) / 3600]), [['London', 1], ['New York', 7]]);   // hourly: New York on its 09:00 bar
  assert.deepEqual(sessionMarkers(rowsFrom(T, 10, 14400)), []); assert.deepEqual(sessionMarkers([]), []);
  // the week in March when the US has moved its clocks and the UK has not: New York 09:30 is 13:30 London
  const mar = Date.UTC(2026, 2, 11, 7, 0) / 1000;
  assert.equal(sessionMarkers(rowsFrom(mar, 4 * 12, 900)).find(m => m.text === 'New York').time, mar + 6.5 * 3600);
});
test('line reached: the first bar whose high reaches a high line or whose low reaches a low line; lines not reached get nothing', () => {
  const rows = rowsFrom(T, 20, 900), b = (i, h, l) => [(T + i * 900) * 1000, 1, h, l, 1];
  const day = [b(0, 1.001, 0.999), b(1, 1.004, 0.999), b(2, 1.006, 0.998), b(3, 1.002, 0.994)];
  const lines = [{ id: 'ql:oh_p50', price: 1.003 }, { id: 'ql:oh_p75', price: 1.006 }, { id: 'ql:oh_p90', price: 1.02 }, { id: 'ql:ol_p50', price: 0.995 }, { id: 'ql:cup_p50', price: 1.001 }, { id: 'sess:hi', price: 1.006 }];
  const m = touchMarkers(lines, day, rows, { touch: 'c' });
  assert.deepEqual(m.map(x => [x.text, (x.time - T) / 900, x.position]), [['high p50 reached', 1, 'aboveBar'], ['high p75 reached', 2, 'aboveBar'], ['low p50 reached', 3, 'belowBar']]);
  assert.deepEqual(touchMarkers(null, day, rows), []); assert.deepEqual(touchMarkers(lines, [], rows), []);
});
test('merged markers are oldest first with one text per candle and side, and carry no extra fields', () => {
  const out = mergeMarkers([{ time: 20, position: 'aboveBar', text: 'b', layer: 'x', shape: 'circle', color: 'c' }, { time: 10, position: 'belowBar', text: 'London', layer: 's' }, { time: 20, position: 'aboveBar', text: 'a', layer: 'y' }, { time: 20, position: 'aboveBar', text: 'a' }, null, { text: 'no time' }]);
  assert.deepEqual(out.map(m => [m.time, m.text]), [[10, 'London'], [20, 'b · a']]);
  assert.ok(out.every(m => !('layer' in m)));
});
test('event lines: the session range and the option walls come only when their layer is on; walls need a book', () => {
  const now = Date.UTC(2026, 11, 16, 12, 0), bars5 = Array.from({ length: 144 }, (_, i) => ({ time: Date.UTC(2026, 11, 16, 0, 0) / 1000 + i * 300, open: 100, high: 100 + (i === 50 ? 2 : 0.5), low: 99.5, close: 100 }));
  const off = eventLines('NQ', bars5, null, now, null, {}, {});
  assert.deepEqual(off.lines, []); assert.equal(off.hasBook, false); assert.ok(off.dayBars.length > 100);
  const rng = eventLines('NQ', bars5, null, now, null, { range: true }, { tx3: 't' });
  assert.deepEqual(rng.lines.map(l => l.title).sort(), ['today\'s high', 'today\'s low', 'today\'s open'] /* 2026-12-29 (B04-186): the range is since 00:00 London, so it is named today's */); assert.ok(rng.lines.every(l => l.layer === 'range' && l.color === 't'));
  assert.equal(rng.lines.find(l => l.title === 'today\'s high').price, 102);
  assert.deepEqual(eventLines('NQ', bars5, null, now, null, { walls: true }, {}).lines, [], 'no option book, no walls');
  assert.deepEqual(eventLines('NQ', null, null, now, { ok: false }, { range: true, walls: true }, {}).lines, []);
});

// 2026-12-29 (B04-188 to B04-191): the chart drew the euro's call wall as "Put wall" and a flip the Pair card did not have. Today's lines are the core option book's list.
test('option walls: today\'s lines are the core option list, named for this price and this book, headline starred, one line per price', () => {
  const now = T * 1000 + 3600e3, bars5 = rowsFrom(T - 7 * 3600, 90, 300).map(b => ({ ...b, open: 100, high: 101, low: 99, close: 100 }));
  const market = { key: 'X', gamma: { state: 'short', switchPrice: 101.2 }, levels: [
    { kind: 'gamma_switch', book: 'whole', price: 101.2, headline: true }, { kind: 'call_wall', book: 'main', code: 'A', dte: 10, price: 101, headline: true },
    { kind: 'put_wall', book: 'main', code: 'A', dte: 10, price: 101, headline: false }, { kind: 'put_wall', book: 'main', code: 'A', dte: 10, price: 99.5, headline: true }, { kind: 'max_pain', book: 'main', code: 'A', dte: 10, price: 120, headline: true }] };
  const r = eventLines('NQ', bars5, null, now, null, { walls: true }, {}, market);
  assert.deepEqual(r.lines.map(l => l.title), ['★ Gamma sign change · whole book', '★ Call wall · main 10d + Put OI above price · main 10d', '★ Put wall · main 10d']);
  assert.equal(r.hasBook, true); assert.equal(r.lines[0].lineWidth, 2);
});

// The Options tab's Order flow panel: the arithmetic (optionTapeCore.js) and what the drawing must say (optionTapeView.js).
//   node --test js/terminal/optionTape.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from './optionTapeCore.js';

const id = (cp, K) => `ES261230${cp}${String(K * 1000).padStart(8, '0')}`;
// stamps run ten minutes after the market: 14:40Z is 09:30 New York in winter
const at = min => new Date(Date.parse('2026-12-30T14:40:00Z') + min * 60e3).toISOString();
const row = (cp, K, vol, g = 0.01, [b, s, u] = [0, 0, 0], oi = 100) => [id(cp, K), 1, 1.1, 1, vol, oi, 0.15, g, b, s, u];
const G1 = 50 * 7000 * 7000 * 0.01;   // one contract at gamma 1

test('stamps are ten minutes late, and only 09:30 to 16:00 New York is kept', () => {
  const d = C.buildTape([-1, 0, 389, 390].map(m => ({ t: at(m), spot: 7000, rows: [row('C', 7000, 5)] })));
  assert.equal(d.n, 2); assert.equal(C.nyClock(d.t[0]), '09:30'); assert.equal(C.nyClock(d.t[1]), '15:59'); assert.equal(C.ldClock(d.t[0]), '14:30');
  // summer time, and the weeks when the two clocks differ, are read off New York
  assert.equal(C.nyClock(C.buildTape([{ t: '2027-03-15T13:40:00Z', spot: 7000, rows: [row('C', 7000, 5)] }]).t[0]), '09:30');
  assert.equal(C.buildTape([]), null); assert.equal(C.buildTape(null), null);
});

test('size is contracts times gamma; volume never falls; what was held is added only when asked', () => {
  const m = [{ t: at(0), spot: 7000, rows: [row('P', 6990, 10)] }, { t: at(1), spot: 7000, rows: [row('P', 6990, 0)] }];
  assert.ok(Math.abs(C.buildTape(m).puts[1] - 10 * 0.01 * G1) < 1);
  assert.ok(Math.abs(C.buildTape(m, { basis: 'all' }).puts[1] - 110 * 0.01 * G1) < 1);
});

test('a strike outside the recorded window is null, not zero; a missing gamma is carried five minutes and no more', () => {
  const m = Array.from({ length: 9 }, (_, i) => ({ t: at(i), spot: 7000, rows: [row('C', 7000, 10, i ? 0 : 0.01), ...(i > 3 ? [row('C', 7050, 10)] : [])] })), d = C.buildTape(m), k = K => d.strikes.find(x => x.K === K).C.size;
  assert.equal(k(7050)[0], null); assert.ok(k(7050)[4] > 0);
  assert.ok(k(7000)[5] > 0); assert.equal(k(7000)[6], 0);
});

test('bought and sold add up through the day, and the unknown part stays unknown', () => {
  const d = C.buildTape([{ t: at(0), spot: 7000, rows: [row('C', 7000, 10, 0.01, [5, 2, 3]), row('P', 7000, 4, 0.01, [0, 4, 0])] }, { t: at(1), spot: 7000, rows: [row('C', 7000, 12, 0.01, [2, 0, 0])] }]);
  assert.deepEqual(C.flow(d, 1), { calls: 5, puts: -4, known: 13 / 16 });
});

test('the lead: which side, how many times, and since when it has been double', () => {
  const vols = [10, 25, 15, 30, 40], d = C.buildTape(vols.map((p, i) => ({ t: at(i), spot: 7000, rows: [row('C', 7000, 10), row('P', 6990, Math.max(...vols.slice(0, i + 1)), 0.01 * p / Math.max(...vols.slice(0, i + 1)))] })));
  assert.equal(C.lead(d, 2).since, null);
  const l = C.lead(d, 4); assert.equal(l.who, 'puts'); assert.ok(Math.abs(l.times - 4) < 1e-9); assert.equal(l.since, d.t[3], 'the break at minute 2 restarts it');
});

test('growing: beyond the biggest strike, faster than it, and already a fifth of it', () => {
  const m = Array.from({ length: 31 }, (_, i) => ({ t: at(i), spot: 7000, rows: [row('P', 7000, 100 + i), row('P', 6975, 10 + 2 * i), row('P', 6950, 1 + i / 10), row('P', 7025, 5 + 3 * i)] })), d = C.buildTape(m);
  assert.equal(C.biggest(d, 'P', 30).K, 7000);
  assert.deepEqual(C.outgrowing(d, 'P', 30).map(x => x.K), [6975], '6950 is too small, 7025 is on the wrong side');
  assert.deepEqual(C.outgrowing(d, 'P', 20), [], 'thirty minutes of history are needed');
});

test('days are weekdays, newest first, never before the first recording; holes longer than three minutes are listed', () => {
  assert.deepEqual(C.daysTo('2027-01-04'), ['2027-01-04', '2027-01-01', '2026-12-31', '2026-12-30', '2026-12-29']);
  const d = C.buildTape([0, 1, 7].map(i => ({ t: at(i), spot: 7000, rows: [row('C', 7000, 5)] }))); assert.equal(C.holes(d).length, 1);
});

test('each market has its own first day and dollars a point', () => {
  const m = [{ t: '2027-01-04T14:40:00Z', spot: 27000, rows: [['NQ270104C27000000', 1, 1.1, 1, 10, 0, 0.2, 0.001, 0, 0, 0]] }];
  assert.ok(Math.abs(C.buildTape(m, { mult: C.MARKETS.NQ.mult }).calls[0] - 10 * 0.001 * 20 * 27000 * 270) < 1);
  assert.deepEqual(C.daysTo('2026-12-31', C.MARKETS.NQ.first), []); assert.deepEqual(C.daysTo('2027-01-04', C.MARKETS.NQ.first), ['2027-01-04']);
});

test('the panel says it is not a forecast, that sides are estimated and that it runs late', () => {
  const src = fs.readFileSync(new URL('./optionTapeView.js', import.meta.url), 'utf8');
  for (const s of ['not where price goes next', '42% of the time, against 41%', 'Bought and sold are estimates', '10 minutes behind the market']) assert.ok(src.includes(s), s);
});

test('growth of a morning strike: price and time on the contracts held, and trading since, add up', () => {
  const d = C.buildTape([{ t: at(0), spot: 7000, rows: [row('P', 6975, 50, 0.01)] }, { t: at(1), spot: 7000, rows: [row('P', 6975, 80, 0.03)] }]), m = { K: 6975, oi: 100, n: 30, size: 100 * 0.01 * G1 };
  const g = C.split(d, 1, 'P', m); assert.ok(Math.abs(g.move - 100 * 0.02 * G1) < 1); assert.ok(Math.abs(g.traded - 50 * 0.03 * G1) < 1); assert.ok(Math.abs(g.start + g.move + g.traded - g.now) < 1);
  assert.equal(C.split(d, 1, 'P', { ...m, K: 6900 }), null); assert.equal(C.split(d, 1, 'C', m), null); assert.equal(C.split(d, 1, 'P', null), null);
});
test('the morning strikes are called a map under test, not a forecast', () => {
  const src = fs.readFileSync(new URL('./optionTapeView.js', import.meta.url), 'utf8');
  for (const s of ['not a forecast', 'being tested from 4 January 2027', 'view=morning']) assert.ok(src.includes(s), s);
});

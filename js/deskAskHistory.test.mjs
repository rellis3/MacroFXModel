// Ask the desk's history tools (js/deskAskHistory.js): unusual, lastTimes, trackRecord, instrumentsIn. Synthetic bars, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyRows, unusual, lastTimes, trackRecord, instrumentsIn, streakAt, barDate, dayLabel, signOf } from './deskAskHistory.js';

/** Daily bars from a list of % moves (deterministic), starting at 100, one per day from 2020-01-01 (OANDA's 22:00 UTC open). */
const barsFrom = moves => { let c = 100; const t0 = Date.parse('2019-12-31T22:00:00Z') / 1000; return moves.map((m, i) => { const o = c; c = c * (1 + m / 100); return { time: t0 + i * 86400, open: o, high: Math.max(o, c) * 1.001, low: Math.min(o, c) * 0.999, close: c, complete: true }; }); };
const wiggle = n => Array.from({ length: n }, (_, i) => (i % 2 ? 0.5 : -0.5) + ((i * 37) % 11 - 5) / 50);

test('barDate: the 22:00 UTC open belongs to the next trading day', () => {
  assert.equal(barDate(Date.parse('2026-12-10T22:00:00Z') / 1000), '2026-12-11');
});

test('unusual: a 3% day after a sea of half-percent days is rare, biggest in the sample, and says so', () => {
  const rows = dailyRows(barsFrom([...wiggle(300), 3]));
  const u = unusual(rows, { instrument: 'XAU_USD' });
  assert.equal(u.ok, true);
  assert.ok(u.move.inTypicalDays > 4, `z ${u.move.inTypicalDays}`);
  assert.equal(u.move.percentileOfSize, 100);
  assert.equal(u.move.biggestSince, null);   // never this big before in the sample
  assert.equal(u.label, 'an extreme day');
  assert.ok(u.streak.days >= 1);
  assert.equal(u.sample.days, 299);           // history excludes today
  assert.ok(u.position.d20.atHigh);
});

test('unusual: no lookahead (today never enters its own history) and too little data is refused', () => {
  const rows = dailyRows(barsFrom([...wiggle(200), 0.1]));
  const a = unusual(rows), b = unusual([...rows.slice(0, -1), { ...rows.at(-1), ret: 0.1, range: 0.2 }]);
  assert.equal(a.move.typicalDayPct, b.move.typicalDayPct);
  assert.equal(unusual(dailyRows(barsFrom(wiggle(50)))).ok, false);
});

test('lastTimes: big up days found, de-clustered, forward moves against the benchmark, small samples flagged', () => {
  const moves = wiggle(600);
  for (const i of [100, 102, 250, 400]) moves[i] = 3;     // 102 is inside the gap after 100: one episode
  moves[251] = 1; moves[401] = 1;                           // something follows two of them
  moves.push(3);                                            // today
  const r = lastTimes(dailyRows(barsFrom(moves)), { condition: 'move', z: 3, instrument: 'X' });
  assert.equal(r.ok, true);
  assert.equal(r.events, 3);
  assert.equal(r.after['1d'].n, 3);
  assert.equal(r.after['1d'].noise, 'too few cases to read');
  assert.ok(r.after['1d'].benchmark.n > 500);
  assert.match(r.label, /not a tested rule/);
  assert.equal(r.recent.length, 3);
});

test('lastTimes: streaks count once each; new highs; a bad condition is refused', () => {
  const moves = wiggle(300); moves.splice(150, 4, 0.3, 0.3, 0.3, 0.3); moves.push(0.3, 0.3, 0.3);
  const rows = dailyRows(barsFrom(moves));
  assert.equal(streakAt(rows, rows.length - 1), 4);   // the last wiggle day is up too
  const s = lastTimes(rows, { condition: 'streak' });
  assert.ok(s.events >= 1); assert.match(s.condition, /4 up closes/);
  assert.equal(lastTimes(rows, { condition: 'high', days: 60 }).ok, true);
  assert.equal(lastTimes(rows, { condition: 'moon' }).ok, false);
});

test('trackRecord: one market\'s calls with R, right/wrong counts and its lessons; the book without a market', () => {
  const days = [
    { date: '2026-12-10', cards: { GOLD: { rating: 'Lean long', conviction: 2, why: 'real yields falling' } }, score: { S: -0.2, eligible: true, cards: { GOLD: { dir: 1, R: -0.8 } } }, reflection: { headline: 'gold fell on the dollar', lessons: [{ scope: 'card', about: 'GOLD', lesson: 'GOLD: the dollar leg was missed' }] } },
    { date: '2026-12-11', cards: { GOLD: { rating: 'Lean long' } }, score: { S: 0.3, eligible: true, cards: { GOLD: { dir: 1, R: 0.5 } } }, reflection: null },
  ];
  const t = trackRecord(days, { instrument: 'gold' });
  assert.equal(t.scored, 2); assert.equal(t.right, 1); assert.equal(t.wrong, 1);
  assert.equal(t.rows[0].date, '2026-12-11');
  assert.match(t.rows[1].lessons[0], /dollar leg/);
  assert.match(t.label, /not evidence of skill/);
  const b = trackRecord(days);
  assert.equal(b.instrument, null); assert.equal(b.rows[0].dayScore, 0.3);
  assert.equal(trackRecord([]).ok, false);
});

test('instrumentsIn: pairs, words, bonds; a pair named in full is not also its legs', () => {
  assert.deepEqual(instrumentsIn('Why did gold move?'), ['XAU_USD']);
  assert.deepEqual(instrumentsIn('EUR/USD vs gold'), ['EUR_USD', 'XAU_USD']);
  assert.deepEqual(instrumentsIn('eurusd and the yen'), ['EUR_USD', 'USD_JPY']);
  assert.deepEqual(instrumentsIn('what are 10-year treasuries doing'), ['USB10Y_USD']);
  assert.deepEqual(instrumentsIn('how is the desk'), []);
  assert.equal(dayLabel(2), 'a big day');
});

test('signOf: the directions a model may write', () => {
  for (const s of ['up', 'UP', 1, '+1', 'rise', 'rally', 'higher']) assert.equal(signOf(s), 1, String(s));
  for (const s of ['down', -1, '-1', 'fall', 'drop', 'sell-off', 'lower']) assert.equal(signOf(s), -1, String(s));
  for (const s of [null, undefined, '', 'sideways']) assert.equal(signOf(s), 0, String(s));
});

test('selfCheck: real-shaped daily history passes; a broken bar, a stale feed and a live-price gap fail by name', async () => {
  const { selfCheck } = await import('./deskAskHistory.js');
  const bars = []; let p = 100;
  for (let i = 0; i < 2600; i++) { const t = Date.UTC(2016, 0, 4) / 1000 + i * 86400 - 2 * 3600; p *= 1 + 0.006 * Math.sin(i * 1.7) + (i % 97 === 0 ? 0.03 : 0); bars.push({ time: t, open: p, high: p * 1.004, low: p * 0.996, close: p }); }
  const rows = dailyRows(bars), today = rows.at(-1).date;
  const ok = selfCheck(rows, { instrument: 'X', liveClose: rows.at(-1).c, today });
  assert.ok(ok.ok, JSON.stringify(ok.checks.filter(c => !c.ok)));
  const broken = rows.map((r, i) => (i === 900 ? { ...r, h: r.l - 1 } : r));
  assert.match(selfCheck(broken, { liveClose: rows.at(-1).c, today }).checks.find(c => !c.ok).what, /low <= close <= high/);
  const stale = selfCheck(rows, { liveClose: rows.at(-1).c, today: '2040-01-01' });
  assert.ok(!stale.ok && stale.checks.some(c => !c.ok && /last bar/.test(c.what)));
  assert.ok(selfCheck(rows, { liveClose: rows.at(-1).c * 1.05, today }).checks.some(c => !c.ok && /apart/.test(c.what)));
});

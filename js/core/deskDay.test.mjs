// node js/core/deskDay.test.mjs — the Desk Day playback (js/core/deskDay.js).
// The tests that matter are the two that stop a replay lying: nothing may be read from after the day being replayed, and the
// narration may never state a cause.
import assert from 'node:assert/strict';
import * as D from './deskDay.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };

// a synthetic series: weekdays from 2026-01-01, a driver that drifts and one big day on the date under test
const DAY = '2026-06-10';
function weekdays(from, n) {
  const out = []; const d = new Date(from + 'T00:00:00Z');
  while (out.length < n) { const wd = d.getUTCDay(); if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); }
  return out;
}
const DATES = weekdays('2026-01-01', 140);
const iDay = DATES.indexOf(DAY);
/** Build a series from its day-on-day changes, so a fixture's move is exactly the move the test asserts (and float dust never sets the scale). */
function fromChanges(start, chg, { pct = false, dp = 6 } = {}) {
  let v = start;
  return DATES.map((d, i) => { if (i) v = pct ? v * (1 + chg(i, d) / 100) : v + chg(i, d); return { d, v: +v.toFixed(dp) }; });
}
// US 2y: a 1bp zig-zag, so the scale is a real 1bp, then exactly +9bp on the day being replayed
const us2y = fromChanges(3, (i, d) => (d === DAY ? 0.09 : i % 2 ? 0.01 : -0.01), { dp: 4 });
// a driver that only ever moves by the same amount: no dispersion at all, so no day can be scored against it
const pegged = fromChanges(5, () => 0.25, { dp: 4 });
// the market: a 0.1% zig-zag, and exactly -0.80% on the day
const mkt = fromChanges(1.1, (i, d) => (d === DAY ? -0.8 : i % 2 ? 0.1 : -0.1), { pct: true });

check('upTo never returns a row from after the day being replayed', () => {
  const rows = D.upTo(us2y, DAY);
  assert.ok(rows.length > 0);
  assert.ok(rows.every(r => r.d <= DAY), 'a later row survived the point-in-time cut');
  assert.equal(rows[rows.length - 1].d, DAY);
  assert.ok(us2y.some(r => r.d > DAY), 'fixture check: the series must hold later rows');
});

check('upTo drops blanks and non-numbers', () => {
  const rows = D.upTo([{ d: '2026-01-02', v: 1 }, { d: '2026-01-05', v: null }, { d: '2026-01-06', v: '.' }, { d: '2026-01-07', v: 2 }], DAY);
  assert.deepEqual(rows.map(r => r.d), ['2026-01-02', '2026-01-07']);
});

check('changes are day-on-day, stamped with the later day, and can be percentages', () => {
  const rows = [{ d: 'a', v: 100 }, { d: 'b', v: 101 }, { d: 'c', v: 99 }];
  assert.deepEqual(D.changes(rows).map(c => [c.d, +c.v.toFixed(6)]), [['b', 1], ['c', -2]]);
  assert.deepEqual(D.changes(rows, { pct: true }).map(c => c.d), ['b', 'c']);
  assert.ok(Math.abs(D.changes(rows, { pct: true })[0].v - 1) < 1e-9);
});

check('robustZ uses the median and MAD, and falls back to the SD on a flat series', () => {
  const xs = [0, 0, 0, 0, 1, -1, 1, -1];
  assert.ok(D.robustZ(xs, 4) > 0, 'a big move should score positive');
  const flat = [2, 2, 2, 2];
  assert.equal(D.robustZ(flat, 3), null, 'no spread at all cannot be scored');
  const narrow = [1, 1, 1, 1, 1, 2];
  assert.ok(Number.isFinite(D.robustZ(narrow, 5)), 'the SD fallback carries a zero MAD');
});

check('the driver board scores the day and names every gap', () => {
  const board = D.driverBoard({ DGS2: us2y }, DAY);
  const row = board.find(r => r.id === 'us2y');
  assert.equal(row.gap, undefined);
  assert.equal(row.chg, 9, 'a 0.09 move on a percent series is 9bp');
  assert.ok(row.z > 4, `a 9bp day against a 1bp zig-zag should be large, got ${row.z}`);
  assert.ok(row.n >= 20);
  assert.equal(row.direction, 'higher');
  assert.match(row.reading, /^US 2-year yield \+9 bp \(higher\) — an exceptional move, 6\.1σ against its own last 60 days\.$/, row.reading);
  const credit = board.find(r => r.id === 'hy');
  assert.ok(credit.gap, 'a driver with no series must come back as a gap');
  assert.match(credit.gap, /three years/, 'and the gap must say why');
  assert.equal(credit.chg, undefined, 'a gap is never a zero');
});

check('a series with no real dispersion is left unscored, not given a 1e13-sigma day', () => {
  const row = D.driverBoard({ DGS2: pegged }, DAY).find(r => r.id === 'us2y');
  assert.equal(row.z, null, 'a series that moves by the same step every day has no scale to measure a day against');
  assert.match(row.reading, /not scored: too little history|not scored/, row.reading);
});

check('a series that stops before the date is a gap, not a stale reading', () => {
  const short = us2y.filter(r => r.d < '2026-06-01');
  const row = D.driverBoard({ DGS2: short }, DAY).find(r => r.id === 'us2y');
  assert.match(row.gap, /no print on 2026-06-10/);
});

check('co-movement counts only earlier days, and only moves at least as big the same way', () => {
  const cm = D.coMovement({ driver: 'us2y', driverRows: us2y, marketRows: mkt, date: DAY, chg: 9 });
  assert.ok(cm, 'the day itself has a market change, so a base rate is computable');
  assert.equal(cm.threshold, 9);
  assert.ok(cm.todayPct < 0, 'the fixture market fell on the day');
  assert.ok(cm.n < D.upTo(us2y, DAY).length, 'not every day can match a 9bp up-move');
  // every matching day must be strictly before the replayed day: rebuild the match set by hand
  const dch = D.changes(D.upTo(us2y, DAY)).filter(c => c.d < DAY && c.v * 100 >= 9);
  assert.equal(cm.n, dch.filter(c => D.changes(D.upTo(mkt, DAY), { pct: true }).some(m => m.d === c.d)).length);
  assert.equal(cm.enough, cm.n >= D.MIN_BASE);
});

check('co-movement is withheld when the market has no change that day', () => {
  assert.equal(D.coMovement({ driver: 'us2y', driverRows: us2y, marketRows: mkt.filter(r => r.d !== DAY), date: DAY, chg: 9 }), null);
  assert.equal(D.coMovement({ driver: 'us2y', driverRows: us2y, marketRows: mkt, date: DAY, chg: 0 }), null, 'an unchanged driver has no base rate');
});

check('the surprise is actual minus consensus, and says when it cannot be computed', () => {
  assert.deepEqual(D.surpriseOf({ actual: '3.2%', consensus: '3.0%' }), { raw: 0.2, side: 'above consensus' });
  assert.equal(D.surpriseOf({ actual: '150K', consensus: '180K' }).side, 'below consensus');
  assert.equal(D.surpriseOf({ actual: '2.0', consensus: '2.0' }).side, 'on consensus');
  assert.equal(D.surpriseOf({ actual: '2.0', consensus: '' }).side, 'no consensus');
  assert.equal(D.surpriseOf({ actual: '', consensus: '2.0' }).side, 'no print');
});

check('a value written in scientific notation is read whole, not truncated to its mantissa', () => {
  // the Nasdaq calendar file writes large counts as 1.661e+06; econSurprise.parseCalNumber stops at 1.661
  assert.equal(D.parsePrint('1.661e+06'), 1661000);
  assert.equal(D.parsePrint('-2.5E3'), -2500);
  assert.equal(D.parsePrint('150K'), 150000, 'the ordinary suffixes still go through the shared parser');
  assert.equal(D.parsePrint('3.2%'), 3.2);
  assert.equal(D.parsePrint(''), null);
  assert.equal(D.surpriseOf({ actual: '1.661e+06', consensus: '1.72e+06' }).raw, -59000, 'and the surprise is in real units');
});

check('a printed value is shown the way a person reads it', () => {
  assert.equal(D.fmtPrint('1.661e+06'), '1.66M');
  assert.equal(D.fmtPrint('336000'), '336K');
  assert.equal(D.fmtPrint('2.7'), '2.7', 'a small number keeps the file\'s own text');
  assert.equal(D.fmtPrint('-0.6'), '-0.6');
  assert.equal(D.fmtPrint(''), null);
});

check('an exact duplicate row is dropped, not shown twice', () => {
  const ms = D.londonMs(DAY, 19);
  const row = { ms, ccy: 'USD', event: 'Fed Interest Rate Decision', impact: 'Major', actual: '4.5', previous: '4.75', consensus: '4.5' };
  const bs = D.beats({ date: DAY, releases: [row, { ...row }, { ...row }], bars: null, market: D.MARKET_BY_KEY.EURUSD });
  const hits = bs.filter(b => b.label === 'USD Fed Interest Rate Decision');
  assert.equal(hits.length, 1, 'calendar_events.csv holds tens of thousands of exact duplicate rows');
  assert.equal(hits[0].dupName, false, 'and a dropped duplicate is not a month-on-month / year-on-year pair');
});

check('two series printing under one name at one minute are flagged, not guessed at', () => {
  const ms = D.londonMs(DAY, 7);
  const rel = [
    { ms, ccy: 'EUR', event: 'German HICP', impact: 'Major', actual: '2.7', consensus: '2.7' },
    { ms, ccy: 'EUR', event: 'German HICP', impact: 'Major', actual: '-0.6', consensus: '-0.6' },
    { ms, ccy: 'EUR', event: 'German IFO', impact: 'Major', actual: '88', consensus: '87' },
  ];
  const bs = D.beats({ date: DAY, releases: rel, bars: null, market: D.MARKET_BY_KEY.EURUSD });
  const hicp = bs.filter(b => b.label === 'EUR German HICP');
  assert.equal(hicp.length, 2);
  assert.ok(hicp.every(b => b.dupName === true));
  assert.ok(hicp.every(b => /one of two series printing under this name/.test(b.note)));
  assert.equal(bs.find(b => b.label === 'EUR German IFO').dupName, false, 'a name that prints once is not flagged');
});

check('a driver that is the market by another name says so', () => {
  const dollar = D.DRIVERS.find(d => d.id === 'dollar');
  assert.ok(dollar.identity && dollar.identity.kind === 'fx');
  const big = fromChanges(100, (i, d) => (d === DAY ? 1.2 : i % 2 ? 0.05 : -0.05), { pct: true, dp: 6 });
  const day = D.buildDay({ date: DAY, market: 'EURUSD', series: { DTWEXBGS: big }, marketRows: mkt, releases: [] });
  assert.ok(day.read.lines.some(l => /close to an identity, not a relationship/.test(l)), day.read.lines.join(' | '));
  const idx = D.buildDay({ date: DAY, market: 'SPX500', series: { DTWEXBGS: big }, marketRows: mkt, releases: [] });
  assert.ok(!idx.read.lines.some(l => /identity/.test(l)), 'the warning belongs to FX, not to an index');
});

check('the London clock is the London clock, BST included', () => {
  assert.equal(new Date(D.londonMs('2026-12-16', 0)).toISOString(), '2026-12-16T00:00:00.000Z', 'GMT');
  assert.equal(new Date(D.londonMs('2026-07-15', 0)).toISOString(), '2026-07-14T23:00:00.000Z', 'BST midnight is 23:00Z the day before');
  assert.equal(new Date(D.londonMs('2026-07-15', 22)).toISOString(), '2026-07-15T21:00:00.000Z');
  assert.equal(D.londonOffsetMs(Date.parse('2026-01-15T12:00:00Z')), 0);
  assert.equal(D.londonOffsetMs(Date.parse('2026-07-15T12:00:00Z')), 3600_000);
});

check('beats run in clock order and carry the release detail', () => {
  const rel = [{ ms: D.londonMs(DAY, 13, 30), ccy: 'USD', event: 'CPI m/m', impact: 'Major', actual: '0.4%', consensus: '0.2%', previous: '0.1%' }];
  const bs = D.beats({ date: DAY, releases: rel, bars: null, market: D.MARKET_BY_KEY.EURUSD });
  const times = bs.map(b => b.ms);
  assert.deepEqual(times, [...times].sort((a, b) => a - b), 'the timeline must be in order');
  const r = bs.find(b => b.kind === 'release');
  assert.equal(r.lon, '13:30');
  assert.equal(r.surprise.side, 'above consensus');
  assert.match(r.note, /0\.4% against 0\.2% expected/);
  assert.deepEqual(bs.filter(b => b.kind !== 'release').map(b => b.lon), ['00:00', '08:00', '14:30', '22:00']);
});

check('with an intraday path every beat carries a price', () => {
  const start = D.londonMs(DAY, 0);
  const bars = Array.from({ length: 24 }, (_, h) => ({ t: start + h * 3600_000, o: 1.1, h: 1.1 + h * 0.0001, l: 1.0995, c: 1.1 + h * 0.0001 }));
  const bs = D.beats({ date: DAY, releases: [], bars, market: D.MARKET_BY_KEY.EURUSD });
  const ny = bs.find(b => b.lon === '14:30');
  assert.ok(ny.px > 1.1, 'the New York beat should read the bar at that hour');
  assert.ok(ny.pips > 0, 'and convert the move from the open into pips');
  assert.equal(D.pxAt(bars, start - 3600_000), null, 'before the first bar there is no price');
});

check('the session reports which fidelity it was played at, and never invents the other', () => {
  const start = D.londonMs(DAY, 0);
  const bars = [{ t: start, o: 1.1, h: 1.105, l: 1.099, c: 1.1 }, { t: start + 3600_000, o: 1.1, h: 1.102, l: 1.09, c: 1.092 }];
  const intr = D.sessionShape({ bars, marketRows: mkt, date: DAY, market: D.MARKET_BY_KEY.EURUSD });
  assert.equal(intr.fidelity, 'intraday');
  assert.equal(intr.high, 1.105);
  assert.equal(intr.low, 1.09);
  assert.ok(intr.rangePips > 0);
  const daily = D.sessionShape({ bars: null, marketRows: mkt, date: DAY, market: D.MARKET_BY_KEY.EURUSD });
  assert.equal(daily.fidelity, 'daily');
  assert.ok(daily.changePct < 0);
  assert.equal(daily.high, undefined, 'a close-to-close day must not claim a high');
  assert.match(daily.note, /OANDA/);
  assert.equal(D.sessionShape({ bars: null, marketRows: [], date: DAY, market: D.MARKET_BY_KEY.EURUSD }).fidelity, 'none');
});

// ── THE HONESTY GUARD ────────────────────────────────────────────────────────
check('the read never states a cause, and always carries the caveat when it summarises', () => {
  const day = D.buildDay({ date: DAY, market: 'EURUSD', series: { DGS2: us2y }, marketRows: mkt, releases: [] });
  const prose = [day.read.headline, ...day.read.lines].join(' ');
  for (const word of [/\bbecause\b/i, /\bcaused\b/i, /\bdrove\b/i, /\bdue to\b/i, /\bled to\b/i, /\bas a result of\b/i, /\bexplains\b/i]) {
    assert.ok(!word.test(prose), `the read states a cause: ${word} in "${prose}"`);
  }
  assert.ok(day.read.lines.some(l => l.includes(D.CAVEAT)), 'a directional summary must carry the caveat');
  assert.equal(day.caveat, D.CAVEAT);
});

check('a quiet day is called quiet rather than narrated', () => {
  const flat = fromChanges(3, (i) => (i % 2 ? 0.01 : -0.01), { dp: 4 });
  const day = D.buildDay({ date: DAY, market: 'EURUSD', series: { DGS2: flat }, marketRows: mkt, releases: [] });
  assert.ok(day.read.lines.some(l => /noise, not a macro story/.test(l)), day.read.lines.join(' | '));
});

check('buildDay assembles the whole day and lists its gaps', () => {
  const rel = [{ ms: D.londonMs(DAY, 13, 30), ccy: 'USD', event: 'CPI m/m', impact: 'Major', actual: '0.4%', consensus: '0.2%' }];
  const day = D.buildDay({ date: DAY, market: 'EURUSD', series: { DGS2: us2y }, marketRows: mkt, releases: rel, now: Date.parse('2026-12-16T09:00:00Z') });
  assert.equal(day.date, DAY);
  assert.equal(day.market.key, 'EURUSD');
  assert.equal(day.fidelity, 'daily');
  assert.equal(day.drivers.length, D.DRIVERS.length, 'every driver gets a row, present or not');
  assert.equal(day.gaps.length, D.DRIVERS.length - 1, 'the eight series that were not passed are all gaps');
  assert.ok(day.gaps.every(g => g.why && g.why.length > 10));
  assert.ok(day.beats.some(b => b.kind === 'release'));
  assert.match(day.read.headline, /EUR\/USD closed -0\.80% on 2026-06-10/);
  assert.ok(day.read.lines.some(l => /CPI m\/m/.test(l)), 'a major release is named');
  assert.ok(day.coMoves.us2y);
  assert.equal(day.window, 60);
  assert.ok(day.context.length > 0 && day.context.length <= 30, 'the run-up to the day travels with it');
  assert.ok(day.context.every(r => r.d <= DAY), 'and it is point in time too');
  assert.equal(day.context[day.context.length - 1].d, DAY);
});

check('notable days rank the biggest macro move, point in time, and name the driver that led', () => {
  const list = D.notableDays({ DGS2: us2y }, { limit: 5 });
  assert.ok(list.length > 0);
  assert.equal(list[0].date, DAY, 'the engineered 9bp day should lead a 1bp zig-zag series');
  assert.equal(list[0].driver, 'us2y');
  assert.ok(list[0].z > 4);
  assert.equal(list[0].unit, 'bp');
  assert.equal(list[0].direction, 'higher');
  assert.deepEqual(list.map(x => Math.abs(x.z)), [...list.map(x => Math.abs(x.z))].sort((a, b) => b - a), 'ranked by size');
  assert.equal(new Set(list.map(x => x.date)).size, list.length, 'one row per day, under whichever driver led it');
  // one driver may not take the whole list while another has days to show
  const vixLike = fromChanges(20, (i, d) => (i % 7 === 0 ? 6 : i % 2 ? 0.1 : -0.1), { dp: 4 });
  const mixed = D.notableDays({ DGS2: us2y, VIXCLS: vixLike }, { limit: 10, perDriver: 3 });
  const byDriver = mixed.reduce((a, r) => (a[r.driver] = (a[r.driver] ?? 0) + 1, a), {});
  assert.ok(Object.keys(byDriver).length > 1, 'the list should show more than one driver: ' + JSON.stringify(byDriver));
  assert.ok(Object.values(byDriver).every(n => n <= 10), 'the cap only tops up once every driver has had its share');
  assert.equal(new Set(mixed.map(x => x.date)).size, mixed.length, 'still one row per day after the cap');

  const windowed = D.notableDays({ DGS2: us2y }, { from: '2026-01-01', to: '2026-05-01', limit: 5 });
  assert.ok(windowed.every(x => x.date >= '2026-01-01' && x.date <= '2026-05-01'), 'the range is respected');
  assert.ok(!windowed.some(x => x.date === DAY));
});

check('an unknown market is refused rather than guessed', () => {
  assert.throws(() => D.buildDay({ date: DAY, market: 'DOGECOIN' }), /unknown market/);
});

check('the registries are consistent', () => {
  assert.equal(new Set(D.DRIVERS.map(d => d.id)).size, D.DRIVERS.length, 'driver ids unique');
  assert.equal(new Set(D.MARKETS.map(m => m.key)).size, D.MARKETS.length, 'market keys unique');
  assert.ok(D.DRIVERS.every(d => d.fred && d.label && d.up && d.down && d.about));
  assert.ok(D.MARKETS.every(m => m.fred && m.oanda && m.pip > 0));
});

if (problems.length) {
  console.error(`desk day: ${problems.length} FAILED`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log(`desk day: ok (${D.DRIVERS.length} drivers, ${D.MARKETS.length} markets; point-in-time windows, London clock through BST, no causal word in the read)`);

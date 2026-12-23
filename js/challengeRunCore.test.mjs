// node js/challengeRunCore.test.mjs — Challenge Run, the pure core (js/challengeRunCore.js). Synthetic bars only; no network.
import assert from 'node:assert/strict';
import * as C from './challengeRunCore.js';
import { INSTRUMENTS, validDate } from './replayCore.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };
const near = (a, b, tol = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b}, got ${a}`);

const MIN = 60e3, T0 = Date.UTC(2020, 2, 4, 7, 0);
const bar = (i, o, h, l, c) => [T0 + i * MIN, o, h, l, c];
const flat = (i, p = 1.1) => bar(i, p, p, p, p);
const SP = C.SPECS.EURUSD.spread, HALF = SP / 2, PIP = C.SPECS.EURUSD.pip;
const RULES = C.makeRules('standard');
const begin = (rules = RULES) => C.startDay(C.newRun('test', rules), { inst: 'EURUSD', date: '2020-03-04' });
const buy = (riskPct, stopPips, targetPips) => ({ type: 'open', side: 'buy', riskPct, stopDist: stopPips * PIP, targetDist: targetPips == null ? null : targetPips * PIP });
const sell = (riskPct, stopPips, targetPips) => ({ type: 'open', side: 'sell', riskPct, stopDist: stopPips * PIP, targetDist: targetPips == null ? null : targetPips * PIP });

// ── presets and markets ──────────────────────────────────────────────────────────
check('the standard preset holds the generic numbers', () => {
  const r = C.RULE_PRESETS.standard;
  assert.deepEqual([r.startBalance, r.targetPct, r.dailyLossPct, r.totalLossPct, r.minDays, r.maxDays], [100000, 8, 5, 10, 4, 20]);
  assert.ok(Object.values(C.RULE_PRESETS).every(p => /^Generic/.test(p.name)), 'every preset is named generic');
});
check('edited rules are clamped and renamed custom', () => {
  const r = C.makeRules('standard', { targetPct: 12, dailyLossPct: 999 });
  assert.equal(r.key, 'custom'); assert.equal(r.targetPct, 12); assert.equal(r.dailyLossPct, C.RULE_LIMITS.dailyLossPct[1]);
  assert.equal(C.makeRules('standard', { targetPct: 8 }).key, 'standard');
});
check('every market is one the replay route serves, with a spread', () => {
  for (const [k, s] of Object.entries(C.SPECS)) {
    assert.ok(INSTRUMENTS[k], `${k} is not in replayCore INSTRUMENTS`);
    assert.equal(s.dp, INSTRUMENTS[k].dp, `${k} decimals`);
    assert.ok(s.spread > 0 && s.pip > 0 && s.defaultStop * s.pip >= s.spread * 2, `${k} spec`);
  }
});

// ── the schedule ─────────────────────────────────────────────────────────────────
check('the schedule is the same for the same seed, and differs for another', () => {
  const a = C.schedule('alpha', { days: 20 }), b = C.schedule('alpha', { days: 20 }), c = C.schedule('beta', { days: 20 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map(x => x.inst + x.date), c.map(x => x.inst + x.date));
  assert.equal(a.length, 20 * C.DOORS);
});
check('no weekend dates, all inside the range, three different markets a day', () => {
  for (const seed of ['alpha', 'beta', '12345', '']) {
    const s = C.schedule(seed, { days: 30, fromDate: '2019-01-01', toDate: '2019-12-31' });
    for (const d of s) {
      for (const date of [d.date, ...d.spares]) {
        assert.ok(validDate(date), `bad date ${date}`);
        const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
        assert.ok(wd >= 1 && wd <= 5, `${date} is a weekend`);
        assert.ok(date >= '2019-01-01' && date <= '2019-12-31', `${date} is outside the range`);
        assert.notEqual(date.slice(5), '12-25'); assert.notEqual(date.slice(5), '01-01');
      }
      assert.equal(d.spares.length, 3);
    }
    for (let day = 0; day < 30; day++) {
      const doors = s.filter(x => x.day === day);
      assert.equal(doors.length, 3); assert.equal(new Set(doors.map(x => x.inst)).size, 3);
    }
  }
  const only = C.schedule('x', { instruments: ['EURUSD'], days: 5 });
  assert.equal(only.length, 5); assert.ok(only.every(x => x.inst === 'EURUSD'));
  assert.ok(C.schedule('x', { days: 3 }).every(x => x.date >= C.SCHEDULE_FROM && x.date <= C.SCHEDULE_TO));
});
check('the session cut: context before the bell, play after, a thin day is not usable', () => {
  const start = Date.UTC(2020, 2, 4, 0, 0), win = { start, end: start + 24 * 3600e3 };
  const bars = []; for (let i = -240; i < 1440; i++) bars.push([start + i * MIN, 1, 1, 1, 1]);
  bars.push([start + 600 * MIN, 1, 0.9, 1, 1]);                                  // high below low: dropped
  const { context, play } = C.sessionBars(bars, win);
  assert.equal(context.length, 420); assert.equal(play.length, 840);
  assert.equal(play[0][0], start + 7 * 3600e3);
  assert.ok(C.usableDay(play)); assert.ok(!C.usableDay(play.slice(0, 100))); assert.ok(!C.usableDay(null));
});

// ── fills and sizing ─────────────────────────────────────────────────────────────
check('an order fills at the NEXT bar open plus half the spread; size comes from risk and stop', () => {
  let s = begin();
  s = C.step(s, flat(0, 1.1000), buy(1, 20));
  assert.equal(s.pos, null, 'nothing fills on the bar the order was placed on');
  assert.equal(s.pending.type, 'open');
  s = C.step(s, bar(1, 1.1010, 1.1012, 1.1008, 1.1011));
  near(s.pos.entry, 1.1010 + HALF, 1e-12, 'buy entry');
  near(s.pos.stop, 1.1010 + HALF - 0.0020, 1e-12, 'stop');
  near(s.pos.riskCash, 1000, 1e-9, 'cash at risk');
  near(s.pos.units, 1000 / 0.0020, 1e-6, 'units');                               // 500,000 units = 5 lots: 20 pips = 1,000
  near(s.equity, 100000 + (1.1011 - HALF - s.pos.entry) * s.pos.units, 1e-6, 'equity marks the long at the bid');

  let t = begin();
  t = C.step(t, flat(0, 1.1000), sell(0.5, 10));
  t = C.step(t, bar(1, 1.1010, 1.1012, 1.1008, 1.1011));
  near(t.pos.entry, 1.1010 - HALF, 1e-12, 'sell entry');
  near(t.pos.stop, 1.1010 - HALF + 0.0010, 1e-12, 'short stop');
  near(t.pos.units, 500 / 0.0010, 1e-6, 'short units');
});
check('a stop loses exactly the cash at risk; a close by hand fills at the next open minus half the spread', () => {
  let s = begin();
  s = C.step(s, flat(0), buy(1, 20));
  s = C.step(s, flat(1));
  s = C.step(s, bar(2, 1.1, 1.1, 1.0975, 1.098));
  assert.equal(s.pos, null); assert.equal(s.trades[0].reason, 'stop');
  near(s.balance, 99000, 1e-6, 'balance after the stop'); near(s.trades[0].r, -1, 1e-9, 'R');

  let t = begin();
  t = C.step(t, flat(0), buy(1, 20));
  t = C.step(t, flat(1), { type: 'close' });
  assert.ok(t.pos, 'still open on the bar the close was asked on');
  t = C.step(t, flat(2, 1.1010));
  assert.equal(t.pos, null); assert.equal(t.trades[0].reason, 'closed by hand');
  near(t.trades[0].exit, 1.1010 - HALF, 1e-12, 'exit');
  near(t.trades[0].pnl, (1.1010 - HALF - (1.1 + HALF)) * 500000, 1e-6, 'pnl');
});
check('stop and target inside the same bar: the stop is taken first', () => {
  let s = begin();
  s = C.step(s, flat(0), buy(1, 10, 10));
  s = C.step(s, flat(1));
  s = C.step(s, bar(2, 1.1, 1.1030, 1.0970, 1.1020));                            // both 10 pips away are inside this bar
  assert.equal(s.trades.length, 1); assert.equal(s.trades[0].reason, 'stop'); near(s.balance, 99000, 1e-6);
  let t = begin();
  t = C.step(t, flat(0), sell(1, 10, 10));
  t = C.step(t, flat(1));
  t = C.step(t, bar(2, 1.1, 1.1030, 1.0970, 1.0980));
  assert.equal(t.trades[0].reason, 'stop'); near(t.balance, 99000, 1e-6);
  let u = begin();                                                               // target alone
  u = C.step(u, flat(0), buy(1, 10, 20));
  u = C.step(u, flat(1));
  u = C.step(u, bar(2, 1.1, 1.1030, 1.0995, 1.1020));
  assert.equal(u.trades[0].reason, 'target'); near(u.balance, 102000, 1e-6); near(u.trades[0].r, 2, 1e-9);
});
check('a bar that opens beyond the stop fills at that open', () => {
  let s = begin();
  s = C.step(s, flat(0), buy(1, 10));
  s = C.step(s, flat(1));
  s = C.step(s, bar(2, 1.0970, 1.0972, 1.0968, 1.0970));
  near(s.trades[0].exit, 1.0970 - HALF, 1e-12); assert.ok(s.trades[0].r < -2.9);
});
check('one position at a time, and bad orders are refused with a reason', () => {
  let s = begin();
  s = C.step(s, flat(0), buy(1, 20));
  s = C.step(s, flat(1), sell(1, 20));
  assert.match(s.reject, /one position/); assert.equal(s.pending, null);
  let t = begin();
  assert.match(C.order(t, buy(1, 0.1)).reject, /too close/);
  assert.match(C.order(t, buy(50, 20)).reject, /risk/);
  assert.match(C.order(t, { type: 'close' }).reject, /nothing/);
  t = C.order(t, buy(1, 20)); t = C.order(t, { type: 'close' });
  assert.equal(t.pending, null, 'close cancels an order that has not filled');
  const before = JSON.stringify(s); C.step(s, flat(2)); assert.equal(JSON.stringify(s), before, 'step does not change the state it was given');
});
check('a USD-base market converts profit to dollars', () => {
  let s = C.startDay(C.newRun('t', RULES), { inst: 'USDJPY', date: null });
  const pip = C.SPECS.USDJPY.pip;
  s = C.step(s, [T0, 150, 150, 150, 150], { type: 'open', side: 'buy', riskPct: 1, stopDist: 20 * pip });
  s = C.step(s, [T0 + MIN, 150, 150, 150, 150]);
  s = C.step(s, [T0 + 2 * MIN, 150, 150, 149.7, 149.75]);
  near(s.balance, 99000, 1e-6, 'a stop on USD/JPY loses the cash at risk');
});

// ── the rules ────────────────────────────────────────────────────────────────────
check('a daily-loss breach on OPEN equity ends the run, with the rule and the moment', () => {
  let s = begin();
  s = C.step(s, flat(0), buy(3, 30));                                            // stop 30 pips away: 3,000 at risk, 100 per pip
  s = C.step(s, flat(1));
  // remove the stop from play by widening it: the equity check must fire on its own
  s = { ...s, pos: { ...s.pos, stop: 1.0 } };
  s = C.step(s, bar(2, 1.1, 1.1, 1.0960, 1.0990));                               // 40 pips under: -4,000 and a bit. Not yet.
  assert.equal(s.status, C.STATUS.ACTIVE);
  s = C.step(s, bar(3, 1.0990, 1.0990, 1.0949, 1.0995));                         // 51 pips under at the low: through the 5% floor, though it closes back up
  assert.equal(s.status, C.STATUS.BREACHED);
  assert.equal(s.breach.rule, 'daily'); assert.equal(s.breach.t, T0 + 3 * MIN); assert.equal(s.breach.day, 1);
  assert.ok(s.breach.equity <= 95000 && s.balance === s.breach.equity);
  assert.equal(s.pos, null); assert.equal(s.trades[0].reason, 'breach'); assert.equal(s.day, null); assert.equal(s.days.length, 1);
  const again = C.step(s, flat(4)); assert.equal(again, s, 'a finished run ignores further bars');
  assert.throws(() => C.startDay(s, { inst: 'EURUSD' }), /over/);
});
check('the daily floor moves with the day-start balance', () => {
  let s = C.newRun('t', RULES);
  s = { ...s, balance: 104000, equity: 104000 };
  s = C.startDay(s, { inst: 'EURUSD' });
  near(s.day.floor, 98800, 1e-9);
  near(C.gauges(s).daily.cash, 5200, 1e-9); near(C.gauges(s).total.cash, 14000, 1e-9);
});
check('a total-loss breach: three losing days of 4% never touch the daily limit', () => {
  let s = C.newRun('t', RULES), n = 0;
  while (s.status === C.STATUS.ACTIVE && n < 5) {
    s = C.startDay(s, { inst: 'EURUSD', date: null });
    s = C.step(s, flat(0), buy(4, 20));
    s = C.step(s, flat(1));
    s = C.step(s, bar(2, 1.1, 1.1, 1.0970, 1.0975));
    if (s.status === C.STATUS.ACTIVE) s = C.endDay(s);
    n++;
  }
  assert.equal(s.status, C.STATUS.BREACHED); assert.equal(s.breach.rule, 'total'); assert.equal(s.breach.day, 3);
  assert.ok(s.balance <= 90000);
});
check('a pass needs the minimum trading days, not only the profit', () => {
  let s = C.newRun('t', RULES);
  const winDay = st => {
    st = C.startDay(st, { inst: 'EURUSD', date: null });
    st = C.step(st, flat(0), buy(3, 10, 10));
    st = C.step(st, flat(1));
    st = C.step(st, bar(2, 1.1, 1.1020, 1.0999, 1.1015));
    return st;
  };
  for (let d = 1; d <= 3; d++) {
    s = winDay(s);
    assert.equal(s.status, C.STATUS.ACTIVE, `day ${d}: over the target but short of days`);
    s = C.endDay(s);
  }
  assert.ok(s.balance >= s.targetBalance, 'already above the target after three days');
  s = C.startDay(s, { inst: 'EURUSD', date: null });                              // day 4 with no trade does not count as a trading day
  s = C.step(s, flat(0)); s = C.endDay(s);
  assert.equal(s.status, C.STATUS.ACTIVE);
  s = C.startDay(s, { inst: 'EURUSD', date: null });
  s = C.step(s, flat(0), buy(0.25, 10));
  assert.equal(s.status, C.STATUS.ACTIVE, 'an order is not a trade until it fills');
  s = C.step(s, flat(1));                                                         // filled: fourth trading day, but the position is open
  assert.equal(s.status, C.STATUS.ACTIVE, 'the target counts on closed balance');
  s = C.step(s, flat(2), { type: 'close' });
  s = C.step(s, flat(3));
  assert.equal(s.status, C.STATUS.PASSED); assert.equal(s.day, null); assert.equal(s.days.length, 5);
});
check('an open position is closed at the session end; the run stops when the days run out', () => {
  let s = begin(C.makeRules('standard', { maxDays: 4, minDays: 1 }));
  assert.equal(s.rules.maxDays, 4);
  s = C.step(s, flat(0), sell(1, 20));
  s = C.step(s, flat(1));
  s = C.step(s, bar(2, 1.1, 1.1002, 1.0990, 1.0992));
  s = C.endDay(s);
  assert.equal(s.pos, null); assert.equal(s.trades[0].reason, 'session end');
  near(s.trades[0].exit, 1.0992 + HALF, 1e-12, 'a short closes at the ask');
  assert.equal(s.days[0].endBalance, s.balance); assert.equal(s.status, C.STATUS.ACTIVE);
  for (let d = 0; d < 3; d++) { s = C.startDay(s, { inst: 'GOLD', date: null }); s = C.step(s, [T0, 2000, 2000, 2000, 2000]); s = C.endDay(s); }
  assert.equal(s.status, C.STATUS.OUT_OF_DAYS);
});

// ── the summary ──────────────────────────────────────────────────────────────────
check('the summary: trades, win rate, R, the largest daily loss as a share of the limit, the equity path', () => {
  let s = begin();
  s = C.step(s, flat(0), buy(1, 10, 20));
  s = C.step(s, flat(1));
  s = C.step(s, bar(2, 1.1, 1.1030, 1.0995, 1.1020), buy(2, 10));                 // +2R = +2,000, then a second trade
  s = C.step(s, flat(3, 1.1020));
  s = C.step(s, bar(4, 1.1020, 1.1020, 1.1000, 1.1005));                         // -1R of 2% of 102,000 = -2,040
  s = C.endDay(s);
  const m = C.summary(s);
  assert.equal(m.trades, 2); assert.equal(m.wins, 1); near(m.winRate, 0.5); near(m.avgWinR, 2, 1e-9); near(m.avgLossR, -1, 1e-9);
  near(m.endBalance, 100000 + 2000 - 2040, 1e-6);
  near(m.largestDailyLossUsed, 80 / 5000, 1e-6, 'the low-water mark is the spread paid on the first fill (0.8 pips on 1,000,000 units = 80): 1.6% of the 5,000 limit');
  assert.equal(m.path[0].equity, 100000); assert.equal(m.path[m.path.length - 1].equity, s.balance); assert.ok(m.path.length >= 3);
  const empty = C.summary(C.newRun('e'));
  assert.equal(empty.winRate, null); assert.equal(empty.avgWinR, null); assert.equal(empty.largestDailyLossUsed, null);
  const p = C.riskPreview(begin(), { riskPct: 1, stopDist: 20 * PIP, price: 1.1 });
  near(p.riskCash, 1000); near(p.ofDailyRoom, 0.2, 1e-9); near(p.ofTotalRoom, 0.1, 1e-9);
});

if (problems.length) { console.error(problems.map(p => `FAIL ${p}`).join('\n')); process.exit(1); }
console.log('challengeRunCore: ok');

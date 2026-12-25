// js/terminal/oiPracticeCore.test.mjs: the OI Replay practice account's fill rules.   node --test js/terminal/oiPracticeCore.test.mjs
// Every test here is about ORDER OF EVENTS: a replay must never fill a trade on information from the candle it was decided on, or flatter a same-candle outcome.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from './oiPracticeCore.js';
import { halfSpread } from './practiceCore.js';

const PAIR = 'XAU/USD', DATE = '2026-12-18', meta = { pair: PAIR, date: DATE, blind: true, run: 1 };
const bar = (time, open, high, low, close) => ({ time, open, high, low, close });
const H = p => halfSpread('GOLD', p);   // 3 basis points round trip on gold -> 1.5 each way
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m ?? ''} ${a} vs ${b}`);
const place = (acc, t, T = 100) => P.placeOrder(acc, { pair: PAIR, risk: 100, ...t }, T, meta);
const run = (acc, bars) => { const ev = []; for (const b of bars) { const r = P.stepBar(acc, b, PAIR, DATE); acc = r.acc; ev.push(...r.events); } return { acc, ev }; };

test('markets map to the desk spread table', () => {
  assert.equal(P.deskInst('XAU/USD'), 'GOLD'); assert.equal(P.deskInst('NAS100_USD'), 'NQ'); assert.equal(P.deskInst('EUR/USD'), 'EURUSD'); assert.equal(P.deskInst('USD/JPY'), 'USDJPY');
  assert.ok(H(3000) > 0);
});

test('a market order fills at the NEXT candle\'s open, never on the candle it was decided on', () => {
  let acc = place(P.newAccount(0), { side: 1, type: 'market', stop: 2990, target: 3030 }, 100);
  let r = P.stepBar(acc, bar(100, 3000, 3040, 2980, 3010), PAIR, DATE);   // the candle the decision was made on: nothing happens
  assert.deepEqual(r.events, []); assert.equal(r.acc.orders.length, 1);
  r = P.stepBar(r.acc, bar(200, 3012, 3015, 3008, 3011), PAIR, DATE);
  assert.equal(r.events[0].kind, 'filled'); assert.equal(r.acc.orders.length, 0);
  const p = r.acc.open[0];
  near(p.entry, 3012 + H(3012), 'entry = next open + half the spread');
  near(p.units, 100 / (p.entry - 2990 + H(3012)), 'sized so the stop loses the risk, exit half spread included');
  assert.equal(p.fillT, 200); assert.equal(p.blind, true); assert.equal(p.run, 1); assert.equal(p.pair, PAIR);
});

test('a market order is checked again at the open it fills on, and rejected if that open is beyond its stop or target', () => {
  const acc = place(P.newAccount(0), { side: 1, type: 'market', stop: 2990, target: 3030 }, 100);
  const r = run(acc, [bar(200, 2985, 2988, 2980, 2986)]);
  assert.equal(r.ev[0].kind, 'rejected'); assert.match(r.ev[0].why, /next candle opened/); assert.equal(r.acc.open.length, 0); assert.equal(r.acc.balance, 10000);
});

test('market fill: the fill candle comes after the open, so its stop and target count, and both = the stop', () => {
  const mk = () => place(P.newAccount(0), { side: 1, type: 'market', stop: 2990, target: 3030 }, 100);
  let r = run(mk(), [bar(200, 3000, 3035, 2995, 3020)]); assert.deepEqual(r.ev.map(e => e.kind), ['filled', 'target']); assert.ok(r.acc.closed[0].pnl > 0);
  r = run(mk(), [bar(200, 3000, 3035, 2985, 3020)]); assert.deepEqual(r.ev.map(e => e.kind), ['filled', 'stop'], 'both reached in one candle: the stop');
  assert.equal(r.acc.closed[0].pnl, -100, 'a stop loses the risk, spread included');
});

test('a limit order fills at its price on a later candle that trades through it, never better; the target never counts on the fill candle', () => {
  const mk = () => place(P.newAccount(0), { side: 1, type: 'limit', price: 2995, stop: 2985, target: 3005 }, 100);
  let r = run(mk(), [bar(200, 3000, 3010, 2996, 3008)]); assert.deepEqual(r.ev, [], 'not reached'); assert.equal(r.acc.orders.length, 1);
  r = run(mk(), [bar(200, 2990, 3010, 2988, 3008)]);   // gapped through the limit and then reached the target
  assert.deepEqual(r.ev.map(e => e.kind), ['filled']); near(r.acc.open[0].entry, 2995 + H(2995), 'filled at the limit, not at the better open');
  r = run(r.acc, [bar(300, 3008, 3009, 3004, 3006)]); assert.deepEqual(r.ev.map(e => e.kind), ['target'], 'the target counts from the next candle');
  r = run(mk(), [bar(200, 3000, 3001, 2984, 2990)]); assert.deepEqual(r.ev.map(e => e.kind), ['filled', 'stop'], 'price passed the limit on its way to the stop: both happen');
  const sell = place(P.newAccount(0), { side: -1, type: 'limit', price: 3010, stop: 3020, target: 2990 }, 100);
  r = run(sell, [bar(200, 3000, 3012, 2999, 3001)]); near(r.acc.open[0].entry, 3010 - H(3010)); assert.equal(r.acc.open[0].side, -1);
});

test('a stop-entry order fills at its price, or at the open if the candle gapped beyond it (the worse one)', () => {
  const mk = () => place(P.newAccount(0), { side: 1, type: 'stop', price: 3010, stop: 3000, target: 3030 }, 100);
  let r = run(mk(), [bar(200, 3005, 3012, 3004, 3011)]); near(r.acc.open[0].entry, 3010 + H(3010));
  r = run(mk(), [bar(200, 3015, 3018, 3013, 3016)]); near(r.acc.open[0].entry, 3015 + H(3015), 'gapped over the stop price: filled at the open');
  r = run(mk(), [bar(200, 3005, 3031, 3004, 3020)]); assert.deepEqual(r.ev.map(e => e.kind), ['filled', 'target'], 'price passed the entry on its way to the target');
  r = run(mk(), [bar(200, 3005, 3031, 2999, 3020)]); assert.deepEqual(r.ev.map(e => e.kind), ['filled', 'stop'], 'the candle also reached the stop: the stop');
  r = run(mk(), [bar(200, 3032, 3040, 3031, 3035)]); assert.equal(r.ev[0].kind, 'rejected', 'gapped beyond the target: no trade');
});

test('later candles: a gap through the stop fills at the open; closing by hand fills at the next open', () => {
  let { acc } = run(place(P.newAccount(0), { side: 1, type: 'market', stop: 2990, target: 3030 }, 100), [bar(200, 3000, 3005, 2996, 3002)]);
  let r = run(acc, [bar(300, 2980, 2985, 2975, 2982)]);
  assert.deepEqual(r.ev.map(e => e.kind), ['stop']); near(r.acc.closed[0].exit, 2980 - H(3000), 'the open, less the half spread set at entry'); assert.ok(r.acc.closed[0].pnl < -150, 'a gap loses more than the risk');
  acc = P.requestClose(acc, acc.open[0].id, 250);
  r = run(acc, [bar(300, 3004, 3040, 2900, 3000)]);
  assert.deepEqual(r.ev.map(e => e.kind), ['closed']); near(r.acc.closed[0].exit, 3004 - H(3000), 'closed at the next open, whatever the candle did after'); assert.equal(r.acc.closed[0].reason, 'closed');
});

test('orders and trades belong to their market and day; flatten closes at the given price and drops orders', () => {
  let acc = place(P.newAccount(0), { side: 1, type: 'market', stop: 2990, target: null }, 100);
  assert.deepEqual(P.stepBar(acc, bar(200, 3000, 3001, 2999, 3000), 'EUR/USD', DATE).events, []); assert.deepEqual(P.stepBar(acc, bar(200, 3000, 3001, 2999, 3000), PAIR, '2026-12-17').events, []);
  acc = run(acc, [bar(200, 3000, 3001, 2999, 3000)]).acc; acc = place(acc, { side: -1, type: 'limit', price: 3020, stop: 3030, target: null }, 200);
  assert.ok(P.hasLive(acc, PAIR, DATE));
  const f = P.flatten(acc, PAIR, DATE, 3006, 300e3, 'day end');
  assert.equal(f.open.length, 0); assert.equal(f.orders.length, 0); assert.equal(f.closed[0].reason, 'day end'); assert.ok(f.closed[0].pnl > 0 && f.balance > 10000); assert.ok(!P.hasLive(f, PAIR, DATE));
  assert.equal(P.cancelOrder(acc, acc.orders[0].id).orders.length, 0);
});

test('the ticket: side of the price for each order type, the stop is needed, risk within the balance', () => {
  const acc = P.newAccount(0), t = { pair: PAIR, side: 1, type: 'market', ref: 3000, stop: 2990, target: 3030, risk: 100 };
  const ok = P.checkDraft(t, acc); assert.ok(ok.ok); assert.ok(Math.abs(ok.order.reward - 100 * (3030 - ok.order.entry - H(3000)) / (ok.order.entry - 2990 + H(3000))) < 0.01, 'reward in pounds, after the exit half spread');
  assert.match(P.checkDraft({ ...t, type: 'limit', price: 3005 }, acc).errors[0], /buy limit goes below/);
  assert.match(P.checkDraft({ ...t, type: 'stop', price: 2995 }, acc).errors[0], /buy stop goes above/);
  assert.match(P.checkDraft({ ...t, side: -1, type: 'limit', price: 2995, stop: 3010, target: 2980 }, acc).errors[0], /sell limit goes above/);
  assert.ok(P.checkDraft({ ...t, type: 'limit', price: 2996 }, acc).ok);
  assert.match(P.checkDraft({ ...t, stop: '' }, acc).errors.join(' '), /stop is needed/);
  assert.match(P.checkDraft({ ...t, risk: 20000 }, acc).errors.join(' '), /more than the balance/);
  assert.match(P.checkDraft({ ...t, ref: null }, acc).errors[0], /no price yet/);
  assert.match(P.checkDraft({ ...t, stop: 3005 }, acc).errors[0], /stop goes below/);
});

test('the account: runs are counted, an abandoned trade is a full loss, a bad store gives a fresh account', () => {
  const store = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  assert.equal(P.loadAccount(store).acc.balance, 10000);
  let acc = P.newAccount(0), r1 = P.startRun(acc, PAIR, DATE), r2 = P.startRun(r1.acc, PAIR, DATE);
  assert.deepEqual([r1.run, r2.run, P.startRun(r2.acc, PAIR, '2026-12-17').run], [1, 2, 1]);
  acc = run(place(r2.acc, { side: 1, type: 'market', stop: 2990, target: null }, 100), [bar(200, 3000, 3001, 2999, 3000)]).acc;
  acc = place(acc, { side: 1, type: 'limit', price: 2995, stop: 2990, target: null }, 200);
  P.saveAccount(store, acc);
  const back = P.loadAccount(store);
  assert.equal(back.abandoned, 1); assert.equal(back.acc.open.length, 0); assert.equal(back.acc.orders.length, 0);
  assert.equal(back.acc.closed[0].reason, 'abandoned'); assert.ok(back.acc.closed[0].pnl <= -100, 'left open when the page closed: a full loss');
  assert.equal(back.acc.runs[`${PAIR}|${DATE}`], 2);
  store.v = '{bad'; assert.equal(P.loadAccount(store).acc.closed.length, 0);
});

test('the record splits first-look blind days from everything else', () => {
  const t = (pnl, blind, run, seen) => ({ pnl, r: pnl / 100, blind, run, seen });
  const r = P.record({ closed: [t(100, true, 1), t(-100, true, 1), t(200, true, 2), t(300, false, 1)] });
  assert.equal(r.all.trades, 4); assert.equal(r.firstLook.trades, 2); assert.equal(r.firstLook.net, 0); assert.equal(r.seen.trades, 2); assert.equal(r.seen.net, 500);
  const w = P.record({ closed: [t(100, true, 1), t(400, true, 1, true)] }); assert.equal(w.firstLook.trades, 1, 'a trade after a rewind is not a first look'); assert.equal(w.seen.net, 400);
  // the mark travels from the clock to the order to the trade
  let a = P.placeOrder(P.newAccount(0), { pair: PAIR, side: 1, type: 'market', stop: 2990, risk: 100 }, 100, { ...meta, seen: true });
  a = P.stepBar(a, bar(200, 3000, 3005, 2995, 3001), PAIR, DATE).acc; assert.equal(a.open[0].seen, true);
  assert.equal(P.record(P.newAccount(0)).all.trades, 0);
});

test('snap levels: stops from the losing side, targets from the winning side, nearest first, hidden lines left out', () => {
  const rows = [3040, 3020, 3020, 3010, 2990, 2980, 2960].map((cp, i) => ({ cp, label: `L${i}`, off: cp === 2990 }));
  const b = P.snapLevels(rows, 3000, 1, 2);
  assert.deepEqual(b.stops.map(x => x.cp), [2980, 2960]); assert.deepEqual(b.targets.map(x => x.cp), [3010, 3020]);
  const s = P.snapLevels(rows, 3000, -1);
  assert.deepEqual(s.stops.map(x => x.cp), [3010, 3020, 3040], 'one per price'); assert.deepEqual(s.targets.map(x => x.cp), [2980, 2960]);
  assert.deepEqual(P.snapLevels(rows, null, 1), { stops: [], targets: [] });
});

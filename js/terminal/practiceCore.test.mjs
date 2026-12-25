// node js/terminal/practiceCore.test.mjs: the practice account's rules (sizing by risk, fills with the spread, when a stop or target counts as hit, the store).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newAccount, loadAccount, saveAccount, PRACTICE_KEY, START_BALANCE, halfSpread, checkTicket, openPosition, markToMarket, findExit, closePosition, modifyPosition, stats, gbp, defaultBracket, daysToCover } from './practiceCore.js';
import { defaultSpread } from '../deskPaperTrades.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const T0 = Date.parse('2026-12-18T10:00:00Z');
let acc = newAccount(T0);
ok(acc.balance === START_BALANCE && acc.open.length === 0 && acc.closed.length === 0, 'a new account: £10,000, nothing open');

// spread: the desk paper-trade default, half each way
ok(near(halfSpread('EURUSD', 1.1), defaultSpread('EURUSD', 1.1) / 2) && near(halfSpread('EURUSD', 1.1), 0.00015), 'EURUSD: 3 pips round trip, 1.5 each way');
ok(near(halfSpread('GOLD', 3000), 3000 * 3 / 1e4 / 2), 'gold: basis points of price');

// a buy: fills above mid, sized so the stop loses the risk
const t = checkTicket({ inst: 'EURUSD', side: 1, mid: 1.1, stop: 1.098, target: 1.104, risk: 100 }, acc);
ok(t.ok && near(t.order.entry, 1.10015) && near((Math.abs(t.order.entry - t.order.stop) + t.order.half) * t.order.units, 100), 'buy fills at mid + half spread; (stop distance + exit half spread) x size = risk');
ok(near(t.order.costGbp, Math.round(0.0003 * t.order.units * 100) / 100), 'spread cost in pounds is shown');
const s = checkTicket({ inst: 'EURUSD', side: -1, mid: 1.1, stop: 1.102, target: 1.096, risk: 50 }, acc);
ok(s.ok && near(s.order.entry, 1.09985), 'sell fills at mid - half spread');
ok(!checkTicket({ inst: 'EURUSD', side: 1, mid: 1.1, stop: 1.101, risk: 100 }, acc).ok, 'a buy with its stop above the price is refused');
ok(/below the price/.test(checkTicket({ inst: 'EURUSD', side: 1, mid: 1.1, stop: 1.101, risk: 100 }, acc).errors[0]), 'and says why');
ok(!checkTicket({ inst: 'EURUSD', side: -1, mid: 1.1, stop: 1.102, target: 1.103, risk: 100 }, acc).ok, 'a sell with its target above the price is refused');
ok(!checkTicket({ inst: 'EURUSD', side: 1, mid: 1.1, stop: 1.098, risk: 20000 }, acc).ok && !checkTicket({ inst: 'EURUSD', side: 1, mid: 1.1, stop: 1.098, risk: 0 }, acc).ok, 'risk above the balance or at 0 is refused');
ok(!checkTicket({ inst: 'EURUSD', side: 1, mid: null, stop: 1.098, risk: 100 }, acc).ok && !checkTicket({ inst: 'EURUSD', side: 1, mid: 1.1, risk: 100 }, acc).ok, 'no price or no stop: refused');
ok(checkTicket({ inst: 'EURUSD', side: 1, mid: 1.1, stop: 1.098, target: '', risk: 100 }, acc).order.target === null, 'a target is optional');

// open, mark, close by hand
acc = openPosition(acc, t.order, T0);
const p = acc.open[0];
ok(acc.open.length === 1 && p.id === 'p1' && p.openedAt === T0, 'opened');
const mk = markToMarket(p, 1.1);
ok(mk.pnl < 0 && near(mk.pnl, Math.round(-0.0003 * p.units * 100) / 100), 'at the same mid the trade is down exactly the spread');
ok(markToMarket(p, null).pnl === null, 'no price: no mark');

// exits on 5-minute bars
const bar = (min, o, h, l, c) => ({ time: T0 / 1000 + min * 60, open: o, high: h, low: l, close: c });
ok(findExit(p, [bar(0, 1.1, 1.2, 1.0, 1.1)]) !== null, 'a bar starting at the entry moment counts');
ok(findExit(p, [bar(-5, 1.1, 1.2, 1.0, 1.1)]) === null, 'the bar the trade was opened in does not count (its high and low may have come first)');
ok(findExit(p, [bar(5, 1.1, 1.101, 1.099, 1.1)]) === null, 'nothing touched: still open');
const st1 = findExit(p, [bar(5, 1.1, 1.101, 1.0979, 1.098)]);
ok(st1.reason === 'stop' && st1.exit === p.stop && !st1.gap, 'stop touched: filled at the stop');
const tg = findExit(p, [bar(5, 1.1, 1.1045, 1.0995, 1.104)]);
ok(tg.reason === 'target' && tg.exit === p.target, 'target touched: filled at the target');
ok(findExit(p, [bar(5, 1.1, 1.105, 1.097, 1.1)]).reason === 'stop', 'both in one bar: the stop');
const gp = findExit(p, [bar(5, 1.095, 1.096, 1.094, 1.095)]);
ok(gp.reason === 'stop' && gp.exit === 1.095 && gp.gap, 'a bar that opens through the stop fills at its open (a gap)');
ok(findExit(p, [bar(10, 1.1, 1.1045, 1.0995, 1.104), bar(5, 1.1, 1.101, 1.0979, 1.098)]).reason === 'stop', 'bars in any order are read oldest first');
ok(findExit(p, [], { mid: 1.0979, at: T0 + 1 }).reason === 'stop' && findExit(p, [], { mid: 1.1041 }).reason === 'target' && findExit(p, [], { mid: 1.1 }) === null, 'the live price is checked too');

// closing: the stop loses exactly the risk, the exit half spread included
const lost = closePosition(acc, 'p1', p.stop, T0 + 600e3, 'stop');
ok(lost.open.length === 0 && lost.closed.length === 1 && lost.closed[0].pnl === -100 && lost.closed[0].r === -1 && lost.closed[0].reason === 'stop', 'stopped out: exactly the risk, spread included');
ok(near(lost.balance, START_BALANCE + lost.closed[0].pnl, 1e-6), 'the balance moves by the profit');
ok(closePosition(acc, 'nope', 1.1) === acc && closePosition(acc, 'p1', null) === acc, 'an unknown trade or no price changes nothing');
const won = closePosition(acc, 'p1', p.target, T0 + 600e3, 'target');
ok(near(won.closed[0].r, Math.round((p.target - 0.00015 - p.entry) / (p.entry - p.stop + 0.00015) * 100) / 100) && won.closed[0].pnl > 0, 'a target exit: R after both half spreads');

// moving the stop and the target
ok(modifyPosition(acc, 'p1', { stop: 1.0995 }, 1.1).ok && modifyPosition(acc, 'p1', { stop: 1.0995 }, 1.1).acc.open[0].stop === 1.0995, 'the stop can move');
ok(modifyPosition(acc, 'p1', { stop: 1.1002 }, 1.1005).ok, 'past the entry too (locking in profit), while below the price');
ok(!modifyPosition(acc, 'p1', { stop: 1.1006 }, 1.1005).ok, 'but not above the price');
ok(!modifyPosition(acc, 'p1', { target: 1.099 }, 1.1).ok && modifyPosition(acc, 'p1', { target: null }, 1.1).acc.open[0].target === null, 'the target stays above the price, or is removed');
ok(!modifyPosition(acc, 'zz', { stop: 1 }).ok, 'an unknown trade is refused');

// a moved stop or target counts only from when it was moved: 10:05 to 10:10 dips to 1.0985, the stop goes from 1.098 to 1.099 at 10:21
{
  const at = T0 + 21 * 60e3, bars = [bar(5, 1.1, 1.101, 1.0985, 1.1005), bar(10, 1.1005, 1.1032, 1.1, 1.1008)];
  const up = modifyPosition(acc, 'p1', { stop: 1.099 }, 1.1005, at).acc.open[0];
  ok(findExit(up, bars) === null, 'a bar before the move is not tested against the new stop');
  ok(findExit(up, [...bars, bar(20, 1.1, 1.101, 1.0985, 1.1)]) === null && findExit(up, [bar(20, 1.1, 1.101, 1.0975, 1.1)]).exit === 1.098, 'in the bar of the move only a touch of the further stop is certain');
  const hit = findExit(up, [...bars, bar(25, 1.1, 1.101, 1.0985, 1.1)]);
  ok(hit.reason === 'stop' && hit.exit === 1.099 && hit.at === T0 + 25 * 60e3, 'later bars are tested against the new stop');
  const tg2 = modifyPosition(acc, 'p1', { target: 1.103 }, 1.1005, at).acc.open[0];
  ok(findExit(tg2, bars) === null && findExit(tg2, [bar(25, 1.1, 1.1031, 1.0995, 1.1)]).exit === 1.103, 'the same for a target pulled in over an earlier high');
  const wide = modifyPosition(acc, 'p1', { stop: 1.09 }, 1.1005, at).acc.open[0];
  ok(findExit(wide, [bar(5, 1.1, 1.101, 1.0979, 1.098)]).exit === 1.098, 'a stop widened later does not undo a hit on the old one');
  const old = { ...p, stop: 1.099 }; delete old.sets;
  ok(findExit(old, [bar(5, 1.1, 1.101, 1.0985, 1.1)]).exit === 1.099, 'a trade kept from before the times were recorded still works');
}

// the record
const rec = stats(closePosition(openPosition(won, s.order, T0), 'p2', 1.101, T0 + 1, 'closed'));
ok(rec.trades === 2 && rec.wins === 1 && rec.winRate === 50 && rec.best > 0 && rec.worst < 0, 'trades, win rate, best and worst');
ok(stats(newAccount()).trades === 0 && stats(newAccount()).winRate === null, 'no trades: no rate');

// the store
{
  const m = new Map(), st = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  ok(loadAccount(st).balance === START_BALANCE, 'nothing stored: a fresh account');
  saveAccount(st, acc); const back = loadAccount(st); ok(back.open.length === 1 && near(back.open[0].units, p.units), 'saved and read back');
  m.set(PRACTICE_KEY, '{bad'); ok(loadAccount(st).open.length === 0, 'a corrupt store gives a fresh account');
  m.set(PRACTICE_KEY, JSON.stringify({ ...acc, open: [{ id: 'x' }, ...acc.open] })); ok(loadAccount(st).open.length === 1, 'a malformed trade is dropped');
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  ok(loadAccount(bad).balance === START_BALANCE && saveAccount(bad, acc) === false, 'a blocked store never throws');
}

// helpers
ok(gbp(1234.5) === '£1,234.50' && gbp(-80) === '−£80.00' && gbp(12, true) === '+£12.00' && gbp(null) === '–', 'pounds as text');
const br = defaultBracket('EURUSD', [{ high: 1.101, low: 1.099 }, { high: 1.102, low: 1.1 }], 1.1, 1);
ok(near(br.stop, 1.1 - 0.003) && near(br.target, 1.1 + 0.006), 'default stop 1.5 x the average bar range, target twice that');
ok(defaultBracket('EURUSD', [], 1.1, -1).stop > 1.1, 'a sell\'s default stop is above the price');
ok(daysToCover([{ openedAt: T0 }], T0 + 3600e3) === 2 && daysToCover([{ openedAt: T0 - 5 * 86400e3 }], T0) === 6 && daysToCover([{ openedAt: 0 }], T0) === 10, 'bars asked for cover the oldest trade, 2 to 10 days');

// the page: no real orders anywhere
const src = fs.readFileSync(path.join(ROOT, 'js/terminal/practiceView.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'js/terminal/practiceCore.js'), 'utf8');
ok(!/method:\s*'POST'|\/api\/(oanda|ibkr|trade|order|broker)/i.test(src), 'the practice account sends nothing to a broker or the server');
ok(/no real orders/i.test(src) && /counts as the stop/.test(src), 'the panel says it is practice and how fills work');
console.log(`practiceCore: ${n} checks OK`);

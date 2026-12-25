// js/terminal/oiPracticeCore.js: the PURE half of the OI Replay tab's practice account (owner 2026-12-20: "build the order ticket and practice account").
// No DOM, no fetch, no real orders: nothing here reaches a broker or the server. The DOM half is oiPracticeView.js.
//
// It is a REPLAY account: trades are placed while a past day is played forward, so it is kept apart from the Chart tab's practice account
// (practiceCore.js, which trades live prices). The money rules are that account's, reused unchanged: pounds, £10,000 to start, a trade sized by RISK
// (size = risk / distance from entry to stop), a buy filled at mid + half a conservative spread and closed at mid - half (checkTicket, markToMarket,
// closePosition, findExit).
//
// What a replay adds is the order of events, and every rule below is written so the replay cannot flatter a trade (the repo's intrabar-lookahead rule:
// no decision may use information from the bar it fills on):
//   - You decide at the clock, having seen the candle that just closed. A MARKET order therefore fills at the NEXT candle's open, never at the close you saw.
//   - A LIMIT order fills on a later candle that trades through its price, at its price (never better, even on a gap through it).
//   - A STOP-ENTRY order fills on a later candle that trades through its price, at its price or at that candle's open if it gapped beyond (the worse one).
//   - Stops and targets are checked candle by candle from the fill on. A candle that opens beyond the stop fills at its open. A candle that reaches both the
//     stop and the target counts as the stop. On the candle a resting order fills on, the stop counts if the candle reached it; the target counts only for a
//     stop-entry order, and only if the stop was not reached too (for a limit order the order inside that candle is unknown, so it never counts).
//   - Closing by hand is an order too: it closes at the next candle's open.
//   - A trade still open at the day's last candle closes at that candle's close. Going back in time, or leaving the day, closes it at the clock's price first.
//   - A trade left open when the page is closed counts as a full loss (its outcome cannot be known, and anything kinder could be gamed by reloading).
//   - Closed trades are never removed by rewinding. Each carries whether the day was BLIND and which RUN of that day it was (1 = the first time this
//     browser replayed it), so the record can be read on first-look blind days alone. A trade placed after a rewind, or after the date was shown,
//     is marked SEEN: the candles ahead were already known, so it is not a first look.
import { checkTicket, openPosition, closePosition, markToMarket, findExit, stats, START_BALANCE } from './practiceCore.js';

export const OI_PRACTICE_KEY = 'deskOiPractice:v1';
export const ORDER_TYPES = [['market', 'Market'], ['limit', 'Limit'], ['stop', 'Stop']];
const fin = v => v != null && v !== '' && Number.isFinite(+v);

/** The OI Replay market key -> the desk key the spread table knows ('XAU/USD' -> 'GOLD', 'EUR/USD' -> 'EURUSD'). */
const DESK = { 'XAU/USD': 'GOLD', NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000', 'XAG/USD': 'SILVER', 'XCU/USD': 'COPPER', 'XPT/USD': 'PLATINUM',
  'XPD/USD': 'PALLADIUM', WTICO_USD: 'WTI', BCO_USD: 'BRENT', NATGAS_USD: 'NATGAS', SOYBN_USD: 'SOYBEAN', CORN_USD: 'CORN', WHEAT_USD: 'WHEAT' };
export const deskInst = pair => DESK[pair] ?? String(pair ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();

// ── the account ─────────────────────────────────────────────────────────────
export const newAccount = (now = Date.now()) => ({ v: 1, start: START_BALANCE, balance: START_BALANCE, seq: 0, createdAt: now, open: [], closed: [], orders: [], runs: {} });
const okPos = p => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.pair === 'string' && (p.side === 1 || p.side === -1) && [p.entry, p.stop, p.units, p.risk, p.openedAt, p.half].every(fin);
/**
 * The account this browser keeps. Anything malformed gives a fresh account. A trade or order found still open belongs to a replay that was abandoned
 * (the page was closed mid-day): the trade is closed at its stop, a full loss, and the order is dropped. Returns { acc, abandoned }.
 */
export function loadAccount(store, now = Date.now()) {
  let o = null; try { o = JSON.parse(store?.getItem(OI_PRACTICE_KEY) ?? 'null'); } catch { o = null; }
  if (!o || o.v !== 1 || !fin(o.balance) || !fin(o.start) || !Array.isArray(o.open) || !Array.isArray(o.closed)) return { acc: newAccount(now), abandoned: 0 };
  let acc = { ...o, seq: fin(o.seq) ? +o.seq : 0, open: o.open.filter(okPos), closed: o.closed.filter(t => okPos(t) && [t.exit, t.closedAt, t.pnl].every(fin)), orders: [], runs: o.runs && typeof o.runs === 'object' ? o.runs : {} };
  const left = acc.open.length;
  for (const p of [...acc.open]) acc = closePosition(acc, p.id, p.stop, p.openedAt, 'abandoned');
  return { acc, abandoned: left };
}
export function saveAccount(store, acc) { try { store?.setItem(OI_PRACTICE_KEY, JSON.stringify(acc)); return true; } catch { return false; } }
/** Start a replay of a day: counts the run (1 = the first time this browser has replayed that market's day). Returns { acc, run }. */
export function startRun(acc, pair, date) {
  const k = `${pair}|${date}`, run = (acc.runs?.[k] ?? 0) + 1;
  return { acc: { ...acc, runs: { ...(acc.runs ?? {}), [k]: run } }, run };
}

// ── the ticket ──────────────────────────────────────────────────────────────
/**
 * Check a ticket. t = { pair, side: 1 | -1, type: 'market' | 'limit' | 'stop', price (limit / stop), ref (the last close shown), stop, target, risk }.
 * A market order is checked against the last close only as an indication: it is checked again, and sized, at the open it actually fills on.
 * Returns { ok, errors, order } (order: the indicative fill, size and spread cost).
 */
export function checkDraft(t, acc) {
  const type = ORDER_TYPES.some(([k]) => k === t?.type) ? t.type : 'market', errors = [];
  if (!fin(t?.ref) || +t.ref <= 0) return { ok: false, errors: ['There is no price yet: step the replay forward.'], order: null };
  if (type !== 'market') {
    if (!fin(t.price) || +t.price <= 0) errors.push('Give the order a price.');
    else if (type === 'limit' && t.side * (+t.price - +t.ref) >= 0) errors.push(t.side === 1 ? 'A buy limit goes below the price.' : 'A sell limit goes above the price.');
    else if (type === 'stop' && t.side * (+t.price - +t.ref) <= 0) errors.push(t.side === 1 ? 'A buy stop goes above the price.' : 'A sell stop goes below the price.');
    if (errors.length) return { ok: false, errors, order: null };
  }
  const r = checkTicket({ inst: deskInst(t.pair), side: t.side, mid: type === 'market' ? +t.ref : +t.price, stop: t.stop, target: t.target, risk: t.risk }, acc);
  return r.ok ? { ok: true, errors: [], order: { ...r.order, type, reward: r.order.target == null ? null : markToMarket(r.order, r.order.target).pnl } } : r;
}
/** Rest a checked ticket as an order, placed at clock time placedT (chart seconds). meta = { pair, date, blind, run, seen } (seen: the clock has gone back, or the date was shown, since the run began). Returns the new account. */
export function placeOrder(acc, t, placedT, meta) {
  const seq = (acc.seq ?? 0) + 1, type = ORDER_TYPES.some(([k]) => k === t.type) ? t.type : 'market';
  const o = { id: `o${seq}`, pair: meta.pair, date: meta.date, blind: !!meta.blind, run: meta.run ?? 1, seen: !!meta.seen, side: t.side, type, price: type === 'market' ? null : +t.price,
    stop: +t.stop, target: t.target == null || t.target === '' ? null : +t.target, risk: +t.risk, placedT };
  return { ...acc, seq, orders: [...(acc.orders ?? []), o] };
}
export const cancelOrder = (acc, id) => ({ ...acc, orders: (acc.orders ?? []).filter(o => o.id !== id) });
/** Ask to close a trade by hand at clock time T: it closes at the next candle's open. */
export const requestClose = (acc, id, T) => ({ ...acc, open: acc.open.map(p => (p.id === id ? { ...p, closeReq: T } : p)) });

// ── one candle ──────────────────────────────────────────────────────────────
const mine = (x, pair, date) => x.pair === pair && x.date === date;
/**
 * Play ONE new candle ({ time (chart seconds), open, high, low, close }) into the account for a market's day. Candles must be fed in order, each once.
 * Returns { acc, events }: events = [{ kind: 'filled' | 'rejected' | 'stop' | 'target' | 'closed', id, ... }] in the order they happened.
 */
export function stepBar(acc, b, pair, date) {
  const events = [], at = b.time * 1000;
  // 1. trades already open: a close asked for earlier, then the stop and target
  for (const p of acc.open.filter(x => mine(x, pair, date))) {
    if (fin(p.closeReq) && p.closeReq < b.time) { acc = closePosition(acc, p.id, b.open, at, 'closed'); events.push({ kind: 'closed', id: p.id }); continue; }
    const x = findExit(p, [b]);
    if (x) { acc = closePosition(acc, p.id, x.exit, at, x.reason); events.push({ kind: x.reason, id: p.id }); }
  }
  // 2. orders placed before this candle
  for (const o of (acc.orders ?? []).filter(x => mine(x, pair, date) && x.placedT < b.time)) {
    let mid = null;
    if (o.type === 'market') mid = b.open;
    else if (o.type === 'limit') { if (o.side === 1 ? b.low <= o.price : b.high >= o.price) mid = o.price; }
    else if (o.side === 1 ? b.high >= o.price : b.low <= o.price) mid = o.side === 1 ? Math.max(o.price, b.open) : Math.min(o.price, b.open);
    if (mid == null) continue;
    acc = cancelOrder(acc, o.id);
    const r = checkTicket({ inst: deskInst(pair), side: o.side, mid, stop: o.stop, target: o.target, risk: o.risk }, acc);
    if (!r.ok) { events.push({ kind: 'rejected', id: o.id, why: o.type === 'market' ? `The next candle opened at a price where the order no longer made sense: ${r.errors[0]}` : r.errors[0] }); continue; }
    const before = acc.seq;
    // a market order opens at this candle's open, so the whole candle comes after it; a resting order filled somewhere inside it
    acc = openPosition(acc, { ...r.order, pair, date, blind: o.blind, run: o.run, seen: !!o.seen, type: o.type, placedT: o.placedT, fillT: b.time }, o.type === 'market' ? at : at + 1);
    const p = acc.open.find(x => x.id === `p${before + 1}`);
    events.push({ kind: 'filled', id: p.id, order: o.id, entry: p.entry });
    const worst = p.side === 1 ? b.low : b.high, best = p.side === 1 ? b.high : b.low;
    const hitStop = p.side * (worst - p.stop) <= 0, hitTarget = p.target != null && p.side * (best - p.target) >= 0;
    if (hitStop) { acc = closePosition(acc, p.id, p.stop, at, 'stop'); events.push({ kind: 'stop', id: p.id, sameBar: true }); }
    else if (hitTarget && o.type !== 'limit') { acc = closePosition(acc, p.id, p.target, at, 'target'); events.push({ kind: 'target', id: p.id, sameBar: true }); }
  }
  return { acc, events };
}
/** Close every open trade of a market's day at a mid price and drop its resting orders. reason: 'day end' | 'rewound' | 'left'. */
export function flatten(acc, pair, date, mid, at, reason) {
  for (const p of acc.open.filter(x => mine(x, pair, date))) acc = closePosition(acc, p.id, mid, at, reason);
  return { ...acc, orders: (acc.orders ?? []).filter(o => !mine(o, pair, date)) };
}
export const hasLive = (acc, pair, date) => acc.open.some(x => mine(x, pair, date)) || (acc.orders ?? []).some(x => mine(x, pair, date));

// ── the record ──────────────────────────────────────────────────────────────
/** The record, three ways: every closed trade, first-look blind days only (the honest sample), and the rest. */
export function record(acc) {
  const c = acc?.closed ?? [], isFirst = t => t.blind && t.run === 1 && !t.seen, first = c.filter(isFirst);
  return { all: stats({ closed: c }), firstLook: stats({ closed: first }), seen: stats({ closed: c.filter(t => !isFirst(t)) }) };
}
/** Open profit at a mid price, in pounds (after the exit half spread). */
export const openPnl = (acc, mid) => acc.open.reduce((s, p) => s + (markToMarket(p, mid).pnl ?? 0), 0);

/**
 * Levels to snap a stop or target to: the nearest shown lines on the losing side of the price (stops) and on the winning side (targets), nearest first.
 * rows = the levels panel's rows ({ cp, label }); returns { stops: [{ cp, label }], targets: [...] }, up to n each, one per price.
 */
export function snapLevels(rows, price, side, n = 3) {
  if (!fin(price) || (side !== 1 && side !== -1)) return { stops: [], targets: [] };
  const uniq = xs => xs.filter((r, i) => xs.findIndex(q => q.cp === r.cp) === i).slice(0, n).map(r => ({ cp: r.cp, label: r.label }));
  const xs = (rows ?? []).filter(r => fin(r.cp) && !r.off && r.cp !== +price);
  const below = xs.filter(r => r.cp < price).sort((a, b) => b.cp - a.cp), above = xs.filter(r => r.cp > price).sort((a, b) => a.cp - b.cp);
  return side === 1 ? { stops: uniq(below), targets: uniq(above) } : { stops: uniq(above), targets: uniq(below) };
}

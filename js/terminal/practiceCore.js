// js/terminal/practiceCore.js: the PURE half of the Chart tab's practice trading account (owner 2026-12-18). No DOM, no fetch, no real orders: nothing here
// reaches a broker. The DOM half is practiceView.js.
//
// The account is in pounds and starts at £10,000. A trade is sized by RISK: you say how many pounds you lose if the stop is hit, and the size follows
// (size = risk / what a stop costs per unit: the distance from entry to stop plus the half spread paid on the way out, in pounds per price unit). So every market is traded the same way and no currency conversion is needed; the
// pounds are practice pounds, not what a broker would charge for that size.
//
// Fills, written to flatter nothing:
//   - prices are the terminal's OANDA MID bars. A buy fills at mid + half the spread, a sell at mid - half; an exit gives up the other half.
//   - the spread is the desk paper-trade default (js/deskPaperTrades.js defaultSpread: 3 pips on FX, 2 to 25 basis points elsewhere), wider than OANDA's
//     usual spread on the majors, so practice results lean pessimistic.
//   - stops and targets are checked on 5-minute bars that START after the trade was opened (the entry bar's high and low may have come before the entry), and
//     on the live price while the chart is open. A bar that opens beyond the stop fills at that bar's open (a gap). A bar that touches both the stop and the
//     target counts as the stop.
//   - a stop or target that is moved counts from when it was moved: each bar is tested against the levels in force when it started. In the bar of the move itself
//     only what every set of levels agrees on counts (the furthest stop, the furthest target), since the bar does not say what came first.
import { defaultSpread } from '../deskPaperTrades.js';

export const PRACTICE_KEY = 'deskPractice:v1';
export const START_BALANCE = 10000;
export const BAR_SEC = 300;   // the 5-minute bars the exits are checked on
const fin = v => v != null && v !== '' && Number.isFinite(+v);
const r2 = v => Math.round(v * 100) / 100;

export const newAccount = (now = Date.now()) => ({ v: 1, start: START_BALANCE, balance: START_BALANCE, seq: 0, createdAt: now, open: [], closed: [] });

const okPos = p => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.inst === 'string' && (p.side === 1 || p.side === -1) && [p.entry, p.stop, p.units, p.risk, p.openedAt, p.half].every(fin) && (p.target == null || fin(p.target));
const okClosed = t => okPos(t) && [t.exit, t.closedAt, t.pnl].every(fin);
/** The account this browser keeps; anything missing or malformed gives a fresh account rather than a broken chart. */
export function loadAccount(store, now = Date.now()) {
  let o = null; try { o = JSON.parse(store?.getItem(PRACTICE_KEY) ?? 'null'); } catch { o = null; }
  if (!o || o.v !== 1 || !fin(o.balance) || !fin(o.start) || !Array.isArray(o.open) || !Array.isArray(o.closed)) return newAccount(now);
  return { ...o, seq: fin(o.seq) ? +o.seq : 0, open: o.open.filter(okPos), closed: o.closed.filter(okClosed) };
}
export function saveAccount(store, acc) { try { store?.setItem(PRACTICE_KEY, JSON.stringify(acc)); return true; } catch { return false; } }

/** Half the round-trip spread for a market at a price, in price units. */
export const halfSpread = (inst, price) => defaultSpread(inst, price) / 2;

/** Where a stop and a target start: 1.5 x the average range of the last 14 bars on the chart (at least 4 spreads) for the stop, twice that for the target. */
export function defaultBracket(inst, bars, mid, side) {
  const xs = (bars ?? []).slice(-14).filter(b => fin(b?.high) && fin(b?.low)), avg = xs.length ? xs.reduce((s, b) => s + (b.high - b.low), 0) / xs.length : 0;
  const d = Math.max(avg * 1.5, defaultSpread(inst, mid) * 4, Math.abs(mid) * 1e-4);
  return { stop: mid - side * d, target: mid + side * 2 * d };
}

/**
 * Check a new trade. t = { inst, side: 1 | -1, mid, stop, target (optional), risk (£) }, acc = the account.
 * Returns { ok, errors, order } where order carries the fill price, the half spread, the size and the spread cost in pounds.
 */
export function checkTicket(t, acc) {
  const errors = [], side = t?.side, mid = +t?.mid, stop = +t?.stop, target = t?.target == null || t.target === '' ? null : +t.target, risk = +t?.risk;
  if (side !== 1 && side !== -1) errors.push('Choose buy or sell.');
  if (!fin(t?.mid) || mid <= 0) errors.push('There is no live price for this market.');
  if (!fin(t?.risk) || risk <= 0) errors.push('Risk must be a number of pounds above 0.');
  else if (acc && risk > acc.balance) errors.push(`Risk can't be more than the balance (£${acc.balance.toFixed(2)}).`);
  if (!fin(t?.stop)) errors.push('A stop is needed: it sets the size.');
  if (target != null && !Number.isFinite(target)) errors.push('Target must be a price, or left empty.');
  if (errors.length) return { ok: false, errors, order: null };
  const half = halfSpread(t.inst, mid), entry = mid + side * half;
  if (side * (entry - stop) <= 0) errors.push(side === 1 ? 'For a buy the stop goes below the price.' : 'For a sell the stop goes above the price.');
  if (target != null && side * (target - entry) <= 0) errors.push(side === 1 ? 'For a buy the target goes above the price.' : 'For a sell the target goes below the price.');
  if (errors.length) return { ok: false, errors, order: null };
  const units = risk / (Math.abs(entry - stop) + half);   // a stop exits at stop -/+ half the spread, so the loss there is the risk, spread included
  return { ok: true, errors: [], order: { inst: t.inst, side, entry, stop, target, risk: r2(risk), half, units, costGbp: r2(2 * half * units) } };
}

/** Open a checked order. Returns the new account (the old one is not changed). */
export function openPosition(acc, order, now = Date.now()) {
  const seq = (acc.seq ?? 0) + 1;
  return { ...acc, seq, open: [...acc.open, { id: `p${seq}`, ...order, openedAt: now, sets: [{ at: now, stop: order.stop, target: order.target ?? null }] }] };
}

/** A position's profit now, at a mid price: pounds after the exit half spread, and in R (multiples of the risk). */
export function markToMarket(p, mid) {
  if (!fin(mid)) return { pnl: null, r: null, exit: null };
  const exit = +mid - p.side * p.half, pnl = p.side * (exit - p.entry) * p.units;
  return { pnl: r2(pnl), r: Math.round(pnl / p.risk * 100) / 100, exit };
}

/** The stop and target in force when a 5-minute bar starts (first), and the ones a touch in that bar is certain to have hit (sure: the furthest of every set in force in it). */
function levelsIn(p, at) {
  const sets = Array.isArray(p.sets) && p.sets.length ? p.sets : [p], end = at + BAR_SEC * 1000;
  const first = sets.filter(s => !(s.at > at)).at(-1) ?? sets[0], xs = [first, ...sets.filter(s => s.at > at && s.at < end)];
  const far = (vs, dir) => (dir > 0 ? Math.max(...vs) : Math.min(...vs));
  return { first, sure: { stop: far(xs.map(s => s.stop), -p.side), target: xs.some(s => s.target == null) ? null : far(xs.map(s => s.target), p.side) } };
}

/**
 * Was the stop or target hit? bars = 5-minute bars ({ time: sec, open, high, low, close }, any order) and/or a live mid (live = { mid, at }).
 * Only bars that start after the entry count, each against the stop and target in force at the time (p.sets). Returns { level, exit (mid price), at (ms), reason: 'stop' | 'target' } or null.
 */
export function findExit(p, bars, live = null) {
  const start = p.openedAt / 1000, xs = (bars ?? []).filter(b => b && [b.time, b.open, b.high, b.low].every(fin) && +b.time >= start).sort((a, b) => a.time - b.time);
  const hitStop = (x, s = p) => p.side * (x - s.stop) <= 0, hitTarget = (x, s = p) => s.target != null && p.side * (x - s.target) >= 0;
  for (const b of xs) {
    const at = b.time * 1000, { first, sure } = levelsIn(p, at);
    if (hitStop(+b.open, first)) return { reason: 'stop', exit: +b.open, at, gap: true };                // opened through the stop
    if (hitTarget(+b.open, first)) return { reason: 'target', exit: +b.open, at, gap: true };
    const worst = p.side === 1 ? +b.low : +b.high, best = p.side === 1 ? +b.high : +b.low;
    if (hitStop(worst, sure)) return { reason: 'stop', exit: sure.stop, at };                               // both in one bar: the stop first
    if (hitTarget(best, sure)) return { reason: 'target', exit: sure.target, at };
  }
  if (live && fin(live.mid)) {
    if (hitStop(+live.mid)) return { reason: 'stop', exit: +live.mid, at: live.at ?? Date.now() };
    if (hitTarget(+live.mid)) return { reason: 'target', exit: +live.mid, at: live.at ?? Date.now() };
  }
  return null;
}

/** Close a position at a mid price. reason: 'stop' | 'target' | 'closed'. Returns the new account; an unknown id changes nothing. */
export function closePosition(acc, id, mid, at = Date.now(), reason = 'closed') {
  const p = acc.open.find(x => x.id === id); if (!p || !fin(mid)) return acc;
  const m = markToMarket(p, mid);
  const done = { ...p, exit: m.exit, closedAt: at, pnl: m.pnl, r: m.r, reason };
  return { ...acc, balance: r2(acc.balance + m.pnl), open: acc.open.filter(x => x.id !== id), closed: [done, ...acc.closed].slice(0, 500) };
}

/** Move a stop or target. The stop must stay on the losing side of the live price and the target on the winning side. The time of the move is kept (sets), so earlier bars are never tested against it. Returns { ok, error, acc }. */
export function modifyPosition(acc, id, { stop, target } = {}, mid = null, now = Date.now()) {
  const p = acc.open.find(x => x.id === id); if (!p) return { ok: false, error: 'That trade is no longer open.', acc };
  const s = stop === undefined ? p.stop : +stop, t = target === undefined ? p.target : target == null || target === '' ? null : +target, ref = fin(mid) ? +mid : p.entry;
  if (!Number.isFinite(s) || p.side * (ref - s) <= 0) return { ok: false, error: p.side === 1 ? 'The stop has to stay below the price.' : 'The stop has to stay above the price.', acc };
  if (t != null && (!Number.isFinite(t) || p.side * (t - ref) <= 0)) return { ok: false, error: p.side === 1 ? 'The target has to stay above the price.' : 'The target has to stay below the price.', acc };
  return { ok: true, error: '', acc: { ...acc, open: acc.open.map(x => (x.id === id ? { ...x, stop: s, target: t, sets: [...(x.sets ?? [{ at: x.openedAt, stop: x.stop, target: x.target ?? null }]), { at: now, stop: s, target: t }] } : x)) } };
}

/** The record so far: trades, wins, win rate, net pounds, average R, best and worst trade. */
export function stats(acc) {
  const c = acc?.closed ?? [], n = c.length, wins = c.filter(t => t.pnl > 0).length, net = c.reduce((s, t) => s + t.pnl, 0);
  return { trades: n, wins, winRate: n ? Math.round(wins / n * 100) : null, net: r2(net), avgR: n ? Math.round(c.reduce((s, t) => s + (t.r ?? 0), 0) / n * 100) / 100 : null,
    best: n ? Math.max(...c.map(t => t.pnl)) : null, worst: n ? Math.min(...c.map(t => t.pnl)) : null };
}

/** Pounds as text: "£1,234.50", "−£80.00", "+£12.00" with sign = true. */
export function gbp(v, sign = false) {
  if (!fin(v)) return '–';
  const a = Math.abs(+v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${+v < 0 ? '−' : sign && +v > 0 ? '+' : ''}£${a}`;
}

/** How many 5-minute days to ask for, to cover the oldest open position (at least 2, at most 10: the bars route's own limit). */
export const daysToCover = (positions, now = Date.now()) => Math.min(10, Math.max(2, Math.ceil(((now - Math.min(now, ...positions.map(p => p.openedAt))) / 86400e3) + 1)));

/**
 * The desk's swing track (owner 2026-12-03): trade the desk's call as it stands at midnight London and hold it.
 *
 *   - Every trading midnight (00:00 London, Tuesday to Friday, and Monday on Friday's call) read the call that stands:
 *     the latest desk book written before midnight with its session updates applied (london, ny and the 22:15 evening
 *     slot), each only if it was written before midnight.
 *   - No position and the call has a side: open at that midnight's price.
 *   - A position and the call keeps its side (LONG and STRONG_LONG are the same side): hold.
 *   - A position and the call changes side or goes flat: close at that midnight's price; open the other way if it flipped.
 *   - Open positions are marked at the latest price.
 *
 * No stop, no target and no time limit: it measures the call alone, the way the owner would hold it. Each trade is
 * measured in u (the entry day's card unit, the morning p50 distance: roughly one normal day's move) and in percent,
 * with the bid/ask spread at entry and exit when the bars carry it. Every input is a stored record written at the time
 * (write-once desk books and session updates) and every decision uses only what was written before it, so the whole
 * track can be rebuilt from scratch and gives the same answer.
 *
 * Pure: no fetch, no clock. Tested in js/deskSwingTrack.test.mjs.
 */
import { cardDir, londonMs, unitOf } from './deskScore.js';
import { orderedSlots } from './deskUpdate.js';

export const TRACK_VERSION = 'desk-swing-track-v1';
const DAY = 864e5, H = 36e5;
const r3 = x => (Number.isFinite(x) ? +x.toFixed(3) : null);
const isoDate = ms => new Date(ms).toISOString().slice(0, 10);

/**
 * The trading midnights from the first date to the last (inclusive), as { date, ms }: 00:00 London on Tuesday to
 * Friday and on Monday (which acts on Friday's call). Saturday and Sunday midnights are skipped: the market is shut.
 */
export function decisionTimes(fromDate, toDate) {
  const out = [];
  for (let t = Date.parse(fromDate + 'T12:00:00Z'), end = Date.parse(toDate + 'T12:00:00Z'); t <= end; t += DAY) {
    const date = isoDate(t), dow = new Date(t).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    out.push({ date, ms: londonMs(date, 0) });
  }
  return out;
}

/**
 * The calls standing at instant ms. books = [{ date, finishedAt, instruments }] (the book as written), updates =
 * { date: { slots: { slot: { at, changes } } } }. Uses the latest book finished before ms, then each of its session
 * updates written before ms and after the book, in slot order. Returns { date, from: { INST: slot }, cards: { INST: rating } } or null.
 */
export function callsAt(books, updates, ms) {
  const book = books.filter(b => Date.parse(b.finishedAt) < ms).sort((a, b) => Date.parse(a.finishedAt) - Date.parse(b.finishedAt)).at(-1);
  if (!book) return null;
  const cards = {}, from = {};
  for (const [n, c] of Object.entries(book.instruments ?? {})) { cards[n] = c.rating; from[n] = 'book'; }
  for (const [slot, s] of orderedSlots(updates?.[book.date], book.date)) {   // fixed and release slots, in time order
    const at = Date.parse(s?.at ?? '');
    if (!s || !(at < ms) || !(at > Date.parse(book.finishedAt))) continue;   // an update to an earlier copy of a re-run book does not apply
    for (const ch of s.changes ?? []) if (ch.instrument in cards) { cards[ch.instrument] = ch.to; from[ch.instrument] = slot; }
  }
  return { date: book.date, finishedAt: book.finishedAt, cards, from, ageDays: r3((ms - Date.parse(book.finishedAt)) / DAY) };
}

/**
 * The price at instant ms from bars [{ t (open ms), o, c, sp? }] sorted by t: the open of the first bar at or after ms,
 * within maxGapMs (12 h by default: markets shut at midnight, such as the European indices, fill at their next open,
 * still on the midnight decision). Returns { px, sp, t } or null.
 */
export function priceAt(bars, ms, maxGapMs = 12 * H) {
  let lo = 0, hi = (bars?.length ?? 0) - 1, i = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (bars[m].t >= ms) { i = m; hi = m - 1; } else lo = m + 1; }
  if (i < 0 || bars[i].t - ms > maxGapMs) return null;
  return { px: bars[i].o, sp: Number.isFinite(bars[i].sp) ? bars[i].sp : null, t: bars[i].t };
}

function closeTrade(tr, at, ms, cause) {
  const d = tr.dir, move = d * (at.px - tr.entry.px), cost = (tr.entry.sp ?? 0) / 2 + (at.sp ?? 0) / 2, costKnown = tr.entry.sp != null && at.sp != null;
  return {
    ...tr, exit: { ms, at: new Date(ms).toISOString(), filledAt: Number.isFinite(at.t) ? new Date(at.t).toISOString() : null, px: at.px, sp: at.sp, cause },
    days: r3((ms - tr.entry.ms) / DAY),
    pct: r3(100 * move / tr.entry.px), pctNet: costKnown ? r3(100 * (move - cost) / tr.entry.px) : null,
    u: tr.u ? r3(move / tr.u) : null, uNet: tr.u && costKnown ? r3((move - cost) / tr.u) : null,
  };
}

/**
 * Replay the swing track. books, updates as in callsAt; bars = { INST: [{ t, o, c, sp? }] } (hourly is enough);
 * units = { date: { INST: u } } (the card unit of each book, from unitOf(card.levels)); times from decisionTimes;
 * nowMs = where open positions are marked. Returns { trades (closed), open, gaps, decisions }.
 */
export function replay({ books, updates = {}, bars = {}, times, nowMs }) {
  const pos = {}, trades = [], gaps = [], decisions = [];
  for (const { date, ms } of times) {
    if (ms > nowMs) break;
    const call = callsAt(books, updates, ms); if (!call) continue;
    const unitsOf = Object.fromEntries(books.filter(b => b.date === call.date).flatMap(b => Object.entries(b.instruments ?? {}).map(([n, c]) => [n, unitOf(c.levels)])));
    let opened = 0, closed = 0, held = 0;
    for (const n of new Set([...Object.keys(call.cards), ...Object.keys(pos)])) {
      const want = Math.sign(cardDir(call.cards[n])), have = pos[n]?.dir ?? 0;
      if (want === have) { if (have) held++; continue; }
      const at = priceAt(bars[n], ms);
      if (!at) { gaps.push({ date, instrument: n, why: bars[n]?.length ? 'no bar within 12 h of midnight' : 'no price history' }); continue; }
      if (have) { trades.push(closeTrade(pos[n], at, ms, want ? 'flipped' : 'went flat')); delete pos[n]; closed++; }
      if (want) {
        pos[n] = { instrument: n, dir: want, entry: { date, ms, at: new Date(ms).toISOString(), filledAt: new Date(at.t).toISOString(), px: at.px, sp: at.sp, call: call.cards[n], from: call.from[n], book: call.date }, u: unitsOf[n] ?? null };
        opened++;
      }
    }
    decisions.push({ date, book: call.date, from: [...new Set(Object.values(call.from))].filter(x => x !== 'book'), bookAgeDays: call.ageDays, opened, closed, held });
  }
  const open = Object.values(pos).map(p => {
    const last = (bars[p.instrument] ?? []).at(-1);
    if (!last || last.t < p.entry.ms) return { ...p, mark: null };
    const t = closeTrade(p, { px: last.c, sp: last.sp ?? null }, last.t + H, 'open');
    return { ...t, exit: null, mark: { ms: last.t + H, px: last.c } };
  });
  return { trades, open, gaps, decisions };
}

/** Totals for a set of trades: count, hit rate, mean and total in u and percent (gross and after the spread). */
export function summarise(trades) {
  const n = trades.length, sum = k => trades.reduce((s, t) => s + (Number.isFinite(t[k]) ? t[k] : 0), 0), cnt = k => trades.filter(t => Number.isFinite(t[k])).length;
  const mean = k => (cnt(k) ? r3(sum(k) / cnt(k)) : null);
  return {
    n, wins: trades.filter(t => t.pct > 0).length, hit: n ? r3(trades.filter(t => t.pct > 0).length / n) : null,
    meanDays: n ? r3(sum('days') / n) : null,
    uN: cnt('u'), uMean: mean('u'), uTotal: cnt('u') ? r3(sum('u')) : null, uNetMean: mean('uNet'), uNetTotal: cnt('uNet') ? r3(sum('uNet')) : null,
    pctMean: mean('pct'), pctNetMean: mean('pctNet'),
  };
}

/** By market: { INST: summarise(closed) + open count }. */
export function byInstrument(trades, open = []) {
  const names = [...new Set([...trades, ...open].map(t => t.instrument))].sort();
  return Object.fromEntries(names.map(n => [n, { ...summarise(trades.filter(t => t.instrument === n)), open: open.filter(t => t.instrument === n).length }]));
}

export { londonMs };

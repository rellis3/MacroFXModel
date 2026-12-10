/**
 * Phase 5: session updates (plans/DESK_ANALYST_PIPELINE.md §9m). At the London open (08:05) and the New York open
 * (14:35) the desk re-reads what changed since the morning book and changes only the cards it must. Owner 2026-12-03:
 * a third, evening slot after the US close (22:15) sets the call carried overnight into Asia and the next morning, the
 * call the swing track (js/deskSwingTrack.js) acts on at midnight. It is not in the evening score (it comes after 21:00).
 *
 * The morning book is never edited: the pre-registered test (forge/DESK_ANALYST_PIPELINE_PREREG.md, amendment A2)
 * scores the book as written before 08:00. Updates are stored beside it, shown as the live view, and scored on their
 * own in the evening: for each changed card, the move from the update to 21:00 London under the new view against the
 * old one, each weighted by its size, so a size cut counts too. That is a description, never a scored cell.
 *
 * Pure. Tested in js/deskUpdate.test.mjs.
 */
import { cardDir, londonMs, unitOf } from './deskScore.js';

export const SLOTS = { london: { hh: 8, mm: 5, label: 'London open' }, ny: { hh: 14, mm: 35, label: 'New York open' }, evening: { hh: 22, mm: 15, label: 'Evening (after the US close)' } };
/** The slots inside the scored day (before 21:00 London): the evening slot is judged by the swing track instead. */
export const DAY_SLOTS = ['london', 'ny'];
export const slotMs = (date, slot) => londonMs(date, SLOTS[slot].hh, SLOTS[slot].mm);
const r2 = x => (Number.isFinite(x) ? +x.toFixed(2) : null);

// ── RELEASE SLOTS (owner 2026-12-10): a big release gets its own update ~30 minutes after it prints ─────────────────────────────────────────────────
// On 9 Dec 2026 the 14:35 update ran before the 19:00 FOMC and nothing re-read the Fed until 22:15. A rate decision of the eight banks, or a
// top-tier US / UK / euro-area print, now opens a slot `release-<ms>` 25-90 minutes after it, read by the same agent over the same book. At most
// three a day, each tried once (the fixed slots' rule); none when a fixed slot falls within 75 minutes after the release (it reads it anyway), and
// none for a release the morning book was written after. Every reader orders slots by time through orderedSlots, never by the fixed names.
export const RELEASE_PREFIX = 'release-';
export const isReleaseSlot = slot => String(slot ?? '').startsWith(RELEASE_PREFIX);
export const RELEASE_RULES = { afterMin: 25, windowMin: 90, coverMin: 75, maxPerDay: 3 };
const BANK = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', CHF: 'SNB', CAD: 'BoC', AUD: 'RBA', NZD: 'RBNZ' };
const DECISION_RE = /\b(funds rate|cash rate|policy rate|bank rate|overnight rate|deposit (facility )?rate|main refinancing rate|interest rate decision|rate decision)\b/i;
const TOP_DATA = { USD: /^(non-farm employment change|cpi m\/m|core cpi m\/m|cpi y\/y|advance gdp q\/q|gdp q\/q|core pce price index m\/m|retail sales m\/m)$/i,
  GBP: /^(cpi y\/y|gdp m\/m)$/i, EUR: /^(cpi flash estimate y\/y|cpi y\/y|core cpi flash estimate y\/y)$/i };
const ccyOf = r => String(r?.ccy ?? '').toUpperCase();
export const isDecision = r => !!BANK[ccyOf(r)] && DECISION_RE.test(String(r?.event ?? ''));
/** A release big enough for its own update: a rate decision of the eight banks or a top-tier US / UK / euro-area print. */
export const isBigRelease = r => isDecision(r) || !!TOP_DATA[ccyOf(r)]?.test(String(r?.event ?? '').trim());
/** "the Fed decision", "US CPI m/m and Core CPI m/m". */
export function releaseLabel(rows) {
  const d = rows.find(isDecision); if (d) return `the ${BANK[ccyOf(d)]} decision`;
  const ev = [...new Set(rows.filter(isBigRelease).map(r => r.event))];
  return `${rows[0]?.country ?? ccyOf(rows[0])} ${ev.slice(0, 2).join(' and ')}`;
}
/** The time a slot's update was made: its own `at`, else the fixed slot's time, else the release instant in its key. */
export function slotTime(date, slot, up) {
  const at = Date.parse(up?.at ?? ''); if (Number.isFinite(at)) return at;
  return SLOTS[slot] ? (date ? slotMs(date, slot) : NaN) : isReleaseSlot(slot) ? +String(slot).slice(RELEASE_PREFIX.length) : NaN;
}
/** Every stored slot (fixed and release) with its time, in time order: [[slot, update, ms]]. */
export function orderedSlots(updates, date) {
  // without a date (a caller holding only the updates): the London date of any timed slot, else a nominal day, which still orders the fixed slots
  if (!date) { const t = Object.entries(updates?.slots ?? {}).map(([k, u]) => slotTime(null, k, u)).find(Number.isFinite); date = Number.isFinite(t) ? new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) : '2026-01-05'; }
  return Object.entries(updates?.slots ?? {}).filter(([k]) => SLOTS[k] || isReleaseSlot(k)).map(([k, u]) => [k, u, slotTime(date, k, u)])
    .filter(x => Number.isFinite(x[2])).sort((a, b) => a[2] - b[2]);
}
/**
 * The release slot due now, or null. log: the tracker's rows [{ country, ccy, event, ms, surprise }]; bookAt: when the book was written (ms).
 * Returns { slot, ms, label, rows } for the earliest big release minute in its window that is not done, not tried and not covered.
 */
export function releaseSlotDue({ log, date, now, updates, bookAt, rules = RELEASE_RULES }) {
  const day0 = londonMs(date, 0), dayEnd = londonMs(date, 23, 59) + 60e3, tried = Object.keys(updates?.tries ?? {}).filter(isReleaseSlot).length;
  if (tried >= rules.maxPerDay) return null;
  const byMs = new Map();
  for (const r of log ?? []) if (Number.isFinite(r?.ms) && r.ms >= day0 && r.ms < dayEnd && r.surprise?.actual != null) (byMs.get(r.ms) ?? byMs.set(r.ms, []).get(r.ms)).push(r);
  for (const ms of [...byMs.keys()].sort((a, b) => a - b)) {
    const rows = byMs.get(ms); if (!rows.some(isBigRelease)) continue;
    const slot = `${RELEASE_PREFIX}${ms}`;
    if (updates?.slots?.[slot] || updates?.tries?.[slot]) continue;
    if (!(Number.isFinite(bookAt) && bookAt < ms)) continue;
    if (now < ms + rules.afterMin * 60e3 || now > ms + rules.windowMin * 60e3) continue;
    if (Object.keys(SLOTS).some(k => { const t = slotMs(date, k); return t > ms && t <= ms + rules.coverMin * 60e3; })) continue;
    return { slot, ms, label: `After ${releaseLabel(rows)}`, rows };
  }
  return null;
}
const hm = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
/**
 * What the update agent reads about the releases since the last update: the print against consensus and its size against the series' own past,
 * what the morning priced for a decision (the meeting row of the morning pack's cb-expectations: step and chance of a move), and the move in the
 * half hour after against that half hour's usual. pricedBy: { CCY: { stepBp, probMove } } for decisions on this date.
 */
export function releaseText(rows, pricedBy = {}) {
  const byMs = new Map(); for (const r of rows ?? []) (byMs.get(r.ms) ?? byMs.set(r.ms, []).get(r.ms)).push(r);
  const out = [];
  for (const [ms, rs] of [...byMs.entries()].sort((a, b) => a[0] - b[0])) {
    const lines = rs.map(r => {
      const s = r.surprise ?? {}, z = Number.isFinite(s.z) ? `, ${s.z > 0 ? '+' : ''}${s.z} z against its own past` : '';
      const p = isDecision(r) ? pricedBy[ccyOf(r)] : null;
      const priced = p && Number.isFinite(p.stepBp) ? ` Priced this morning: ${p.stepBp > 0 ? '+' : ''}${p.stepBp}bp at this meeting${Number.isFinite(p.probMove) ? ` (${Math.round(p.probMove * 100)}% chance of a 25bp move)` : ''}.` : '';
      const odds = r.oddsText ? ` Prediction markets (Kalshi) just before: ${r.oddsText}.` : '';
      return `${r.country ?? ccyOf(r)} ${r.event}: ${s.actual}${s.estimate != null && s.estimate !== '' ? ` against ${s.estimate} expected (${s.size ?? '?'}${s.direction && s.direction !== s.size ? `, ${s.direction}` : ''}${z})` : ''}.${priced}${odds}`;
    });
    const mk = (rs.find(r => r.markets?.length) ?? {}).markets ?? [];
    const moves = mk.filter(m => Number.isFinite(m.m30)).slice(0, 8).map(m => `${m.label} ${m.m30 > 0 ? '+' : ''}${m.m30}${m.unit ?? '%'}${Number.isFinite(m.usual30) && m.usual30 > 0 ? ` (${(Math.abs(m.m30) / m.usual30).toFixed(1)}x its usual half hour)` : ''}`);
    out.push(`${hm(ms)} London: ${lines.join(' ')}${moves.length ? `\n  First 30 minutes: ${moves.join(', ')}.` : '\n  The 30-minute move is not measured yet.'}`);
  }
  return out.join('\n') || '(no tracked release since the last update)';
}
/** A decision's meeting row from the morning pack's cb-expectations feed data: { stepBp, probMove } or null. */
export function pricedAtMeeting(cbx, ccy, dateIso) {
  const m = (cbx?.banks?.[ccy]?.path?.meetings ?? []).find(x => String(x?.date ?? '').slice(0, 10) === dateIso);
  return m ? { stepBp: Number.isFinite(m.stepBp) ? m.stepBp : null, probMove: Number.isFinite(m.probMove) ? m.probMove : null } : null;
}
const LINES = ['p50', 'p75', 'p90'];

/**
 * Each market since the session open, in the day's forecast unit: where price is now against the open and against
 * 08:00, the day's high and low, and which forecast lines have been touched. bars: M1 from 00:00 London to now.
 */
export function marketSince(cards, barsByInst, date, nowMs) {
  const open0 = londonMs(date, 0), at8 = londonMs(date, 8), out = {};
  for (const [n, c] of Object.entries(cards ?? {})) {
    const L = c?.levels, u = unitOf(L), bars = (barsByInst?.[n] ?? []).filter(b => b.time * 1000 >= open0 && b.time * 1000 < nowMs);
    if (!u || !bars.length) continue;
    const last = bars.at(-1).close, hi = Math.max(...bars.map(b => b.high)), lo = Math.min(...bars.map(b => b.low));
    const b8 = bars.find(b => b.time * 1000 >= at8);
    const touched = [...LINES.filter(q => Number.isFinite(L.up?.[q]) && hi >= L.up[q]).map(q => `up ${q}`), ...LINES.filter(q => Number.isFinite(L.down?.[q]) && lo <= L.down[q]).map(q => `down ${q}`)];
    out[n] = { nowU: r2((last - L.open) / u), since8U: b8 ? r2((last - b8.open) / u) : null, highU: r2((hi - L.open) / u), lowU: r2((lo - L.open) / u), touched };
  }
  return out;
}

/** The text the update agent reads about the markets, one line each, with the book's current view. */
export function marketText(market, view) {
  return Object.entries(market).map(([n, m]) => `${n}: book ${view[n]?.rating ?? '-'} size ${view[n]?.size ?? '-'} · now ${m.nowU > 0 ? '+' : ''}${m.nowU} u from the open${m.since8U != null ? `, ${m.since8U > 0 ? '+' : ''}${m.since8U} u since 08:00` : ''} · range ${m.lowU} to +${m.highU} u · lines touched: ${m.touched.length ? m.touched.join(', ') : 'none'}`).join('\n');
}

/** The book as it stands after the updates so far (later slots win). Never written back to the morning book. */
export function liveView(book, updates) {
  const view = Object.fromEntries(Object.entries(book?.instruments ?? {}).map(([n, c]) => [n, { rating: c.rating, size: c.size ?? null, from: 'book' }]));
  for (const [slot, up] of orderedSlots(updates, updates?.date ?? null)) {
    for (const ch of up?.changes ?? []) if (view[ch.instrument]) view[ch.instrument] = { rating: ch.to, size: ch.size ?? view[ch.instrument].size, from: slot, was: view[ch.instrument].rating, why: ch.why };
  }
  return view;
}

/**
 * Evening, descriptive only: did each change help? For a changed card, the move from the first bar at or after the
 * update to the last bar before 21:00, in u, under the new view and under the view it replaced.
 */
export function scoreUpdates(run, updates, barsByInst, date) {
  const cards = run?.head?.book?.instruments ?? {}, exitMs = londonMs(date, 21), out = {};
  const prev = Object.fromEntries(Object.entries(cards).map(([n, c]) => [n, c.rating])), prevSize = Object.fromEntries(Object.entries(cards).map(([n, c]) => [n, Number.isFinite(c.size) ? c.size : 1]));
  for (const [slot, up, from] of orderedSlots(updates, date)) {
    if (!(DAY_SLOTS.includes(slot) || (isReleaseSlot(slot) && from < exitMs)) || !up?.changes?.length) continue;   // release slots after 21:00 are judged by the swing track, like the evening
    const rows = [];
    for (const ch of up.changes) {
      const u = unitOf(cards[ch.instrument]?.levels), w = (barsByInst?.[ch.instrument] ?? []).filter(b => b.time * 1000 >= from && b.time * 1000 < exitMs);
      if (!u || !w.length) { rows.push({ instrument: ch.instrument, from: prev[ch.instrument], to: ch.to, missing: !u ? 'no levels' : 'no bars' }); continue; }
      const move = (w.at(-1).close - w[0].open) / u, sNew = Number.isFinite(ch.size) ? ch.size : prevSize[ch.instrument];
      const Rold = r2(cardDir(prev[ch.instrument]) * move * prevSize[ch.instrument]), Rnew = r2(cardDir(ch.to) * move * sNew);
      rows.push({ instrument: ch.instrument, from: prev[ch.instrument], to: ch.to, sizeFrom: prevSize[ch.instrument], sizeTo: sNew, Rold, Rnew, delta: r2(Rnew - Rold) });
    }
    for (const ch of up.changes) { prev[ch.instrument] = ch.to; if (Number.isFinite(ch.size)) prevSize[ch.instrument] = ch.size; }
    const scored = rows.filter(r => r.delta != null);
    out[slot] = { changes: rows, helped: scored.filter(r => r.delta > 0).length, hurt: scored.filter(r => r.delta < 0).length, netDelta: r2(scored.reduce((s, r) => s + r.delta, 0)) };
  }
  return { label: 'descriptive, not in any pre-registered cell', slots: out };
}

// js/terminal/monitorCore.js: the MONITOR tab's rules, pure (no DOM, no fetch). A monitor is a list of markets the owner picked, drawn as a dense table
// with live columns: last, 24h change, range used against the forecast, the options-implied size against the forecast sigma, the desk book's call,
// how far price is from the card's entry zone and invalidation (in u), the next high-impact release and how old the quote is. Several named monitors can be saved for the whole desk (js/deskMonitors.js is the server half).
//
// Every column is a DESCRIPTION: how big a move is expected, how much of it has been used, how old the number is. The desk call is the morning book's card
// as written (direction is context only, never a signal: the Evidence Book's cb/news/direction entries are null or underpowered), and the header says so.
// Review 2026-11-27: the column was labelled the morning card's lean but read the global read's pUp ("Two-way" for USDCAD, the book's B+ long; "Down 52%"
// for NZDUSD, which has no card); it now reads the desk book's own cards.
import { ALL_INSTRUMENTS, instLabel } from './commandCore.js';
import { legsOf } from './pairView.js';

export const MAX_LISTS = 8;
export const MAX_ITEMS = 40;
export const NAME_MAX = 40;

// the first is what opens for a new reader: one of each kind, not seven views of the dollar (panel review, 1 Jan 2027)
export const STARTERS = [
  { name: 'One of each', items: ['EURUSD', 'USDJPY', 'GBPUSD', 'GOLD', 'BRENT', 'SPX500', 'DE30'] },
  { name: 'FX majors', items: ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF'] },
  { name: 'Indices, gold and oil', items: ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100', 'GOLD', 'SILVER', 'WTI', 'BTCUSD'] },
  { name: 'FX crosses, the main twelve', items: ['EURGBP', 'EURJPY', 'GBPJPY', 'AUDJPY', 'CADJPY', 'CHFJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'GBPAUD', 'AUDNZD', 'AUDCAD'] },
  { name: 'Metals, energy and crops', items: ['GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'PALLADIUM', 'WTI', 'BRENT', 'NATGAS', 'CORN', 'WHEAT', 'SOYBEAN', 'SUGAR'] },
];
export const starterByName = n => STARTERS.find(s => s.name.toLowerCase() === String(n ?? '').trim().toLowerCase()) ?? null;

export const isKnown = w => ALL_INSTRUMENTS.includes(String(w ?? '').toUpperCase());
export const cleanName = s => String(s ?? '').replace(/[<>"&]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

/** Keep known markets only, upper-cased, in order, no repeats, at most MAX_ITEMS. { items, dropped } */
export function cleanItems(list, known = isKnown) {
  const items = [], dropped = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const w = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!w || !known(w)) { if (w) dropped.push(w); continue; }
    if (items.includes(w)) continue;
    if (items.length >= MAX_ITEMS) { dropped.push(w); continue; }
    items.push(w);
  }
  return { items, dropped };
}

/** The server's stored shape: { v:1, lists:[{ name, items, updated }] }. Anything that does not validate is dropped. */
export function sanitizeStore(raw) {
  const out = [], seen = new Set();
  for (const l of Array.isArray(raw?.lists) ? raw.lists : []) {
    const name = cleanName(l?.name); if (!name || seen.has(name.toLowerCase()) || starterByName(name)) continue;
    const { items } = cleanItems(l?.items); if (!items.length) continue;
    seen.add(name.toLowerCase());
    out.push({ name, items, updated: typeof l?.updated === 'string' ? l.updated.slice(0, 30) : null });
    if (out.length >= MAX_LISTS) break;
  }
  return { v: 1, lists: out };
}

// ── columns ──
export const COLUMNS = [
  { id: 'inst', label: 'Market', help: 'Click a row to select it: the Pair page, chart and Replay follow when linked selection is on.', align: 'l' },
  { id: 'last', label: 'Last', help: 'The latest OANDA mid price, from the same live read as the move beside it (/api/market-live); the hourly bars where that read does not hold the market.', align: 'r' },
  { id: 'day', label: 'Since 00:00 London', help: 'Today\'s move from the 00:00 London open, in % and in u (the day\'s usual move from the open for that market): the same figure as the asset cards and the price tape (/api/market-live).', align: 'r' },
  { id: 'chg', label: 'Past 24h', help: 'Change against the close 24 hours before the latest bar (a different start from the column before it, so the two can have opposite signs). While a market is shut it is the last day of trading.', align: 'r' },
  { id: 'used', label: 'Range used', help: 'The site\'s one definition (the core, /api/core/range-used): today\'s high minus low since 00:00 London, divided by the normal daily high-low range the QLIKE lines give for that market and day (the older fitted line where they do not cover it; 100% = a normal day). The same number as the asset cards. While a market is shut: the last finished session. Only for markets the forecast covers.', align: 'r' },
  { id: 'iv', label: 'IV / σ', help: 'The options-implied daily sigma divided by the forecast sigma. Above the band: options price more movement than the lines assume; below: less. How much, not which way. Only the markets with an implied-vol number.', align: 'r' },
  { id: 'call', label: 'The call', help: 'The site\'s one call for this market: the kept bias system (swing book and asset bias), with its evidence grade (validated rule, or untested lean with no measured edge). A dash when there is no card for it. Direction is context only (null in the Evidence Book), never a signal.', align: 'l' },
  { id: 'entry', trade: true, label: 'To entry', help: 'How far price is from the card\'s entry zone, in u (the day\'s usual move from the open: half the p50 range). "in zone" when price is inside it. Only markets with a sized card.', align: 'r' },
  { id: 'inval', trade: true, label: 'To invalid', help: 'How much room price has before the card\'s invalidation level, in u. "through" when price is already past it. Only markets with a sized card.', align: 'r' },
  { id: 'next', label: 'Next release', help: 'The next release for either currency of the pair (an index\'s home currency first, then US; US for metals, energy and bitcoin), at the importance picked beside the monitor: headline releases only (rate decisions, CPI, jobs, GDP, ISM/PMI, retail sales), every high-impact one, or high and medium.', align: 'l' },
  { id: 'age', label: 'Quote age', help: 'How old the last price is. Amber after 10 minutes and red after an hour while the market is open; "shut" at the weekend.', align: 'r' },
];

const CCY_OF = { US: 'USD', EU: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', CH: 'CHF', AU: 'AUD', CA: 'CAD', NZ: 'NZD' };
/** The home currency of an index outside the US (2026-12-29: the DAX and FTSE rows named only a US release). */
const HOME_CCY = { DE30: 'EUR', EU50: 'EUR', UK100: 'GBP', JP225: 'JPY', AU200: 'AUD' };
/** The currencies whose releases matter for a market: both legs of an FX pair, an index's own currency, otherwise USD. */
export function eventCcys(inst) { const l = legsOf(inst); return l && l[0] ? [l[0], l[1]] : [HOME_CCY[inst] ?? 'USD']; }

const fin = v => v != null && v !== '' && Number.isFinite(+v);
/** The close of the latest bar, and the close of the bar at or before 24h earlier. bars = [{ time (s), close, forming? }] ascending. */
export function lastAndChange(bars) {
  if (!Array.isArray(bars) || !bars.length) return { last: null, chgPct: null, at: null };
  const b = bars[bars.length - 1], last = +b.close;
  if (!fin(last)) return { last: null, chgPct: null, at: null };
  const target = b.time - 86400;
  let ref = null;
  for (let i = bars.length - 1; i >= 0; i--) if (bars[i].time <= target) { ref = +bars[i].close; break; }
  return { last, chgPct: fin(ref) && ref > 0 ? (last / ref - 1) * 100 : null, at: b.time * 1000, forming: !!b.forming };
}

export function fmtPrice(n) {
  if (!fin(n)) return '–';
  const a = Math.abs(+n);
  return (+n).toLocaleString('en-GB', { minimumFractionDigits: a >= 1000 ? 1 : a >= 100 ? 2 : a >= 10 ? 3 : 5, maximumFractionDigits: a >= 1000 ? 1 : a >= 100 ? 2 : a >= 10 ? 3 : 5 });
}
// a figure that rounds to nothing carries no sign ("−0.00%" read as a fall)
const signOf = (n, d) => (!+Math.abs(+n).toFixed(d) ? '' : +n > 0 ? '+' : '−');
export const fmtPct = (n, d = 2) => (fin(n) ? `${signOf(n, d)}${Math.abs(+n).toFixed(d)}%` : '–');

export const fmtU = n => (fin(n) ? `${signOf(n, 1)}${Math.abs(+n).toFixed(1)}u` : '–');

/** Age of a quote in plain words and a state: shut (market closed), fresh, amber, red. */
export function ageOf(atMs, now, closed) {
  if (!fin(atMs)) return { text: '–', state: 'none', min: null };
  const min = Math.max(0, (now - atMs) / 60000);
  const text = min < 1 ? 'now' : min < 90 ? `${Math.round(min)}m` : min < 2880 ? `${Math.round(min / 60)}h` : `${Math.round(min / 1440)}d`;
  return { text, state: closed ? 'shut' : min < 10 ? 'fresh' : min < 60 ? 'amber' : 'red', min };
}

// The importance filter for "Next release" (review 2026-11-27: the column showed Japan's "Large Scale Retail Sales" ahead of ISM).
// headline = rated high AND one of the releases that move a whole currency; regional prints (German states' CPI) never count as headline.
export const IMPACTS = [
  { id: 'headline', label: 'headline releases' },
  { id: 'high', label: 'all high impact' },
  { id: 'medium', label: 'high and medium' },
];
const HEADLINE = /\b(non[- ]?farm|payrolls|unemployment rate|employment change|jobless claims|cpi|consumer price|pce|gdp|ism|pmi|retail sales|rate decision|interest rate|cash rate|bank rate|monetary policy|policy rate|fomc|press conference)\b/i;
const REGIONAL = /\b(baden|bavaria|brandenburg|hesse|north rhine|saxony|large scale|implicit price|regional)\b/i;
export function impactOk(e, level = 'high') {
  const im = String(e?.impact ?? '');
  if (level === 'medium') return /high|medium/i.test(im);
  if (!/high/i.test(im)) return false;
  return level === 'headline' ? HEADLINE.test(e?.event ?? '') && !REGIONAL.test(e?.event ?? '') : true;
}
/** The next release for the market's currencies at the chosen importance (default: every high-impact one). events = [{ country, event, impact, ms|time }]. */
export function nextEventFor(inst, events, now, level = 'high') {
  const want = new Set(eventCcys(inst));
  let best = null;
  for (const e of Array.isArray(events) ? events : []) {
    const ms = Number(e.ms ?? Date.parse(e.time));
    if (!Number.isFinite(ms) || ms < now - 5 * 60000 || !impactOk(e, level)) continue;
    const ccy = CCY_OF[String(e.country ?? '').toUpperCase()];
    if (!ccy || !want.has(ccy)) continue;
    if (!best || ms < best.ms) best = { ms, ccy, label: `${String(e.event ?? '').slice(0, 60)}${e.certainty === 'expected' ? ' (expected date)' : ''}` };
  }
  return best;
}
export function inWords(ms, now) {
  const m = Math.round((ms - now) / 60000);
  if (m < 0) return 'now';
  if (m < 60) return `in ${m}m`;
  if (m < 1440) return `in ${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
  return `in ${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;   // as the Pair tile says it (it read "in 5d" here and "in 4d 17h" there)
}

const SIGN = { STRONG_LONG: 1, LONG: 1, SHORT: -1, STRONG_SHORT: -1 };
const WORD = { STRONG_LONG: 'Strong long', LONG: 'Long', SHORT: 'Short', STRONG_SHORT: 'Strong short', FLAT: 'Flat' };
/** The desk book's call for a market: { word, grade, size, sign } from its card ({ rating, conviction, size }), or null when the book has no card. */
export function deskCallOf(card) {
  // a card from the kept bias system (js/terminal/callOfRecord.js publicCards, owner 2026-12-22): the call and its evidence grade; no conviction, no size
  if (card?.call) {
    const sign = card.call === 'LONG' ? 1 : card.call === 'SHORT' ? -1 : 0;
    return { word: { LONG: 'Long', SHORT: 'Short', FLAT: 'Flat', 'NO VIEW': 'No view', UNAVAILABLE: 'Call unavailable' }[card.call] ?? 'No view', grade: null, evidence: sign ? card.grade ?? null : null, size: null, sign,
      rank: sign ? (card.tag === 'V' ? 10 : 1) + Math.abs(card.score ?? 0) : 0 };
  }
  if (!card?.rating) return null;
  const sign = SIGN[card.rating] ?? 0, size = fin(card.size) ? +card.size : null;
  return { word: WORD[card.rating] ?? String(card.rating).replace(/_/g, ' ').toLowerCase(), grade: card.conviction ? String(card.conviction) : null, size: sign ? size : null, sign };
}
/**
 * How far price is from a sized card's entry zone and invalidation, in u, from the plan check the desk run attaches (planCheck: zone, invalid, u).
 * entry: 0 inside the zone, else the gap to the nearest edge (side 'above' | 'below' the zone). invalid: the room before the invalidation, signed
 * so that <= 0 means price is already through it. Nulls where the card has no such level.
 */
export function planDistance(card, last) {
  const pc = card?.planCheck, dir = SIGN[card?.rating] ?? 0;
  if (!pc || !dir || !fin(last) || !fin(pc.u) || !(+pc.u > 0)) return null;
  const u = +pc.u, z = Array.isArray(pc.zone) && pc.zone.length === 2 && pc.zone.every(fin) ? [Math.min(...pc.zone), Math.max(...pc.zone)] : null;
  const entry = z ? (last >= z[0] && last <= z[1] ? { u: 0, side: 'in' } : last < z[0] ? { u: (z[0] - last) / u, side: 'below' } : { u: (last - z[1]) / u, side: 'above' }) : null;
  const invalid = fin(pc.invalid) ? (dir > 0 ? last - pc.invalid : pc.invalid - last) / u : null;
  return { entry, invalid, ok: pc.ok !== false };
}

/**
 * One row per market. in: { live: /api/market-live's markets (the move since 00:00 London, the figure on the cards and the tape), items, bars: { INST: { bars, asOf } }, vc: /api/vol-clock (IV / sigma, and the last finished session's range while shut),
 * ru: the core range-used data (/api/core/range-used .data: range used so far today, the one definition; js/core/rangeUsed.js), cards: the desk book's cards (rating, conviction, size, planCheck), events: [...], now, closed, impact }
 * Missing pieces are null, never invented: a market the forecast does not cover shows a dash with the reason in `why`.
 */
export function buildRows({ items, bars = {}, vc = null, ru = null, cards = {}, live: liveM = null, events = [], now = Date.now(), closed = false, impact = 'high' } = {}) {
  const tiles = new Map((vc?.tiles ?? []).map(t => [t.sym, t]));
  return (items ?? []).map(inst => {
    const b = bars[inst], lc = lastAndChange(b?.bars), t = tiles.get(inst);
    // RANGE USED: the core's row, open or shut: while the markets are shut it holds the last session's own figure. Until 1 Jan 2027 a shut market fell back to the vol clock, which divides by the older
    // fitted line, so Monitor said 175% where Pair said 147%. When the core's route does not answer, the live layer's copy
    // of the SAME figure stands in (the page showed 175% again the moment that request failed). The vol clock is read only for a market neither of them holds.
    const lr = liveM?.[inst], core = ru?.markets?.[inst] ?? null, live = fin(core?.used) ? core : fin(lr?.rangeUsed) ? { used: lr.rangeUsed, forecastDate: lr.rangeUsedOf?.forecastDate ?? null, basis: lr.rangeUsedOf?.basis ?? null } : core, last = !core && !lr && t?.clock?.mode === 'last' && fin(t.clock.used) ? t.clock : null;
    const used = live && fin(live.used) ? +live.used : last ? +last.used : null;
    const usedMode = live && fin(live.used) ? (closed ? 'last' : 'live') : last ? 'last' : null;
    const ev = nextEventFor(inst, events, now, impact);
    // ONE READ PER ROW (2026-12-30: LAST was the hourly bars' price of four minutes ago beside a move, a range and levels from the live read: 1.06231 beside "0.00%"). Where the
    // live read holds the market, the price, the move, the 24-hour change and the age all come from it; the bars give only the price of 24 hours ago.
    const lm = liveM?.[inst], own = fin(lm?.last) && fin(lm?.at) && fin(lm?.chgPct), ref24 = fin(lc.chgPct) && fin(lc.last) ? lc.last / (1 + lc.chgPct / 100) : null;
    const lastPx = own ? +lm.last : lc.last;
    return {
      inst, label: instLabel(inst), last: lastPx, chgPct: own && ref24 ? (lastPx / ref24 - 1) * 100 : lc.chgPct,
      dayPct: fin(liveM?.[inst]?.chgPct) ? +liveM[inst].chgPct : null, dayU: fin(liveM?.[inst]?.nowU) ? +liveM[inst].nowU : null,
      used, usedMode, usedOf: live && fin(live.used) ? { forecastDate: live.forecastDate ?? null, basis: live.basis ?? null, ...(live.line ? { line: live.line } : {}) } : usedMode === 'last' ? { forecastDate: last.date ?? null, basis: 'hl_p50' } : null, ratio: fin(t?.ratio) ? +t.ratio : null, tag: t?.tag ?? null,
      call: deskCallOf(cards?.[inst]), dist: planDistance(cards?.[inst], lastPx),
      next: ev ? { ...ev, when: inWords(ev.ms, now) } : null,
      // the age of the QUOTE, not of the bar it sits in: a forming hourly bar opened up to an hour ago while its close is the price just read (site review
      // 2026-12-28: every row said "57m" in amber beside a live price). Forming bar = when the bars were read; a finished bar = when it closed.
      age: ageOf(own ? +lm.at : lc.forming && b?.asOf ? b.asOf : lc.at != null ? (lc.forming ? lc.at : lc.at + 3600e3) : b?.asOf, now, closed),
      why: { chg: lc.chgPct != null ? null : lc.last == null ? 'no price loaded' : 'shut 24h ago', used: used != null ? null : live?.why ?? (ru?.markets || t ? 'no range reading for this market yet' : 'the forecast does not cover this market'), iv: t && !fin(t.ratio) ? 'no implied-vol number for this market' : t ? null : 'no implied-vol number for this market' },
    };
  });
}

/** The merged levels (cardTidy.js mergedLevels) with a finished session's own high and low as levels: while the market is shut they are what the next open meets first. */
export const withSession = (rows, m, day) => (fin(m?.hi) && fin(m?.lo) ? [...rows, { price: m.hi, labels: [`${day}'s high`], kinds: ['ref'] }, { price: m.lo, labels: [`${day}'s low`], kinds: ['ref'] }].sort((a, b) => b.price - a.price) : rows);
/** Sort rows by a column id; empty values always last. dir = 1 ascending, -1 descending. */
export function sortRows(rows, col, dir = 1) {
  const key = {
    inst: r => r.inst, last: r => r.last, day: r => r.dayPct, chg: r => r.chgPct, used: r => r.used, iv: r => r.ratio,
    call: r => (r.call ? r.call.sign * (r.call.rank ?? r.call.size ?? 0.01) : null), entry: r => r.dist?.entry?.u ?? null, inval: r => r.dist?.invalid ?? null,
    next: r => r.next?.ms ?? null, age: r => r.age?.min ?? null,
  }[col];
  if (!key) return rows.slice();
  const val = r => { const v = key(r); return v == null || (typeof v === 'number' && !Number.isFinite(v)) ? null : v; };
  return rows.slice().sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
  });
}

// the view in words, never a size (owner 2026-11-29, bias first): "Long, medium conviction". The size is the trade layer: sizeText, shown under Levels & trade plan.
export const callText = c => (c.evidence ? `${c.word} (${c.evidence})` : `${c.word}${c.grade && c.sign ? `, ${c.grade}${/^[a-z]/.test(c.grade) ? ' conviction' : ''}` : ''}`);
export const sizeText = c => (c?.size != null ? String(c.size) : '');
/** The columns of the main table: the trade columns (to entry, to invalid) sit in the Levels & trade plan fold under it instead. */
export const VIEW_COLUMNS = COLUMNS.filter(c => !c.trade);
export const TRADE_COLUMNS = COLUMNS.filter(c => c.trade);
export const entryText = d => (!d?.entry ? '' : d.entry.side === 'in' ? 'in zone' : `${d.entry.u.toFixed(1)}u ${d.entry.side}`);
export const invalText = d => (d?.invalid == null ? '' : d.invalid <= 0 ? 'through' : `${d.invalid.toFixed(1)}u`);
/** The rows as the table shows them, for CSV export (plain text cells, same order as COLUMNS). */
export function rowsToTable(rows) {
  const head = COLUMNS.map(c => c.label);
  const body = rows.map(r => [
    `${r.inst} (${r.label})`, fmtPrice(r.last), r.dayPct == null ? '' : `${fmtPct(r.dayPct)}${r.dayU == null ? '' : ` (${fmtU(r.dayU)})`}`, fmtPct(r.chgPct), r.used == null ? '' : `${Math.round(r.used * 100)}%`,
    r.ratio == null ? '' : r.ratio.toFixed(2), r.call ? callText(r.call) : '', entryText(r.dist), invalText(r.dist),
    r.next ? `${r.next.ccy} ${r.next.label} ${r.next.when}` : '', r.age.text,
  ]);
  return { head, body };
}

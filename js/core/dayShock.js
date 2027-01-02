// js/core/dayShock.js: CORE BRAIN, layer 3 (shared maths). ONE-DAY EVENT SHOCKS: a day so large, beside a named headline, that it makes a month's figure by itself.
// Owner, 1 Jan 2027, panel review item 5. Copper rose 9.5% on 31 Dec 2026 when the US put a 15% tax on imported copper. The day before, copper was DOWN over 20 sessions; the day after
// the site said "copper and the Aussie have come apart", "copper against gold is high for the year" and "the market is pricing growth", all of it one tax.
//
// THE RULE   a day is a shock when its move is at least SHOCK_Z (4) usual days for that market, AND a headline of that session about that market is held.
//            A usual day = the standard deviation of its daily moves in the 365 days BEFORE it (the day itself is never in its own yardstick; at least 60 days, or no verdict).
//            A move that large with no headline comes back only when asked for ({ all: true }), with cause null. Timing is not proof: a headline is "beside" the move, not behind it.
//
// HOW TO USE IT (pure, no fetch, no clock: safe in the browser and on the server)
//   the shocks   GET /api/core/day-drivers -> data.shocks = { COPPER: [{ date, move, z, unit, cause: { title, src, ms, short } }], ... }: the server has matched the headlines. Or work them
//                out here: shocksOf(points, { market: 'COPPER', headlines })
//   a move       withAndWithout(points, shocks)   -> { d20: { all, without, from, to, n, hit, rests }, d60: {...} }   rests = most of the figure is that day, or its sign turns without it
//   a link       linkWithout(a, b, shocks, { n: 60 }) -> { all, without, n, hit, changed }   the correlation of daily changes, with and without the shock days
//   the words    sayShock(shock, 'Copper')        "Copper +9.5% on 31 Dec, 5 usual days at once: a US import tax"
//                sayWithout(w.d20, { unit, shock })  "+7.1% over 20 sessions, but −2.2% without 31 Dec"
// points = [{ date, value }] ascending, one per SESSION, dated by the day the session ENDS. /api/ohlc dates a bar by the day it OPENS: pass it through js/terminal/chainBoard.js ohlcAscending.
// Never used to change a stored series, a frozen rule or a record: it only prints a second figure beside the first. Tested in dayShock.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v), DAY = 864e5;
export const SHOCK_Z = 4, MIN_DAYS = 60, YARD_DAYS = 365, WINDOWS = Object.freeze([20, 60]);

/** What a headline must name to belong to a market. Keys are the live layer's (/api/market-live). */
export const NAMES = Object.freeze({
  COPPER: /\bcopper\b/i, GOLD: /\b(gold|bullion)\b/i, SILVER: /\bsilver\b/i, PLATINUM: /\bplatinum\b/i, PALLADIUM: /\bpalladium\b/i, BRENT: /\b(oil|crude|brent|opec)\b/i, WTI: /\b(oil|crude|wti|opec)\b/i, NATGAS: /\b(natural gas|natgas|lng)\b/i,
  SPX500: /\b(s&p|stocks|shares|equit(y|ies)|wall street)\b/i, NQ: /\b(nasdaq|tech (stocks|shares)|wall street|stocks)\b/i, DXY: /\bdollar\b/i, US2Y: /\b(treasur(y|ies)|yields?|fed|rate (hikes?|cuts?))\b/i, US10Y: /\b(treasur(y|ies)|yields?|fed|rate (hikes?|cuts?))\b/i, VIX: /\b(vix|volatility|wall street|stocks)\b/i,
});
const CAUSE = /\b(tariffs?|import tax(es)?|sanctions?|strikes?|attacks?|war|blockade|ceasefire|export (ban|curbs?)|outage|opec|hikes?|cuts?|raises?|intervention|intervenes?|surprise|inflation|payrolls|cpi|pays?|announces?|imposes?)\b/i, AFTER = /\b(reaction|react|recap|jump|jumps|surges?|soars?|struggles?|extends?|miners)\b/i;

const change = (a, b, unit) => (!fin(a) || !fin(b) ? null : unit === 'bp' ? (b - a) * 100 : unit === 'pt' ? b - a : a > 0 && b > 0 ? (b / a - 1) * 100 : null);
const clean = pts => (Array.isArray(pts) ? pts : []).map(p => (Array.isArray(p) ? { date: p[0], value: p[1] } : p)).filter(p => p?.date && fin(p.value)).map(p => ({ date: String(p.date).slice(0, 10), value: p.value }));
/** Daily moves: [{ date, move }]. unit 'pct' (prices), 'bp' (yields in %), 'pt' (an index counted in points). */
export const movesOf = (points, unit = 'pct') => { const p = clean(points); return p.slice(1).map((x, i) => ({ date: x.date, move: change(p[i].value, x.value, unit) })).filter(m => fin(m.move)); };
/** A usual day before `date`: the standard deviation of the daily moves in the year before it, or null under 60 of them. */
export function usualDay(points, date, unit = 'pct') {
  const from = new Date(Date.parse(`${date}T12:00:00Z`) - YARD_DAYS * DAY).toISOString().slice(0, 10), m = movesOf(points, unit).filter(x => x.date < date && x.date >= from).map(x => x.move); if (m.length < MIN_DAYS) return null;
  const mean = m.reduce((a, b) => a + b, 0) / m.length, sd = Math.sqrt(m.reduce((a, b) => a + (b - mean) ** 2, 0) / (m.length - 1)); return sd > 0 ? sd : null;
}
/** The session a headline falls in: it runs 17:00 to 17:00 New York, so 22:00 London the evening before to 22:00 London (an hour's slip in clock-change weeks does no harm here). */
const inSession = (ms, date) => { const end = Date.parse(`${date}T22:00:00Z`); return ms > end - DAY && ms <= end; };
/** A few plain words for the kind of event, or null when the headline is better quoted. */
export const shortCause = (title, market) => (/\b(tariffs?|import tax(es)?)\b/i.test(title) && /\b(US|U\.S\.|Trump|White House|Washington)\b/.test(title) ? `a US import tax${market === 'COPPER' ? ' on copper' : ''}` : null);
const OTHER_DOLLAR = /\b(Canadian|Australian|New Zealand|Aussie|Kiwi|Singapore|Hong Kong|Taiwan) dollars?\b/gi, ROSE = /\b(rises?|rose|jumps?|jumped|gains?|surges?|soars?|climbs?|rall(y|ies)|higher|highs?)\b/i, FELL = /\b(falls?|fell|drops?|slips?|slides?|tumbles?|slumps?|sinks?|dives?|drags?|lower|lows?|loss(es)?|worst|plunges?|plunged|softens?|weakens?)\b/i;
/** Does a headline name this market? "Canadian Dollar" is not the dollar. */
export const namesIt = (title, market) => !!NAMES[market]?.test(market === 'DXY' ? String(title).replace(OTHER_DOLLAR, '') : String(title));
/** A headline that only tells of the other direction ("Gold falls ..." on a day gold rose) is not set beside the move. */
const wrongWay = (title, dir) => !!dir && (dir > 0 ? FELL.test(title) && !ROSE.test(title) : ROSE.test(title) && !FELL.test(title));
/** The headline that names this market's event that session: one that says what was done before one that says how prices took it, then the better source, then the earlier. */
export function causeOf(headlines, market, date, dir = 0) {
  const score = h => (CAUSE.test(h.title) ? 0 : 2) + (AFTER.test(h.title) ? 1 : 0), tier = h => h.read?.tier ?? h.tier ?? 9;
  const h = (headlines ?? []).filter(x => x?.title && fin(+x.ms) && inSession(+x.ms, date) && namesIt(x.title, market) && !wrongWay(x.title, dir)).sort((a, b) => score(a) - score(b) || tier(a) - tier(b) || a.ms - b.ms)[0];
  return h ? { title: String(h.title).replace(/\s+[-–|]\s+(Reuters|Bloomberg|FXStreet|CNBC|Yahoo[^-]*)$/i, '').trim(), src: String((Array.isArray(h.sources) && h.sources.length ? h.sources[0] : h.source ?? h.src) ?? '').split('/').at(-1) || null, ms: +h.ms, short: shortCause(h.title, market) } : null;
}
/** The shock days in the last `last` sessions, newest first. */
export function shocksOf(points, { market, unit = 'pct', headlines = [], last = 60, all = false } = {}) {
  return movesOf(points, unit).slice(-last).map(m => { const sd = usualDay(points, m.date, unit); if (!sd || Math.abs(m.move) / sd < SHOCK_Z) return null; return { market, date: m.date, move: m.move, z: m.move / sd, unit, cause: causeOf(headlines, market, m.date, Math.sign(m.move)) }; }).filter(x => x && (all || x.cause)).reverse();
}
const dates = shocks => new Set((shocks ?? []).map(s => s?.date ?? s).filter(Boolean));
/** The move over the last n sessions, leaving out the days given. A price compounds, a yield adds up. */
export function windowMove(points, n, unit = 'pct', skip = new Set()) {
  const p = clean(points); if (p.length < n + 1) return null; const from = p.at(-1 - n).date, m = movesOf(p, unit).filter(x => x.date > from), k = m.filter(x => !skip.has(x.date));
  return { move: unit === 'pct' ? (k.reduce((a, x) => a * (1 + x.move / 100), 1) - 1) * 100 : k.reduce((a, x) => a + x.move, 0), from, to: p.at(-1).date, n, hit: m.filter(x => skip.has(x.date)).map(x => x.date) };
}
/** The 20- and 60-session moves with and without the shock days. rests = the figure is mostly that day: without it the sign turns, or under half of it is left. */
export function withAndWithout(points, shocks, { unit = 'pct', windows = WINDOWS } = {}) {
  const skip = dates(shocks), out = {};
  for (const n of windows) { const a = windowMove(points, n, unit), b = a && windowMove(points, n, unit, skip); out[`d${n}`] = a && { all: a.move, without: b.move, from: a.from, to: a.to, n, hit: b.hit, rests: b.hit.length > 0 && (Math.sign(a.move) !== Math.sign(b.move) || Math.abs(b.move) < Math.abs(a.move) / 2) }; }
  return out;
}
const corr = P => { const n = P.length; if (n < 20) return null; const mx = P.reduce((a, p) => a + p[0], 0) / n, my = P.reduce((a, p) => a + p[1], 0) / n; let c = 0, x = 0, y = 0; for (const [u, v] of P) { c += (u - mx) * (v - my); x += (u - mx) ** 2; y += (v - my) ** 2; } return x > 0 && y > 0 ? c / Math.sqrt(x * y) : null; };
/** The link between two markets: the correlation of their daily changes over the last n shared sessions, with and without the shock days of either. changed = it moves by 0.15 or more, or its sign turns. */
export function linkWithout(a, b, shocks, { n = 60, unitA = 'pct', unitB = 'pct' } = {}) {
  const B = new Map(movesOf(b, unitB).map(m => [m.date, m.move])), P = movesOf(a, unitA).filter(m => B.has(m.date)).slice(-n), skip = dates(shocks), hit = P.filter(m => skip.has(m.date)).map(m => m.date), pair = m => [m.move, B.get(m.date)];
  const all = corr(P.map(pair)), without = corr(P.filter(m => !skip.has(m.date)).map(pair));
  return { all, without, n: P.length, hit, changed: hit.length > 0 && all != null && without != null && (Math.abs(all - without) >= 0.15 || (Math.sign(all) !== Math.sign(without) && Math.max(Math.abs(all), Math.abs(without)) >= 0.1)) };
}
// ── the words ──
const dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const fmtMove = (v, unit = 'pct') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${unit === 'bp' ? `${(Math.abs(v) / 100).toFixed(2)} points` : unit === 'pt' ? `${Math.abs(v).toFixed(1)} points` : `${Math.abs(v).toFixed(1)}%`}`;
export const sayShock = (s, name) => (!s ? '' : `${name ?? s.market} ${fmtMove(s.move, s.unit)} on ${dm(s.date)}, ${Math.round(Math.abs(s.z))} usual days at once${s.cause ? `: ${s.cause.short ?? `“${s.cause.title}”`}` : ''}`);
/** '' when no shock day falls inside the window, so a reader can always append it. */
export const sayWithout = (w, { unit = 'pct' } = {}) => (!w?.hit?.length ? '' : `${fmtMove(w.all, unit)} over ${w.n} sessions, ${Math.sign(w.all) !== Math.sign(w.without) ? 'but ' : ''}${fmtMove(w.without, unit)} without ${w.hit.map(dm).join(' and ')}`);

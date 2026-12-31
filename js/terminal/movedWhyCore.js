// js/terminal/movedWhyCore.js: the PURE core of the daily "What moved and why" recap (owner request, 2026-11-29). No DOM, no fetch, no clock (pass `now`).
// The server route /api/moved-why passes in OANDA daily bars (the same shared pull as /api/world-monitor and /api/fx-performance), OANDA M15 bars of the
// session where it has them, the government yields behind /api/global-yields, the /api/eco-grid rows, the news wire (tier 1-2) and the central-bank speech log;
// the view (movedWhyView.js) draws what comes out on Today (top 5) and the World tab (all). Tested in movedWhyCore.test.mjs.
//
// THE RULES
//   Session = the OANDA trading day: 17:00 New York to 17:00 New York, dated by the day it closes on (js/volBacktestEngine.js fetchD1 dates bars the same way).
//   'today' is the session still forming (its move so far, from the M15 bars, against the last daily close); 'last' is the last complete daily bar.
//   'auto' is today once the session is at least AUTO_TODAY_AFTER_H hours old on a weekday, else the last full day.
//   Move = % for prices, bp for yields. z = the move over the standard deviation of that market's daily moves in the 365 days before the session (at least
//   120 of them, or no z), the same rule as the world monitor's z (worldMonitorCore.js moveZ). A partial day is measured against FULL-day moves, so a z early in
//   the session is small by construction. Movers are ranked by |z|; a market with no z is not ranked.
//   Causes are matched by currency / country and by time, from data the desk holds; nothing is inferred and no model is called:
//     release  an /api/eco-grid row that printed inside the session for one of the market's currencies (a row the surprise reader holds back is NEVER a cause)
//     news     a tier-1/2 headline inside the session whose TITLE names one of the market's keys (newsImpact.TITLE_RX, the same rule as newsView.namesMarket)
//     cb       a central-bank calendar row (speech, minutes, decision, testimony) or a speech in the speech log, for one of the market's currencies, that day
//   With M15 bars, the biggest part of the move is the stretch of at most one hour that moved most in the day's direction; a cause timed within
//   +-30 min of it is "at the move" and ranks first, then one the market moved at least a quarter of the day's move on in the 30 min after it, then the
//   rest of the session. Without intraday bars every cause is "same day". When nothing fits, the row says "no matched cause".
//   NOT EVERYTHING IS A MOVE, AND NOT EVERYTHING THAT PRINTED IS A CAUSE (owner 2026-12-21, a quiet Monday whose "top movers" were z 0.9 with a
//   housing-credit print that moved nothing listed as the cause): a mover is `unusual` only at |z| >= UNUSUAL_Z (one ordinary day's spread), and a timed
//   cause the market moved under REACT_MIN_SHARE of the day's move on in the 30 min after (and that is not at the biggest part of the move) is
//   `noReact`: it ranks last and is never the cause in the one-line summary. The panels lead with the unusual movers and say so when there are none.
//   "Rates moved too" is the related yield's move on the same date (US 2y for USD legs, each leg's 2y for a cross, US 10y for gold and silver, the home
//   10y for an index, the other tenor for a yield), with whether it moved the way the market did. Coincidence in time, never a proven cause.
//   The desk's view is the call of record (js/terminal/callOfRecord.js callOf), set against the move as evidence: "went its way" / "went against it".
import { cleanBars, shiftDate, FX_PERF_ROWS, FX_METALS } from './fxPerfCore.js';
import { EQUITY, YIELDS } from './worldMonitorCore.js';
import { TITLE_RX } from '../newsImpact.js';
import { boardClosed } from '../marketCalendars.js';

export const AUTO_TODAY_AFTER_H = 4;
export const AT_MOVE_MS = 30 * 60_000;
export const PEAK_BARS = 4;   // M15 bars: the biggest part of the move is at most one hour
export const MAX_CAUSES = 4;
export const UNUSUAL_Z = 1;            // under this the move is inside one ordinary day's spread for that market
export const REACT_MIN_SHARE = 0.1;    // a cause the market moved less than a tenth of the day's move on (30 min after) drew no reaction
const fin = v => v != null && Number.isFinite(+v);
const round = (v, dp) => (fin(v) ? +(+v).toFixed(dp) : null);
const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);

// ── the universe ──
const HOME = { US: 'USD', EU: 'EUR', UK: 'GBP', JP: 'JPY', HK: 'CNY', AU: 'AUD' };
const IDX_HOME = { SPX500: 'USD', NQ: 'USD', US30: 'USD', US2000: 'USD', EU50: 'EUR', DE30: 'EUR', UK100: 'GBP', JP225: 'JPY', HK33: 'CNY', AU200: 'AUD' };
const IDX_RX = {
  USD: /\b(S&P|Nasdaq|Dow|Wall Street|Russell|US stocks|U\.S\. stocks|US equities)\b/i, EUR: /\b(DAX|Euro Stoxx|European (stocks|shares|equities))\b/i,
  GBP: /\b(FTSE|UK (stocks|shares)|London stocks)\b/i, JPY: /\b(Nikkei|Topix|Japanese (stocks|shares))\b/i, CNY: /\b(Hang Seng|Hong Kong (stocks|shares)|Chinese (stocks|shares)|China|Chinese|PBoC|yuan)\b/i,
  AUD: /\b(ASX|Australian (stocks|shares))\b/i,
};
const OIL_RX = /\b(crude|oil|petroleum|gasoline|distillate|rig count|EIA|API weekly)\b/i;
const YIELD_OF = Object.fromEntries(YIELDS.map(([ccy, country, , t2, t10, name2 = country]) => [ccy, { country, name2, t2, t10 }]));
const label6 = n => `${n.slice(0, 3)}/${n.slice(3)}`;
const COMMOD = { GOLD: 'Gold', SILVER: 'Silver', WTI: 'WTI crude', BRENT: 'Brent crude' };
const NO_ECO = /(?!)/;   // matches nothing: no calendar row is this market's cause
const OTHER = [
  ['COPPER', 'Copper', 'commodity', /\b(copper)\b/i, NO_ECO], ['PLATINUM', 'Platinum', 'commodity', /\b(platinum|XPT)\b/i, NO_ECO], ['PALLADIUM', 'Palladium', 'commodity', /\b(palladium|XPD)\b/i, NO_ECO],
  ['NATGAS', 'US natural gas', 'commodity', /\b(natural gas|nat gas|natgas|LNG)\b/i, /natural gas|nat gas/i],
  ['SOYBEAN', 'Soybeans', 'commodity', /\b(soybeans?|soy)\b/i, NO_ECO], ['WHEAT', 'Wheat', 'commodity', /\b(wheat)\b/i, NO_ECO], ['CORN', 'Corn', 'commodity', /\b(corn)\b/i, NO_ECO], ['SUGAR', 'Sugar', 'commodity', /\b(sugar)\b/i, NO_ECO],
  ['BTCUSD', 'Bitcoin', 'crypto', /\b(bitcoin|BTC|crypto)\b/i, NO_ECO],
];
export const YIELD_ID = (ccy, k) => `${ccy}${k === 'y2' ? YIELD_OF[ccy]?.t2 : YIELD_OF[ccy]?.t10}`;

/** Every market the recap ranks: { id, label, group, unit, ccys (eco/cb match), news (title regexes), rates ([[ccy, 'y2'|'y10', sign]]: sign = the move the market makes when that yield rises, 0 = unsigned) }. */
export function universe() {
  const out = [];
  for (const n of FX_PERF_ROWS) {
    if (FX_METALS.includes(n)) continue;
    const b = n.slice(0, 3), q = n.slice(3);
    out.push({ id: n, label: label6(n), group: 'fx', unit: 'pct', ccys: [b, q], news: [TITLE_RX[b], TITLE_RX[q]].filter(Boolean), rates: [YIELD_OF[b] ? [b, 'y2', 1] : null, YIELD_OF[q] ? [q, 'y2', -1] : null].filter(Boolean) });
  }
  for (const n of ['GOLD', 'SILVER']) out.push({ id: n, label: COMMOD[n], group: 'metal', unit: 'pct', ccys: ['USD'], news: [n === 'SILVER' ? /\b(silver|XAG|precious)\b/i : TITLE_RX.GOLD, TITLE_RX.USD], rates: [['USD', 'y10', -1]] });
  for (const n of ['WTI', 'BRENT']) out.push({ id: n, label: COMMOD[n], group: 'energy', unit: 'pct', ccys: ['USD'], ecoRx: OIL_RX, news: [TITLE_RX.OIL], rates: [] });
  // The rest of the live layer's markets (/api/market-live): until 2026-12-29 the recap ranked 46 markets and said "nothing unusual" on a morning
  // platinum and palladium were up over 4%, which the tile above it named. A US macro print is not offered as their cause (ecoRx), only their own headlines.
  for (const [n, label, group, rx, ecoRx] of OTHER) out.push({ id: n, label, group, unit: 'pct', ccys: ['USD'], ecoRx, news: [rx], rates: [] });
  for (const [n, label] of EQUITY) { const h = IDX_HOME[n]; out.push({ id: n, label, group: 'index', unit: 'pct', ccys: [h], news: [IDX_RX[h], TITLE_RX[h]].filter(Boolean), rates: YIELD_OF[h] ? [[h, 'y10', 0]] : [] }); }
  for (const [ccy, country, , t2, t10, name2 = country] of YIELDS) for (const [k, t, other] of [['y2', t2, 'y10'], ['y10', t10, 'y2']]) out.push({ id: `${ccy}${t}`, label: `${k === 'y2' ? name2 : country} ${t}`, group: 'yield', unit: 'bp', yield: [ccy, k], ccys: [ccy], news: [TITLE_RX[ccy]].filter(Boolean), rates: [[ccy, other, 1]] });
  return out;
}
export { HOME };

// ── the session ──
/** Offset (ms) of a time zone at an instant: local wall time minus UTC. */
function tzOffset(ms, timeZone) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(ms)).reduce((o, x) => (o[x.type] = x.value, o), {});
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}
/** The instant of 17:00 New York on calendar date `iso` (DST-safe). */
export function nyFivePm(iso) {
  const guess = Date.parse(`${iso}T21:00:00Z`);
  const off = tzOffset(guess, 'America/New_York');
  return Date.parse(`${iso}T17:00:00Z`) - off;
}
/** The session dated `date`: { date, from, to } (from = 17:00 New York the day before, to = 17:00 New York on the day). */
export function sessionBounds(date) { return { date, from: nyFivePm(shiftDate(date, { days: 1 })), to: nyFivePm(date) }; }
/** The date of the session forming at `now`. */
export function sessionDateAt(now) {
  const nyDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
  return now >= nyFivePm(nyDate) ? shiftDate(nyDate, { days: -1 }) : nyDate;
}
/** A day the board trades: not a weekend, not 25 December or 1 January. */
const weekday = iso => { const d = new Date(`${iso}T12:00:00Z`).getUTCDay(); return d !== 0 && d !== 6 && !boardClosed(iso); };

/**
 * Which session to recap. mode 'today' | 'last' | 'auto'. lastDate = the last complete daily bar's date (from the bars).
 * { mode: 'today'|'last', date, from, to, partial, why }
 */
export function pickSession({ now, mode = 'auto', lastDate = null } = {}) {
  const cur = sessionDateAt(now), b = sessionBounds(cur), hours = (now - b.from) / 3600e3;
  const todayOk = weekday(cur) && hours > 0;
  const useToday = mode === 'today' ? todayOk : mode === 'last' ? false : todayOk && hours >= AUTO_TODAY_AFTER_H;
  if (useToday) return { mode: 'today', ...b, to: Math.min(b.to, now), partial: true, why: `today so far (${round(hours, 1)} h into the session)` };
  let d = lastDate && lastDate < cur ? lastDate : shiftDate(cur, { days: 1 });
  for (let i = 0; i < 7 && !weekday(d); i++) d = shiftDate(d, { days: 1 });
  const why = mode === 'today' ? 'the session today has not opened (the market is shut): the last full day' : mode === 'auto' && todayOk ? `the session today is under ${AUTO_TODAY_AFTER_H} h old: the last full day` : 'the last full day';
  return { mode: 'last', ...sessionBounds(d), partial: false, why };
}

// ── moves ──
const chg = (a, b, unit) => (unit === 'bp' ? (b - a) * 100 : (b / a - 1) * 100);
/** The sd of a market's daily moves in the 365 days before `date` (bars cleaned). null with fewer than `min`. */
export function dailySd(bars, date, unit, { min = 120 } = {}) {
  const from = shiftDate(date, { days: 365 }), hist = [];
  for (let i = 1; i < bars.length; i++) if (bars[i].date < date && bars[i].date >= from) hist.push(chg(bars[i - 1].close, bars[i].close, unit));
  if (hist.length < min) return { sd: null, n: hist.length };
  const m = hist.reduce((s, x) => s + x, 0) / hist.length, sd = Math.sqrt(hist.reduce((s, x) => s + (x - m) ** 2, 0) / (hist.length - 1));
  return { sd: sd > 0 ? sd : null, n: hist.length };
}
/**
 * One market's move for the session. bars = daily bars ({date, close} or {date, value}); last = the latest price inside the session (today) or null
 * (the session's own daily close is used). { ok, move, z, level, prev, prevDate, why }
 */
export function sessionMove(rawBars, session, unit, { last = null } = {}) {
  const bars = cleanBars(rawBars);
  let prevI = -1; for (let i = bars.length - 1; i >= 0; i--) if (bars[i].date < session.date) { prevI = i; break; }
  if (prevI < 0) return { ok: false, why: 'no close before the session' };
  const prev = bars[prevI];
  let level = null;
  if (session.mode === 'today') level = fin(last) ? +last : null;
  else { const d = bars.find(b => b.date === session.date); level = d ? d.close : null; }
  if (level == null) return { ok: false, why: session.mode === 'today' ? 'no price yet today, or its market is shut' : `no close dated ${session.date}` };
  const move = chg(prev.close, level, unit), { sd, n } = dailySd(bars, session.date, unit);
  return { ok: true, move, z: sd ? move / sd : null, sd, n, level, prev: prev.close, prevDate: prev.date };
}

// ── intraday timing ──
/** Price points of the session: the previous close at the open, then each M15 bar's close at its close time. bars: [{time (s), close}]. */
export function pathOf(m15, session, prev) {
  const pts = [{ t: session.from, p: prev }];
  for (const b of [...(m15 ?? [])].filter(b => fin(b?.close) && fin(b?.time)).sort((a, b) => a.time - b.time)) {
    const t = b.time * 1000 + 15 * 60_000;
    if (b.time * 1000 < session.from || b.time * 1000 >= session.to) continue;
    pts.push({ t: Math.min(t, session.to), p: +b.close });
  }
  return pts;
}
/** The stretch of at most PEAK_BARS bars that moved most in the day's direction: { from, to, move, share } (move in the unit), or null. */
export function peakWindow(pts, dir, unit) {
  if (!dir || (pts?.length ?? 0) < 3) return null;
  let best = null;
  for (let j = 1; j < pts.length; j++) for (let i = Math.max(0, j - PEAK_BARS); i < j; i++) {
    // at most an hour on the clock as well: across a market's daily break four bars ran 13:30 to 15:15 under the words "in that hour" (corn, 2026-12-29)
    if (j - i > 1 && pts[j].t - pts[i].t > PEAK_BARS * 15 * 60_000) continue;
    const m = chg(pts[i].p, pts[j].p, unit) * dir;
    if (m > 0 && (!best || m > best.m)) best = { i, j, m };
  }
  if (!best) return null;
  const day = Math.abs(chg(pts[0].p, pts.at(-1).p, unit));
  return { from: pts[best.i].t, to: pts[best.j].t, move: best.m * dir, share: day > 0 ? Math.min(9.99, best.m / day) : null };
}
const priceAt = (pts, t) => { let p = null; for (const x of pts) { if (x.t <= t) p = x.p; else break; } return p; };
/** The move in the 30 min after `t` (in the unit), or null. */
export function reactionAfter(pts, t, unit) {
  if (!pts || pts.length < 2 || t < pts[0].t || t > pts.at(-1).t) return null;
  const a = priceAt(pts, t), b = priceAt(pts, t + AT_MOVE_MS);
  return a != null && b != null && a > 0 ? chg(a, b, unit) : null;
}

// ── causes ──
export const CB_RX = /speaks|speech|testif|press conference|statement|minutes|hearing|rate decision|policy rate|cash rate|monetary policy|interest rate decision|bank rate|refinancing rate|deposit (facility )?rate|overnight rate|official bank rate|beige book|\b(fomc|ecb|boe|boj|rba|rbnz|boc|snb|mpc)\b|governor|chair\b/i;
const londonHm = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
const signed = (v, dp, unit = '') => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}${unit}` : '');
export const fmtMove = (v, unit) => (unit === 'bp' ? signed(v, 1, ' bp') : signed(v, 2, '%'));
const dayMidnightIso = s => /T00:00:00(\.000)?Z$/.test(String(s ?? ''));

/** The causes that can be matched: { kind, ms, timed (has a real time), ccy, text, weight, tier?, dir? }. Held-back eco rows are dropped and counted. */
export function candidateCauses({ eco = [], news = [], speeches = [] } = {}, session) {
  const inSess = ms => fin(ms) && ms >= session.from && ms <= session.to;
  const out = []; let held = 0;
  for (const r of eco ?? []) {
    if (!r || !inSess(r.ms)) continue;
    if (r.held) { held++; continue; }   // a row the surprise reader holds back is never a cause
    const cb = CB_RX.test(String(r.event ?? ''));
    if (!cb && r.status !== 'released') continue;
    if (!cb && !(r.impact === 'high' || r.impact === 'medium')) continue;
    const num = r.actual != null && r.actual !== '';
    const sTxt = r.surpriseText ?? (fin(r.surprise) ? String(r.surprise) : null);
    const text = cb && !num ? `${r.ccy ?? r.country} ${r.event}`
      : `${r.ccy ?? r.country} ${r.event} ${r.actual}${r.estimate != null && r.estimate !== '' ? ` vs ${r.estimate} expected` : ' (no consensus)'}${sTxt ? ` (surprise ${sTxt}${fin(r.z) ? `, z ${signed(r.z, 1)}` : ''})` : ''}`;
    out.push({ kind: cb ? 'cb' : 'release', ms: r.ms, timed: true, ccy: r.ccy ?? r.country, event: r.event, text, weight: (r.impact === 'high' ? 1 : 0.5) + (fin(r.z) ? Math.min(1, Math.abs(r.z) / 2) : 0), z: fin(r.z) ? r.z : null });
  }
  for (const h of news ?? []) {
    const tier = +(h?.read?.tier ?? h?.tier);
    if (!h?.title || !inSess(+h.ms) || !(tier === 1 || tier === 2)) continue;
    out.push({ kind: 'news', ms: +h.ms, timed: true, title: String(h.title), source: h.source ?? h.sources?.[0] ?? null, tier, impact: h.read?.impact ?? null,
      text: `${String(h.title).slice(0, 160)}${h.source ? ` (${h.source}, tier ${tier})` : ` (tier ${tier})`}`, weight: tier === 1 ? 1 : 0.5 });
  }
  for (const s of speeches ?? []) {
    if (!s || s.skipped || s.error) continue;
    const ms = Date.parse(s.date ?? '');
    const timed = fin(ms) && !dayMidnightIso(s.date);
    const dayOk = fin(ms) && (timed ? inSess(ms) : String(s.date).slice(0, 10) === session.date);
    if (!dayOk) continue;
    const tone = fin(s.score) ? `, read ${s.score > 0.15 ? 'hawkish' : s.score < -0.15 ? 'dovish' : 'neutral'} (${signed(s.score, 2)})` : '';
    out.push({ kind: 'cb', ms: timed ? ms : null, timed, ccy: s.ccy, text: `${s.bank}${s.speaker ? ` ${s.speaker}` : ''}: "${String(s.headline || s.title || '').slice(0, 120)}"${tone}`, weight: 0.8 });
  }
  return { causes: out, held };
}
/** A headline that opens on a named asset or pair is commentary on that asset. */
const OTHER_ASSET_LEAD = /^\s*(gold|silver|xau|xag|platinum|palladium|copper|wti|brent|crude|oil|natural gas|bitcoin|btc|ethereum|[A-Z]{3}\/[A-Z]{3})\b/i;
/** The G10 currency a headline names first (its subject), or null. */
export function leadCcy(title) {
  let best = null, at = Infinity;
  for (const k of ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF']) { const m = TITLE_RX[k]?.exec(String(title ?? '')); if (m && m.index < at) { at = m.index; best = k; } }
  return best;
}
/** Does a cause bear on this market? (currency / country, and for news the title) */
export function causeFits(c, m) {
  if (c.kind === 'news') {
    if (!(m.news ?? []).some(rx => rx.test(c.title))) return false;
    // a story led by another currency is about that currency: "Australian Dollar edges higher ... hawkish Fed backdrop" is an AUD story, not a
    // gold or EUR/USD cause, though it names the Fed. The subject is the G10 currency named first in the title.
    const own = m.news?.[0]?.test(c.title) ?? false;   // the headline names this market itself
    // a story that opens on gold or silver is about that metal, not about a currency pair it happens to mention
    if (m.group === 'fx' && /^\s*(gold|silver|xau|xag)\b/i.test(String(c.title ?? ''))) return false;
    if (m.group === 'fx' || m.group === 'metal') {
      const metal = m.group === 'metal' && own;
      if (!metal) { const lead = leadCcy(c.title); if (lead && !m.ccys.includes(lead)) return false; }
    } else if (!own) {
      // an index, oil, a yield or crypto: a headline led by a currency ("Euro remains subdued as traders await US data") is an FX story, and one led by
      // another asset ("Gold remains under pressure ...") is that asset's story. Neither is a cause of this market (2026-12-22: both were given for a Nasdaq fall).
      const lead = leadCcy(c.title);   // a headline led by this market's own currency or central bank (the Fed for a US index) stays
      if ((lead && !m.ccys.includes(lead)) || OTHER_ASSET_LEAD.test(String(c.title ?? ''))) return false;
    }
    return true;
  }
  if (!m.ccys.includes(c.ccy)) return false;
  if (m.ecoRx && c.kind === 'release') return m.ecoRx.test(c.event ?? '');
  if (c.kind === 'release' && OIL_RX.test(c.event ?? '')) return false;   // an oil inventory print is an oil cause, not a dollar one
  if (m.ecoRx && c.kind === 'cb') return false;   // oil: a central-bank event is not an oil cause
  return true;
}
/** The direction a headline's read implies for the market (+1 / -1 / 0), from read.impact (base minus quote for a pair). */
function newsDir(c, m) {
  const im = c.impact ?? {}, v = k => (fin(im[k]) ? +im[k] : 0);
  if (m.group === 'fx') return sgn(v(m.ccys[0]) - v(m.ccys[1]));
  if (m.group === 'metal') return sgn(v('GOLD'));
  if (m.group === 'energy') return sgn(v('OIL'));
  if (m.group === 'index') return sgn(v('EQUITIES'));
  return 0;
}
/** When an event at `ms` is credited with the move: { timing, rank, react, against }. A cause comes before the move it explains: up to AT_MOVE_MS ahead of the largest
 *  move, never after that move has ended (a 05:00 print was given for a 03:30-04:30 move). One the market then moved AGAINST is kept but ranked low. */
function creditAt(ms, m, { pts, peak, dir, dayMove }) {
  const react = reactionAfter(pts, ms, m.unit);
  if (ms >= peak.from - AT_MOVE_MS && ms <= peak.to) { const against = !!(fin(react) && dir && react * dir < 0); return { timing: 'at the move', rank: against ? 1 : 3, react, against }; }
  // AFTER THE BIGGEST PART IT IS NEVER THE CAUSE, even when the market then moved again (2026-12-29: an 11:26 headline was given as "moved it" for a GBP/CAD
  // move whose biggest part was 07:15 to 08:15). A second leg of a quarter of the day's move or more is recorded as laterPush and said as that.
  if (ms > peak.to) return { timing: 'later in the session', rank: 0.5, react, against: false, after: true, laterPush: !!(fin(react) && fin(dayMove) && Math.abs(dayMove) > 0 && react * dir >= 0.25 * Math.abs(dayMove)) };
  if (fin(react) && fin(dayMove) && Math.abs(dayMove) > 0 && react * dir >= 0.25 * Math.abs(dayMove)) return { timing: 'the market moved after it', rank: 2, react, against: false };
  // earlier, and the market then went the other way: listed, but never as what moved it (2026-12-30: a 14:08 headline after which EUR/USD rose stood as the cause of its fall)
  const other = !!(fin(react) && dir && react * dir < 0);
  return { timing: 'earlier in the session', rank: other ? 0.7 : 1, react, against: other, after: false };
}
/**
 * The chance rate beside a cause: how often a time picked at random in the session (every 15 minutes) would have been credited with this move, and so how often
 * at least one of `n` random times would. With several items on the day something nearly always "fits" (review 2026-12-25: 63 to 77% of sessions with 8 random times).
 */
export function chanceOfCause(m, n, ctx) {
  if (!ctx.pts?.length || !ctx.peak || !(n > 0)) return null;
  let k = 0, tot = 0; for (let t = ctx.pts[0].t; t <= ctx.pts.at(-1).t; t += 15 * 60_000) { tot++; if (creditAt(t, m, ctx).rank >= 2) k++; }
  return tot < 8 ? null : round(1 - (1 - k / tot) ** n, 2);
}
/**
 * The causes of one mover, ranked: at the move, then moved it after, then the rest of the session (and within each, the weight).
 * pts = pathOf(...) or null; peak = peakWindow(...) or null.
 */
export function rankCauses(cands, m, { pts = null, peak = null, dir = 0, dayMove = null } = {}) {
  const out = [];
  for (const c of cands) {
    if (!causeFits(c, m)) continue;
    let timing = 'same day', rank = 1, react = null, against = false, after = false, laterPush = false;
    if (pts && peak && c.timed && fin(c.ms)) {
      ({ timing, rank, react, against, after = false, laterPush = false } = creditAt(c.ms, m, { pts, peak, dir, dayMove }));
    }
    // measured, away from the move, and the market did not move on it: printed that session, but not a cause
    const flat = timing !== 'at the move' && fin(react) && (Math.abs(react) < (m.unit === 'bp' ? 0.05 : 0.005) || (fin(dayMove) && Math.abs(react) < REACT_MIN_SHARE * Math.abs(dayMove)));
    if (flat) rank = 0;
    const nd = c.kind === 'news' ? newsDir(c, m) : 0;
    out.push({ kind: c.kind, at: fin(c.ms) ? new Date(c.ms).toISOString() : null, time: fin(c.ms) && c.timed ? londonHm(c.ms) : null, timing, text: c.text,
      react: fin(react) ? round(react, m.unit === 'bp' ? 1 : 3) : null, noReact: flat, against, after, ...(laterPush && !flat ? { laterPush: true } : {}), readDir: nd || null, readWith: nd && dir ? nd === dir : null, score: rank + c.weight });
  }
  out.sort((a, b) => b.score - a.score || (a.at ?? '').localeCompare(b.at ?? ''));
  // one line per story: the same headline on two feeds is one cause
  const seen = new Set();
  return out.filter(c => { const k = `${c.kind}|${c.text.slice(0, 60).toLowerCase()}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

// ── rates moved too ──
/** The bp move of each yield on the session date: { 'USD2y': { bp, z, date } }. A yield with no print dated `date` is left out (issuers publish a day late). */
export function yieldMoves(yields = {}, date) {
  const out = {};
  for (const [ccy] of YIELDS) for (const k of ['y2', 'y10']) {
    const bars = cleanBars(yields?.[ccy]?.[k]); const i = bars.findIndex(b => b.date === date);
    if (i < 1) continue;
    const bp = (bars[i].close - bars[i - 1].close) * 100, { sd } = dailySd(bars, date, 'bp');
    out[YIELD_ID(ccy, k)] = { bp: round(bp, 1), z: sd ? round(bp / sd, 2) : null, date, level: round(bars[i].close, 3) };
  }
  return out;
}
/** The "rates moved too" line of one mover: { text, with (true / false / null), legs }. null when the market has no related rate. */
export function ratesLine(m, ym, dir, session) {
  if (!m.rates?.length) return null;
  const legs = m.rates.map(([ccy, k, s]) => ({ id: YIELD_ID(ccy, k), label: `${k === 'y2' ? YIELD_OF[ccy].name2 : YIELD_OF[ccy].country} ${k === 'y2' ? YIELD_OF[ccy].t2 : YIELD_OF[ccy].t10}`, s, ...(ym?.[YIELD_ID(ccy, k)] ?? {}) }));
  const have = legs.filter(l => fin(l.bp));
  if (!have.length) return { text: `rates: no ${legs.map(l => l.label).join(' / ')} print dated ${session.date} yet (the issuers publish a day late)`, with: null, legs, pending: true };
  const parts = have.map(l => `${l.label} ${signed(l.bp, 1, ' bp')}${fin(l.z) && Math.abs(l.z) >= 1.5 ? ` (z ${signed(l.z, 1)})` : ''}`);
  let impl = 0, signedLegs = have.filter(l => l.s);
  if (signedLegs.length && signedLegs.length === legs.filter(l => l.s).length) impl = sgn(signedLegs.reduce((a, l) => a + l.s * l.bp, 0));
  let tail = '', w = null;
  if (m.group === 'fx' && signedLegs.length === 2) { const sp = signedLegs[0].bp - signedLegs[1].bp; tail = `; the 2y spread moved ${signed(sp, 1, ' bp')} for ${m.ccys[0]}`; }
  if (impl && dir) { w = impl === dir; tail += w ? ': rates moved the same way' : ': rates moved the other way'; }
  // 2026-12-30: "rates moved too: US 2y 0.0 bp" said the opposite of its own figure. A related yield that did not move is said so, with the same issuer's 10-year when that one did
  const still = have.every(l => Math.abs(l.bp) < 0.5), tens = still ? [...new Set(m.rates.filter(r => r[1] === 'y2').map(r => r[0]))].map(c => [c, ym?.[YIELD_ID(c, 'y10')]]).filter(([, y]) => fin(y?.bp) && Math.abs(y.bp) >= 1) : [];
  if (still) return { text: `the related yields did not move: ${parts.join(', ')}${tens.length ? `; ${tens.map(([c, y]) => `${YIELD_OF[c].country} ${YIELD_OF[c].t10} ${signed(y.bp, 1, ' bp')}`).join(', ')}` : ''}`, with: w, legs };
  return { text: `rates moved too: ${parts.join(', ')}${tail}`, with: w, legs };
}

// ── the desk's view against the move ──
/**
 * "the call is short EUR/USD (lean bearish, untested lean): the move went its way" from a call of record (callOfRecord.callOf, the kept bias
 * system's call) and the move's sign. Evidence wording, not a call. call = { dir, call, label, grade } or null.
 */
export function deskLine(call, mover) {
  if (!call || call.dir == null || !mover) return null;
  const d = sgn(mover.move);
  const side = call.dir > 0 ? 'long' : call.dir < 0 ? 'short' : 'flat';
  // the call of record is the kept bias system's (owner 2026-12-22): "the call is short EUR/USD (lean bearish, untested lean): ..."
  if (call.dir === 0) return { rel: 'flat', text: `the call is flat ${mover.label}: no side on this move` };
  if (!d) return { rel: 'flat-move', text: `the call is ${side} ${mover.label}: the market barely moved` };
  const rel = d === call.dir ? 'with' : 'against', lab = [call.label && call.label !== call.call ? String(call.label).toLowerCase() : '', call.grade ?? ''].filter(Boolean).join(', ');
  return { rel, text: `the call is ${side} ${mover.label}${lab ? ` (${lab})` : ''}: the move went ${rel === 'with' ? 'its way' : 'against it'}` };
}

/** The one-line summary of a mover. */
export function moverLine(r) {
  const head = `${r.label} ${fmtMove(r.move, r.unit)}${fin(r.z) ? ` (z ${signed(r.z, 1)})` : ''}`;
  const top = r.causes.find(c => !c.noReact && !c.after && !(c.against && c.timing === 'earlier in the session'));
  if (!top && r.causes.length) return `${head}: ${r.causes.some(c => !c.noReact && c.after) ? `what matched came after the biggest part of the move${r.peak ? ` (${r.peak.fromHm} to ${r.peak.toHm})` : ''}` : 'nothing matched that it reacted to'}`;
  return top ? `${head}: ${top.text}${top.time ? ` at ${top.time}` : ''}${top.timing !== 'same day' ? `, ${top.timing}` : ''}` : `${head}: no matched cause`;
}

// ── the day's largest swings, held or not (2026-12-29) ──
/**
 * THE RANKING ABOVE IS OF THE NET MOVE, so a round trip is invisible in it: platinum rose 4.9% and came back to +1.2% and the panel said nothing. This is a
 * second, separate fact, never mixed into the ranking: for each live market (/api/market-live `markets`), the furthest price went from the 00:00 London open
 * today, on the side it went furthest, beside where it is now. Ranked in u (that market's usual move from the open), the unit the asset cards use.
 * { since, rows: [{ id, label, dir, pct, u, nowPct, nowU, gaveBack (share of the excursion given back, 0..1+), roundTrip }], n }
 */
export function daySwings(markets, { top = 3, minU = 1 } = {}) {
  const names = Object.fromEntries(universe().filter(m => m.group !== 'yield').map(m => [m.id, m.label])), rows = [];
  for (const [id, m] of Object.entries(markets ?? {})) {
    if (!m || !fin(m.open) || !(m.open > 0) || !fin(m.highU) || !fin(m.lowU) || !fin(m.hi) || !fin(m.lo)) continue;
    const up = Math.abs(m.highU) >= Math.abs(m.lowU), u = up ? +m.highU : +m.lowU, pct = ((up ? m.hi : m.lo) / m.open - 1) * 100, nowPct = fin(m.chgPct) ? +m.chgPct : null;
    if (!(Math.abs(u) >= minU) || !pct || nowPct == null) continue;
    const gave = 1 - nowPct / pct;
    rows.push({ id, label: names[id] ?? id, dir: up ? 1 : -1, pct: round(pct, 2), u: round(u, 2), nowPct: round(nowPct, 2), nowU: round(m.nowU, 2), gaveBack: round(gave, 2), roundTrip: gave >= 0.5 });
  }
  rows.sort((a, b) => Math.abs(b.u) - Math.abs(a.u));
  // the largest, and after them any other market that has given back half or more of a swing of two usual moves
  const first = rows.slice(0, top), rest = rows.slice(top).filter(r => r.roundTrip && Math.abs(r.u) >= 2).slice(0, 3);
  return { since: '00:00 London', rows: [...first, ...rest], n: rows.length };
}
/** The payload with each mover's figure since 00:00 London beside its session figure, and the swings. live = /api/market-live's { date, markets }; only while both are on the same day. */
export function withLiveDay(data, live) {
  if (!data?.movers || data.session?.mode !== 'today' || !live?.date || live.date !== data.session.date) return data;
  return { ...data, movers: data.movers.map(r => (fin(live.markets?.[r.id]?.chgPct) ? { ...r, sinceMidnight: round(live.markets[r.id].chgPct, 2) } : r)), swings: daySwings(live.markets) };
}

/**
 * The whole /api/moved-why payload.
 *   bars      { id: OANDA daily bars } for the price markets
 *   m15       { id: OANDA M15 bars [{time (s), close}] } of the session (for 'today' the last one is the price now)
 *   yields    the /api/global-yields raw series { USD: { y2, y10 }, ... }
 *   eco       /api/eco-grid rows; news = the wire items; speeches = the speech log
 *   session   from pickSession
 */
export function buildMovedWhy({ bars = {}, m15 = {}, yields = {}, eco = [], news = [], speeches = [], session, now, top = 10, errors = {}, asOf = {} } = {}) {
  const U = universe(), ym = yieldMoves(yields, session.date);
  const { causes: cands, held } = candidateCauses({ eco, news, speeches }, session);
  const rows = [], skipped = [], skip = o => skipped.push(o);
  for (const m of U) {
    let mv;
    if (m.group === 'yield') {
      const [ccy, k] = m.yield, y = ym[m.id];
      if (!yields?.[ccy]?.[k]?.length) { skipped.push({ id: m.id, why: 'no yield series' }); continue; }
      if (!y) { skipped.push({ id: m.id, why: `no print dated ${session.date}` }); continue; }
      mv = { ok: true, move: y.bp, z: y.z, level: y.level };
    } else {
      if (!bars[m.id]?.length) { skip({ id: m.id, label: m.label, group: m.group, why: errors[m.id] ?? 'no daily bars' }); continue; }
      const last = session.mode === 'today' ? [...(m15[m.id] ?? [])].filter(b => fin(b?.close) && b.time * 1000 >= session.from).sort((a, b) => a.time - b.time).at(-1)?.close ?? null : null;
      mv = sessionMove(bars[m.id], session, m.unit, { last });
      if (!mv.ok) { skip({ id: m.id, label: m.label, group: m.group, why: mv.why }); continue; }
    }
    if (!fin(mv.z)) { skip({ id: m.id, label: m.label, group: m.group, why: 'under 120 daily moves in the past year: no z' }); continue; }
    rows.push({ m, mv });
  }
  rows.sort((a, b) => Math.abs(b.mv.z) - Math.abs(a.mv.z));
  const movers = rows.slice(0, top).map(({ m, mv }) => {
    const dir = sgn(mv.move);
    const pts = m.group !== 'yield' && m15[m.id]?.length ? pathOf(m15[m.id], session, mv.prev) : null;
    const peak = pts ? peakWindow(pts, dir, m.unit) : null;
    const ctx = { pts: peak ? pts : null, peak, dir, dayMove: mv.move }, ranked = rankCauses(cands, m, ctx), causes = ranked.slice(0, MAX_CAUSES).map(({ score, ...c }) => c);
    const credited = ranked.some(c => c.timing === 'at the move' && !c.against || c.timing === 'the market moved after it'), chance = credited ? chanceOfCause(m, ranked.filter(c => c.time).length, ctx) : null;
    const r = {
      id: m.id, label: m.label, group: m.group, unit: m.unit, move: round(mv.move, m.unit === 'bp' ? 1 : 3), z: round(mv.z, 2), level: mv.level ?? null,
      intraday: !!peak,
      peak: peak ? { from: new Date(peak.from).toISOString(), to: new Date(peak.to).toISOString(), fromHm: londonHm(peak.from), toHm: londonHm(peak.to), move: round(peak.move, m.unit === 'bp' ? 1 : 3), share: round(peak.share, 2) } : null,
      unusual: Math.abs(mv.z) >= UNUSUAL_Z, causes, chance, noCause: !causes.length, noReaction: causes.length > 0 && causes.every(c => c.noReact), rates: ratesLine(m, ym, dir, session),
    };
    r.line = moverLine(r);
    return r;
  });
  return {
    ok: movers.length > 0, at: fin(now) ? new Date(now).toISOString() : null,
    session: { mode: session.mode, date: session.date, from: new Date(session.from).toISOString(), to: new Date(session.to).toISOString(), partial: !!session.partial, why: session.why },
    movers, unusual: rows.filter(r => Math.abs(r.mv.z) >= UNUSUAL_Z).length, ranked: rows.length, universe: U.length, rankedPrices: rows.filter(r => r.m.group !== 'yield').length, priceUniverse: U.filter(m => m.group !== 'yield').length,
    // the session's own clock, in words a reader can set beside the tiles that count from 00:00 London
    session0: { fromHm: londonHm(session.from), fromDay: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' }).format(new Date(session.from)) }, heldBack: held, skipped, sources: asOf,
    missing: Object.entries(errors ?? {}).map(([k, why]) => ({ key: k, why: String(why).slice(0, 160) })),
    note: 'Ranked by z: the session\'s move over the spread of that market\'s daily moves in the past year (a partial day against full days). Causes are what printed, was said or was headlined that session for the market\'s currencies, ranked by timing against the biggest hour of the move where M15 bars exist; held-back releases are never used. A move under z 1 is inside an ordinary day; a release or headline the market did not move on in the 30 minutes after is marked no reaction. Coincidence in time, not proof; no model reads it. Market data, not a call.',
  };
}

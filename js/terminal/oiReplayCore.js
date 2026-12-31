// js/terminal/oiReplayCore.js: the PURE half of the terminal's OI Replay tab (js/terminal/oiReplayView.js). No DOM, no fetch.
//
// Owner 2026-12-20: OI Replay (oi-replay.html) rebuilt as a Desk Terminal tab, with the frame of C.OG's Forecast Terminal around the same OI data: a
// levels panel, a replay clock, a blind day, a capture-days strip, and the book by strike beside the chart. The DATA and the RULES are the old page's,
// unchanged: /api/oi-replay lines, 07:00 -> 07:00 London days, a line counts from 07:00 or the capture (whichever is later), a touch is the first bar
// from then on that trades through it, a reaction is 0.25 day-move back the way price came before 0.25 day-move through, ghosts are the same lines
// moved by 0.25 / 0.5 day-move. buildDays, reaction, flipOf and the regime are ports of oi-replay.html, so the two pages give the same numbers.
//
// New here (drawing only, no new claim): line weight from strength, nearby lines merged into a zone, the levels table, the state of a day at a
// replay clock time (nothing after the clock is shown), the book by strike, the day strip, and the day-to-day drift of a level.
// Chart time everywhere = the London wall clock held as if it were UTC seconds (what /api/ohlc-range returns), so the axis reads London time.

import { KIND, namedAt, profileLineName } from '../optionLevels.js';

const fin = v => v != null && v !== '' && Number.isFinite(+v);

/** Line types: [label, theme token, family]. Colours are theme tokens (themeTokens.test.mjs); the label and the levels panel tell same-colour types apart. */
export const TYPES = {
  call_wall: ['Call wall', 'dn', 'walls'], put_wall: ['Put wall', 'up', 'walls'],
  gamma_peak: ['Largest gamma strike', 'tx', 'gamma'], short_gamma_node: ['Short-gamma strike', 'dn', 'gamma'], long_gamma_node: ['Long-gamma strike', 'up', 'gamma'],
  zero_gamma: ['Gamma flip (3 days)', 'pur2', 'flips'], gex_flip: ['Gamma flip, by expiry', 'pur3', 'flips'], gamma_flip: ['Gamma flip, simple count', 'pur', 'flips'],
  vanna_flip: ['Vanna flip', 'blue2', 'flips'], charm_flip: ['Charm flip', 'gold2', 'flips'],
  max_pain: ['Max pain', 'gold', 'pain'], oi_volume: ['Busiest strike', 'blue', 'volume'], hvl: ['Largest gamma, main', 'teal', 'volume'],
  exp_hi: ['One day up', 'flat', 'exp'], exp_lo: ['One day down', 'flat', 'exp'],
};
export const FAMILIES = [['walls', 'Walls'], ['gamma', 'Gamma'], ['flips', 'Flips'], ['pain', 'Max pain'], ['volume', 'Volume'], ['exp', 'Exp move']];
const GROUP_SHORT = { d0_1: '0–1d', d2_7: '2–7d', d8_45: '8–45d', d46p: '46+d' };
/**
 * A stored line in the site's words (js/optionLevels.js), with its book: "Call gamma wall 1 · 8–45d", "Flip, re-priced · main 28d", "Max pain · today". The archive's own label is
 * kept as `raw`. Display only: prices, types and touches are untouched. oi = that day's capture (its strongest group, its main expiry's days, where its one-day size came from).
 */
export function siteLabel(l, oi) {
  const mainDte = oi?.flips?.main?.dte, main = fin(mainDte) ? `main ${mainDte}d` : 'main expiry';
  if (l.src === 'walls') {
    const kind = l.type, dte = fin(l.dte) ? +l.dte : +(/(\d+)DTE/.exec(String(l.label ?? ''))?.[1] ?? NaN), when = dte === 0 ? 'today' : fin(dte) ? (dte === mainDte ? main : `${dte}d`) : main;
    return KIND[kind] ? `${kind === 'call_wall' || kind === 'put_wall' ? namedAt({ kind, price: l.price }, oi?.spot).short : KIND[kind].name} · ${when}` : l.label;
  }
  const group = l.book ?? oi?.strongBook, hidden = l.src === 'book', n = profileLineName(l.type, { rank: l.rank ?? null, group, hidden, main: fin(mainDte) ? { dte: mainDte } : null });
  if (l.type === 'exp_hi' || l.type === 'exp_lo') return `One day ${l.type === 'exp_hi' ? 'up' : 'down'} · ${oi?.dayMoveSource === 'forecast' ? 'forecast' : 'implied'}`;
  const also = (l.alsoIn ?? []).map(b => GROUP_SHORT[b] ?? null).filter(Boolean), own = (hidden && / · (.+)$/.exec(String(l.label ?? ''))?.[1]) || (GROUP_SHORT[group] ?? '');
  const book = l.type === 'zero_gamma' ? 'next 3 days' : l.type === 'oi_volume' ? 'all expiries' : !hidden && ['gex_flip', 'max_pain', 'vanna_flip', 'charm_flip'].includes(l.type) ? main : own;
  return `${n.short}${book ? ` · ${book}` : ''}${also.length && book === own ? ` +${also.join('/')}` : ''}`;
}
export const typeLabel = t => TYPES[t]?.[0] ?? String(t ?? '').replace(/_/g, ' ');
export const typeTone = t => TYPES[t]?.[1] ?? 'tx2';
/** Every theme token the tab's canvas reads. */
export const TONES = ['up', 'dn', 'tx', 'tx2', 'tx3', 'line', 'line2', 'bg1', 'bg2', 'pur', 'pur2', 'pur3', 'gold', 'gold2', 'blue', 'blue2', 'teal', 'flat'];

/** Sources a line can come from (the old page's six). */
export const SOURCES = [
  { id: 'profile', label: 'OI Profile (strongest book)' }, { id: 'd0_1', label: '0–1d book' }, { id: 'd2_7', label: '2–7d book' },
  { id: 'd8_45', label: '8–45d book' }, { id: 'd46p', label: '46+d book' }, { id: 'walls', label: 'OI WALLS export' },
];
export const srcOf = l => (l.src === 'book' ? (l.book || 'd46p') : l.src);
export const srcLabel = l => SOURCES.find(s => s.id === srcOf(l))?.label ?? l.src;
/** Line style says how far out the book is: solid 0–1 days (and whole-book lines), dashed 2–7 days, dotted longer, dash-dot the OI WALLS export. */
export function dashOf(l) {
  if (l.src === 'walls') return [8, 3, 2, 3];
  if (l.wholeBook) return [];
  return l.book === 'd2_7' ? [6, 4] : l.book === 'd8_45' || l.book === 'd46p' ? [2, 3] : [];
}
export const dashName = l => { const d = dashOf(l); return !d.length ? 'solid' : d.length === 4 ? 'dash-dot' : d[0] > 3 ? 'dashed' : 'dotted'; };

export const GHOST_OFFS = [-0.5, -0.25, 0.25, 0.5];   // ghost lines: each real line moved this many day-moves
export const REACT_DM = 0.25;                          // a reaction: 0.25 day-move back the way price came before 0.25 day-move through
export const SPEEDS = [1, 2, 5, 10, 30];               // replay: candles a second
export const TFS = [['M5', '5m'], ['M15', '15m'], ['M30', '30m'], ['H1', '1h']];
export const ZONE_STEPS = [0, 0.05, 0.1, 0.2];         // lines within this many day-moves of each other are drawn as one zone (0 = off)

export const NAMES = { 'XAU/USD': 'Gold', NAS100_USD: 'Nasdaq 100', SPX500_USD: 'S&P 500', US30_USD: 'Dow', US2000_USD: 'Russell 2000', 'XAG/USD': 'Silver', 'XCU/USD': 'Copper',
  'XPT/USD': 'Platinum', 'XPD/USD': 'Palladium', WTICO_USD: 'WTI', BCO_USD: 'Brent', NATGAS_USD: 'Nat gas', SOYBN_USD: 'Soybeans', CORN_USD: 'Corn', WHEAT_USD: 'Wheat' };
export const nameOf = k => NAMES[k] || k;
const CMDTY_DP = { 'XAG/USD': 3, 'XCU/USD': 4, 'XPT/USD': 2, 'XPD/USD': 2, WTICO_USD: 2, BCO_USD: 2, NATGAS_USD: 3, SOYBN_USD: 4, CORN_USD: 4, WHEAT_USD: 4 };
/** Decimals for a market: spot terms, or CME terms when the candles are futures (6J/6C/6S quote the inverse, grains in cents, indices in quarter points). */
export function priceDp(k, { futures = false, inverted = false } = {}) {
  if (futures) {
    if (inverted) return 7;
    if (['SOYBN_USD', 'CORN_USD', 'WHEAT_USD', 'NAS100_USD', 'SPX500_USD', 'US30_USD', 'US2000_USD'].includes(k)) return 2;
    if (k === 'XAU/USD') return 1;
  }
  if (k in CMDTY_DP) return CMDTY_DP[k];
  if (k === 'XAU/USD') return 2;
  if (/_USD$/.test(k)) return 1;
  if (/JPY/.test(k)) return 3;
  return 5;
}

// ── saved settings ──────────────────────────────────────────────────────────
export const CFG_KEY = 'deskOiReplay.v1';
export const DEFAULTS = {
  pair: 'XAU/USD', tf: 'M15', source: 'oanda', dteMin: null, dteMax: null, wallSide: 'price',
  src: { profile: true, d0_1: true, d2_7: true, d8_45: true, d46p: false, walls: false },
  types: Object.fromEntries(Object.keys(TYPES).map(t => [t, !['exp_hi', 'exp_lo', 'hvl'].includes(t)])),
  minStrength: 0.3, touchOnly: false, labels: 'top', hilo: true, capLine: true, sessions: true, drift: true, ghostDraw: false, bot: false,
  zones: 0.1, profile: 'oi', regime: { on: true, flip: 'gamma', book: 'main', band: 0.25 }, span: 8,
};
/** How much history the tab opens with, in capture days (0 = every capture day held). */
export const SPANS = [[8, '1 wk', 'The latest 8 capture days'], [22, '1 mo', 'The latest 22 capture days'], [66, '3 mo', 'The latest 66 capture days'], [0, 'All', 'Every capture day held; the option book is rebuilt for each day, so this takes about a minute the first time']];
/** Two picked dates as a range inside the capture archive: swapped if back to front, clamped to the first and last capture. null if either is not a date. */
export function dateRange(dates, a, b) {
  const ok = x => /^\d{4}-\d{2}-\d{2}$/.test(x ?? ''); if (!ok(a) || !ok(b)) return null;
  const xs = (dates ?? []).slice().sort(); let from = a < b ? a : b, to = a < b ? b : a;
  if (xs.length) { if (to < xs[0] || from > xs.at(-1)) return null; if (from < xs[0]) from = xs[0]; if (to > xs.at(-1)) to = xs.at(-1); }
  return { from, to };
}
/** The first date of the latest `span` capture days (0 = all). null with no dates. */
export const spanFrom = (dates, span) => { const xs = (dates ?? []).slice().sort(); return xs.length ? xs[span > 0 ? Math.max(0, xs.length - span) : 0] : null; };
export function loadCfg(store) {
  let s = {}; try { s = JSON.parse(store?.getItem(CFG_KEY) || '{}') || {}; } catch { s = {}; }
  const c = { ...DEFAULTS, ...s };
  // owner 2026-12-30: the bot's backtest trades start switched off, one press away (the test lost 0.14R a trade). A setting saved before that date was the old
  // default, not a choice, so it is read as off until the button is pressed once (botPick)
  if (!s.botPick) c.bot = false;
  c.src = { ...DEFAULTS.src, ...(s.src || {}) }; c.types = { ...DEFAULTS.types, ...(s.types || {}) }; c.regime = { ...DEFAULTS.regime, ...(s.regime || {}) };
  if (!TFS.some(([g]) => g === c.tf)) c.tf = DEFAULTS.tf;
  if (!ZONE_STEPS.includes(c.zones)) c.zones = DEFAULTS.zones;
  c.span = +c.span; if (!SPANS.some(([n]) => n === c.span)) c.span = DEFAULTS.span;
  return c;
}
export const saveCfg = (store, c) => { try { store?.setItem(CFG_KEY, JSON.stringify(c)); return true; } catch { return false; } };

// ── time ────────────────────────────────────────────────────────────────────
export const DAY = 86400, SEVEN = 7 * 3600;
/** A candle's "YYYY-MM-DD HH:MM:SS" London wall time -> chart seconds. */
export const chartT = c => Math.floor(Date.parse(String(c.datetime).replace(' ', 'T') + 'Z') / 1000);
/** The 07:00 -> 07:00 London day a chart time belongs to. */
export const sessOf = t => new Date((t - SEVEN) * 1000).toISOString().slice(0, 10);
export const addDay = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
export const isWeekend = d => [0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay());
export const hhmm = t => (fin(t) ? new Date(t * 1000).toISOString().slice(11, 16) : '');
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu 18 Dec 2026" from a YYYY-MM-DD. */
export function dayLabel(d, { year = true } = {}) {
  const x = new Date(d + 'T12:00:00Z'); if (Number.isNaN(+x)) return String(d ?? '');
  return `${WD[x.getUTCDay()]} ${x.getUTCDate()} ${MO[x.getUTCMonth()]}${year ? ' ' + x.getUTCFullYear() : ''}`;
}
/** The axis and crosshair labels: chart time already IS London wall time, so read it with the UTC getters. blind = no date anywhere. */
export function tickLabel(sec, type, blind = false) {
  if (!fin(sec)) return '';
  const x = new Date(sec * 1000);
  return !blind && type != null && type <= 2 ? `${x.getUTCDate()} ${MO[x.getUTCMonth()]}` : hhmm(sec);
}
export const timeLabel = (sec, blind = false) => (!fin(sec) ? '' : blind ? hhmm(sec) : `${dayLabel(new Date(sec * 1000).toISOString().slice(0, 10), { year: false })} ${hhmm(sec)}`);
let _ldn = null;
/** A real UTC instant (ms) -> London wall clock seconds (the chart's time axis). */
export function wallSec(ms) {
  _ldn ??= new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(_ldn.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) / 1000;
}
/** Session bands between two chart times, London wall clock: Asia 00:00–06:00 (owner ruling 2026-12-04), London from 07:00, New York 13:00–21:00. */
export function sessionBands(t0, t1) {
  const out = [];
  if (!fin(t0) || !fin(t1) || t1 < t0) return out;
  for (let d = Math.floor(t0 / DAY) * DAY; d <= t1; d += DAY) {
    const wd = new Date(d * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue;
    out.push({ id: 'asia', label: 'Asia', a: d, b: d + 6 * 3600, shade: true }, { id: 'london', label: 'London', a: d + SEVEN, b: d + 13 * 3600, shade: false }, { id: 'ny', label: 'New York', a: d + 13 * 3600, b: d + 21 * 3600, shade: true });
  }
  return out.filter(s => s.b >= t0 && s.a <= t1);
}

// ── days (a port of oi-replay.html buildDays; same rules, same numbers) ─────
/**
 * Group candles into 07:00 -> 07:00 London days; attach that day's capture (or carry the last one over a weekend); put every price in the chart's
 * terms (spot, or the futures contract the bars are on); and find, per line, the first bar from the capture on that traded through it.
 * values: /api/ohlc-range or /api/oi-replay/futures candles. oiDays: /api/oi-replay days. Returns { days, barTimes }.
 */
export function buildDays(values, oiDays = {}, { futures = false } = {}) {
  const by = new Map();
  for (const c of values ?? []) {
    const t = chartT(c), date = sessOf(t);
    if (!Number.isFinite(t) || !(+c.open > 0)) continue;
    let d = by.get(date);
    if (!d) { d = { date, w0: Date.parse(date + 'T07:00:00Z') / 1000, bars: [] }; by.set(date, d); }
    d.bars.push([t, +c.open, +c.high, +c.low, +c.close, c.code || null]);
  }
  const oiDates = Object.keys(oiDays).sort(), barTimes = [];
  const days = [...by.values()].sort((a, b) => a.w0 - b.w0).map(d => {
    d.bars.sort((a, b) => a[0] - b[0]);
    d.w1 = d.w0 + DAY;
    let oi = oiDays[d.date] || null, carried = null;
    if (!oi) { const prev = oiDates.filter(x => x < d.date && x >= addDay(d.date, -3)).at(-1); if (prev) { oi = oiDays[prev]; carried = prev; } }
    d.capT = oi?.savedAtMs ? wallSec(oi.savedAtMs) : null;
    d.act = carried || !d.capT || d.capT < d.w0 - DAY / 2 ? d.w0 : Math.max(d.w0, d.capT);   // lines count from 07:00 or the capture, whichever is later
    d.tStart = d.bars[0][0]; d.tEnd = d.bars.at(-1)[0];
    for (const b of d.bars) barTimes.push(b[0]);
    const live = d.bars.filter(b => b[0] >= d.act);
    // chart terms: spot as captured; futures = the capture's strike terms on the book's contract, plus the calendar spread when the bars are on another
    let P = p => p, slope = 1, spread = 0, spreadNote = '', code = null;
    if (futures && oi?.futures) {
      const f = oi.futures, cnt = {};
      for (const b of live.length ? live : d.bars) if (b[5]) cnt[b[5]] = (cnt[b[5]] || 0) + 1;
      code = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      if (code && f.bookUnderlying && code !== f.bookUnderlying) {
        const a = f.settles?.[code], b = f.settles?.[f.bookUnderlying];
        if (a > 0 && b > 0) { spread = a - b; spreadNote = `bars on ${code}, book on ${f.bookUnderlying}: ${spread >= 0 ? '+' : ''}${(+spread).toPrecision(5)} calendar spread`; }
        else spreadNote = `bars on ${code}, book on ${f.bookUnderlying}: no settle for the spread, lines unshifted`;
      }
      slope = f.slope || 1;
      P = p => f.spotFut + slope * (p - oi.spot) + spread;
    }
    const dm = oi ? Math.abs(slope) * oi.dayMove : null;
    const toChart = l => {
      const cp = futures && oi.futures ? (Number.isFinite(l.fut) ? l.fut + spread : P(l.price)) : l.price;
      const hit = live.find(b => b[3] <= cp && b[2] >= cp);
      return { ...l, raw: l.label ?? null, label: siteLabel(l, oi), cp, touchT: hit ? hit[0] : null };
    };
    const lines = (oi?.lines || []).map(toChart);
    const open = live[0]?.[1] ?? null, close = live.at(-1)?.[4] ?? null;
    const hi = live.length ? Math.max(...live.map(b => b[2])) : null, lo = live.length ? Math.min(...live.map(b => b[3])) : null;
    const day = { ...d, live, oi, oiKey: carried || d.date, carried, P, slope, dm, code, spreadNote, lines, open, close, high: hi ?? -Infinity, low: lo ?? Infinity };
    if (dm > 0) for (const l of lines) l.react = reaction(day, l.cp);
    return day;
  });
  barTimes.sort((a, b) => a - b);
  return { days, barTimes };
}

/**
 * TODAY'S capture on the futures-to-spot gap the Options tab is using now. A line in spot terms is its strike less that gap. The replay takes the gap as it stood at the
 * 06:45 capture; the Options tab re-reads it through the day (js/core/oi.js `basis`), so on the live day one strike printed two prices (gold, 28 Dec 2026: 3,612.63 here,
 * 3,612.4 there). For the live day only, every spot-terms price of the capture is moved by the difference, so both pages print one price. A past day keeps its own capture's gap.
 * oi: one day of /api/oi-replay. live: { basis, capturedAt, anchors: [the core's main-expiry call wall, put wall, max pain] } from /api/core/oi for the same market.
 * Nothing moves unless the capture is the very book the core is serving AND a main-expiry line of the capture lands on one of the core's own prices after the move
 * (that check fails in a roll week, when the two gaps are measured on different futures; the day then stays as captured). Returns the day, with `liveBasis` set when moved.
 */
export function onLiveBasis(oi, live) {
  const cap = oi?.futures?.basis, now = live?.basis;
  if (!oi || !fin(cap) || !fin(now) || !fin(oi.savedAtMs) || oi.savedAtMs !== live.capturedAt || oi.liveBasis) return oi;
  const d0 = cap - now;
  if (!d0 || !(Math.abs(d0) < Math.abs(oi.spot) * 0.01)) return oi;
  // the core's walls can sit a few hundredths from its own printed gap (the S&P on 30 Dec 2026: 0.02 points, which failed a tighter test and left that market a point apart), so the
  // match allows 1 part in 100,000 and the shift is then the one that lands the line exactly on the core's price
  const anchors = (live.anchors ?? []).filter(fin), tol = v => Math.abs(v) * 1e-5;
  const d = (oi.lines ?? []).filter(l => l.src === 'walls' && fin(l.price)).flatMap(l => anchors.filter(a => Math.abs(l.price + d0 - a) <= tol(a)).map(a => a - l.price)).sort((a, b) => Math.abs(a - d0) - Math.abs(b - d0))[0];
  if (d == null) return oi;
  const s = v => (fin(v) ? +(v + d).toFixed(8) : v), fl = f => (f ? { ...f, gammaFlip: s(f.gammaFlip), gexFlip: s(f.gexFlip) } : f);
  return { ...oi,
    lines: oi.lines.map(l => ({ ...l, price: s(l.price), sig: fin(l.sig) && oi.dayMove > 0 ? +(l.sig + d / oi.dayMove).toFixed(3) : l.sig })),
    strikes: (oi.strikes ?? []).map(q => ({ ...q, price: s(q.price) })), positioning: (oi.positioning ?? []).map(q => ({ ...q, price: s(q.price) })),
    flips: oi.flips ? { ...oi.flips, main: fl(oi.flips.main), day: fl(oi.flips.day), range: fl(oi.flips.range) } : oi.flips,
    // futures terms are strikes: unchanged. The chart's futures mapping is spotFut + slope x (price - spot), so it gives the same contract price as before.
    futures: { ...oi.futures, spotFut: fin(oi.futures.spotFut) ? oi.futures.spotFut - (oi.futures.slope || 1) * d : oi.futures.spotFut },
    liveBasis: { capture: cap, live: now, shift: d, at: fin(live.at) ? live.at : null } };
}
/** Which futures-to-spot gap a day's prices are on, in words (the live day says it is the Options tab's; a past day says it is its own capture's). */
export function basisWords(oi, fmt = v => String(v)) {
  const b = oi?.futures?.basis; if (!oi || !fin(b)) return '';
  const lb = oi.liveBasis;
  if (lb) return `Today's lines are on the futures-to-spot gap as last read${fin(lb.at) ? ` at ${hhmm(wallSec(lb.at))} London` : ''} (${fmt(lb.live)}), the same one the Options tab uses, so a strike prints one price on both. The capture itself was taken at ${fmt(lb.capture)}. The first touches on this day are counted on these moved prices; once the next book lands, the day goes back to its own capture's gap.`;
  return `Prices are on this capture's own futures-to-spot gap (${fmt(b)}). The Options tab re-reads that gap through the day, so the same strike there can print a little differently.`;
}
/** A note without its contract codes (GCG7, 6EH7): on a blind day the month letter gives the time of year away. */
export const noCodes = s => String(s ?? '').replace(/\b[0-9A-Z]{2,3}[FGHJKMNQUVXZ]\d{1,2}\b/g, 'one contract');
/** What the day's one-day move is, in words: which forecast, of which price. */
export function dayMoveWords(oi, date = null) {
  if (!oi || !(oi.dayMove > 0)) return '';
  const pct = oi.spot > 0 ? `${(oi.dayMove / oi.spot * 100).toFixed(2)}% of the capture price` : null;
  if (oi.dayMoveSource === 'forecast') return `the vol forecast's one-day σ for ${date ? dayLabel(date, { year: false }) : 'that day'}${pct ? `, ${pct}` : ''}, before its event adjustment`;
  return `${oi.dayMoveSource}${pct ? `, ${pct}` : ''}`;
}

/**
 * One level, one day: the first touch from the capture on, the side price came from, then 0.25 day-move back that way (reacted) or through (not),
 * whichever comes first. A bar that does both counts as through (no intrabar order is known). t = the bar that settled it.
 */
export function reaction(d, cp) {
  const L = d.live, R = REACT_DM * d.dm;
  const i = L.findIndex(b => b[3] <= cp && b[2] >= cp);
  if (i < 0) return { touched: false };
  const prev = i > 0 ? L[i - 1][4] : L[0][1], side = Math.sign(prev - cp);
  if (!side) return { touched: true, reacted: false, t: L[i][0] };
  for (let j = i + 1; j < L.length; j++) {
    const b = L[j], back = side > 0 ? b[2] >= cp + R : b[3] <= cp - R, thru = side > 0 ? b[3] <= cp - R : b[2] >= cp + R;
    if (thru) return { touched: true, reacted: false, t: b[0] };
    if (back) return { touched: true, reacted: true, t: b[0] };
  }
  return { touched: true, reacted: false, open: true };
}

/** The flip the regime reads: the chosen book's, or the main book's when that book has none. */
export function flipOf(oi, book, kind) {
  const f = oi?.flips; if (!f) return { v: null, note: 'no flips' };
  const b = f[book] && Number.isFinite(f[book][kind + 'Flip']) ? book : 'main';
  const v = f[b]?.[kind + 'Flip'];
  return { v: Number.isFinite(v) ? v : null, book: b, note: b !== book ? `${book} book had no ${kind} flip: main used` : '' };
}
/** The gamma regime at the capture: which side of the flip price opened on (or neutral inside the band), and the day's range in day-moves. Sets d.reg; returns the tally. */
export function regimes(days, r = DEFAULTS.regime) {
  const agg = {};
  for (const d of days) {
    d.reg = null;
    if (!r?.on || !d.oi || !d.live.length || !(d.dm > 0)) continue;
    const f = flipOf(d.oi, r.book, r.flip);
    if (f.v == null) continue;
    const fc = d.P(f.v), band = r.band * d.dm, up = Math.sign(d.slope) || 1;   // up: spot above the flip is chart-up (not on the inverted futures)
    const sideSpot = Math.sign(d.open - fc) * up;
    const label = Math.abs(d.open - fc) <= band ? 'neutral' : sideSpot > 0 ? 'long γ' : 'short γ';
    d.reg = { fc, band, up, label, book: f.book, note: f.note, range: (d.high - d.low) / d.dm, oc: Math.abs(d.close - d.open) / d.dm, crossed: d.live.some(b => b[3] <= fc && b[2] >= fc) };
    const a = agg[label] ||= { n: 0, r: 0, oc: 0, x: 0 }; a.n++; a.r += d.reg.range; a.oc += d.reg.oc; a.x += d.reg.crossed ? 1 : 0;
  }
  return agg;
}
export const REGIME_TONE = { 'long γ': 'up', neutral: 'flat', 'short γ': 'dn' };

// ── which lines are shown ───────────────────────────────────────────────────
export const lineKey = l => `${l.type}|${srcOf(l)}|${l.rank ?? ''}|${l.tier ?? ''}`;
export const shownLine = (l, cfg, hidden = null) => !!cfg.types[l.type] && !!cfg.src[srcOf(l)] && (l.strength == null || l.strength >= cfg.minStrength - 1e-9) && !hidden?.has(lineKey(l));
/** T = the replay clock (chart seconds); nothing after it is known. */
export const touchedBy = (l, T = Infinity) => l.touchT != null && l.touchT <= T;
export const visibleLine = (l, cfg, hidden = null, T = Infinity) => shownLine(l, cfg, hidden) && (!cfg.touchOnly || touchedBy(l, T));
/** What is known about a line at clock time T: 'untouched', 'touched' (not settled yet), 'reacted', 'through', or 'unsettled' (neither by the day's end). */
export function outcomeAt(l, d, T = Infinity) {
  if (!touchedBy(l, T)) return 'untouched';
  const r = l.react; if (!r?.touched) return 'touched';
  if (r.open) return T >= d.tEnd ? 'unsettled' : 'touched';
  return fin(r.t) && r.t <= T ? (r.reacted ? 'reacted' : 'through') : 'touched';
}
/** Line weight from strength (0..1; a line with none, the export's, sits in the middle): the strongest stand out, the rest fall back. */
export function lineWeight(strength) {
  const s = strength == null || !Number.isFinite(+strength) ? 0.5 : Math.min(1, Math.max(0, +strength));
  return { s, width: +(0.6 + 2.2 * s).toFixed(2), alpha: +(0.22 + 0.73 * s).toFixed(2) };
}

/**
 * Lines closer together than tol (chart price units) become one zone, so three lines within a few dollars read as one band, not three labels.
 * A zone never spans more than maxSpan. Returns [{ lo, hi, mid, lines, strength, top }], highest first; a zone of one line is that line.
 */
export function clusterLines(lines, tol, maxSpan = tol * 2.5) {
  const xs = (lines ?? []).filter(l => fin(l.cp)).slice().sort((a, b) => b.cp - a.cp), out = [];
  for (const l of xs) {
    const g = out.at(-1);
    if (g && tol > 0 && g.lo - l.cp <= tol && g.hi - l.cp <= maxSpan) { g.lines.push(l); g.lo = l.cp; continue; }
    out.push({ hi: l.cp, lo: l.cp, lines: [l] });
  }
  return out.map(g => {
    const top = g.lines.slice().sort((a, b) => (b.strength ?? 0.5) - (a.strength ?? 0.5))[0];
    return { ...g, mid: (g.hi + g.lo) / 2, n: g.lines.length, strength: Math.max(...g.lines.map(l => l.strength ?? 0.5)), top };
  });
}
/** A zone's short name: "3 lines: Put wall, GEX flip, Charm flip". */
/** On the chart: "3 lines · Put wall" (the strongest names it; the tooltip and the levels panel list the rest). */
/** The price a band's label prints: the wall it is named after, at that wall's own strike, and where the rest of the band runs (an average of merged lines is a price nothing sits at). */
export const zonePrices = (z, fmt = String) => (z.n === 1 || fmt(z.lo) === fmt(z.hi) ? [fmt(z.top.cp)] : [`${fmt(z.top.cp)} (${fmt(z.lo)} to ${fmt(z.hi)})`, fmt(z.top.cp)]);
export const zoneShort = z => (z.n === 1 ? z.top.label || typeLabel(z.top.type) : `${z.n} lines · ${typeLabel(z.top.type)}`);
export const zoneLabel = z => (z.n === 1 ? z.top.label || typeLabel(z.top.type) : `${z.n} lines: ${[...new Set(z.lines.map(l => typeLabel(l.type)))].join(', ')}`);

// ── the levels panel ────────────────────────────────────────────────────────
/**
 * The selected day's shown lines as table rows, highest first, as known at clock time T. price = the last price shown (for the distance).
 * away = (line - price) in day-moves, so gold and Nasdaq read the same way. Before the capture (T < d.act) there are no rows: the book is not in yet.
 */
export function levelRows(d, cfg, { T = Infinity, price = null, hidden = null, all = false } = {}) {
  if (!d?.oi || T < d.act) return [];
  return d.lines.filter(l => (all ? !!cfg.types[l.type] && !!cfg.src[srcOf(l)] && (l.strength == null || l.strength >= cfg.minStrength - 1e-9) : visibleLine(l, cfg, hidden, T)))
    .slice().sort((a, b) => b.cp - a.cp).map(l => ({
      key: lineKey(l), line: l, label: l.label || typeLabel(l.type), type: l.type, tone: typeTone(l.type), dash: dashName(l), cp: l.cp, strength: l.strength,
      away: fin(price) && d.dm > 0 ? (l.cp - price) / d.dm : null, touchT: touchedBy(l, T) ? l.touchT : null, outcome: outcomeAt(l, d, T), off: !!hidden?.has(lineKey(l)),
    }));
}

/** The day so far at clock time T: the bars from the capture on up to T, their high and low, and the last price. */
export function dayAt(d, T = Infinity) {
  const bars = d.bars.filter(b => b[0] <= T), live = bars.filter(b => b[0] >= d.act);
  return { bars, live, last: bars.at(-1)?.[4] ?? null, high: live.length ? Math.max(...live.map(b => b[2])) : null, low: live.length ? Math.min(...live.map(b => b[3])) : null, started: T >= d.act };
}

// ── real lines against ghosts ───────────────────────────────────────────────
/** The shown lines against copies moved ±0.25 / ±0.5 day-move, over the given days: touched and reacted counts. { 0: real, -0.5: …, … } */
export function ghostStats(days, cfg, hidden = null) {
  const acc = Object.fromEntries([0, ...GHOST_OFFS].map(o => [o, { n: 0, t: 0, r: 0 }]));
  for (const d of days) {
    if (!d.oi || !(d.dm > 0)) continue;
    for (const l of d.lines) {
      if (!shownLine(l, cfg, hidden)) continue;
      for (const o of [0, ...GHOST_OFFS]) {
        const res = o === 0 && l.react ? l.react : reaction(d, l.cp + o * d.dm), a = acc[o];
        a.n++; if (res.touched) { a.t++; if (res.reacted) a.r++; }
      }
    }
  }
  return acc;
}
export const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '–');
/** One plain sentence for the panel: what the comparison shows on these days, never more than that. */
export function ghostRead(g) {
  const real = g?.[0]; if (!real?.t) return 'No shown line was touched on these days, so there is nothing to compare.';
  const gt = GHOST_OFFS.reduce((a, o) => a + g[o].t, 0), gr = GHOST_OFFS.reduce((a, o) => a + g[o].r, 0);
  if (!gt) return 'No ghost line was touched on these days, so there is nothing to compare.';
  const a = real.r / real.t, b = gr / gt, diff = Math.round((a - b) * 100);
  // how far apart the two shares can be by chance alone at these counts (two shares, 95%); touches on one day move together, so the true figure is wider
  const moe = Math.round(196 * Math.sqrt(a * (1 - a) / real.t + b * (1 - b) / gt));
  const small = real.t < 30 ? ` Only ${real.t} real touches: too few to conclude anything.` : Math.abs(diff) <= moe ? ` With ${real.t} real touches a gap of up to about ${moe} points can be chance, so this shows no difference.` : ` With ${real.t} real touches chance alone gives gaps of up to about ${moe} points, and more when touches bunch on a few days: these days only, not a tested result.`;
  return `Real lines reacted ${pct(real.r, real.t)} of the time; the same lines moved off their price reacted ${pct(gr, gt)} (${diff >= 0 ? '+' : ''}${diff} points).${small}`;
}

// ── the book by strike ──────────────────────────────────────────────────────
export const PROFILE_MODES = [['oi', 'Open interest'], ['gex', 'Net gamma'], ['chg', 'Change'], ['off', 'Off']];
/**
 * The selected day's book by strike in chart terms, for the bars beside the price axis. Each row has a right bar (a, calls / positive) and a left bar
 * (b, puts / negative), the same way round as the Terrain, as a share of the biggest bar on show, 0..1.
 *   oi   open interest: calls and puts            (/api/oi-replay strikes)
 *   gex  net dealer gamma: positive and negative  (strikes[].netGex)
 *   chg  yesterday's session change in OI: calls and puts; fell = true draws hollow   (positioning)
 */
export function profileRows(d, mode = 'oi') {
  if (!d?.oi || mode === 'off') return [];
  let rows;
  if (mode === 'chg') rows = (d.oi.positioning || []).map(q => ({ price: q.price, a: Math.abs(q.callChg || 0), b: Math.abs(q.putChg || 0), aFell: q.callChg < 0, bFell: q.putChg < 0, va: q.callChg || 0, vb: q.putChg || 0 }));
  else if (mode === 'gex') rows = (d.oi.strikes || []).map(q => ({ price: q.price, a: Math.max(0, q.netGex || 0), b: Math.max(0, -(q.netGex || 0)), va: q.netGex || 0, vb: null }));
  else rows = (d.oi.strikes || []).map(q => ({ price: q.price, a: q.callOI || 0, b: q.putOI || 0, va: q.callOI || 0, vb: q.putOI || 0 }));
  const mx = Math.max(0, ...rows.map(r => Math.max(r.a, r.b)));
  if (!(mx > 0)) return [];
  return rows.filter(r => fin(r.price) && (r.a || r.b)).map(r => ({ ...r, cp: d.P(r.price), a: r.a / mx, b: r.b / mx })).sort((x, y) => y.cp - x.cp);
}

// ── the capture-days strip ──────────────────────────────────────────────────
/**
 * One entry per capture day the archive holds for this market (dates), joined to the loaded days. A loaded day carries its range in day-moves
 * (h = bar height, a 2 day-move day fills it), its regime and the share of shown lines touched. T hides every day that has not finished by the clock.
 */
export function stripDays(dates, days, cfg, { T = Infinity, hidden = null } = {}) {
  const by = new Map(days.map(d => [d.date, d]));
  // a Saturday or Sunday save is Friday's book again and no market trades it, so it is not a day to open (C09-147)
  const all = [...new Set([...(dates ?? []), ...days.filter(d => d.oi && !d.carried).map(d => d.date)])].filter(d => !isWeekend(d)).sort();
  return all.map(date => {
    const d = by.get(date);
    if (!d || !d.oi) return { date, loaded: false };
    if (d.tEnd > T) return { date, loaded: true, future: true };
    const shown = d.lines.filter(l => shownLine(l, cfg, hidden)), touched = shown.filter(l => l.touchT != null).length;
    const range = d.dm > 0 && Number.isFinite(d.high) ? (d.high - d.low) / d.dm : null;
    return { date, loaded: true, range, h: range == null ? 0.15 : Math.min(1, Math.max(0.08, range / 2)), regime: d.reg?.label ?? null, tone: REGIME_TONE[d.reg?.label] ?? 'tx3', lines: shown.length, touched };
  });
}
/** The capture days to load around a clicked day: up to `before` earlier capture days and `after` later ones. -> { from, to } */
export function windowAround(dates, date, before = 7, after = 2) {
  const xs = (dates ?? []).slice().sort(); if (!xs.length) return null;
  let i = xs.indexOf(date); if (i < 0) { i = xs.findIndex(x => x > date); i = i < 0 ? xs.length - 1 : i; }
  return { from: xs[Math.max(0, i - before)], to: xs[Math.min(xs.length - 1, i + after)] };
}

// ── drift: the same level from one day to the next ──────────────────────────
/** A level followed from day to day: the strongest-book line of each headline type (rank 1 where ranked). null = not followed. */
export const driftKey = l => (l.src === 'profile' && (l.rank == null || l.rank === 1) && ['call_wall', 'put_wall', 'zero_gamma', 'max_pain', 'gamma_peak'].includes(l.type) ? l.type : null);
/** [{ type, from: { day, cp }, to: { day, cp } }] between each pair of consecutive days that both hold the level. */
export function driftSteps(days, cfg, hidden = null) {
  const out = [];
  for (let i = 1; i < days.length; i++) {
    const a = days[i - 1], b = days[i]; if (!a.oi || !b.oi || b.carried) continue;
    const pick = d => { const m = new Map(); for (const l of d.lines) { const k = driftKey(l); if (k && !m.has(k) && shownLine(l, cfg, hidden)) m.set(k, l); } return m; };
    const ma = pick(a), mb = pick(b);
    for (const [k, lb] of mb) { const la = ma.get(k); if (la && la.cp !== lb.cp) out.push({ type: k, from: { day: a, cp: la.cp }, to: { day: b, cp: lb.cp } }); }
  }
  return out;
}

/** Index of the bar at or before t in a sorted list of bar times (-1 before the first). */
export function barIndexAt(times, t) {
  let lo = 0, hi = times.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (times[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}

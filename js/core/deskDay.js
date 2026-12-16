// js/core/deskDay.js: CORE BRAIN, layer 5 (narrative: explaining a day that has already happened). Surface: DESK DAY.
//
// WHY THIS FILE EXISTS (owner, 2026-12-16: "show how the macro data impacted the day in a playback style ... professional and classy").
// One real past London session, played back: where price was, what printed and when, and what the macro drivers were doing while it happened.
// It is the replay the Theory Lab never had -- theory-lab/replay.html has been a 2.7 KB stub since it was made -- and it is built on the same
// layer-1 data the desk reads, so the day a lesson shows is the day the desk saw.
//
// WHAT IT WILL AND WILL NOT SAY. The ask was "x is yield high and y is widening which is why price reached what it did". The first two halves of
// that are measurements and this file makes them. The third is a causal claim that a single day cannot support, and the drivers move together
// anyway (a 2-year yield, a dollar index and a credit spread are not three independent witnesses), so the file never writes "because". What it
// writes instead is stronger and checkable: the driver's move, standardised against its OWN last 60 days, and then THE BASE RATE -- on the prior
// days this driver moved this far the same way, how often did this market close the way it closed today, out of how many. That is co-movement,
// measured, with its n on the page, and `CAVEAT` is carried in the payload so no reader can quote the line without it. MD files/CLAUDE.md,
// "How we talk about results": name the benchmark, never narrate folklore as a finding.
//
// POINT IN TIME. Every window ends the day BEFORE the session being replayed: a driver's z uses the 60 daily changes before it, and a base rate
// counts only earlier days. Nothing in the payload knows anything the desk could not have known that morning, which is the whole point of a replay.
// The release values are the ones PRINTED that day (the committed calendar CSVs), not a later revision.
//
// GAPS ARE STATED, NEVER FILLED. A driver whose series does not cover the date comes back with `gap` and the reason, and the ICE BofA credit
// spreads really are only served for about the last three years without a FRED key, so most dates genuinely have no credit line. The intraday
// path is OANDA, which the sandbox cannot reach, so `fidelity` says whether the day is played minute by minute or only open-to-close.
//
// Pure: no fetch, no clock (now and every series are passed in). Tested in js/core/deskDay.test.mjs.

import { parseCalNumber } from '../econSurprise.js';

/**
 * A printed calendar value as a number. econSurprise.parseCalNumber stops at the mantissa of an exponent
 * ("1.661e+06" -> 1.661), and the Nasdaq calendar file writes large counts that way, so exponents are read here first
 * and everything else is handed on unchanged (plans/DATA_SPEC.md §5, fault found 2026-12-16).
 */
export function parsePrint(v) {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const t = String(v).trim().replace(/,/g, '');
  if (/^-?\d*\.?\d+[eE][+-]?\d+$/.test(t)) { const n = Number(t); return Number.isFinite(n) ? n : null; }
  return parseCalNumber(v);
}
/** The same value as a person reads it: a count in thousands or millions, anything else as the file wrote it. */
export function fmtPrint(v) {
  const n = parsePrint(v);
  if (n == null) return v == null || String(v).trim() === '' ? null : String(v).trim();
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e5) return `${(n / 1e3).toFixed(0)}K`;
  return String(v).trim();
}

export const DATASET = 'desk-day', VERSION = 'core-dd-1';

/** The caveat that travels with every co-movement line. A reader who drops it is misquoting the page. */
export const CAVEAT = 'Measured co-movement on the same days, not proof of cause: these drivers move with each other as well as with the market.';

/** The macro drivers, each read from one daily series. `scale` turns the series\' own units into the unit shown. */
export const DRIVERS = [
  { id: 'us2y', label: 'US 2-year yield', fred: 'DGS2', unit: 'bp', scale: 100, up: 'higher', down: 'lower', about: 'what the market thinks the Fed does next' },
  { id: 'us10y', label: 'US 10-year yield', fred: 'DGS10', unit: 'bp', scale: 100, up: 'higher', down: 'lower', about: 'the long end: growth and term premium' },
  { id: 'curve', label: '2s10s curve', fred: 'T10Y2Y', unit: 'bp', scale: 100, up: 'steeper', down: 'flatter', about: 'the shape between the two' },
  { id: 'real10y', label: '10-year real yield', fred: 'DFII10', unit: 'bp', scale: 100, up: 'higher', down: 'lower', about: 'the yield after inflation: the one gold and the dollar trade against' },
  { id: 'breakeven', label: '10-year breakeven', fred: 'T10YIE', unit: 'bp', scale: 100, up: 'higher', down: 'lower', about: 'inflation priced into the 10-year' },
  { id: 'hy', label: 'US high-yield spread', fred: 'BAMLH0A0HYM2', unit: 'bp', scale: 100, up: 'widening', down: 'tightening', about: 'what credit charges the weakest borrowers', coverage: 'ICE BofA spreads are served for about the last three years only without a FRED key' },
  { id: 'ig', label: 'US investment-grade spread', fred: 'BAMLC0A0CM', unit: 'bp', scale: 100, up: 'widening', down: 'tightening', about: 'the same for the strongest', coverage: 'ICE BofA spreads are served for about the last three years only without a FRED key' },
  { id: 'dollar', label: 'Broad dollar index', fred: 'DTWEXBGS', unit: '%', pctChange: true, up: 'stronger', down: 'weaker', about: 'the dollar against its trade-weighted basket',
    identity: { kind: 'fx', why: 'the broad dollar index is built from these very pairs, so against a dollar pair this is close to an identity, not a relationship' } },
  { id: 'vix', label: 'VIX', fred: 'VIXCLS', unit: 'pts', scale: 1, up: 'higher', down: 'lower', about: 'what S&P options charge for the next month' },
];
export const DRIVER_BY_ID = Object.fromEntries(DRIVERS.map(d => [d.id, d]));

/** The markets a day can be played on: each has one daily close series (FRED, keyless) and the OANDA instrument for the intraday path. */
export const MARKETS = [
  { key: 'EURUSD', label: 'EUR/USD', fred: 'DEXUSEU', oanda: 'EUR_USD', kind: 'fx', pip: 0.0001, up: 'higher', down: 'lower' },
  { key: 'GBPUSD', label: 'GBP/USD', fred: 'DEXUSUK', oanda: 'GBP_USD', kind: 'fx', pip: 0.0001, up: 'higher', down: 'lower' },
  { key: 'USDJPY', label: 'USD/JPY', fred: 'DEXJPUS', oanda: 'USD_JPY', kind: 'fx', pip: 0.01, up: 'higher', down: 'lower' },
  { key: 'AUDUSD', label: 'AUD/USD', fred: 'DEXUSAL', oanda: 'AUD_USD', kind: 'fx', pip: 0.0001, up: 'higher', down: 'lower' },
  { key: 'USDCAD', label: 'USD/CAD', fred: 'DEXCAUS', oanda: 'USD_CAD', kind: 'fx', pip: 0.0001, up: 'higher', down: 'lower' },
  { key: 'USDCHF', label: 'USD/CHF', fred: 'DEXSZUS', oanda: 'USD_CHF', kind: 'fx', pip: 0.0001, up: 'higher', down: 'lower' },
  { key: 'NZDUSD', label: 'NZD/USD', fred: 'DEXUSNZ', oanda: 'NZD_USD', kind: 'fx', pip: 0.0001, up: 'higher', down: 'lower' },
  { key: 'SPX500', label: 'S&P 500', fred: 'SP500', oanda: 'SPX500_USD', kind: 'index', pip: 1, up: 'higher', down: 'lower' },
  { key: 'NQ', label: 'Nasdaq 100', fred: 'NASDAQ100', oanda: 'NAS100_USD', kind: 'index', pip: 1, up: 'higher', down: 'lower' },
];
export const MARKET_BY_KEY = Object.fromEntries(MARKETS.map(m => [m.key, m]));

export const WINDOW = 60;        // the daily changes a move is standardised against (about three months of business days)
export const MIN_BASE = 25;      // below this many prior days a base rate is not stated, only counted

// ── small maths, all robust (one 2020 print should not set the scale for a decade) ───────────────
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// a scale this small against the data is floating-point noise, not dispersion (3.02-3.01 does not equal 3.01-3.00 in binary)
const meaningful = (scale, ref) => Number.isFinite(scale) && scale > 1e-9 * Math.max(1, Math.abs(ref ?? 0));
export function robustScale(xs) {
  const m = median(xs);
  if (m == null) return { med: null, mad: null };
  const mad = median(xs.map(x => Math.abs(x - m)));
  const scaled = mad == null ? null : mad * 1.4826;
  return { med: m, mad: meaningful(scaled, m) ? scaled : 0 };
}
/** How unusual today's move is on this driver's own recent scale. Falls back to the sample SD when the MAD is 0 (a pegged series). */
export function robustZ(xs, x) {
  if (!xs.length || x == null) return null;
  const { med, mad } = robustScale(xs);
  if (mad && mad > 0) return (x - med) / mad;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, xs.length - 1));
  if (!meaningful(sd, mean)) return null;   // a series that truly does not move has no scale to measure a day against
  const z = (x - mean) / sd;
  return Number.isFinite(z) ? z : null;
}

// ── series helpers ───────────────────────────────────────────────────────────
/** Rows are { d, v } ascending. Everything here keeps to rows dated on or before `date`: no lookahead, ever. */
export const upTo = (rows, date) => (rows ?? []).filter(r => r && r.d && r.v != null && Number.isFinite(+r.v) && r.d <= date);
/** The day-on-day changes of a series, in the series' own units, each stamped with the later of the two days. */
export function changes(rows, { pct = false } = {}) {
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const a = +rows[i - 1].v, b = +rows[i].v;
    if (!Number.isFinite(a) || !Number.isFinite(b) || (pct && a === 0)) continue;
    out.push({ d: rows[i].d, v: pct ? (b / a - 1) * 100 : b - a });
  }
  return out;
}

// ── the driver board ─────────────────────────────────────────────────────────
/**
 * One row per driver: where it closed, how far it moved that day, and how unusual that move was against its own previous 60 changes.
 * A driver with no print for the date comes back as a gap with the reason, never as a zero.
 */
export function driverBoard(series, date, { window = WINDOW } = {}) {
  return DRIVERS.map(d => {
    const rows = upTo(series?.[d.fred], date);
    const base = { id: d.id, label: d.label, unit: d.unit, about: d.about };
    if (!rows.length) return { ...base, gap: `no ${d.fred} data at or before ${date}` + (d.coverage ? ` (${d.coverage})` : '') };
    const last = rows[rows.length - 1];
    if (last.d !== date) return { ...base, gap: `no print on ${date}; the series' last day is ${last.d}` + (d.coverage ? ` (${d.coverage})` : '') };
    const ch = changes(rows, { pct: !!d.pctChange });
    const today = ch[ch.length - 1];
    if (!today || today.d !== date) return { ...base, level: +last.v, gap: `only one print, so no change to measure` };
    const prior = ch.slice(0, -1).slice(-window).map(c => c.v);
    const chg = d.pctChange ? today.v : today.v * (d.scale ?? 1);
    const z = prior.length >= 20 ? robustZ(prior.map(v => (d.pctChange ? v : v * (d.scale ?? 1))), chg) : null;
    return {
      ...base, level: +last.v, chg: +chg.toFixed(d.pctChange ? 2 : 1), z: z == null ? null : +z.toFixed(2), n: prior.length,
      direction: chg > 0 ? d.up : chg < 0 ? d.down : 'unchanged',
      reading: readingLine(d, chg, z, chg > 0 ? d.up : chg < 0 ? d.down : 'unchanged'),
    };
  });
}

const sign = v => (v > 0 ? '+' : '');
/** Each unit at the precision it is actually read at: a yield move in whole basis points, a dollar move to 0.01%, VIX to 0.01pt. */
function fmtMove(d, chg) {
  const dp = d.unit === '%' ? 2 : d.unit === 'bp' ? (Math.abs(chg) < 1 ? 1 : 0) : 2;
  return `${sign(chg)}${chg.toFixed(dp)}${d.unit === '%' ? '%' : ' ' + d.unit}`;
}
/** How big a move is, in words, so the number is never the only thing on the page. */
export function sizeWord(z) {
  const a = Math.abs(z ?? 0);
  if (z == null) return 'unscored';
  if (a >= 3) return 'an exceptional move';
  if (a >= 2) return 'a big move';
  if (a >= 1) return 'a notable move';
  if (a >= 0.5) return 'a middling day';
  return 'a quiet day';
}
function readingLine(d, chg, z, direction) {
  if (chg === 0) return `${d.label} unchanged.`;
  return `${d.label} ${fmtMove(d, chg)} (${direction})` + (z == null ? ', not scored: too little history.' : ` — ${sizeWord(z)}, ${Math.abs(z).toFixed(1)}σ against its own last 60 days.`);
}

// ── co-movement: the base rate, with its n ───────────────────────────────────
/**
 * On the prior days this driver moved at least this far the same way, how often did this market close the way it closed today?
 * Point in time: only days strictly before `date` are counted. Below MIN_BASE days the share is withheld and the count is given instead.
 */
export function coMovement({ driver, driverRows, marketRows, date, chg }) {
  const d = DRIVER_BY_ID[driver];
  if (!d || chg == null || chg === 0) return null;
  const dch = changes(upTo(driverRows, date), { pct: !!d.pctChange });
  const mch = changes(upTo(marketRows, date), { pct: true });
  const mBy = new Map(mch.map(c => [c.d, c.v]));
  const today = mBy.get(date);
  if (today == null) return null;
  const unit = d.pctChange ? 1 : (d.scale ?? 1);
  const want = Math.sign(chg), mag = Math.abs(chg);
  let n = 0, sameAsToday = 0, up = 0;
  for (const c of dch) {
    if (c.d >= date) continue;
    const v = c.v * unit;
    if (Math.sign(v) !== want || Math.abs(v) < mag) continue;
    const m = mBy.get(c.d);
    if (m == null) continue;
    n++;
    if (m > 0) up++;
    if (Math.sign(m) === Math.sign(today) && today !== 0) sameAsToday++;
  }
  return { driver, n, upShare: n ? up / n : null, sameShare: n ? sameAsToday / n : null,
    todayPct: +today.toFixed(2), enough: n >= MIN_BASE, threshold: +mag.toFixed(d.pctChange ? 2 : 1), unit: d.unit };
}

// ── the day's releases ───────────────────────────────────────────────────────
/** actual minus consensus in the release's own units, and whether it was above, below or on it. Nothing here claims a direction for price. */
export function surpriseOf(r) {
  const a = parsePrint(r?.actual), c = parsePrint(r?.consensus);
  if (a == null || c == null) return { raw: null, side: a == null ? 'no print' : 'no consensus' };
  const raw = a - c;
  return { raw: +raw.toFixed(4), side: raw > 0 ? 'above consensus' : raw < 0 ? 'below consensus' : 'on consensus' };
}

// ── the beats ────────────────────────────────────────────────────────────────
const hhmm = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));
const _LDN = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
/** How far Europe/London is from UTC at that instant, in ms. +1h through BST, 0 through GMT. */
export function londonOffsetMs(ms) {
  const p = _LDN.formatToParts(new Date(ms)), g = t => +p.find(x => x.type === t).value;
  return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - ms;
}
/**
 * The UTC instant whose LONDON wall clock is `date` at hh:mm. Not Date.parse(date+'Thh:00Z'): through BST that is an hour out, which is
 * exactly the join fault data-rules warns about (a BST session is stamped 23:00 on the day before). Two passes settle the DST changeover.
 */
export function londonMs(date, hh, mm = 0) {
  const naive = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), hh, mm);
  const once = naive - londonOffsetMs(naive);
  return naive - londonOffsetMs(once);
}
/** Price at or just before a moment, from the intraday path. Null when the day is played open-to-close. */
export function pxAt(bars, ms) {
  if (!Array.isArray(bars) || !bars.length || ms == null) return null;
  let out = null;
  for (const b of bars) { if (b.t > ms) break; out = b.c; }
  return out;
}

/**
 * The session as a run of moments, in clock order: the London open, each release of the day at its own minute, the two other opens, and the close.
 * Every beat carries the price there when the intraday path is available, so the playback has something to move.
 */
export function beats({ date, releases = [], bars = null, market }) {
  const at = (hh, mm = 0) => londonMs(date, hh, mm);   // real London wall-clock marks, BST included
  const fixed = [
    { kind: 'open', lon: '00:00', ms: at(0), label: 'London midnight', note: 'the desk\'s day starts: the session open every range in this repo is measured from' },
    { kind: 'open', lon: '08:00', ms: at(8), label: 'London open', note: 'European cash opens; the deepest FX hours of the day begin' },
    { kind: 'open', lon: '14:30', ms: at(14, 30), label: 'New York open', note: 'US cash opens' },
    { kind: 'close', lon: '22:00', ms: at(22), label: 'Session close', note: 'the research window ends (00:00-22:00 London)' },
  ];
  // DATA_SPEC §5: calendar_events.csv holds about 46,000 EXACT duplicate rows (faults-log #11), so the same release
  // would otherwise appear on the timeline twice. An exact duplicate is dropped; a row that shares a name and a minute
  // but NOT its values is the real month-on-month / year-on-year collision, and that pair is flagged, never guessed at.
  const exact = new Map();
  for (const r of (releases ?? []).filter(x => Number.isFinite(x?.ms))) {
    exact.set(`${r.ccy}|${r.event}|${r.ms}|${r.actual}|${r.previous}|${r.consensus}`, r);
  }
  const list = [...exact.values()];
  const seen = new Map();
  for (const r of list) { const k = `${r.ccy}|${r.event}|${r.ms}`; seen.set(k, (seen.get(k) ?? 0) + 1); }
  const rel = list.map(r => {
    const s = surpriseOf(r), dup = seen.get(`${r.ccy}|${r.event}|${r.ms}`) > 1;
    const a = fmtPrint(r.actual), c = fmtPrint(r.consensus);
    return { kind: 'release', lon: hhmm(r.ms), ms: r.ms, label: `${r.ccy ?? ''} ${r.event ?? ''}`.trim(),
      impact: r.impact ?? null, actual: a, consensus: c, previous: fmtPrint(r.previous), surprise: s, dupName: dup,
      note: (s.raw == null ? `printed; ${s.side}` : `${a} against ${c} expected — ${s.side}`)
        + (dup ? ' · one of two series printing under this name at this minute' : '') };
  });
  const all = [...fixed, ...rel].sort((a, b) => a.ms - b.ms || (a.kind === 'release' ? 1 : -1));
  const first = pxAt(bars, at(0)) ?? (bars?.[0]?.o ?? null);
  return all.map(b => {
    const px = pxAt(bars, b.ms);
    return { ...b, px, fromOpen: px != null && first != null ? +(((px / first) - 1) * 100).toFixed(3) : null,
      pips: px != null && first != null && market?.pip ? Math.round((px - first) / market.pip) : null };
  });
}

// ── the session's own numbers ────────────────────────────────────────────────
export function sessionShape({ bars, marketRows, date, market }) {
  if (Array.isArray(bars) && bars.length) {
    const o = bars[0].o, c = bars[bars.length - 1].c;
    const high = Math.max(...bars.map(b => b.h)), low = Math.min(...bars.map(b => b.l));
    return { fidelity: 'intraday', open: o, high, low, close: c, bars: bars.length,
      path: bars.map(b => ({ t: b.t, c: b.c })),
      changePct: +(((c / o) - 1) * 100).toFixed(3), rangePct: +(((high - low) / o) * 100).toFixed(3),
      pips: market?.pip ? Math.round((c - o) / market.pip) : null, rangePips: market?.pip ? Math.round((high - low) / market.pip) : null };
  }
  const rows = upTo(marketRows, date);
  const last = rows[rows.length - 1], prev = rows[rows.length - 2];
  if (!last || last.d !== date || !prev) return { fidelity: 'none', note: 'no price for this date in either source' };
  return { fidelity: 'daily', close: +last.v, prevClose: +prev.v, changePct: +(((+last.v / +prev.v) - 1) * 100).toFixed(3),
    note: 'close to close only: the intraday path needs OANDA, which this environment could not reach' };
}

// ── the read ─────────────────────────────────────────────────────────────────
/** The two or three drivers that actually moved, in words, each with the base rate behind it. Never the word "because". */
export function read({ date, market, session, board, coMoves, releases }) {
  const moved = board.filter(r => !r.gap && r.z != null).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
  const top = moved.filter(r => Math.abs(r.z) >= 1).slice(0, 3);
  const dir = session?.changePct == null ? null : session.changePct > 0 ? market.up : session.changePct < 0 ? market.down : 'flat';
  const big = (releases ?? []).filter(r => String(r.impact ?? '').toLowerCase().startsWith('major'));

  const headline = session?.changePct == null
    ? `${market.label}: no price for ${date}.`
    : `${market.label} closed ${sign(session.changePct)}${session.changePct.toFixed(2)}%${session.pips != null ? ` (${sign(session.pips)}${session.pips} pips)` : ''} on ${date}`
      + (session.rangePct != null ? `, having travelled ${session.rangePct.toFixed(2)}% top to bottom` : '') + '.';

  const lines = [];
  if (!moved.length) lines.push('No driver series covers this date, so there is nothing to set the day against.');
  else if (!top.length) lines.push(`Nothing in the driver board moved more than a standard day: the biggest was ${moved[0].label} at ${Math.abs(moved[0].z).toFixed(1)}σ. A day like this is the market's own noise, not a macro story.`);
  for (const r of top) {
    const cm = coMoves?.[r.id];
    const ident = DRIVER_BY_ID[r.id]?.identity;
    let s = r.reading;
    if (cm && cm.enough) {
      s += ` On the ${cm.n} earlier days it moved at least that far the same way, ${market.label} closed ${market.up} ${(cm.upShare * 100).toFixed(0)}% of the time.`;
    } else if (cm) {
      s += ` Only ${cm.n} earlier days match that move, too few to read a rate from.`;
    }
    if (ident && ident.kind === market.kind) s += ` Read that one carefully: ${ident.why}.`;
    lines.push(s);
  }
  if (big.length) lines.push(`${big.length} major release${big.length > 1 ? 's' : ''} printed: ${big.slice(0, 4).map(r => `${r.ccy} ${r.event}`).join('; ')}${big.length > 4 ? ' and others' : ''}. Each one's beat on the timeline carries what was expected and what came.`);
  if (dir && top.length) lines.push(`So: ${top.map(r => `${r.label} ${r.direction}`).join(', ')}, and the market ${dir} on the day. ${CAVEAT}`);

  return { headline, lines, caveat: CAVEAT, topDrivers: top.map(r => r.id) };
}

// ── which days are worth replaying ──────────────────────────────────────────
/**
 * The days in a range where some driver had its biggest move against its OWN rolling 60-day scale, so the page can offer
 * "days worth replaying" without anyone hand-picking them. Each day is scored point in time, exactly as the board scores it,
 * and a day is listed under whichever driver led it. This ranks SIZE OF MACRO MOVE, nothing about what price then did.
 */
export function notableDays(series, { from = '0000-00-00', to = '9999-99-99', limit = 20, window = WINDOW, perDriver = 4 } = {}) {
  const best = new Map();
  for (const d of DRIVERS) {
    const rows = (series?.[d.fred] ?? []).filter(r => r && r.d && r.v != null && Number.isFinite(+r.v));
    const unit = d.pctChange ? 1 : (d.scale ?? 1);
    const ch = changes(rows, { pct: !!d.pctChange }).map(c => ({ d: c.d, v: c.v * unit }));
    for (let i = window; i < ch.length; i++) {
      const day = ch[i].d;
      if (day < from || day > to) continue;
      const z = robustZ(ch.slice(i - window, i).map(c => c.v), ch[i].v);
      if (z == null) continue;
      const cur = best.get(day);
      if (cur && Math.abs(cur.z) >= Math.abs(z)) continue;
      best.set(day, { date: day, driver: d.id, label: d.label, z: +z.toFixed(2),
        chg: +ch[i].v.toFixed(d.pctChange ? 2 : 1), unit: d.unit, direction: ch[i].v > 0 ? d.up : d.down });
    }
  }
  // The VIX is fat-tailed, so a robust sigma on it runs to double figures and it would otherwise take every row.
  // Capping each driver's share shows the BREADTH of macro days; the ranking inside each driver is untouched.
  const ranked = [...best.values()].sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
  const taken = {}, out = [];
  for (const r of ranked) {
    if (out.length >= limit) break;
    if ((taken[r.driver] ?? 0) >= perDriver) continue;
    taken[r.driver] = (taken[r.driver] ?? 0) + 1;
    out.push(r);
  }
  for (const r of ranked) { if (out.length >= limit) break; if (!out.includes(r)) out.push(r); }   // top up if the cap left the list short
  return out.slice(0, limit);
}

// ── the whole day ────────────────────────────────────────────────────────────
/** Everything the page draws, from series that were loaded by the caller through the core's doors. */
export function buildDay({ date, market, series = {}, marketRows = [], releases = [], bars = null, now = Date.now() }) {
  const m = typeof market === 'string' ? MARKET_BY_KEY[market] : market;
  if (!m) throw new Error(`unknown market ${market}`);
  const board = driverBoard(series, date);
  const session = sessionShape({ bars, marketRows, date, market: m });
  const coMoves = {};
  for (const r of board) {
    if (r.gap || r.chg == null) continue;
    const cm = coMovement({ driver: r.id, driverRows: series[DRIVER_BY_ID[r.id].fred], marketRows, date, chg: r.chg });
    if (cm) coMoves[r.id] = cm;
  }
  const bts = beats({ date, releases, bars, market: m });
  return {
    date, market: { key: m.key, label: m.label, kind: m.kind, pip: m.pip }, asOf: new Date(now).toISOString(),
    context: upTo(marketRows, date).slice(-30),   // the month of daily closes behind the day, so the session is never drawn without its run-up
    fidelity: session.fidelity, session, beats: bts, drivers: board, coMoves,
    read: read({ date, market: m, session, board, coMoves, releases }),
    gaps: board.filter(r => r.gap).map(r => ({ driver: r.id, why: r.gap })),
    window: WINDOW, minBase: MIN_BASE, caveat: CAVEAT,
  };
}

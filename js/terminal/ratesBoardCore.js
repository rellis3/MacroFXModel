/**
 * Desk Terminal, Macro tab: the Rates & policy board. The pure shaping behind it. No fetch, no DOM.
 *
 *   buildRatesBoard(S, now)   server side (/api/rates-board): the Treasury curve, the three slopes with their changes
 *                             and where each sits in its own 1-year and 5-year history, the curve now against a week
 *                             and a month ago, and the 2Y-minus-fed-funds proxy.
 *   fedPathRows(zq, board)    the next meetings from the fed funds futures strip, against the same strip a week ago,
 *                             set beside the 2Y and 10Y moves over that same week.
 *   reconcile(board, rows)    the two "policy priced in" numbers side by side.
 *   gapStrip(gyRows)          the 10-year gap to the Treasury for each other country, from the global-yields board.
 *
 * What this is NOT: a signal. The Fed-path lead on 15-minute moves is a banked NULL on this desk (Evidence Book
 * 'stir-wide-scan', 'cog-rate-futures-other-tests') and nothing tests a daily repricing, so the board sets the policy
 * path BESIDE the curve and says so.
 *
 * S is { us2y, us5y, us10y, us30y, effr, ... }: ascending [{date, value}] in percent (FRED H.15 / NY Fed, daily).
 */

import { thinFlags } from '../fedPathZq.js';
const DAY = 864e5;
const ts = d => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`);
const iso = t => new Date(t).toISOString().slice(0, 10);
const last = a => (Array.isArray(a) && a.length ? a[a.length - 1] : null);
const fin = v => v != null && Number.isFinite(v);

/** Last observation on or before a date ('YYYY-MM-DD'), or null. */
export function onOrBefore(a, date) {
  if (!Array.isArray(a)) return null;
  for (let i = a.length - 1; i >= 0; i--) if (a[i].date <= date) return a[i];
  return null;
}

/** Change in basis points over n calendar days (the same rule the rest of the terminal uses: the last print against
 *  the last print on or before n days earlier). null when the series cannot answer. */
/** /api/rates change20d: per series, the change to its last print. The Treasury yields (RATES_SESSION_KEYS) over 20 trading sessions, the site's one "20D"
 *  for yields (changeBpSess, the core rates read's d20); the policy and money-market rates over 28 calendar days (several print every calendar day, so
 *  "20 prints" is not 20 sessions for them). Yields and rates in bp, rounded; the amount series (srf and rrp in $bn, dw in $m) in their own units, never x100. */
export const RATES_AMOUNT_KEYS = ['srf', 'dw', 'rrp'];
export const RATES_SESSION_KEYS = ['us2y', 'us5y', 'us10y', 'us30y', 'real', 'bei'];
/** The date each /api/rates change20d figure starts from, so a reader can print it. */
export function ratesChange20dFrom(S) {
  const out = {};
  for (const [k, a] of Object.entries(S ?? {})) {
    if (!a?.length) { out[k] = null; continue; }
    if (RATES_SESSION_KEYS.includes(k)) { out[k] = changeFromSess(a, 20); continue; }
    const l = a[a.length - 1], ref = onOrBefore(a, iso(ts(l.date) - 28 * DAY));
    out[k] = ref && ref.date !== l.date ? ref.date : null;
  }
  return out;
}
export function ratesChange20d(S) {
  const out = {};
  for (const [k, a] of Object.entries(S ?? {})) {
    if (!a?.length) { out[k] = null; continue; }
    if (!RATES_AMOUNT_KEYS.includes(k)) { const v = RATES_SESSION_KEYS.includes(k) ? changeBpSess(a, 20) : changeBp(a, 28); out[k] = v == null ? null : Math.round(v); continue; }
    const l = a[a.length - 1], ref = onOrBefore(a, iso(ts(l.date) - 28 * DAY));
    out[k] = ref && ref.date !== l.date ? +(l.value - ref.value).toFixed(1) : null;
  }
  return out;
}
/**
 * THE SITE'S "5D" AND "20D" FOR A YIELD (2026-12-29, one answer per quantity): the last print against the print k OBSERVATIONS earlier, i.e. k trading
 * sessions on a daily series. It is the core rates read's rule (js/core/ratesRead.js HORIZONS d1 1, d5 5, d20 20; a pair of dates further apart than
 * MAX_SPAN_D there is a gap in the series and is refused). Until this date the rates board, the curve card, /api/rates change20d and the global yields
 * counted 7 and 28 CALENDAR days back, so over Christmas week the US 2y read +11bp "20D" on those and +16bp on the rates read (27 Nov against 30 Nov).
 * changeObs -> { bp, from, to } or null; changeBpSess(a, k) -> the bp, falling back to the calendar rule (1, 7, 28 days) only for a series that does not
 * print daily (a monthly yield has no 20-session change).
 */
export const OBS_MAX_SPAN_D = { 1: 5, 5: 12, 20: 40 }, OBS_CAL_DAYS = { 1: 1, 5: 7, 20: 28 };
export function changeObs(a, k, scale = 100) {
  if (!Array.isArray(a) || a.length <= k) return null;
  const l = a[a.length - 1], ref = a[a.length - 1 - k];
  if (!l || !ref || !fin(l.value) || !fin(ref.value)) return null;
  if ((ts(l.date) - ts(ref.date)) / DAY > (OBS_MAX_SPAN_D[k] ?? 2 * k)) return null;
  return { bp: +((l.value - ref.value) * scale).toFixed(1), from: ref.date, to: l.date };
}
export function changeBpSess(a, k) { const o = changeObs(a, k); return o ? o.bp : changeBp(a, OBS_CAL_DAYS[k] ?? k); }
/** The date the k-session change starts from (the calendar rule's date for a series that does not print daily), or null. */
export function changeFromSess(a, k) { const o = changeObs(a, k); if (o) return o.from; const l = last(a); if (!l) return null; const ref = onOrBefore(a, iso(ts(l.date) - (OBS_CAL_DAYS[k] ?? k) * DAY)); return ref && ref.date !== l.date ? ref.date : null; }
export function changeBp(a, n) {
  const l = last(a); if (!l) return null;
  const ref = onOrBefore(a, iso(ts(l.date) - n * DAY));
  if (!ref || ref.date === l.date) return null;
  // a reference much older than the window means the series does not print that often: say nothing
  if ((ts(l.date) - ts(ref.date)) / DAY > n + Math.max(4, 0.6 * n)) return null;
  return +((l.value - ref.value) * 100).toFixed(1);
}

/** a minus b, in basis points, on the dates both print. Ascending. */
export function spreadSeries(a, b) {
  const m = new Map((b ?? []).map(p => [p.date, p.value]));
  const out = [];
  for (const p of a ?? []) if (m.has(p.date) && fin(p.value) && fin(m.get(p.date))) out.push({ date: p.date, value: +((p.value - m.get(p.date)) * 100).toFixed(2) });
  return out;
}

/** Where the last value sits in its own trailing window: share of prints at or below it, 0-100, with n. */
export function pctile(a, years, minN = 60) {
  const l = last(a); if (!l) return { pct: null, n: 0 };
  const from = iso(ts(l.date) - years * 365.25 * DAY);
  const w = a.filter(p => p.date >= from && fin(p.value));
  if (w.length < minN) return { pct: null, n: w.length };
  return { pct: Math.round(100 * w.filter(p => p.value <= l.value).length / w.length), n: w.length };
}

const TENORS = [['2y', 2, 'us2y'], ['5y', 5, 'us5y'], ['10y', 10, 'us10y'], ['30y', 30, 'us30y']];
const SLOPES = [['2s10s', '2y–10y', 'us10y', 'us2y'], ['2s30s', '2y–30y', 'us30y', 'us2y'], ['10s30s', '10y–30y', 'us30y', 'us10y']];

/** Days between a print's date and now (weekend-tolerant staleness is the caller's call). */
export function ageDays(asOf, now = Date.now()) {
  const t = ts(asOf); return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / DAY)) : null;
}

/** The curve as of a date: each tenor's last print on or before it. */
function curveAt(S, date) {
  const pts = [];
  for (const [k, y, key] of TENORS) { const o = onOrBefore(S[key], date); if (o && fin(o.value)) pts.push({ k, y, v: o.value, asOf: o.date }); }
  return pts.length >= 3 ? { date, pts } : null;
}

export function buildRatesBoard(S, now = Date.now()) {
  const us2 = last(S?.us2y), us10 = last(S?.us10y), us30 = last(S?.us30y);
  if (!us2 || !us10 || !us30) return { ok: false, error: 'FRED 2y/10y/30y not loaded yet' };
  const asOf = [us2.date, us10.date, us30.date].sort().at(-1);
  const tenors = TENORS.map(([k, y, key]) => {
    const l = last(S[key]); if (!l) return null;
    // 2026-12-29: 5d and 20d are 5 and 20 trading SESSIONS (prints), the core rates read's d5 and d20 and the site's one definition (changeObs above);
    // from5d / from20d are the dates they start from. chg7d and chg28d stay as named: 7 and 28 calendar days, read only by the Fed-path card as its
    // fall-back when the board carries no dated prints for the day its futures strip was taken.
    // (Until 2026-11-27 chg5d / chg20d were 5 and 20 calendar days, then 7 and 28 until 2026-12-29.)
    return { k, y, level: l.value, asOf: l.date, ageDays: ageDays(l.date, now), chg1d: changeBp(S[key], 1), chg5d: changeBpSess(S[key], 5), chg20d: changeBpSess(S[key], 20),
      from5d: changeFromSess(S[key], 5), from20d: changeFromSess(S[key], 20),
      chg7d: changeBp(S[key], 7), chg28d: changeBp(S[key], 28),
      ...(k === '2y' || k === '10y' ? { recent: S[key].slice(-32).map(p => [p.date, p.value]) } : {}) };   // the last prints with their dates: the Fed-path card measures the yields from the day its strip starts
  }).filter(Boolean);
  const slopes = SLOPES.map(([k, label, long, short]) => {
    const sr = spreadSeries(S[long], S[short]); const l = last(sr); if (!l) return null;
    const p1 = pctile(sr, 1), p5 = pctile(sr, 5, 250);
    const chg = n => { const ref = onOrBefore(sr, iso(ts(l.date) - n * DAY)); return ref && ref.date !== l.date ? +(l.value - ref.value).toFixed(1) : null; };
    const sess = k => { const o = changeObs(sr, k, 1); return o ? o.bp : chg(OBS_CAL_DAYS[k]); };
    return { k, label, bp: Math.round(l.value), asOf: l.date, ageDays: ageDays(l.date, now), chg1d: chg(1), chg5d: sess(5), chg20d: sess(20), from5d: changeFromSess(sr, 5), from20d: changeFromSess(sr, 20), chg7d: chg(7), chg28d: chg(28),
      pct1y: p1.pct, n1y: p1.n, pct5y: p5.pct, n5y: p5.n, inverted: l.value < 0, spark: sr.slice(-60).map(p => p.value) };
  }).filter(Boolean);
  // the ghost curves sit on the dates the 5d and 20d changes start from (5 and 20 sessions back), so the drawing and the numbers are one window
  const wk = changeFromSess(S.us10y, 5) ?? iso(ts(asOf) - 7 * DAY), mo = changeFromSess(S.us10y, 20) ?? iso(ts(asOf) - 28 * DAY);
  const curve = { now: curveAt(S, asOf), w1: curveAt(S, wk), m1: curveAt(S, mo) };
  const effr = last(S.effr);
  const policy = effr ? (() => {
    const gapBp = Math.round((us2.value - effr.value) * 100);
    return { effr: effr.value, effrAsOf: effr.date, twoYear: us2.value, twoYearAsOf: us2.date, gapBp, hikesEquivalent: +(gapBp / 25).toFixed(1),
      direction: gapBp < -12 ? 'cuts' : gapBp > 12 ? 'hikes' : 'roughly on hold' };
  })() : null;
  return { ok: true, fetchedAt: new Date(now).toISOString(), asOf, tenors, slopes, curve, policy,
    window: { pct1y: 'trailing 1 year of daily prints', pct5y: 'trailing 5 years of daily prints', source: 'FRED H.15 constant-maturity Treasury yields; fed funds: NY Fed EFFR' } };
}

/** Cumulative priced move in basis points from the strip's own starting rate to a meeting's "rate after". */
const cumBp = (rows, i) => (rows.length ? +(((rows[i].rAfter - rows[0].rBefore) * 100)).toFixed(1) : null);

/**
 * The next meetings from the fed funds futures strip, against the same strip a week ago.
 * zq = { asOf, meetings: [{meeting, rBefore, rAfter, moveBp, probPct, direction, thin, combined}], weekAgo: {asOf, meetings} }.
 * Meetings already past the strip's date are dropped. `horizons` are the cumulative moves to the December and June
 * meetings in 25bp steps ("hikes-equivalent"), now and a week ago, with `thin` flagged when any contract on the way
 * traded almost nothing (the back half of the strip is decoration: js/fedPathZq.js).
 */
export function fedPathRows(zq, board, { count = 3 } = {}) {
  const now = thinFlags((zq?.meetings ?? []).filter(m => m && fin(m.rAfter) && fin(m.rBefore) && m.meeting >= String(zq.asOf ?? '').slice(0, 10)));
  if (!now.length) return null;
  const ago = thinFlags((zq.weekAgo?.meetings ?? []).filter(m => m && fin(m.rAfter) && fin(m.rBefore) && m.meeting >= String(zq.weekAgo.asOf ?? '').slice(0, 10)));
  const agoBy = new Map(ago.map(m => [m.meeting, m]));
  const rows = now.slice(0, count).map((m, i) => {
    const w = agoBy.get(m.meeting) ?? null;
    return { meeting: m.meeting, moveBp: m.moveBp, probPct: m.probPct, direction: m.direction, thin: !!m.thin, combined: m.combined ?? null,
      cumBp: cumBp(now, i), weekAgoMoveBp: w ? w.moveBp : null, weekAgoCumBp: w ? cumBp(ago, ago.indexOf(w)) : null,
      dMoveBp: w ? +(m.moveBp - w.moveBp).toFixed(1) : null };
  });
  const horizon = (m, label) => {
    if (!m) return null;
    const i = now.indexOf(m), w = agoBy.get(m.meeting) ?? null;
    const c = cumBp(now, i), cw = w ? cumBp(ago, ago.indexOf(w)) : null;
    return { label, meeting: m.meeting, steps: +(c / 25).toFixed(2), weekAgoSteps: cw == null ? null : +(cw / 25).toFixed(2), dSteps: cw == null ? null : +((c - cw) / 25).toFixed(2), thin: now.slice(0, i + 1).some(x => x.thin) };
  };
  const dec = now.find(m => m.meeting.slice(5, 7) === '12'), jun = now.find(m => m.meeting.slice(5, 7) === '06');
  const horizons = [horizon(dec, 'by December'), horizon(jun, 'by June')].filter(Boolean);
  const tn = k => board?.tenors?.find(t => t.k === k);
  return { asOf: zq.asOf, weekAgoAsOf: zq.weekAgo?.asOf ?? null, rows, horizons,
    week: { y2: tn('2y')?.chg5d ?? null, y10: tn('10y')?.chg5d ?? null, s2s10: board?.slopes?.find(s => s.k === '2s10s')?.chg5d ?? null, from: tn('2y')?.from5d ?? null, to: tn('2y')?.asOf ?? null },
    thinAny: now.slice(0, count).some(m => m.thin) };
}

/**
 * The two "policy priced in" numbers side by side. They are different things and the difference is not an error:
 * the 2-year proxy is the 2-year yield less the effective fed funds rate in 25bp steps (an average over two years that
 * carries term premium); the futures strip is a decision-by-decision path about a year out, reliable only for the first
 * few meetings. `diff` is proxy minus the furthest meeting shown that is not thin.
 */
export function reconcile(board, fp) {
  const proxy = board?.policy?.hikesEquivalent ?? null;
  const hs = (fp?.horizons ?? []).filter(h => !h.thin);
  const far = hs.at(-1) ?? null;
  const strip = far ? far.steps : (fp?.rows?.length ? +(fp.rows.at(-1).cumBp / 25).toFixed(2) : null);
  const stripLabel = far ? far.label : (fp?.rows?.length ? `by ${fp.rows.at(-1).meeting}` : null);
  return { proxy, proxyDirection: board?.policy?.direction ?? null, strip, stripLabel, diff: proxy != null && strip != null ? +(proxy - strip).toFixed(2) : null };
}

/** The 10-year gap to the Treasury for every other country on the global-yields board (bp, with its 20-day change). Both yields are of the same day (gap10ToUs, dated); a payload
 * made before that field existed falls back to the two last prints. */
export function gapStrip(rows) {
  const us = (rows ?? []).find(r => r.ccy === 'USD'); if (!us || !fin(us.y10)) return [];
  return (rows ?? []).filter(r => r.ccy !== 'USD' && fin(r.y10)).map(r => ({
    short: r.short, ccy: r.ccy, gapBp: Math.round(fin(r.gap10ToUs) ? r.gap10ToUs : (r.y10 - us.y10) * 100), asOf: r.gap10AsOf ?? null,
    chg20d: fin(r.gap10ToUs) ? (fin(r.gap10Chg20d) ? Math.round(r.gap10Chg20d) : null) : fin(r.chg10y20d) && fin(us.chg10y20d) ? Math.round(r.chg10y20d - us.chg10y20d) : null,
    own20d: fin(r.gap10Own20d) ? Math.round(r.gap10Own20d) : null, us20d: fin(r.gap10Us20d) ? Math.round(r.gap10Us20d) : null, from20d: r.gap10From20d ?? null, usRow20d: fin(us.chg10y20d) ? Math.round(us.chg10y20d) : null,
    note: r.note ?? null,
  }));
}

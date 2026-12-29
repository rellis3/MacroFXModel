/**
 * Currency strength, price-based and live: the pure maths. THE UNIT IS "TYPICAL MOVES" (2026-12-22): the scores were labelled σ, but the unit below is a
 * MEDIAN absolute move, about 0.67 of a standard deviation, so "+1.5σ" overstated. The numbers are unchanged; every display now says typical moves (×). No fetch, no DOM, no clock except `now` passed in.
 *
 *   buildStrength({ bars, now })        what /api/ccy-strength serves: for each horizon (1H, 4H, 1D, 1W) eight currency scores in σ
 *   fitStrength(obs)                    the cross-sectional fit (weighted least squares on the currency graph), the same method today.html
 *                                       uses for its "measured" strength: each pair's move = strength(base) − strength(quote), scores sum to zero
 *   describeStrength(payload, hz)       the rule-built footer sentence
 *
 * Unit. σ here is "a typical currency's NORMAL move over that horizon": each pair's raw log move over the horizon is weighted by 1/σ_pair² (quiet
 * pairs are measured more precisely) and the fitted scores are divided by one common unit, the median pair's normal move over the horizon / √2
 * (a pair carries two currencies' variance). A pair's normal move over a horizon is the median |log move| over that horizon in its own history
 * (1H and 4H from hourly bars, 1D and 1W from daily bars): so +1.0σ on 4H is a currency that moved as far as a typical currency normally does in
 * four hours, and the same number on 1W is the same idea over a week. Linear, so scores sum to zero and the triangle consistency survives.
 *
 * This is PRICE-based and LIVE (it moves with every bar); the desk's own strength strip is the Currency Manager's analyst read, once a day. They
 * measure different things and may disagree. Ordering only: nothing here is a direction call or a trade.
 */
import { fxWeekOpen, clockState, lastCloseTs, nextOpenTs } from './marketClock.js';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
// the 28 pairs in OANDA's own orientation (base_quote)
export const PAIRS = ['EUR_USD', 'GBP_USD', 'AUD_USD', 'NZD_USD', 'USD_JPY', 'USD_CAD', 'USD_CHF', 'EUR_GBP', 'EUR_JPY', 'EUR_CHF', 'EUR_AUD', 'EUR_CAD', 'EUR_NZD',
  'GBP_JPY', 'GBP_CHF', 'GBP_AUD', 'GBP_CAD', 'GBP_NZD', 'AUD_JPY', 'AUD_CHF', 'AUD_CAD', 'AUD_NZD', 'NZD_JPY', 'NZD_CHF', 'NZD_CAD', 'CAD_JPY', 'CAD_CHF', 'CHF_JPY'];
export const HORIZONS = [{ key: '1H', hours: 1 }, { key: '4H', hours: 4 }, { key: '1D', hours: 24 }, { key: '1W', hours: 168 }];
const HOUR = 3600e3;
const fin = v => v != null && Number.isFinite(+v);
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const r2 = v => Math.round(v * 100) / 100;

/** Close of the last bar that had finished by instant t (bars: [{ t (ms, bar OPEN), c }] ascending, step ms); null if nothing within 3 steps. */
export function priceAt(bars, step, t) {
  let lo = 0, hi = bars.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (bars[m].t + step <= t) { k = m; lo = m + 1; } else hi = m - 1; }
  if (k < 0 || t - (bars[k].t + step) > 3 * step + 2 * HOUR) return null;
  return bars[k].c;
}

/**
 * Daily bars without the weekend stubs. OANDA daily bars aligned to 00:00 London carry a Sunday bar (the ~2 hours from the Sunday-evening reopen to
 * London midnight); a 1-day "move" over that stub is tiny and drags the median daily move down (~15-20%, validation 2026-12-12), and it makes 5 bars
 * ~5/6 of a week. A bar's day is read at its open + 12 hours, so this works for both the London-midnight and the 17:00 New York alignment (where the
 * Sunday-evening bar is Monday's session and is kept). Dropping the stub keeps the price path: Monday's move is then measured from Friday's close.
 */
export function weekdayBars(d) {
  return (d ?? []).filter(b => { const wd = new Date(b.t + 12 * HOUR).getUTCDay(); return wd !== 0 && wd !== 6; });
}

/** A pair's normal move over each horizon: median |log move| in its own history. h1 = hourly bars, d = daily bars (ascending [{ t, c }]; weekend stubs dropped). */
export function normalMoves(h1, d0) {
  const d = weekdayBars(d0);
  const out = {}, ab = (a, k) => { const v = []; for (let i = k; i < a.length; i += k) { const x = Math.abs(Math.log(a[i].c / a[i - k].c)); if (Number.isFinite(x)) v.push(x); } return v; };
  out['1H'] = h1.length > 60 ? median(ab(h1, 1)) : null;
  out['4H'] = h1.length > 120 ? median(ab(h1, 4)) : null;
  out['1D'] = d.length > 40 ? median(ab(d, 1)) : null;
  out['1W'] = d.length > 80 ? median(ab(d, 5)) : null;
  return out;
}

/** Solve A x = b (dense, Gaussian elimination with partial pivoting). */
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
  return x;
}

/**
 * obs = [{ base, quote, raw (log move of the pair over the horizon), sigma (the pair's normal move over it) }].
 * Returns { scores: [{ ccy, score }] in σ (sum to zero), unit, n, concentration } or null.
 */
export function fitStrength(obs, ccys = CCYS) {
  const o = obs.filter(x => fin(x.raw) && fin(x.sigma) && x.sigma > 0 && ccys.includes(x.base) && ccys.includes(x.quote));
  if (o.length < 12) return null;
  const idx = Object.fromEntries(ccys.map((c, i) => [c, i])), n = ccys.length;
  const L = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
  const sMed = median(o.map(x => x.sigma));
  for (const x of o) {
    const i = idx[x.base], j = idx[x.quote], w = (sMed / x.sigma) ** 2;
    L[i][i] += w; L[j][j] += w; L[i][j] -= w; L[j][i] -= w; b[i] += w * x.raw; b[j] -= w * x.raw;
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) L[i][j] += 1 / n;       // pins the free constant: the sum-to-zero solution
  const c = solve(L, b); if (!c || c.some(v => !Number.isFinite(v))) return null;
  const unit = sMed / Math.SQRT2, sc = c.map(v => v / unit), ss = sc.reduce((a, v) => a + v * v, 0);
  return { scores: ccys.map((ccy, i) => ({ ccy, score: r2(sc[i]) })), unit, n: o.length, concentration: ss > 0 ? r2(Math.max(...sc.map(v => v * v)) / ss) : null };
}

/**
 * bars = { 'EUR_USD': { m5: [{t,c}], h1: [{t,c}], d: [{t,c}] }, ... } (ascending, t = bar open ms). Returns the payload.
 * A pair missing any layer is skipped for the horizons that need it; a horizon with under 12 pairs is reported unavailable, never faked.
 */
export function buildStrength({ bars, now = Date.now() } = {}) {
  const per = {};
  let latest = 0;
  for (const [pair, b] of Object.entries(bars ?? {})) {
    if (!PAIRS.includes(pair) || !b?.m5?.length) continue;
    const [base, quote] = pair.split('_'), last = b.m5[b.m5.length - 1];
    latest = Math.max(latest, last.t + 300e3);
    per[pair] = { base, quote, last, b, sig: normalMoves(b.h1 ?? [], b.d ?? []) };
  }
  if (!Object.keys(per).length) return { ok: false, error: 'no price bars yet' };
  // While the FX week is shut (or the bars have stopped for 90 minutes) every window is anchored to the LAST PRICE instead of now, so "1H" is the last hour of
  // trading before the close, not an empty hour of nothing (which read as a flat board and left 1W without a start price). Reopening returns it to now by itself.
  const stale = !!latest && now - latest > 90 * 60e3, weekShut = !fxWeekOpen(now), closed = !!latest && (weekShut || stale);
  const anchor = closed ? Math.min(now, latest) : now;
  const horizons = {};
  for (const hz of HORIZONS) {
    // A window whose start falls inside the weekly closure (the 1D window on a Monday morning starts on Sunday, the 4H and 1H windows just after the reopen) has no
    // price AT its start: nothing traded then. Where a pair has no price at the start, the price then is the last price before the close, so that window runs from the
    // Friday close and says so (the weekend gap is part of the move, as it is in the daily bars the normal move is measured on). Nothing newer than the window start
    // is ever used, and a window that starts while the market is open is untouched.
    // The first hours after the weekly reopen count as "no price yet" too: at Monday 22:48 UTC the 1D window starts on Sunday 22:48, 48 minutes after the reopen,
    // before the first completed hourly bar of the week, so no pair has a price at its start (found 2026-11-17: 1D read "0 of 28 pairs" for that hour every week).
    const t0 = anchor - hz.hours * HOUR, reopenAt = fxWeekOpen(t0) ? nextOpenTs(t0) : null, justReopened = reopenAt != null && t0 - reopenAt < 2 * HOUR;
    const closeT = !fxWeekOpen(t0) || justReopened ? lastCloseTs(t0) : null, obs = [];
    let fellBack = 0;
    for (const p of Object.values(per)) {
      const sigma = p.sig[hz.key]; if (!fin(sigma) || sigma <= 0) continue;
      // the price at the start of the window; when the market has been shut since before that instant the last known price IS the price then (a flat window), not a gap
      const lastEnd = (a, step) => (a?.length ? a[a.length - 1].t + step : 0);
      const look = (a, step, t) => { const v = priceAt(a ?? [], step, t); return v != null ? v : (a?.length && t >= lastEnd(a, step) ? a[a.length - 1].c : null); };
      const at = t => (hz.hours <= 4 ? look(p.b.m5, 300e3, t) : look(p.b.h1, HOUR, t));
      let then = at(t0);
      if (!fin(then) && closeT != null) { then = at(closeT); if (fin(then)) fellBack++; }
      if (!fin(then) || !fin(p.last.c)) continue;
      obs.push({ base: p.base, quote: p.quote, raw: Math.log(p.last.c / then), sigma });
    }
    const fit = fitStrength(obs);
    if (!fit) { horizons[hz.key] = { available: false, reason: `only ${obs.length} of 28 pairs had prices and a normal move for ${hz.key}`, pairs: obs.length }; continue; }
    const flat = obs.every(x => x.raw === 0);
    const sorted = [...fit.scores].sort((a, b) => b.score - a.score).map((s, i) => ({ ...s, rank: i + 1 }));
    const sinceClose = fellBack > 0 && fellBack >= obs.length / 2;
    horizons[hz.key] = { available: true, flat, from: new Date(sinceClose ? closeT : t0).toISOString(), to: new Date(anchor).toISOString(), ...(sinceClose ? { sinceClose: true, note: `since the ${new Date(closeT).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })} close: the ${hz.key} window would have started while the market was shut` } : {}), pairs: fit.n, unitPct: r2(fit.unit * 100 * 1000) / 1000, concentration: fit.concentration,
      scores: sorted, leader: sorted[0].ccy, laggard: sorted[sorted.length - 1].ccy, spread: r2(sorted[0].score - sorted[sorted.length - 1].score) };
  }
  const ms = clockState(now);
  return { ok: true, builtAt: new Date(now).toISOString(), asOf: latest ? new Date(latest).toISOString() : null, closed: !!closed, anchored: closed, closeLabel: closed ? (ms.open ? 'the last prices' : ms.closeLabel) : null, horizons, unit: 'typical moves', unitWas: 'σ' };
}

const sg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
/** How concentrated the move is, in words: h.concentration is the largest currency's share of the summed squared scores. "Most" only from half (2026-12-29: 45% read "most", and the
 *  sentence did not say which currency). One sentence for every strength display. */
export function concentrationText(h) {
  const c = h?.concentration; if (!Number.isFinite(c)) return '';
  if (c < 0.4) return ' The move is spread across currencies, not one story.';
  const big = [...(h.scores ?? [])].sort((a, b) => Math.abs(b.score) - Math.abs(a.score))[0]?.ccy ?? 'One currency', pc = Math.round(c * 100);
  return c >= 0.5 ? ` Most of the movement is ${big}'s (${pc}% of the board's squared moves).` : ` ${big} is the largest single part of the movement (${pc}% of the board's squared moves), not most of it.`;
}
/** "Strongest vs weakest on 1H: NZD vs JPY" plus the numbers and how concentrated the move is. Ordering only. */
export function describeStrength(payload, hz) {
  const h = payload?.horizons?.[hz];
  if (!payload?.ok || !h?.available) return null;
  if (h.flat) return `The market has not moved over ${hz}: every currency is at zero.`;
  const when = payload.anchored ? ` (the last ${hz} of trading before the close)` : h.sinceClose ? ' (since the Friday close: the window would have started while the market was shut)' : '';
  const lead = h.scores[0], lag = h.scores[h.scores.length - 1];
  let s = `Strongest vs weakest on ${hz}${when}: ${lead.ccy} vs ${lag.ccy} (${sg(lead.score)}× and ${sg(lag.score)}×, a ${h.spread.toFixed(1)}× spread, in typical moves).`;
  s += concentrationText(h);
  return s;
}

// ── Session-anchored windows: for the core brain only (js/core/ccyStrength.js). buildStrength and /api/ccy-strength do NOT call anything below. ──────────────
//
// What a dealing desk means by "today" is not the last 24 hours but the move since an OPEN:
//   FXDAY   since the FX trading day opened, 17:00 New York (the value-date roll; the World matrix's daily closes use the same instant)
//   LONDON  since the London open, 08:00 London, inside the same FX day (before 08:00 London the window has not opened yet and is reported unavailable)
//   TODAY   since 00:00 London, the London calendar day (OWNER DECISION 2026-12-03: "today" for currency strength stays anchored at midnight London, the
//           day start of the live layer, the vol tracker, Jarvis and the desk card). Between 22:00 and 00:00 London it spans the 17:00 New York roll; on a
//           Sunday evening (00:00 London fell inside the weekly closure) the start price is the Friday close and the unit counts variance from the reopen only.
// Both are DST-correct by rule (US: second Sunday of March to first Sunday of November; UK: last Sunday of March to last Sunday of October), with no Intl
// formatter per bar (the 2026-11-22 Railway memory root cause); js/ccyStrengthCore.test.mjs checks the rule against js/marketCalendars.js etToMs for two years.
//
// THE UNIT, and why it is not plain square-root-of-time. The same engine (fitStrength: weighted least squares on the 28 crosses, scores sum to zero) needs each
// pair's NORMAL move over the elapsed span. A window that opened at 17:00 New York and has run 7 hours has covered the Asian session, which carries far less of a
// day's variance than 7/24: scaling the 1D normal move by √(elapsed/24) would make a quiet Asian morning read as a large σ move, and London's first hour as a small
// one. So the elapsed span is measured in VARIANCE TIME (intraday seasonality, as in Andersen & Bollerslev 1997):
//   σ_pair(window) = σ_pair(1D) × √F,   F = the share of a normal FX day's variance that falls between the anchor and now on the clock
//   σ_pair(1D)     = the same 1D normal move /api/ccy-strength uses (median |daily log move| on the feed's daily bars, aligned at 00:00 London: a full day's
//                    move is the same size wherever the day starts), so at a full FX day F = 1 and the FXDAY window's unit IS the 1D unit
//   F              from a 24-slot profile of the FX day (slot k = the hour that starts k hours after 17:00 New York), pooled over the 28 pairs' hourly bars
//                  (about five weeks): each hourly |log move| divided by its own pair's median hourly |move|, the slot's median of that, squared; slots sum to 1.
//                  Pooled because one pair's five weeks give ~25 moves a slot; 28 pairs give ~700. Within an hour F grows linearly with the minutes elapsed.
// Fallback when the hourly bars are too thin for the profile: F = elapsed / 24 h (plain √time scaling), and the window says unitBasis 'sqrt-time'.
// Monday: the FX day opens at the weekly reopen (Sunday 17:00 New York); the start price is then the Friday close, so the weekend gap is in the move (as it is
// in the daily bars and the World matrix's 1d), and the window says sinceClose. The unit does not add weekend variance: a big gap reads as a big σ, on purpose.
export const ANCHORS = [{ key: 'FXDAY', label: 'since 17:00 New York (the FX day)' }, { key: 'LONDON', label: 'since 08:00 London (the London open)' }, { key: 'TODAY', label: 'since 00:00 London (today)' }];
const nthSunday = (y, m, n) => { const dow = new Date(Date.UTC(y, m, 1)).getUTCDay(); return 1 + ((7 - dow) % 7) + 7 * (n - 1); };
const lastSundayOf = (y, m) => { const d = new Date(Date.UTC(y, m + 1, 0)); return d.getUTCDate() - d.getUTCDay(); };
/** US daylight time in force at instant ms (from 02:00 local on the second Sunday of March to 02:00 local on the first Sunday of November). */
export function usDst(ms) { const y = new Date(ms).getUTCFullYear(); return ms >= Date.UTC(y, 2, nthSunday(y, 2, 2), 7) && ms < Date.UTC(y, 10, nthSunday(y, 10, 1), 6); }
/** UK summer time in force at instant ms (01:00 UTC on the last Sunday of March to 01:00 UTC on the last Sunday of October). */
export function ukDst(ms) { const y = new Date(ms).getUTCFullYear(); return ms >= Date.UTC(y, 2, lastSundayOf(y, 2), 1) && ms < Date.UTC(y, 9, lastSundayOf(y, 9), 1); }
const nyFive = (y, m, d) => Date.UTC(y, m, d, 17) + (usDst(Date.UTC(y, m, d, 21)) ? 4 : 5) * HOUR;   // 17:00 New York on that New York date
/** The most recent 17:00 New York at or before ms (no weekend logic: the raw daily roll). */
export function nyRollTs(ms) {
  const d = new Date(ms);
  for (let k = 0; k <= 2; k++) { const t = nyFive(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - k); if (t <= ms) return t; }
  return null;
}
/** The open of the FX trading day that contains ms: the most recent 17:00 New York that starts a trading day (Friday and Saturday 17:00 are inside the weekly closure, so step back). */
export function fxDayOpenTs(ms) {
  let t = nyRollTs(ms);
  for (let i = 0; i < 6 && t != null && !fxWeekOpen(t + 1); i++) t = nyRollTs(t - 1);
  return t;
}
/** 08:00 London inside the FX day that opened at fxOpen (the London date of fxOpen + 12 h). */
export function londonOpenTs(fxOpen) {
  const d = new Date(fxOpen + 12 * HOUR), y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
  return Date.UTC(y, m, day, 8) - (ukDst(Date.UTC(y, m, day, 7)) ? HOUR : 0);
}

/** The most recent 00:00 London at or before ms (UK daylight time by rule: the change happens at 01:00 UTC, after midnight London, so the offset is the one in force 30 minutes before UTC midnight). */
export function londonMidnightTs(ms) {
  const d = new Date(ms), y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
  for (let k = -1; k <= 2; k++) { const u = Date.UTC(y, m, day - k), t = u - (ukDst(u - 30 * 60e3) ? HOUR : 0); if (t <= ms) return t; }
  return null;
}

/**
 * The FX day's intraday variance profile from hourly bars: h1ByPair = { pair: [{ t, c }] ascending }. Slot k = the hour starting k hours after 17:00 New York.
 * Returns { share: [24 numbers summing to 1], n (moves used), minSlot (fewest moves in a slot), pairs } or null when any slot has under minPerSlot moves.
 */
export function sessionProfile(h1ByPair, { minPerSlot = 30 } = {}) {
  const slots = Array.from({ length: 24 }, () => []);
  let pairs = 0;
  for (const bars of Object.values(h1ByPair ?? {})) {
    if (!Array.isArray(bars) || bars.length < 60) continue;
    const mv = [];
    for (let i = 1; i < bars.length; i++) {
      if (bars[i].t - bars[i - 1].t !== HOUR) continue;
      const r = Math.abs(Math.log(bars[i].c / bars[i - 1].c)); if (!Number.isFinite(r)) continue;
      const k = Math.floor((bars[i].t - nyRollTs(bars[i].t)) / HOUR); if (k >= 0 && k < 24) mv.push([k, r]);
    }
    const scale = median(mv.map(x => x[1]));
    if (!(scale > 0)) continue;
    pairs++;
    for (const [k, r] of mv) slots[k].push(r / scale);
  }
  const minSlot = Math.min(...slots.map(s => s.length));
  if (minSlot < minPerSlot) return null;
  const v = slots.map(s => median(s) ** 2), tot = v.reduce((a, b) => a + b, 0);
  if (!(tot > 0)) return null;
  return { share: v.map(x => x / tot), n: slots.reduce((a, s) => a + s.length, 0), minSlot, pairs };
}
/** Share of a normal FX day's variance between clock position fromH (hours after 17:00 New York, may be fractional) and fromH + hours (capped at 24 h). */
export function varShare(share, fromH, hours) {
  let F = 0, pos = fromH, rem = Math.min(24, Math.max(0, hours));
  while (rem > 1e-9) {
    const k = Math.floor(pos + 1e-9), take = Math.min(rem, k + 1 - pos);
    F += share[((k % 24) + 24) % 24] * take; pos += take; rem -= take;
  }
  return F;
}

/**
 * The session-anchored windows, on the SAME bars the feed holds (bars as in buildStrength) and the same fit. Returns
 *   { ok, builtAt, asOf, closed, unit, profile: { basis, n, minSlot, pairs, share }, windows: { FXDAY: w, LONDON: w, TODAY: w } }
 * w = buildStrength's horizon shape (available, from, to, pairs, unitPct, concentration, scores, leader, laggard, spread, flat, sinceClose) plus
 *     anchor (ISO), elapsedH, varShare (F: the share of a normal day's variance the clock has covered), unitBasis ('seasonal' | 'sqrt-time'), label.
 */
export function buildAnchored({ bars, now = Date.now() } = {}) {
  const per = {};
  let latest = 0;
  for (const [pair, b] of Object.entries(bars ?? {})) {
    if (!PAIRS.includes(pair) || !b?.m5?.length) continue;
    const [base, quote] = pair.split('_'), last = b.m5[b.m5.length - 1];
    latest = Math.max(latest, last.t + 300e3);
    per[pair] = { base, quote, last, b, d1: normalMoves(b.h1 ?? [], b.d ?? [])['1D'] };
  }
  if (!Object.keys(per).length) return { ok: false, error: 'no price bars yet' };
  const closed = !fxWeekOpen(now) || now - latest > 90 * 60e3, tEnd = closed ? Math.min(now, latest) : now;
  const prof = sessionProfile(Object.fromEntries(Object.entries(per).map(([p, x]) => [p, x.b.h1 ?? []])));
  const fxOpen = fxDayOpenTs(tEnd - 1), ldnOpen = fxOpen != null ? londonOpenTs(fxOpen) : null, midnight = londonMidnightTs(tEnd - 1);
  const windows = {};
  for (const a of ANCHORS) {
    const t0 = a.key === 'FXDAY' ? fxOpen : a.key === 'LONDON' ? ldnOpen : midnight;
    if (t0 == null || fxOpen == null) { windows[a.key] = { available: false, reason: 'no anchor', label: a.label }; continue; }
    // TODAY only: when 00:00 London fell inside the weekly closure (Sunday evening), the variance clock starts at the reopen (no weekend variance in the unit)
    const tv = a.key === 'TODAY' && !fxWeekOpen(t0) ? Math.min(nextOpenTs(t0) ?? t0, tEnd) : t0;
    const elapsedH = (tEnd - t0) / HOUR, tradedH = (tEnd - tv) / HOUR;
    if (tradedH < 5 / 60) { windows[a.key] = { available: false, reason: a.key === 'LONDON' && elapsedH < 0 ? 'London has not opened yet in this FX day (08:00 London)' : 'the window opened under five minutes ago', anchor: new Date(t0).toISOString(), label: a.label }; continue; }
    const fromH = (tv - fxOpen) / HOUR, F = prof ? varShare(prof.share, fromH, tradedH) : Math.min(1, tradedH / 24);   // fromH < 0 (TODAY before the roll) wraps round the 24-hour profile
    const reopen = !fxWeekOpen(t0 - 1) || !fxWeekOpen(t0), obs = [];
    let fellBack = 0;
    for (const p of Object.values(per)) {
      if (!fin(p.d1) || p.d1 <= 0 || !(F > 0)) continue;
      let then = priceAt(p.b.m5 ?? [], 300e3, t0); if (then == null) then = priceAt(p.b.h1 ?? [], HOUR, t0);
      if (then == null && reopen) { const h = (p.b.h1 ?? []).filter(x => x.t + HOUR <= t0).at(-1); if (h) { then = h.c; fellBack++; } }
      if (!fin(then) || !fin(p.last.c)) continue;
      obs.push({ base: p.base, quote: p.quote, raw: Math.log(p.last.c / then), sigma: p.d1 * Math.sqrt(F) });
    }
    const fit = fitStrength(obs);
    if (!fit) { windows[a.key] = { available: false, reason: `only ${obs.length} of 28 pairs had prices at the anchor and a normal move`, pairs: obs.length, anchor: new Date(t0).toISOString(), label: a.label }; continue; }
    const sorted = [...fit.scores].sort((x, y) => y.score - x.score).map((s, i) => ({ ...s, rank: i + 1 }));
    windows[a.key] = { available: true, label: a.label, anchor: new Date(t0).toISOString(), from: new Date(t0).toISOString(), to: new Date(tEnd).toISOString(),
      elapsedH: r2(elapsedH), varShare: Math.round(F * 1000) / 1000, unitBasis: prof ? 'seasonal' : 'sqrt-time', flat: obs.every(x => x.raw === 0),
      ...(fellBack > 0 && fellBack >= obs.length / 2 ? { sinceClose: true, note: a.key === 'TODAY' ? 'since the Friday close: 00:00 London fell inside the weekly closure' : 'since the Friday close: the FX day opened at the weekly reopen' } : {}),
      pairs: fit.n, unitPct: r2(fit.unit * 100 * 1000) / 1000, concentration: fit.concentration,
      scores: sorted, leader: sorted[0].ccy, laggard: sorted[sorted.length - 1].ccy, spread: r2(sorted[0].score - sorted[sorted.length - 1].score) };
  }
  return { ok: true, builtAt: new Date(now).toISOString(), asOf: latest ? new Date(latest).toISOString() : null, closed, unit: 'typical moves', unitWas: 'σ',
    profile: prof ? { basis: 'seasonal', n: prof.n, minSlot: prof.minSlot, pairs: prof.pairs, share: prof.share.map(x => Math.round(x * 10000) / 10000) } : { basis: 'sqrt-time' }, windows };
}

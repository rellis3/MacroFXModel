/**
 * Fed path -> yields: the join the Desk Terminal review (gap #1) asked for. Pure: no fetch, no DOM, no clock.
 *
 * Question it answers, with this week's numbers and no forecast: "the priced Fed path moved; did the 2Y, the curve and the
 * 10Y move with it, and how much of the 2Y's move can the futures path account for?"
 *
 *   fedPathYields({ fp, board, tp, now })  ->  per window (1D / 5D / 20D) the priced rate after the December and June
 *                                              meetings now against the same strip that many days ago, the 2Y / 2s10s / 10Y
 *                                              changes over the SAME calendar span, the share of the 2Y's move the futures
 *                                              path accounts for, and a rule-built sentence.
 *   windowSentence(w)                      ->  the sentence for one window (also what the chain read is handed).
 *   atlantaWindows(fp)                     ->  the Atlanta Fed window odds (a 3-month AVERAGE over a forward WINDOW, not a meeting).
 *   chainLine(res, win)                    ->  the line for the chain snapshot / Chain tab.
 *
 * Inputs:  fp = /api/fed-path ({ ok, asOf, ageDays, windows, zq: { asOf, meetings, weekAgo, ago: { 1, 20 } } }),
 *          board = /api/rates-board (tenors / slopes carry chg1d / chg7d / chg28d in bp),
 *          tp = /api/term-premium (optional, 10Y term premium and its 20-day change).
 *
 * Window convention: the chain's pills 1D, 5D, 20D are 1, 5 and 20 TRADING days; the futures archive keeps strips by CALENDAR day, so the
 * windows here are 1, 7 and 28 calendar days and are labelled so (2026-12-29), and the strip lookback (fedwatch/pull_zq_path.py rungs_ago) and the yield changes (ratesBoardCore changeBp) use the
 * SAME spans, so a path change and a yield change always cover the same dates. A strip that is not there says "unavailable".
 *
 * Honest limits, all shown by the board: the futures strip is ~a year deep and reliable only for the first few meetings
 * (thin contracts are cut off and the last liquid rate is held flat); the 2Y spans two years, so "the path accounts for" is an
 * approximation; the per-meeting archive is only weeks old, so a longer lookback is often missing. Context, not a signal: the
 * 15-minute lead of the Fed path is a banked null (Evidence Book 'stir-wide-scan') and no daily direction claim is tested.
 */
import { reconcile, fedPathRows } from './terminal/ratesBoardCore.js';
import { thinFlags } from './fedPathZq.js';
import { bpWhole, roundBp } from './terminal/bpRound.js';

const DAY = 864e5;
const fin = v => v != null && Number.isFinite(+v);
const ts = d => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`);
const iso = t => new Date(t).toISOString().slice(0, 10);

export const WINDOWS = [
  // 2026-12-29: named by what they are. They carried the labels 1D / 5D / 20D, which mean trading sessions everywhere else on the site, and the 2-year's "5D" read
  // -1bp here beside +4bp on the curve pills above. `win` keeps the chain's pill number; the 7-day strip is the pull's own "weekAgo".
  { win: 1, label: '1 calendar day', span: 1 },
  { win: 5, label: '7 calendar days', span: 7 },
  { win: 20, label: '28 calendar days', span: 28 },
];
/** A lookback strip is accepted when its own date sits within this many days of the nominal span (weekends, a missed pull). */
const SPAN_SLACK = 3;
/** The 2Y's horizon for the "priced policy over the next two years" average. */
const HORIZON_DAYS = 730;
/** Below this the 2Y did not move enough to split; the sentence says so instead of dividing noise. */
export const MIN_2Y_BP = 2;
/** The path is called unsteady, and not split, when stopping a contract or three earlier moves it by more than this. */
const UNSTEADY_BP = 5;
/** Past this many days the nightly laptop pull has missed at least a weekend. */
const STALE_DAYS = 4;

// thin = where the strip's liquidity runs out (js/fedPathZq.js thinFlags), re-read here so a strip served before that rule is cut in the same place
const meetingsOf = strip => thinFlags((strip?.meetings ?? []).filter(m => m && fin(m.rAfter) && fin(m.rBefore) && m.meeting));

/** The lookback strip for a window, or null with a reason. */
export function lookbackFor(zq, w) {
  if (!zq?.meetings?.length) return { strip: null, reason: 'the per-meeting strip is not loaded' };
  const s = w.win === 5 ? zq.weekAgo : zq.ago?.[w.span];     // zq.ago is keyed by calendar days: { 1: strip, 28: strip }
  if (!s?.meetings?.length) return { strip: null, reason: w.win === 5 ? 'no week-ago strip in the pull' : zq.agoWhy ?? `the archive holds no strip from ${w.label} back yet` };
  const lag = (ts(zq.asOf) - ts(s.asOf)) / DAY;
  if (!fin(lag) || Math.abs(lag - w.span) > SPAN_SLACK) return { strip: null, reason: `the earlier strip is ${fin(lag) ? Math.round(lag) : '?'} days back, not ~${w.span}` };
  return { strip: s, lagDays: Math.round(lag), reason: null };
}

/** Meetings up to (not including) the first thin one: the part of the strip worth trusting. Past it the rate is held flat. */
export function liquidPrefix(meetings) {
  const out = [];
  for (const m of meetings) { if (m.thin) break; out.push(m); }
  return out;
}

/**
 * The priced policy rate on a date, as a step function: the first meeting's rate before it is rBefore; after each liquid
 * meeting it is that meeting's rAfter (a decision on day D takes effect the next day); after the last liquid meeting it is held
 * flat. `liquid` = the meeting dates that may be used (decided from the NEW strip so both strips are cut at the same place).
 */
export function pricedRateOn(strip, date, liquidDates) {
  const ms = meetingsOf(strip).filter(m => liquidDates.has(m.meeting)).sort((a, b) => (a.meeting < b.meeting ? -1 : 1));
  const all = meetingsOf(strip).sort((a, b) => (a.meeting < b.meeting ? -1 : 1));
  if (!all.length) return null;
  let r = all[0].rBefore;
  for (const m of ms) { if (m.meeting < date) r = m.rAfter; else break; }
  return r;
}

/** Average priced policy rate over [from, from + days), daily steps. Both strips are averaged over the same dates. */
export function avgPricedRate(strip, from, liquidDates, days = HORIZON_DAYS) {
  let sum = 0, n = 0;
  for (let i = 0; i < days; i++) { const r = pricedRateOn(strip, iso(ts(from) + i * DAY), liquidDates); if (r == null) return null; sum += r; n++; }
  return n ? sum / n : null;
}

const pick = (arr, k) => arr?.find(x => x.k === k) ?? null;
const chgOf = (row, span) => (row ? (span === 1 ? row.chg1d : span === 7 ? row.chg7d : row.chg28d) ?? null : null);

/**
 * The yields measured from the day the earlier strip was taken (the board's `recent` prints), so the path and the yields start on one date. The board's own
 * 7-day change counts back from ITS last print: on 24 Dec 2026 that was 16 Dec (4.71) under a strip headed 17 Dec (4.81), and the 2Y read +15bp for +5bp.
 * null when the board carries no dated prints or none on or before that day; the caller then falls back to the board's change.
 */
export function yieldsFrom(t2, t10, from) {
  const at = (row, d) => (row?.recent ?? []).findLast(p => p[0] <= d && fin(p[1])) ?? null, last = row => row?.recent?.at(-1) ?? null;
  const diff = row => { const a = at(row, from), b = last(row); return a && b && b[0] > a[0] ? { bp: +((b[1] - a[1]) * 100).toFixed(1), from: a[0], to: b[0] } : null; };
  const y2 = diff(t2), y10 = diff(t10); if (!y2) return null;
  let s2s10 = null;
  if (y10) { const to = y2.to < y10.to ? y2.to : y10.to, b2 = at(t2, to), b10 = at(t10, to), a2 = at(t2, from), a10 = at(t10, from); s2s10 = +(((b10[1] - b2[1]) - (a10[1] - a2[1])) * 100).toFixed(1); }
  return { y2: y2.bp, y10: y10?.bp ?? null, s2s10, from: y2.from, to: y2.to };
}

/** The December and the June meeting on a strip, as the priced rate after them. */
function horizonRates(nowM, agoM, liquidDates) {
  const find = (mm) => nowM.find(m => m.meeting.slice(5, 7) === mm);
  // a year without a December decision (2027 on this calendar) has no December row: a row is named by its own meeting, never by its place
  return [['by December', find('12')], ['by June', find('06')]].filter(([, m]) => m).map(([label, m]) => {
    const a = agoM?.find(x => x.meeting === m.meeting) ?? null;
    const i = nowM.indexOf(m);
    const thin = nowM.slice(0, i + 1).some(x => x.thin);
    const cumBp = +((m.rAfter - nowM[0].rBefore) * 100).toFixed(1);
    return { label, meeting: m.meeting, rateAfter: +m.rAfter.toFixed(3), cumBp, steps: +(cumBp / 25).toFixed(2), thin,
      agoRateAfter: a ? +a.rAfter.toFixed(3) : null, dBp: a ? +((m.rAfter - a.rAfter) * 100).toFixed(1) : null };
  });
}

const sgn0 = bpWhole;
const WINDOW_WORD = { 1: 'over one calendar day', 5: 'over 7 calendar days', 20: 'over 28 calendar days' };

/** The rule-built sentence for one window. No model, no direction claim: "priced", never "forecast". */
export function windowSentence(w) {
  if (!w || !w.available) return null;
  // the rest is what is left of the two printed numbers, so the sentence always adds up
  const { y2, path, label } = w, remainder = fin(w.y2) && fin(w.path) && fin(w.remainder) ? roundBp(w.y2) - roundBp(w.path) : w.remainder;
  const when = WINDOW_WORD[w.win] ?? `over ${label}`;
  if (!fin(y2)) return null;
  if (Math.abs(y2) < MIN_2Y_BP) {
    return fin(path) ? `2Y barely moved ${when} (${sgn0(y2)}); the priced path ${w.unsteady ? `reads from ${sgn0(w.unsteady[0])} to ${sgn0(w.unsteady[1])} depending on which contract it stops at` : `moved ${sgn0(path)}`}.` : `2Y barely moved ${when} (${sgn0(y2)}).`;
  }
  if (!fin(path)) return `2Y ${sgn0(y2)} ${when}; the futures path was not available for the same span.`;
  const opposite = Math.sign(path) !== 0 && Math.sign(path) !== Math.sign(y2);
  if (w.unsteady) return `2Y ${sgn0(y2)} ${when}; the futures path reads from ${sgn0(w.unsteady[0])} to ${sgn0(w.unsteady[1])} depending on which contract it stops at, so it does not say how much of the move was policy.`;
  if (opposite) return `2Y ${sgn0(y2)} ${when}; the futures path moved the other way (${sgn0(path)}), so the priced policy path does not explain the move.`;
  if (Math.abs(path) > Math.abs(y2)) return `2Y ${sgn0(y2)} ${when}; the futures path alone is worth ${sgn0(path)}, more than the 2Y moved; the other ${sgn0(remainder)} is not explained by the strip.`;
  return `2Y ${sgn0(y2)} ${when}; the futures path accounts for ${sgn0(path)}, the rest (${sgn0(remainder)}) is not explained by the strip.`;
}

// ── CORE BRAIN (2026-12-03): the Fed's per-meeting path from the core central-bank pricing store (js/core/cbPricing.js, /api/core/cb-pricing data.banks.USD),
// not the second fed funds pull (/api/fed-path zq, KV zq_path_v1). The core keeps today's path and each meeting's change over a week (w1Bp), so the
// week-ago strip is rebuilt from w1Bp; it keeps no 1-day or 28-day strip (those two windows are taken whole from the second pull, see fedPathYields).
const CORE_AGO_WHY = 'the core pricing store keeps a week change only';
/**
 * The core store's USD bank (/api/core/cb-pricing data.banks.USD) -> the zq strip shape ({ asOf, source, meetings: [{ meeting, rBefore, rAfter, moveBp,
 * probPct, direction, thin }], weekAgo, ago }). null when the core has no priced Fed path. The week-ago strip only when every meeting carries a week change.
 */
export function zqFromCore(usd) {
  const rows = (usd?.status === 'priced' ? usd.meetings ?? [] : []).filter(m => m && /^\d{4}-\d{2}-\d{2}$/.test(String(m.date)) && fin(m.rate) && fin(m.stepBp));
  if (!rows.length) return null;
  const asOf = usd.source?.asOf ?? null;
  const strip = (rs, first) => { let prev = first; return rs.map(r => { const rBefore = prev; prev = r.rAfter; const moveBp = +((r.rAfter - rBefore) * 100).toFixed(2);
    return { meeting: r.meeting, ym: r.meeting.slice(0, 7), combined: null, rBefore, rAfter: r.rAfter, moveBp, probPct: +(moveBp / 25 * 100).toFixed(1), direction: moveBp > 0 ? 'hike' : moveBp < 0 ? 'cut' : 'hold', volumeHint: null, thin: false }; }); };
  const first = +(+rows[0].rate - +rows[0].stepBp / 100).toFixed(4);
  const meetings = strip(rows.map(m => ({ meeting: m.date, rAfter: +m.rate })), first);
  const weekAgo = rows.every(m => fin(m.w1Bp)) && fin(Date.parse(String(asOf)))
    ? { asOf: usd.w1AsOf ?? new Date(Date.parse(asOf) - 7 * DAY).toISOString(), meetings: strip(rows.map(m => ({ meeting: m.date, rAfter: +(+m.rate - +m.w1Bp / 100).toFixed(4) })), first) } : null;
  return { asOf, source: `${usd.source?.label ?? 'fed funds futures'} (core central-bank pricing store)`, core: true, meetings, weekAgo, ago: {}, agoWhy: CORE_AGO_WHY };
}
/** /api/fed-path with its zq strip replaced by the core's Fed path (banks = /api/core/cb-pricing data.banks). The Atlanta Fed windows are kept (another dataset). */
export function fpWithCore(fp, banks) {
  return { ...(fp?.ok ? fp : {}), ok: true, zq: zqFromCore(banks?.USD) };
}

/**
 * The whole join. Returns { ok, asOf, ageDays, stale, windows: [...], proxy, horizonNote, notes[] }. Never throws; a missing input
 * gives ok:false with a reason, and a missing lookback gives that window available:false with its reason.
 * core (switched 2026-12-03): /api/core/cb-pricing data.banks. When passed, the path, the 5D window, the horizons and the 2Y proxy read the core; the 1D and
 * 20D windows need a 1-day and a 28-day strip the core does not keep, so they are taken whole (both ends) from the second pull and marked src 'zq' (never a
 * core "now" against an old-pull "then"). core null = the core is down: the board says so, no fall back to the second pull for the path. core left out
 * (undefined): the old way, for older callers.
 */
export function fedPathYields({ fp, board, tp = null, now = Date.now(), core } = {}) {
  if (core === undefined) return fedPathYieldsOf({ fp, board, tp, now });
  if (!core) return { ok: false, error: 'the core central-bank pricing store is not loaded', windows: [] };
  const cfp = fpWithCore(fp, core);
  if (!cfp.zq) return { ok: false, error: 'the core central-bank pricing store has no Fed path', windows: [] };
  const res = fedPathYieldsOf({ fp: cfp, board, tp, now });
  if (!res.ok) return res;
  const old = fp?.ok && fp.zq ? fedPathYieldsOf({ fp, board, tp, now }) : null;
  let fromZq = 0;
  const windows = res.windows.map(w => {
    const o = w.win !== 5 && !w.available ? old?.windows?.find(x => x.win === w.win && x.available) : null;
    if (o) { fromZq++; return { ...o, src: 'zq' }; }
    return { ...w, src: 'core' };
  });
  const notes = [...res.notes, ...(fromZq ? ['the 1-day and 28-day windows read the second fed funds pull end to end (the core pricing store keeps a week change only)'] : [])];
  return { ...res, windows, notes, src: 'core', zq: cfp.zq };
}

function fedPathYieldsOf({ fp, board, tp = null, now = Date.now() } = {}) {
  const zq = fp?.ok ? fp.zq : null;
  if (!board?.ok) return { ok: false, error: 'the Treasury curve is not loaded', windows: [] };
  const nowM = meetingsOf(zq).filter(m => m.meeting >= String(zq?.asOf ?? '').slice(0, 10));
  if (!zq || !nowM.length) return { ok: false, error: 'the per-meeting fed funds strip is not loaded (it is pulled nightly from the laptop)', windows: [] };
  const asOfDate = String(zq.asOf).slice(0, 10);
  const ageDays = Math.max(0, Math.floor((now - ts(asOfDate)) / DAY));
  const liquid = liquidPrefix(nowM), liquidDates = new Set(liquid.map(m => m.meeting));
  const t2 = pick(board.tenors, '2y'), t10 = pick(board.tenors, '10y'), s2s10 = pick(board.slopes, '2s10s');
  const anyThin = nowM.some(m => m.thin);
  const notes = [];
  if (ageDays > STALE_DAYS) notes.push(`the fed funds strip was last pulled ${ageDays} days ago (the nightly laptop pull missed)`);
  if (anyThin) notes.push('contracts past the first thin one traded almost nothing: the priced path is cut off there and held flat');

  const windows = WINDOWS.map(w => {
    const lb = lookbackFor(zq, w);
    const base = { win: w.win, label: w.label, span: w.span, y2: chgOf(t2, w.span), y10: chgOf(t10, w.span), s2s10: chgOf(s2s10, w.span) };
    if (!lb.strip) return { ...base, available: false, reason: lb.reason };
    const agoM = meetingsOf(lb.strip);
    const horizons = horizonRates(nowM, agoM, liquidDates);
    const aNow = avgPricedRate(zq, asOfDate, liquidDates), aAgo = avgPricedRate(lb.strip, asOfDate, liquidDates);
    const path = aNow != null && aAgo != null ? +((aNow - aAgo) * 100).toFixed(1) : null;
    // the last liquid rate is held flat to the end of the two years, so one odd quote at the end carries most of the average: the same sum stopped one, two or
    // three contracts earlier has to say the same thing, else no split is given (24 Dec 2026, 1 day: +10bp to July, -0.2bp to June)
    const alts = [path, ...[1, 2, 3].filter(k => liquid.length - k >= 2).map(k => { const cut = new Set(liquid.slice(0, -k).map(m => m.meeting)), x = avgPricedRate(zq, asOfDate, cut), y = avgPricedRate(lb.strip, asOfDate, cut); return x != null && y != null ? +((x - y) * 100).toFixed(1) : null; })].filter(fin);
    const lo = Math.min(...alts), hi = Math.max(...alts), unsteady = alts.length > 1 && hi - lo > UNSTEADY_BP ? [lo, hi] : null;
    const own = yieldsFrom(t2, t10, String(lb.strip.asOf).slice(0, 10)); if (own) Object.assign(base, { y2: own.y2, y10: own.y10 ?? base.y10, s2s10: own.s2s10 ?? base.s2s10, yFrom: own.from, yTo: own.to });
    const y2 = base.y2;
    const remainder = fin(y2) && fin(path) && !unsteady ? +(y2 - path).toFixed(1) : null;
    const w2 = { ...base, available: true, lagDays: lb.lagDays, agoAsOf: String(lb.strip.asOf).slice(0, 10), horizons, path, remainder, ...(unsteady ? { unsteady } : {}),
      share: fin(y2) && fin(path) && !unsteady && Math.abs(y2) >= MIN_2Y_BP ? +(path / y2).toFixed(2) : null };
    return { ...w2, sentence: windowSentence(w2) };
  });

  const rec = reconcile(board, fedPathRows(zq, board));
  const gapSteps = rec.diff;
  const proxy = { ...rec,
    diverges: gapSteps != null && Math.abs(gapSteps) >= 1,
    // "about the same" only inside half a step; up to a step the gap is named (0.6-0.8 steps read "about the same" before 2026-11-27)
    note: gapSteps == null ? null : Math.abs(gapSteps) < 0.5 ? 'the 2Y and the futures strip price about the same amount of policy'
      : Math.abs(gapSteps) < 1 ? `the 2Y prices about ${Math.abs(gapSteps).toFixed(1)} of a 25bp step ${gapSteps > 0 ? 'more' : 'less'} than the futures strip: close, not the same`
      : gapSteps > 0 ? 'the 2Y prices more policy than the futures strip: term premium, or a path beyond the front months'
        : 'the futures strip prices more near-term policy than the 2Y does: the 2Y expects it to unwind later or is carrying negative term premium' };
  const term = tp?.value != null ? { value: tp.value, chg20d: tp.chg20d ?? null, asOf: tp.asOf ?? null } : null;
  return { ok: true, asOf: asOfDate, ageDays, stale: ageDays > STALE_DAYS, windows, proxy, term, liquidMeetings: liquid.length, meetings: nowM.length, notes };
}

/** One table of the Atlanta Fed window odds: a 3-month AVERAGE over a forward WINDOW. Never labelled as a meeting. */
export function atlantaWindows(fp, { count = 4 } = {}) {
  const ws = fp?.ok && Array.isArray(fp.windows) ? fp.windows : [];
  if (!ws.length) return null;
  const d = (a, b) => (fin(a) && fin(b) ? +(a - b).toFixed(1) : null);
  return { asOf: fp.asOf ?? null, ageDays: fp.ageDays ?? null, currentRange: fp.currentRange ?? null, source: fp.source ?? 'Atlanta Fed Market Probability Tracker',
    rows: ws.slice(0, count).map(w => ({ ref: w.ref, hike: fin(w.hike) ? +w.hike : null, cut: fin(w.cut) ? +w.cut : null, mean: fin(w.mean) ? +w.mean : null,
      d1: d(w.hike, w.hikeAgo?.d1), w1: d(w.hike, w.hikeAgo?.w1), m1: d(w.hike, w.hikeAgo?.m1) })) };
}

/** The line the chain snapshot (and the Chain tab) carries for a window: the sentence, then the December and June levels. Null when nothing to say. */
export function chainLine(res, win) {
  if (!res?.ok || win === 'live') return null;
  const w = res.windows.find(x => x.win === win);
  if (!w?.available || !w.sentence) return null;
  const hz = (w.horizons ?? []).filter(x => !x.thin).map(x => `${x.label.replace('by ', '')} meeting: ${x.rateAfter.toFixed(2)}% priced${x.dBp != null ? ` (${sgn0(x.dBp)} vs ${w.agoAsOf})` : ''}`).join('; ');
  return `${w.sentence}${hz ? ` Priced fed funds after the ${hz}.` : ''} (fed funds futures; priced, not a forecast; context only)`;
}

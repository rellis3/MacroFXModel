// js/core/ccyStrength.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: CURRENCY STRENGTH (price-based, the eight desk currencies).
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal measures "which currency is strong" from prices in about nine ways, over different windows, baskets and units, and different products read different ones:
//   A  /api/ccy-strength        28 OANDA pairs, weighted least squares on the currency graph (weight 1/σ_pair²), scores sum to zero, in σ = a typical currency's
//                               normal move over the window; windows 1H / 4H / 1D / 1W, rolling back from now (js/ccyStrengthCore.js buildStrength, served by
//                               js/deskBoardRoutes.js makeStrengthFeed)                                                                   -> THE CORE (this file wraps it)
//   B  /api/replay/strength     the SAME engine re-run every 15 minutes of a London day on truncated bars, with shorter history (36 days of H1, 140 of D) for the
//                               normal move (js/replayStrength.js buildStrengthSeries, js/replayRoutes.js)
//   C  /api/fx-performance      the World tab FX matrix: % change from 17:00 New York DAILY CLOSES (1d, 1w, 1m, YTD), each currency via its USD leg only; the row
//      matrix[win].avg          average = the currency against the other seven, equal weight (js/terminal/fxPerfCore.js crossMatrix)
//   D  /api/market-live .ccy    the live layer: mean over the book's FX pairs of the move SINCE THE OPEN (00:00 London / the card's forecast open) in u (the
//                               day's p50 distance), base +, quote − (js/marketLive.js ccyStrength; server.js _mlTick). The map's 'today' layer, the broadcast tone panel
//   E  Jarvis CURRENCIES        mean over pairs of the open-to-now move / the pair's usual open-to-close move, clipped at ±3 (js/terminal/jarvisCcyCore.js ccyStrength,
//                               over /api/vol-forecast/live instruments)
//   F  desk.html strength card  mean over pairs of the % open-to-now move (js/deskApp.js currencyStrength, over /api/vol-forecast/live) — mirrored below as deskOcRows
//   G  price-read rule          FIRM / SOFT when the 4H and 1D σ scores are both ≥ +0.5 / ≤ −0.5 (js/liveLayerCore.js priceRead): a RULE over A, no number of its own
//   H  today.html Market Read   WLS fit like A but on the session open-to-now move with σ = the pair's hl_med (today.html currencyStrengthReturns): page-only, not compared
//   I  evening issue            mean move in u, 08:00-21:00 London (js/newsletterEvening.js currencyStrength, server.js _evCcy): built inside the evening run, not compared
//   (J  factor scorecard price momentum: 1m / 3m / 12m vs an equal-weight basket, js/terminal/factorScorecardCore.js priceMomentum: longer horizons, not compared)
// Readers of A directly (they already read the core's input; switching them is a route change, no number moves): the Currencies tab board and the Overview
// summary line (js/terminal/ccyStrengthView.js), the Insight Currency rates matrix (js/terminal/fxMatrixCore.js), the Jarvis FX MATRIX hologram
// (js/terminal/jarvisViewFxMatrix.js + fxHoloCore.js), the price read (G), the flow at-a-glance block (js/terminal/flowCore.js strengthOf), the terminal
// newsletter (js/newsletterTermV2.js S feed + Svg), the desk snapshot 'strength' (js/deskSnapshot.js) and the as-of clock.
// SHADOW ONLY. Nothing reads this file's output to make a call yet. The maths of A is not changed here; this file only gives it one fixed shape per currency.
//
// THE ONE SHAPE, per currency and window (h1 = 1H, h4 = 4H, d1 = 1D, w1 = 1W): score in σ (A's unit, unchanged), rank 1..8 (1 = strongest), and pct = score × the
// window's unitPct: roughly the currency's log % move against the board's basket (an unweighted reading of the same number; the fit is weighted, so approximate).
// MAIN window: 1D (the Overview summary line, the Currency rates matrix and the flow block order by 1D; the board's own default pill is 1H).
// ORDERING AND SIZE ONLY: a description of what prices did over each window, never a direction call or a trade.
//
// The answer is the standard core envelope (js/core/registry.js ENVELOPE); the currencies sit in data.ccys.
// Pure: no fetch, no clock (now is passed in). Tested in js/core/ccyStrength.test.mjs.

import { envelope } from './registry.js';
import { fxWeekOpen } from '../marketClock.js';
import { buildAnchored, PAIRS } from '../ccyStrengthCore.js';
import * as Q from './quality.js';

/** The quant check on every pair's live quote and every window (js/core/quality.js). A failed pair is DROPPED from the since-open windows
 *  (fxday, london, today: built here from the bars); the rolling windows (1H-1W) come built from /api/ccy-strength, so they are flagged instead. */
export const QUALITY = [
  { id: 'price', what: 'the newest close is a positive number', fail: 'it is not' },
  { id: 'order', what: 'bar times run strictly forward', fail: 'repeated or out of order' },
  { id: 'stuck', what: 'while the FX week is open, the pair\'s newest bar is as recent as the other pairs\'', warn: '30 min or more behind the newest pair', fail: '3 hours or more behind (a dead quote)' },
  { id: 'frozen', what: 'while the FX week is open, the close moves', warn: 'the same close for the last 2 hours' },
  { id: 'spike', what: 'the newest five-minute move against the pair\'s own five-minute moves (robust z)', warn: '12x its typical move or more' },
  { id: 'triangle', what: 'cross rates agree with their USD legs (EURJPY = EURUSD x USDJPY) at the same bar', warn: 'a pair off by 30bp or more in most of its triangles', fail: 'off by 100bp or more in most of its triangles (a bad tick)' },
  { id: 'fit', what: 'each window\'s scores sum to zero across the eight (the fit is relative)', fail: 'they do not (window withheld)' },
  { id: 'coverage', what: 'each window is fitted on most of the 28 pairs', warn: 'fewer than 20' },
  { id: 'built-with', what: 'a rolling window was built without a failed pair', warn: 'it includes a pair that failed (the rolling windows are built upstream)' },
];
export const TRI_WARN_BP = 30, TRI_FAIL_BP = 100;

export const DATASET = 'ccy-strength', VERSION = 'core-ccys-4';   // 2: the session-anchored windows fxday and london (2026-12-02); 3: today = since 00:00 London (owner 2026-12-03); 4: the unit named for what it is, a noise floor under every leader / laggard, each window says whether it is adjusted for the time of day (2026-12-22; no score changed)
// THE UNIT (2026-12-22, owner: one answer per quantity, its definition on screen). The scores were labelled "σ", but the engine's unit is each pair's MEDIAN
// absolute move (js/ccyStrengthCore.js normalMoves), not a standard deviation: for a normal distribution the median absolute move is about 0.67 of one, so
// "+1.5σ" overstated (it is about +1.0 standard deviations). The numbers are unchanged; the unit is now called what it is, everywhere it is quoted.
export const UNIT = { name: 'typical moves', one: 'typical move', short: '\u00d7', was: '\u03c3', changed: '2026-12-22', sdRatio: 0.67,
  definition: '1.0 = the median absolute move of a typical currency over the window (for the windows that start at an open: over the share of a normal day that has passed). A median, not a standard deviation: about 0.67 of one, so +1.5 typical moves is roughly +1.0 standard deviations.',
  notice: 'Unit renamed 2026-12-22: these scores were labelled \u03c3 (sigma); they are typical moves (median absolute moves). The numbers did not change.' };
// THE NOISE FLOOR (2026-12-22): the 1-hour board's leader flipped twice in 30 seconds. A leader or laggard is NAMED only when its gap to the next currency is
// larger than the window's noise floor; inside it the board says there is no clear leader. The floor is measured, not chosen: the gap between two currencies'
// scores is that pair's move in the window's unit, so the floor is the typical (median) 5-minute move of a pair, from the feed's own 5-minute bars, in that
// unit. Without the bars (a caller that passes only the built payload) it is the stated constant NOISE_FALLBACK.
export const NOISE_FALLBACK = 0.25;
/** The typical 5-minute move of a pair, in % (the median across pairs of each pair's median |5-minute log move|), from the feed's bars; null when too thin. */
export function m5Noise(bars) {
  const meds = [];
  for (const p of PAIRS) {
    const m5 = bars?.[p]?.m5 ?? [], v = [];
    for (let i = 1; i < m5.length; i++) if (m5[i].t - m5[i - 1].t === MIN5 && m5[i].c > 0 && m5[i - 1].c > 0) v.push(Math.abs(Math.log(m5[i].c / m5[i - 1].c)));
    if (v.length >= 20) { v.sort((a, b) => a - b); meds.push(v[Math.floor(v.length / 2)]); }
  }
  if (meds.length < 12) return null;
  meds.sort((a, b) => a - b);
  return { pct: meds[Math.floor(meds.length / 2)] * 100, pairs: meds.length };
}
/** The named ends of one window: scores [{ ccy, score }], floor in the window's unit -> { leader, laggard (null inside the floor), gapTop, gapBottom }. */
export function clearEnds(scores, floor) {
  const s = [...(scores ?? [])].filter(x => fin(num(x?.score))).sort((a, b) => b.score - a.score);
  if (s.length < 3 || !fin(floor)) return { leader: null, laggard: null, gapTop: null, gapBottom: null };
  const gapTop = r2(s[0].score - s[1].score), gapBottom = r2(s.at(-2).score - s.at(-1).score);
  return { leader: gapTop > floor ? s[0].ccy : null, laggard: gapBottom > floor ? s.at(-1).ccy : null, gapTop, gapBottom };
}
const noiseOf = (nf, unitPct) => (nf && fin(unitPct) && unitPct > 0 ? { floor: Math.max(0.01, r2(nf.pct / unitPct)), basis: 'm5-bars', m5Pct: Math.round(nf.pct * 1e5) / 1e5, pairs: nf.pairs } : { floor: NOISE_FALLBACK, basis: 'constant' });
export const STALE_MIN = 90;          // while the FX week is open the five-minute bars refresh every ~50 s; older than 90 minutes the feed itself calls the board stale
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const WINDOWS = { h1: '1H', h4: '4H', d1: '1D', w1: '1W' };   // core key -> A's horizon key
// The session-anchored windows (core key -> js/ccyStrengthCore.js buildAnchored key): the same fit on the same bars, from an OPEN instead of rolling back from now.
//   fxday   since 17:00 New York, the FX trading day (value-date roll)      london  since 08:00 London, inside the same FX day (unavailable before it opens)
//   today   since 00:00 London (OWNER DECISION 2026-12-03: "today" for currency strength stays anchored at midnight London). The since-the-open readers read this
//           window: the live layer (/api/market-live .ccy: map today layer, live strip, broadcast tone, nudges), Jarvis CURRENCIES and the desk.html card.
// Unit: σ_pair(1D) × √F, F = the share of a normal FX day's variance between the anchor and now (a pooled 24-hour seasonality profile from the hourly bars), so a
// σ reads alike at 02:00 and at 15:00; at a full FX day the fxday unit equals the 1D unit. /api/ccy-strength does not carry these: the core computes them from the
// feed's own bars (app.locals.strengthFeed.bars(), no second OANDA pull).
export const ANCHORED = { fxday: 'FXDAY', london: 'LONDON', today: 'TODAY' };
export const TODAY = 'today';
export const MAIN = 'd1';

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);

/** /api/ccy-strength body (or app.locals.strengthFeed.get()) -> the core store. opts.bars (the feed's bars) or opts.anchored (a buildAnchored payload) adds fxday / london. */
export function coreStore(strength, now = Date.now(), { bars = null, anchored = null } = {}) {
  const ok = !!strength?.ok, hz = strength?.horizons ?? {};
  const qb = bars ? barsQuality(bars, now) : { items: {}, failed: [] }, qItems = { ...qb.items };
  if (qb.failed.length) bars = Object.fromEntries(Object.entries(bars).filter(([p]) => !qb.failed.includes(p)));
  const windows = {}, ccys = Object.fromEntries(CCYS.map(c => [c, { ccy: c }]));
  const nf = bars ? m5Noise(bars) : null;
  for (const [k, key] of Object.entries(WINDOWS)) {
    const h = hz[key];
    if (!ok || !h?.available) { windows[k] = { key, available: false, reason: h?.reason ?? (ok ? 'no data for this window' : strength?.error ?? 'no strength feed') }; for (const c of CCYS) ccys[c][k] = null; continue; }
    const unitPct = fin(num(h.unitPct)) ? num(h.unitPct) : null;
    windows[k] = { key, available: true, from: h.from ?? null, to: h.to ?? null, pairs: h.pairs ?? null, unitPct, flat: !!h.flat, sinceClose: !!h.sinceClose,
      leader: h.leader ?? null, laggard: h.laggard ?? null, spread: h.spread ?? null, concentration: h.concentration ?? null,
      adjusted: false, adjustedNote: 'not adjusted for time of day: the unit is the pair\'s typical move over any ' + key + ', whatever the hour',
      noise: noiseOf(nf, unitPct), lead: clearEnds(h.scores, noiseOf(nf, unitPct).floor) };
    const by = Object.fromEntries((h.scores ?? []).map(s => [s.ccy, s]));
    for (const c of CCYS) {
      const s = by[c], sc = num(s?.score);
      ccys[c][k] = fin(sc) ? { score: r2(sc), rank: fin(num(s.rank)) ? num(s.rank) : null, pct: unitPct != null ? r3(sc * unitPct) : null } : null;
    }
  }
  // per window: the fit sums to zero, enough pairs, and (rolling windows) built without a failed pair
  for (const k of Object.keys(WINDOWS)) {
    if (!windows[k]?.available) continue;
    const sum = CCYS.reduce((a, c) => a + (ccys[c][k]?.score ?? 0), 0), n = CCYS.filter(c => ccys[c][k]).length;
    qItems[`window ${k}`] = Q.item([
      n === CCYS.length ? (Math.abs(sum) > 0.1 ? Q.res('fit', 'fail', `scores sum to ${r2(sum)}, not 0`) : Q.res('fit', 'pass')) : null,
      fin(windows[k].pairs) ? Q.rule('coverage', windows[k].pairs >= 20, 'warn', `fitted on ${windows[k].pairs} of 28 pairs`) : null,
      Q.rule('built-with', !qb.failed.length, 'warn', `includes ${qb.failed.join(', ')}, which failed its checks`),
    ]);
    if (qItems[`window ${k}`].status === 'fail') { windows[k] = { key: windows[k].key, available: false, reason: 'withheld: the scores do not sum to zero' }; for (const c of CCYS) ccys[c][k] = null; }
  }
  let anc = anchored;
  if (!anc && bars) { try { anc = buildAnchored({ bars, now }); } catch (e) { anc = { ok: false, error: e.message }; } }
  for (const [k, key] of Object.entries(ANCHORED)) {
    const h = anc?.ok ? anc.windows?.[key] : null;
    if (!h?.available) { windows[k] = { key, available: false, reason: h?.reason ?? (anc ? anc.error ?? 'no data for this window' : 'the feed\'s bars were not passed in') }; for (const c of CCYS) ccys[c][k] = null; continue; }
    const unitPct = fin(num(h.unitPct)) ? num(h.unitPct) : null;
    windows[k] = { key, available: true, label: h.label ?? null, anchor: h.anchor ?? null, from: h.from ?? null, to: h.to ?? null, elapsedH: h.elapsedH ?? null, varShare: h.varShare ?? null,
      unitBasis: h.unitBasis ?? null, pairs: h.pairs ?? null, unitPct, flat: !!h.flat, sinceClose: !!h.sinceClose, leader: h.leader ?? null, laggard: h.laggard ?? null, spread: h.spread ?? null, concentration: h.concentration ?? null,
      adjusted: h.unitBasis === 'seasonal', adjustedNote: h.unitBasis === 'seasonal' ? 'adjusted for time of day: the unit is the typical move for the share of a normal day that has passed' : 'scaled by the square root of the time elapsed (the hourly bars were too thin for the time-of-day profile)',
      noise: noiseOf(nf, unitPct), lead: clearEnds(h.scores, noiseOf(nf, unitPct).floor) };
    const by = Object.fromEntries((h.scores ?? []).map(s => [s.ccy, s]));
    for (const c of CCYS) { const s = by[c], sc = num(s?.score); ccys[c][k] = fin(sc) ? { score: r2(sc), rank: fin(num(s.rank)) ? num(s.rank) : null, pct: unitPct != null ? r3(sc * unitPct) : null } : null; }
    const sum = CCYS.reduce((a, c) => a + (ccys[c][k]?.score ?? 0), 0), n = CCYS.filter(c => ccys[c][k]).length;
    qItems[`window ${k}`] = Q.item([
      n === CCYS.length ? (Math.abs(sum) > 0.1 ? Q.res('fit', 'fail', `scores sum to ${r2(sum)}, not 0`) : Q.res('fit', 'pass')) : null,
      fin(windows[k].pairs) ? Q.rule('coverage', windows[k].pairs >= 20, 'warn', `fitted on ${windows[k].pairs} of 28 pairs${qb.failed.length ? ` (${qb.failed.join(', ')} dropped by the quality check)` : ''}`) : null,
    ]);
    if (qItems[`window ${k}`].status === 'fail') { windows[k] = { key: windows[k].key, available: false, reason: 'withheld: the scores do not sum to zero' }; for (const c of CCYS) ccys[c][k] = null; }
  }
  const asOfMs = Date.parse(String(strength?.asOf ?? '')), ageMin = fin(asOfMs) ? (now - asOfMs) / 60e3 : null;
  const open = fxWeekOpen(now), stale = ok && open && (ageMin == null || ageMin > STALE_MIN);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: fin(asOfMs) ? new Date(asOfMs).toISOString() : null, stale,
    staleWhy: stale ? (ageMin == null ? 'the strength feed has no bar time' : `the newest five-minute bar is ${Math.round(ageMin)} minutes old while the FX week is open`) : null,
    sources: [{ id: '/api/ccy-strength', label: 'OANDA 28 pairs: M5 (50 s), H1 600 bars and D 260 bars (15 min) — js/ccyStrengthCore.js', asOf: fin(asOfMs) ? new Date(asOfMs).toISOString() : null, ageH: ageMin == null ? null : Math.round(ageMin / 6) / 10 }],
    data: { unit: UNIT.name, unitShort: UNIT.short, unitWas: UNIT.was, unitChanged: UNIT.changed, unitDefinition: UNIT.definition, unitNotice: UNIT.notice, headline: TODAY, main: MAIN, windows, ccys, profile: anc?.ok ? anc.profile ?? null : null, closed: !!strength?.closed, anchored: !!strength?.anchored, closeLabel: strength?.closeLabel ?? null },
    notes: ['Built on /api/ccy-strength (js/ccyStrengthCore.js), maths unchanged. score in typical moves (labelled σ until 2026-12-22): ' + UNIT.definition + ' Scores sum to zero across the eight.',
      'The headline window is today (since 00:00 London, adjusted for time of day). A leader or laggard is named (windows[k].lead) only when its gap to the next currency exceeds the window\'s noise floor (windows[k].noise: the typical 5-minute move of a pair in the window\'s unit, from the feed\'s own 5-minute bars; 0.25 when the bars are not passed in). 1H, 4H, 1D and 1W are rolling windows and are NOT adjusted for time of day.',
      'pct = score × the window\'s unitPct: roughly the log % move against the basket (approximate: the fit is weighted).',
      'fxday (since 17:00 New York), london (since 08:00 London) and today (since 00:00 London): the same fit on the feed\'s bars from the open; the unit = the pair\'s 1D typical move × √(the share of a normal FX day\'s variance since the open, from a 24-hour seasonality profile of the hourly bars).',
      ...(strength?.closed ? [`The FX week is shut or the bars stopped: every window ends at ${strength?.closeLabel ?? 'the last prices'}.`] : []),
      'Ordering and size only: a description of what prices did, not a call.'] });
}

const MIN5 = 300e3;
/**
 * The bars' checks (rules: QUALITY): per pair price, order, stuck, frozen, spike; then the triangles. bars: { PAIR: { m5: [{t, c}], h1, d } }.
 * -> { items: { PAIR: item }, failed: [pairs that failed] }
 */
export function barsQuality(bars, now = Date.now()) {
  const open = fxWeekOpen(now), items = {}, last = {}, checks = {};
  const newest = Math.max(...Object.values(bars ?? {}).map(b => b?.m5?.at(-1)?.t).filter(fin), -Infinity);
  for (const p of PAIRS) {
    const m5 = bars?.[p]?.m5 ?? []; if (!m5.length) continue;
    const L = m5.at(-1), list = [];
    list.push(fin(L.c) && L.c > 0 ? Q.res('price', 'pass') : Q.res('price', 'fail', `newest close ${L.c} is not a positive number`));
    let bad = null; for (let i = 1; i < m5.length; i++) if (!(m5[i].t > m5[i - 1].t)) { bad = new Date(m5[i].t).toISOString(); break; }
    list.push(bad ? Q.res('order', 'fail', `bar times repeat or run backwards at ${bad}`) : Q.res('order', 'pass'));
    if (open && fin(newest)) {
      const lagMin = (newest - L.t) / 60e3;
      list.push(lagMin >= 180 ? Q.res('stuck', 'fail', `newest bar ${Math.round(lagMin)} min behind the other pairs (a dead quote)`)
        : lagMin >= 30 ? Q.res('stuck', 'warn', `newest bar ${Math.round(lagMin)} min behind the other pairs`) : Q.res('stuck', 'pass'));
      const tail = m5.filter(b => b.t > L.t - 2 * 3600e3);
      if (tail.length >= 20) list.push(Q.rule('frozen', new Set(tail.map(b => b.c)).size > 1, 'warn', `the same close (${L.c}) for the last 2 hours`));
    }
    const rets = []; for (let i = 1; i < m5.length; i++) if (m5[i].t - m5[i - 1].t <= 2 * MIN5 && m5[i].c > 0 && m5[i - 1].c > 0) rets.push(Math.log(m5[i].c / m5[i - 1].c) * 1e4);
    if (rets.length > 21) list.push(Q.jump('spike', rets.at(-1), rets.slice(0, -1), { warnZ: 12, minObs: 20, unit: 'bp' }));
    checks[p] = list; if (fin(L.c) && L.c > 0) last[p] = L;
  }
  // every triangle of three currencies (56; each pair sits in 6): log(a in b) + log(b in c) + log(c in a) = 0, only where all three newest bars share one time
  const edge = (x, y) => (last[`${x}_${y}`] ? { p: `${x}_${y}`, v: Math.log(last[`${x}_${y}`].c), t: last[`${x}_${y}`].t }
    : last[`${y}_${x}`] ? { p: `${y}_${x}`, v: -Math.log(last[`${y}_${x}`].c), t: last[`${y}_${x}`].t } : null);
  const offBy = {}, tested = {};
  for (let i = 0; i < CCYS.length; i++) for (let j = i + 1; j < CCYS.length; j++) for (let k = j + 1; k < CCYS.length; k++) {
    const e = [edge(CCYS[i], CCYS[j]), edge(CCYS[j], CCYS[k]), edge(CCYS[k], CCYS[i])];
    if (e.some(x => !x) || !(e[0].t === e[1].t && e[1].t === e[2].t)) continue;
    const gap = Math.abs(e[0].v + e[1].v + e[2].v) * 1e4;
    for (const x of e) { tested[x.p] = (tested[x.p] ?? 0) + 1; if (gap >= TRI_WARN_BP) (offBy[x.p] ??= []).push(gap); }
  }
  const failed = [];
  for (const p of Object.keys(checks)) {
    const offs = offBy[p] ?? [], n = tested[p] ?? 0;
    if (n >= 2) {
      const most = offs.length * 2 > n, big = offs.filter(g => g >= TRI_FAIL_BP).length * 2 > n;
      checks[p].push(big ? Q.res('triangle', 'fail', `off its USD legs by ${Math.round(Math.max(...offs))}bp in ${offs.length} of ${n} triangles (a bad tick)`)
        : most ? Q.res('triangle', 'warn', `off its USD legs by ${Math.round(Math.max(...offs))}bp in ${offs.length} of ${n} triangles`) : Q.res('triangle', 'pass'));
    }
    items[p] = Q.item(checks[p]);
    if (items[p].status === 'fail') failed.push(p);
  }
  return { items, failed };
}

/**
 * The core's TODAY window as the live layer's row shape (/api/market-live .ccy, read by the map today layer, the live strip, the broadcast tone panel and the nudges):
 * [{ ccy, score (σ since 00:00 London), rank, pairs }] strongest first. pairs = the window's fitted pairs × 2 ÷ 8 (each pair counts for two of the eight; 28 -> 7):
 * the fit has no per-currency count. A core without the window gives [] (the readers show their empty state; no fallback to the old mean-u rows).
 */
export function todayRows(core, k = TODAY) {
  const w = core?.data?.windows?.[k];
  if (!core?.ok || !w?.available) return [];
  const pairs = fin(num(w.pairs)) ? Math.round((num(w.pairs) * 2) / CCYS.length) : null;
  return CCYS.map(c => ({ ccy: c, score: core.data.ccys?.[c]?.[k]?.score, rank: core.data.ccys?.[c]?.[k]?.rank }))
    .filter(r => fin(num(r.score))).sort((a, b) => b.score - a.score).map((r, i, a) => ({ ccy: r.ccy, score: r.score, rank: fin(num(r.rank)) ? r.rank : i + 1, pairs,
      // `clear` on the two ends only: false when the gap to the next currency is inside the window's noise floor (the end is then not named as leader / laggard)
      ...(i === 0 && w.lead ? { clear: w.lead.leader === r.ccy } : i === a.length - 1 && w.lead ? { clear: w.lead.laggard === r.ccy } : {}) }));
}

/**
 * THE 21:00 LONDON SNAPSHOT (core brain, 2026-12-03): the core's LONDON window (since 08:00 London) and TODAY window (since 00:00 London), written once each
 * London weekday between 21:00 and 21:30 (server.js _ccyLondonTick, KV core_ccy_london_<date>), so the evening issue (built later, catch-up runs hours late)
 * reads the core's day as it stood at 21:00. Never back-filled; a missed window is a gap. Shape: { version, date, storedAt, coreVersion, coreBuiltAt,
 * windows { london, today: { label, from, to, pairs, leader, laggard, spread, available } }, ccys [{ ccy, london { score, rank, pct }, today { ... } }]
 * strongest over the London window first, missing [] (the windows that were not available).
 */
export const LONDON_SNAP = { version: 'core-ccy-london-1', prefix: 'core_ccy_london_', index: 'core_ccy_london_index', hour: 21, untilMin: 30 };
export const londonSnapKey = date => `${LONDON_SNAP.prefix}${date}`;
export function londonSnapshot(core, { date, now = Date.now() } = {}) {
  const W = core?.data?.windows ?? {}, keys = { london: ANCHORED.london, today: ANCHORED.today };
  const meta = k => { const w = W[k]; return w?.available ? { label: w.label ?? null, from: w.from ?? null, to: w.to ?? null, pairs: w.pairs ?? null, leader: w.leader ?? null, laggard: w.laggard ?? null, spread: w.spread ?? null, available: true } : { available: false, why: w?.reason ?? 'not available' }; };
  const windows = { london: meta(keys.london), today: meta(keys.today) };
  const cell = (c, k) => { const x = core?.data?.ccys?.[c]?.[k]; return x && fin(num(x.score)) ? { score: x.score, rank: x.rank ?? null, pct: x.pct ?? null } : null; };
  const ccys = CCYS.map(c => ({ ccy: c, london: cell(c, keys.london), today: cell(c, keys.today) }))
    .sort((a, b) => (b.london?.score ?? -Infinity) - (a.london?.score ?? -Infinity));
  return { version: LONDON_SNAP.version, date, storedAt: new Date(now).toISOString(), coreVersion: core?.version ?? null, coreBuiltAt: core?.builtAt ?? null, unit: core?.data?.unit ?? null,
    windows, ccys, missing: Object.entries(windows).filter(([, w]) => !w.available).map(([k]) => k) };
}
/** The evening writer's line from a stored snapshot: "CHF +2.10, ... typical moves (core, since 08:00 London, at 21:00)". null when none. */
export function londonSnapLine(snap) {
  if (!snap?.ccys?.length || !snap.windows?.london?.available) return null;
  const sg = v => `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`;
  return `${snap.ccys.filter(r => r.london).map(r => `${r.ccy} ${sg(r.london.score)}`).join(', ')} typical moves (core currency strength, ${snap.windows.london.label ?? 'since 08:00 London'}, stored ${String(snap.storedAt).slice(11, 16)} UTC; 1.0 = a typical currency's median absolute move for the day so far, about 0.67 of a standard deviation; not u)`;
}

/**
 * The desk.html / indexv2.html strength card's rows from the core TODAY window (js/deskApp.js currencyStrength, since 2026-12-03): the card's old shape
 * [{ cur, avg (%), n }] strongest first, avg = pct (score × unitPct, ≈ the currency's log % move against the basket since 00:00 London; was the mean % open-to-now
 * move across its pairs), n = fitted pairs × 2 ÷ 8. No today window = [] (the card hides; no fallback to the old mean-%).
 */
export function deskOcFromCore(core, k = TODAY) {
  const w = core?.data?.windows?.[k];
  if (!core?.ok || !w?.available) return [];
  const n = fin(num(w.pairs)) ? Math.round((num(w.pairs) * 2) / CCYS.length) : null;
  return CCYS.map(c => ({ cur: c, avg: num(core.data.ccys?.[c]?.[k]?.pct), n })).filter(r => fin(r.avg)).sort((a, b) => b.avg - a.avg);
}


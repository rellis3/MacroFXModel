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

export const DATASET = 'ccy-strength', VERSION = 'core-ccys-3';   // 2: the session-anchored windows fxday and london (2026-12-02); 3: today = since 00:00 London (owner 2026-12-03)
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
export const TOL_RANK = 1, TOL_SIGMA = 0.3, SIGN_DEAD = 0.1;           // a rank within one place agrees; values within 0.3σ; |score| under 0.1σ counts as flat for sign checks

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);

/** /api/ccy-strength body (or app.locals.strengthFeed.get()) -> the core store. opts.bars (the feed's bars) or opts.anchored (a buildAnchored payload) adds fxday / london. */
export function coreStore(strength, now = Date.now(), { bars = null, anchored = null } = {}) {
  const ok = !!strength?.ok, hz = strength?.horizons ?? {};
  const qb = bars ? barsQuality(bars, now) : { items: {}, failed: [] }, qItems = { ...qb.items };
  if (qb.failed.length) bars = Object.fromEntries(Object.entries(bars).filter(([p]) => !qb.failed.includes(p)));
  const windows = {}, ccys = Object.fromEntries(CCYS.map(c => [c, { ccy: c }]));
  for (const [k, key] of Object.entries(WINDOWS)) {
    const h = hz[key];
    if (!ok || !h?.available) { windows[k] = { key, available: false, reason: h?.reason ?? (ok ? 'no data for this window' : strength?.error ?? 'no strength feed') }; for (const c of CCYS) ccys[c][k] = null; continue; }
    const unitPct = fin(num(h.unitPct)) ? num(h.unitPct) : null;
    windows[k] = { key, available: true, from: h.from ?? null, to: h.to ?? null, pairs: h.pairs ?? null, unitPct, flat: !!h.flat, sinceClose: !!h.sinceClose,
      leader: h.leader ?? null, laggard: h.laggard ?? null, spread: h.spread ?? null, concentration: h.concentration ?? null };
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
      unitBasis: h.unitBasis ?? null, pairs: h.pairs ?? null, unitPct, flat: !!h.flat, sinceClose: !!h.sinceClose, leader: h.leader ?? null, laggard: h.laggard ?? null, spread: h.spread ?? null, concentration: h.concentration ?? null };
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
    data: { unit: 'σ', main: MAIN, windows, ccys, profile: anc?.ok ? anc.profile ?? null : null, closed: !!strength?.closed, anchored: !!strength?.anchored, closeLabel: strength?.closeLabel ?? null },
    notes: ['Built on /api/ccy-strength (js/ccyStrengthCore.js), maths unchanged. score in σ: a typical currency\'s normal move over the window; scores sum to zero across the eight.',
      'pct = score × the window\'s unitPct: roughly the log % move against the basket (approximate: the fit is weighted).',
      'fxday (since 17:00 New York), london (since 08:00 London) and today (since 00:00 London): the same fit on the feed\'s bars from the open; σ = the pair\'s 1D normal move × √(the share of a normal FX day\'s variance since the open, from a 24-hour seasonality profile of the hourly bars).',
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

/** Mirror of js/deskApp.js currencyStrength (desk.html / indexv2.html strength card), for the comparison only: mean % open-to-now move across each currency's pairs. */
export function deskOcRows(instruments) {
  const acc = {};
  for (const [name, lv] of Object.entries(instruments ?? {})) {
    if (!/^[A-Z]{6}$/.test(name) || lv?.error || !fin(lv?.oc)) continue;
    const base = name.slice(0, 3), quote = name.slice(3);
    (acc[base] ??= { sum: 0, n: 0 }); acc[base].sum += lv.oc; acc[base].n++;
    (acc[quote] ??= { sum: 0, n: 0 }); acc[quote].sum -= lv.oc; acc[quote].n++;
  }
  return Object.entries(acc).filter(([, v]) => v.n >= 2).map(([ccy, v]) => ({ ccy, v: v.sum / v.n, n: v.n })).sort((a, b) => b.v - a.v);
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
    .filter(r => fin(num(r.score))).sort((a, b) => b.score - a.score).map((r, i) => ({ ccy: r.ccy, score: r.score, rank: fin(num(r.rank)) ? r.rank : i + 1, pairs }));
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
/** The evening writer's line from a stored snapshot: "CHF +2.10σ, ... (core, since 08:00 London, at 21:00)". null when none. */
export function londonSnapLine(snap) {
  if (!snap?.ccys?.length || !snap.windows?.london?.available) return null;
  const sg = v => `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`;
  return `${snap.ccys.filter(r => r.london).map(r => `${r.ccy} ${sg(r.london.score)}σ`).join(', ')} (core currency strength, ${snap.windows.london.label ?? 'since 08:00 London'}, stored ${String(snap.storedAt).slice(11, 16)} UTC; σ = the move against the basket in units of a normal day's spread so far, not u)`;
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

// ── the comparison: every other way the terminal ranks the currencies by price, against the core ────────────────────────────────────────────────────────
/** Who reads each old way today: the products that switch when the core is adopted. Kept by hand; checked against the code on 2026-12-02. */
export const WAYS = {
  'replay': { label: 'Replay strength: the same engine every 15 min on truncated bars (/api/replay/strength)', file: 'js/replayStrength.js',
    readers: ['Replay tab strength side panel (js/terminal/replayView.js)', 'Per-visual replay of currency strength (js/terminal/replayViz.js, replayStrengthDraw.js)'],
    status: 'adopted', why: 'already the core engine (buildStrength) on bars truncated to each 15-minute step of a past day; the core is live-only, so no code change' },
  'fx-perf': { label: 'World tab FX matrix row average: % from daily closes, via USD legs, equal weight (/api/fx-performance matrix[win].avg)', file: 'js/terminal/fxPerfCore.js',
    readers: ['World tab FX performance and FX matrix (js/terminal/worldBoards.js, fxPerfView.js; panel.world.fxperf / panel.world.fxmatrix)'],
    status: 'not switched', why: 'not a duplicate: the row average is the mean of the matrix’s own % cells from 17:00 New York daily closes (1d, 1w, 1m, YTD); swapping in core σ would break row = mean of its cells, and the core has no 1m / YTD' },
  // SWITCHED 2026-12-03 to core today (since 00:00 London): /api/market-live .ccy is now todayRows(core) (server.js _mlTick), so the map today layer, the live strip,
  // the broadcast tone panel, the nudges, the 21:05 day record and Helix's fetch read the core. What still reads the old mean-u rows: the risk tape (its havens and
  // commodity-FX legs are averaged with the equity indices in u and labelled at ±0.25u; the old rows are served as .ccyU), and the stored-day replay (no core history).
  'market-live': { status: 'switched', label: 'Live layer: mean pair move in u since the open (/api/market-live .ccyU; .ccy is the core today window since 2026-12-03)', file: 'js/marketLive.js', anchor: '00:00 London (or the book card\'s forecast open)', coreWindow: 'today',
    readers: ['Live risk tape (marketLive riskTape: AUD/NZD and JPY/CHF legs, mixed with equities in u)', 'Live-layer stored-day replay (js/terminal/liveLayer.js replayAt: the 21:05 record\'s paths, no core history)'],
    switched: ['Overview map "today" layer (js/terminal/mapLayers.js)', 'Live strip bars (js/terminal/liveLayer.js)', 'Broadcast MARKET TONE panel (js/terminal/broadcastPanels.js)', 'Live-layer Telegram nudges', 'Helix fetch of market-live', 'market_live_day record'] },
  // SWITCHED 2026-12-03: Jarvis CURRENCIES ranks and sizes from /api/core/ccy-strength today (jarvisCcyCore.fromCore); the pair tubes still come from the vol tracker.
  'jarvis-ccy': { status: 'switched', label: 'Jarvis CURRENCIES old maths: mean of clipped open-to-now / usual open-to-close (jarvisCcyCore.ccyStrength over /api/vol-forecast/live), kept for the compare', file: 'js/terminal/jarvisCcyCore.js', anchor: '00:00 London (vol tracker open bar)', coreWindow: 'today',
    readers: ['Jarvis weather currencies (js/terminal/jarvisWxCore.js ccyWeather: its own average over the candle rows, feeds the weather condition with the same rows\' size)'],
    switched: ['Jarvis CURRENCIES orbit view and script (js/terminal/jarvisViewCcy.js)'] },
  // SWITCHED 2026-12-03: the desk.html / indexv2.html card shows the core today pct (score × unitPct, ≈ % vs the basket) (js/deskApp.js currencyStrength).
  'desk-oc': { status: 'switched', label: 'desk.html strength card old maths: mean % open-to-now move (deskOcRows over /api/vol-forecast/live), kept for the compare', file: 'js/deskApp.js', anchor: '00:00 London (vol tracker open bar)', coreWindow: 'today',
    readers: [], switched: ['desk.html / indexv2.html "currency strength" card'] },
  'price-read': { label: 'Price-read rule over the 4H and 1D σ scores (js/liveLayerCore.js priceRead)', file: 'js/liveLayerCore.js',
    readers: ['Overview "Analyst read vs price read" (js/terminal/liveLayerView.js)', 'Terminal newsletter price read (js/newsletterTermV2More.js)'],
    status: 'adopted', why: 'a rule over /api/ccy-strength 4H and 1D, which are the core h4 / d1 numbers (same feed, same fit); no code change' },
  // not compared (page-only / built inside a run); listed so the tracker shows where each stands
  'market-read': { label: 'today.html Market Read: WLS fit on the session open-to-now move, σ = each pair’s hl_med (currencyStrengthReturns)', file: 'today.html', compared: false,
    readers: ['today.html Market Read bars, risk verdict, Concentration, currency drawer, per-pair currency split chip'],
    status: 'not switched', why: 'not a duplicate: the same fit also splits each pair into base / quote / residual in that pair’s own expected-day-range unit (a stale-price data check) on the page’s own prices; core scores would not reconcile with the split' },
  'evening': { label: 'Evening issue: mean move in u, 08:00-21:00 London of the run date (js/newsletterEvening.js currencyStrength, server.js _evCcy)', file: 'js/newsletterEvening.js', compared: false, coreWindow: 'london',
    readers: ['Evening issue currency chart and the evening writer’s prompt line'],
    status: 'plugged in beside', why: 'the chart stays the mean move in u (it sits beside every market tile in u from the same bars: a different unit, not a duplicate). Since 2026-12-03 the evening writer also reads the core LONDON window as stored at 21:00 London (londonSnapshot, KV core_ccy_london_<date>), so the issue can quote the desk terminal’s own measure for the day' },
};

/** One value check: the core's number against another way's, in the same unit. */
export function check(ccy, measure, way, core, other, { tol = TOL_SIGMA, note = null } = {}) {
  const c = num(core), o = num(other);
  if (!fin(c) && !fin(o)) return null;
  const diff = fin(c) && fin(o) ? r2(o - c) : null;
  const verdict = diff == null ? (fin(c) ? 'old-missing' : 'core-missing') : Math.abs(diff) <= tol + 1e-9 ? 'agree' : 'differ';
  return { ccy, measure, way, core: r2(c), other: r2(o), diff, verdict, note };
}
/** Sign check: agree when both point the same way, or either is flat (core within SIGN_DEAD σ; the other within 10% of its own largest |value|). core/other are ±1 / 0 on the row. */
export function signCheck(ccy, measure, way, core, other, otherScale, { note = null } = {}) {
  const c = num(core), o = num(other);
  if (!fin(c) && !fin(o)) return null;
  if (!fin(c) || !fin(o)) return { ccy, measure, way, core: fin(c) ? Math.sign(c) : null, other: fin(o) ? Math.sign(o) : null, diff: null, verdict: fin(c) ? 'old-missing' : 'core-missing', note };
  const cf = Math.abs(c) < SIGN_DEAD, of = fin(otherScale) && otherScale > 0 ? Math.abs(o) < 0.1 * otherScale : o === 0;
  const same = cf || of || Math.sign(c) === Math.sign(o);
  return { ccy, measure, way, core: Math.sign(c), other: Math.sign(o), diff: Math.sign(o) - Math.sign(c), verdict: same ? 'agree' : 'differ', note: note ?? (cf || of ? 'one side is flat' : null) };
}

/** Ranks 1..n (1 = largest) of { ccy: value }. */
const ranksOf = vals => Object.fromEntries(Object.entries(vals).filter(([, v]) => fin(v)).sort((a, b) => b[1] - a[1]).map(([c], i) => [c, i + 1]));
/** Spearman rank correlation over the currencies both sides rank. */
export function spearman(ra, rb) {
  const cs = Object.keys(ra).filter(c => fin(rb[c])), n = cs.length;
  if (n < 3) return null;
  const a = ranksOf(Object.fromEntries(cs.map(c => [c, ra[c]]))), b = ranksOf(Object.fromEntries(cs.map(c => [c, rb[c]])));   // re-rank inside the common set
  const d2 = cs.reduce((s, c) => s + (a[c] - b[c]) ** 2, 0);
  return r3(1 - (6 * d2) / (n * (n * n - 1)));
}

/**
 * Every check for every currency.
 *   core       coreStore(...)
 *   replay     /api/replay/strength?date=<London date> body          fxPerf  /api/fx-performance body
 *   marketLive /api/market-live body                                  vol     /api/vol-forecast/live body (for jarvis-ccy and desk-oc)
 *   jarvisCcy  jarvisCcyCore.ccyStrength(vol.instruments) output      priceRead  liveLayerCore.priceRead({ strength }) output
 * -> { rows: [check], rankAgreement: [{ way, window, ref?, spearman, exact, within1, top, bottom }], byWay, summary }
 *    the since-the-open readers (market-live, jarvis-ccy, desk-oc) are checked on today (since 00:00 London) when the core has it, else fxday; their 1D entry carries
 *    ref 'rolling, before' and adds no rows
 */
export function compare({ core, replay = null, fxPerf = null, marketLive = null, vol = null, jarvisCcy = null, priceRead = null, now = Date.now() } = {}) {
  const rows = [], agreeRank = [], push = r => { if (r) rows.push(r); };
  const C = core?.data?.ccys ?? {}, W = core?.data?.windows ?? {};
  const coreVals = k => Object.fromEntries(CCYS.map(c => [c, C[c]?.[k]?.score]).filter(([, v]) => fin(num(v))));

  /** rank + sign (+ value in σ when toSigma is given) for one old way on one core window. other = { ccy: value in the old way's unit }. */
  function way(id, k, other, { toSigma = null, note = null, rowsToo = true, ref = null } = {}) {
    if (!W[k]?.available || !other || !Object.values(other).some(v => fin(num(v)))) return;
    if (!rowsToo) toSigma = null;
    const cv = coreVals(k), cr = ranksOf(cv), or = ranksOf(Object.fromEntries(Object.entries(other).map(([c, v]) => [c, num(v)])));
    const scale = Math.max(...Object.values(other).map(v => Math.abs(num(v))).filter(fin));
    for (const c of rowsToo ? CCYS : []) {
      push(check(c, `rank ${W[k].key}`, id, cr[c], or[c], { tol: TOL_RANK, note }));
      push(signCheck(c, `sign ${W[k].key}`, id, cv[c], other[c], scale, { note }));
      if (toSigma) push(check(c, `value ${W[k].key} (σ)`, id, cv[c], fin(num(other[c])) ? toSigma(num(other[c])) : null, { note }));
    }
    const common = CCYS.filter(c => fin(cr[c]) && fin(or[c])), top = CCYS.find(c => cr[c] === 1), bot = CCYS.find(c => cr[c] === Object.keys(cr).length);
    const oTop = Object.keys(or).find(c => or[c] === 1), oBot = Object.keys(or).find(c => or[c] === Object.keys(or).length);
    agreeRank.push({ way: id, window: W[k].key, ...(ref ? { ref } : {}), n: common.length, spearman: spearman(cv, Object.fromEntries(Object.entries(other).map(([c, v]) => [c, num(v)]))),
      exact: common.filter(c => cr[c] === or[c]).length, within1: common.filter(c => Math.abs(cr[c] - or[c]) <= TOL_RANK).length,
      top: { core: top ?? null, other: oTop ?? null, same: !!top && top === oTop }, bottom: { core: bot ?? null, other: oBot ?? null, same: !!bot && bot === oBot } });
  }

  // B: replay, the step at or before the core's window end (same engine; shorter history for the normal move; 15-minute steps)
  if (Array.isArray(replay?.steps) && Array.isArray(replay.ccys)) {
    const to = Date.parse(String(W[MAIN]?.to ?? core?.asOf ?? '')), steps = replay.steps.filter(s => s?.h && (!fin(to) || s.t <= to)), st = steps.at(-1);
    if (st) {
      const lagMin = fin(to) ? Math.round((to - st.t) / 60e3) : null, note = `replay step ${new Date(st.t).toISOString().slice(11, 16)} UTC${lagMin != null ? `, ${lagMin} min before the core` : ''}; normal move from 36 days of H1 / 140 of D`;
      for (const k of ['h4', 'd1', 'w1']) {
        const arr = st.h[WINDOWS[k]]; if (!Array.isArray(arr)) continue;
        way('replay', k, Object.fromEntries(replay.ccys.map((c, i) => [c, arr[i]])), { toSigma: v => v, note });
      }
    }
  }
  // C: World tab FX matrix row average (% from daily closes). avg_i ≈ (8/7)(r_i − mean r) in %, so σ ≈ avg × 7/8 / unitPct
  for (const [k, win] of [['d1', '1d'], ['w1', '1w']]) {
    const m = fxPerf?.matrix?.[win];
    if (!m?.ok || !Array.isArray(m.avg)) continue;
    const u = W[k]?.unitPct, note = `daily closes ${m.from} → ${m.to} (17:00 New York), USD legs only, equal weight; σ = avg × 7/8 ÷ ${u ?? '?'}%`;
    way('fx-perf', k, Object.fromEntries(m.ccys.map((c, i) => [c, m.avg[i]])), { toSigma: fin(u) && u > 0 ? v => (v * 7 / 8) / u : null, note });
  }
  // D, E, F: the since-the-open readers. All three anchor at 00:00 London (the live layer seeds from 00:00 London, or the book card's forecast open; the vol tracker
  // behind Jarvis and the desk card anchors its "open" bar at London midnight). Their matching core window is today (since 00:00 London, owner 2026-12-03): rank and
  // sign are checked there (fxday when today is unavailable). The rolling 1D is kept as a rank-agreement reference only (ref: 'rolling, before'). After the
  // 2026-12-03 switch market-live .ccy IS the core today window (it should agree exactly); jarvis-ccy and desk-oc are their OLD maths, kept to show what moved.
  const sinceOpen = (id, other, note) => {
    const k = W.today?.available ? 'today' : W.fxday?.available ? 'fxday' : null;
    if (k) { way(id, k, other, { note: `${note}; core window since ${String(W[k].anchor ?? '').slice(11, 16)} UTC (${k === 'today' ? '00:00 London' : '17:00 New York'}), the reader since 00:00 London` }); way(id, MAIN, other, { note, rowsToo: false, ref: 'rolling, before' }); }
    else way(id, MAIN, other, { note });
  };
  if (Array.isArray(marketLive?.ccy) && marketLive.ccy.length)
    sinceOpen('market-live', Object.fromEntries(marketLive.ccy.map(r => [r.ccy, r.score])), `since the open (live layer ${String(marketLive.date ?? '')}), in u; mean over ${marketLive.ccy[0]?.pairs ?? '?'} pairs each`);
  if (Array.isArray(jarvisCcy?.list) && jarvisCcy.list.length)
    sinceOpen('jarvis-ccy', Object.fromEntries(jarvisCcy.list.map(r => [r.ccy, r.s])), `session open to now ÷ usual open-to-close, clipped ±3 (${String(vol?.session_label ?? vol?.session_date ?? '')})`);
  const dk = vol?.instruments ? deskOcRows(vol.instruments) : [];
  if (dk.length) sinceOpen('desk-oc', Object.fromEntries(dk.filter(r => CCYS.includes(r.ccy)).map(r => [r.ccy, r.v])), 'mean % move since the session open, every FX pair in the vol tracker');
  // G: the price-read rule reads A's 4H and 1D scores (rounded to 0.1): its numbers should be the core's
  for (const r of priceRead?.ok ? priceRead.rows ?? [] : []) {
    push(check(r.ccy, 'price read 4H score (σ)', 'price-read', C[r.ccy]?.h4?.score, r.s4h, { tol: 0.06, note: `read ${r.read}; same feed, rounded to 0.1σ` }));
    push(check(r.ccy, 'price read 1D score (σ)', 'price-read', C[r.ccy]?.d1?.score, r.s1d, { tol: 0.06, note: `read ${r.read}; same feed, rounded to 0.1σ` }));
  }

  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); if (r.verdict === 'agree') w.agree++; else if (r.verdict === 'differ') w.differ++; else w.missing++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), tol: { rank: TOL_RANK, sigma: TOL_SIGMA, signDead: SIGN_DEAD }, rows, rankAgreement: agreeRank, byWay, ways: WAYS,
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}

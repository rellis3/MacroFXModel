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
import { buildAnchored } from '../ccyStrengthCore.js';

export const DATASET = 'ccy-strength', VERSION = 'core-ccys-2';   // 2: the session-anchored windows fxday and london (2026-12-02)
export const STALE_MIN = 90;          // while the FX week is open the five-minute bars refresh every ~50 s; older than 90 minutes the feed itself calls the board stale
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const WINDOWS = { h1: '1H', h4: '4H', d1: '1D', w1: '1W' };   // core key -> A's horizon key
// The session-anchored windows (core key -> js/ccyStrengthCore.js buildAnchored key): the same fit on the same bars, from an OPEN instead of rolling back from now.
//   fxday   since 17:00 New York, the FX trading day (value-date roll)      london  since 08:00 London, inside the same FX day (unavailable before it opens)
// Unit: σ_pair(1D) × √F, F = the share of a normal FX day's variance between the anchor and now (a pooled 24-hour seasonality profile from the hourly bars), so a
// σ reads alike at 02:00 and at 15:00; at a full FX day the fxday unit equals the 1D unit. /api/ccy-strength does not carry these: the core computes them from the
// feed's own bars (app.locals.strengthFeed.bars(), no second OANDA pull).
export const ANCHORED = { fxday: 'FXDAY', london: 'LONDON' };
export const MAIN = 'd1';
export const TOL_RANK = 1, TOL_SIGMA = 0.3, SIGN_DEAD = 0.1;           // a rank within one place agrees; values within 0.3σ; |score| under 0.1σ counts as flat for sign checks

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);

/** /api/ccy-strength body (or app.locals.strengthFeed.get()) -> the core store. opts.bars (the feed's bars) or opts.anchored (a buildAnchored payload) adds fxday / london. */
export function coreStore(strength, now = Date.now(), { bars = null, anchored = null } = {}) {
  const ok = !!strength?.ok, hz = strength?.horizons ?? {};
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
  }
  const asOfMs = Date.parse(String(strength?.asOf ?? '')), ageMin = fin(asOfMs) ? (now - asOfMs) / 60e3 : null;
  const open = fxWeekOpen(now), stale = ok && open && (ageMin == null || ageMin > STALE_MIN);
  return envelope(DATASET, { ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: fin(asOfMs) ? new Date(asOfMs).toISOString() : null, stale,
    staleWhy: stale ? (ageMin == null ? 'the strength feed has no bar time' : `the newest five-minute bar is ${Math.round(ageMin)} minutes old while the FX week is open`) : null,
    sources: [{ id: '/api/ccy-strength', label: 'OANDA 28 pairs: M5 (50 s), H1 600 bars and D 260 bars (15 min) — js/ccyStrengthCore.js', asOf: fin(asOfMs) ? new Date(asOfMs).toISOString() : null, ageH: ageMin == null ? null : Math.round(ageMin / 6) / 10 }],
    data: { unit: 'σ', main: MAIN, windows, ccys, profile: anc?.ok ? anc.profile ?? null : null, closed: !!strength?.closed, anchored: !!strength?.anchored, closeLabel: strength?.closeLabel ?? null },
    notes: ['Built on /api/ccy-strength (js/ccyStrengthCore.js), maths unchanged. score in σ: a typical currency\'s normal move over the window; scores sum to zero across the eight.',
      'pct = score × the window\'s unitPct: roughly the log % move against the basket (approximate: the fit is weighted).',
      'fxday (since 17:00 New York) and london (since 08:00 London): the same fit on the feed\'s bars from the open; σ = the pair\'s 1D normal move × √(the share of a normal FX day\'s variance since the open, from a 24-hour seasonality profile of the hourly bars).',
      ...(strength?.closed ? [`The FX week is shut or the bars stopped: every window ends at ${strength?.closeLabel ?? 'the last prices'}.`] : []),
      'Ordering and size only: a description of what prices did, not a call.'] });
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

// ── the comparison: every other way the terminal ranks the currencies by price, against the core ────────────────────────────────────────────────────────
/** Who reads each old way today: the products that switch when the core is adopted. Kept by hand; checked against the code on 2026-12-02. */
export const WAYS = {
  'replay': { label: 'Replay strength: the same engine every 15 min on truncated bars (/api/replay/strength)', file: 'js/replayStrength.js',
    readers: ['Replay tab strength side panel (js/terminal/replayView.js)', 'Per-visual replay of currency strength (js/terminal/replayViz.js, replayStrengthDraw.js)'] },
  'fx-perf': { label: 'World tab FX matrix row average: % from daily closes, via USD legs, equal weight (/api/fx-performance matrix[win].avg)', file: 'js/terminal/fxPerfCore.js',
    readers: ['World tab FX performance and FX matrix (js/terminal/worldBoards.js, fxPerfView.js; panel.world.fxperf / panel.world.fxmatrix)'] },
  'market-live': { label: 'Live layer: mean pair move in u since the open (/api/market-live .ccy)', file: 'js/marketLive.js', anchor: '00:00 London (or the book card\'s forecast open)', coreWindow: 'fxday',
    readers: ['Overview map "today" layer (js/terminal/mapLayers.js)', 'Live strip bars (js/terminal/liveLayer.js)', 'Broadcast MARKET TONE panel (js/terminal/broadcastPanels.js)', 'Live risk tape (marketLive riskTape: AUD/NZD and JPY/CHF legs)', 'Live-layer Telegram nudges', 'Helix fetch of market-live'] },
  'jarvis-ccy': { label: 'Jarvis CURRENCIES: mean of clipped open-to-now / usual open-to-close (jarvisCcyCore over /api/vol-forecast/live)', file: 'js/terminal/jarvisCcyCore.js', anchor: '00:00 London (vol tracker open bar)', coreWindow: 'fxday',
    readers: ['Jarvis CURRENCIES orbit view and script (js/terminal/jarvisViewCcy.js)', 'Jarvis weather (js/terminal/jarvisWxCore.js)'] },
  'desk-oc': { label: 'desk.html strength card: mean % open-to-now move (js/deskApp.js currencyStrength over /api/vol-forecast/live)', file: 'js/deskApp.js', anchor: '00:00 London (vol tracker open bar)', coreWindow: 'fxday',
    readers: ['desk.html / indexv2.html "currency strength" card'] },
  'price-read': { label: 'Price-read rule over the 4H and 1D σ scores (js/liveLayerCore.js priceRead)', file: 'js/liveLayerCore.js',
    readers: ['Overview "Analyst read vs price read" (js/terminal/liveLayerView.js)', 'Terminal newsletter price read (js/newsletterTermV2More.js)'] },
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
 *    the since-the-open readers (market-live, jarvis-ccy, desk-oc) are checked on fxday when the core has it; their 1D entry carries ref 'rolling, before' and adds no rows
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
  // behind Jarvis and the desk card anchors its "open" bar at London midnight). Their matching core window is fxday (since 17:00 New York, 2 hours earlier, 1 hour in
  // the weeks when only one side is on daylight time): rank and sign are checked there. The rolling 1D is kept as a rank-agreement reference only (ref: 'rolling, before'),
  // so the move from the rolling window to the anchored one can be read off. Without an fxday window the checks fall back to 1D, as before.
  const sinceOpen = (id, other, note) => {
    if (W.fxday?.available) { way(id, 'fxday', other, { note: `${note}; core window since ${String(W.fxday.anchor ?? '').slice(11, 16)} UTC (17:00 New York), the reader since 00:00 London` }); way(id, MAIN, other, { note, rowsToo: false, ref: 'rolling, before' }); }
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

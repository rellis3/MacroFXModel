// js/core/swingBook.js: CORE BRAIN, layer 4 (decision rules). Dataset: SWING BOOK, the multi-asset midnight swing bias (FX, indices, metals, energy).
//
// WHY THIS FILE EXISTS (owner, 2026-12-06): "a fx, indices and metals bias engine which we can at midnight London trade on and be confident that it's
// using all the data we have, from slower shifting data like months and weekly, daily and even intraday up to right now, to make the best decision it
// can, like a hedge fund would." Scope and the research behind every weight: plans/SWING_ENGINE_BRIEF.md and plans/SWING_ENGINE_EVIDENCE_MAP.md.
//
// HOW IT DECIDES (frozen 2026-12-06, from the banked studies; owner chose "unproven inputs get a small vote, confidence capped"):
//   - Every asset reads its inputs on four clocks: MONTHLY (macro, value, policy gap via swing-bias), WEEKLY (COT, via swing-bias), DAILY (2y-gap shocks,
//     dollar, rates, breakevens, real yields, credit, price trend) and INTRADAY (the move since midnight, for the reviews).
//   - Each input has an evidence grade. V (validated out of sample) casts a full vote, but only past the threshold it was tested at. U (unproven) and
//     H (held, never tested) cast small votes. X (tested, no edge) casts none and is shown only.
//   - Confidence follows the evidence: HIGH = a V input fires and nothing weighted disagrees; MEDIUM = a V input fires with some disagreement;
//     LOW = no V input fires and the small votes add up past a band (half size). Otherwise FLAT. An asset with no V input can never be above LOW.
//   - Exit: the hold each V rule was tested at (FX 2y shock 3 sessions; dollar -> metals and rates -> energy 20), LOW calls 5, plus a 2.5-sigma stop.
//     swing-monitor-test3 (2005-19): exiting on a weakening daily bias did not beat the fixed hold, so the daily re-read is LIFECYCLE INFORMATION
//     (confirmed / strengthening / weakening / reversed) and a shadow exit flag, not the exit.
//
// v2 (owner 2026-12-06, "fix them all; they are just using the same 4 pieces of data"):
//   - UP TO NOW: official 2y yields publish a day late, so each currency's missing days are nowcast from its bond future (OANDA D1 bars, a beta fitted
//     on the overlap; flagged as estimates). The replay used same-day yields, so this brings live back in line with how the rules were tested.
//   - MORE DATA, SMALL VOTES: currency strength (1d shown, 5d small vote), risk-off (VIX 5d x safe-haven beta), VIX term structure, VXN, US data
//     surprises, dollar and US 2y moves for indices and energy; COT shown only (cot-crowding-programme P9/P10: COT added nothing out of sample).
//   - ONE BET, ONE BUDGET: calls whose positions move together (60-day correlation >= 0.5) form a group that shares one risk budget, and the whole
//     book has a cap, as a hedge fund would size it. Each call shows risk % of equity; notional follows from the stop.
//   - EVENT RISK (shown only): high-impact releases for the call's currencies in the next 24 hours. FOR / AGAINST: one plain sentence per market.
//   - INDICES are watch-only: no validated input, and their LOW calls lost in replay. They stay in the forward record (risk 0) to build evidence.
//
// v3 (owner 2026-12-12, after commodity-rules-heldout was reopened (DESIGN) and swing-engine-gap-test-VIX20-h40 reopened (FRAGILE)):
//   - The commodity rules (dollar 20d -> metals, US 2y 3-month -> energy) are SHADOW ONLY: shown, marked when past their tested threshold, no vote.
//     Grades: 'S' (shadow: passed a held-out test that is now reopened) for platinum's dollar rule and the 2y rule on Brent/natgas; 'I' (in-sample
//     only) where the market was in the rule's fit set: the dollar rule on gold and silver, the 2y rule on WTI and copper. Metals and energy therefore have no voting validated input and are never above LOW.
//   - Everything else is v2 unchanged. v2 stays reproducible: coreStore(inputs, { version: 'core-swingbook-2' }) gives v2's numbers exactly
//     (swingBook.test.mjs pins it). Stored snapshots and index rows carry the version that made them; trades opened under v3 carry it too.
//
// SHADOW: a forward record starts with the first midnight snapshot (server.js keeps it). Pure: no fetch, no clock (now and today are passed in).
// Tested in js/core/swingBook.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'swing-book', VERSION = 'core-swingbook-3';
/** Every version this module can reproduce (oldest first). The live build uses VERSION. */
export const VERSIONS = ['core-swingbook-2', 'core-swingbook-3'];
const V2 = 'core-swingbook-2';

/** The universe. sym = the OANDA instrument; cls drives the input set. */
export const ASSETS = [
  ...['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD', 'GBPJPY', 'GBPCHF',
    'GBPAUD', 'GBPCAD', 'GBPNZD', 'AUDJPY', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDJPY', 'NZDCAD', 'NZDCHF', 'CADJPY', 'CADCHF', 'CHFJPY']
    .map(p => ({ asset: p, label: `${p.slice(0, 3)}/${p.slice(3)}`, cls: 'FX', sym: `${p.slice(0, 3)}_${p.slice(3)}` })),
  { asset: 'US500', label: 'S&P 500', cls: 'IDX', sym: 'SPX500_USD' }, { asset: 'NAS100', label: 'Nasdaq 100', cls: 'IDX', sym: 'NAS100_USD' },
  { asset: 'US30', label: 'Dow 30', cls: 'IDX', sym: 'US30_USD' }, { asset: 'US2000', label: 'Russell 2000', cls: 'IDX', sym: 'US2000_USD' },
  { asset: 'DE40', label: 'DAX 40', cls: 'IDX', sym: 'DE30_EUR' }, { asset: 'UK100', label: 'FTSE 100', cls: 'IDX', sym: 'UK100_GBP' },
  { asset: 'JP225', label: 'Nikkei 225', cls: 'IDX', sym: 'JP225_USD' },
  { asset: 'XAUUSD', label: 'Gold', cls: 'METAL', sym: 'XAU_USD' }, { asset: 'XAGUSD', label: 'Silver', cls: 'METAL', sym: 'XAG_USD' },
  { asset: 'XPTUSD', label: 'Platinum', cls: 'METAL', sym: 'XPT_USD' },
  { asset: 'WTI', label: 'WTI crude', cls: 'ENERGY', sym: 'WTICO_USD' }, { asset: 'BRENT', label: 'Brent crude', cls: 'ENERGY', sym: 'BCO_USD' },
  { asset: 'NATGAS', label: 'Natural gas', cls: 'ENERGY', sym: 'NATGAS_USD' }, { asset: 'COPPER', label: 'Copper', cls: 'ENERGY', sym: 'XCU_USD' },
];
/** ICE dollar index weights (log DXY = sum w * log pair); the six legs are fetched as bars too. */
export const DXY_W = { EUR_USD: -0.576, USD_JPY: 0.136, GBP_USD: -0.119, USD_CAD: 0.091, USD_SEK: 0.042, USD_CHF: 0.036 };
/** The 2y yields with tested history (macro-input-horizon-map): the shock rule runs on pairs of these. */
export const Y2_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'];
/** Bond futures (OANDA) that nowcast each 2y yield's unpublished days. CAD and AUD have no OANDA bond: the US 2y note stands in (beta and fit shown). */
export const Y2_PROXY = { USD: 'USB02Y_USD', EUR: 'DE10YB_EUR', GBP: 'UK10YB_GBP', JPY: 'JP10YB_JPY', CAD: 'USB02Y_USD', AUD: 'USB02Y_USD' };
/** Safe-haven beta for the risk-off input (+ = gains when VIX jumps). */
export const HAVEN = { JPY: 1, CHF: 1, USD: 0.5, EUR: 0, GBP: -0.25, CAD: -0.5, AUD: -1, NZD: -1 };
/** COT market per asset (core cot dataset). */
export const COT_KEY = { XAUUSD: 'GOLD', US500: 'ES', NAS100: 'NQ', US30: 'YM', US2000: 'RTY' };
/** Currencies whose releases move each non-FX asset (event risk). */
const EVENT_CCYS = { METAL: ['USD'], ENERGY: ['USD'], DE40: ['EUR', 'USD'], UK100: ['GBP', 'USD'], JP225: ['JPY', 'USD'], IDX: ['USD'] };
const CTRY = { US: 'USD', EU: 'EUR', EZ: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', DE: 'EUR', FR: 'EUR', IT: 'EUR' };

export const QUALITY = [
  { id: 'bars', what: 'each asset has a daily bar within 5 days of the snapshot', warn: 'older or missing (the asset reads FLAT on thin data)' },
  { id: 'future', what: 'no input dated on or after the snapshot date (point in time at London midnight)', fail: 'dated on or after it' },
];
export const EVIDENCE_V2 = Object.freeze({ V: 'validated out of sample', U: 'unproven / underpowered', H: 'held, not tested', X: 'tested: no edge (shown only)' });
export const EVIDENCE = { ...EVIDENCE_V2, S: 'shadow: passed a held-out test that is reopened (shown, no vote)', I: 'in-sample only: this market was in the fit set (shown, no vote)' };
export const RULES = {
  wU: 0.25, wH: 0.15,     // small votes (owner 2026-12-06): push = w * clip(z / 2, -1, 1)
  wSlow: 0.25,            // the FX slow layers (swing-bias pair score, a U/H composite): push = wSlow * clip(score / 1, -1, 1)
  callV: 0.5,             // |S| to call when a V input fires (a lone V vote is 1.0)
  callLow: 0.35,          // |S| to call on small votes only (LOW confidence)
  agree: 0.1,             // the opposing small-vote total under which a V call is HIGH
  size: { HIGH: 1, MEDIUM: 0.75, LOW: 0.5 },
  holdLow: 5, stopK: 2.5, riskPct: 0.5, zMinObs: 60, zMaxObs: 250,
  move: 0.1,              // |change in S| that counts as strengthening / weakening
  shockK: 1.5,            // intraday review: a move against of 1.5 daily sigma since entry/midnight is a Clock B shock (shadow exit flag)
  corr: 0.5, corrWin: 60, // calls whose daily position moves correlate >= 0.5 over 60 days are one bet
  groupRiskPct: 1.0,      // one bet's total risk (% of equity), split across its calls
  bookRiskPct: 3.0,       // the whole book's risk cap
  nowcastMinR2: 0.2, nowcastMinObs: 60, nowcastMaxDays: 5,
  eventHours: 24,         // event risk window after the snapshot
};

const fin = Number.isFinite;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const clip = (v, a = 1) => Math.max(-a, Math.min(a, v));
const sd = xs => { const m = xs.reduce((s, x) => s + x, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); };

/** Points dated before `today` (London date), ascending, finite. */
export function before(points, today) {
  return (points ?? []).filter(p => p && fin(Number(p.value)) && String(p.date) < today).map(p => ({ date: String(p.date).slice(0, 10), value: Number(p.value) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
/** w-observation change series of `vals`, and the latest change as a z against the previous changes' sd (>= zMinObs, <= zMaxObs; current excluded). */
export function changeZ(vals, w) {
  const ch = []; for (let i = w; i < vals.length; i++) ch.push(vals[i] - vals[i - w]);
  if (ch.length < RULES.zMinObs + 1) return { value: ch.at(-1) ?? null, z: null, n: ch.length };
  const hist = ch.slice(Math.max(0, ch.length - 1 - RULES.zMaxObs), -1), s = sd(hist);
  return { value: ch.at(-1), z: s > 0 ? ch.at(-1) / s : null, n: hist.length };
}
/** Completed daily closes (ascending) dated before today. bars: [{date, c, complete?}] */
const closes = (bars, today) => (bars ?? []).filter(b => b && fin(Number(b.c)) && Number(b.c) > 0 && b.complete !== false && String(b.date) < today)
  .sort((a, b) => (a.date < b.date ? -1 : 1));
/** 20-day sd of daily log moves, % (the stop ruler). */
function sigmaPct(cl) { if (cl.length < 21) return null; const r = []; for (let i = cl.length - 20; i < cl.length; i++) r.push(Math.log(cl[i].c / cl[i - 1].c)); return sd(r) * 100; }
function logChangeZ(cl, w) { return changeZ(cl.map(b => Math.log(b.c)), w); }

/**
 * Nowcast a 2y yield's unpublished days from a bond future's daily closes. Fits dy = beta * dlnP (no intercept) on the last <= 250 days where both
 * have a value on consecutive official dates; when the fit holds (R2 >= nowcastMinR2, n >= nowcastMinObs), adds an estimated point for each proxy bar
 * dated after the last official point and before today (at most nowcastMaxDays). Returns { points, est: [{date, value}], beta, r2, n, why }.
 */
export function nowcastY2(points, proxyBars, today) {
  const off = before(points, today), px = new Map(closes(proxyBars, today).map(b => [b.date, Math.log(b.c)]));
  const out = { points: off, est: [], beta: null, r2: null, n: 0, why: null };
  if (!off.length) { out.why = 'no official points'; return out; }
  if (!px.size) { out.why = 'no bond-future bars'; return out; }
  const xs = [], ys = [];
  for (let i = Math.max(1, off.length - 250); i < off.length; i++) { const a = off[i - 1], b = off[i];
    if (px.has(a.date) && px.has(b.date)) { xs.push(px.get(b.date) - px.get(a.date)); ys.push(b.value - a.value); } }
  out.n = xs.length;
  if (xs.length < RULES.nowcastMinObs) { out.why = `only ${xs.length} overlapping days`; return out; }
  const sxy = xs.reduce((s, x, i) => s + x * ys[i], 0), sxx = xs.reduce((s, x) => s + x * x, 0), syy = ys.reduce((s, y) => s + y * y, 0);
  const beta = sxx > 0 ? sxy / sxx : null, r2 = beta != null && syy > 0 ? (beta * sxy) / syy : null;
  out.beta = r3(beta); out.r2 = r2 != null ? Math.round(r2 * 100) / 100 : null;
  if (beta == null || r2 == null || r2 < RULES.nowcastMinR2) { out.why = `fit too weak (R2 ${out.r2})`; return out; }
  const last = off.at(-1);
  if (!px.has(last.date)) {      // a proxy that stopped (OANDA's bond CFDs printed nothing after 2026-12-04) is named as such; the official points stand alone either way
    const lastPx = [...px.keys()].sort().at(-1);
    out.why = lastPx < last.date ? `bond-future proxy has no bar after ${lastPx} (official to ${last.date}): official points only, no nowcast` : `no bond-future bar on ${last.date}`;
    return out;
  }
  const after = [...px.keys()].filter(d => d > last.date).sort().slice(0, RULES.nowcastMaxDays);
  out.est = after.map(d => ({ date: d, value: last.value + beta * (px.get(d) - px.get(last.date)), est: true }));
  out.points = [...off, ...out.est];
  return out;
}

/** Log strength index per currency (mean of its pairs' signed log closes) on dates all its pairs share. pairs: the 28 FX syms. */
export function strengthIndex(bars, today) {
  const ccys = Object.keys(HAVEN), idx = {};
  const pairSyms = Object.keys(bars).filter(s => /^[A-Z]{3}_[A-Z]{3}$/.test(s) && ccys.includes(s.slice(0, 3)) && ccys.includes(s.slice(4)));
  const cl = Object.fromEntries(pairSyms.map(s => [s, new Map(closes(bars[s], today).map(b => [b.date, Math.log(b.c)]))]));
  for (const c of ccys) {
    const legs = pairSyms.filter(s => s.slice(0, 3) === c || s.slice(4) === c).map(s => ({ m: cl[s], sign: s.slice(0, 3) === c ? 1 : -1 }));
    if (legs.length < 5) continue;
    const dates = [...legs[0].m.keys()].filter(d => legs.every(l => l.m.has(d))).sort();
    idx[c] = new Map(dates.map(d => [d, legs.reduce((s, l) => s + l.sign * l.m.get(d), 0) / legs.length]));
  }
  return idx;
}
/** w-day change in (strength base - strength quote), z on its own history. */
function strengthZ(idx, base, quote, w) {
  const b = idx?.[base], q = idx?.[quote]; if (!b || !q) return { z: null, asOf: null };
  const dates = [...b.keys()].filter(d => q.has(d)).sort(), r = changeZ(dates.map(d => b.get(d) - q.get(d)), w);
  return { z: r.z, asOf: dates.at(-1) ?? null };
}
/** VIX / VIX3M ratio level, z against its own last <= 250 days (above 1 = backwardation, stress). */
function termZ(vix, vix3m, today) {
  const a = new Map(before(vix, today).map(p => [p.date, p.value])), b = before(vix3m, today).filter(p => a.has(p.date) && p.value > 0);
  const r = b.map(p => a.get(p.date) / p.value); if (r.length < RULES.zMinObs + 1) return { z: null, asOf: b.at(-1)?.date ?? null, ratio: r.at(-1) ?? null };
  const h = r.slice(Math.max(0, r.length - 1 - RULES.zMaxObs), -1), m = h.reduce((s, x) => s + x, 0) / h.length, s = sd(h);
  return { z: s > 0 ? (r.at(-1) - m) / s : null, asOf: b.at(-1).date, ratio: r.at(-1) };
}

/** The 2y gap shock per FX pair: per-currency own-index changes (the tested rule: gap0 - gap_w = chg_w(base) - chg_w(quote)), z on its own history. */
export function gapShock(y2, base, quote, today, w) {
  const b = before(y2?.[base], today), q = before(y2?.[quote], today);
  if (b.length < w + 70 || q.length < w + 70) return { value: null, z: null, asOf: null };
  const chg = arr => { const m = new Map(); for (let i = w; i < arr.length; i++) m.set(arr[i].date, arr[i].value - arr[i - w].value); return m; };
  const cb = chg(b), cq = chg(q), dates = [...new Set([...cb.keys(), ...cq.keys()])].sort();
  const series = []; let lb = null, lq = null;
  for (const d of dates) { if (cb.has(d)) lb = cb.get(d); if (cq.has(d)) lq = cq.get(d); if (lb != null && lq != null) series.push(lb - lq); }
  const z = (() => { if (series.length < RULES.zMinObs + 1) return null; const h = series.slice(Math.max(0, series.length - 1 - RULES.zMaxObs), -1), s = sd(h); return s > 0 ? series.at(-1) / s : null; })();
  return { value: series.at(-1) ?? null, z, asOf: [b.at(-1).date, q.at(-1).date].sort()[0] };
}

/** The inputs per class. Each returns { key, label, clock, evidence, z, side (+1 with / -1 against), q (V threshold), hold (V), asOf, note }. */
function inputsFor(a, ctx) {
  const { today, y2, series, bars, dxy, swingBias, strength, cot, surprise } = ctx, cl = closes(bars[a.sym], today), out = [];
  const mom = (w, label, ev) => { const r = logChangeZ(cl, w); out.push({ key: `mom${w}`, label, clock: 'daily', evidence: ev, z: r.z, side: 1, asOf: cl.at(-1)?.date ?? null }); };
  const ser = (key, w, label, ev, side, extra = {}) => { const p = before(series?.[key], today), r = changeZ(p.map(x => x.value), w);
    out.push({ key: `${key}${w}`, label, clock: 'daily', evidence: ev, z: r.z, side, asOf: p.at(-1)?.date ?? null, ...extra }); };
  const dxyIn = (w, ev, note) => out.push({ key: `dxy${w}`, label: `Dollar index, ${w}-day change`, clock: 'daily', evidence: ev, z: dxy[w]?.z ?? null, side: -1, asOf: dxy[w]?.asOf ?? null, note });
  const usData = (side, ev) => { const u = surprise?.USD; out.push({ key: 'usData', label: 'US data surprises (60-day half-life)', clock: 'weekly', evidence: ev, z: fin(u?.score) ? u.score * 2 : null, side,
    asOf: u?.lastPrint ? String(u.lastPrint).slice(0, 10) : null, note: fin(u?.score) ? `surprise score ${u.score > 0 ? '+' : ''}${u.score}` : 'not held' }); };
  const cotIn = k => { const m = cot?.[k]; if (!m) return; out.push({ key: 'cot', label: `COT positioning (${m.trader ?? 'speculators'})`, clock: 'weekly', evidence: 'X', z: fin(m.z) ? m.z : null, side: 1,
    asOf: m.reportDate ?? null, note: `net ${m.netPctOI}% of OI, percentile ${m.pct ?? '-'}; shown only (cot-crowding-programme: no out-of-sample gain)` }); };
  if (a.cls === 'FX') {
    const base = a.asset.slice(0, 3), quote = a.asset.slice(3), p = swingBias?.data?.pairs?.[a.asset];
    out.push({ key: 'slow', label: 'Macro, value, carry, policy gap, surprises (swing-bias layers)', clock: 'monthly / weekly', evidence: 'U', slowScore: fin(p?.score) ? p.score : null,
      z: null, side: 1, asOf: swingBias?.asOf ?? null, note: p ? `${p.read}; COT crowd: ${p.decision?.crowd ?? 'not extreme'}` : 'swing-bias not held' });
    if (Y2_CCYS.includes(base) && Y2_CCYS.includes(quote)) {
      const s5 = gapShock(y2, base, quote, today, 5), s1 = gapShock(y2, base, quote, today, 1);
      const est = [base, quote].filter(c => ctx.nowcast?.[c]?.est?.length).map(c => `${c} to ${ctx.nowcast[c].est.at(-1).date}`);
      out.push({ key: 'gapShock5', label: '2y yield-gap shock, 5 days', clock: 'daily', evidence: 'V', q: 1.5, hold: 3, z: s5.z, side: 1, asOf: s5.asOf,
        note: `macro-input-horizon-map-confirm: +0.085 sigma a trade 2005-15, hold 3 days${est.length ? `; latest days estimated from bond futures (${est.join(', ')})` : ''}` });
      out.push({ key: 'gapShock1', label: '2y yield-gap move, 1 day', clock: 'daily', evidence: 'X', z: s1.z, side: 1, asOf: s1.asOf, note: 'about 0 at 1-5 days' });
    }
    const st1 = strengthZ(strength, base, quote, 1), st5 = strengthZ(strength, base, quote, 5);
    out.push({ key: 'str1', label: 'Currency strength, last session', clock: 'up to midnight', evidence: 'X', z: st1.z, side: 1, asOf: st1.asOf, note: 'hold-day-one-confirm: 1-5 day follow-through NULL' });
    out.push({ key: 'str5', label: 'Currency strength, 5 days', clock: 'daily', evidence: 'H', z: st5.z, side: 1, asOf: st5.asOf });
    const hb = (HAVEN[base] ?? 0) - (HAVEN[quote] ?? 0);
    if (hb) { const p = before(series?.vix, today), r = changeZ(p.map(x => x.value), 5);
      out.push({ key: 'riskOff', label: 'Risk-off: VIX 5-day change x safe-haven gap', clock: 'daily', evidence: 'U', z: fin(r.z) ? r.z * Math.sign(hb) * Math.min(1, Math.abs(hb)) : null, side: 1,
        asOf: p.at(-1)?.date ?? null, note: 'daily-driver-horizon-map: VIX 5-day rise -> risk-off over 5 days (CONTEXT)' }); }
    mom(21, '1-month price trend', 'X');
  } else if (a.cls === 'METAL') {
    // Held out on platinum only; gold and silver were the fit set (cross-asset-swing-test, CONTEXT). v2 keeps its frozen full vote (wording from the
    // 2026-12-12 validation); v3 (owner 2026-12-12) makes it shadow only: S on platinum, I (in-sample) on gold and silver.
    const heldOut = a.asset === 'XPTUSD';
    if (ctx.version !== V2) {   // v3: shadow only (S on platinum, I on gold/silver: their fit set), no vote
      out.push({ key: 'dxy20', label: 'Dollar index, 20-day change', clock: 'daily', evidence: heldOut ? 'S' : 'I', q: 1.5, hold: 20, z: dxy[20]?.z ?? null, side: -1, asOf: dxy[20]?.asOf ?? null,
        note: heldOut ? 'commodity-rules-heldout: +0.24 on platinum 2005-19 held out; reopened 2026-12-12 (DESIGN): shadow, no vote'
          : `in-sample only: ${a.label.toLowerCase()} was in the fit set of commodity-rules-heldout (cross-asset-swing-test: CONTEXT); the held-out pass was on platinum and is reopened: shown, no vote` });
    } else
    out.push({ key: 'dxy20', label: 'Dollar index, 20-day change', clock: 'daily', evidence: 'V', q: 1.5, hold: 20, z: dxy[20]?.z ?? null, side: -1, asOf: dxy[20]?.asOf ?? null,
      validatedOn: 'XPTUSD', ...(heldOut ? {} : { inSampleHere: true }),
      note: heldOut ? 'commodity-rules-heldout: +0.24 on platinum 2005-19, held out (fitted on gold/silver)'
        : `commodity-rules-heldout passed this on platinum only (reopened by a code audit 2026-12-12, not settled); ${a.label.toLowerCase()} was in the fit set (in-sample, cross-asset-swing-test: CONTEXT)` });
    ser('tips', 20, 'US 10y real yield, 20-day change', 'U', -1);
    ser('us2y', 5, 'US 2y yield, 5-day change', 'H', -1);
    if (a.asset === 'XAUUSD') ser('vix', 5, 'VIX, 5-day change (haven demand)', 'H', 1);
    usData(-1, 'H');
    mom(63, '3-month price trend', 'U');
    cotIn(COT_KEY[a.asset]);
  } else if (a.cls === 'ENERGY') {
    // v3: shadow only. Held out on Brent and natgas (S); WTI and copper were its fit set (I, in-sample), the same split as the dollar rule on metals.
    if (ctx.version !== V2) { const ho = a.asset === 'BRENT' || a.asset === 'NATGAS';
      ser('us2y', 63, 'US 2y yield, 3-month change', ho ? 'S' : 'I', -1, { q: 1.5, hold: 20, note: ho ? 'commodity-rules-heldout: +0.22 on Brent/natgas 2005-19 held out; reopened 2026-12-12 (DESIGN): shadow, no vote'
        : `in-sample only: ${a.label.toLowerCase()} was in the fit set of commodity-rules-heldout; the held-out pass was on Brent/natgas and is reopened: shown, no vote` }); }
    else ser('us2y', 63, 'US 2y yield, 3-month change', 'V', -1, { q: 1.5, hold: 20, note: 'commodity-rules-heldout: +0.22 on Brent/natgas 2005-19' });
    ser('bei', 5, '10y breakevens, 5-day change', 'U', 1);
    dxyIn(20, 'H', 'the dollar rule was tested on metals, not energy');
    usData(1, 'H');
    mom(21, '1-month price trend', 'U');
  } else if (a.cls === 'IDX') {
    mom(21, '1-month price trend', 'U');
    mom(1, 'Last session move', 'X');
    ser('hy', 20, 'High-yield spread, 20-day change', 'U', -1);
    ser('tips', 20, 'US 10y real yield, 20-day change', a.asset === 'NAS100' ? 'U' : 'H', -1);
    ser('us2y', 5, 'US 2y yield, 5-day change', 'H', -1);
    ser('vix', 5, 'VIX, 5-day change', 'U', -1, { note: 'daily-driver-horizon-map: VIX 5-day rise -> risk-off over 5 days (CONTEXT)' });
    if (a.asset === 'NAS100') ser('vxn', 5, 'VXN (Nasdaq vol), 5-day change', 'H', -1);
    const t = termZ(series?.vix, series?.vix3m, today);
    out.push({ key: 'vixTerm', label: 'VIX term structure (VIX / VIX3M)', clock: 'daily', evidence: 'H', z: t.z, side: -1, asOf: t.asOf, note: fin(t.ratio) ? `ratio ${t.ratio.toFixed(3)}${t.ratio > 1 ? ' (backwardation: stress)' : ' (contango)'}` : null });
    dxyIn(5, 'H');
    usData(1, 'H');
    cotIn(COT_KEY[a.asset]);
  }
  return { list: out, cl };
}

/** One plain sentence: what argues for the call (or the lean when flat) and what against, strongest first. */
function forAgainst(list, dir) {
  if (!dir) return null;
  const lab = i => `${i.label.replace(/ \(.*\)$/, '')}${i.firing ? ' (fired)' : ''}`;
  const voting = list.filter(i => i.push), f = voting.filter(i => Math.sign(i.push) === dir).sort((x, y) => Math.abs(y.push) - Math.abs(x.push));
  const g = voting.filter(i => Math.sign(i.push) === -dir).sort((x, y) => Math.abs(y.push) - Math.abs(x.push));
  return `For: ${f.length ? f.slice(0, 3).map(lab).join(', ') : 'nothing weighted'}. Against: ${g.length ? g.slice(0, 3).map(lab).join(', ') : 'nothing weighted'}.`;
}

/** High-impact events for these currencies in [now, now + eventHours]. */
function eventsFor(ccys, events, now) {
  const end = now + RULES.eventHours * 36e5;
  return (events ?? []).filter(e => e && String(e.impact).toLowerCase() === 'high' && fin(e.ms) && e.ms >= now && e.ms <= end && ccys.includes(CTRY[e.country] ?? e.country))
    .sort((x, y) => x.ms - y.ms).map(e => ({ ccy: CTRY[e.country] ?? e.country, event: e.event, at: new Date(e.ms).toISOString() }));
}

/** Decide one asset. */
export function decideAsset(a, ctx) {
  const { list, cl } = inputsFor(a, ctx);
  let S = 0, vPush = 0, oppSmall = 0; const fired = [];
  for (const i of list) {
    i.firing = false; i.push = 0;
    if (i.key === 'slow') { if (fin(i.slowScore)) i.push = RULES.wSlow * clip(i.slowScore / 1); }
    else if (!fin(i.z)) i.push = 0;
    else if (i.evidence === 'V') { if (Math.abs(i.z) >= i.q) { i.firing = true; i.push = i.side * Math.sign(i.z); fired.push(i); } }
    else if (i.evidence === 'U') i.push = RULES.wU * i.side * clip(i.z / 2);
    else if (i.evidence === 'H') i.push = RULES.wH * i.side * clip(i.z / 2);
    else if (i.evidence === 'S' || i.evidence === 'I') i.shadowFiring = Math.abs(i.z) >= i.q;   // v3: no vote; past its tested threshold is shown
    S += i.push; if (i.firing) vPush += i.push;
  }
  for (const i of list) if (!i.firing && i.push && fin(vPush) && vPush !== 0 && Math.sign(i.push) !== Math.sign(vPush)) oppSmall += Math.abs(i.push);
  let call = 'FLAT', confidence = null, hold = null, why;
  const sig = sigmaPct(cl);
  const vFor = fired.filter(i => Math.sign(i.push) === Math.sign(vPush));
  if (!fin(sig)) why = 'no recent price bars: no call';
  else if (fired.length && vPush !== 0 && Math.sign(S) === Math.sign(vPush) && Math.abs(S) >= RULES.callV) {
    call = S > 0 ? 'LONG' : 'SHORT'; confidence = oppSmall < RULES.agree ? 'HIGH' : 'MEDIUM'; hold = Math.max(...vFor.map(i => i.hold));
    why = `${vFor.map(i => i.label).join(' + ')} fired (${vFor.every(i => i.validatedOn === 'XPTUSD') ? `passed on platinum only (commodity-rules-heldout, reopened by a code audit 2026-12-12, not settled)${vFor.every(i => i.inSampleHere) ? '; in-sample for this market' : ''}` : 'validated'})${oppSmall >= RULES.agree ? '; some slower inputs disagree' : '; nothing weighted disagrees'}`;
  } else if (fired.length && vPush !== 0) {
    why = 'a validated input fired but the other inputs outvote it: no trade (conflict)';
  } else if (Math.abs(S) >= RULES.callLow) {
    call = S > 0 ? 'LONG' : 'SHORT'; confidence = 'LOW'; hold = RULES.holdLow;
    const top = list.filter(i => i.push && Math.sign(i.push) === Math.sign(S)).sort((x, y) => Math.abs(y.push) - Math.abs(x.push)).slice(0, 2).map(i => i.label);
    why = `no validated input firing; unproven inputs lean ${call.toLowerCase()} (${top.join(', ')}): half size`;
  } else why = fired.length ? 'validated inputs cancel out' : 'no validated input firing and the small votes are mixed';
  const shadowed = list.filter(i => i.shadowFiring);
  if (shadowed.length) why += `; shadow only, no vote: ${shadowed.map(i => `${i.label} past its tested threshold (${i.side * Math.sign(i.z) > 0 ? 'long' : 'short'} side)`).join(', ')}`;
  const stopPct = fin(sig) ? RULES.stopK * sig : null, size = confidence ? RULES.size[confidence] : null;
  const watchOnly = a.cls === 'IDX';
  const ccys = a.cls === 'FX' ? [a.asset.slice(0, 3), a.asset.slice(3)] : (EVENT_CCYS[a.asset] ?? EVENT_CCYS[a.cls] ?? ['USD']);
  const eventRisk = eventsFor(ccys, ctx.events, ctx.now);
  const dir = call === 'LONG' ? 1 : call === 'SHORT' ? -1 : Math.sign(S);
  return { asset: a.asset, label: a.label, cls: a.cls, sym: a.sym, call, confidence, score: r3(S), hold, size, why, watchOnly,
    forAgainst: forAgainst(list, dir), eventRisk,
    lastClose: cl.at(-1)?.c ?? null, lastDate: cl.at(-1)?.date ?? null, sigmaDailyPct: r3(sig), stopPct: r3(stopPct),
    riskPct: confidence && !watchOnly ? r3(RULES.riskPct * size) : 0, group: null,
    notionalPctOfEquity: confidence && stopPct && !watchOnly ? r2(RULES.riskPct / stopPct * 100 * size) : null,
    inputs: list.map(i => ({ key: i.key, label: i.label, clock: i.clock, evidence: i.evidence, z: r2(i.z), slowScore: r3(i.slowScore), firing: i.firing,
      threshold: i.q ?? null, hold: i.hold ?? null, side: i.side === -1 ? 'against' : 'with', push: r3(i.push), asOf: i.asOf ?? null, note: i.note ?? null,
      ...(i.shadowFiring != null ? { shadowFiring: i.shadowFiring } : {}) })) };
}

/**
 * One bet, one budget. Calls (not watch-only) are grouped when their daily position moves (side x log return) correlate >= RULES.corr over the last
 * RULES.corrWin shared days (greedy, in ranking order: a call joins the first group whose leader it correlates with). Each group's risk is capped at
 * groupRiskPct, split pro rata; then the whole book at bookRiskPct. Sets riskPct, notionalPctOfEquity and group on each call; returns the groups.
 */
export function groupRisk(calls, bars, today) {
  const ret = a => { const cl = closes(bars[a.sym], today), m = new Map(); const s = a.call === 'LONG' ? 1 : -1;
    for (let i = 1; i < cl.length; i++) m.set(cl[i].date, s * Math.log(cl[i].c / cl[i - 1].c)); return m; };
  const corr = (x, y) => { const d = [...x.keys()].filter(k => y.has(k)).sort().slice(-RULES.corrWin); if (d.length < 30) return 0;
    const a = d.map(k => x.get(k)), b = d.map(k => y.get(k)), ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
    return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0; };
  const groups = [], R = new Map(calls.map(a => [a.asset, ret(a)]));
  for (const a of calls) {
    const g = groups.find(x => corr(R.get(x.leader.asset), R.get(a.asset)) >= RULES.corr);
    if (g) { g.members.push(a); g.corrs.push(r2(corr(R.get(g.leader.asset), R.get(a.asset)))); } else groups.push({ leader: a, members: [a], corrs: [1] });
  }
  for (const g of groups) { const want = g.members.reduce((s, a) => s + a.riskPct, 0), k = want > RULES.groupRiskPct ? RULES.groupRiskPct / want : 1;
    for (const a of g.members) a.riskPct = a.riskPct * k; }
  const total = calls.reduce((s, a) => s + a.riskPct, 0), kb = total > RULES.bookRiskPct ? RULES.bookRiskPct / total : 1;
  const out = groups.map((g, i) => ({ id: i + 1, leader: g.leader.asset, members: g.members.map(a => a.asset), corrToLeader: g.corrs,
    riskPct: r3(g.members.reduce((s, a) => s + a.riskPct * kb, 0)), label: g.members.length > 1 ? `${g.leader.label} ${g.leader.call.toLowerCase()} and ${g.members.length - 1} more: one bet` : `${g.leader.label}: on its own` }));
  groups.forEach((g, i) => { for (const a of g.members) { a.riskPct = r3(a.riskPct * kb); a.group = i + 1; a.groupLabel = out[i].label;
    a.notionalPctOfEquity = a.stopPct ? r2(a.riskPct / a.stopPct * 100) : null; } });
  return out;
}

/** Lifecycle against yesterday's snapshot: new / confirmed / strengthening / weakening / faded / reversed (information; the exit stays the fixed hold). */
export function lifecycle(cur, prev) {
  if (!prev || prev.call === 'FLAT') return cur.call === 'FLAT' ? 'flat' : 'new';
  if (cur.call === 'FLAT') return 'faded';
  if (cur.call !== prev.call) return 'reversed';
  const d = Math.abs(cur.score) - Math.abs(prev.score);
  return d >= RULES.move ? 'strengthening' : d <= -RULES.move ? 'weakening' : 'confirmed';
}

/** The DXY 20-day log change from the six legs' closes (aligned on dates every leg has), z on its own history. */
export function dxyChange(bars, today, w = 20) {
  const legs = Object.keys(DXY_W).map(s => new Map(closes(bars[s], today).map(b => [b.date, Math.log(b.c)])));
  const dates = [...legs[0].keys()].filter(d => legs.every(m => m.has(d))).sort();
  const vals = dates.map(d => Object.keys(DXY_W).reduce((s, k, j) => s + DXY_W[k] * legs[j].get(d), 0));
  const r = changeZ(vals, w);
  return { z: r.z, value: r.value, asOf: dates.at(-1) ?? null };
}

/**
 * The midnight book. inputs = { swingBias (envelope), y2 ({CCY: points}), bars ({SYM: [{date, o, h, l, c, complete}]}; also the Y2_PROXY bond futures),
 * series ({us2y, bei, tips, hy, vix, vix3m, vxn}: points), cot (core cot data.markets), surprise (core surprise-z data.ccys), events (core
 * event-calendar data.events), prev (yesterday's snapshot data or null) }. today = the London date of the snapshot (YYYY-MM-DD); only data dated
 * before it is used (events: those after `now`, for the event-risk flag only).
 */
export function coreStore(inputs = {}, { now = Date.now(), today, version = VERSION } = {}) {
  if (!VERSIONS.includes(version)) throw new Error(`swing book: unknown version ${version} (have ${VERSIONS.join(', ')})`);
  const bars = inputs.bars ?? {}, nowcast = {}, y2 = {};
  for (const [c, pts] of Object.entries(inputs.y2 ?? {})) { const n = Y2_PROXY[c] ? nowcastY2(pts, bars[Y2_PROXY[c]], today) : { points: before(pts, today), est: [] }; nowcast[c] = n; y2[c] = n.points; }
  const ctx = { version, today, now, y2, nowcast, series: inputs.series ?? {}, bars, swingBias: inputs.swingBias ?? null, dxy: { 5: dxyChange(bars, today, 5), 20: dxyChange(bars, today, 20) },
    strength: strengthIndex(bars, today), cot: inputs.cot ?? null, surprise: inputs.surprise ?? null, events: inputs.events ?? [] };
  const prev = inputs.prev?.assets ?? {}, qItems = {}, assets = {};
  for (const a of ASSETS) {
    const d = decideAsset(a, ctx);
    d.lifecycle = lifecycle(d, prev[a.asset]); d.prevCall = prev[a.asset]?.call ?? null; d.prevScore = prev[a.asset]?.score ?? null;
    assets[a.asset] = d;
    const stale = d.lastDate == null ? 'no price bars' : (Date.parse(today) - Date.parse(d.lastDate)) / 864e5 > 5 ? `last bar ${d.lastDate}` : null;
    qItems[`asset:${a.asset}`] = Q.item([Q.rule('bars', !stale, 'warn', stale ?? 'ok'),
      Q.rule('future', d.inputs.every(i => !i.asOf || String(i.asOf).slice(0, 10) <= today), 'fail', 'an input is dated on or after the snapshot date')]);
  }
  const confRank = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const ranked = Object.values(assets).filter(x => x.call !== 'FLAT').sort((x, y) => (x.watchOnly - y.watchOnly) || confRank[y.confidence] - confRank[x.confidence] || Math.abs(y.score) - Math.abs(x.score));
  const groups = groupRisk(ranked.filter(x => !x.watchOnly), bars, today);
  const ranking = ranked.map((x, i) => ({ rank: i + 1, asset: x.asset, label: x.label, cls: x.cls, call: x.call, confidence: x.confidence, score: x.score, hold: x.hold, why: x.why,
    watchOnly: x.watchOnly, riskPct: x.riskPct, group: x.group, events: x.eventRisk.length }));
  const y2Info = Object.fromEntries(Object.entries(nowcast).map(([c, n]) => [c, { official: n.points.filter(p => !p.est).at(-1)?.date ?? null, estimatedTo: n.est?.at(-1)?.date ?? null,
    proxy: Y2_PROXY[c] ?? null, beta: n.beta ?? null, r2: n.r2 ?? null, why: n.why ?? null }]));
  const src = [['swing-bias', 'FX slow layers (core L4 swing-bias)', inputs.swingBias?.asOf], ['yield2y', '2y yields (official, latest common date)', Object.values(y2Info).map(v => v.official).filter(Boolean).sort()[0]],
    ['macro-history', 'US 2y, breakevens, real yields, HY, VIX, VIX3M, VXN', Object.values(ctx.series).map(p => before(p, today).at(-1)?.date).filter(Boolean).sort()[0]],
    ['oanda-d1', 'Daily bars (OANDA D1)', Object.values(assets).map(x => x.lastDate).filter(Boolean).sort().at(-1)]];
  const sources = src.map(([id, label, at]) => ({ id, label, asOf: at ? new Date(Date.parse(at)).toISOString() : null, ageH: at ? Math.round((now - Date.parse(at)) / 36e5) : null }));
  const times = sources.map(s => Date.parse(s.asOf)).filter(fin);
  const missing = sources.filter(s => !s.asOf).map(s => s.label);
  return envelope(DATASET, {
    ok: Object.values(assets).some(x => x.lastDate), version, builtAt: new Date(now).toISOString(), asOf: times.length ? new Date(Math.max(...times)).toISOString() : null,
    stale: missing.length > 0, staleWhy: missing.length ? `not held: ${missing.join(', ')}` : null, sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'SHADOW: the forward record starts with the first midnight snapshot. Not live until that record (or |t| >= 3) supports it.',
      version === V2 ? 'Votes follow the evidence: validated inputs (2y-gap shock for FX; dollar 20d for metals; US 2y 3-month change for energy) cast full votes past their tested threshold; unproven inputs cast small votes; tested-null inputs are shown only. Indices have no validated input yet, so they are never above LOW.'
        : 'Votes follow the evidence: the validated input (2y-gap shock for FX) casts a full vote past its tested threshold; unproven inputs cast small votes; tested-null inputs are shown only. The commodity rules (dollar 20d for metals, US 2y 3-month change for energy) are shadow only since 2026-12-12 (commodity-rules-heldout reopened; in-sample for gold and silver): shown, no vote. Indices, metals and energy have no voting validated input, so they are never above LOW.',
      'Exit = the tested hold (FX shock 3, metals/energy 20, LOW 5) or a 2.5-sigma stop. The daily re-read is lifecycle information (swing-monitor-test3: daily exits did not beat the hold).',
      'Only data dated before the snapshot date is used (point in time at London midnight). Official 2y yields publish a day late: missing days are estimated from bond futures (see y2).',
      `Sizing: calls that move together (60-day correlation >= ${RULES.corr}) share one ${RULES.groupRiskPct}% risk budget; the book is capped at ${RULES.bookRiskPct}%. Indices are watch-only (risk 0).`,
    ],
    data: { today, ...(version !== V2 ? { version } : {}), rules: RULES, evidence: version === V2 ? EVIDENCE_V2 : EVIDENCE, dxy: { z: r2(ctx.dxy[20].z), change20: r3(ctx.dxy[20].value), z5: r2(ctx.dxy[5].z), asOf: ctx.dxy[20].asOf }, y2: y2Info, groups,
      bookRiskPct: r3(groups.reduce((s, g) => s + g.riskPct, 0)), ranking, assets,
      counts: { calls: ranking.filter(x => !x.watchOnly).length, watch: ranking.filter(x => x.watchOnly).length, high: ranking.filter(x => x.confidence === 'HIGH').length,
        medium: ranking.filter(x => x.confidence === 'MEDIUM').length, low: ranking.filter(x => x.confidence === 'LOW' && !x.watchOnly).length, groups: groups.length } },
  });
}

/**
 * The forward book (pure). trades = the stored list; snap = tonight's coreStore data; bars as above (for stops: highs/lows after entry).
 * Opens a trade for each call with no open trade in that asset (entry = the last close before the snapshot); closes on the hold (counted in snapshots)
 * or the stop (daily high/low touch, checked on completed bars after entry; stop first if both in one bar). P&L in % and in entry sigma.
 */
export function updateBook(trades = [], snap, bars = {}) {
  const out = trades.map(t => ({ ...t })), today = snap.today;
  for (const t of out.filter(x => x.status === 'open')) {
    t.days = (t.days ?? 0) + 1;
    const after = (bars[t.sym] ?? []).filter(b => b.complete !== false && b.date > t.entryDate && b.date < today).sort((x, y) => (x.date < y.date ? -1 : 1));
    const stopPx = t.side === 'LONG' ? t.entry * (1 - t.stopPct / 100) : t.entry * (1 + t.stopPct / 100);
    const hit = after.find(b => (t.side === 'LONG' ? b.l <= stopPx : b.h >= stopPx));
    const last = after.at(-1);
    if (hit) Object.assign(t, { status: 'closed', exitDate: hit.date, exit: stopPx, exitWhy: 'stop' });
    else if (t.days >= t.hold && last) Object.assign(t, { status: 'closed', exitDate: last.date, exit: last.c, exitWhy: 'hold' });
    if (t.status === 'closed') { const pct = (t.side === 'LONG' ? 1 : -1) * (t.exit / t.entry - 1) * 100; t.pnlPct = r3(pct); t.pnlSigma = t.sigmaPct ? r2(pct / t.sigmaPct) : null; }
    else if (last) { const pct = (t.side === 'LONG' ? 1 : -1) * (last.c / t.entry - 1) * 100; t.openPnlPct = r3(pct); }
  }
  for (const a of Object.values(snap.assets)) {
    if (a.call === 'FLAT' || !fin(a.lastClose) || !fin(a.stopPct)) continue;
    if (out.some(t => t.status === 'open' && t.asset === a.asset)) continue;
    out.push({ id: `${today}-${a.asset}`, asset: a.asset, sym: a.sym, cls: a.cls, side: a.call, confidence: a.confidence, score: a.score, size: a.size,
      entryDate: today, entry: a.lastClose, sigmaPct: a.sigmaDailyPct, stopPct: a.stopPct, hold: a.hold, days: 0, status: 'open', why: a.why,
      watch: !!a.watchOnly, riskPct: a.riskPct ?? null, group: a.group ?? null, events: (a.eventRisk ?? []).length, ...(snap.version ? { version: snap.version } : {}) });
  }
  return out;
}

/** Summary of the closed record by class and confidence (the page's track record). */
export function bookStats(trades = []) {
  const closed = trades.filter(t => t.status === 'closed' && fin(t.pnlSigma)), g = {};
  for (const t of closed) for (const k of t.watch ? ['watch', `watch ${t.cls}`] : ['all', t.cls, t.confidence]) { (g[k] ??= []).push(t.pnlSigma); }
  return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { n: v.length, meanSigma: r2(v.reduce((s, x) => s + x, 0) / v.length), hit: r2(v.filter(x => x > 0).length / v.length) }]));
}

/** Intraday review (06:00, 08:00, 14:30, 21:00 London): for each open trade, the move since entry in sigma, and the shadow exit flag. Information only. */
export function review(trades = [], live = {}, snap = null) {
  return trades.filter(t => t.status === 'open').map(t => {
    const px = live[t.sym], pct = fin(px) ? (t.side === 'LONG' ? 1 : -1) * (px / t.entry - 1) * 100 : null, sig = fin(pct) && t.sigmaPct ? pct / t.sigmaPct : null;
    const now = snap?.assets?.[t.asset];
    const biasNow = now ? (now.call === t.side ? 'still with the trade' : now.call === 'FLAT' ? 'faded to flat' : 'reversed') : 'unknown';
    const shock = fin(sig) && sig <= -RULES.shockK;
    return { asset: t.asset, side: t.side, entryDate: t.entryDate, days: t.days, movePct: r3(pct), moveSigma: r2(sig), biasNow,
      shadowExit: shock || biasNow === 'reversed', state: shock ? 'shock against (shadow exit)' : biasNow === 'reversed' ? 'bias reversed (shadow exit)' : fin(sig) && sig > 0 ? 'confirmed' : 'weakening' };
  });
}

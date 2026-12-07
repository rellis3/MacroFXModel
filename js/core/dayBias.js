// ── Core L4 engine: the 1-day bias at London midnight (owner 2026-12-07: "1-day bias engine") ──
// A direction for every market for the next London day (00:00 -> 00:00), from 14 inputs known at midnight, in three layers:
//   Price         REV1 the day that just ended, MOM5 / MOM20 the 5- and 20-day move (all in sigma), CLOC where yesterday closed in its range
//   Dollar        USDX1 / USDX5 the USD basket (EUR, GBP, AUD, NZD, JPY, CAD, CHF legs) 1- and 5-day move
//   Rates & risk  US 2y, VIX, 10y breakevens, 10y real yield: 1- and 5-day change, each z by its trailing 250-obs sd
// Weights and hit rates come from scripts/day-bias-replay (fitted 2016-2021 on 34 markets, scored 2022 to today) in dayBiasWeights.json.
// The probability shown is the replay's out-of-sample hit rate for the asset's class and the call's strength, never a guess.
// SHADOW: graded every day from the stamped midnight price (macroOutlook gradeRecord, hold 1).
// Pure: bars and series are passed in. Same definitions as scripts/day-bias-replay/replay.py (any change there is a change here).

import W0 from './dayBiasWeights.json' with { type: 'json' };
import { envelope } from './registry.js';
import * as Q from './quality.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const clip = v => (fin(v) ? Math.max(-3, Math.min(3, v)) : null);
const sd = a => { const x = a.filter(fin); if (x.length < 2) return null; const m = x.reduce((s, v) => s + v, 0) / x.length; return Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1)); };

export const LAYERS = [
  { id: 'price', name: 'Price', inputs: ['REV1', 'MOM5', 'MOM20', 'CLOC'] },
  { id: 'dollar', name: 'Dollar', inputs: ['USDX1', 'USDX5'] },
  { id: 'rates', name: 'Rates & risk', inputs: ['US2Y1', 'US2Y5', 'VIX1', 'VIX5', 'BEI1', 'BEI5', 'TIPS1', 'TIPS5'] },
];
export const LABELS = {
  REV1: 'Yesterday\'s move', MOM5: '5-day move', MOM20: '20-day move', CLOC: 'Where yesterday closed in its range',
  USDX1: 'Dollar basket, 1 day', USDX5: 'Dollar basket, 5 days', US2Y1: 'US 2y, 1 day', US2Y5: 'US 2y, 5 days', VIX1: 'VIX, 1 day', VIX5: 'VIX, 5 days',
  BEI1: 'Breakevens, 1 day', BEI5: 'Breakevens, 5 days', TIPS1: 'Real yield, 1 day', TIPS5: 'Real yield, 5 days',
};
export const USD_LEGS = { EUR_USD: -1, GBP_USD: -1, AUD_USD: -1, NZD_USD: -1, USD_JPY: 1, USD_CAD: 1, USD_CHF: 1 };
const SERIES = { US2Y: 'us2y', VIX: 'vix', BEI: 'bei', TIPS: 'tips' };

/** London-midnight opens for D-k .. D: the complete bars' opens, then today's open (= the last complete bar's close). */
function opens(b) { return b?.length ? [...b.map(x => x.o), b.at(-1).c] : []; }
const logr = (a, b) => (fin(a) && fin(b) && a > 0 && b > 0 ? Math.log(a / b) : null);

/** Price inputs for one market from its complete London-midnight daily bars (oldest first). */
export function priceInputs(b) {
  const O = opens(b), n = O.length - 1;
  if (n < 21) return null;
  const p1 = O.slice(1).map((v, i) => logr(v, O[i]));
  const sig = sd(p1.slice(-20));
  if (!sig) return null;
  const last = b.at(-1), rg = last.h - last.l;
  return { sig, REV1: clip(p1.at(-1) / sig), MOM5: clip(logr(O[n], O[n - 5]) / (sig * Math.sqrt(5))), MOM20: clip(logr(O[n], O[n - 20]) / (sig * Math.sqrt(20))),
    CLOC: rg > 0 ? clip(2 * (last.c - last.l) / rg - 1) : null };
}

/** USD basket inputs from the seven USD legs (same bars). */
export function dollarInputs(bars) {
  const days = new Map();
  for (const [sym, s] of Object.entries(USD_LEGS)) {
    const b = bars[sym]; if (!b?.length) continue;
    const dates = [...b.map(x => x.date), 'today'], O = opens(b);
    for (let i = 1; i < O.length; i++) { const r = logr(O[i], O[i - 1]); if (r == null) continue; const k = dates[i]; const e = days.get(k) ?? []; e.push(s * r); days.set(k, e); }
  }
  const keys = [...days.keys()].filter(k => k !== 'today').sort(); keys.push('today');
  const u = keys.filter(k => days.has(k)).map(k => days.get(k).reduce((s, v) => s + v, 0) / days.get(k).length);
  if (u.length < 60) return null;
  const s = sd(u.slice(-250));
  return { USDX1: clip(u.at(-1) / s), USDX5: clip(u.slice(-5).reduce((a, v) => a + v, 0) / (s * Math.sqrt(5))) };
}

/** FRED driver inputs: the last obs dated before today, its 1- and 5-obs change, z by the trailing 250 changes. */
export function rateInputs(series, today) {
  const out = {};
  for (const [k, key] of Object.entries(SERIES)) {
    const x = (series?.[key] ?? []).filter(p => fin(p.value) && p.date < today).sort((a, b) => (a.date < b.date ? -1 : 1)).map(p => p.value);
    const c1 = x.slice(1).map((v, i) => v - x[i]), c5 = x.slice(5).map((v, i) => v - x[i]);
    const s1 = c1.length >= 60 ? sd(c1.slice(-250)) : null, s5 = c5.length >= 60 ? sd(c5.slice(-250)) : null;
    out[`${k}1`] = s1 ? clip(c1.at(-1) / s1) : null; out[`${k}5`] = s5 ? clip(c5.at(-1) / s5) : null;
  }
  return out;
}

const POOL = { FX: 'FX', IDX: 'IDX', METAL: 'METAL' };
/** One market's 1-day call: score, direction, strength, the replay hit rate for its class and strength, and each layer's vote. */
export function callFor(asset, cls, z, W = W0) {
  const own = W.assets[asset], pool = W.pools[POOL[cls] ?? 'ALL'] ?? W.pools.ALL, wt = own ?? pool, src = own ? 'own' : POOL[cls] ? `${cls} pool` : 'all-market pool';
  const missing = W.inputs.filter(k => !fin(z[k]));
  if (missing.length > 4) return { view: 'NO DATA', prob: 0.5, missing };
  const contrib = Object.fromEntries(W.inputs.map(k => [k, fin(z[k]) ? (wt.w[k] * z[k]) / wt.sd : 0]));
  const s = Object.values(contrib).reduce((a, v) => a + v, 0), str = Math.abs(s) < W.buckets[0] ? 'weak' : Math.abs(s) < W.buckets[1] ? 'medium' : 'strong';
  const hr = W.hitRates[`${POOL[cls] ?? 'ALL'}/${str}`] ?? W.hitAll[str];
  const layers = LAYERS.map(l => ({ id: l.id, name: l.name, score: r3(l.inputs.reduce((a, k) => a + contrib[k], 0)),
    items: l.inputs.map(k => ({ key: k, label: LABELS[k], z: r3(z[k]), weight: r3(wt.w[k] / wt.sd), contrib: r3(contrib[k]) })) }));
  return { view: s > 0 ? 'LONG' : s < 0 ? 'SHORT' : 'NEUTRAL', score: r3(s), strength: str, prob: hr?.hit ?? 0.5, replay: hr ?? null, weights: src, missing, layers };
}

/** Every market: bars keyed by sym, symOf(asset) -> sym, cls by asset. */
export function dayBias(markets, bars, series, today, W = W0) {
  const dollar = dollarInputs(bars) ?? {}, rates = rateInputs(series, today), out = {};
  for (const m of markets) {
    const p = priceInputs(bars[m.sym]);
    out[m.asset] = p ? { ...callFor(m.asset, m.cls, { ...p, ...dollar, ...rates }, W), sigmaPct: r3(p.sig * 100) } : { view: 'NO DATA', prob: 0.5, missing: ['price bars'] };
  }
  return { version: W.version, fit: W.fit, oos: W.oos, overall: W.hitAll, calls: out };
}

export const DATASET = 'day-bias';
export const QUALITY = [
  { id: 'bars', what: 'London-midnight daily bars are held, the last one from the previous weekday', fail: 'no bars: no calls' },
  { id: 'inputs', what: 'each market has its price bars and at least 10 of the 14 inputs', warn: 'a market reads NO DATA' },
];
/** The core envelope: every market's 1-day call for `today`, from bars complete before today. */
export function coreStore({ markets, bars, series } = {}, { now = Date.now(), today } = {}) {
  const ok = !!bars && Object.keys(bars).length > 0, d = ok ? dayBias(markets, bars, series, today) : null;
  const lastBar = ok ? Object.values(bars).map(b => b?.at(-1)?.date).filter(Boolean).sort().at(-1) : null;
  const n = d ? Object.values(d.calls).filter(c => /LONG|SHORT/.test(c.view)).length : 0;
  const qItems = { bars: Q.item([Q.rule('bars', ok, 'fail', 'no bars held')]) };
  for (const [a, c] of Object.entries(d?.calls ?? {})) qItems[`asset:${a}`] = Q.item([Q.rule('inputs', /LONG|SHORT/.test(c.view), 'warn', `NO DATA (${(c.missing ?? []).join(', ')})`)]);
  return envelope(DATASET, { ok, version: W0.version, builtAt: new Date(now).toISOString(), asOf: lastBar, stale: !ok, staleWhy: ok ? null : 'no bars held',
    quality: Q.summarise(qItems, { now }),
    sources: [{ id: 'swing-book-history', label: 'London-midnight daily bars + FRED (swing book history)', asOf: lastBar }],
    notes: ['SHADOW: graded daily inside /api/core/macro-outlook/record (horizon h1).', `Probability = the replay hit rate for the class and strength (fit ${W0.fit.join(' to ')}, scored ${W0.oos.join(' to ')}); thin: about 50%.`],
    data: d ? { today, ...d, n } : null });
}

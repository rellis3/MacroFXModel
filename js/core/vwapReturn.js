// js/core/vwapReturn.js: CORE BRAIN, layer 3. THE CHANCE OF BEING BACK AT THE SESSION VWAP within 30, 60, 120 and 240 minutes (owner, 2026-12-24).
//
// VWAP is not a fixed level: it absorbs volume, so it moves toward price. With X = price - VWAP and V the day's volume so far, a price that is a pure
// random walk has dX = sigma dW - (dV/V) X. Then V.X is a driftless walk on the clock sum(V^2 sigma^2), and the reflection principle gives
//     P(back at VWAP within T) = 2 Phi( -|X0| / (s sqrt( sum over T of (V/V0)^2 sigma^2 )) )
// So this number contains NO pull on price. It says what a random walk does when its target drifts toward it. Study: forge/VWAP_RETURN_CLOCK_PREREG.md.
//
//   profile(days)                      the usual volume and variance of each 5-minute slot of the UTC day, from the prior sessions
//   features(prof, today)              what is known now: distance, today's volume and volatility against the usual, the slots ahead
//   returnOdds(prof, today, params)    { mins: probability }, null for a horizon that runs past the end of the session (21:00 UTC)
//   PARAMS                             per market, fitted on 2016-2020 OANDA bars, checked on 2021 to 2026-08-21 (scripts/vwap-return-clock/live_check.mjs).
//                                      A market is listed only if forecast and observed stayed within 3 points at every horizon.
// CHANCE, NOT AN EDGE: the other side (how far price runs first) is not here, and fading VWAP stretches did not pay in our tests.
// Pure: no fetch, no clock. Tested in js/core/vwapReturn.test.mjs.
import { computeSessionVwap } from '../vwapReversionEngine.js';

export const SLOT = 300, HORIZONS = [30, 60, 120, 240], END = 21 * 3600, MIN_DAYS = 10;
const DAY = 86400, N = DAY / SLOT, LOCAL = 6, FLOOR = 1e-18;
const smooth = a => a.map((_, i) => { const w = a.slice(Math.max(0, i - 1), i + 2); return w.reduce((s, v) => s + v, 0) / w.length; });
const slotOf = (t, d0) => Math.floor((t - d0) / SLOT);
/** Squared log return of each bar on the close before it (the first bar: on its own open). */
const sq = bars => bars.map((b, i) => Math.log(b.close / (i ? bars[i - 1].close : b.open)) ** 2);

export function profile(days) {
  if (!(days?.length >= MIN_DAYS)) return null;
  const vol = new Array(N).fill(0), vr = new Array(N).fill(0);
  for (const d of days) { const r = sq(d.bars); d.bars.forEach((b, i) => { const k = slotOf(b.time, d.dayStart); if (k >= 0 && k < N) { vol[k] += b.volume / days.length; vr[k] += r[i] / days.length; } }); }
  return { days: days.length, vol: smooth(vol), vr: smooth(vr) };
}

export function features(prof, today, dayStart) {
  if (!prof || !(today?.length >= LOCAL * 2)) return null;
  const vwap = computeSessionVwap(today).vwap.at(-1), px = today.at(-1).close, k = slotOf(today.at(-1).time, dayStart), r = sq(today);
  const sum = (a, i, j) => a.slice(i, j).reduce((s, v) => s + v, 0), V0 = today.reduce((s, b) => s + b.volume, 0), usualV = sum(prof.vol, 0, k + 1);
  const near = today.reduce((s, b, i) => s + (slotOf(b.time, dayStart) > k - LOCAL ? r[i] : 0), 0);
  const lvl = r.reduce((s, v) => s + v, 0) / Math.max(sum(prof.vr, 0, k + 1), FLOOR), loc = near / Math.max(sum(prof.vr, k + 1 - LOCAL, k + 1), FLOOR);
  if (!(vwap > 0) || !(V0 > 0) || !(usualV > 0) || !(lvl > 0)) return null;
  return { x: Math.abs(Math.log(px / vwap)), slot: k, lvl: Math.log(Math.max(lvl, 1e-3)), loc: Math.log(Math.max(loc, 1e-3)),
    vr: prof.vr.slice(k + 1, k + 1 + HORIZONS.at(-1) * 60 / SLOT), vol: prof.vol.slice(k + 1, k + 1 + HORIZONS.at(-1) * 60 / SLOT).map(v => v / usualV) };   // later volume in units of the volume so far
}

const erfc = z => { const t = 1 / (1 + 0.5 * z); return t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); };
/** p = { a, b, half (minutes), c, s }: today's level, the last half hour's excess over it and how fast that fades, a constant, the volatility scale. */
export function oddsOf(f, p) {
  if (!f || !p) return null;
  const out = {}; let G = 1, clock = 0, j = 0;
  for (const T of HORIZONS) {
    const n = T * 60 / SLOT;
    for (; j < n && j < f.vr.length; j++) { G += f.vol[j]; clock += G * G * f.vr[j] * Math.exp(p.c + p.a * f.lvl + p.b * (f.loc - f.lvl) * 0.5 ** ((j + 1) * SLOT / 60 / p.half)); }
    out[T] = (f.slot + 1) * SLOT + T * 60 > END || j < n || !(clock > 0) ? null : +erfc(f.x / (p.s * Math.sqrt(2 * clock))).toFixed(4);
  }
  return out;
}

export const PARAMS = {
  GOLD: { a: 0.7035, b: 0.3639, half: 63.0002, c: 0.2367, s: 0.8563 },     // furthest from observed: 2.7 points
  EURUSD: { a: 0.6884, b: 0.365, half: 58.9845, c: 0.1591, s: 0.8541 },    // 1.3 points. NQ was 3.02 and is therefore not listed
};

export const returnOdds = (inst, prof, today, dayStart) => (PARAMS[inst] ? oddsOf(features(prof, today, dayStart), PARAMS[inst]) : null);

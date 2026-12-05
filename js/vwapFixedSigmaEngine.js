/**
 * VWAP Fixed-Sigma Band Atlas — per-touch REFERENCE engine for integer σ bands
 * (±1σ…±7σ) around the session VWAP, where 1σ is FIXED at session open.
 *
 * ── THE UNIT (one row =) ─────────────────────────────────────────────────────
 * One fresh touch (previous close inside → this bar's extreme reaches the band)
 * of one integer σ band of the session-anchored VWAP, where 1σ was frozen at
 * session open as the median of the prior `historySessions` sessions' RMS
 * deviation from their own running VWAP; the outcome is whether price then
 * reaches the NEXT band out or falls BACK to the previous band in (a symmetric
 * 1σ race on moving barriers), recorded alongside MFE/MAE toward/against VWAP
 * over a fixed forward window.
 *
 * ── WHAT THIS IS, AND ISN'T ─────────────────────────────────────────────────
 * A QUANT REFERENCE BOOK (REFERENCE_ENGINE_PLAYBOOK.md), not a signal search:
 * no after-cost gate, no tradeability filter. NOTE the prior art it must not be
 * confused with: `js/vwapReversionEngine.js` + VWAP_REVERSION_FINDINGS.md
 * tested TRADING the ±2σ band built from the session's OWN developing
 * volume-weighted σ (bands widen as the day gets wild) — null, 0/26 pairs.
 * This engine asks a different, descriptive question with a different σ:
 * the band unit is HISTORICAL (yesterday's sessions' RMS), so today's
 * volatility does NOT widen today's bands — a 3σ tag here means "3× a NORMAL
 * session's stretch", not "3× today's stretch". VWAP itself still moves.
 *
 * ── COMPOSES, COPIES NOTHING ────────────────────────────────────────────────
 *   `computeSessionVwap` (vwapReversionEngine) — THE session tick-VWAP formula
 *   `createHtfContext`/`createConfluenceFeatures` (confluenceFeatures) —
 *       WaveTrend M1 + MTF stack, 1h ADX, 4h EMA trend, approach speed/ER,
 *       volume climax, candle reject, round number — the same causal feature
 *       pack Level Atlas was built on
 *   `pipSize` (instrumentRegistry)
 *
 * ── NO-LOOKAHEAD CONTRACT ───────────────────────────────────────────────────
 *   • fixedSigma for session i = median over sessions i-N…i-1 ONLY (a session's
 *     own RMS is pushed to history strictly AFTER that session's walk).
 *   • Every band level a bar is tested against uses the VWAP as of the PRIOR
 *     bar's close (lag-one) — the Pine `barstate.isconfirmed` convention.
 *   • A fresh touch additionally requires the PREVIOUS close inside the band
 *     as it stood one bar earlier still (lag-two), mirroring the reference
 *     Pine study's `close[1] < level[2] and high >= level[1]`.
 *   • volRegime / prevSessionVol / gap read prior sessions only.
 *   • Feature-pack reads are causal by construction (confluenceFeatures.js).
 *   • MFE/MAE begins on the bar AFTER the touch bar (touch bar excluded from
 *     its own excursion, as in the reference Pine study).
 *   Tested by perturb-the-future in vwapFixedSigmaEngine.test.mjs — rows dated
 *   before a future-only perturbation must be byte-identical.
 *
 * ── KNOWN, DELIBERATE DEFINITIONS (pinned, not hidden) ──────────────────────
 *   • Session = UTC calendar day (Pine `timeframe.change("D")` on a UTC chart).
 *   • σ unit passed to the feature pack is fixedSigma/open — SMALLER than the
 *     daily forecast σ those buckets were calibrated on, so approachVel skews
 *     "fast" here; the buckets are still internally consistent and the OOS
 *     gate, not the labels, decides what holds.
 *   • `vwapSide`/`confluence` from the pack are dropped: the level IS a VWAP
 *     band (tautological) and structural confluence is out of scope here.
 *   • Race tie inside one M1 bar (both barriers hit): 'out' wins — same
 *     convention as levelAtlasEngine's forward scan; at 1σ spacing on M1 this
 *     is vanishingly rare on gold.
 *
 * Pure: no network, no clock, no randomness. Input = packed M1
 * { n, times, opens, highs, lows, closes, volumes }.
 */

import { computeSessionVwap } from './vwapReversionEngine.js';
import { createHtfContext, createConfluenceFeatures } from './confluenceFeatures.js';
import { atrWilder, pmo, rsiWilder } from './indicatorCore.js';
import { pipSize } from './instrumentRegistry.js';
import { _buildAsiaSessions, _buildMondayRanges } from './rangeFibEngine.js';
import { calcFibs } from './fibProjection.js';
import { forecastSigma } from './forecastSigma.js';

const DAY = 86400;

export const BANDS = [1, 2, 3, 4, 5, 6, 7];
export const SIDES = ['up', 'dn'];

// Same 3-way session labels the rest of the repo uses (levelAtlasEngine).
function sessionOf(hourUtc) {
  if (hourUtc >= 22 || hourUtc < 7) return 'Asia';
  if (hourUtc < 13) return 'London';
  return 'NY';
}
const isoDay = e => new Date(e * 1000).toISOString().slice(0, 10);
const dowOf = e => new Date(e * 1000).getUTCDay();

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// ── Shared day-grouping: packed M1 → UTC-day sessions with volume ───────────
// (barUtils.extractBars deliberately drops volume; the VWAP needs it.)
// Exported so downstream engines (vwapImpulseEntryV1Engine) group days the
// EXACT same way — a drifted day boundary would silently desync their bands.
export function groupUtcDays(packed, minBarsPerDay = DEFAULT_CFG?.minBarsPerDay ?? 200) {
  const { n, times, opens, highs, lows, closes, volumes } = packed;
  const days = [];
  let cur = null;
  for (let i = 0; i < n; i++) {
    const dStart = times[i] - (times[i] % DAY);
    if (!cur || cur.dayStart !== dStart) { cur = { dayStart: dStart, bars: [] }; days.push(cur); }
    cur.bars.push({ time: times[i], open: opens[i], high: highs[i], low: lows[i],
                    close: closes[i], volume: volumes ? volumes[i] : 1 });
  }
  return days.filter(d => d.bars.length >= minBarsPerDay);
}

/**
 * The fixed σ each session would trade with, per date — THE band unit, exported
 * so any trade-level engine uses the identical number the atlas recorded (an
 * equivalence test in vwapFixedSigmaEngine.test.mjs pins them together).
 *
 *   computeFixedSigmaByDate(packed, cfg?) -> Map('YYYY-MM-DD' -> fixedSigma)
 *
 * Same no-lookahead contract as the walk: a session's own RMS is banked
 * strictly AFTER that session; dates without enough history are absent.
 */
export function computeFixedSigmaByDate(packed, opts = {}) {
  const cfg = { ...DEFAULT_CFG, ...opts };
  const out = new Map();
  const rmsAll = [];
  for (const { bars } of groupUtcDays(packed, cfg.minBarsPerDay)) {
    const date = isoDay(bars[0].time);
    const { vwap } = computeSessionVwap(bars);
    if (rmsAll.length >= cfg.minHistory) {
      const histWin = rmsAll.slice(-cfg.historySessions);
      const fs = cfg.useMedian ? median(histWin) : histWin.reduce((s, v) => s + v, 0) / histWin.length;
      if (fs != null && fs > 0) out.set(date, fs);
    }
    const rms = sessionRmsFromVwap(bars, vwap);
    if (rms != null && rms > 0) rmsAll.push(rms);
  }
  return out;
}

// One session's RMS deviation of hlc3 from its own RUNNING VWAP — the exact
// per-session statistic the reference Pine study banks
// (sqrt(mean((src - sessionVWAP)^2)), src read against the developing VWAP).
export function sessionRmsFromVwap(bars, vwap) {
  let sumSq = 0, n = 0;
  for (let k = 0; k < bars.length; k++) {
    const tp = (bars[k].high + bars[k].low + bars[k].close) / 3;
    const d = tp - vwap[k];
    sumSq += d * d; n++;
  }
  return n > 1 ? Math.sqrt(sumSq / n) : null;
}

export const DEFAULT_CFG = {
  historySessions: 20,   // sessions in the fixed-σ median (the Pine default)
  useMedian: true,       // median (robust) vs mean of the historical RMS list
  minHistory: 10,        // don't emit touches until this many prior RMS values exist
  regimeLookback: 60,    // longer trailing window for the volRegime read
  measureBars: 60,       // MFE/MAE forward window in M1 bars (= 60 min; the
                         // reference study's 20 bars on a 3-min chart)
  bands: BANDS,
  minBarsPerDay: 200,    // skip thin/holiday sessions entirely (touches AND rms)
  // Range-line confluence dimension (`rangeConf`): is the touch within
  // rangeConfTolSigma·fixedSigma of an Asia-range or Monday-range fib level?
  // Ranges/levels come from rangeFibEngine's OWN builders (5m-body Asia
  // 00:00-06:00 London, 15m-body full Monday) and fibProjection's grid —
  // never re-derived. Causality: a day's Asia levels only exist for touches
  // AFTER that Asia session closed; Monday levels only on LATER days of the
  // same week. Level set pruned to the high-awareness core (|level| ≤ 4) so
  // the dimension doesn't saturate the price axis.
  rangeConfTolSigma: 0.15,
  rangeFibLevels: [-4, -3.5, -3, -2.5, -2, -1.5, -1, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4],
  // ── σ-definition A/B (findings doc §10) ───────────────────────────────────
  // 'fixedRms'   — this study's unit: frozen prior-sessions RMS-from-VWAP.
  // 'developing' — the session's own developing volume-weighted σ
  //                (computeSessionVwap's sd, lag-one, ≥developingWarmupBars) —
  //                the classic self-widening VWAP band.
  // 'forecast'   — the platform's daily forecast σ (forecastSigma, fit on
  //                strictly-prior D1 built from these same sessions).
  // Default 'fixedRms' reproduces the original walk exactly (pinned by the
  // full test suite). All three share every other line of the walk.
  sigmaMode: 'fixedRms',
  developingWarmupBars: 30,
  forecastEstimator: 'yz_30',
  minForecastDays: 40,
  // liteContext skips the feature pack / HTF stack / range-fib sources (their
  // bucket fields become null) — for σ-A/B comparison runs that only need
  // identity + outcome fields. An invariance test pins that outcomes are
  // identical with it on or off.
  liteContext: false,
  // ── Range-consumed + VWAP-slope dimensions (2026-08-30) ─────────────────────
  // rangeConsumed: today's realized high-low range SO FAR at the touch, ÷ the
  // trailing-`historySessions` median of PRIOR sessions' own full-day range —
  // a volatility-exhaustion read, deliberately built the same causal way as
  // fixedSigma (prior sessions only) so it does NOT inherit the clock-
  // truncation trap the return book's own header warns about for raw
  // time-into-session features (a "% of session elapsed" feature is
  // mechanically smaller early in the day; realized range consumed is a
  // volatility fact, not a clock fact, though the two will still correlate —
  // read it alongside `session`/`sessionPos`, don't conflate them).
  // vwapSlope: VWAP's own trailing rate of change over `vwapSlopeWin` minutes
  // (distinct from `vwapDrift`, which is drift since the SESSION OPEN) —
  // normalised by fixedSigma, oriented to the touch side.
  vwapSlopeWin: 30,
  // ── Regime state (2026-08-30) ────────────────────────────────────────────
  // bandSlope: rate of change of a SHORT causal ATR(14, this session's own
  // bars) over the last `vwapSlopeWin` minutes (relative %) — "is realized
  // volatility expanding RIGHT NOW", deliberately NOT the frozen fixedSigma
  // (locked for the whole session by design) and NOT the cumulative
  // session-long developing σ (too smoothed by session-end to move fast).
  // regimeState = momAdx × bandSlope (a minimal-DOF momentum×volatility-
  // expansion combo — reuses the existing dowSession/momRangeMatrix combo
  // pattern, not a new bespoke classifier). wtRegimeState layers VuManChu
  // ON TOP, so its incremental value can be read against regimeState alone.
  bandSlopeExpandPct: 0.15, bandSlopeContractPct: -0.15,
  // bandWalk: does price stay beyond a lenient (k-bandWalkTol)·σ threshold
  // for consecutive bars right after the touch — "rejection" vs "walking
  // the band" — an OUTCOME (like MFE/MAE), computed in the same forward
  // scan, never used as a predictor of the race/return outcome (that would
  // be circular — they're reading the same forward path).
  bandWalkTol: 0.3,
  walkThresholdBars: 10,
};

/**
 * Walk one instrument's packed M1 and emit one record per fresh band touch.
 *
 *   fixedSigmaWalk(packed, { instrument, assetClass, ...DEFAULT_CFG overrides })
 *     -> { touches: [...], coverage: { from, to, daysWalked, daysSkippedWarmup } }
 */
export function fixedSigmaWalk(packed, opts = {}) {
  const cfg = { ...DEFAULT_CFG, ...opts };
  const { instrument = 'GOLD', assetClass = 'commodity' } = cfg;
  const sym = String(instrument).toUpperCase();
  let pip = 1; try { pip = pipSize(instrument) || 1; } catch { /* raw price units */ }

  // Shared UTC-day grouping (bars carry volume — the VWAP needs it).
  const full = groupUtcDays(packed, cfg.minBarsPerDay);

  // Feature pack: HTF context once over the FULL packed history (a 4h
  // WaveTrend needs weeks of warm-up), per-day M1 WaveTrend below.
  const htf = cfg.liteContext ? null : createHtfContext(packed, cfg.htfCfg ?? {});
  const tf = cfg.liteContext ? null : createConfluenceFeatures({ htf });

  // Range-fib level sets, built once (see DEFAULT_CFG note). Each entry gets
  // its fib prices precomputed; lookup at a touch is a short linear scan.
  // 2026-12-05: 'Europe/London' was never a tz dayStartEpoch knows ('london' | 'utc'), so these ranges have always been on the UTC day.
  // Made explicit ('utc', the same numbers) so the gold VWAP studies stay reproducible; the owner's Asia is 00:00-06:00 London (2026-12-04):
  // move to 'london' on a study's next re-run, with a note in its results.
  const asiaSessions = (cfg.liteContext ? [] : _buildAsiaSessions(packed, 'utc'))
    .map(sess => ({ epoch: sess.epoch, until: sess.epoch + 24 * 3600, validFrom: sess.epoch + 6 * 3600,
                    prices: calcFibs(sess.low, sess.range, cfg.rangeFibLevels).map(l => l.price) }));
  const mondayRanges = (cfg.liteContext ? [] : _buildMondayRanges(packed, 'utc', 15))
    .map(mon => ({ validFrom: mon.epoch + 24 * 3600, until: mon.epoch + 7 * 86400,
                   prices: calcFibs(mon.low, mon.range, cfg.rangeFibLevels).map(l => l.price) }));
  let asiaIdx = 0, monIdx = 0;
  const nearLevel = (list, idx, t, price, tol) => {
    for (let i = idx; i < list.length; i++) {
      const s2 = list[i];
      if (s2.validFrom > t) break;
      if (s2.until <= t) continue;
      for (const p of s2.prices) if (Math.abs(price - p) <= tol) return true;
    }
    return false;
  };

  const rmsAll = [];        // every completed session's RMS, in walk order
  const rangeAll = [];      // every completed session's full-day (high-low) range, in walk order
  const d1 = [];            // completed D1 bars, for sigmaMode 'forecast'
  const touches = [];
  let prevDayClose = null;
  let daysWalked = 0, daysSkippedWarmup = 0;
  let firstDate = null, lastDate = null;

  for (let di = 0; di < full.length; di++) {
    const { bars } = full[di];
    const date = isoDay(bars[0].time);
    const open = bars[0].open;
    const { vwap, sd } = computeSessionVwap(bars);

    // Fixed σ for TODAY: strictly-prior sessions' RMS only.
    const histWin = rmsAll.slice(-cfg.historySessions);
    const fs = rmsAll.length >= cfg.minHistory
      ? (cfg.useMedian ? median(histWin) : histWin.reduce((s, v) => s + v, 0) / histWin.length)
      : null;

    // Expected full-day range for TODAY: strictly-prior sessions only (same
    // causal shape as fixedSigma) — the denominator for `rangeConsumed`.
    const rangeHistWin = rangeAll.slice(-cfg.historySessions);
    const rangeExpected = rangeAll.length >= cfg.minHistory ? median(rangeHistWin) : null;

    // σ under the selected mode (all strictly causal — see DEFAULT_CFG note).
    let fsForecast = null;
    if (cfg.sigmaMode === 'forecast' && d1.length >= cfg.minForecastDays) {
      try { const f = forecastSigma(d1, cfg.forecastEstimator); if (f > 0) fsForecast = f * open; } catch { /* thin prefix */ }
    }
    const daySig = cfg.sigmaMode === 'forecast' ? fsForecast : fs;   // null for 'developing'
    const sigAt = cfg.sigmaMode === 'developing'
      ? (m) => (m - 1 >= cfg.developingWarmupBars && sd[m - 1] > 0 ? sd[m - 1] : 0)
      : () => daySig;
    const dayOk = cfg.sigmaMode === 'developing' ? bars.length > cfg.developingWarmupBars + 2
      : (daySig != null && daySig > 0);

    if (dayOk) {
      daysWalked++;
      if (!firstDate) firstDate = date;
      lastDate = date;

      // Day-level context (all causal — prior sessions only).
      const regimeHist = rmsAll.slice(-cfg.regimeLookback);
      const regMed = regimeHist.length >= 20 ? median(regimeHist) : null;
      const volRegime = (regMed > 0 && fs > 0)
        ? (fs / regMed < 0.85 ? '1·quiet' : fs / regMed > 1.25 ? '3·heavy' : '2·normal') : null;
      const prevRms = rmsAll[rmsAll.length - 1];
      const prevSessionVol = (prevRms > 0 && fs > 0)
        ? (prevRms / fs < 0.8 ? '1·calm-prev' : prevRms / fs > 1.3 ? '3·wild-prev' : '2·normal-prev') : null;
      const gapUnit = daySig ?? fs;
      const gapSig = (prevDayClose != null && gapUnit > 0) ? (open - prevDayClose) / gapUnit : null;
      const gapBucket = gapSig == null ? null
        : Math.abs(gapSig) < 0.25 ? 'flat' : gapSig > 0 ? 'gap-up' : 'gap-down';
      const dow = dowOf(bars[0].time);

      const wt1 = cfg.liteContext ? null : tf.wtSeries(bars);
      // Short causal ATR, reset fresh each session (same convention as wt1) —
      // NOT liteContext-gated: it's a local computation, same contract as
      // vwapDrift/rangeConsumed/vwapSlope.
      const atr14 = atrWilder(bars, 14);
      // PMO (owner's request, 2026-08-30 — "only enter if momentum is high or
      // low to correspond to the +3/-3 touch"), reset fresh each session on
      // this session's own closes (same per-session-reset convention as
      // wt1/atr14 — the "continuously recalculated live" system the owner
      // described, not a cross-session carry). Standard params (35/20/10).
      const pmoRes = pmo(bars.map(b => b.close));
      // RSI(14) Wilder, same per-session-reset convention (owner's request,
      // 2026-08-30 — "RSI is overbought above x", one of the trend-cull dims).
      const rsi14 = rsiWilder(bars.map(b => b.close), 14);

      // Per-(side,band) day state. maxBand/first-touch maps reflect bars
      // strictly BEFORE the bar being processed (merged at end of each bar).
      const ordinals = { up: new Array(8).fill(0), dn: new Array(8).fill(0) };
      const maxBand = { up: 0, dn: 0 };
      let runHi = bars[0].high, runLo = bars[0].low;

      for (let j = 2; j < bars.length; j++) {
        if (bars[j].high > runHi) runHi = bars[j].high;
        if (bars[j].low < runLo) runLo = bars[j].low;
        const newTouches = [];

        for (const side of SIDES) {
          const isUp = side === 'up';
          const sgn = isUp ? 1 : -1;
          for (const k of cfg.bands) {
            const s1 = sigAt(j), s2 = sigAt(j - 1);
            if (!(s1 > 0 && s2 > 0)) continue;
            const L1 = vwap[j - 1] + sgn * k * s1;   // level as of prior close
            const L2 = vwap[j - 2] + sgn * k * s2;   // level as it stood one bar earlier
            const fresh = isUp
              ? (bars[j - 1].close < L2 && bars[j].high >= L1)
              : (bars[j - 1].close > L2 && bars[j].low <= L1);
            if (!fresh) continue;

            ordinals[side][k]++;
            const ordinal = ordinals[side][k];
            const entry = L1;

            // ── Outcome: symmetric 1σ race on MOVING barriers + fair-value/
            // re-entry tracking, one forward pass to session end. ────────────
            let outcome = 'neither', resolveTime = null;
            let vwapTime = null, reentryTime = null;
            let mfe = 0, mae = 0, windowClose = null, windowBars = 0;
            let walkBarsBeyond = 0, stillWalking = true;   // band-walk OUTCOME (rejection vs acceptance)
            const winEnd = j + cfg.measureBars;
            for (let m = j; m < bars.length; m++) {
              const vRef = vwap[m - 1];
              const sm = sigAt(m) || s1;
              const outer = vRef + sgn * (k + 1) * sm;
              const inner = vRef + sgn * (k - 1) * sm;
              const fwd = isUp ? bars[m].high : bars[m].low;
              const bwd = isUp ? bars[m].low : bars[m].high;
              if (outcome === 'neither') {
                if (isUp ? fwd >= outer : fwd <= outer) { outcome = 'out'; resolveTime = bars[m].time; }
                else if (isUp ? bwd <= inner : bwd >= inner) { outcome = 'back'; resolveTime = bars[m].time; }
              }
              if (vwapTime == null && (isUp ? bars[m].low <= vRef : bars[m].high >= vRef)) vwapTime = bars[m].time;
              if (reentryTime == null && m > j
                  && (isUp ? bars[m].close < vRef + sgn * k * sm : bars[m].close > vRef + sgn * k * sm)) {
                reentryTime = bars[m].time;
              }
              if (m > j && stillWalking) {   // consecutive bars staying beyond a lenient in-band threshold
                const walkThresh = vRef + sgn * (k - cfg.bandWalkTol) * sm;
                const stillBeyond = isUp ? bars[m].low >= walkThresh : bars[m].high <= walkThresh;
                if (stillBeyond) walkBarsBeyond++; else stillWalking = false;
              }
              if (m > j && m <= winEnd) {   // MFE/MAE window: bar AFTER touch onward
                const fav = isUp ? (entry - bars[m].low) : (bars[m].high - entry);
                const adv = isUp ? (bars[m].high - entry) : (entry - bars[m].low);
                if (fav > mfe) mfe = fav;
                if (adv > mae) mae = adv;
                windowClose = bars[m].close; windowBars = m - j;
              }
              if (outcome !== 'neither' && vwapTime != null && reentryTime != null && !stillWalking && m > winEnd) break;
            }

            // Context at the touch (feature pack + day/bar-local reads).
            const feats = cfg.liteContext ? {} : tf.compute({ bars, touchIdx: j, open, sigma: s1 / open,
                                       side, wt1, level: entry, pip, confLevels: null });
            const t = bars[j].time;
            const hourUtc = new Date(t * 1000).getUTCHours();
            const minsIntoSession = (t - bars[0].time) / 60;
            const sessionFrac = minsIntoSession / 1440;
            const totalTravel = runHi - runLo;
            const dirTravel = isUp ? (runHi - open) : (open - runLo);
            const churnRatio = totalTravel > 0 ? Math.min(1, Math.max(0, dirTravel / totalTravel)) : null;
            const driftSig = (vwap[j - 1] - open) / s1 * sgn;   // + = VWAP drifted toward the touch side
            const rangeConsumedRatio = rangeExpected > 0 ? totalTravel / rangeExpected : null;
            const slopeWinStart = j - 1 - cfg.vwapSlopeWin;
            const slopeSig = slopeWinStart >= 0 ? (vwap[j - 1] - vwap[slopeWinStart]) / s1 * sgn : null;
            const bandSlopeRatio = (slopeWinStart >= 0 && atr14[slopeWinStart] > 0)
              ? (atr14[j - 1] - atr14[slopeWinStart]) / atr14[slopeWinStart] : null;
            const bandSlopeBucket = bandSlopeRatio == null ? null
              : bandSlopeRatio < cfg.bandSlopeContractPct ? '1·contracting'
              : bandSlopeRatio > cfg.bandSlopeExpandPct ? '3·expanding' : '2·stable';
            const otherMax = maxBand[isUp ? 'dn' : 'up'];
            const sameMax = maxBand[side];
            const ladderStep = k - sameMax;
            while (asiaIdx < asiaSessions.length && asiaSessions[asiaIdx].until <= t) asiaIdx++;
            while (monIdx < mondayRanges.length && mondayRanges[monIdx].until <= t) monIdx++;
            const tol = cfg.rangeConfTolSigma * s1;
            const nearAsia = nearLevel(asiaSessions, asiaIdx, t, entry, tol);
            const nearMon = nearLevel(mondayRanges, monIdx, t, entry, tol);

            touches.push({
              instrument: sym, assetClass, date, side, band: k, ordinal, epoch: t,
              hourUtc, session: sessionOf(hourUtc), dow, dowSession: `${dow}|${sessionOf(hourUtc)}`,
              minsIntoSession: +minsIntoSession.toFixed(0),
              sessionPos: sessionFrac < 0.33 ? '1·early' : sessionFrac < 0.67 ? '2·mid' : '3·late',
              overlapWindow: hourUtc >= 12 && hourUtc < 16,
              level: +entry.toFixed(6), vwapAtTouch: +vwap[j - 1].toFixed(6),
              fixedSigma: +s1.toFixed(6), sigmaPct: +(s1 / open * 100).toFixed(4),
              volRegime, prevSessionVol, gapBucket,
              gapSig: gapSig != null ? +gapSig.toFixed(3) : null,
              vwapDrift: Math.abs(driftSig) < 0.5 ? '2·flat' : driftSig > 0 ? '3·with' : '1·against',
              vwapDriftSig: +driftSig.toFixed(3),
              churn: churnRatio == null ? null
                : churnRatio >= 0.80 ? '3·driven' : churnRatio >= 0.55 ? '2·mixed' : '1·churned',
              churnRatio: churnRatio != null ? +churnRatio.toFixed(3) : null,
              otherSideMaxBand: otherMax === 0 ? '0·none' : otherMax >= 3 ? '3+·deep' : String(otherMax),
              ladderStep: ladderStep <= 0 ? '1·retest' : ladderStep === 1 ? '2·step' : '3·jump',
              rangeConsumed: rangeConsumedRatio == null ? null
                : rangeConsumedRatio < 0.5 ? '1·low' : rangeConsumedRatio < 0.85 ? '2·mid'
                : rangeConsumedRatio < 1.2 ? '3·high' : '4·exhausted',
              rangeConsumedRatio: rangeConsumedRatio != null ? +rangeConsumedRatio.toFixed(3) : null,
              vwapSlope: slopeSig == null ? null
                : Math.abs(slopeSig) < 0.15 ? '2·flat' : slopeSig > 0 ? '3·with' : '1·against',
              vwapSlopeSig: slopeSig != null ? +slopeSig.toFixed(3) : null,
              momRangeMatrix: (feats.momAdx?.bucket && rangeConsumedRatio != null)
                ? `${feats.momAdx.bucket}×${rangeConsumedRatio < 0.5 ? '1·low' : rangeConsumedRatio < 0.85 ? '2·mid' : rangeConsumedRatio < 1.2 ? '3·high' : '4·exhausted'}`
                : null,
              bandSlope: bandSlopeBucket,
              bandSlopeRatio: bandSlopeRatio != null ? +bandSlopeRatio.toFixed(3) : null,
              regimeState: (feats.momAdx?.bucket && bandSlopeBucket)
                ? `${feats.momAdx.bucket}×${bandSlopeBucket}` : null,
              wtRegimeState: (feats.momAdx?.bucket && bandSlopeBucket && feats.wtState?.bucket)
                ? `${feats.momAdx.bucket}×${bandSlopeBucket}×${feats.wtState.bucket}` : null,
              bandWalk: walkBarsBeyond <= 2 ? '1·reject-fast' : walkBarsBeyond <= 8 ? '2·brief' : '3·walking',
              walkBarsBeyond,
              rangeConf: cfg.liteContext ? null
                : nearAsia && nearMon ? '3·both' : nearMon ? '2·monday' : nearAsia ? '1·asia' : '0·none',
              approachVel: feats.approachVel?.bucket ?? null,
              approachER: feats.approachER?.bucket ?? null,
              wtState: feats.wtState?.bucket ?? null,
              wtStateValue: feats.wtState?.value ?? null,   // raw wt1 at touch — sign-vs-zero gates need this, not just the ob/os bucket
              wtMtf: feats.wtMtf?.bucket ?? null,
              wtSlow: feats.wtSlow?.bucket ?? null,
              pmoValue: Number.isFinite(pmoRes.pmo[j - 1]) ? +pmoRes.pmo[j - 1].toFixed(4) : null,
              pmoSignal: Number.isFinite(pmoRes.signal[j - 1]) ? +pmoRes.signal[j - 1].toFixed(4) : null,
              pmoState: !Number.isFinite(pmoRes.pmo[j - 1]) ? null
                : pmoRes.pmo[j - 1] > pmoRes.signal[j - 1] ? '2·above-signal' : '1·below-signal',
              // RSI(14), oriented to the touch side same as wtState's own
              // convention: 'extended' = overbought at an up-touch / oversold
              // at a down-touch (stretched WITH the move that got here).
              rsiValue: Number.isFinite(rsi14[j - 1]) ? +rsi14[j - 1].toFixed(2) : null,
              rsiState: !Number.isFinite(rsi14[j - 1]) ? null
                : (isUp ? rsi14[j - 1] >= 70 : rsi14[j - 1] <= 30) ? '3·extended'
                : (isUp ? rsi14[j - 1] <= 30 : rsi14[j - 1] >= 70) ? '1·counter' : '2·neutral',
              momAdx: feats.momAdx?.bucket ?? null,
              htfTrend: feats.htfTrend?.bucket ?? null,
              volClimax: feats.volClimax?.bucket ?? null,
              candleReject: feats.candleReject?.bucket ?? null,
              roundNum: feats.roundNum?.bucket ?? null,
              outcome,
              minsToResolve: resolveTime != null ? +((resolveTime - t) / 60).toFixed(0) : null,
              reachedVwap: vwapTime != null,
              minsToVwap: vwapTime != null ? +((vwapTime - t) / 60).toFixed(0) : null,
              reentered: reentryTime != null,
              minsToReentry: reentryTime != null ? +((reentryTime - t) / 60).toFixed(0) : null,
              // MFE/MAE oriented to the fade (upper touch = hypothetical short
              // toward VWAP; lower = long) — σ units are the honest scale here.
              mfeSigma: +(mfe / s1).toFixed(3), maeSigma: +(mae / s1).toFixed(3),
              mfePrice: +mfe.toFixed(5), maePrice: +mae.toFixed(5),
              windowDriftSigma: windowClose != null ? +(((entry - windowClose) * sgn) / s1).toFixed(3) : null,
              windowBars,
            });
            newTouches.push({ side, k, time: t });
          }
        }
        for (const nt of newTouches) if (nt.k > maxBand[nt.side]) maxBand[nt.side] = nt.k;
      }
    } else {
      daysSkippedWarmup++;
    }

    // Bank THIS session's RMS + range + D1 bar strictly after its walk — never before.
    const rms = sessionRmsFromVwap(bars, vwap);
    if (rms != null && rms > 0) rmsAll.push(rms);
    let dHi = -Infinity, dLo = Infinity;
    for (const b of bars) { if (b.high > dHi) dHi = b.high; if (b.low < dLo) dLo = b.low; }
    if (dHi > dLo) rangeAll.push(dHi - dLo);
    d1.push({ date, open, high: dHi, low: dLo, close: bars[bars.length - 1].close });
    prevDayClose = bars[bars.length - 1].close;
  }

  return {
    touches,
    coverage: { instrument: sym, from: firstDate, to: lastDate,
                daysWalked, daysSkippedWarmup, sessionsTotal: full.length },
  };
}

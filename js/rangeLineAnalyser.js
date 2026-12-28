/**
 * Range-Line Analyser — the Forecast-Level Strategy (STRATEGY_BUILD.md) applied to
 * RANGE-EXTENSION levels, with the confluence modules STRIPPED OUT.
 *
 * Motivation: the asiaRangeEngine confluence-module stack added noise (the module
 * audit showed most modules don't lift expectancy). This pipeline throws all of
 * that away and tests the clean question: treat each Asia/Monday range-extension
 * fib level as a "line", and learn — per (line × approach) cell, on after-cost
 * expectancy, IS→OOS — whether to FADE / FOLLOW / SKIP it. The exact machinery
 * the vol-forecaster used to reach 33/33 OOS, now fed by range levels instead of
 * the σ-forecast lines.
 *
 * It REUSES the proven bricks, never copies:
 *   • touchFeatures (approachVel etc.)        — the at-the-moment confidence read
 *   • perLineStrategy (extractTouches/buildPolicy/runPerLine) — the policy + book
 *   • barUtils / fibProjection                — ranges + fib projection
 *   • forecastAnalyser.bucketM1IntoSessions    — the 22:00-UTC session split
 *   • forecastCore.volSigmaSeries              — daily σ (for approachVel units)
 *
 * `analyseRangeWindow` emits the SAME line-record shape `perLineStrategy.extractTouches`
 * consumes: { name, side, outcome, level, innerLvl, outerLvl, decidedBy,
 * firstTouchTime, approachVel(bucket) }. Triple-barrier: TP = next line toward the
 * range mid (inner), SL = next away (outer); else mark-to-close. No confluence.
 */

import { bodyRange, extractBars, resampleTo } from './barUtils.js';
import { FIB_LEVELS } from './fibProjection.js';
import { volSigmaSeries } from './forecastCore.js';
import { bucketM1IntoSessions } from './forecastAnalyser.js';
import { createTouchFeatures } from './touchFeatures.js';
import { extractTouches, runPerLine, buildPolicy, pnlFor, DEFAULT_COST_PCT, DEFAULT_SLIP_PCT } from './perLineStrategy.js';
import { portfolioStats } from './backtestStats.js';
import { collectLevels, swingFibLevels } from './levelSources.js';
import { nakedLevels } from './nakedLevels.js';

// ── Structural-confluence condition (the fibs/pivots/HVN-POC-VAH-VAL brick lift) ─
// Reuses the Tier-2 `levelSources` brick — NEVER re-derives pivots/profile/S&R — to
// ask, per fib line: does a structural level (pivot, PDH/PDL, POC/VAH/VAL, swing
// S&R, round number, VWAP; fib clusters are drawn but not counted) sit within tolerance of it? The
// touched line is bucketed by how many DISTINCT sources confirm it, so the per-line
// policy can learn "trade a line only when a confluence backs it, skip a bare line".
// The count of distinct sources is the signal (Osler/market-profile confluence).
export const CONFLUENCE_SOURCES = ['pivots', 'prior_hilo', 'volume_profile', 'swing_sr', 'swing_fib', 'round_number', 'vwap'];

// Drawn, never counted (owner, 2026-12-27): fib levels turn or bounce price no more than the levels beside them (swing-retrace-map, -m1 and
// -timeframes, all null), so a fib near a line is not evidence for it. They stay in the shipped level list. THE one list: js/rangeLineZones.js reads it,
// pylego/strategy/rangeline.py UNCOUNTED_SOURCES mirrors it.
export const UNCOUNTED_SOURCES = new Set(['swing_fib', 'fib15']);

// Bucket a level by how many DISTINCT confluence sources land within `tol` (price
// units) of it. `1·none` (no source) is a real cell too — the policy skips it if it
// doesn't pay, which IS the "skip a line with no confluence" test. Returns null when
// there are no confluence levels / tol so extractTouches drops the (uncomputed) cell.
// `countFibs` is for studies that need the count as it was before 2026-12-27.
export function confluenceBucketAt(level, confLevels, tol, { countFibs = false } = {}) {
  if (!confLevels || !confLevels.length || !(tol > 0)) return null;
  const srcs = new Set();
  for (const lv of confLevels) if (Math.abs(lv.price - level) <= tol && (countFibs || !UNCOUNTED_SOURCES.has(lv.source || lv.kind))) srcs.add(lv.source || lv.kind);
  const n = srcs.size;
  return n >= 2 ? '3·multi' : n === 1 ? '2·single' : '1·none';
}

// Build ONE session's structural-confluence level list — the SINGLE source of truth
// shared by the backtest (runRangeLineAnalyser) AND the live producer that ships
// today's levels to the range_line_bot (no drift — the live gate is checked against
// the exact levels the OOS result was validated on). `dailyBars` = completed prior
// D1 (no lookahead), `intraday` = the prior sessions' M1 (for volume-profile / VWAP
// / the 15m fib). Returns `[{price, source}, …]`.
export function sessionConfluenceLevels({ dailyBars = [], intraday = [], pip = 0, price = null,
                                          sources = CONFLUENCE_SOURCES, fib15 = true,
                                          fib15Lookback = 5, fib15ClusterPips = 8,
                                          naked = false, nakedLookback = 30, nakedBufferPips = 0 } = {}) {
  const levels = collectLevels({ dailyBars, intraday, pipSize: pip || undefined, price }, sources);
  // 15-MINUTE fib clusters (the trader's actual tool: fibs pulled on the 15m chart).
  if (fib15 && intraday.length) {
    const bars15 = resampleTo(intraday, 15);
    const f15 = swingFibLevels({ dailyBars: bars15, pipSize: pip || undefined,
      params: { lookbackDays: fib15Lookback + 1, strength: 3, clusterPips: fib15ClusterPips, minConfluence: 2 } });
    for (const lv of f15) levels.push({ ...lv, source: 'fib15' });
  }
  // NAKED (untested) prior highs/lows — a prior extreme only acts as a magnet
  // while price hasn't traded back through it (nakedLevels brick). Collapses to
  // one distinct source `naked_hilo`, so an untested extreme adds conviction on
  // top of `prior_hilo`. Uses dailyBars (full history) for the high/low scan;
  // nPOC needs per-session volume profiles (not in the daily path) → deferred.
  if (naked && dailyBars.length >= 2) {
    const sess = dailyBars.map(b => ({
      date: b.date ?? (Number.isFinite(b.time) ? new Date(b.time * 1000).toISOString().slice(0, 10) : null),
      high: b.high, low: b.low,
    }));
    const nk = nakedLevels(sess, { lookback: nakedLookback, pip, bufferPips: nakedBufferPips, kinds: ['high', 'low'] });
    for (const lv of nk) levels.push({ price: lv.price, source: 'naked_hilo' });
  }
  return levels;
}

// The DAILY (session-fixed) confluence sources — everything that's set at the open
// from prior completed data and does NOT move intraday. `swing_fib`/`fib15` and
// `vwap` are EXCLUDED because they re-anchor through the day (see intradayConfluenceAt).
export const DAILY_CONFLUENCE_SOURCES = ['pivots', 'prior_hilo', 'volume_profile', 'swing_sr', 'round_number'];

// ── Touch-time (intraday-dynamic) confluence ─────────────────────────────────
// The confluence sources that CHANGE through the session, evaluated at the instant
// of a touch using ONLY bars up to `idx` (NO lookahead) — so as price makes new
// highs/lows before the touch, the fib grid re-anchors, exactly like pulling fibs
// live on the 15m chart, and VWAP is cumulative to that point. Both collapse to a
// single source id (`swing_fib` / `vwap`) so multiple aligning fib lines still count
// as ONE distinct source (matches the distinct-source bucket). Pure.
export function intradayConfluenceAt(bars, idx, { ratios = [0.236, 0.382, 0.5, 0.618, 0.65, 0.786] } = {}) {
  if (!Array.isArray(bars) || !(idx >= 1) || idx >= bars.length) return [];
  let hi = -Infinity, lo = Infinity, cumTpv = 0, cumVol = 0;
  for (let k = 0; k <= idx; k++) {
    const b = bars[k];
    if (b.high > hi) hi = b.high;
    if (b.low < lo) lo = b.low;
    const tp = (b.high + b.low + b.close) / 3, v = b.volume ?? 1;
    cumTpv += tp * v; cumVol += v;
  }
  const out = [], range = hi - lo;
  if (range > 1e-12) for (const r of ratios) out.push({ price: lo + range * r, source: 'swing_fib' });   // retrace grid off the running swing
  if (cumVol > 0) out.push({ price: cumTpv / cumVol, source: 'vwap' });
  return out;
}

// Sparse STRUCTURAL ladder — half-integer fib grid (…−1,−0.5,0,0.5,1,1.5…) so the
// triple-barrier neighbours are real distances, not the 0.25-dense grid.
// Exported so the LIVE v2 producer (levelsV2Engine.js) builds the IDENTICAL ladder
// the offline policy was learned on — same labels → same cell keys → no drift.
export const LADDER_LEVELS = FIB_LEVELS.filter(L => Number.isInteger(L * 2));

// Build the day's line ladder off a range: [{ label, level(price) }] sorted.
export function buildRangeLadder(low, range, srcTag) {
  return LADDER_LEVELS
    .map(L => ({ label: `${srcTag}_${L}`, fibL: L, level: low + range * L }))
    .sort((a, b) => a.level - b.level);
}

// Simulate a structural-ratchet + chandelier trailing exit on the M1 path from a
// touch. `dirUp` = the trade profits when price RISES. `protectStop` = the initial
// stop (against the trade). `rung` = ladder step; `trailW` = chandelier give-back.
// Adverse-first within a bar (conservative); the chandelier never starts tighter
// than `protectStop`. Used for BOTH the follow (away) and the fade (toward-mid)
// directions, so the trail runs on either entry type.
//
// EXPORTED (the §13-proven exit, shared by the backtest AND the live v2 grader /
// ledger — TELEGRAM_V2.md / RANGE_EXTENSION_GUIDE.md §13). Returns realised exit
// prices + the bar index they exited at: {sExit,sExitIdx,cExit,cExitIdx}, all
// `null` when neither stop was hit within `bars` — the caller decides the
// fallback (analyseRangeWindow marks-to-session-close; the live ledger instead
// leaves the position OPEN and re-walks on the next refresh with more bars).
export function walkChandelierExit(bars, touchIdx, n, L, dirUp, protectStop, rung, trailW) {
  let sStop = protectStop, sPeak = L, sExit = null, sExitIdx = null;
  let cPeak = L, cStop = protectStop, cExit = null, cExitIdx = null;
  for (let k = touchIdx; k < n && (sExit === null || cExit === null); k++) {
    const bar = bars[k];
    if (dirUp) {
      if (sExit === null) { if (bar.low <= sStop) { sExit = sStop; sExitIdx = k; }
        else while (bar.high >= sPeak + rung - 1e-12) { sPeak += rung; sStop = sPeak - rung; } }
      if (cExit === null) { if (bar.low <= cStop) { cExit = cStop; cExitIdx = k; }
        else if (bar.high > cPeak) { cPeak = bar.high; cStop = Math.max(protectStop, cPeak - trailW); } }
    } else {
      if (sExit === null) { if (bar.high >= sStop) { sExit = sStop; sExitIdx = k; }
        else while (bar.low <= sPeak - rung + 1e-12) { sPeak -= rung; sStop = sPeak + rung; } }
      if (cExit === null) { if (bar.high >= cStop) { cExit = cStop; cExitIdx = k; }
        else if (bar.low < cPeak) { cPeak = bar.low; cStop = Math.min(protectStop, cPeak + trailW); } }
    }
  }
  return { sExit, sExitIdx, cExit, cExitIdx };
}

// ── Analyse one session's M1 path against one or more range ladders ───────────
// ladders: [{ low, high, levels:[{label,level}] }] (e.g. Asia, Monday). All
// resolved against the SAME intraday path (this session's bars). Emits line
// records in perLineStrategy's shape.
export function analyseRangeWindow({ open, bars }, ladders, ctx = {}) {
  const { sigma = 0, tf = null, pip = 0, confLevels = null, confTolFrac = 0.1, confMode = 'session', countFibs = false, nearSideOnly = false } = ctx;
  const n = bars.length;
  if (n < 2) return [];
  const closePx = bars[n - 1].close;
  const wt1 = tf ? tf.wtSeries(bars) : null;
  const out = [];

  for (const lad of ladders) {
    const mid = (lad.low + lad.high) / 2;
    const prices = lad.levels.map(l => l.level);          // sorted ascending
    // Confluence tolerance is a fraction of THIS range (a rung = 0.5·range), so
    // "on the line" auto-scales across fx / gold / indices instead of a fixed pip.
    const confTol = confLevels ? confTolFrac * (lad.high - lad.low) : 0;
    // NO LOOKAHEAD: a level isn't tradeable until its range is KNOWN. The Asia
    // low/high (A_0/A_1) are defined by the formation window, so a touch DURING
    // formation + "revert to mid" is circular (price is inside its own range by
    // construction). `validFrom` excludes every bar before the range closed.
    const validFrom = lad.validFrom ?? -Infinity;
    for (const ln of lad.levels) {
      const L = ln.level;
      const side = L > mid ? 'up' : 'dn';

      // First intrabar touch of the line, ON OR AFTER the level became known.
      let touchIdx = -1, ftt = null;
      for (let k = 0; k < n; k++) {
        if (bars[k].time < validFrom) continue;            // level not yet known
        const hit = side === 'up' ? bars[k].high >= L : bars[k].low <= L;
        // Off by default (owner to decide): without it a line price had ALREADY passed counts as touched and is filled at the line, a price nobody could get
        // (analysis/output/range-line-fillable). On: wait for the first bar that opens on the near side and touches.
        if (hit && nearSideOnly && (side === 'up' ? bars[k].open > L * (1 + 1e-6) : bars[k].open < L * (1 - 1e-6))) continue;
        if (hit) { touchIdx = k; ftt = bars[k].time ?? null; break; }
      }
      if (touchIdx < 0) continue;                          // never touched (post-formation) → not a trade

      // Neighbours among the ladder: inner = next toward mid (TP), outer = away (SL).
      let belowP = null, aboveP = null;
      for (const p of prices) {
        if (p < L - 1e-12) belowP = p;
        else if (p > L + 1e-12 && aboveP == null) aboveP = p;
      }
      const inner = side === 'up' ? belowP : aboveP;
      const outer = side === 'up' ? aboveP : belowP;
      if (inner == null || outer == null) continue;        // extreme line, no barrier → skip

      // At-the-moment approach features (lookahead-free buckets). Store ALL of them
      // so the Condition selector can key the policy on any one (approachVel,
      // candle-rejection, volume-climax, WaveTrend, efficiency, round-number).
      let feats = null;
      if (tf) {
        const f = tf.compute({ bars, touchIdx, open, sigma, side, wt1, level: L, pip });
        feats = { approachVel: f.approachVel?.bucket ?? null, approachER: f.approachER?.bucket ?? null,
                  wtState: f.wtState?.bucket ?? null, volClimax: f.volClimax?.bucket ?? null,
                  candleReject: f.candleReject?.bucket ?? null, roundNum: f.roundNum?.bucket ?? null };
      }

      // Structural-confluence bucket (session-level levels precomputed in ctx):
      // how many distinct sources sit within confTol of this line (null when the
      // confluence brick wasn't run for this session).
      // Confluence bucket. 'session' = the fixed session-open level set (all sources).
      // 'touch' = the DAILY fixed set (confLevels) PLUS the intraday-dynamic fibs/VWAP
      // as of THIS touch (bars ≤ touchIdx, no lookahead) — so the count reflects what
      // a live trader would see at the moment price arrived, fibs re-anchored to the
      // running swing. `.slice` keeps the pure daily list untouched across lines.
      const confluence = !confLevels ? null
        : confMode === 'touch'
          ? confluenceBucketAt(L, confLevels.concat(intradayConfluenceAt(bars, touchIdx)), confTol, { countFibs })
          : confluenceBucketAt(L, confLevels, confTol, { countFibs });

      // Triple-barrier walk from the touch: inner first = reverted, outer = continued.
      let outcome = 'undecided', decidedBy = 'close';
      for (let k = touchIdx; k < n; k++) {
        const bar = bars[k];
        if (side === 'up') {
          if (bar.low  <= inner) { outcome = 'reverted';  decidedBy = 'barrier'; break; }
          if (bar.high >= outer) { outcome = 'continued'; decidedBy = 'barrier'; break; }
        } else {
          if (bar.high >= inner) { outcome = 'reverted';  decidedBy = 'barrier'; break; }
          if (bar.low  <= outer) { outcome = 'continued'; decidedBy = 'barrier'; break; }
        }
      }
      if (outcome === 'undecided') {
        outcome = side === 'up' ? (closePx > L ? 'continued' : 'reverted')
                                : (closePx < L ? 'continued' : 'reverted');
      }

      // MFE/MAE excursion from the touch to SESSION CLOSE (not truncated at the
      // barrier) — measures whether price RUNS past the level (favouring a
      // let-it-run / trailing exit) or pokes and reverts (favouring a fixed TP).
      // Mid-referenced: `excMid` = furthest it travelled toward the range mid,
      // `excAway` = furthest away. % of open. Decision-agnostic; the E-ratio per
      // decision is derived later (fade: MFE=excMid; follow: MFE=excAway).
      let excMid = 0, excAway = 0;
      for (let k = touchIdx; k < n; k++) {
        const upPct = (bars[k].high - L) / open * 100;
        const dnPct = (L - bars[k].low)  / open * 100;
        if (side === 'up') {                 // away = up (out of range), toward-mid = down
          if (upPct > excAway) excAway = upPct;
          if (dnPct > excMid)  excMid  = dnPct;
        } else {                             // dn side: away = down, toward-mid = up
          if (dnPct > excAway) excAway = dnPct;
          if (upPct > excMid)  excMid  = upPct;
        }
      }

      // FOLLOW-direction trailing exits, simulated on the M1 path (for the exit
      // A/B). Entry = L, going AWAY from mid (continuation). Two trails, both with
      // the same protective stop = inner (one rung toward mid):
      //   • structural ratchet: each time price reaches the next ladder level, the
      //     stop ratchets to one level behind the peak — exit on a level-flip back.
      //   • chandelier: stop = peak − chandFrac×rung (continuous give-back).
      // Adverse-first within a bar (conservative). fStruct/fChand = realised GROSS
      // PnL (% of open, + = favourable for the follow trade). Fade keeps the fixed
      // barrier, so these are only consumed for follow decisions.
      const rung = Math.abs(outer - L);
      const trailW = rung * (ctx.chandFrac ?? 0.5);
      // FOLLOW-direction trail (away from mid; protective stop = inner) AND
      // FADE-direction trail (toward mid; protective stop = outer) — so the proven
      // chandelier/structural trail runs on FADE entries too, not just follow.
      const upF = side === 'up';                     // follow on an up-side level profits UP
      const fEx = walkChandelierExit(bars, touchIdx, n, L, upF, inner, rung, trailW);
      const fSExit = fEx.sExit ?? closePx, fCExit = fEx.cExit ?? closePx;   // mark-to-session-close fallback
      const fStruct = (upF ? fSExit - L : L - fSExit) / open * 100;
      const fChand  = (upF ? fCExit - L : L - fCExit) / open * 100;
      const upD = side === 'dn';                      // fade on a dn-side level profits UP (toward mid)
      const dEx = walkChandelierExit(bars, touchIdx, n, L, upD, outer, rung, trailW);
      const dSExit = dEx.sExit ?? closePx, dCExit = dEx.cExit ?? closePx;
      const fStructFade = (upD ? dSExit - L : L - dSExit) / open * 100;
      const fChandFade  = (upD ? dCExit - L : L - dCExit) / open * 100;

      out.push({
        name: ln.label, side, level: +L.toFixed(6),
        innerLvl: +inner.toFixed(6), outerLvl: +outer.toFixed(6), rung: +rung.toFixed(6),
        // Ex-ante daily σ for THIS session (% of price, volSigmaSeries → data < today
        // only). Carried per line so a sizing overlay can weight the trade without
        // re-deriving the D1 series. null when the σ series hadn't warmed up.
        sigmaPct: sigma > 0 ? +(sigma * 100).toFixed(4) : null,
        decidedBy, firstTouchTime: ftt, outcome,
        approachVel: feats?.approachVel ?? null, approachER: feats?.approachER ?? null,
        wtState: feats?.wtState ?? null, volClimax: feats?.volClimax ?? null,
        candleReject: feats?.candleReject ?? null, roundNum: feats?.roundNum ?? null,
        confluence,
        excMid: +excMid.toFixed(5), excAway: +excAway.toFixed(5),
        fStructFade: +fStructFade.toFixed(5), fChandFade: +fChandFade.toFixed(5),
        fStruct: +fStruct.toFixed(5), fChand: +fChand.toFixed(5),
      });
    }
  }
  return out;
}

// Daily OHLC from the M1 sessions (open=first, close=last) — for σ + Monday range.
// `time` = the session date's UTC-midnight epoch (seconds), so the levelSources
// brick (pivots / prior-hilo / swing-fib) can date/group the daily bars.
function sessionsToD1(sessions, dates) {
  return dates.map(date => {
    const b = sessions.get(date);
    let hi = -Infinity, lo = Infinity;
    for (const x of b) { if (x.high > hi) hi = x.high; if (x.low < lo) lo = x.low; }
    return { date, time: Math.floor(Date.parse(date + 'T00:00:00Z') / 1000),
             open: b[0].open, high: hi, low: lo, close: b[b.length - 1].close };
  });
}

// Monday-of-week date string for a given session date (UTC).
function mondayOf(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  const dow = d.getUTCDay();                                // 0=Sun..6=Sat
  d.setUTCDate(d.getUTCDate() - (dow === 0 ? 6 : dow - 1));
  return d.toISOString().slice(0, 10);
}

// ── Walk every session → range-line records (no confluence, no modules) ───────
// sessions = Map(date → ordered M1 bars[]) from bucketM1IntoSessions.
// opts: { sources:['asia','monday'], minLookback, minBarsPerSession, asiaHrs:6,
//         dateFrom, dateTo, touchCfg }.
export function runRangeLineAnalyser(sessions, assetClass = 'fx', opts = {}) {
  const { sources = ['asia', 'monday'], minLookback = 20, minBarsPerSession = 30,
          asiaHrs = 6, dateFrom = '', dateTo = '' } = opts;
  const tf = createTouchFeatures(opts.touchCfg);

  // Structural-confluence config (opts.confluence). Off unless enabled — computing
  // the level sources per session is only worth it when the `confluence` condition
  // is actually being tested.
  const conf = opts.confluence || {};
  const confOn = !!conf.enabled;
  const confMode = conf.mode === 'touch' ? 'touch' : 'session';
  // 'touch' mode: the session set is DAILY sources only (fibs/VWAP become intraday,
  // computed at each touch), so they aren't double-counted as fixed AND dynamic.
  const confSources = Array.isArray(conf.sources) && conf.sources.length ? conf.sources
    : (confMode === 'touch' ? DAILY_CONFLUENCE_SOURCES : CONFLUENCE_SOURCES);
  const confLookback = conf.lookbackDays ?? 5;
  const confTolFrac = conf.tolFrac ?? 0.1;
  const confFib15 = confMode === 'touch' ? false : (conf.fib15 !== false);
  const confNaked = !!conf.naked;                        // add untested prior H/L as a distinct source
  const confNakedLookback = conf.nakedLookback ?? 30;
  const confNakedBufferPips = conf.nakedBufferPips ?? 0;

  const dates = [...sessions.keys()].sort()
    .filter(d => (sessions.get(d)?.length ?? 0) >= minBarsPerSession);
  if (dates.length <= minLookback) return [];

  const d1 = sessionsToD1(sessions, dates);
  const sigD = volSigmaSeries(d1, assetClass);
  const dateIdx = new Map(dates.map((d, i) => [d, i]));

  // Asia range per session = first asiaHrs of that session's bars (5m bodies).
  // Monday range per week = the Monday session's full-day bars (15m bodies).
  const mondayCache = new Map();   // mondayDate → { low, high } | null

  const records = [];
  for (let i = minLookback; i < dates.length; i++) {
    const date = dates[i];
    if (dateFrom && date < dateFrom) continue;
    if (dateTo && date > dateTo) continue;
    const bars = sessions.get(date);
    if (!bars || bars.length < 2) continue;
    const open = bars[0].open;
    const sigma = sigD[i] || 0;

    const ladders = [];
    if (sources.includes('asia')) {
      const t0 = bars[0].time;
      const asiaClose = t0 + asiaHrs * 3600;               // Asia range known only after this
      const asiaBars = bars.filter(b => b.time < asiaClose);
      const ar = bodyRange(asiaBars, 5);
      // Only tradeable if there are post-formation bars left in the session.
      if (ar && bars[bars.length - 1].time >= asiaClose)
        ladders.push({ low: ar.low, high: ar.high, validFrom: asiaClose, levels: buildRangeLadder(ar.low, ar.range, 'A') });
    }
    if (sources.includes('monday')) {
      const monDate = mondayOf(date);
      // The Monday range is only known once Monday closes — never trade it on
      // Monday itself (that would be the same circular formation-window lookahead).
      if (monDate !== date) {
        let mr = mondayCache.get(monDate);
        if (mr === undefined) {
          const monBars = sessions.get(monDate);
          mr = monBars && monBars.length >= minBarsPerSession ? bodyRange(monBars, 15) : null;
          mondayCache.set(monDate, mr);
        }
        if (mr) ladders.push({ low: mr.low, high: mr.high, validFrom: bars[0].time, levels: buildRangeLadder(mr.low, mr.range, 'M') });
      }
    }
    if (!ladders.length) continue;

    // Structural confluence for THIS session, from completed prior days only (no
    // lookahead): daily bars strictly before today + the prior `confLookback`
    // sessions' M1 for the volume-profile / VWAP sources. Computed once per session
    // (same levels feed both the Asia and Monday ladders).
    let confLevels = null;
    if (confOn) {
      let intraday = [];
      for (let j = Math.max(0, i - confLookback); j < i; j++) {
        const pb = sessions.get(dates[j]); if (pb) intraday = intraday.concat(pb);
      }
      confLevels = sessionConfluenceLevels({ dailyBars: d1.slice(0, i), intraday, pip: opts.pip || 0,
        price: open, sources: confSources, fib15: confFib15,
        fib15Lookback: confLookback, fib15ClusterPips: conf.fib15ClusterPips ?? 8,
        naked: confNaked, nakedLookback: confNakedLookback, nakedBufferPips: confNakedBufferPips });
    }

    const lines = analyseRangeWindow({ open, bars }, ladders, { sigma, tf, pip: opts.pip ?? 0, confLevels, confTolFrac, confMode, countFibs: !!conf.countFibs, nearSideOnly: !!opts.nearSideOnly });
    if (lines.length) records.push({ date, open: +open.toFixed(6), realized: { close: +bars[bars.length - 1].close.toFixed(6) }, lines });
  }
  return records;
}

// ── E-ratio study: does a let-it-run exit have a trend to ride? ───────────────
// For each TRADED cell, average the MFE (favourable excursion in the decision's
// direction) and MAE (adverse). E-ratio = MFE÷MAE measured to session close —
// the question the fixed one-level barrier can't answer: when price reaches a
// level, does it RUN past it (E>1 → a structural/chandelier trail would capture
// more than the fixed TP) or poke and revert (E≈1 → the fixed TP is right)?
//   fade decision:  favourable = toward mid (excMid), adverse = away  (excAway)
//   follow decision: favourable = away      (excAway), adverse = mid  (excMid)
export function eRatioByCell(touchesByPair, policy) {
  const agg = {};
  for (const touches of Object.values(touchesByPair || {})) {
    for (const t of touches) {
      const p = policy?.[t.cell];
      if (!p || p.decision === 'skip') continue;
      if (t.excMid == null || t.excAway == null) continue;
      const fav = p.decision === 'fade' ? t.excMid : t.excAway;
      const adv = p.decision === 'fade' ? t.excAway : t.excMid;
      const a = (agg[t.cell] ??= { cell: t.cell, decision: p.decision, n: 0, mfe: 0, mae: 0 });
      a.n++; a.mfe += fav; a.mae += adv;
    }
  }
  const cells = Object.values(agg).map(a => ({
    cell: a.cell, decision: a.decision, n: a.n,
    mfe: +(a.mfe / a.n).toFixed(4), mae: +(a.mae / a.n).toFixed(4),
    eRatio: a.mae > 1e-9 ? +(a.mfe / a.mae).toFixed(2) : null,
  })).sort((x, y) => (y.eRatio ?? 0) - (x.eRatio ?? 0));
  let MFE = 0, MAE = 0, N = 0;
  for (const c of cells) { MFE += c.mfe * c.n; MAE += c.mae * c.n; N += c.n; }
  return { overall: MAE > 1e-9 ? +(MFE / MAE).toFixed(2) : null, n: N, cells };
}

// ── Exit A/B: same entries (the learned policy), four exits, honest harness ────
// fade decisions always keep the fixed barrier (their E-ratio ≈ 1); follow
// decisions are priced under each exit. Trail PnLs (fStruct/fChand) are gross and
// pay cost+slip once (they're stop-based). Returns, per mode, the daily-aggregated
// portfolio stats + cost-stress + trades/day + win% + payoff so the table reads
// exactly like the rigor card — the winner is the mode that beats `fixed` on OOS
// after cost-stress while its trades/day fall (breadth deflating).
const _toDaily = (trades) => {
  const m = new Map();
  for (const t of trades) m.set(t.date, (m.get(t.date) || 0) + t.pnl);
  return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, p]) => p);
};
function _priceExit(t, decision, mode, cost, slip) {
  if (decision === 'fade') return pnlFor(t, 'fade', { costPct: cost, slipPct: slip });
  const fixed = pnlFor(t, 'follow', { costPct: cost, slipPct: slip });   // net
  if (mode === 'fixed' || t.fStruct == null) return fixed;
  const tc = cost + slip;                                                // trail = stop exit → slip
  if (mode === 'struct') return +(t.fStruct - tc).toFixed(5);
  if (mode === 'chand')  return t.fChand != null ? +(t.fChand - tc).toFixed(5) : fixed;
  if (mode === 'scale')  return +(0.5 * fixed + 0.5 * (t.fStruct - tc)).toFixed(5);
  return fixed;
}
export function runExitAB(touchesByPair, { policy, splitDate, costByPair = {}, slipByPair = {}, costMults = [1, 2, 3] } = {}) {
  if (!policy || !splitDate) return null;
  const out = {};
  for (const mode of ['fixed', 'struct', 'chand', 'scale']) {
    const trades = [], byMult = Object.fromEntries(costMults.map(m => [m, []]));
    let wins = 0, grossWin = 0, grossLoss = 0;
    for (const [pair, touches] of Object.entries(touchesByPair)) {
      const cost = costByPair[pair] ?? DEFAULT_COST_PCT.fx, slip = slipByPair[pair] ?? DEFAULT_SLIP_PCT.fx;
      for (const t of touches) {
        if (t.date < splitDate) continue;
        const p = policy[t.cell];
        if (!p || p.decision === 'skip') continue;
        const pnl = _priceExit(t, p.decision, mode, cost, slip);
        trades.push({ date: t.date, pnl });
        if (pnl > 0) { wins++; grossWin += pnl; } else grossLoss += -pnl;
        for (const mult of costMults) byMult[mult].push({ date: t.date, pnl: _priceExit(t, p.decision, mode, cost * mult, slip * mult) });
      }
    }
    const n = trades.length;
    if (!n) { out[mode] = { trades: 0 }; continue; }
    const port = portfolioStats(_toDaily(trades));
    const days = new Set(trades.map(t => t.date)).size, losses = n - wins;
    out[mode] = {
      sharpe: port.sharpe, psr: port.psr, cagr: port.volTarget?.cagr ?? null, maxDD: port.volTarget?.maxDD ?? null,
      trades: n, tradesPerDay: days ? +(n / days).toFixed(1) : 0,
      winRate: +(wins / n * 100).toFixed(1),
      expectancy: +(trades.reduce((s, x) => s + x.pnl, 0) / n).toFixed(4),
      payoff: (losses && grossLoss > 1e-9) ? +(((grossWin / wins) / (grossLoss / losses))).toFixed(2) : null,
      costStress: costMults.map(mult => ({ mult, sharpe: portfolioStats(_toDaily(byMult[mult])).sharpe })),
    };
  }
  return out;
}

// Pack a {date,pnl}[] trade list (+ per-cost-mult variants) into the same stats
// shape runExitAB/runHeldPosition report.
function _bookFromTrades(trades, byMult, costMults) {
  const n = trades.length;
  if (!n) return { trades: 0 };
  let wins = 0, grossWin = 0, grossLoss = 0;
  for (const t of trades) { if (t.pnl > 0) { wins++; grossWin += t.pnl; } else grossLoss += -t.pnl; }
  const port = portfolioStats(_toDaily(trades));
  const days = new Set(trades.map(t => t.date)).size, losses = n - wins;
  return {
    sharpe: port.sharpe, psr: port.psr, cagr: port.volTarget?.cagr ?? null, maxDD: port.volTarget?.maxDD ?? null,
    trades: n, tradesPerDay: days ? +(n / days).toFixed(1) : 0,
    winRate: +(wins / n * 100).toFixed(1),
    expectancy: +(trades.reduce((s, x) => s + x.pnl, 0) / n).toFixed(4),
    payoff: (losses && grossLoss > 1e-9) ? +(((grossWin / wins) / (grossLoss / losses))).toFixed(2) : null,
    costStress: costMults.map(mult => ({ mult, sharpe: portfolioStats(_toDaily(byMult[mult] || [])).sharpe })),
  };
}

// ── Held-position model: ONE trade through the trend (the honest trades/day) ───
// The exit A/B prices every touch independently, so a trend is booked once per
// level entry — the breadth never deflates. This instead models how you'd really
// trade it: a follow signal opens ONE position per (day, direction, source=Asia
// |Monday); it trails to exit; later same-direction follow touches while it's open
// are SUPPRESSED (no re-entry). Entry = the EARLIEST follow touch in that group;
// its trail PnL (fStruct/fChand, or fixed one-level for `fixedHeld`) IS the held
// trade. Fade decisions stay one-per-touch (reversion doesn't fragment a trend).
// Collapsing the overlap is what finally makes trades/day — and the Sharpe —
// honest. (Conservative: one entry per direction/day; a re-entry after an early
// stop is not modelled — that only lowers the count further.)
// Held-trade selection shared by runHeldPosition and runVolSizing: ONE touch per
// (date, side, source=Asia|Monday) — the earliest non-skip touch; its policy
// decision sets direction + exit. Mode-independent, so it's computed once.
function _heldTouchesByPair(touchesByPair, policy, splitDate) {
  const srcOf = t => (t.name && t.name[0] === 'A') ? 'A' : 'M';
  const out = {};
  for (const [pair, touches] of Object.entries(touchesByPair)) {
    const held = new Map();
    for (const t of touches) {
      if (t.date < splitDate) continue;
      const p = policy[t.cell]; if (!p || p.decision === 'skip') continue;
      const key = `${t.date}|${t.side}|${srcOf(t)}`;
      const cur = held.get(key);
      if (!cur || (t.fillTime ?? Infinity) < (cur.fillTime ?? Infinity)) held.set(key, t);
    }
    out[pair] = [...held.values()];
  }
  return out;
}

export function runHeldPosition(touchesByPair, { policy, splitDate, costByPair = {}, slipByPair = {}, costMults = [1, 2, 3] } = {}) {
  if (!policy || !splitDate) return null;
  const heldByPair = _heldTouchesByPair(touchesByPair, policy, splitDate);
  const out = {};
  for (const mode of ['fixedHeld', 'struct', 'chand']) {
    const trades = [], byMult = Object.fromEntries(costMults.map(m => [m, []]));
    // Price ONE held trade by its decision's exit: fixedHeld = the fixed barrier;
    // struct/chand = the trail in the decision's direction — FOLLOW uses the away
    // (fStruct/fChand) trail, FADE uses the toward-mid (fStructFade/fChandFade)
    // trail. So the proven chandelier runs on fades too, not just follows.
    const price = (t, dec, c, s) => {
      if (mode === 'fixedHeld') return pnlFor(t, dec, { costPct: c, slipPct: s });
      const g = dec === 'fade' ? (mode === 'struct' ? t.fStructFade : t.fChandFade)
                               : (mode === 'struct' ? t.fStruct     : t.fChand);
      return g != null ? +(g - (c + s)).toFixed(5) : pnlFor(t, dec, { costPct: c, slipPct: s });
    };
    for (const [pair, held] of Object.entries(heldByPair)) {
      const cost = costByPair[pair] ?? DEFAULT_COST_PCT.fx, slip = slipByPair[pair] ?? DEFAULT_SLIP_PCT.fx;
      for (const t of held) {
        const dec = policy[t.cell].decision;
        trades.push({ date: t.date, pnl: price(t, dec, cost, slip) });
        for (const mult of costMults) byMult[mult].push({ date: t.date, pnl: price(t, dec, cost * mult, slip * mult) });
      }
    }
    out[mode] = _bookFromTrades(trades, byMult, costMults);
  }
  return out;
}

// ── Vol-sizing A/B: same trades, unit size vs inverse-σ size ──────────────────
// Tests the RISK overlay, never the entry: the held-chandelier book (the §13 live
// exit) is priced twice — (a) unit size (the incumbent), (b) each trade weighted
// w = clamp(refσ ÷ σ_today, capMin..capMax) where refσ is the TRAILING MEDIAN of
// the pair's ex-ante σ over the prior `span` sessions (strictly before the trade
// date — no lookahead; σ itself is volSigmaSeries, data < today). Constants are
// FIXED (no tuning, one config, pre-registered): sizing must not become a new
// knob to optimise. Sharpe is size-scale-invariant and maxDD is read off the
// vol-targeted curve, so unit vs sized books compare like-for-like; a win = the
// sized book's OOS Sharpe @2-3× cost rises on most ≥minTrades pairs. Weight 1
// when σ is missing (old cached records) or the ref window hasn't warmed up.
// Inverse-σ size weight per (pair, session date), one chronological pass per
// pair: at each session the ref is the MEDIAN σ of the prior `span` sessions
// (strictly before it — no lookahead; earlier sessions may seed the window, which
// is fine because σ itself is ex-ante). Weight 1 until minObs sessions have σ,
// then w = clamp(ref ÷ σ_today, capMin..capMax). Pure; exported for unit tests
// and any future live-sizing consumer (the live bot must use THIS function, not a
// re-derivation). Returns { pair: Map(date → w) }.
export function volSizeWeights(touchesByPair, { span = 60, minObs = 20, capMin = 0.25, capMax = 4 } = {}) {
  const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const weightMap = {};
  for (const [pair, touches] of Object.entries(touchesByPair)) {
    const byDate = new Map();
    for (const t of touches) if (t.sigmaPct != null && t.sigmaPct > 0) byDate.set(t.date, t.sigmaPct);
    const hist = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const wm = new Map(), win = [];
    for (const [date, sig] of hist) {
      const ref = win.length >= minObs ? median(win) : null;
      wm.set(date, ref > 0 ? +Math.min(capMax, Math.max(capMin, ref / sig)).toFixed(4) : 1);
      win.push(sig); if (win.length > span) win.shift();
    }
    weightMap[pair] = wm;
  }
  return weightMap;
}

export function runVolSizing(touchesByPair, { policy, splitDate, costByPair = {}, slipByPair = {}, costMults = [1, 2, 3],
                                              span = 60, minObs = 20, capMin = 0.25, capMax = 4, minTrades = 30 } = {}) {
  if (!policy || !splitDate) return null;
  const weightMap = volSizeWeights(touchesByPair, { span, minObs, capMin, capMax });
  // Held-chandelier pricer (identical to runHeldPosition mode 'chand').
  const price = (t, dec, c, s) => {
    const g = dec === 'fade' ? t.fChandFade : t.fChand;
    return g != null ? +(g - (c + s)).toFixed(5) : pnlFor(t, dec, { costPct: c, slipPct: s });
  };
  const heldByPair = _heldTouchesByPair(touchesByPair, policy, splitDate);
  const stat = trades => { const p = portfolioStats(_toDaily(trades)); return { sharpe: p.sharpe ?? null, maxDD: p.volTarget?.maxDD ?? null }; };
  const pooled = { unit: {}, sized: {} };                     // variant → mult → pooled trades[]
  for (const v of ['unit', 'sized']) for (const m of costMults) pooled[v][m] = [];
  const perPair = [];
  let nHeld = 0, sigmaMissing = 0, wSum = 0, wMin = Infinity, wMax = -Infinity;
  for (const pair of Object.keys(heldByPair).sort()) {
    const held = heldByPair[pair];
    if (!held.length) continue;
    const cost = costByPair[pair] ?? DEFAULT_COST_PCT.fx, slip = slipByPair[pair] ?? DEFAULT_SLIP_PCT.fx;
    const mine = { unit: {}, sized: {} };
    for (const v of ['unit', 'sized']) for (const m of costMults) mine[v][m] = [];
    for (const t of held) {
      const dec = policy[t.cell].decision;
      const w = weightMap[pair]?.get(t.date) ?? 1;
      if (t.sigmaPct == null) sigmaMissing++;
      nHeld++; wSum += w; if (w < wMin) wMin = w; if (w > wMax) wMax = w;
      for (const mult of costMults) {
        const pnl = price(t, dec, cost * mult, slip * mult);
        mine.unit[mult].push({ date: t.date, pnl });
        mine.sized[mult].push({ date: t.date, pnl: +(pnl * w).toFixed(5) });
      }
    }
    for (const v of ['unit', 'sized']) for (const m of costMults) pooled[v][m].push(...mine[v][m]);
    // Per-pair row: the honest single-pair unit (pooling stays secondary, §1.4).
    const row = { pair, trades: held.length };
    for (const mult of costMults) {
      row[`unit${mult}x`] = stat(mine.unit[mult]).sharpe;
      row[`sized${mult}x`] = stat(mine.sized[mult]).sharpe;
    }
    row.unitDD2x = stat(mine.unit[2] ?? mine.unit[costMults[0]]).maxDD;
    row.sizedDD2x = stat(mine.sized[2] ?? mine.sized[costMults[0]]).maxDD;
    perPair.push(row);
  }
  if (!nHeld) return { trades: 0 };
  const eligible = perPair.filter(r => r.trades >= minTrades);
  const improved2x = eligible.filter(r => r.sized2x != null && r.unit2x != null && r.sized2x > r.unit2x).length;
  return {
    config: { span, minObs, capMin, capMax, minTrades, exit: 'chand' },
    trades: nHeld, sigmaMissing,
    weights: { mean: +(wSum / nHeld).toFixed(3), min: wMin === Infinity ? null : +wMin.toFixed(3), max: wMax === -Infinity ? null : +wMax.toFixed(3) },
    perPair, eligiblePairs: eligible.length, improved2x,
    pooled: Object.fromEntries(['unit', 'sized'].map(v => [v, costMults.map(m => ({ mult: m, ...stat(pooled[v][m]) }))])),
  };
}

// ── Confluence QUALITY FILTER — does trading only STRONGER levels help? ────────
// The trader's actual use of confluence: it SELECTS the levels worth trading (a
// level lining up with 15m fibs / pivots / POC-VAH-VAL / round / VWAP is
// "stronger"); it does NOT set direction. So this holds the SAME learned fade/
// follow decision fixed and only varies WHICH levels are eligible — all → confluent
// (≥1 source) → strong (≥2) — then prices the survivors on the honest held-position
// chandelier (the live exit) so the comparison is tradeable, plus a per-bucket
// per-trade expectancy read. A win = filtering keeps fewer, HIGHER-expectancy
// trades whose held-chandelier Sharpe @2-3× holds or rises; a null = flat; and
// "strong is worse" = the breakout-friction effect (clean-air levels run further).
// Requires the touches to carry `confluence` (analyser run with confluence enabled).
const _confRank = b => b === '3·multi' ? 2 : b === '2·single' ? 1 : b === '1·none' ? 0 : -1;
export function runConfluenceFilter(touchesByPair, { policy, splitDate, costByPair = {}, slipByPair = {}, costMults = [1, 2, 3],
                                                     rigorMinConf = 2, minN = 50, marginPct = 0, folds = 5, initialFrac = 0.4 } = {}) {
  if (!policy || !splitDate) return null;
  // Per-bucket OOS per-trade expectancy under the FIXED policy decision (no
  // re-learning per bucket — that's the direction-conditioning we already ruled out).
  const buckets = {};
  let haveConf = false;
  for (const [pair, touches] of Object.entries(touchesByPair)) {
    const cost = costByPair[pair] ?? DEFAULT_COST_PCT.fx, slip = slipByPair[pair] ?? DEFAULT_SLIP_PCT.fx;
    for (const t of touches) {
      if (t.date < splitDate) continue;
      const p = policy[t.cell]; if (!p || p.decision === 'skip') continue;
      const b = t.confluence ?? 'na';
      if (b !== 'na') haveConf = true;
      (buckets[b] ??= []).push({ pnl: pnlFor(t, p.decision, { costPct: cost, slipPct: slip }), decision: p.decision });
    }
  }
  if (!haveConf) return { error: 'touches carry no confluence bucket — run the analyser with confluence enabled', bucketStats: [], books: [] };
  const bucketStats = Object.entries(buckets).map(([bucket, rows]) => ({
    bucket, trades: rows.length,
    expectancy: rows.length ? +(rows.reduce((s, x) => s + x.pnl, 0) / rows.length).toFixed(4) : null,
    winRate: rows.length ? +(rows.filter(x => x.pnl > 0).length / rows.length * 100).toFixed(1) : null,
    followPct: rows.length ? +(rows.filter(x => x.decision === 'follow').length / rows.length * 100).toFixed(0) : null,
  })).sort((a, b) => _confRank(a.bucket) - _confRank(b.bucket));

  // Held-position chandelier book at each filter threshold (0=all, 1=≥single, 2=≥multi),
  // split by direction too (fade vs follow) — confluence is expected to help fades
  // (support holds) and hurt follows (structure = friction that caps the breakout run).
  const filterTouches = (min, dir) => {
    const out = {};
    for (const [pair, touches] of Object.entries(touchesByPair)) {
      out[pair] = touches.filter(t => {
        if (min > 0 && _confRank(t.confluence) < min) return false;
        if (dir) { const p = policy[t.cell]; if (!p || p.decision !== dir) return false; }
        return true;
      });
    }
    return out;
  };
  const heldRow = (min, dir) => {
    const hp = runHeldPosition(filterTouches(min, dir), { policy, splitDate, costByPair, slipByPair, costMults });
    const c = hp?.chand || {};
    const at = m => (c.costStress || []).find(z => z.mult === m)?.sharpe ?? null;
    return { sharpe1: c.sharpe ?? null, sharpe2: at(2), sharpe3: at(3),
             tradesPerDay: c.tradesPerDay ?? null, winRate: c.winRate ?? null,
             payoff: c.payoff ?? null, expectancy: c.expectancy ?? null, trades: c.trades ?? 0 };
  };
  const label = { 0: 'all levels', 1: 'confluent (≥1)', 2: 'strong (≥2)' };
  const books = [0, 1, 2].map(min => ({ filter: label[min], all: heldRow(min, null),
                                        fade: heldRow(min, 'fade'), follow: heldRow(min, 'follow') }));

  // ── Rigor on the FILTERED book (default ≥2 strong) — is the confluence-filtered
  // edge stable across YEARS and anchored WALK-FORWARD folds, or one good era? The
  // last honest check before it goes live. Same held-position chandelier pricing as
  // the books above; walk-forward RETRAINS the direction policy per fold (the filter
  // is applied at trade time, exactly as live), so it's a true out-of-sample read.
  const _chandRow = hp => { const c = hp?.chand || {}; const at = m => (c.costStress || []).find(z => z.mult === m)?.sharpe ?? null;
    return { sharpe1: c.sharpe ?? null, sharpe2: at(2), sharpe3: at(3), tradesPerDay: c.tradesPerDay ?? null, trades: c.trades ?? 0, winRate: c.winRate ?? null, expectancy: c.expectancy ?? null }; };
  const _filtWindow = (from, to) => {                          // ≥rigorMinConf touches in [from,to)
    const out = {};
    for (const [pair, touches] of Object.entries(touchesByPair))
      out[pair] = touches.filter(t => _confRank(t.confluence) >= rigorMinConf && (!from || t.date >= from) && (!to || t.date < to));
    return out;
  };
  const ZERO = '0000-01-01';                                   // splitDate floor so runHeldPosition keeps every windowed touch
  // Per-year on the fixed-policy OOS filtered book.
  const oosYears = [...new Set(Object.values(_filtWindow(splitDate, '')).flat().map(t => t.date.slice(0, 4)))].sort();
  const perYear = oosYears.map(y => ({ year: y, ..._chandRow(runHeldPosition(_filtWindow(`${y}-01-01`, `${+y + 1}-01-01`),
                                        { policy, splitDate: ZERO, costByPair, slipByPair, costMults })) }))
                          .filter(r => r.trades > 0);
  // Anchored walk-forward: retrain the policy before each test chunk, apply the filter.
  const allSorted = Object.values(touchesByPair).flat().slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const dates = allSorted.map(t => t.date);
  const wfFolds = [];
  if (dates.length >= 100) {
    const tail = dates.slice(Math.floor(dates.length * initialFrac));
    for (let f = 0; f < folds; f++) {
      const a = tail[Math.floor(f * tail.length / folds)], b = tail[Math.floor((f + 1) * tail.length / folds)] ?? null;
      const train = allSorted.filter(t => t.date < a);
      if (train.length < minN) continue;
      const pol = buildPolicy(train, { minN, marginPct });
      wfFolds.push({ from: a, to: b ?? dates[dates.length - 1],
        ..._chandRow(runHeldPosition(_filtWindow(a, b ?? ''), { policy: pol, splitDate: ZERO, costByPair, slipByPair, costMults })) });
    }
  }
  const rigor = { minConf: rigorMinConf, perYear, walkForward: wfFolds };
  return { bucketStats, books, rigor };
}

// ── Per-(pair × level) quality scan + an honest veto ──────────────────────────
// The pooled policy learns ONE decision per cell, so a level that's good
// universally but bad on a specific pair is still traded there. This scans every
// (pair, cell) the policy trades, reports its IS and OOS expectancy, and surfaces
// the reliably-negative ones (the "bad levels" the pooled gate hides).
// The veto is learned on IN-SAMPLE only (drop (pair,cell) whose IS expectancy is
// below −vetoMargin on ≥ minN IS trades) and applied OUT-OF-SAMPLE — so the
// baseline-vs-veto Sharpe is an honest out-of-sample comparison, not OOS snooping.
// Caveat: per-(pair,cell) samples are small, so the veto itself can overfit —
// minN guards it; treat the scan as diagnosis first, veto second.
export function runBadLevelScan(touchesByPair, { policy, splitDate, costByPair = {}, slipByPair = {}, minN = 30, vetoMargin = 0 } = {}) {
  if (!policy || !splitDate) return null;
  const K = (pair, cell) => `${pair}${cell}`;
  const agg = new Map();
  for (const [pair, touches] of Object.entries(touchesByPair)) {
    const cost = costByPair[pair] ?? DEFAULT_COST_PCT.fx, slip = slipByPair[pair] ?? DEFAULT_SLIP_PCT.fx;
    for (const t of touches) {
      const p = policy[t.cell]; if (!p || p.decision === 'skip') continue;
      const pnl = pnlFor(t, p.decision, { costPct: cost, slipPct: slip });
      const k = K(pair, t.cell);
      let a = agg.get(k);
      if (!a) { a = { pair, cell: t.cell, decision: p.decision, isN: 0, isSum: 0, oosN: 0, oosSum: 0, oosWin: 0 }; agg.set(k, a); }
      if (t.date < splitDate) { a.isN++; a.isSum += pnl; } else { a.oosN++; a.oosSum += pnl; if (pnl > 0) a.oosWin++; }
    }
  }
  // IS-learned veto set.
  const vetoed = new Set();
  for (const a of agg.values()) if (a.isN >= minN && (a.isSum / a.isN) < -vetoMargin) vetoed.add(K(a.pair, a.cell));

  // OOS portfolio impact: baseline (all traded cells) vs veto (drop the IS-bad ones).
  const base = [], kept = [];
  for (const [pair, touches] of Object.entries(touchesByPair)) {
    const cost = costByPair[pair] ?? DEFAULT_COST_PCT.fx, slip = slipByPair[pair] ?? DEFAULT_SLIP_PCT.fx;
    for (const t of touches) {
      if (t.date < splitDate) continue;
      const p = policy[t.cell]; if (!p || p.decision === 'skip') continue;
      const pnl = pnlFor(t, p.decision, { costPct: cost, slipPct: slip });
      base.push({ date: t.date, pnl });
      if (!vetoed.has(K(pair, t.cell))) kept.push({ date: t.date, pnl });
    }
  }
  const stat = (trades) => {
    const n = trades.length, days = new Set(trades.map(t => t.date)).size, p = portfolioStats(_toDaily(trades));
    return { sharpe: p.sharpe, trades: n, tradesPerDay: days ? +(n / days).toFixed(1) : 0,
      expectancy: +(trades.reduce((s, x) => s + x.pnl, 0) / Math.max(1, n)).toFixed(4) };
  };
  const cells = [...agg.values()].map(a => ({
    pair: a.pair, cell: a.cell, decision: a.decision,
    isN: a.isN, isExp: a.isN ? +(a.isSum / a.isN).toFixed(4) : null,
    oosN: a.oosN, oosExp: a.oosN ? +(a.oosSum / a.oosN).toFixed(4) : null,
    oosWin: a.oosN ? +(a.oosWin / a.oosN * 100).toFixed(1) : null,
    vetoed: vetoed.has(K(a.pair, a.cell)),
  }));
  // The reliably-bad (pair × level): negative OOS expectancy on a meaningful sample.
  const worstOOS = cells.filter(c => c.oosN >= minN && c.oosExp != null).sort((a, b) => a.oosExp - b.oosExp).slice(0, 40);
  return { minN, vetoMargin, nCells: cells.length, nVetoed: vetoed.size,
    baseline: stat(base), withVeto: stat(kept), worstOOS };
}

// ── Zone-walk: the policy IS the exit oracle, consulted at EVERY zone ──────────
// The fixed/trail/held models only used the FOLLOW decisions and capped the trade
// geometrically. This trades the FULL ladder (no level cap) and uses the learned
// fade/follow decision at every zone the price reaches as a live hold/close signal:
//   • Each zone has an EXPECTED price direction from its policy:
//       follow → away from mid  (above mid → up,  below mid → down)
//       fade   → toward mid      (above mid → down, below mid → up)
//   • Flat: the first non-skip zone OPENS a trade in its expected direction.
//   • In a trade (dir D): a zone whose expected dir == D is a continuation → HOLD;
//     == −D is a reversal → CLOSE at that zone's price; skip zones are neutral.
//   • After a close we go flat and can RE-ENTER at a later zone (multiple trades
//     per day).
// This is why a FADE can turn into a runner: enter fading a level (toward mid), it
// reverts through the mid, and the zones on the far side flip to CONTINUE in the
// same price direction → one trade rides many zones to the day's extreme. It's the
// honest use of the fade/follow engine the per-line policy already learned.
// (Walked from the per-zone first-touch times — a path approximation, no M1 reload.)
function _zoneDir(decision, fibL) {
  if (decision !== 'fade' && decision !== 'follow') return null;
  const away = (fibL > 0.5) ? 'up' : 'down';                     // away from the range mid (fib 0.5)
  return decision === 'follow' ? away : (away === 'up' ? 'down' : 'up');
}
export function runZoneWalk(touchesByPair, { policy, splitDate, costByPair = {}, slipByPair = {}, costMults = [1, 2, 3] } = {}) {
  if (!policy || !splitDate) return null;
  const trades = [];                                            // { date, gross(%), tc }
  for (const [pair, touches] of Object.entries(touchesByPair)) {
    const cost = costByPair[pair] ?? DEFAULT_COST_PCT.fx, slip = slipByPair[pair] ?? DEFAULT_SLIP_PCT.fx, tc = cost + slip;
    // Group by (date, source) — Asia and Monday are separate ladders/ranges.
    const groups = new Map();
    for (const t of touches) {
      if (t.date < splitDate) continue;
      const k = `${t.date}|${(t.name && String(t.name)[0] === 'A') ? 'A' : 'M'}`;
      let arr = groups.get(k); if (!arr) { arr = []; groups.set(k, arr); }
      arr.push(t);
    }
    for (const g of groups.values()) {
      g.sort((a, b) => (a.fillTime ?? 0) - (b.fillTime ?? 0));
      const closePx = g[0]?.closePx;
      let pos = null;                                            // { dir, entry(price), open }
      const close = (exitPx, date) => {
        const gross = (pos.dir === 'up' ? (exitPx - pos.entry) : (pos.entry - exitPx)) / pos.open * 100;
        trades.push({ date, gross: +gross.toFixed(5), tc });
        pos = null;
      };
      for (const t of g) {
        const ed = _zoneDir(policy[t.cell]?.decision, parseFloat(String(t.name).slice(2)));
        if (!pos) { if (ed) pos = { dir: ed, entry: t.level, open: t.open }; }
        else if (ed && ed !== pos.dir) close(t.level, t.date);   // reversal zone → take profit / cut
        // else: continuation (ed == dir) or skip (neutral) → HOLD
      }
      if (pos && closePx != null) close(closePx, g[g.length - 1].date);   // mark to session close
    }
  }
  if (!trades.length) return { trades: 0 };
  const mk = mult => trades.map(t => ({ date: t.date, pnl: +(t.gross - t.tc * mult).toFixed(5) }));
  return _bookFromTrades(mk(1), Object.fromEntries(costMults.map(m => [m, mk(m)])), costMults);
}

// ── One pair: packed M1 → range-line touches (the per-pair unit of work) ──────
// Returns the lightweight touch array (perLineStrategy shape). The caller can
// drop `packed` after this — only the small touch list is retained — so a 26-pair
// book never holds all the M1 in memory at once.
export function touchesForPair(packed, assetClass = 'fx', opts = {}) {
  return extractTouches(recordsForPair(packed, assetClass, opts),
                        { conditions: opts.conditions ?? ['approachVel'] });
}

// The EXPENSIVE half (packed M1 → session walk → line records), split out so a
// caller can cache it: the records depend only on the data window + line/cell
// formation, NOT on `conditions` (which only changes how extractTouches keys the
// cell). So a cached records list lets a none↔approachVel toggle re-derive touches
// for free. Pair it with the re-exported `extractTouches` below.
export function recordsForPair(packed, assetClass = 'fx', opts = {}) {
  const sessions = bucketM1IntoSessions(packed, opts.boundaryHour ?? 22);
  return runRangeLineAnalyser(sessions, assetClass, opts);
}

// ── TODAY's structural-confluence levels for the LIVE bot gate ─────────────────
// Packed M1 → session split (the SAME bucketing the backtest uses) → today's
// confluence level prices, from completed prior days only (structural levels —
// pivots/POC/VAH/VAL/fibs — don't depend on today's forming range, so they're
// known at the open). Reuses `sessionConfluenceLevels` — identical to the OOS
// path, no drift. Returns { date, levels:[{price,source}] }. The dashboard producer
// ships this per instrument; the bot pairs it with its live range via the tolerance.
export function latestSessionConfluence(packed, {
  boundaryHour = 'Europe/London', confLookback = 5, pip = 0,
  sources = CONFLUENCE_SOURCES, fib15 = true, fib15ClusterPips = 8,
  naked = false, nakedLookback = 30, nakedBufferPips = 0,
} = {}) {
  const sessions = bucketM1IntoSessions(packed, boundaryHour);
  const dates = [...sessions.keys()].sort();
  if (!dates.length) return { date: null, levels: [] };
  const d1 = sessionsToD1(sessions, dates);              // all completed sessions (prior days)
  const n = dates.length;
  let intraday = [];
  for (let j = Math.max(0, n - confLookback); j < n; j++) { const pb = sessions.get(dates[j]); if (pb) intraday = intraday.concat(pb); }
  const levels = sessionConfluenceLevels({ dailyBars: d1, intraday, pip, price: d1[n - 1].close,
    sources, fib15, fib15Lookback: confLookback, fib15ClusterPips,
    naked, nakedLookback, nakedBufferPips });
  return { date: dates[n - 1], levels };
}

// ── Full book: packed M1 per pair → records → pooled-IS policy → per-pair OOS ──
// packedByPair: { pair: packed }.  assetClassByPair optional. Returns the
// perLineStrategy.runPerLine result (policy + per-pair OOS + book stats + equity).
// NOTE: this holds every pair's packed M1 at once — fine for tests / a few pairs.
// The server route processes pairs one-at-a-time (releasing M1 + yielding) for
// the full 26-pair book; see /api/range-line/run.
export function runRangeLineBook(packedByPair, opts = {}) {
  const { assetClassByPair = {} } = opts;
  const touchesByPair = {};
  for (const [pair, packed] of Object.entries(packedByPair)) {
    touchesByPair[pair] = touchesForPair(packed, assetClassByPair[pair] ?? 'fx', opts);
  }
  return runPerLine(touchesByPair, opts);
}

// Re-export so a streaming caller (the server route) can build touchesByPair
// pair-by-pair and run the pooled policy itself without a second import.
// `costForPair` lets the route price each pair at its real round-trip spread
// (the survivor / cost-sensitivity logic depends on per-pair costs).
// `extractTouches` pairs with `recordsForPair` for cache-then-derive.
// `runRigor`/`runSensitivity`/`deflatedSharpe` are the forecast-engine's proven
// robustness battery (walk-forward / per-year / cost-stress / IS-vs-OOS /
// deflated Sharpe) — the range-line route surfaces them so the strategy is judged
// the same honest way, not by the breadth-inflated headline Sharpe alone.
export { runPerLine, costForPair, runRigor, runSensitivity } from './perLineStrategy.js';
export { extractTouches } from './perLineStrategy.js';
export { deflatedSharpe } from './backtestStats.js';
// runExitAB is defined above (range-line-specific exit comparison).

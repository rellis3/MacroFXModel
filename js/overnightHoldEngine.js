/**
 * Overnight-Hold vs Buy & Hold — engine.
 *
 * Implements the Colez Trades "Overnight Hold vs Buy & Hold" research task
 * (education/buy-and-hold-notes.md) as a real, runnable backtest: enter long
 * at 20:00 UK, exit 14:30 UK the following session (configurable via
 * opts.exitTime — see exitTimeSweep for testing later exits, up to London
 * close), on NAS100 and XAUUSD, compared against continuous buy & hold over
 * the same window — then both legs are run through a configurable prop-firm
 * rule check.
 *
 * Lego baseplate: M1 packed-array helpers (barUtils), the DST-exact UK/US
 * timezone conversion (nasdaqSessions — Intl/IANA-based, not the ±1h
 * approximation in sessionRanges.londonOffsetHours), day-of-week (sessionRanges),
 * performance metrics (metricsCore), pip/asset-class (instrumentRegistry). The
 * only new logic here is the session-window trade construction, the cost/
 * financing model, the mirror-test integrity check, exposure/correlation, the
 * 3-schema CSV export and the prop-firm rule check.
 *
 * Pure core, IO at the edges (Lego Principle 5 — no lookahead, data passed
 * in): every function here takes already-loaded packed M1 data
 * ({ n, times, opens, highs, lows, closes } from loadM1ForPair) and opts, and
 * returns plain objects/strings. Network (loadM1ForPair itself) is the
 * caller's job — see runOvernightHoldBacktestForPairs() for the thin
 * convenience wrapper that does call it, for server-route use.
 *
 * ── Explicit, documented assumptions (read before trusting a number) ────────
 *   • Costs (spread, slippage, financing): for NAS100 and gold these are
 *     MEASURED, not assumed — see MEASURED_COSTS below. Real OANDA bid/ask at
 *     the fill minute and OANDA financing over 2016-10 → 2026-08, from the
 *     2026-10-25 study (analysis/output/overnight-hold/RESULTS.md). Any other
 *     instrument falls back to the asset-class tables, which ARE illustrative.
 *     Slippage is zero by default wherever the spread is measured real bid/ask:
 *     anything on top of an executable quote is a second assumption, and the
 *     banked verdicts carry none. Override any of it per run.
 *   • Triple-swap night: measured per instrument, and it can legitimately be
 *     NONE. NAS100 pays no triple night; gold's is Wednesday. The index
 *     convention is usually a triple on Friday, which this rule never holds.
 *     Before 2026-12-17 this engine charged every instrument a triple
 *     Wednesday, which was wrong for NAS100.
 *   • Prop-firm ruleset: the four rule categories the task names (daily loss,
 *     max drawdown static/trailing, profit target+time, consistency cap) are
 *     implemented generically with round illustrative defaults — NOT any
 *     single named firm's published rulebook. Replace with the real numbers
 *     of whichever firm is actually being targeted before drawing a pass/fail
 *     conclusion about that firm. The daily-loss and drawdown lines are tested
 *     on MAE-bounded intraday equity (the account at its worst), not only on
 *     where each trade closed; opts.equityBasis = 'closed' restores the old
 *     behaviour, which reads roughly twice the pass rate at size.
 *   • Buy & hold benchmark: totalPct/cagrPct are gross price-to-price (the
 *     stage-03 mirror identity compares against them); netTotalPct/netCagrPct
 *     charge the same financing every calendar night, which is the like-for-
 *     like comparison stage 3 asks for.
 *   • Correlation to buy & hold uses the overnight trade's return against
 *     buy & hold's own full-calendar-day return ending at the SAME entry mark
 *     (price(20:00,D) / price(20:00,D-1) − 1) — a distinct, overlapping-but-
 *     not-identical window, so the correlation isn't tautologically 1.0.
 *   • Combined-portfolio MAE is the equal-weight average of each leg's own
 *     MAE on days both trade — an approximation, not a joint intrabar walk of
 *     both instruments' M1 paths together (documented, not hidden).
 */

import { bisect, extractBars, resampleTo } from './barUtils.js';
import { zonedTimeToUtc, localDateString } from './nasdaqSessions.js';
import { dowOf } from './sessionRanges.js';
import { assetClass as lookupAssetClass } from './instrumentRegistry.js';
import { mean, stdev } from './statsCore.js';
import {
  summarizeTrades, calmar, sortinoRatio, sharpeRatio, winRate as winRateOf, profitFactor as profitFactorOf,
} from './metricsCore.js';

const UK_TZ = 'Europe/London';

// ── Cost defaults ───────────────────────────────────────────────────────────
//
// Fallbacks, by asset class, for an instrument this engine has no measurement
// for (restated from honestForecastEngine.js's DEFAULT_COST_PCT /
// DEFAULT_SLIP_PCT — same numbers, same convention: round-trip friction as a
// % of price. Not exported there, so restated here.)
export const DEFAULT_COST_PCT = { fx: 0.012, index: 0.010, commodity: 0.020 };
export const DEFAULT_SLIP_PCT = { fx: 0.006, index: 0.008, commodity: 0.012 };

// What this engine assumed for slippage until 2026-12-17, kept for reference
// and still applied to any instrument without a MEASURED_COSTS entry. On NQ it
// costs about two points a year: +3.96% against the measured +6.04%.
export const ILLUSTRATIVE_SLIP_PCT = { fx: 0.006, index: 0.008, commodity: 0.012 };

// Fallback for an instrument with no measurement. Annualised-financing-style
// bps/night, applied once per overnight hold (mirror/intraday legs pay none).
export const DEFAULT_FINANCING_BPS_PER_NIGHT = { nq: 2.0, gold: 1.5 };

// ── MEASURED costs (2026-10-25 study) ───────────────────────────────────────
//
// Real OANDA bid/ask at the fill minute over 2016-10 → 2026-08, and OANDA
// financing from the overnight rate plus the broker's published markup (NAS100
// 2.51pp, gold 1.44pp, 2026-10-20 snapshot), flattened to an average bps/night
// because this engine charges a flat rate. Source:
// analysis/output/overnight-hold/RESULTS.md ("Costs: real vs the engine's
// placeholders"), ledger ids overnight-hold-nq / overnight-hold-gold.
//
// These REPLACE the illustrative round numbers this engine shipped with until
// 2026-12-17, which totalled 2.5x (NQ) and 1.6x (gold) the measured costs and
// made this engine read net-negative where the study reads +6% / +4% a year.
//
//   effectiveSpreadPct  round-trip bid/ask actually paid, both legs, averaged
//                       over the study's trades. Already includes the wider
//                       20:00 entry on gold, so DEFAULT_LEG_MULTIPLIERS is NOT
//                       applied on top of it.
//   tripleSwapDow       the night charged three times, or null for none.
//                       NAS100 pays NO triple night (measured:
//                       financing_days_wed = 1). Gold's is Wednesday, at 3.
//                       The index convention is usually a triple on Friday,
//                       a night this rule never holds.
export const MEASURED_COSTS = {
  nq:   { effectiveSpreadPct: 0.0068, financingBpsPerNight: 1.35, tripleSwapDow: null },
  gold: { effectiveSpreadPct: 0.0225, financingBpsPerNight: 1.07, tripleSwapDow: 3 },
};

// Widens the entry leg for gold (thin liquidity outside main COMEX/LBMA hours
// at 20:00 UK) and the exit leg for everything (14:30 UK sits in US cash-open
// volatility) — multipliers on top of the base cost/slip %, not new %'s.
export const DEFAULT_LEG_MULTIPLIERS = {
  goldEntrySpreadMult: 1.5,
  exitSlipMult: 1.5,
};

// Illustrative generic prop-firm-style limits — NOT a specific firm's rules.
export const DEFAULT_RULESET = {
  dailyLossLimitPct: 5,
  maxDrawdownStaticPct: 10,
  maxDrawdownTrailingPct: 10,
  ddMode: 'trailing',        // 'static' | 'trailing' — which one the rule-check verdict uses
  profitTargetPct: 8,
  profitTargetDays: 30,      // trading days; 0 = no time limit
  consistencyCapPct: 30,
};

export const DEFAULT_ACCOUNT_SIZE = 100_000;   // for the Currency P&L CSV export
// Fallback for an instrument with no MEASURED_COSTS entry. 0=Sun..6=Sat.
export const DEFAULT_TRIPLE_SWAP_DOW = 3;      // 3 = Wednesday

// Which night is charged three times, for this instrument and these opts.
// Returns null for "no triple night" — a real setting, not a missing one:
// NAS100 pays none. An explicit opts.tripleSwapDow wins (null, 'none' or -1
// all mean none); otherwise the measured value for the instrument; otherwise
// DEFAULT_TRIPLE_SWAP_DOW.
export function resolveTripleSwapDow(assetKey, opts = {}) {
  if (opts.tripleSwapDow !== undefined) {
    const v = opts.tripleSwapDow;
    if (v === null || v === 'none' || v === -1 || v === '-1') return null;
    const n = typeof v === 'number' ? v : parseInt(v, 10);
    return Number.isFinite(n) && n >= 0 && n <= 6 ? n : null;
  }
  if (MEASURED_COSTS[assetKey]) return MEASURED_COSTS[assetKey].tripleSwapDow;
  return DEFAULT_TRIPLE_SWAP_DOW;
}

// ── Small date helpers (calendar-date strings, tz-agnostic) ─────────────────
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

// ── Stage 01 — source: overlapping range + timezone sanity gate ─────────────

// Trim two packed M1 series to their common [start,end] epoch-second window.
// Returns null if there's no overlap at all.
export function overlappingRange(packedA, packedB) {
  if (!packedA?.n || !packedB?.n) return null;
  const start = Math.max(packedA.times[0], packedB.times[0]);
  const end   = Math.min(packedA.times[packedA.n - 1], packedB.times[packedB.n - 1]);
  return end > start ? { start, end } : null;
}

function firstFridaysInRange(startEpoch, endEpoch) {
  const fridays = [];
  let cursor = new Date(startEpoch * 1000);
  cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1));
  const endDate = new Date(endEpoch * 1000);
  while (cursor <= endDate) {
    const f = new Date(cursor);
    while (f.getUTCDay() !== 5) f.setUTCDate(f.getUTCDate() + 1);
    const fEpoch = f.getTime() / 1000;
    if (fEpoch >= startEpoch && fEpoch <= endEpoch) fridays.push(f.toISOString().slice(0, 10));
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }
  return fridays;
}

// Diagnostic, not a hard pass/fail: on each first-Friday-of-month (the NFP
// release day), find the UTC hour with the single largest 1-minute move
// inside 08:00–16:00 UTC and histogram it. NFP prints at 08:30 ET, i.e.
// 12:30 UTC in EDT (Mar–Nov) or 13:30 UTC in EST (Nov–Mar) — if the data's
// timestamps are honest, the peak should cluster there.
export function timezoneSanityCheck(packed) {
  if (!packed?.n) return { fridaysChecked: 0, note: 'no data supplied' };
  const fridays = firstFridaysInRange(packed.times[0], packed.times[packed.n - 1]);
  const hourCounts = new Array(24).fill(0);
  let counted = 0;
  for (const fri of fridays) {
    const dayStart = Date.parse(fri + 'T00:00:00Z') / 1000;
    const bars = extractBars(packed, dayStart + 8 * 3600, dayStart + 16 * 3600);
    if (bars.length < 2) continue;
    let bestIdx = 1, bestMove = -1;
    for (let i = 1; i < bars.length; i++) {
      const move = Math.abs(bars[i].close - bars[i - 1].close) / bars[i - 1].close;
      if (move > bestMove) { bestMove = move; bestIdx = i; }
    }
    hourCounts[new Date(bars[bestIdx].time * 1000).getUTCHours()]++;
    counted++;
  }
  const peakHour = counted ? hourCounts.indexOf(Math.max(...hourCounts)) : null;
  return {
    fridaysChecked: counted,
    peakVolatilityUtcHour: peakHour,
    hourHistogramUtc: hourCounts,
    expectedUtcWindow: '12:00–14:00 (NFP releases 08:30 ET = 12:30 UTC in EDT, 13:30 UTC in EST)',
    withinExpectedWindow: peakHour !== null ? (peakHour >= 12 && peakHour <= 14) : null,
    note: 'Diagnostic only — the timezone gate this feeds is a judgement call for whoever reads it, not an automated pass/fail.',
  };
}

// ── Stage 02 — prepare: fill rule + UK trading calendar ─────────────────────

// "Last tick at-or-before" fill: the most recent bar's close at or before
// targetEpochSec. Returns null (no fabricated fill) if the nearest prior bar
// is more than maxGapSec old — that's a market-closed/data-gap exception, not
// a price.
export function priceAt(packed, targetEpochSec, maxGapSec = 1800) {
  if (!packed?.n) return null;
  const idx = bisect(packed.times, Math.floor(targetEpochSec) + 1) - 1;
  if (idx < 0) return null;
  const gapSec = targetEpochSec - packed.times[idx];
  if (gapSec > maxGapSec) return null;
  return { price: packed.closes[idx], actualEpoch: packed.times[idx], gapSec };
}

// UK calendar dates in [startEpoch,endEpoch] on which an overnight entry can
// open — Sun..Thu (dow 0-4). Friday is excluded: 20:00 UK Friday has no
// following session before the Sunday reopen, per the task's own framing.
export function buildTradingDates(startEpoch, endEpoch) {
  const startDate = localDateString(new Date(startEpoch * 1000), UK_TZ);
  const endDate   = localDateString(new Date(endEpoch * 1000), UK_TZ);
  const dates = [];
  let cur = startDate;
  let guard = 0;
  while (cur <= endDate && guard++ < 20000) {
    const dow = dowOf(cur);
    if (dow >= 0 && dow <= 4) dates.push(cur);
    cur = addDays(cur, 1);
  }
  return dates;
}

// ── MAE (Maximum Adverse Excursion), bar-by-bar over the real M1 path ───────
// Long trade: furthest the LOW travelled below entry, as a % of entry (≤0).
export function computeMAEPct(packed, entryEpoch, exitEpoch, entryPrice) {
  const bars = extractBars(packed, entryEpoch, exitEpoch + 60);
  if (!bars.length || !(entryPrice > 0)) return 0;
  let minLow = Infinity;
  for (const b of bars) if (b.low < minLow) minLow = b.low;
  if (!isFinite(minLow)) return 0;
  return Math.min(0, +(((minLow - entryPrice) / entryPrice) * 100).toFixed(2));
}

// ── Stage 03 — build the overnight trades + the mirror (integrity) leg ──────
//
// Returns { trades, mirrors, exceptions, entryPriceByDate } where:
//   trades  = [{ date, exitDate, entryEpoch, exitEpoch, entryPrice, exitPrice,
//                grossPct, maePct }]   — one per valid Sun–Thu entry night
//   mirrors = [{ date, entryEpoch, exitEpoch, grossPct }]  — exitTime→20:00 same-day
//   exceptions = [{ date, leg, reason }]  — every skipped/gap-filled attempt,
//                logged rather than silently dropped (stage-02 gate).
//
// opts.exitTime ('HH:MM', default '14:30'): how long the overnight leg is
// held into the following UK session before closing. Moving it later (e.g.
// toward London close, 16:30 UK per nasdaqConfig.js's `london` window) holds
// through more of the post-cash-open NY session instead of exiting right at
// the open. The mirror leg's start follows exitTime too, so overnight+mirror
// still reconstruct the full calendar day regardless of which exitTime is used.
export function buildOvernightTrades(packed, startEpoch, endEpoch, opts = {}) {
  const maxGapSec = opts.maxGapSec ?? 1800;
  const exitTime = opts.exitTime || '14:30';
  const dates = buildTradingDates(startEpoch, endEpoch);
  const trades = [];
  const mirrors = [];
  const exceptions = [];
  const entryPriceByDate = new Map();
  // A real strategy RULE (e.g. "never enter on triple-swap Wednesday"), not a
  // data-availability gap — no entry is even attempted, so it's distinct from
  // the "no bar within tolerance" exceptions below (kept in the same
  // exceptions[] array, but with its own reason string, so the dashboard's
  // reason breakdown surfaces it as its own bucket rather than conflating a
  // deliberate rule with a market-closed/data-gap day).
  const skipWeekdays = new Set(opts.skipWeekdays || []);

  for (const d of dates) {
    if (skipWeekdays.has(dowOf(d))) {
      exceptions.push({ date: d, leg: 'overnight-entry', reason: `skipped by rule — ${WEEKDAY_NAMES[dowOf(d)]} entries excluded` });
      continue;
    }
    const exitDate = addDays(d, 1);
    const entryEpoch = zonedTimeToUtc(d, '20:00', UK_TZ).getTime() / 1000;
    const exitEpoch   = zonedTimeToUtc(exitDate, exitTime, UK_TZ).getTime() / 1000;
    if (entryEpoch < startEpoch || exitEpoch > endEpoch) continue; // outside the trimmed overlap window

    const entryFill = priceAt(packed, entryEpoch, maxGapSec);
    if (!entryFill) { exceptions.push({ date: d, leg: 'overnight-entry', reason: 'no bar within tolerance (market closed / data gap)' }); continue; }
    entryPriceByDate.set(d, entryFill.price);

    const exitFill = priceAt(packed, exitEpoch, maxGapSec);
    if (!exitFill) { exceptions.push({ date: d, leg: 'overnight-exit', reason: 'no bar within tolerance (market closed / data gap)' }); continue; }

    const grossPct = ((exitFill.price / entryFill.price) - 1) * 100;
    const maePct = computeMAEPct(packed, entryFill.actualEpoch, exitFill.actualEpoch, entryFill.price);

    trades.push({
      date: d, exitDate, entryEpoch: entryFill.actualEpoch, exitEpoch: exitFill.actualEpoch,
      entryPrice: entryFill.price, exitPrice: exitFill.price, grossPct, maePct,
    });

    // Mirror leg (exitTime → 20:00, SAME calendar date D) — integrity check
    // only, gross/no-cost, not a tradable claim. Starts at exitTime (not a
    // hardcoded 14:30) so overnight+mirror still reconstruct the full
    // calendar day when exitTime is pushed later than the default.
    const mEntryEpoch = zonedTimeToUtc(d, exitTime, UK_TZ).getTime() / 1000;
    const mExitEpoch  = entryEpoch; // 20:00 same day — closes the loop back into the overnight entry
    if (mEntryEpoch >= startEpoch && mEntryEpoch <= endEpoch) {
      const mEntryFill = priceAt(packed, mEntryEpoch, maxGapSec);
      const mExitFill  = priceAt(packed, mExitEpoch, maxGapSec);
      if (mEntryFill && mExitFill) {
        mirrors.push({ date: d, grossPct: ((mExitFill.price / mEntryFill.price) - 1) * 100 });
      } else {
        exceptions.push({ date: d, leg: 'mirror', reason: `no bar within tolerance for the ${exitTime}→20:00 mirror leg` });
      }
    }
  }

  return { trades, mirrors, exceptions, entryPriceByDate, expectedTradingDays: dates.length };
}

// Mirror-test reconstruction: overnight(D) compounded with mirror(D) should
// roughly reconstruct the FULL calendar-day-to-calendar-day buy&hold move.
// Only computed over dates where BOTH legs exist (a skipped leg breaks the
// identity by construction — that's reported separately as coverage, not
// folded silently into "the pipeline is wrong").
export function mirrorTest(trades, mirrors) {
  const mirrorByDate = new Map(mirrors.map(m => [m.date, m.grossPct]));
  let coveredDays = 0, reconstructMult = 1, overnightMult = 1, mirrorMult = 1;
  for (const t of trades) {
    const m = mirrorByDate.get(t.date);
    if (m === undefined) continue;
    coveredDays++;
    overnightMult *= (1 + t.grossPct / 100);
    mirrorMult    *= (1 + m / 100);
    reconstructMult *= (1 + t.grossPct / 100) * (1 + m / 100);
  }
  return {
    coveredDays,
    totalDays: trades.length,
    overnightGrossPctCompounded: +((overnightMult - 1) * 100).toFixed(3),
    mirrorGrossPctCompounded: +((mirrorMult - 1) * 100).toFixed(3),
    reconstructedGrossPct: +((reconstructMult - 1) * 100).toFixed(3),
  };
}

// ── Stage 04 — costs ──────────────────────────────────────────────────────

export function applyCosts(trades, assetKey, opts = {}) {
  const cls = lookupAssetClass(assetKey);
  // costScale uniformly scales spread+slip+financing together (default 1 =
  // no change) — the single knob the cost-sensitivity sweep below turns.
  const costScale = opts.costScale ?? 1;
  const legMult = { ...DEFAULT_LEG_MULTIPLIERS, ...(opts.legMultipliers || {}) };
  const measured = MEASURED_COSTS[assetKey] || null;
  const entrySpreadMult = (assetKey === 'gold') ? legMult.goldEntrySpreadMult : 1;

  // Spread. An explicit override wins and keeps the old leg-multiplier
  // treatment (half entry, half exit, entry widened for gold). Otherwise the
  // measured round-trip for this instrument, which ALREADY includes the wider
  // 20:00 entry, so no multiplier goes on top. Otherwise the class fallback.
  const overrideCostPct = opts.costPct?.[cls];
  const effectiveSpreadPct = (overrideCostPct != null
    ? overrideCostPct * ((entrySpreadMult + 1) / 2)
    : measured ? measured.effectiveSpreadPct
      : (DEFAULT_COST_PCT[cls] ?? DEFAULT_COST_PCT.fx) * ((entrySpreadMult + 1) / 2)) * costScale;

  // Slippage. ZERO by default where the spread is measured real bid/ask at the
  // fill minute: anything on top of an executable quote is a second assumption,
  // and the banked verdicts carry none. An override still applies, and an
  // instrument with no measurement keeps the illustrative figure.
  const overrideSlipPct = opts.slipPct?.[cls];
  const baseSlipPct = overrideSlipPct != null ? overrideSlipPct
    : measured ? 0
      : (ILLUSTRATIVE_SLIP_PCT[cls] ?? ILLUSTRATIVE_SLIP_PCT.fx);
  const effectiveSlipPct = baseSlipPct * ((1 + legMult.exitSlipMult) / 2) * costScale; // exit leg widened

  const financingBpsPerNight = (opts.financingBpsPerNight?.[assetKey]
    ?? measured?.financingBpsPerNight ?? DEFAULT_FINANCING_BPS_PER_NIGHT[assetKey] ?? 2.0) * costScale;
  const tripleSwapDow = resolveTripleSwapDow(assetKey, opts);

  return trades.map(t => {
    const isTripleSwapNight = tripleSwapDow !== null && dowOf(t.date) === tripleSwapDow;
    const financingPct = (financingBpsPerNight / 100) * (isTripleSwapNight ? 3 : 1); // bps → %

    const netPct = t.grossPct - effectiveSpreadPct - effectiveSlipPct - financingPct;
    return {
      ...t,
      spreadCostPct: +effectiveSpreadPct.toFixed(4),
      slipCostPct: +effectiveSlipPct.toFixed(4),
      financingCostPct: +financingPct.toFixed(4),
      tripleSwap: isTripleSwapNight,
      netPct: +netPct.toFixed(4),
    };
  });
}

// Default cost-scale grid for the sensitivity sweep: 0% (pure gross) through
// 200% of the assumed defaults, finer-grained near 100% where the breakeven
// is expected to sit for a strategy whose gross is strongly positive but
// whose net (at costScale=1) has already been shown to be roughly breakeven.
export const DEFAULT_COST_SCALES = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0];

// ── Stage 04b — cost-sensitivity sweep ───────────────────────────────────────
//
// Re-applies costs at a grid of cost-scale multipliers (0x = free fills, 1x =
// the assumed defaults, 2x = double them) to the SAME already-built gross
// trades — no M1 rescanning, so this is cheap even at 2000+ trades. Answers
// "how far would spread/slip/financing have to fall (or rise) before net
// return crosses zero" — the natural follow-up once costs turn a strongly
// positive gross result negative net at the assumed defaults. Costs only ever
// subtract here, so totalReturnPct is non-increasing in costScale by
// construction; the breakeven is found by linear interpolation between the
// two grid points that bracket the sign change (none found = it doesn't
// cross anywhere in the scanned range, reported explicitly rather than
// guessed at).
export function costSensitivitySweep(grossTrades, assetKey, opts = {}) {
  if (!grossTrades.length) return null;
  const scales = opts.costScales || DEFAULT_COST_SCALES;
  const points = scales.map(costScale => {
    const netTrades = applyCosts(grossTrades, assetKey, { ...opts, costScale });
    const totalMult = netTrades.reduce((m, t) => m * (1 + t.netPct / 100), 1);
    const totalReturnPct = (totalMult - 1) * 100;
    const summ = summarizeTrades(netTrades.map(t => t.netPct), netTrades.map(t => t.date));
    return { costScale, totalReturnPct: +totalReturnPct.toFixed(3), sharpe: summ.sharpe, winRatePct: summ.winRate, profitFactor: summ.profitFactor };
  });

  let breakevenScale = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if ((a.totalReturnPct >= 0) !== (b.totalReturnPct >= 0)) {
      const frac = a.totalReturnPct / (a.totalReturnPct - b.totalReturnPct); // linear interpolation
      breakevenScale = +(a.costScale + frac * (b.costScale - a.costScale)).toFixed(3);
      break;
    }
  }
  const note = breakevenScale !== null ? null
    : (points[0].totalReturnPct < 0
        ? 'net return is already negative at costScale=0 (zero cost) — the gross effect itself is negative, not just cost-eroded'
        : `net return stays positive across the whole scanned range (0x–${scales[scales.length - 1]}x) — no breakeven found in this window`);

  return { points, breakevenScale, assumedScaleNote: 'costScale=1.0 is the engine\'s assumed default spread/slip/financing — see DEFAULT_COST_PCT/DEFAULT_SLIP_PCT/DEFAULT_FINANCING_BPS_PER_NIGHT', note };
}

// Default candidate exit times for the hold-duration sweep: the baseline
// 14:30 UK exit, in hourly steps up to London close (16:30 UK, the same
// window nasdaqConfig.js's `london` session uses).
export const DEFAULT_EXIT_TIMES = ['14:30', '15:30', '16:30'];

// Mirror-image candidates for the OTHER direction — exiting earlier than
// 14:30, in hourly steps back to London open (08:00 UK, same `london`
// window as above). Exiting this early means closing out well before the
// US cash-open volatility the strategy's own exitSlipMult assumption is
// modeling — see the exitTimeSweep note below.
export const DEFAULT_EARLY_EXIT_TIMES = ['14:30', '13:30', '12:30', '11:30', '10:30', '09:30', '08:00'];

// Which candidate is "the" baseline for a sweep, independent of where it
// sits in the caller's array (a combined earlier+later sweep may not have
// 14:30 first). Falls back to the first candidate if 14:30 isn't present.
function baselineExitTimeOf(exitTimes) {
  return exitTimes.includes('14:30') ? '14:30' : (exitTimes[0] ?? null);
}

// ── Stage 04c — exit-time (hold-duration) sweep ──────────────────────────────
//
// Unlike costSensitivitySweep (reuses already-built gross trades, cheap by
// construction), this DOES rescan the M1 data once per candidate exit time —
// moving the exit changes which bar is picked as the fill, not just a cost
// multiplier. Still cheap in practice: buildOvernightTrades is a handful of
// binary-search lookups per trading date, so a handful of candidate exit
// times means a handful of reruns of that, not a full re-backtest of
// anything expensive.
//
// Answers "does holding longer (or shorter) than the default 14:30 UK exit
// change the result?" — exitTimes can move either direction: later toward
// London close (DEFAULT_EXIT_TIMES) or earlier toward London open
// (DEFAULT_EARLY_EXIT_TIMES), or a caller-built combination of both. One
// documented simplification either way: applyCosts' exitSlipMult (widens
// the exit leg for "US cash-open volatility at 14:30 UK") is held fixed
// across every candidate exit time here, even though a candidate further
// from 14:30 — earlier OR later — sits further from the actual cash open.
// If anything that makes every off-baseline point here slightly
// conservative (still charging cash-open-level slippage for a fill that's
// actually calmer), not optimistic — not corrected here since a
// time-varying slippage curve would be a new, uncalibrated assumption of
// its own.
export function exitTimeSweep(packed, startEpoch, endEpoch, assetKey, buildOpts = {}, exitTimes = DEFAULT_EXIT_TIMES) {
  const points = exitTimes.map(exitTime => {
    const { trades: grossTrades } = buildOvernightTrades(packed, startEpoch, endEpoch, { ...buildOpts, exitTime });
    if (!grossTrades.length) {
      return { exitTime, trades: 0, totalReturnPct: null, sharpe: null, winRatePct: null, profitFactor: null, avgHoldHours: null };
    }
    const netTrades = applyCosts(grossTrades, assetKey, buildOpts);
    const totalMult = netTrades.reduce((m, t) => m * (1 + t.netPct / 100), 1);
    const totalReturnPct = (totalMult - 1) * 100;
    const summ = summarizeTrades(netTrades.map(t => t.netPct), netTrades.map(t => t.date));
    const avgHoldHours = grossTrades.reduce((s, t) => s + (t.exitEpoch - t.entryEpoch), 0) / grossTrades.length / 3600;
    return {
      exitTime, trades: grossTrades.length,
      totalReturnPct: +totalReturnPct.toFixed(3), sharpe: summ.sharpe, winRatePct: summ.winRate,
      profitFactor: summ.profitFactor, avgHoldHours: +avgHoldHours.toFixed(2),
    };
  });

  let best = null;
  for (const p of points) {
    if (p.totalReturnPct == null) continue;
    if (best == null || p.totalReturnPct > best.totalReturnPct) best = p;
  }

  return {
    points,
    bestExitTime: best?.exitTime ?? null,
    baselineExitTime: baselineExitTimeOf(exitTimes),
    note: 'exitSlipMult (the cash-open slippage widening) is held fixed across every candidate exit time — see module comment above exitTimeSweep.',
  };
}

// ── Buy & hold benchmark ─────────────────────────────────────────────────────

// Continuous hold from the first trade's entry to the last trade's exit, same
// fill convention (last-tick-at-or-before) applied at both endpoints.
// totalPct / cagrPct stay GROSS (price to price): the stage-03 mirror identity
// is a gross price identity and compares against them. netTotalPct / netCagrPct
// are the like-for-like figures — stage 3 requires the benchmark on the same
// footing as the strategy, and a CFD held continuously pays financing too.
//
// A continuously-held CFD is charged every weeknight with one night a week
// charged triple to cover the weekend: 7 nights a week either way, so the
// charge is applied once per CALENDAR day and compounded, not subtracted as a
// lump. Pass assetKey to get the net figures; without it they are null and the
// caller gets the gross-only object it always got.
export function buildBuyHoldBenchmark(packed, trades, maxGapSec = 1800, assetKey = null, opts = {}) {
  if (!trades.length) return null;
  const first = trades[0], last = trades[trades.length - 1];
  const startFill = priceAt(packed, first.entryEpoch, maxGapSec);
  const endFill   = priceAt(packed, last.exitEpoch, maxGapSec);
  if (!startFill || !endFill) return null;
  const grossMult = endFill.price / startFill.price;
  const totalPct = (grossMult - 1) * 100;
  const years = Math.max((last.exitEpoch - first.entryEpoch) / (365.25 * 86400), 1 / 365.25);
  const cagrPct = (Math.pow(grossMult, 1 / years) - 1) * 100;

  const bps = assetKey == null ? null : ((opts.costScale ?? 1) * (opts.financingBpsPerNight?.[assetKey]
    ?? MEASURED_COSTS[assetKey]?.financingBpsPerNight ?? DEFAULT_FINANCING_BPS_PER_NIGHT[assetKey] ?? null));
  let netTotalPct = null, netCagrPct = null, financingNights = null;
  if (bps != null && Number.isFinite(bps)) {
    financingNights = Math.max(0, Math.round((last.exitEpoch - first.entryEpoch) / 86400));
    const netMult = grossMult * Math.pow(1 - (bps / 100) / 100, financingNights);
    netTotalPct = (netMult - 1) * 100;
    netCagrPct = (Math.pow(Math.max(netMult, 1e-12), 1 / years) - 1) * 100;
  }

  return {
    startDate: first.date, endDate: last.exitDate,
    startPrice: startFill.price, endPrice: endFill.price,
    totalPct: +totalPct.toFixed(3), cagrPct: +cagrPct.toFixed(3), years: +years.toFixed(2),
    netTotalPct: netTotalPct === null ? null : +netTotalPct.toFixed(3),
    netCagrPct: netCagrPct === null ? null : +netCagrPct.toFixed(3),
    financingNights, financingBpsPerNight: bps === null ? null : +bps.toFixed(3),
  };
}

// Buy & hold's own full-calendar-day return series, marked at the SAME 20:00
// UK checkpoint the overnight trades already use: bh(D_i) = price(D_i,20:00) /
// price(D_{i-1},20:00) − 1, where D_{i-1} is the previous valid entry date
// (not necessarily 1 calendar day earlier if a day was skipped). Deliberately
// NOT the same window as any single overnight trade (that would just equal
// the overnight gross return by construction) — see module header.
export function buyHoldDailyReturns(trades) {
  const out = [];
  for (let i = 1; i < trades.length; i++) {
    const prev = trades[i - 1], cur = trades[i];
    out.push({ date: cur.date, pct: ((cur.entryPrice / prev.entryPrice) - 1) * 100 });
  }
  return out;
}

export function correlationToBuyHold(trades) {
  const bh = buyHoldDailyReturns(trades);
  const bhByDate = new Map(bh.map(b => [b.date, b.pct]));
  const xs = [], ys = [];
  for (const t of trades) {
    const b = bhByDate.get(t.date);
    if (b === undefined) continue;
    xs.push(t.grossPct); ys.push(b);
  }
  if (xs.length < 2) return { n: xs.length, r: null };
  const mx = mean(xs), my = mean(ys);
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  return { n: xs.length, r: den > 1e-12 ? +(num / den).toFixed(3) : 0 };
}

// ── Stage 05 — measure ───────────────────────────────────────────────────────

function longestLosingStreak(pnls) {
  let best = 0, cur = 0;
  for (const x of pnls) { if (x < 0) { cur++; best = Math.max(best, cur); } else cur = 0; }
  return best;
}

// Equity curve from compounding net-per-trade returns, one point per closed
// trade (keyed by exit date — when the P&L books).
export function buildEquityCurve(netTrades, startEquity = 100) {
  let equity = startEquity;
  const curve = [];
  for (const t of netTrades) {
    equity *= (1 + t.netPct / 100);
    curve.push({ date: t.exitDate, equity: +equity.toFixed(6) });
  }
  return curve;
}

// Worst peak→trough→recovery drawdown, WITH duration in calendar days
// (recovery = the equity curve first re-touching the pre-drawdown peak; null
// `recovered` means still in drawdown at the end of the series).
export function maxDrawdownWithDuration(curve) {
  if (!curve.length) return { maxDDPct: 0, start: null, trough: null, recovered: null, durationDays: 0, stillInDrawdown: false };
  let runPeak = curve[0].equity, runPeakDate = curve[0].date;
  let inDD = false, ddPeakDate = null, troughEquity = Infinity, troughDate = null;
  let worstDD = 0, worstStart = null, worstTrough = null, worstRecover = null;
  for (const pt of curve) {
    if (pt.equity >= runPeak) {
      if (inDD) {
        const dd = (troughEquity - runPeak) / runPeak;
        if (dd < worstDD) { worstDD = dd; worstStart = ddPeakDate; worstTrough = troughDate; worstRecover = pt.date; }
      }
      runPeak = pt.equity; runPeakDate = pt.date; inDD = false; troughEquity = Infinity;
    } else {
      if (!inDD) { inDD = true; ddPeakDate = runPeakDate; troughEquity = pt.equity; troughDate = pt.date; }
      else if (pt.equity < troughEquity) { troughEquity = pt.equity; troughDate = pt.date; }
    }
  }
  if (inDD) {
    const dd = (troughEquity - runPeak) / runPeak;
    if (dd < worstDD) { worstDD = dd; worstStart = ddPeakDate; worstTrough = troughDate; worstRecover = null; }
  }
  const durationDays = worstStart ? daysBetween(worstStart, worstRecover || worstTrough) : 0;
  return {
    maxDDPct: +(worstDD * 100).toFixed(2),
    start: worstStart, trough: worstTrough, recovered: worstRecover,
    durationDays, stillInDrawdown: !!worstStart && !worstRecover,
  };
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Per-entry-weekday breakdown of the net trade series — the direct,
// zero-new-infrastructure check of "is a specific night (e.g. triple-swap
// Wednesday) dragging the whole result down, and would skipping it help."
// Only Sun-Thu ever have trades by construction (buildTradingDates excludes
// Fri/Sat), so those are the only rows that can be non-empty.
export function weekdayBreakdown(netTrades) {
  const byDow = new Map();
  for (const t of netTrades) {
    const dow = dowOf(t.date);
    if (!byDow.has(dow)) byDow.set(dow, []);
    byDow.get(dow).push(t);
  }
  return [...byDow.keys()].sort().map(dow => {
    const rows = byDow.get(dow);
    const netPcts = rows.map(t => t.netPct);
    const grossPcts = rows.map(t => t.grossPct);
    return {
      dow,
      weekday: WEEKDAY_NAMES[dow],
      trades: rows.length,
      // Net (the tradable number) and gross (price action alone, before any
      // cost) side by side — this is what separates "Wednesday's price
      // action is unusual" from "Wednesday just pays more in fees for
      // otherwise ordinary price action". Both are compounded totals so they
      // can be compared apples-to-apples with the other weekday rows.
      avgNetPct: +mean(netPcts).toFixed(4),
      compoundedTotalPct: +compoundPct(netPcts).toFixed(3),
      avgGrossPct: +mean(grossPcts).toFixed(4),
      compoundedGrossPct: +compoundPct(grossPcts).toFixed(3),
      winRatePct: +(winRateOf(netPcts) * 100).toFixed(1),
      profitFactor: +profitFactorOf(netPcts).toFixed(3),
      // Cost decomposition, per-trade average — spread/slip are the SAME
      // baseline every night (a triple-swap night doesn't widen them);
      // financing is the one line item that actually changes by weekday.
      avgSpreadCostPct: +mean(rows.map(t => t.spreadCostPct ?? 0)).toFixed(4),
      avgSlipCostPct: +mean(rows.map(t => t.slipCostPct ?? 0)).toFixed(4),
      avgFinancingCostPct: +mean(rows.map(t => t.financingCostPct ?? 0)).toFixed(4),
      tripleSwapNights: rows.filter(t => t.tripleSwap).length,
    };
  });
}

// One comparison table for an instrument: overnight (gross+net) metrics,
// alongside buy & hold, exposure and correlation — everything stage 05 asks for.
export function computeMetricsTable(netTrades, benchmark) {
  if (!netTrades.length) return null;
  const grossPcts = netTrades.map(t => t.grossPct);
  const netPcts   = netTrades.map(t => t.netPct);
  const dates     = netTrades.map(t => t.date);
  const equityCurve = buildEquityCurve(netTrades);
  const dd = maxDrawdownWithDuration(equityCurve);
  const finalEquity = equityCurve.length ? equityCurve[equityCurve.length - 1].equity : 100;
  const first = netTrades[0], last = netTrades[netTrades.length - 1];
  const years = Math.max((last.exitEpoch - first.entryEpoch) / (365.25 * 86400), 1 / 365.25);
  const totalReturnPct = +((finalEquity / 100 - 1) * 100).toFixed(3);
  const cagrPct = +((Math.pow(finalEquity / 100, 1 / years) - 1) * 100).toFixed(3);

  const netSummary = summarizeTrades(netPcts, dates); // sharpe/sortino-adjacent, PF, win rate, VaR/CVaR, per-trade-Sharpe-annualised

  const heldSeconds = netTrades.reduce((s, t) => s + (t.exitEpoch - t.entryEpoch), 0);
  const elapsedSeconds = last.exitEpoch - first.entryEpoch;
  const exposureFraction = elapsedSeconds > 0 ? heldSeconds / elapsedSeconds : 0;
  // Naive linear "what if scaled to 100% time in market" — an approximation,
  // not a re-compounded figure. Labeled as such downstream.
  const returnPerUnitExposure = exposureFraction > 1e-9 ? +(totalReturnPct / exposureFraction).toFixed(3) : null;

  const corr = correlationToBuyHold(netTrades);

  // Buy & hold equity curve, date-aligned with the overnight curve above (for
  // the stage-05 gate: "plot both equity curves on one chart, drawdown under").
  // Built by compounding buyHoldDailyReturns from the same starting equity —
  // NOT the same window as any single overnight trade (see module header).
  let bhEquity = 100;
  const buyHoldEquityCurve = [{ date: first.date, equity: 100 }];
  for (const b of buyHoldDailyReturns(netTrades)) {
    bhEquity *= (1 + b.pct / 100);
    buyHoldEquityCurve.push({ date: b.date, equity: +bhEquity.toFixed(6) });
  }

  return {
    trades: netTrades.length,
    totalReturnPct, cagrPct,
    maxDrawdown: dd,
    sharpe: +sharpeRatio(netPcts, netSummary.tradesPerYr).toFixed(3),
    sortino: +sortinoRatio(netPcts, netSummary.tradesPerYr).toFixed(3),
    calmar: +calmar(cagrPct, dd.maxDDPct).toFixed(3),
    winRatePct: netSummary.winRate,
    profitFactor: netSummary.profitFactor,
    avgWinPct: +(mean(netPcts.filter(x => x > 0)) || 0).toFixed(3),
    avgLossPct: +(mean(netPcts.filter(x => x < 0)) || 0).toFixed(3),
    largestWinPct: +Math.max(...netPcts).toFixed(3),
    largestLossPct: +Math.min(...netPcts).toFixed(3),
    longestLosingStreak: longestLosingStreak(netPcts),
    stdDevPct: +stdev(netPcts, 0).toFixed(3),
    grossTotalReturnPct: +((grossPcts.reduce((mult, g) => mult * (1 + g / 100), 1) - 1) * 100).toFixed(3),
    exposure: {
      avgHoldHours: +(mean(netTrades.map(t => (t.exitEpoch - t.entryEpoch) / 3600))).toFixed(2),
      exposureFraction: +exposureFraction.toFixed(4),
      returnPerUnitExposurePct: returnPerUnitExposure,
      note: 'returnPerUnitExposure = totalReturnPct / exposureFraction — a naive linear scale-up, not re-compounded at higher exposure.',
    },
    correlationToBuyHold: corr,
    benchmark,
    equityCurve,
    buyHoldEquityCurve,
    detail: netSummary,
  };
}

// ── Stage 06 — CSV export (exact 3-column schemas, house convention) ────────

const csvNum = x => (Number.isFinite(x) ? x.toFixed(2) : '0.00');

// % Returns schema (the task's primary format): Date,Return %,MAE %
export function toCsvReturns(netTrades) {
  const lines = ['Date,Return %,MAE %'];
  for (const t of netTrades) lines.push(`${t.date},${csvNum(t.netPct)},${csvNum(t.maePct)}`);
  return lines.join('\n');
}

// R-Multiples schema: date,R,MAE (R). No native stop/risk concept exists in
// this strategy (fixed notional, no SL) — R-unit is DELIBERATELY defined as a
// fixed 1% of notional per trade, matching the account-size convention used
// for the Currency P&L export below. Per CLAUDE.md's degenerate-case note:
// because R-unit is a fixed % and the $ P&L export uses the SAME fixed % of
// the SAME notional, the R column is numerically redundant with % Return
// here — stated plainly rather than hidden.
export function toCsvRMultiples(netTrades, riskPctOfNotional = 1) {
  const lines = ['date,R,MAE (R)'];
  for (const t of netTrades) {
    const r = t.netPct / riskPctOfNotional;
    const maeR = t.maePct / riskPctOfNotional;
    lines.push(`${t.date},${r.toFixed(2)},${maeR.toFixed(2)}`);
  }
  return lines.join('\n');
}

// Currency P&L schema: Trade Date,PnL ($),Risk ($)
export function toCsvCurrency(netTrades, accountSize = DEFAULT_ACCOUNT_SIZE, notionalPerTrade = accountSize, riskPctOfNotional = 1) {
  const lines = ['Trade Date,PnL ($),Risk ($)'];
  for (const t of netTrades) {
    const pnl = (t.netPct / 100) * notionalPerTrade;
    const risk = (riskPctOfNotional / 100) * notionalPerTrade;
    lines.push(`${t.date},${pnl.toFixed(2)},${risk.toFixed(2)}`);
  }
  return lines.join('\n');
}

// Combined pass: blends N instruments' net-trade series into one equal-weight
// synthetic portfolio, one row per date present in ANY instrument. On a date
// only one instrument trades, that leg's own return/MAE is used unweighted
// (equivalent to holding cash on the other leg that night).
export function combineInstruments(byInstrument /* { key: netTrades[] } */) {
  const byDate = new Map();
  for (const [key, trades] of Object.entries(byInstrument)) {
    for (const t of trades) {
      if (!byDate.has(t.date)) byDate.set(t.date, []);
      byDate.get(t.date).push({ key, netPct: t.netPct, maePct: t.maePct });
    }
  }
  const dates = [...byDate.keys()].sort();
  return dates.map(date => {
    const legs = byDate.get(date);
    return {
      date,
      netPct: +(mean(legs.map(l => l.netPct))).toFixed(4),
      maePct: +(mean(legs.map(l => l.maePct))).toFixed(2),
      legs: legs.map(l => l.key),
    };
  });
}

// ── Cross-instrument diversification analysis (walk-forward + IS/OOS) ──────
//
// The combined pass's headline number (equal-weight blend beats each single
// leg) is a single full-history statistic — exactly the kind of number
// Lego Principle 5 says isn't evidence on its own. This section asks two
// separate honesty questions of it:
//   1. Walk-forward: does the blend beat the stronger leg EVERY year, or is
//      the full-sample number carried by one or two unusual years (the
//      "yearly heatmap" concentration check)?
//   2. True IS/OOS: split the whole run at one calendar date (same boundary
//      for both legs, no leakage) and see whether the diversification effect
//      — and the gold/nq correlation that drives it — survives on data after
//      the split, not just across the full history that already includes it.

function compoundPct(pcts) {
  return (pcts.reduce((m, x) => m * (1 + x / 100), 1) - 1) * 100;
}

const yearOf = dateStr => dateStr.slice(0, 4);

// Pearson correlation between two date-keyed {date, pct} series — generic
// version of correlationToBuyHold's inline math, reused here for gold-vs-nq.
function pearsonByDate(seriesA, seriesB) {
  const bByDate = new Map(seriesB.map(s => [s.date, s.pct]));
  const xs = [], ys = [];
  for (const a of seriesA) {
    const b = bByDate.get(a.date);
    if (b === undefined) continue;
    xs.push(a.pct); ys.push(b);
  }
  if (xs.length < 2) return { n: xs.length, r: null };
  const mx = mean(xs), my = mean(ys);
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my; num += dx * dy; dx2 += dx * dx; dy2 += dy * dy; }
  const den = Math.sqrt(dx2 * dy2);
  return { n: xs.length, r: den > 1e-12 ? +(num / den).toFixed(3) : 0 };
}

// One row per calendar year present in either leg: gold/nq/combined net %,
// trade counts, the year's gold-nq correlation, and whether the blend beat
// the better leg / the worse leg that specific year (not the full-history
// average of those comparisons).
export function yearlyDiversificationBreakdown(goldTrades, nqTrades) {
  const years = [...new Set([...goldTrades.map(t => yearOf(t.date)), ...nqTrades.map(t => yearOf(t.date))])].sort();
  const goldByYear = new Map(), nqByYear = new Map();
  for (const t of goldTrades) { const y = yearOf(t.date); if (!goldByYear.has(y)) goldByYear.set(y, []); goldByYear.get(y).push(t); }
  for (const t of nqTrades) { const y = yearOf(t.date); if (!nqByYear.has(y)) nqByYear.set(y, []); nqByYear.get(y).push(t); }

  return years.map(y => {
    const g = goldByYear.get(y) || [], n = nqByYear.get(y) || [];
    const gPct = g.length ? compoundPct(g.map(t => t.netPct)) : null;
    const nPct = n.length ? compoundPct(n.map(t => t.netPct)) : null;
    const combined = combineInstruments({ gold: g, nq: n });
    const cPct = combined.length ? compoundPct(combined.map(c => c.netPct)) : null;
    const corr = pearsonByDate(
      g.map(t => ({ date: t.date, pct: t.netPct })),
      n.map(t => ({ date: t.date, pct: t.netPct })),
    );
    const legPcts = [gPct, nPct].filter(x => x !== null);
    const betterLeg = legPcts.length ? Math.max(...legPcts) : null;
    const worseLeg = legPcts.length ? Math.min(...legPcts) : null;
    return {
      year: y,
      goldNetPct: gPct !== null ? +gPct.toFixed(2) : null,
      nqNetPct: nPct !== null ? +nPct.toFixed(2) : null,
      combinedNetPct: cPct !== null ? +cPct.toFixed(2) : null,
      goldTrades: g.length, nqTrades: n.length,
      correlation: corr.r,
      beatBetterLeg: cPct !== null && betterLeg !== null ? cPct > betterLeg : null,
      beatWorseLeg: cPct !== null && worseLeg !== null ? cPct > worseLeg : null,
    };
  });
}

// True chronological in-sample / out-of-sample split (Lego Principle 5 — no
// number here is evidence without this). Splits at ONE calendar date derived
// from the shared overlap window (not per-leg trade count, so gold, nq and
// the combined blend all see the identical boundary — no leakage from one
// leg's density differing from the other's). oosFrac=0.4 matches
// honestForecastEngine.js's summarizeSplit default.
export function diversificationIsOosSplit(goldTrades, nqTrades, overlapWindow, oosFrac = 0.4) {
  const splitEpoch = overlapWindow.start + (1 - oosFrac) * (overlapWindow.end - overlapWindow.start);
  const splitDate = localDateString(new Date(splitEpoch * 1000), UK_TZ);
  const bucket = trades => ({ is: trades.filter(t => t.date < splitDate), oos: trades.filter(t => t.date >= splitDate) });
  const g = bucket(goldTrades), n = bucket(nqTrades);

  const summarizeHalf = (gSet, nSet) => {
    const gPct = gSet.length ? compoundPct(gSet.map(t => t.netPct)) : null;
    const nPct = nSet.length ? compoundPct(nSet.map(t => t.netPct)) : null;
    const combined = combineInstruments({ gold: gSet, nq: nSet });
    const cPct = combined.length ? compoundPct(combined.map(c => c.netPct)) : null;
    const sharpeOf = (rows, pctKey, dateKey) => rows.length >= 2 ? summarizeTrades(rows.map(r => r[pctKey]), rows.map(r => r[dateKey])).sharpe : null;
    const corr = pearsonByDate(
      gSet.map(t => ({ date: t.date, pct: t.netPct })),
      nSet.map(t => ({ date: t.date, pct: t.netPct })),
    );
    return {
      goldTrades: gSet.length, nqTrades: nSet.length, combinedRows: combined.length,
      goldNetPct: gPct !== null ? +gPct.toFixed(2) : null,
      nqNetPct: nPct !== null ? +nPct.toFixed(2) : null,
      combinedNetPct: cPct !== null ? +cPct.toFixed(2) : null,
      goldSharpe: sharpeOf(gSet, 'netPct', 'date'),
      nqSharpe: sharpeOf(nSet, 'netPct', 'date'),
      combinedSharpe: sharpeOf(combined, 'netPct', 'date'),
      correlation: corr.r,
    };
  };

  return { splitDate, oosFrac, inSample: summarizeHalf(g.is, n.is), outOfSample: summarizeHalf(g.oos, n.oos) };
}

// ── Stage 07 — prop-firm rule check ─────────────────────────────────────────

// Group a per-day equity series into contiguous breach episodes (start/end/
// trough), instead of only the single worst one — "when it failed the gate"
// needs the whole event log, not just the first or worst occurrence.
function breachEpisodes(series, isBreached) {
  const episodes = [];
  let cur = null;
  for (let i = 0; i < series.length; i++) {
    if (isBreached(series[i], i, series)) {
      if (!cur) cur = [];
      cur.push(series[i]);
    } else if (cur) {
      episodes.push(cur); cur = null;
    }
  }
  if (cur) episodes.push(cur);
  return episodes.map(days => {
    const trough = days.reduce((min, p) => (p.equity < min.equity ? p : min), days[0]);
    return {
      startDay: days[0].day, endDay: days[days.length - 1].day,
      days: days.length,
      troughDay: trough.day, troughEquity: +trough.equity.toFixed(2),
    };
  });
}

// Equity bound used for the rule checks. A prop firm's daily loss limit and
// drawdown line are tested on the account as it stood at its WORST, not only on
// where each trade closed — the task is explicit that the toolkit uses the MAE
// for this, and a trade that closed in profit can still have broken a daily cap
// on the way down. 'intraday' (the default since 2026-12-17) walks each day to
// min(close, worst), where a trade's worst is its MAE less the costs it pays.
// 'closed' is the old behaviour, kept for comparison: it reads roughly twice
// the pass rate at size (study: NQ 3x, 37% closed-only against 13% intraday).
function worstPctOf(t) {
  const costs = (t.spreadCostPct || 0) + (t.slipCostPct || 0) + (t.financingCostPct || 0);
  const mae = Number.isFinite(t.maePct) ? t.maePct - costs : t.netPct;
  return Math.min(t.netPct, mae);
}

export function runPropFirmRuleCheck(netTrades, ruleset = DEFAULT_RULESET, opts = {}) {
  if (!netTrades.length) return null;
  const rs = { ...DEFAULT_RULESET, ...ruleset };
  const equityBasis = opts.equityBasis === 'closed' ? 'closed' : 'intraday';
  const sorted = netTrades.slice().sort((a, b) => a.exitDate < b.exitDate ? -1 : 1);

  // Aggregate P&L by the day it CLOSES (exit date) — when it books.
  const byDay = new Map();
  const worstByDay = new Map();
  for (const t of sorted) {
    byDay.set(t.exitDate, (byDay.get(t.exitDate) || 0) + t.netPct);
    worstByDay.set(t.exitDate, (worstByDay.get(t.exitDate) || 0) + worstPctOf(t));
  }
  const dayDates = [...byDay.keys()].sort();

  let equity = 100, peak = 100;
  let dailyLossBreach = null, staticDDBreach = null, trailingDDBreach = null;
  let profitTargetHitDate = null, profitTargetTradingDays = null;
  const dailyEquityStart = new Map();
  const dailyLossBreachEvents = [];
  const equitySeries = []; // [{day, equity, peak}] — the full daily equity path, for episode grouping below

  for (let i = 0; i < dayDates.length; i++) {
    const day = dayDates[i];
    const startEquity = equity;
    dailyEquityStart.set(day, startEquity);
    const closeEquity = startEquity * (1 + byDay.get(day) / 100);
    // The low-water mark the firm would have seen during the day.
    const lowEquity = equityBasis === 'closed'
      ? closeEquity
      : Math.min(closeEquity, startEquity * (1 + worstByDay.get(day) / 100));
    equity = closeEquity;
    const dayLossPct = ((lowEquity - startEquity) / startEquity) * 100;
    if (dayLossPct <= -rs.dailyLossLimitPct) {
      const ev = { day, dayLossPct: +dayLossPct.toFixed(2), closePct: +(((closeEquity - startEquity) / startEquity) * 100).toFixed(2) };
      dailyLossBreachEvents.push(ev);
      if (!dailyLossBreach) dailyLossBreach = ev;
    }

    if (!staticDDBreach && lowEquity <= 100 * (1 - rs.maxDrawdownStaticPct / 100)) staticDDBreach = { day, equity: +lowEquity.toFixed(2) };

    peak = Math.max(peak, equity);
    if (!trailingDDBreach && lowEquity <= peak * (1 - rs.maxDrawdownTrailingPct / 100)) trailingDDBreach = { day, equity: +lowEquity.toFixed(2), peak: +peak.toFixed(2) };
    equitySeries.push({ day, equity, peak, lowEquity });

    if (!profitTargetHitDate && equity >= 100 * (1 + rs.profitTargetPct / 100)) {
      profitTargetHitDate = day;
      profitTargetTradingDays = i + 1;
    }
  }

  // Full breach-event logs (not just the first/worst occurrence) — grouped
  // into contiguous episodes so a multi-year drawdown reads as one event,
  // not hundreds of daily rows.
  const staticDrawdownEpisodes = breachEpisodes(equitySeries, pt => pt.lowEquity <= 100 * (1 - rs.maxDrawdownStaticPct / 100));
  const trailingDrawdownEpisodes = breachEpisodes(equitySeries, pt => pt.lowEquity <= pt.peak * (1 - rs.maxDrawdownTrailingPct / 100));

  // Consistency: best single day's profit ÷ total profit, over the window up
  // to the target date (or the whole series if the target was never reached).
  const endIdx = profitTargetHitDate ? dayDates.indexOf(profitTargetHitDate) + 1 : dayDates.length;
  const windowDays = dayDates.slice(0, endIdx);
  const dayPnlPct = windowDays.map(day => byDay.get(day));
  const totalProfitPct = dayPnlPct.reduce((s, x) => s + Math.max(x, 0), 0);
  const bestDayPct = windowDays.length ? Math.max(...dayPnlPct) : 0;
  const consistencyRatio = totalProfitPct > 1e-9 ? (bestDayPct / totalProfitPct) * 100 : null;
  const consistencyBreach = consistencyRatio !== null && consistencyRatio > rs.consistencyCapPct;

  const ddBreach = rs.ddMode === 'static' ? staticDDBreach : trailingDDBreach;
  const timeExpired = rs.profitTargetDays > 0 && profitTargetTradingDays !== null && profitTargetTradingDays > rs.profitTargetDays;

  return {
    ruleset: rs,
    equityBasis,                    // 'intraday' (MAE-bounded) | 'closed'
    tradingDays: dayDates.length,
    finalEquity: +equity.toFixed(2),
    dailyLossBreach,
    dailyLossBreachEvents,          // EVERY day that breached, not just the first
    staticDrawdown: staticDDBreach,
    trailingDrawdown: trailingDDBreach,
    staticDrawdownEpisodes,         // EVERY contiguous static-DD breach episode
    trailingDrawdownEpisodes,       // EVERY contiguous trailing-DD breach episode
    activeDrawdownRule: rs.ddMode,
    activeDrawdownBreach: ddBreach,
    activeDrawdownEpisodes: rs.ddMode === 'static' ? staticDrawdownEpisodes : trailingDrawdownEpisodes,
    profitTargetHitDate,
    profitTargetTradingDays,
    profitTargetWithinTimeLimit: profitTargetHitDate ? !timeExpired : null,
    consistency: { bestDayPct: +bestDayPct.toFixed(2), totalProfitToTargetPct: +totalProfitPct.toFixed(2), ratioPct: consistencyRatio !== null ? +consistencyRatio.toFixed(1) : null, breach: consistencyBreach },
    verdict: {
      dailyLoss: !dailyLossBreach,
      drawdown: !ddBreach,
      profitTargetReachedInTime: profitTargetHitDate ? !timeExpired : false,
      consistency: !consistencyBreach,
      wouldPassOnHistoricalData: !dailyLossBreach && !ddBreach && !!profitTargetHitDate && !timeExpired && !consistencyBreach,
    },
  };
}

// D1 (UTC calendar day) OHLC resample directly off the packed typed arrays —
// for the overview chart. Deliberately NOT routed through barUtils.resampleTo
// (which materializes a bar-object array first): at 3.6M+ M1 rows over a full
// history, that intermediate array is the memory-heavy part this avoids.
export function resampleDailyFromPacked(packed) {
  const { n, times, opens, highs, lows, closes } = packed;
  if (!n) return [];
  const out = [];
  let bucketStart = times[0] - (times[0] % 86400);
  let o = opens[0], h = highs[0], l = lows[0], c = closes[0];
  for (let i = 1; i < n; i++) {
    const b = times[i] - (times[i] % 86400);
    if (b !== bucketStart) {
      out.push({ time: bucketStart, open: o, high: h, low: l, close: c });
      bucketStart = b; o = opens[i]; h = highs[i]; l = lows[i]; c = closes[i];
    } else {
      if (highs[i] > h) h = highs[i];
      if (lows[i] < l) l = lows[i];
      c = closes[i];
    }
  }
  out.push({ time: bucketStart, open: o, high: h, low: l, close: c });
  return out;
}

// ── Research filters (owner request 2026-11-02) ──────────────────────────────
// Filters that have been through a pre-registered test can be switched on as
// REAL rules: a filtered-out night is never entered, so every downstream number
// (metrics, rule check, CSVs) uses the filtered series, like skipWeekdays.
// Every input is known at the 20:00 UK entry: it comes from NY-close (17:00 NY)
// daily bars that closed BEFORE the entry minute. Definitions mirror
// scripts/overnight-vol-regime/run.py (forge/OVERNIGHT_VOL_REGIME_PREREG.md):
//   volPct   RV20 (20 daily log returns) as a mid-rank percentile of the
//            previous 252 RV20 values, through the last completed close.
//   sigmaPct EWMA (lambda 0.94) daily sigma, %, same cut-off.
// Filters still waiting for their own prereg (previous-session return,
// pre-FOMC) are deliberately NOT here: putting them on a page would show their
// result before the test is scored.

const _nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false,
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' });
const _nyOffsetCache = new Map();
function nyOffsetHours(tSec) {   // same as voteAtlasV4Lines.js (not imported: that module pulls in the forecast stack)
  const hourKey = Math.floor(tSec / 3600);
  let off = _nyOffsetCache.get(hourKey);
  if (off === undefined) {
    const p = Object.fromEntries(_nyFmt.formatToParts(new Date(hourKey * 3600_000)).map(x => [x.type, x.value]));
    const localAsUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24) / 1000;
    off = Math.round((localAsUtc - hourKey * 3600) / 3600);
    _nyOffsetCache.set(hourKey, off);
  }
  return off;
}

// NY-close day closes: [{ endSec, close }] where endSec is the 17:00 NY instant the
// day closed. Stub days (< 60 bars: holidays, Sunday opens) are dropped (data-rules).
export function nyCloseDayCloses(packed) {
  const out = [];
  let curDay = null, endSec = 0, close = 0, n = 0;
  for (let i = 0; i < packed.n; i++) {
    const t = packed.times[i];
    const shift = (nyOffsetHours(t) + 7) * 3600;
    const day = Math.floor((t + shift) / 86400);
    if (day !== curDay) {
      if (curDay !== null && n >= 60) out.push({ endSec, close });
      curDay = day; n = 0; endSec = (day + 1) * 86400 - shift;
    }
    close = packed.closes[i]; n++;
  }
  if (curDay !== null && n >= 60) out.push({ endSec, close });
  return out;
}

function pct252(v) {
  const x = new Array(v.length).fill(null);
  for (let i = 252; i < v.length; i++) {
    if (v[i] == null) continue;
    let lt = 0, eq = 0, ok = true;
    for (let j = i - 252; j < i; j++) {
      if (v[j] == null) { ok = false; break; }
      if (v[j] < v[i]) lt++; else if (v[j] === v[i]) eq++;
    }
    if (ok) x[i] = (lt + 0.5 * eq) / 252;
  }
  return x;
}

// Attach volPct, sigmaPct and sigmaMedPct (expanding median of sigma known by
// then, for vol-target sizing) to each trade. null where history is too short.
export function nightVolFeatures(packed, trades) {
  const days = nyCloseDayCloses(packed);
  const n = days.length;
  const lr = days.map((d, i) => (i ? Math.log(d.close / days[i - 1].close) : null));
  const sig = new Array(n).fill(null), rv = new Array(n).fill(null), med = new Array(n).fill(null);
  let ew = null;
  const sorted = [];
  for (let i = 1; i < n; i++) {
    ew = ew === null ? lr[i] ** 2 : 0.94 * ew + 0.06 * lr[i] ** 2;
    if (i >= 60) sig[i] = Math.sqrt(ew) * 100;
    if (i >= 20) {
      let s = 0;
      for (let j = i - 19; j <= i; j++) s += lr[j] ** 2;
      rv[i] = Math.sqrt(252 * s / 20);
    }
    if (sig[i] !== null) {
      sorted.splice(bisect(sorted, sig[i]), 0, sig[i]);
      if (sorted.length >= 60) {
        const m = sorted.length;
        med[i] = m % 2 ? sorted[(m - 1) / 2] : (sorted[m / 2 - 1] + sorted[m / 2]) / 2;
      }
    }
  }
  const x = pct252(rv);
  const ends = days.map(d => d.endSec);
  return trades.map(t => {
    const i = bisect(ends, t.entryEpoch + 1) - 1;   // last day closed at or before entry
    return { ...t, volPct: i >= 0 ? x[i] : null, sigmaPct: i >= 0 ? sig[i] : null, sigmaMedPct: i >= 0 ? med[i] : null };
  });
}

// Banked evidence for each filter, shown beside its result so a backtest number
// is never read without the scored verdict.
export const RESEARCH_FILTER_EVIDENCE = {
  volRegime: { id: 'overnight-vol-regime-nq / -gold', verdict: 'UNDERPOWERED, large effect ruled out', date: '2026-11-02',
    text: 'Return per unit of risk is flat across vol regimes on both NQ (slope +0.015 [-0.052, +0.080]) and gold (+0.001 [-0.101, +0.097]). Busy nights earn more % only because they risk more. A vol on/off filter has no scored support.' },
  volTarget: { id: 'vol-target, vol-managed-mm', verdict: 'validated as a risk tool; no Sharpe gain shown', date: '2026-11-02',
    text: 'Sizing by 1/sigma keeps return per unit of risk and cuts the worst drawdowns; it is not a return enhancer.' },
};

// Split trades into kept/skipped by the vol filter and attach sizing weights.
export function applyResearchFilters(featTrades, opts = {}) {
  const f = opts.volFilter, sizing = opts.sizing;
  const kept = [], skipped = [];
  for (const t of featTrades) {
    if (f) {
      if (t.volPct == null) { skipped.push({ date: t.date, leg: 'overnight-entry', reason: 'skipped by filter: not enough vol history yet (needs ~272 days)' }); continue; }
      if (t.volPct < f.minPct || t.volPct > f.maxPct) {
        skipped.push({ date: t.date, leg: 'overnight-entry', reason: `skipped by filter: vol percentile outside ${Math.round(f.minPct * 100)}-${Math.round(f.maxPct * 100)}` });
        continue;
      }
    }
    const w = sizing === 'volTarget' && t.sigmaPct && t.sigmaMedPct ? Math.min(2, t.sigmaMedPct / t.sigmaPct) : 1;
    kept.push({ ...t, weight: +w.toFixed(4) });
  }
  return { kept, skipped };
}

// Scale a costed trade by its position weight (vol-target sizing).
function scaleTrade(t) {
  const w = t.weight ?? 1;
  if (w === 1) return t;
  const r = v => +(v * w).toFixed(4);
  return { ...t, grossPct: r(t.grossPct), netPct: r(t.netPct), maePct: r(t.maePct),
    spreadCostPct: r(t.spreadCostPct), slipCostPct: r(t.slipCostPct), financingCostPct: r(t.financingCostPct) };
}

function nightStats(rets, nightsPerYr) {
  const n = rets.length;
  const m = rets.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(rets.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(n - 1, 1));
  const total = (rets.reduce((e, v) => e * (1 + v / 100), 1) - 1) * 100;
  return { sharpe: sd > 0 ? m / sd * Math.sqrt(nightsPerYr) : null, totalPct: total };
}

// Filter/sizing report vs the unfiltered series, with a label-shift placebo:
// the same keep-mask and weights, rotated against the nights by >= 63 nights
// (keeps the regime persistence, breaks the alignment), 200 shifts. A rule that
// only matches its placebo is doing what any equally sized exposure cut would do.
export function researchFilterReport(allNet, keepMask, weights, opts = {}) {
  const n = allNet.length;
  if (n < 200) return null;
  const years = Math.max((allNet[n - 1].exitEpoch - allNet[0].entryEpoch) / (365.25 * 86400), 1 / 365.25);
  const perYr = n / years;
  const r = allNet.map(t => t.netPct);
  const series = (mask, w) => r.map((v, i) => (mask[i] ? v * w[i] : 0));   // flat nights count as 0, so exposure is priced in
  const base = nightStats(r, perYr);
  const actual = nightStats(series(keepMask, weights), perYr);
  const shifts = [], step = Math.max(1, Math.floor((n - 126) / 200));
  for (let k = 63; k <= n - 63 && shifts.length < 200; k += step) shifts.push(k);
  const rot = (a, k) => a.map((_, i) => a[(i - k + n) % n]);
  const plac = shifts.map(k => nightStats(series(rot(keepMask, k), rot(weights, k)), perYr));
  const pctile = (vals, v) => vals.filter(x => x != null && x <= v).length / vals.length;
  const ddOf = (mask, w) => maxDrawdownWithDuration(buildEquityCurve(allNet.map((t, i) => ({ ...t, netPct: mask[i] ? t.netPct * w[i] : 0 })))).maxDDPct;
  const kept = keepMask.filter(Boolean).length;
  return {
    nights: n, keptNights: kept, keptShare: +(kept / n).toFixed(3),
    unfiltered: { sharpe: base.sharpe, totalPct: base.totalPct, maxDDPct: ddOf(r.map(() => true), r.map(() => 1)) },
    filtered: { sharpe: actual.sharpe, totalPct: actual.totalPct, maxDDPct: ddOf(keepMask, weights) },
    placebo: {
      shifts: plac.length,
      sharpePercentile: actual.sharpe == null ? null : +pctile(plac.map(p => p.sharpe), actual.sharpe).toFixed(3),
      totalPercentile: +pctile(plac.map(p => p.totalPct), actual.totalPct).toFixed(3),
      sharpeMedian: plac.map(p => p.sharpe).filter(x => x != null).sort((a, b) => a - b)[Math.floor(plac.length / 2)] ?? null,
    },
  };
}

// Vol-quartile table on the unfiltered nights (description, always shown).
export function volQuartileTable(featNet) {
  const edges = [[0, 0.25, 'Q1 quietest'], [0.25, 0.5, 'Q2'], [0.5, 0.75, 'Q3'], [0.75, 1.01, 'Q4 busiest']];
  return edges.map(([lo, hi, label]) => {
    const g = featNet.filter(t => t.volPct != null && t.volPct >= lo && t.volPct < hi);
    const avg = f => (g.length ? g.reduce((s, t) => s + f(t), 0) / g.length : null);
    return { bucket: label, nights: g.length, meanGrossPct: avg(t => t.grossPct), meanNetPct: avg(t => t.netPct),
      meanZ: avg(t => (t.sigmaPct ? t.grossPct / t.sigmaPct : 0)), hitRatePct: g.length ? 100 * g.filter(t => t.grossPct > 0).length / g.length : null };
  });
}

// ── Orchestrator (pure core; data passed in) ────────────────────────────────

export function runOvernightHoldForInstrument(assetKey, packed, otherPacked, opts = {}) {
  if (!packed?.n) return { assetKey, error: 'no M1 data available for this instrument' };
  const overlap = otherPacked?.n ? overlappingRange(packed, otherPacked) : { start: packed.times[0], end: packed.times[packed.n - 1] };
  if (!overlap) return { assetKey, error: 'no overlapping date range with the other instrument' };

  const tzGate = timezoneSanityCheck(packed);
  const { trades: allGross, mirrors, exceptions, expectedTradingDays } = buildOvernightTrades(packed, overlap.start, overlap.end, opts);
  const mirror = mirrorTest(allGross, mirrors);
  // Research filters/sizing (see applyResearchFilters). The mirror test and the
  // buy & hold benchmark always use every night, so the baseline never moves.
  const featGross = nightVolFeatures(packed, allGross);
  const { kept, skipped } = applyResearchFilters(featGross, opts);
  exceptions.push(...skipped);
  const grossTrades = kept;
  const netTrades = applyCosts(grossTrades, assetKey, opts).map(scaleTrade);
  const allNet = applyCosts(featGross, assetKey, opts);
  const keptDates = new Map(kept.map(t => [t.date, t.weight]));
  const research = {
    settings: { volFilter: opts.volFilter ?? null, sizing: opts.sizing ?? 'flat' },
    evidence: RESEARCH_FILTER_EVIDENCE,
    volQuartiles: volQuartileTable(allNet),
    report: (opts.volFilter || opts.sizing === 'volTarget')
      ? researchFilterReport(allNet, allNet.map(t => keptDates.has(t.date)), allNet.map(t => keptDates.get(t.date) ?? 1))
      : null,
  };
  const benchmark = buildBuyHoldBenchmark(packed, allGross, opts.maxGapSec, assetKey, opts);
  const metrics = computeMetricsTable(netTrades, benchmark);
  const ruleCheck = metrics ? runPropFirmRuleCheck(netTrades, opts.ruleset, { equityBasis: opts.equityBasis }) : null;
  const costSweep = opts.includeCostSweep === false ? null : costSensitivitySweep(grossTrades, assetKey, opts);
  const weekday = weekdayBreakdown(netTrades);
  // Opt-in (rescans M1 once per candidate exit time, unlike costSweep) — only
  // runs when the caller actually asks for it via opts.exitTimes.
  const exitSweep = opts.exitTimes ? exitTimeSweep(packed, overlap.start, overlap.end, assetKey, opts, opts.exitTimes) : null;

  return {
    assetKey,
    overlapWindow: { start: overlap.start, end: overlap.end, startDate: localDateString(new Date(overlap.start * 1000), UK_TZ), endDate: localDateString(new Date(overlap.end * 1000), UK_TZ) },
    timezoneGate: tzGate,
    expectedTradingDays,
    actualTrades: grossTrades.length,
    exceptions,
    mirrorTest: mirror,
    trades: netTrades,
    metrics,
    ruleCheck,
    costSweep,
    weekday,
    exitSweep,
    research,
    dailyBars: opts.includeDailyBars === false ? null : resampleDailyFromPacked(packed),
    csv: metrics ? { returns: toCsvReturns(netTrades), rMultiples: toCsvRMultiples(netTrades), currency: toCsvCurrency(netTrades, opts.accountSize, opts.notionalPerTrade) } : null,
  };
}

export function runOvernightHoldBacktest(m1ByInstrument /* { gold: packed, nq: packed } */, opts = {}) {
  const keys = Object.keys(m1ByInstrument);
  const results = {};
  for (const key of keys) {
    const other = keys.find(k => k !== key);
    results[key] = runOvernightHoldForInstrument(key, m1ByInstrument[key], other ? m1ByInstrument[other] : null, opts);
  }
  const netByInstrument = {};
  for (const key of keys) if (results[key]?.trades) netByInstrument[key] = results[key].trades;
  const combined = Object.keys(netByInstrument).length > 1 ? combineInstruments(netByInstrument) : null;

  // Diversification is only a meaningful two-leg question — gold vs nq
  // specifically, not generic to N instruments. Skip silently (not an
  // error) if either leg is missing or if a third instrument were ever added.
  let diversification = null;
  if (netByInstrument.gold && netByInstrument.nq) {
    diversification = {
      yearly: yearlyDiversificationBreakdown(netByInstrument.gold, netByInstrument.nq),
      isOosSplit: diversificationIsOosSplit(netByInstrument.gold, netByInstrument.nq, results.gold.overlapWindow, opts.diversificationOosFrac),
    };
  }
  let combinedSummary = null, combinedRuleCheck = null, combinedCsv = null;
  if (combined) {
    const asTrades = combined.map(c => ({ ...c, exitDate: c.date }));
    combinedRuleCheck = runPropFirmRuleCheck(asTrades, opts.ruleset);
    combinedCsv = toCsvReturns(combined.map(c => ({ date: c.date, netPct: c.netPct, maePct: c.maePct })));
    const curve = buildEquityCurve(asTrades);
    const dd = maxDrawdownWithDuration(curve);
    const netPcts = combined.map(c => c.netPct);
    const summ = summarizeTrades(netPcts, combined.map(c => c.date));
    const finalEquity = curve.length ? curve[curve.length - 1].equity : 100;
    combinedSummary = {
      trades: combined.length,
      totalReturnPct: +((finalEquity / 100 - 1) * 100).toFixed(3),
      maxDrawdown: dd,
      sharpe: summ.sharpe,
      winRatePct: summ.winRate,
      profitFactor: summ.profitFactor,
      equityCurve: curve,
    };
  }

  return {
    instruments: results,
    combined: combined ? { trades: combined, csv: combinedCsv, ruleCheck: combinedRuleCheck, summary: combinedSummary } : null,
    diversification,
  };
}

// Convenience wrapper that DOES do network IO (loadM1ForPair) — for server
// routes / CLI scripts. The pure core above stays testable on synthetic data
// with zero network.
export async function runOvernightHoldBacktestForPairs(pairKeys, opts = {}) {
  const { loadM1ForPair } = await import('./volBacktestM1Engine.js');
  const m1ByInstrument = {};
  for (const key of pairKeys) {
    m1ByInstrument[key] = await loadM1ForPair(key);
  }
  return runOvernightHoldBacktest(m1ByInstrument, opts);
}

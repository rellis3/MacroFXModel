# swing-retrace-timeframes: do fibs drawn from 5m, 15m, 30m, 1h or 4h candle swings, or at the owner's own 0.3 swing size, turn price more than nearby levels?

**Pre-registered 2026-12-26, before any outcome was computed.** Only coin-toss copies of the market (every minute's direction randomised) were
read for §5.

| | |
|---|---|
| ID / ledger ids | `swing-retrace-timeframes-candle` (5m to 4h, 10 cells), `swing-retrace-timeframes-size03` (0.3 day moves, 2 cells) |
| Branch | `main` (laptop); this prereg is pushed to `research/swing-retrace-timeframes` first so its date is on GitHub without a deploy |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-retrace-timeframes` |
| Data | 34 markets (27 FX pairs, GOLD, NQ, SPX500, US30, DE30, UK100, US2000), OANDA 1-minute mid candles, 2016-10-21 → 2026-12-22: the cache built for `swing-retrace-m1`. Past 2026-08-21 on purpose, see §7b |
| Seed | `20261226` (the coin-toss copies come from the audited `swing-retrace-m1` generator, which carries its own fixed seed 20261223) |
| Uncertainty | calendar-month cluster bootstrap shared by all markets, B = 2000; 40 coin-toss copies. The larger SD is used |
| Scripts / outputs | `scripts/swing-retrace-timeframes/` → `analysis/output/swing-retrace-timeframes/` |
| Harness | own script: the unit is a pullback after a swing, which `runStudy.mjs` does not handle |

## Run brief (plain English)

- **What we test.** Fibs drawn the way a trader does: find a swing high and low on a candle chart, wait until the swing is confirmed, draw the
  retracement, then watch price minute by minute. Repeated on five chart timeframes, and on the 0.3 swing size that best fits the owner's hand-drawn swings.
- **Why it matters.** Earlier runs picked swings by the size of the move. The owner asks whether picking them from candles, and from the right timeframe, does better.
- **What changed since the last run.** How the swing is chosen, and that nothing counts until the swing could have been known.
- **The rule.** §4. A fib must beat the depths a few points either side of it by at least 2 points of bounces, in both halves, with a bar that allows for twelve tries.
- **What each outcome leads to.** §8.
- **One concept.** Price reaches a 61.8% level often because it passes through everywhere often. "Reaches it" is only news if it happens more than on a coin-toss chart.

## 1. The claim

Owner, 2026-12-26: "walk forward approach of the candles ... would it be better to run the same test across different time frames to see if 15m 30m
candles reach better at fib levels pulled on swing high/lows".

## 2. Why it is not already settled

- `swing-retrace-map` (null): 15-minute closes, swings by size 1/2/4σ, 11 markets.
- `swing-retrace-m1` (null, 16 of 16 cells): 1-minute wicks, swings by size 0.5/1/2/4σ, and clustered daily and 15-minute levels that need several swings to agree.
- `daily-open-fib-retest`, `vol-asia-fib-confluence`, `swing-fib` (null): fibs of other anchors, or only where they sat on another line.
- **Not covered by any of them:** a single swing picked from candles of a set timeframe and known only at confirmation; any size below 0.5σ. No new mechanism is claimed: this closes the timeframe question.

Method lessons applied: planted effect on the exact pipeline first; 40 placebo draws, not one; decomposition cells centred on the control; the pass rule needs the whole interval above the bar.

## 3. Definitions, fixed in advance

- **Candles.** Built from the 1-minute bars: 5m, 15m, 30m, 1h on the clock; 4h from 17:00 New York (the usual FX chart).
- **Swing point.** High above the 3 candles before and the 3 after (low: mirror); the production rule (`swingFibLevels`, strength 3). **Known when the third
  candle after it has closed**, not before. Swings are strung high/low/high as they become known: a more extreme one on the same side replaces the last, a less extreme one is ignored.
- **Leg A→B.** The last two swings in that string. A new leg opens one episode at the first minute after confirmation. Legs can overlap in time.
- **Owner's size.** `size0.3`: the zigzag of `swing-retrace-m1` (corrected version) with a reversal of 0.3 of a normal day's move; an episode opens at each new extreme. Source of 0.3:
  best pooled match to the owner's 109 marked points (75 found). It was fitted to where he draws swings, not to what price did at fibs.
- **Smallest leg.** 100 price ticks (10 pips on EURUSD), so one point of depth is at least one tick. Shorter legs are counted and dropped.
- **Depth.** Share of A→B given back, from 1-minute highs and lows. **Already gone:** anything price did between B and the confirmation. A fib is scored only if it and the
  neighbours it is compared with were still ahead when the swing became known. A leg passed at A before it was known is counted and dropped.
- **End.** Price passes B (new extreme) or A (full retrace). In-minute rules as `swing-retrace-m1` §3.
- **Turn.** Pullbacks whose deepest wick is within ±1.5 points of a fib (23.6, 38.2, 50, 61.8, 78.6, 88.6) ÷ the number expected from the turning rate 2 to 5 points either side.
- **Bounce.** After the first wick touch: share that go 10 points back before 10 deeper, fib minus the mean at −4, −3, +3, +4 points.
- **Reach (descriptive).** Share of legs that reach each fib, of those for which it was still ahead, against the coin-toss copies.
- **Chance control.** 40 copies in which each minute keeps its size and shape but its direction is a coin toss, the same toss across markets, rounded to the market's tick. Same pipeline.
- **The owner's own swings.** 109 marked points on 8 days, drawn with hindsight: the depth of each marked pullback against the fibs and against the same fibs shifted. Illustration, no pass mark.

## 4. Hypotheses

No expectation is stated for any cell.

| # | Question | Pass bar |
|---|---|---|
| turn × 6 | Do pullbacks end at fibs more than at neighbouring depths? | ratio that a 1% extra chance of turning at each fib produces: 1.21 (candles), 1.13 (size 0.3) |
| bounce × 6 | After a touch, does price bounce from a fib more than from neighbouring depths? | +2 points |

**THE GATE**, per cell; all must hold and each is printed: Holm p < 0.05 over the 12 cells; above the coin-toss mean; **the whole 95% interval at or above the bar**;
both halves (split 2021-12-01) above the coin-toss mean of the same half. Fails with the interval below the bar and MDE ≤ bar = `NULL`; otherwise `UNDERPOWERED`.
**"Is one timeframe better?"** is answered by the same table: no timeframe is called better unless it passes. The largest of six numbers is not a finding.
**THE MIRROR**: up and down legs are measured symmetrically and pooled.

## 5. Power (coin-toss copies only)

MDE = 3.8 × SD. "n" = legs scored per copy.

| Source | n | turn: chance, SD, MDE, bar | bounce: chance, SD, MDE, bar (points) | Verdict |
|---|---|---|---|---|
| 5m | 2.03M | 0.999, 0.0035, 0.013, 1.21 | +0.06, 0.04, 0.17, 2 | POWERED |
| 15m | 907k | 0.998, 0.0057, 0.021, 1.21 | +0.04, 0.05, 0.19, 2 | POWERED |
| 30m | 489k | 0.999, 0.0065, 0.025, 1.21 | +0.02, 0.09, 0.34, 2 | POWERED |
| 1h | 256k | 0.998, 0.0111, 0.042, 1.21 | −0.02, 0.12, 0.46, 2 | POWERED |
| 4h | 71k | 0.999, 0.0249, 0.095, 1.21 | +0.03, 0.29, 1.10, 2 | POWERED |
| size 0.3 | 3.95M | 0.994, 0.0016, 0.006, 1.13 | +0.06, 0.01, 0.05, 2 | POWERED |

A planted 2% extra chance of turning reads 1.42 to 1.43 (candles) and 1.27 (size 0.3). The engine agrees with a slow, separately written version on 15 market-timeframe pairs
(candles, swings, order, ~4,000 episodes) and passes a changed-future test (`check.py`). If the real bootstrap SD is larger, the MDE is restated from it and rules the verdict word.

## 6. Multiplicity

- **Scored: 12 cells**, Holm 0.05.
- **Decomposition, never a pass**, Benjamini–Hochberg q = 0.10 with the same sign in both halves, each cell centred on the same cut of the coin-toss copies: 156 cells = 12 × (6 fibs + 3 asset classes + 4 groups: London+NY or not, with or against the 20-day trend).
- Descriptive: reach, share already gone at confirmation, leg sizes, the owner's swings.

## 7. What this does NOT test

A trade, an entry, a stop or costs (mid prices). Fib extensions. Swings a trader picks by judgement at scale. Swing strengths other than 3. Drawing to a high that is not confirmed yet, on
candle swings (`size0.3` does this). Fibs stacked with other levels. Cause.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12-02, repeated 2026-12-03 "never cap analysis at Aug again"): descriptive analysis for an information layer, run to the end of the data; no trading system is configured from it.

## 8. What each verdict changes

- **A cell passes** → that timeframe earns a separate trading test with costs and a forward record. Nothing goes on the site as a signal from this run alone.
- **Null** → fibs stay a drawing tool; the search for a better timeframe or swing size is closed until a new mechanism is proposed.
- **Underpowered** → say what would make it testable.

## Amendments

### A1 — 2026-12-27 — POST-HOC (results seen)
Found by the bug audit. The scored cells are unchanged; this only describes or demotes.
- Exact ties (mainly the 50% level) are decided by float rounding, in the real data and the coin-toss copies alike. With a tolerance, bounce gaps rise by 0.01 to 0.04 points and
  their excess over the copies by at most 0.01; turn ratios do not move. Not rerun: the bar is 2 points. New work should compare in ticks. The same applies to `swing-retrace-m1`.
- `size0.3` records only pullbacks at least 10% deep (as `swing-retrace-m1`), which section 3 did not say. Its reach figures are "of those", not of all legs.
- Three decomposition cells (30m bounce at 50 and at 88.6, size 0.3 turn at 61.8) survive or not depending on the bootstrap seed: not to be quoted.
- Bounce counts include 3,096 of 3.94 million candle legs that ended both ways in one minute or were still open.

## RESULTS

Written to `analysis/output/swing-retrace-timeframes/RESULTS.md`.

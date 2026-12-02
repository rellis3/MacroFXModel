# EXHAUSTION_CALC_TIMING: pre-registration

| | |
|---|---|
| Slug | `exhaustion-calc-timing` |
| Date | 2026-12-01 |
| Seed | 20261201 |
| Owner go | 2026-12-01 ("go", after the run brief: anchors, pinball scoring, three tests) |
| Scripts | `scripts/exhaustion-calc-timing/run.py` |
| Outputs | `analysis/output/exhaustion-calc-timing/` |
| Verdict ceiling | VALIDATED |

## Question

Owner: "I do think the calc is not as good as it could be for the purpose of exhaustion lines", and "is a 7am
calculation better scored than a midnight one?". For Jordan's lines (HL, Close+, Close−) on GC, NQ, 6E futures:
1. does choosing each line's calc by an exhaustion score (pinball loss at the median/P75/P90 lines) land the lines
   better than choosing it by QLIKE (the current rule)?
2. does knowing the move since the previous NY close (the "so-far" vol) improve lines drawn later in the day?
3. are lines drawn at some times of day better (relative to a naive benchmark on the same window) than at 00:00?

## Design

- Data: NT8 futures M1 (unadjusted), sessions ≤ 2026-08-21 only (no holdout use). Fits from 2018, walk-forward by
  year; scored OOS 2021 → 2026-08-21 (N7_ALL has no history before 2020); halves 2021–23 / 2024–26.
- Anchors (time the lines are drawn; window = anchor → 22:00 London; lines measured from the price at the anchor):
  23:00 London the evening before, 00:00 London (current), 07:00, 08:00, 09:30 New York. A window needs ≥ 80% of
  its minutes.
- Targets per window: HL = high − low; Close+ = close − anchor price on up windows; Close− on down windows (% of
  the anchor price). Each line scored on its own days.
- Calcs: every ladder-v2 arm for that market (walk-forward as the live race; the daily σ known before 00:00 London),
  N7_ALL (shadow), SOFAR (HARCJ + realised vol from the last 17:00 NY close to the anchor, walk-forward OLS on the
  window's log HL; undefined at 23:00 where nothing has traded yet), NAIVE (trailing median of the last 20 values
  of the same line: the benchmark).
- Lines: per calc × line × τ ∈ {0.50, 0.75, 0.90}, line = τ-quantile multiplier (fitted on earlier years) × σ.
- Score: pinball loss summed over the 3 τ (the proper score for a percentile line; τ 0.50 = the absolute error of
  the median line, the owner's exhaustion measure). Skill = 1 − pinball / NAIVE pinball.
- Picks: per line and anchor, the calc with the lowest mean loss over earlier years (from 2019), re-picked each
  year: by QLIKE (current rule) and by pinball.

## Tests (per market; pooled over the 3 lines per day; differences as a share of the NAIVE pinball)

- H1 at 00:00: pinball pick − QLIKE pick (negative = better).
- H2 at 07:00, 08:00, 09:30 NY: SOFAR − HARCJ (negative = the so-far vol helps).
- H3 each other anchor: skill(anchor) − skill(00:00), both with the pinball pick (positive = better lines).
- 63-session day-block bootstrap, B 2000, 90% CI. BH q = 0.10 over the 9 tests × 3 markets = 27.
- Pass for a test (that market): CI excludes 0 in the stated direction, survives BH, same sign in both halves.
- VALIDATED for a hypothesis: passes on ≥ 2 of 3 markets. Some markets pass → CONTEXT (market-specific) or
  UNDERPOWERED by the record; none → NULL.
- Descriptive only: skill of every calc per anchor × line; which calc each rule picks.

## What a result changes

H1 pass → the exhaustion lines (and the Jordan-faithful system test) use pinball-picked calcs. H2/H3 pass → a
later-drawn line set becomes a shadow line option. No live export change without the owner's OK.

## Amendments

- **A1 (POST-HOC, results partly seen, 2026-12-01): fault fix, no change of question.** The first run's walk-forward
  picks were all empty: losses existed only for test years, and the Close lines' missing rows broke the 5% rule. Fixed
  by picking from 2022 with a training window of 2021 to the year before, on each line's rows that have a target.
  Pick-based tests (H1, H3) therefore cover 2022 -> 2026-08-21; single-calc figures 2021 -> 2026-08-21. Also: BH runs
  over the 24 tests actually defined (H1 x 1, H2 x 3, H3 x 4, per market); the "27" above was a miscount. H2's
  single-calc numbers had been seen before the fix; the fix touched only the picks. Can only demote.

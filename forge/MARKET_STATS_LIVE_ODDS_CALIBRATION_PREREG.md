# Market stats: are the live odds calibrated? (forward)

| | |
|---|---|
| Slug | `market-stats-live-odds-calibration` |
| Registered | 2026-12-13, before any recorded session (the recorder starts on 2026-12-15) |
| Owner go | 2026-12-12 (the live-odds forward check was the first item on the list; "we need to pick up") |
| Parent | `forge/MARKET_STATS_PREREG.md` A3 (ledger `market-stats`, CONTEXT); core dataset `market-stats` |
| Seed | none needed (no resampling in the primary; date-block bootstrap seed 20261213 for the CIs) |
| Verdict words | VALIDATED, NULL, UNDERPOWERED, CONTEXT |

## Question
The core serves, for every session range and every half hour, "how often the high (or low) still gets taken from here" as a 2016-26
base rate, with the random walk beside it. Do those numbers come true at the stated rate on sessions nobody has seen? And where the
base rate and the random walk disagree, which one does the outcome follow?

This is a check on the engine, not a search for edge. A number that says 65% and happens 65% of the time is calibrated; whether that is
useful is a different question.

## What is recorded
- Each weekday after 22:30 London, for each of the 34 markets and each frame it has (London day; US day for the index CFDs): the session
  replayed in 30-minute steps on the same 5-minute OANDA bars the live route serves (`/api/desk-bars`, 6 days of 5-minute, 20 days of 30-minute).
- At each step: the state the core would have shown (`liveRange` on the bars before that minute; the day clock's used-ADR bucket and
  position), the two odds it would have quoted (`p`) with their random walk (`rw`), and what then happened by the window's end (`y`):
  - range clock, neither side taken: high taken later / low taken later;
  - one side taken: the other side later / a new extreme beyond the session's high (or low) so far;
  - day clock: a new day high / a new day low after that time.
- Only states the live route quotes (days that opened inside the range, state not "both"), only rows where the clock table has a cell.
- Kept as counts per market, range, side and 0.1 probability bucket (n, sum p, sum rw, sum y, sum (p-y)^2, sum (rw-y)^2), a per-day
  line, and the last three days' rows. Store R2 `market-stats/calibration_v1.json`. Route `GET /api/core/market-stats/calibration`.

## Criteria (pooled over all markets, rows from 2026-12-15)
1. **Reliability:** in every 0.1 bucket with 200 or more rows, |hit rate - mean p| <= 5 points.
2. **Against the random walk:** the Brier score of p is at or below the Brier score of rw.

- **VALIDATED (calibrated):** both hold at the first look.
- **NULL (the odds drift):** criterion 1 fails in any bucket, or criterion 2 fails. The drifting buckets and markets are named; the
  tables are then due a rebuild or a recency weighting (its own prereg).
- **UNDERPOWERED:** fewer than 60 recorded sessions. Rows within a day are correlated (many ranges, many half hours), so the record
  is judged by sessions, not rows; the first look is at 60 sessions (about 2026-03), then every quarter.
- **CONTEXT (described, no verdict):** among rows where |p - rw| >= 10 points, mean (y - rw) against mean (p - rw): does the outcome
  follow the base rate or the random walk when they disagree? With a date-block bootstrap CI (20-session blocks, 2,000 draws, seed 20261213).

## Benchmarks shown beside every number
The random walk's own Brier score; a constant 50% (Brier 0.25); the per-market Brier pair.

## Bug audit (before the first look)
- The replayed state at each half hour equals the state the live route served at that time (spot check against the live route's
  own answers kept during the day, 3 markets, 2 days).
- Outcomes use only bars after the step; the state uses only bars before it (`m < ts`).
- Row counts per market per day are within the range the clock tables imply (no range doubled, no missing frame).
- NaN count; sessions with a missing table or no bars are skipped and counted.

## Known limits, stated now
- The 5-minute bars are not the study's 1-minute bars: a touch inside a 5-minute bar is seen at the bar's close. The odds were built on
  1-minute states; whether the 5-minute state differs often enough to matter is measured here, not assumed away.
- The ADR for the day clock comes from the 30-minute bars' last 20 sessions, as the live route computes it (the study used its own M1 median).
  In practice the 20-day pull yields 14-15 usable sessions (the 60% coverage filter), so the live ADR is a shorter median than the study's 20.
- Tool check (2026-12-13, 9 markets x 3 sessions before the start date, not scored): no mechanical fault found (opening-hour and cash-day
  families within 2 points); the pooled gap swung from +27 points on 2026-12-09 (a trend day: most levels got taken) to -16 on 2026-12-11
  (quiet). The odds are averages over trend and quiet days, so on any one day they miss in the same direction across markets: hence
  sessions, not rows, are the unit, and 60 sessions before the first look.

## Amendments
(none)

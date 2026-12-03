# desk-anchor-composite — results (history part, descriptive)

Prereg: `forge/DESK_ANCHOR_COMPOSITE_PREREG.md` (committed in `0bb399c06`, 2026-12-03). Run 2026-12-03, seed 20261203,
B = 2000. Branch `main`. Ledger id: `desk-anchor-composite`. Owner GO for the history part 2026-12-03.
Scripts: `scripts/desk-anchor-composite/fetch.mjs` (GET-only, production), `score.mjs` (no network). Numbers:
`results.json`, `tool_checks.json`. Outcomes to the last complete New York close, 2026-12-02.

## Verdict: CONTEXT

History cells are description only (prereg §8). No anchor decision is taken from them. The registered gate (b − a and
c − a, forward) cannot be read yet: **(a) factors and (c) layered have no stored history** (`/api/fx-factors` was never
saved day by day; the daily anchor snapshot `desk_anchor_<date>` starts the forward record). Every history cell is
UNDERPOWERED by the prereg's power table (single-arm MDE 0.14 to 0.97 against bars of 0.05 to 0.20).

## Tool checks (run first, before any arm was read)

| Check | Rule | Result |
|---|---|---|
| Outcome engine | `fitStrength` on today's FXDAY window (from 2026-12-02 22:00 UTC to 09:00 UTC, H1) vs `/api/core/ccy-strength` FXDAY (to 09:14) : Spearman ≥ 0.90, same leader and laggard | **PASS**: Spearman 1.00 over 28 pairs; JPY leader, NZD laggard in both. Scales differ (core uses a seasonal unit for part of a day), order identical |
| Positive control (planted IC 0.30, b's issue days) | 0.30 inside the run's CI and the mean of 300 replicates within 0.30 ± 0.02 | **Point estimate PASS, interval FAIL.** Replicate means 0.296 / 0.297 / 0.296 at 1/5/20 days: the pipeline is unbiased. But the bootstrap CIs cover 0.30 only 84% / 78% / 75% of the time (200 replicates) instead of 95%. The first check run failed at 20 days (0.454, CI 0.398 to 0.514); the final run passes (0.27, CI 0.22 to 0.32) only because the random draws moved. **Read every CI below as roughly an 80% interval, not 95%**, worst at 20 days |
| Mirror | sign-flipped arm gives exactly −IC | **PASS** in every cell |
| Placebo (signal moved back k × 21 weekdays, 30 draws) | draws' mean within ±0.05, range spans 0 | **FAIL on the strict bar at b 5d (−0.055) and b 20d (−0.062)**; every range spans 0; b 1d, V1, V2 pass. The b draws are not independent (b has 26 distinct states in 60 days, so its shifted copies are near-copies), so a mean of −0.06 with a draw SD of 0.09 to 0.18 is within noise. It also says b's typical score leaned slightly against currency strength in 2024-2026. Not a pipeline fault (mirror and positive control are clean) |

## Descriptive results by arm × horizon

Rank IC = Spearman over the eight currencies per issue day, averaged. CI = moving-block bootstrap (see the tool check:
treat as ~80%). Hit = share of non-flat calls whose sign matched forward strength (coverage = share non-flat).
Placebo pct = share of the 30 date-shifted draws at or above the real mean.

| Arm | h | n days | Mean IC [CI] | Hit rate [CI] (calls, coverage) | Placebo pct | Notes |
|---|---|---|---|---|---|---|
| b pillars | 1d | 57 | +0.054 [−0.055, +0.157] | 49.8% [43, 58] (265, 58%) | 3% | halves 0.00 / +0.11; 17:00-start +0.093 |
| b pillars | 5d | 53 | +0.100 [−0.016, +0.235] | 56.5% [50, 62] (253, 60%) | 0% | halves 0.00 / +0.20; non-overlapping (n 11) +0.14 |
| b pillars | 20d | 38 | +0.237 [+0.119, +0.355] | 64.6% [54, 73] (181, 60%) | 7% | halves +0.09 / +0.39; non-overlapping (n 2) +0.09; ~2 independent windows |
| V1 | 1d | 13 | +0.285 [+0.07, +0.48] | 75.0% [61, 86] (32, 31%) | 0% | 17:00-start +0.16 |
| V1 | 5d | 9 | +0.113 [−0.03, +0.23] | 63.2% [53, 75] (19, 26%) | 27% | |
| V1 | 20d | 0 | — | — | — | no window complete yet (14 pending) |
| V2 (all, incl. 2 trial days) | 1d | 10 | +0.217 [+0.05, +0.39] | 66.7% [48, 86] (21, 26%) | 7% | 17:00-start −0.07 |
| V2 (all) | 5d | 6 | +0.053 [−0.06, +0.16] | 46.2% [17, 71] (13, 27%) | 40% | |
| V2 forward phase only | 1d / 5d | 8 / 4 | +0.152 / −0.069 | 70.6% / 66.7% (17 / 9 calls) | — | |
| V2 | 20d | 0 | — | — | — | none complete |

Paired on common days (descriptive): b − V1 at 1d +0.011 [−0.06, +0.09] (n 13), 5d +0.04 (n 9); b − V2 at 1d +0.05
[−0.05, +0.15] (n 10), 5d −0.08 (n 6). No separation.

Per-currency b hit rates (BH q 0.10 over 24): EUR (1d 34%, 20d 16%), GBP (1d 63%, 20d 89%), CAD (20d 87%) "survive".
These are one persistent call each in a 2½-month window (≈2 independent 20-day windows) with undercovering CIs, so
they describe which calls were right this autumn, nothing more. A candidate for its own prereg only.

Lag-1 autocorrelation of daily IC: b 0.10 (1d), 0.61 (5d), 0.58 (20d).
Exclusions: 2026-10-22 issue (2026-10-21 scorecard row at 1 pillar), per the prereg. Not-yet-complete windows are
counted in `results.json`.

## What it does and does not tell us

- Does: the pipeline (core strength engine, issue-time start prices, trailing σ, bootstrap) reproduces a planted signal
  without bias and matches the live core engine's order. The fundamental pillars (b) have pointed the right way more
  often than not over 2026-09-14 → 2026-11, with the IC growing with horizon (0.05 → 0.10 → 0.24), and nearly all of it
  in the second half. V1 had a good three weeks at 1 day.
- Does not: say anything about factors (a) or layered (c): no history. It cannot choose an anchor: every cell is far
  under its power (b 20d MDE 0.77 vs bar 0.20), the 20-day number rests on about two independent windows in one
  regime, the CIs undercover (~80%), and the b placebo shows its shifted copies ranging −0.42 to +0.31 at 20 days.

## Deviations from the prereg

Amendments A1-A5 in the prereg (block cap at n/2, 17:00 NY closes from H1, 17:00-start end, placebo shift design,
coverage diagnostic). The Head arm (`desk_run_<date>`, descriptive in the prereg) was not run in this pass. The
outcome-engine check is on today's FXDAY window only (the core route serves the current window).

## What this changes

Nothing in production. The anchor stays a judgement call (factors today). The forward record (`desk_anchor_<date>`,
from its first stored day) carries the six scored cells; checkpoints at 125 and 250 forward days. Note for the forward
read: the bootstrap undercovers at these sample sizes; at 125+ days with 21-day blocks it should be rechecked with the
same positive-control coverage run before any gate is read.

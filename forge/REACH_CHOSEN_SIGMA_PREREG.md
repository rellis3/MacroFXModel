# reach-chosen-sigma — do the chances of reaching a level get better if they use the chosen forecast's day size?

**Pre-registered 2026-12-30, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `reach-chosen-sigma` |
| Branch | `main` (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md` -> `reach-chosen-sigma` |
| Data | `data/levels/p2/*_levels.parquet` (34 instruments, five checkpoints a day), joined by London date to the walk-forward chosen sigma of `forecast_pick.py --livetype`. Scored 2022-01-01 to 2026-08-20 |
| Seed | `20261230` |
| Uncertainty | stationary bootstrap by date, mean block 20, B 2000 |
| Scripts / outputs | `scripts/reach-chosen-sigma/` -> `analysis/output/reach-chosen-sigma/` |
| Harness | own script: the frozen model's own design matrix |

## 1. The claim

The morning sheet prints two sizes of day: the forecast lines come from the chosen sigma, the chances from the reach model M1, which measures distance in the plain sigma. When they are 20% or more apart the page has to warn the reader. Claim: M1, coefficients untouched, is a better forecaster when distance and range used are measured in the chosen sigma.

## 2. Why it is not already settled

`level-p2-reach` (VALIDATED) scored M1 on the plain sigma only. `forecast-pick` scored the chosen sigma on range lines, not on reach. No entry joins the two.

## 3. Definitions, fixed in advance

- **Arm A**: M1 as frozen (`js/levelReachParams.js`), distance d and `used` in the plain point-in-time sigma.
- **Arm B**: the same coefficients, with d and used multiplied by k = plain sigma / chosen sigma of that instrument and date. Vol-time, hour, class, side unchanged.
- **Rows**: those M1 answers live: 0.05 <= d <= 3 under arm A, both sigmas present, first-touch outcome known. The same rows for both arms.
- **Outcome**: level touched before 22:00 London (`end`). Loss: Brier.
- **Skill**: 1 - Brier(B) / Brier(A), rows pooled, dates drawn.

## 4. Hypotheses, expectation first

| ID | Hypothesis | Expectation |
|---|---|---|
| H1 | skill > 0 | yes, small: the chosen sigma beats the plain by about 2-4% on ranges |
| **THE GATE** | skill interval above zero in BOTH 2022-24 and 2025-26; calibration error (ten equal-count bins) not worse by more than 0.5pp in either; skill above zero in at least 3 of 4 classes | |
| **THE MIRROR** | k inverted (1/k) must be worse than arm A | |

## 5. Power

About 1,190 dates and 2.4M+ rows. `level-p2-reach` had a skill interval of about +/-0.5% on 424 dates, for a harder contrast. MDE here about 0.3-0.5% of Brier. Bar: any gain whose interval clears zero, because the change costs nothing and removes a contradiction. POWERED for 0.5%.

## 6. Multiplicity

One scored cell in two blocks (both must hold, so no correction). Reported, BH q 0.10: the 30, 60, 120 and 240-minute windows; rows where the two sizes are 20% or more apart; by class; by checkpoint hour.

## 7. What this does NOT test

Which way price goes, or whether a level holds. No refit of M1.

## 7b. QA exemptions

None.

## 8. What each verdict changes

- VALIDATED: the morning sheet and the level engine's displayed chances use the chosen sigma, and the "two models disagree" warning goes. The frozen shadow record (`LEVEL_SCENARIO_SHADOW`) keeps logging the old arm unchanged beside it.
- NULL / UNDERPOWERED: nothing changes; the warning stays.

## Amendments

### A1 — 2026-12-30 — POST-HOC (results seen)
The independent bug audit found that the chosen sigma used the live forecast's settings (fitted to 2025-08-19) on every session. Rebuilt on point-in-time settings. Every gate still passes; the corrected numbers are the headline in RESULTS.md.

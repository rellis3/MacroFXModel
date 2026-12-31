# STEP D — Parameter stability + the sealed holdout (Lesson 01 cards 07 and 03)

*Pre-registered 2026-10-07, before any perturbation was run. Part of `plans/archive/LESSON_TARGET_REBUILD_PLAN.md`.*

## 1. Parameter stability of the chosen forecast (card 07)

"A peak that collapses when a parameter moves is fitted noise; a plateau of neighbouring settings with similar
results is structure."

- **Base:** the persistence form (forge/FORECAST_FIX_PREREG.md variant 1, live inputs), all 34 instruments, the same
  walk-forward folds, pinball ÷ the refit control A1. Base result: 0.980.
- **Perturbations, one at a time (6 runs):**
  - regime window 250 → **125, 500** sessions;
  - "recent misses" window 5 → **3, 10** sessions;
  - ridge λ 1 → **0.1, 10**.
- **PLATEAU (pass)** if every perturbed ratio is **< 1** (still beats the control) **and** within **±0.5 percentage
  points** of the base. Otherwise the result is fragile, and the most stable neighbour is named (not adopted without
  the owner).
- The IV term is not perturbed: implied vol has no window, and its coefficient is fitted.

## 2. The sealed holdout (card 03)

Everything **after 2026-08-21** (beyond the local M1 cache) was never used to fit or choose anything in this
programme.

- **Frozen now:** the files below, by SHA-256 (`analysis/output/holdout/SEAL.md`). Any change to them after this date
  breaks the seal and must be logged.
  - `js/forecastLadderPersistParams.js` (the chosen forecast);
  - `js/howMuchParams.js` (stop and size);
  - `js/forecastLadderPersist.js` and `js/howMuch.js`.
- **Opened once**, on **2027-01-04** (≈ 4 months of unseen sessions), when the M1 cache is topped up. Computed then,
  and nothing else:
  1. chosen vs plain pinball ratio, with interval;
  2. HL p75 exceedance by regime (quiet / normal / busy);
  3. single-bar stop-crossing rate at each class's minimum stop (should be ≤ ~5%).
- The **forward scorecard** keeps running daily as monitoring. It is not the holdout and does not reopen any
  decision before 2027-01-04 unless a verdict turns "warn".

## Output

`analysis/output/holdout/STABILITY.md`, `analysis/output/holdout/SEAL.md`; script `scripts/forecast_history/stability.py`.

## Amendment H1 (2026-12-23): what counts as a pass, written before the holdout is opened

The plan above lists three things to compute and no pass mark for the first two. The owner decided on 2026-12-23 that every range on the site moves to the
chosen line (service flag `chosenRangeLine`, js/core/rangeLine.js) **only if this test passes**, so the mark is fixed here. It is the rule the same forecast
already had to meet in forge/FORECAST_FIX_PREREG.md, not a new one.

**Compared:** the chosen line (frozen files above) against the plain export line the site draws today (`ladder_flat`), on the same instrument-days after
2026-08-21, every instrument that has both. Pinball loss over HL, OH and OL at p50 / p75 / p90, each day weighted equally; interval from resampling whole days in
blocks of 5 sessions (2,000 draws).

**PASS needs all four:**
1. the pooled ratio chosen / plain has its whole 95% interval below 1;
2. the largest |HL p75 exceedance - 25%| across quiet / normal / busy (terciles of the plain sigma against its own trailing 250-session median, cut points from
   data before 2026-08-22) is smaller for the chosen line than for the plain line;
3. the point ratio is at most 1.005 in every class (FX majors, FX crosses, gold, indices);
4. the single-bar stop-crossing rate at each class's minimum stop is at most 5%.

**Otherwise:** any of 2-4 failing, or a point ratio at or above 1, is a FAIL: the switch stays off. A point ratio below 1 whose interval includes 1, with 2-4
met, is UNDERPOWERED: the switch stays off and the owner is told so in those words. No re-run with other settings.

**Not covered:** WTI and Brent. The chosen line has no fit for them and the OVX layer was validated on ladder-v2 only (cboe-vol-range-ovx-*), so they stay as they
are whatever this test says.

**What has already been seen of this period (so the test is not a clean first look):** the live forward scorecard (/api/forecast-scorecard, 27 sessions from
2026-11-16) shows the chosen line about 6% better on pinball with its p90 lines passed somewhat too often; and on 2026-12-23 the HAR shadow's 64 sessions were
read by regime, which concerns the plain line's calibration, not the chosen line's. Both were read before this rule was written. The rule is copied from
2026-10-06 and was not adjusted to them. Those 27 sessions are reported separately, and the verdict is also given with them left out.

**Before 2027-01-04:** a script with the frozen parameters only (no fitting) is committed and tested on data up to 2026-08-21. `scripts/forecast_history/
forecast_fix.py` and `forecast_pick.py` must not be run on later data: they refit.

## Amendment H2 (2026-12-23): the holdout test is withdrawn, unopened

The owner withdrew section 2 and Amendment H1. The holdout was never opened, so there is no result, for or against. Section 1 (stability) stands.

A rehearsal on data to 2026-08-21 had just shown the pass mark could not do its job: condition 4 (stop crossing at most 5% in every class, both sides) sits at the
level the stops were fitted to, and over past 93-session windows a line as good as the walk-forward one met all four conditions about 9% of the time. The switch
`chosenRangeLine` stays off, and every range that follows the export line keeps doing so. The scripts and rehearsal are in the git history (removed 2026-12-23).

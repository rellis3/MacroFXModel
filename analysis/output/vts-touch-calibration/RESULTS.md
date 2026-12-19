# vts-touch-calibration — RESULTS

**Run 2026-12-19 (corrected). Pre-registered `forge/VTS_TOUCH_CALIBRATION_PREREG.md`, amendments A1, A2 (PRE-RESULTS) and A3 (POST-HOC).**

> **The first run of 2026-12-19 is VOID and is not scored.** It read as a clean null — the layer cut the gap on 0 of 40
> markets in every cell — and the mandatory pre-null bug audit then found that three of its four cells were not
> measuring the engine the desk ships. Amendment A3 records all six faults. Every correction demotes; none makes the
> study easier to pass. This file reports the corrected run only. Verification before it was spent: **all 12
> cross-checkable cells now reproduce the shipped engine exactly, and 8 of the 12 moved.**

## Verdict

| Hypothesis | Cell | Verdict | Why |
|---|---|---|---|
| **H1** | return touches, which way | **UNDERPOWERED** | 0 of 40 pass. Median MDE **2.03 pp** against the registered 0.5 pp materiality bar; **0 of 40** markets are powered |
| **H1b** | inside touches, which way | **UNDERPOWERED** | 0 of 40 pass. Median MDE **0.99 pp**; 0 of 40 powered |
| **H1b** | return touches, big move | **UNDERPOWERED** | 0 of 40 pass; 38 of 40 underpowered. Carries one marginal G5b flag (UK100), in the direction that cannot be leakage |
| **H1b** | inside touches, big move | **NULL** | The one adequately powered cell (median MDE 0.35 pp, 35 of 40 powered) — and the layer makes the gap **worse**: 1.396 → 1.706 pp, with 17 of 40 worsening on a range clear of zero |
| **H2** | regime-aware layer | **not gated** | Beats the flat layer on 37 of 40 (return) and 34 of 40 (inside), but neither beats the raw engine on the gated statistic, and H2 was never put through G1–G3 |
| **H2b** | forecast-sigma bias | **not computed** | Registered as descriptive. Not run. Outstanding |
| **H3** | live forward gap | **not scored** | Forward record, `vts-touch-live-gap`, score on/after 2027-03-15 |

**Banked verdict: `underpowered`.** The registered question — can a monotone rescale make these odds honest without
costing the ranking — is **not answered** by this design on the which-way cells. It is answered "no" on inside big move.

## The finding that decides it

The study cannot resolve the effect it registered, and **no feasible amount of data would fix that.**

| Cell | median block SE | MDE (2.8 x SE) | sessions needed for a 0.5 pp bar | i.e. |
|---|---|---|---|---|
| return / which | 0.717 pp | **2.01 pp** | 24,535 | **97 years a market** |
| inside / which | 0.355 pp | 0.99 pp | 6,019 | 24 years a market |
| return / big | 0.251 pp | 0.70 pp | 3,004 | 12 years a market |
| inside / big | 0.126 pp | 0.35 pp | 762 | 3 years — already met |

We have about 1,520 sessions a market (2020-10 to 2026-12). The per-market worst-of-three decile gap is simply too
noisy a statistic to gate a 0.5 pp effect on, at any sample this desk will ever hold. **This is a statistic problem, not
a sample problem**, and it is the single most useful thing the study produced: the next version of this question has to
be asked with a different outcome measure, not with more history or a better layer.

Note how close this came to being reported as a confident null: A2 had made the MDE come from `null_from_P`, which
resamples outcomes only and so measures coin-flip noise rather than session-clustered variation. It put the median MDE
at 0.497 pp — just inside the bar — against the 2.03 pp the study's own date-block bootstrap gives for the same
quantity (SE ratio **4.00x**). On that figure every which-way cell would have been called NULL.

## What the layer actually does

G1 (reduction >= 0.5 pp, range clear of 0, both halves) passes on **0 of 40 markets in all four cells**. In no cell does
a single market show a real improvement; in several the layer makes things reliably worse.

| cell | gap before | gap after | markets improving (range clear of 0) | markets worsening (range clear of 0) | median reduction |
|---|---|---|---|---|---|
| return / which | 3.344 | 3.248 | **0 of 40** | 1 of 40 | +0.138 pp |
| inside / which | 1.923 | 2.195 | **0 of 40** | 4 of 40 | -0.352 pp |
| return / big | 1.596 | 1.806 | **0 of 40** | 8 of 40 | -0.243 pp |
| inside / big | 1.374 | 1.703 | **0 of 40** | 17 of 40 | -0.286 pp |

**G3 holds: the ranking is untouched.** The log-loss lift over the benchmark does not fall in 40 of 40 markets
(39 of 40 on inside which-way). Median lift before and after: 6.55% -> 6.64% (return which), 31.7% -> 31.8% (return big).
Whatever is wrong here, the engine's ordering of touches is not it — which is what sections 53 and 54 validated, and it stands.

## The real finding the worst-of-three was hiding

A3's fix F5 records the per-class gaps. They show the layer is **not** inert — it moves the three outcomes in opposite
directions, and the gate reads only the loser.

| outcome (return touches, which way) | improved in | median gap before | median gap after |
|---|---|---|---|
| through | **20 of 40** | 2.265 pp | 2.225 pp |
| rejected | **37 of 40** | 3.205 pp | 2.215 pp |
| neither | **12 of 40** | 3.000 pp | 3.255 pp |

The layer improves the **rejected** odds in **37 of 40 markets**, by a median of **0.99 pp** — the largest consistent
movement anywhere in this study. It worsens **neither** in 28 of 40. Because *neither* is usually the worst of the three,
and the registered gate reads the worst, the gate sees nothing. The winning class differs before and after in
**26 of 40** markets, so `reduction_pp` is often a difference between two different outcomes' gaps.

**This is not a result and is not banked as one.** The prereg is explicit that per-class disaggregation is descriptive
only and "never a result — at most a candidate for its own prereg". It has no confidence range, no both-halves check and
no multiplicity correction: `boot_gap` bootstraps the worst of the three, not each class, so these 37-of-40 counts
cannot be gated with what was computed. It is written down here as **the strongest candidate this study produced for its
own registration**: a per-outcome recalibration, gated per outcome, on a statistic that is not a maximum.

## A design finding no correction removes

The layer minimises negative log-likelihood. The gate reads the worst-of-three decile gap. **These are different
objectives and on the chain's own odds their optima sit on opposite sides of T = 1.** Gap-minimising T against
NLL-minimising T: GOLD inside 0.99 vs 1.05, GOLD return 1.04 vs 1.10, EURUSD inside 0.95 vs 1.01, EURUSD return 1.13 vs
1.24.

The consequence is recorded directly in the output as the **oracle** — a temperature fitted with hindsight *on the test
outcomes themselves*, the ceiling the registered layer could ever reach:

| cell | oracle beats raw | median oracle T |
|---|---|---|
| return / which | 32 of 40 | 1.173 |
| inside / which | 20 of 40 | 1.050 |
| return / big | 30 of 40 | — |
| inside / big | 31 of 40 | — |

Even allowed to cheat, a single temperature fails to beat the raw engine on 8 of 40 return and **20 of 40 inside**
markets. A layer fitted to maximise likelihood is not fitted to minimise the statistic this study gates on, and no
amount of honest fitting repairs that. It is a limit of the registered design, stated rather than amended away.

## Controls

- **G4 — PASS**, from outside the pipeline. Planted temperatures recovered: 1.3 -> 1.2955 [1.254, 1.345], 1.6 -> 1.5945
  [1.543, 1.655]. On already-calibrated input T -> 0.9966 [0.965, 1.034] with no gap reduction (-0.013 pp
  [-0.088, 0.082]). Planted Platt slope recovered, a*a0 = 1.0084.
- **G5a — 0 failures of 160 cell-tests, and the gate is partly decorative.** A3 fault F4: in the binary arm a full
  shuffle drives the Platt slope to ~0, so the "recalibrated" odds *are* the base-rate benchmark and the lift is
  identically zero (0.00 to 0.04 across all 40 markets in both big cells). **That arm cannot fail.** In the 3-class arm
  the temperature runs to 2.18-3.58 and the lift is strongly negative whatever the pipeline does.
- **No placebo in this study re-runs the walk.** G5a shuffles already-computed out-of-sample predictions and fits one
  layer on the pooled rows in-sample; the engine walk, the block boundaries and the cross-fit — the only parts that
  could leak — are never exercised. **No verdict here may be described as backed by a leakage control.** A real placebo
  costs the study again and is not pretended to.
- **G5b — 1 failure of 160 cell-tests (UK100, return big).** Its range is [-1.037, -0.0021]: it excludes zero by
  0.002 pp at 25 reps, and the exclusion is **negative** — the layer doing worse on calibrated input. Leakage would show
  a *positive* reduction, so the direction rules out the thing G5b exists to catch. ~8 two-sided exclusions are expected
  by chance across 160 tests at 95%; we see one. Reported as a flag; the cell is independently UNDERPOWERED (38 of 40)
  so no verdict rides on it.
- **Lookahead — clean** (audited): the 13 block test windows tile exactly with no overlap or gap, calibration is
  strictly [t0-3y, t0), the cross-fit uses calibration rows only, and `rvday` is normalised with calibration-window
  statistics. The row join reproduces the chain's stored odds to 3 dp in all six cross-checkable which-way cells. No
  rows are dropped by this study.

## What this changes

Per section 8 of the prereg, an underpowered verdict banks as `underpowered` with the MDE per cell and a statement of
what would make it testable. What would:

1. **A different outcome statistic.** Not the per-market worst-of-three decile gap — it needs 97 years a market. A
   proper scoring-rule decomposition (refinement vs reliability) or a per-outcome gap would be resolvable on the data
   we hold. This is the recommended next prereg.
2. **A per-outcome layer, gated per outcome.** The rejected-class movement (37 of 40, ~1 pp) is the candidate.
3. **A real placebo through the walk**, so a future verdict can honestly claim a leakage control.

**The page is not changed to print recalibrated odds** — nothing here earns that. The touch panel keeps its ranking
language and its scorecard, which G3 continues to support on 40 of 40 markets. It should **not** be changed to the
null branch's wording either: we did not show the odds cannot be fixed, we showed this design cannot tell.

## Files

Per-market detail: `markets/<MARKET>.json` (40 files, committed — 336 KB, the evidence behind every count in this
file; rebuild with `python scripts/vts-touch-calibration/run.py ALL`). Aggregate: `results.json`. QA: `QA.json`.
Controls: `g4_control.json`, `g5_self_test.json`. The void run's output is **not** in the repo and is not recoverable
from it — it was kept out of the working tree deliberately so no later reader can quote a number from it.

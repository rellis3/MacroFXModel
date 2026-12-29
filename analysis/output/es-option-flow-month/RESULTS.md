# es-option-flow-month: exploratory, not pre-registered as a study

Rules fixed first in `PLAN.md` (commit 97cee0d5). Run 2026-12-29, seed 20261229, 2,000 shuffles. Bug audit done on the first run (below).

## Decision by the fixed rule: NOTHING VISIBLE. The year is not bought on this evidence.

Data: 18 full days, 198 half-hour windows, 40 in the top fifth by size of lean. Moves are in units of the day's forecast sigma, before costs.

| Same-day expiry flow, then... | Went that way | Average move [95%] | Beats other days' flow | Halves | Effect it would catch 80% of the time |
|---|---|---|---|---|---|
| 30 minutes | 42.5% | -0.029 [-0.056, +0.011] | 7.3% of shuffles | -0.037 / -0.023 | 0.06 |
| 60 minutes | 50.0% | -0.013 [-0.053, +0.052] | 32.6% | -0.037 / +0.006 | 0.07 |

The bar was 95% of shuffles, both halves above zero, and a positive slope after removing the window's own move. None of the three held at either horizon. The slope is
negative at both. An effect smaller than about 0.06 could have been missed.

Sanity: flow moves with price inside its own window (correlation +0.27), so the side flag and the signs are right.

## Described only: no weight, not in the rule
- **All expiries together:** 30 min -0.011 (beats 35%), 60 min +0.032 (90%), to the close +0.129 [-0.011, +0.312] (98.7%), halves +0.090 / +0.159.
  One of several side reads; its interval includes zero; windows to the close overlap within a day.
- **The video's rule on the day's TRADED volume**, first time one side is 2x: 17 days, +0.103 after 60 minutes, right on 82%. No wrong-day comparison was made for it,
  and it is fragile: before a small fix to how each strike's vol is estimated it read +0.007 and 59%. At 4x only 3 days.
- **The traded balance is less tied to price than the open-interest one:** median within-day correlation 0.85 (0.09 to 0.99), against 0.97 to 0.99.

Both leads were seen after the fact among about eight side reads. They may only be tested on data not used here, with the rule fixed first.

## Audit (independent; code and data only)
Same-day lean reproduced on 44 windows; every point estimate reproduced; planted moves recovered at their size. Three faults, none touching the table above, fixed and
re-run: expiries from 18 Dec on sit on the March future, about 60 points higher, and had December's basis; the traded balance used whole-day vols (lookahead); the
smallest detectable effect was understated. First run kept in `results_before_audit.json`. The fixes themselves have not been audited again.

Left out: 539,346 strategy rows (21%), 80 with no side, 537,471 outside 09:30 to 16:00 New York, and two half days.

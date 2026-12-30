# reach-chosen-sigma — results

Prereg: `forge/REACH_CHOSEN_SIGMA_PREREG.md` (committed in `b2ba04ad2`, 2026-12-30). Run 2026-12-30, seed 20261230, B = 2000. Branch `main`. Ledger id: `reach-chosen-sigma`.

## Verdict: VALIDATED (on the sample it was scored on; not yet confirmed forward)

The frozen reach model, coefficients untouched, forecasts better when distance is measured in the chosen forecast's size of day. Skill over the plain size: 1.07% [0.82, 1.32] in 2022-24 and
1.65% [1.06, 2.44] in 2025-26. The gain is small on ordinary days and large where the two sizes disagree by 20% or more, a quarter of all rows: there the plain size said 21.0% when 27.1%
happened (chosen bigger) and 25.1% when 20.1% happened (chosen smaller); the chosen size said 26.2% and 19.6%.

## Scored cells

| Cell | rows | Skill | 95% CI | MDE | Pass bar | p | Cell verdict |
|---|---|---|---|---|---|---|---|
| 2022-24 | 4,408,709 | 1.07% | [0.82, 1.32] | 0.37% | above 0 | 0.0005 | VALIDATED |
| 2025-26 | 2,393,506 | 1.65% | [1.06, 2.44] | 1.01% | above 0 | 0.0005 | VALIDATED |

Other gates: calibration error 0.76 to 1.0pp and 0.45 to 0.48pp (allowed +0.5); better in 4 of 4 classes; the inverted ratio is worse (-3.73%).

## Controls

Independent audit: ratios shuffled across dates cost 1.1 to 1.4%; a size set from the realised range (cheating on purpose) gains 9%; the design matches the exported model to 7e-11; first-touch minutes recomputed from M1 all match.

## Deviations from the prereg

Amendment A1 (post-hoc): the first run used today's forecast settings on old sessions. It gave 1.20 and 1.66%. Corrected here; all gates still pass.
Part of the gain is the event multiplier, which the chosen size carries and the plain one does not. Against a plain size that carries it too: 0.66% [0.44, 0.90] and 1.39% [0.80, 2.24]. With every implied vol lagged one more day: 1.22 and 1.55%.

## Descriptive

All windows gain (30 minutes to 4 hours: 0.6 to 0.8%). On quiet calibration alone the plain size is slightly better in 2022-24 (0.76 against 1.00pp).

## What this changes

The morning sheet, the pair page's level engine and the technical room measure chances in the chosen size; the "two models disagree" warning goes. The shadow record keeps the plain size it was registered with, so the two can be compared forward.
It is about how far, never which way, and says nothing about whether a level holds.

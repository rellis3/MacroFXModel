# es-option-move-size: results

Prereg: `forge/ES_OPTION_MOVE_SIZE_PREREG.md` (commit a7e7d2407, 2026-12-30). Run 2026-12-30, seed 20261230, B = 2000. 124 days, 29 Jun to 23 Dec 2026.

## Verdict: H1 CONTEXT, H2 to H5 NULL

The price of same-day ES options says how big the rest of the day will be, beyond recent and same-day volatility, range so far and Fed days. What is bought and sold adds nothing clear on top.
Effect: log change in the remaining range for a one-standard-deviation surprise (0.129 is +13.8%).

| Cell | Days | Estimate | 95% CI | MDE | Bar | Shuffle p (needs 0.01) | Error cut, earlier days only | Verdict |
|---|---|---|---|---|---|---|---|---|
| H1 option price | 124 | +0.129 | [+0.078, +0.173] | 0.085 | 0.10 | below 0.0005 | +7.0% [+1.8, +11.7] | CONTEXT |
| H2 volume | 114 | +0.004 | [-0.053, +0.055] | 0.095 | 0.10 | 0.88 | -0.5% | NULL |
| H3 puts against calls | 124 | +0.026 | [-0.017, +0.069] | 0.075 | 0.10 | 0.21 | +0.1% | NULL |
| H4 net buying | 124 | +0.039 | [-0.007, +0.080] | 0.074 | 0.10 | 0.08 | +0.5% | NULL |
| H5 trading near price | 124 | -0.014 | [-0.051, +0.031] | 0.072 | 0.10 | 0.54 | -2.4% | NULL |

H1 passed all five registered gates, but its interval starts below the 0.10 bar, so the QA gate does not allow "validated" (amendment A1, a demotion). The link is real on these days; that it is worth 0.10 is not
shown. The forward record is `es-option-size-forward`.

## Audit (independent, code and data only): clean
All 620 rows and five estimates rebuilt. With measures shuffled by day, all gates pass in 0.9% of runs a cell. A planted 0.10 effect is found in 30 to 40 of 40 runs. H1 keeps t of 4.6 or more in every
variant (other volatility measures, implied-vol windows, extra controls, Fed days dropped +0.117). No verdict word changes with the seed.

## Descriptive (no weight)
- **The video's rule** (puts at least double calls, now and at the checkpoint before): 14 days. The range after it was 1.28 times the chart's expectation [1.04, 1.55], and 1.13 [0.93, 1.37] once the
  option price is known. Price fell to the close 62% of the time against 50%; that gap is within chance (shuffle p 0.43), and on the first flag of each day it fell on 7 of 14.
- Puts against calls WITHOUT the option price as a control: +0.071 [+0.025, +0.117]. The option price already carries it. Not a pass: it was never a scored cell.

## Where the highs and lows come from
Minute closes of the OANDA mid price, so the range is slightly smaller than a chart's.

## What this changes
No page, bot or rule.

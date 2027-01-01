# four-hour-direction: results

Prereg: `forge/FOUR_HOUR_DIRECTION_PREREG.md` (committed in `1f7a32179`, inputs widened before any result in `dcab90632`, 2027-01-01). Run 2027-01-01, seed 20270101, B = 4000.
Branch `four-hour-direction`. Ledger ids: `four-hour-direction`, `four-hour-direction-lag`.

## Verdict: NULL

All the site's inputs together do not call the next four hours on 13 markets at 08:00 and 12:00 London, 2019-01-01 to 2026-08-21, every window out of sample. The linear model was right 50.6% of the time and the boosted trees 50.0%; neither interval reaches the +0.04 bar, and both lose the spread when traded. The dollar-pair lag flag is UNDERPOWERED before costs and NULL after them.

## Scored cells (after the audit's corrections; unit = a usual four-hour move; average round-trip spread 0.057)

| Cell | n | Estimate | 95% CI | Right | MDE | Bar | p (one-sided) | First run | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| linear-info | 3,963 slots, 51,220 calls | +0.005 | -0.013 to +0.022 | 50.6% | 0.025 | +0.04 | 0.268 | +0.001 | NULL |
| linear-net | 2,855 slots, 9,969 calls | -0.060 | -0.095 to -0.026 | 47.4% | 0.050 | +0.04 | 1.000 | -0.051 | NULL |
| trees-info | 3,963 slots, 51,220 calls | -0.005 | -0.023 to +0.012 | 50.0% | 0.024 | +0.04 | 0.708 | -0.011 | NULL |
| trees-net | 2,531 slots, 8,582 calls | -0.052 | -0.089 to -0.014 | 47.4% | 0.054 | +0.04 | 0.997 | -0.078 | NULL |
| lag-info | 2,746 slots, 5,427 calls | +0.026 | -0.010 to +0.065 | 50.6% | 0.055 | +0.04 | 0.079 | +0.027 | UNDERPOWERED |
| lag-net | 2,746 slots, 5,427 calls | -0.042 | -0.078 to -0.003 | 47.9% | 0.054 | +0.04 | 0.982 | -0.041 | NULL |

Every registered gate except the controls failed in the four model cells. The two models' net MDEs (0.050, 0.054) are above the bar; they are still NULL because the whole interval is below zero.

## Controls
- Planted input (about 0.1 correlation): found, +0.051 [+0.035, +0.068] linear and +0.048 [+0.036, +0.061] trees. The pipeline can see an edge.
- Inputs moved 250 days: -0.005 and 0.000, both intervals across zero.
- Random sides, always long and following the market's own move: no model cell beat all three.

## Deviations from the prereg
- PRE-RESULTS: credit, plumbing, economies, buyers and sellers, currency strength over 5 and 20 days and links between markets were added at the owner's request after a crash and before any score.
- POST-HOC: an independent audit found faults in the inputs, not in the outcomes or scoring. Seven were corrected and the study re-run; no verdict changed (first run: `results_as_run.json`). See the prereg's amendments.
- Not correctable here: `features/surprises.parquet` has no rows from about April 2025 to September 2026, so the all-currency surprises are zero over the last 16 months.

## Descriptive (no verdict)
Each input family alone, linear model, at mid:

| Family | Estimate | 95% CI | Right |
|---|---|---|---|
| own price | +0.005 | -0.012 to +0.020 | 50.6% |
| range and volatility | +0.004 | -0.011 to +0.019 | 50.4% |
| currency strength | +0.012 | -0.004 to +0.027 | 50.7% |
| rates | -0.001 | -0.021 to +0.018 | 50.2% |
| mood | +0.000 | -0.017 to +0.017 | 50.8% |
| commodities | +0.018 | -0.000 to +0.036 | 50.8% |
| releases | -0.001 | -0.019 to +0.016 | 50.0% |
| positioning | +0.000 | -0.016 to +0.016 | 49.9% |
| credit | +0.003 | -0.017 to +0.022 | 50.7% |
| plumbing | -0.001 | -0.021 to +0.017 | 50.4% |
| economies | -0.000 | -0.015 to +0.014 | 50.2% |
| links between markets | +0.003 | -0.012 to +0.020 | 50.4% |

Option inputs, second half of each history: the euro -0.011 (49.0% right, 1,536 calls) and gold +0.067 [-0.010, +0.142] (52.3%, 878 calls). Gold was up in 53% of those windows anyway. Two markets, several looks, no correction: not a candidate without its own prereg on new days.

The lag flag was positive before costs in all eight years (+0.005 to +0.057) and lost 0.042 after the spread.

Highs and lows are used only for the range inputs, from OANDA M1 mid bars. No stop or touch is read.

## What this changes
The four-hour card shows how far, what is driving it, what is due and what would change the story. It shows no side, and says "no tested edge on direction". It would reopen with news history, option history on more markets, or intraday order flow: inputs this test did not have.

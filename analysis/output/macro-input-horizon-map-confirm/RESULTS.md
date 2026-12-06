# macro-input-horizon-map-confirm: results

Prereg: `forge/MACRO_INPUT_HORIZON_MAP_CONFIRM_PREREG.md` (registered in `7ee6514a`; A1 data screen in `c8119e7f`; both before any 2005-15 outcome). Run 2026-12-06, seed 20261206, B = 2000, 500 placebo draws. Branch `ccr-3797e99a-x2xnyh`.

## Verdict: F5-h3 VALIDATED; carry at 10 and 20 days NULL

**F5-h3**, the yield-gap shock: trade the side of an extreme 5-day change in the 2y yield gap (|z| >= 1.5), hold 3 days. Frozen from `macro-input-horizon-map` and scored on 2005-07 to 2015-12, a decade no test had used.
- Net per trade: +0.085 [+0.026, +0.141], p 0.003.
- 5,235 calls over 1,566 days; hit rate 53.1%.
- Gross +0.103, against a placebo 95th percentile of +0.032.
- Both halves positive: 2005-10 +0.101, 2011-15 +0.069.
- Unscreened: +0.088.
- All gates hold.

Across the three samples it now reads: 2005-15 +0.085 (validated), 2016-22 +0.016 (weak, the fitting period), 2023-26 +0.131 (all gates, failed Holm). t ≈ 2.9 here, below the 3 needed for anything live, so it stays research and shadow only.

**Carry (2y gap level, |z| >= 1.0)**: NULL at both horizons.
- 10 days: −0.028 [−0.096, +0.039].
- 20 days: −0.041 [−0.129, +0.042].
- 2008 cost −0.26/−0.43, and both halves are negative.

## Scored cells (2005-15, screened)
| Cell | Calls | Net | 95% CI | p | MDE | Gates | Verdict |
|---|---|---|---|---|---|---|---|
| F5-h3 (primary, alpha 0.05) | 5,235 | +0.085 | [+0.026, +0.141] | 0.003 | 0.08 | 3/3 | VALIDATED |
| L-h10 (Holm over 2) | 35,428 | −0.028 | [−0.096, +0.039] | 0.78 | 0.10 | 0/3 | NULL |
| L-h20 (Holm over 2) | 35,208 | −0.041 | [−0.129, +0.042] | 0.81 | 0.12 | 0/3 | NULL |

## Concentration (descriptive)
- **F5-h3 by year:** 8 of 11 years positive (2005 +0.22, 2008 +0.24, 2010 +0.13, 2011 +0.14; losers 2006 −0.09, 2009 −0.09, 2014 −0.18).
- **F5-h3 by pair:** 13 of 15 positive. Best: EURGBP +0.16, AUDJPY +0.15, AUDCAD +0.13. Worst: GBPAUD −0.04. In 2023-26 the CAD crosses lost; here they gained.
- **A1 screen:** dropped calls touching 10 bad pair-days (> 8 sigma). Screened and unscreened agree.

## What this changes
- **The 5-day yield-gap shock is the first evidenced fast trigger for the swing bias:** side = direction of the rate shock, hold about 3 days.
  - It goes into the engine as a shadow trigger, with its own forward record.
  - It is not live until |t| >= 3, or a bid/ask M1 re-run holds.
- **Carry does not set the side at 10-20 days**, in 2005-15 or 2023-26.
  - Neither does the 63-day rate trend.
  - The slow side has no evidenced input yet.

## Limits
- Yahoo midnight snapshots with a flat 0.03 sigma cost, not bid/ask fills.
- 15 pairs of 6 currencies.

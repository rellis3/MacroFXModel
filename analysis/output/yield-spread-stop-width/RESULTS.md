# yield-spread-stop-width: results

Prereg: `forge/YIELD_SPREAD_STOP_WIDTH_PREREG.md` (committed in `ec713f0c`, 2026-12-28). Run 2026-12-28, seed 20261228, B = 2000, 400 control shifts.
Branch `claude/eager-rubin-u9sbo5`. Ledger id: `yield-spread-stop-width`.

## Verdict: UNDERPOWERED

No width passed the gate, and no width made money that can be told from zero. 167 trades in 21 years cannot separate the widths: the
smallest difference this test could find is 0.22 to 0.50% a trade, against a pass bar of 0.10%.

## Scored cells (width minus 0.6 sigma, net % a trade, n = 167 trades in 110 months)

| Width | Estimate | 95% CI | MDE | Pass bar | Holm p | Verdict |
|---|---|---|---|---|---|---|
| 1 sigma | +0.130 | [-0.013, +0.299] | 0.22 | 0.10 | 0.32 | underpowered |
| 2 sigma | +0.055 | [-0.134, +0.274] | 0.38 | 0.10 | 1.00 | underpowered |
| 3 sigma | -0.041 | [-0.280, +0.238] | 0.45 | 0.10 | 1.00 | underpowered |
| 4 sigma | -0.077 | [-0.355, +0.251] | 0.50 | 0.10 | 1.00 | underpowered |

| Gate | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| 1. difference above 0, Holm | fail | fail | fail | fail |
| 2. own mean above 0 | fail | fail | fail | fail |
| 3. both halves | pass | pass | fail | fail |
| 4. 95th percentile of controls | fail (88) | fail (70) | fail (49) | fail (38) |
| 5. sensitivity signs (10 trades, no information) | pass | pass | fail | fail |

## All widths (net of 0.02% a trade)

| Width | Net % a trade | 95% CI | Stopped | Wins | Avg win | Avg loss | Worst | Max drawdown |
|---|---|---|---|---|---|---|---|---|
| 0.6 | -0.027 | [-0.190, +0.169] | 88% | 11% | +2.82 | -0.39 | -2.1 | -15 |
| 1 | +0.103 | [-0.107, +0.344] | 74% | 24% | +2.40 | -0.62 | -1.9 | -11 |
| 1.5 | +0.026 | [-0.204, +0.280] | 67% | 29% | +2.26 | -0.90 | -2.9 | -20 |
| 2 | +0.028 | [-0.214, +0.309] | 57% | 37% | +2.05 | -1.13 | -3.8 | -15 |
| 3 | -0.067 | [-0.354, +0.262] | 42% | 43% | +1.87 | -1.53 | -5.8 | -30 |
| 4 | -0.104 | [-0.435, +0.263] | 28% | 46% | +1.81 | -1.70 | -7.7 | -39 |
| 6 | -0.065 | [-0.433, +0.330] | 13% | 47% | +1.87 | -1.81 | -7.4 | -46 |
| none | -0.007 | [-0.351, +0.364] | 0% | 48% | +1.86 | -1.72 | -7.8 | -39 |

Drawdown is the sum of equal-notional trade returns in %, by exit date.

## Controls

- **Pipeline check: passes.** With GS2 wrongly known 2 days into its month and no stop, trades from 2015 make +0.40% with 61% wins (n 372),
  the old banked picture. On published dates it is gone.
- **Live match:** z equals the live plan on 2026-12-28 (5 of 5 pairs) and the journal's stored entries of 2026-12-16 (USDCAD -5.787, AUDUSD -2.144).
- **Shifted dates:** controls average -0.03 to -0.05% a trade, about minus the cost.
- **Mirror:** the same stops on reversed directions make +0.135 at 0.6 sigma and +0.084 at 1 sigma, so +0.103 at 1 sigma is not
  evidence for the signal. Taken without its three best differences, 1 sigma beats 0.6 by +0.033, not +0.130.
- **Financing** (short-rate gap less 0.7% a year): net 1 sigma +0.080, none -0.066.

## Bug audit

Independent `bug-audit` pass: 30 of 30 trades and all 1,169 stop fills recomputed; z, bootstrap, Holm and gates reproduced. Two faults, both of
design. (A) The foreign rate is assumed out 45 days after its month starts (measured median 42, slow tail 61), and that print triggers most
entries, so results move a lot with a few days of lag. (B) The registered 16-day sensitivity check left 10 trades and says nothing.

## Post-hoc (Amendment A1; describes, cannot promote)

| Extra foreign lag, days | Trades | Net 0.6 | Net 1 | 1 minus 0.6 | 2 minus 0.6 |
|---|---|---|---|---|---|
| 0 | 167 | -0.027 | +0.103 | +0.130 | +0.055 |
| 3 | 137 | -0.056 | -0.049 | +0.007 | -0.036 |
| 5 | 121 | -0.325 | -0.412 | -0.086 | +0.270 |
| 8 | 92 | +0.040 | -0.072 | -0.112 | -0.020 |
| 12 | 54 | +0.237 | +0.322 | +0.085 | -0.020 |

The 1 sigma gain does not survive a 3-day change in one assumption.

**Prints entering on their publication day** (n = 684 trades, 183 months; not how the live plan dates them): every width is within 0.04% a trade of 0.6 sigma.
1 sigma +0.027 [-0.052, +0.109], 2 sigma +0.003 [-0.133, +0.138], 4 sigma -0.025 [-0.227, +0.169], none -0.039 [-0.276, +0.190].
All widths net between -0.07 and 0.00, all inside their controls (36th to 59th percentile).

## Deviations from the prereg

None in the scored run. Amendment A1 (post-hoc) added the two tables above. The code's floor for the pipeline check was 55% wins where the prereg
says "about 60%"; the value was 61%.

## What this changes

Nothing in the journal. No width is better on evidence. What width does change is the shape: tight stops lose small and often,
wide stops win about half the time with much bigger losses. It would reopen with first-release dates for the foreign rates (ALFRED) or an entry signal with an edge.

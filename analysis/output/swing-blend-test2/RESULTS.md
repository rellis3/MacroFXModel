# swing-blend-test2 — RESULTS (run 2026-12-06)

Prereg `forge/SWING_BLEND_TEST2_PREREG.md` (committed 7de5ca3e before any fit). Seed 20261206. Script
`scripts/swing-blend-test2/blend.py`. Walk-forward (rolling 5-year fit, refit each January), predictions for entries
2010-01 → outcome end 2026-08-22, 15 pairs, 25 features across engines 1, 2, 3 and 5/6.

## Answer

- **The blend fails at every horizon, and the combination does not improve on simpler models: it is worse than all
  of them.** Brier skill vs a coin flip is significantly NEGATIVE at 5/10/20/40 sessions (−0.9% to −3.5%), and ENS
  loses to equal-weight, macro-alone and momentum-alone with every paired CI below 0.
- **Why:** overconfidence. With 25 overlapping features pooled across 15 pairs and C = 0.05, the fitted probabilities
  spread too far from 50%. The ORDER is partly right at 40 sessions (up-rate rises from 48% in the lowest bin to 57%
  in the 60%+ bin) but the stated probabilities are not: a 65% call wins about 57%.
- **Trading at the 45/55 bands:** about 0 net (+0.009, +0.008, −0.003, +0.025), never above the placebo.
- **Time split:** 2010-17 loses at every horizon (−0.05 to −0.13); 2018-26 and 2023-26 win (+0.07 to +0.19). The blend
  works only in the recent regime, the same pattern as the single pieces.
- Verdicts: h5 NULL; h10/20/40 UNDERPOWERED for the trading bar (MDE 0.07-0.11), with Brier skill ruled out at every h.

| h | ENS Brier skill [CI] | Trade net [CI] | ENS vs EQ / MACRO / MOM (Brier) | Halves net 2010-17 / 2018-26 | 2023-26 net | Verdict |
|---|---|---|---|---|---|---|
| 5 | -0.92% [-1.39, -0.42] | +0.009 [-0.034, +0.049] | -0.69% / -0.81% / -0.90% | -0.052 / +0.070 | +0.089 | NULL |
| 10 | -1.65% [-2.58, -0.74] | +0.008 [-0.045, +0.058] | -1.01% / -1.48% / -1.50% | -0.074 / +0.086 | +0.114 | UNDERPOWERED |
| 20 | -1.90% [-3.26, -0.55] | -0.003 [-0.061, +0.057] | -1.25% / -1.53% / -1.45% | -0.127 / +0.114 | +0.188 | UNDERPOWERED |
| 40 | -3.49% [-6.39, -0.54] | +0.025 [-0.053, +0.100] | -2.93% / -2.93% / -2.60% | -0.078 / +0.122 | +0.180 | UNDERPOWERED |

## Every model (Brier skill / trade net), descriptive

| h | ENS | EQ | MACRO | MOM | E1 macro | E2 carry+mom | E3 COT | E5/6 regime+cross |
|---|---|---|---|---|---|---|---|---|
| 5 | -0.92% / +0.009 | -0.23% / -0.003 | -0.11% / +0.020 | -0.02% / +0.073 | -0.23% / -0.010 | +0.10% / +0.097 | -0.12% / -0.164 | -0.71% / -0.020 |
| 10 | -1.65% / +0.008 | -0.63% / -0.012 | -0.17% / -0.014 | -0.15% / +0.035 | -0.34% / -0.021 | -0.01% / +0.034 | -0.23% / -0.215 | -1.08% / +0.010 |
| 20 | -1.90% / -0.003 | -0.64% / +0.002 | -0.36% / -0.028 | -0.45% / +0.072 | -0.66% / -0.046 | -0.15% / +0.065 | -0.17% / +0.122 | -0.86% / +0.034 |
| 40 | -3.49% / +0.025 | -0.56% / +0.024 | -0.55% / -0.019 | -0.89% / +0.022 | -1.13% / -0.040 | -0.31% / +0.028 | -0.28% / +0.037 | -1.78% / +0.022 |

Only E2 at 5 days has positive Brier skill (+0.10%). Momentum and carry trade best (+0.03 to +0.10), the regime and
cross-asset family hurts the blend most.

Reliability at 40 sessions (P bin: actual up-rate): 0.00-0.40: 0.483 (n 12396) · 0.40-0.45: 0.520 (n 9813) · 0.45-0.50: 0.510 (n 11866) · 0.50-0.55: 0.514 (n 11518) · 0.55-0.60: 0.542 (n 8139) · 0.60-1.00: 0.573 (n 10653).

## What it changes

- No blend becomes Clock A. The swing engine keeps the single validated pieces as context.
- A recalibrated blend (probabilities shrunk to their real hit rates), or a blend of E2 alone, would be new tests under
  their own prereg; recalibration was ruled out here in advance.
- Test 3 (hold vs exit on invalidation) runs on the plain midnight bias, per the prereg.

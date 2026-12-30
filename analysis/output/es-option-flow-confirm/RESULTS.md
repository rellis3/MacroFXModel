# es-option-flow-confirm: results

Prereg: `forge/ES_OPTION_FLOW_CONFIRM_PREREG.md` (commit 5d02daf30, 2026-12-30). Run 2026-12-30, seed 20261230, B = 2000. Ledger ids: `es-option-flow-close`, `es-option-volume-balance`.

## Verdict: H1 NULL, H2 UNDERPOWERED

Neither December lead held on 106 unseen days (29 Jun to 25 Nov 2026). Moves are in units of the day's forecast sigma, before costs.

| Cell | n | Estimate | 95% CI | Smallest effect it could see | Bar | Beats shuffles | Right | Verdict |
|---|---|---|---|---|---|---|---|---|
| H1 all-expiries flow, then to the close | 234 windows, 90 days | +0.011 | [-0.029, +0.057] | 0.071 | 0.10 | 76% (needed 97.5%) | 50% | NULL |
| H2 traded volume 2 to 1, next hour | 97 days | -0.001 | [-0.054, +0.055] | 0.088 | 0.06 | 52% (needed 97.5%) | 43% | UNDERPOWERED |

December had +0.129 and +0.103.

| Gate | H1 | H2 |
|---|---|---|
| Beats 97.5% of shuffles | no | no |
| Interval above zero | no | no |
| Both halves above zero | no (-0.015, +0.045) | no (-0.020, +0.017) |
| Positive after price control | yes | no |
| Positive without best three days | no (-0.010) | no (-0.030) |
| Positive after cost | yes (+0.002) | no (-0.010) |

## Controls
Shuffled means -0.004 and -0.002. A move planted at 0.10 is found: H1's shuffle gate passes 98% of the time at that size.

## Audit (independent, code and data only)
Both estimates were rebuilt from the raw files and matched. Faults found, none fixed in the script because none moves an estimate by more than about 0.001:
- H2's word depended on the seed. Demoted (amendment A1).
- Far expiries carried a stale gap to their future when too few pairs traded, up to 80 points out. Repaired, H1 reads 0.0110.
- OANDA stepped about 13 points against the options on 15 Sep. Without that day H1 is 0.0125, H2 +0.0001.
- The stated smallest effects were for a 5% test, not 2.5%. Restated above.
- Strategy trades appear in several family files. The 14,463,351 rows are about 11.94 million distinct trades. Those rows are not used, so nothing scored changes.

Flow moves with price inside its own window by +0.10 here against +0.27 in December. That is not a fault: minute by minute the link is there (0.17) and at the right minute.
December was unusual; why is not known.

## Deviations from the prereg
Amendment A1 only. The first start stopped on a failed price download before anything was scored; prices were then cached and the same script was run.

## Descriptive (no weight)
- Same-day flow: 30 min -0.007, 60 min -0.012, to the close -0.025. All expiries: 30 min +0.015 [-0.004, +0.032], 60 min +0.020 [-0.008, +0.048].
- H1 by month: Jul -0.019, Aug -0.031, Sep +0.011, Oct +0.032, Nov +0.114. A late rise is one of many ways to cut noise; it is not a lead.

## What this changes
No page, bot or desk rule. H1 is closed for ES options and the year is not bought for it. H2 would need roughly 230 days to see its 0.06 bar.

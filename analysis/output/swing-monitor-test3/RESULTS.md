# swing-monitor-test3 — RESULTS (run 2026-12-06)

Prereg `forge/SWING_MONITOR_TEST3_PREREG.md` (pushed in 238c9eb5 before scoring). Seed 20261206, B = 2000. Script
`scripts/swing-monitor-test3/test3.py`; data `fetch.sh` + `build_y2.py`. Fit 2020-26, confirm 2005-19 (incl. 2008).
10,162 trades on identical London-midnight entries; each exit variant scored on the same trades. Metric E = net edge
per day at risk (sigma units, cost 0.03 per round trip).

## Answer: deciding every day does not beat holding. Verdict CONTEXT (holding wins for metals); everything else UNDERPOWERED

- **0 of 18 cells: monitoring beats holding.** The fit-picked exit, scored on 2005-19, is within noise of hold in FX,
  oil/copper and indices. CIs are ±0.01-0.08 sigma/day, wider than the prereg expected (MDE 0.02-0.11 vs bar 0.01).
- **Metals (dollar-20d entry), h10 and h20: holding is better (mirror CONTEXT).** Exiting when the bias weakens costs
  −0.054 [−0.084, −0.024] and −0.074 [−0.115, −0.036] sigma/day, both halves negative.
- **FX (2y-gap shock): the entry works, the exit choice does not matter.** Hold E +0.022 to +0.030 sigma/day on
  2005-19 (Sharpe 0.50-0.62, 3,724 trades). Every exit lands within ±0.011 of hold; Sharpe is equal or lower.
  "Hold while the daily bias holds" (DAILY0, about 6 days) gives −0.005 vs a 3-day hold.

| Entry | h | Fit pick | Confirm ΔE vs hold [95% CI] | 2005-11 / 2012-19 | Hold E | Verdict |
|---|---|---|---|---|---|---|
| FX 2y-gap shock | 3 | DAILY0 | −0.005 [−0.027, +0.018] | −0.022 / +0.012 | +0.030 | UNDERPOWERED |
| FX 2y-gap shock | 5 | DAILY0 | −0.002 [−0.015, +0.012] | +0.010 / −0.011 | +0.027 | UNDERPOWERED |
| FX 2y-gap shock | 10 | DAILY0 | +0.004 [−0.012, +0.020] | +0.017 / −0.008 | +0.022 | UNDERPOWERED |
| Metals dollar 20d | 5 | SHOCK20 | −0.017 [−0.046, +0.009] | −0.030 / −0.006 | −0.045 | UNDERPOWERED |
| Metals dollar 20d | 10 | DAILY05 | −0.054 [−0.084, −0.024] | −0.079 / −0.028 | −0.033 | CONTEXT (hold better) |
| Metals dollar 20d | 20 | BIAS05 | −0.074 [−0.115, −0.036] | −0.080 / −0.067 | −0.019 | CONTEXT (hold better) |
| Oil/copper breakevens | 5 | BIAS05 | +0.013 [−0.011, +0.035] | +0.018 / +0.008 | +0.011 | UNDERPOWERED |
| Oil/copper breakevens | 10 | SHOCK15 | +0.013 [−0.010, +0.037] | +0.016 / +0.010 | +0.000 | UNDERPOWERED |
| Oil/copper breakevens | 20 | BIAS05 | −0.007 [−0.040, +0.025] | −0.005 / −0.009 | +0.023 | UNDERPOWERED |
| Oil/copper 3m 2y | 5 | DAILY0 | +0.006 [−0.072, +0.083] | −0.014 / +0.048 | −0.015 | UNDERPOWERED |
| Oil/copper 3m 2y | 10 | DAILY0 | +0.009 [−0.045, +0.067] | −0.002 / +0.045 | −0.018 | UNDERPOWERED |
| Oil/copper 3m 2y | 20 | DAILY0 | +0.007 [−0.032, +0.056] | −0.032 / +0.060 | −0.016 | UNDERPOWERED |
| Indices net liquidity | 5 | DAILY0 | +0.046 [−0.016, +0.118] | +0.194 / +0.044 | −0.046 | UNDERPOWERED |
| Indices net liquidity | 10 | DAILY0 | −0.004 [−0.042, +0.028] | +0.026 / −0.005 | +0.005 | UNDERPOWERED |
| Indices net liquidity | 20 | DAILY0 | −0.001 [−0.045, +0.048] | −0.037 / −0.001 | +0.001 | UNDERPOWERED |
| Indices 1m momentum | 5 | COMB05_15 | −0.006 [−0.031, +0.020] | −0.021 / +0.006 | −0.012 | UNDERPOWERED |
| Indices 1m momentum | 10 | BIAS0 | +0.004 [−0.009, +0.014] | +0.001 / +0.006 | −0.004 | UNDERPOWERED |
| Indices 1m momentum | 20 | BIAS0 | +0.013 [−0.005, +0.030] | +0.031 / −0.003 | −0.010 | UNDERPOWERED |

Holm over 18: no pass (smallest p 0.085).

## Descriptive (no verdict; post-hoc pattern, exploratory)

- **Exits cut losses on entries that lose; they don't add edge to entries that win.** Where hold E < 0 (oil/copper 3m
  2y, index momentum 20d) nearly every exit improves ΔE by +0.01 to +0.04. Where hold wins (FX, breakevens h20), exits give
  back a little.
- **The combined exit (bias inside 0.5 band, or a 1.5-sigma shock against) is the variant most often positive: 11 of 18
  confirm cells** (FX all 3, oil/copper all 6, index momentum h10/h20; negative for metals and net liquidity). It was picked on the fit period in only 1 cell, so
  this is a candidate for a forward record, not a result.
- **Dollar → metals: the first day the signal arms loses.** At threshold 1.0, onset trades lose (raw −0.07/20 days)
  while trades on every armed day win (+0.03, drift-removed +0.06). The edge sits in an extended dollar move, so for
  this rule holding beats monitoring.
- FX fit period (2020-26) hold E is weak (+0.004 at h3) and strong in 2005-19 (+0.030), as the banked F5 study found.

## What it changes

- **The daily bias is calculated every midnight but does not drive the exit by itself.** Default stays a fixed hold
  per entry (FX shock about 3-10 days; metals 20). Daily recompute is shown as lifecycle information (confirmed /
  weakening) until a forward record shows an exit adds edge.
- Next: put the combined exit (BIAS05 or SHOCK15) beside the fixed hold as a shadow on every entry, with its own record,
  and re-test after a year of forward data or on M1 (intraday reviews, laptop data).

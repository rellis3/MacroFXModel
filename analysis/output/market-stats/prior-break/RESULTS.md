# market-stats-prior-break: RESULTS (backward run 2026-12-12)

Prereg `forge/MARKET_STATS_PRIOR_BREAK_PREREG.md` (committed 7636449a9 before the run). Script
`scripts/market-stats/prior_break.py`; numbers `results.json`; page check `../web/prior-break.json`.
Data 2016-01-04 to 2026-12-11 (OANDA CFD M1 mid; A3 stopped at 2026-12-03, 6 more sessions here).

## Verdict: UNDERPOWERED (4 of 9 candidates kept for the forward test, 5 demoted); the family claim is not supported

On past data these tests could only demote. Four candidates passed every check and go into the forward test (H6, judged at
250 forward trades or on 2027-12-13). None is validated. "Indices go with a prior-day break" as a general rule does not
hold: the 48-cell family pooled is flat after costs.

## Bug audit (before reading the result)

- **Reproduce (H1):** all 9 candidates match A3 within 0.005 R (e.g. NQ RTH_PD t1/s0.5 +0.061 vs +0.064; DE30 CASH_PD
  t0.5/s0.25 +0.106 vs +0.107). The gap is the 6 extra sessions.
- **Shuffled-path control:** the A3 candidate rule applied to the 48 family cells on vol-clock shuffled days picks
  **0 of 48**. On real days it picks 3. The selection rule is not producing candidates out of noise in this family.
- **Lookahead/fill:** honest fill is the headline (stop counts on the entry bar, target from the next one). The
  next-bar-open entry (H3) takes the break-bar fill away entirely.
- **Costs:** the null's family mean is -0.033 R, which is about the cost; gross is about 0 on shuffled paths, so the
  mechanics are clean.

## Per candidate (net R per trade, honest fill, month-cluster 95% CI)

| Market | Range / template | n | Net R | CI | Cost x1.5 | CI | Next-bar | Real - fake level | CI | Backward |
|---|---|---|---|---|---|---|---|---|---|---|
| NQ | prior RTH, go with break, t1 s0.5 | 1325 | +0.061 | +0.009 … +0.114 | +0.055 | +0.005 … +0.106 | +0.060 | +0.014 | -0.047 … +0.079 | **KEPT** (level unclear) |
| NQ | prior RTH, go with break, t1 s1 | 1325 | +0.041 | +0.012 … +0.071 | +0.038 | +0.009 … +0.066 | +0.038 | +0.022 | -0.016 … +0.063 | **KEPT** (level unclear) |
| DE30 | prior cash day, go with break, t0.5 s0.25 | 1364 | +0.106 | +0.037 … +0.176 | +0.091 | +0.022 … +0.163 | +0.082 | +0.139 | +0.045 … +0.229 | **KEPT** (level-specific) |
| DE30 | prior cash day, go with break, t0.5 s0.5 | 1364 | +0.069 | +0.026 … +0.111 | +0.062 | +0.019 … +0.105 | +0.051 | +0.099 | +0.042 … +0.159 | **KEPT** (level-specific) |
| US2000 | prior RTH, t0.5 s0.25 | 1465 | +0.071 | +0.000 … +0.136 | +0.051 | -0.021 … +0.117 | +0.060 | +0.055 | -0.036 … +0.143 | demoted: cost |
| US2000 | prior RTH, t0.5 s0.5 | 1465 | +0.045 | +0.003 … +0.092 | +0.035 | -0.010 … +0.079 | +0.040 | +0.032 | -0.027 … +0.090 | demoted: cost |
| DE30 | prior London day, t0.5 s0.5 | 1994 | +0.040 | +0.003 … +0.076 | +0.034 | -0.002 … +0.067 | +0.021 | +0.027 | -0.026 … +0.081 | demoted: cost |
| UK100 | prior day, fade to other side, s1 | 2062 | +0.027 | +0.000 … +0.052 | +0.020 | -0.006 … +0.046 | +0.031 | +0.045 | +0.012 … +0.081 | demoted: cost |
| EURJPY | prior day, go with break, t1 s1 | 2217 | +0.026 | +0.004 … +0.047 | +0.013 | -0.009 … +0.036 | +0.021 | +0.058 | +0.027 … +0.090 | demoted: cost |

- The 5 demotions are all on H2: their CI already sat near 0, and a 50% worse spread puts it across 0. Index CFD costs
  are estimates, so these are not robust to a cost error.
- **NQ:** the fake level (same width, shifted 0.25-0.75 x range) earns almost as much (+0.047 / +0.019). The NQ gain
  looks like intraday momentum after any break, not something about the prior RTH high/low. Kept, because the prereg
  demotes only on "not the level" (difference at or below 0), and the difference is +0.01 to +0.02.
- **DE30 prior cash day** is the one case that is specific to the level: a fake level loses (-0.03) and the real one
  wins (+0.07 to +0.11), difference CI well above 0, and it survives worse costs and the later entry.

## Family (H5): 48 cells = 4 BREAK templates x 12 index prior-range specs

| | n | Net R | CI | Cost x1.5 |
|---|---|---|---|---|
| Real | 83,240 | -0.002 | -0.019 … +0.016 | -0.012 |
| Fake level | 102,560 | -0.005 | | |
| Real - fake | | +0.003 | -0.017 … +0.022 | |
| Shuffled paths | 82,148 | -0.033 | -0.049 … -0.015 | |

The family pooled is flat. Real beats shuffled paths by about 0.03 R (prices trend a little after a break compared with
a random walk with the same vol clock), but that is about the size of the spread, and a fake level does as well as the
real one. So "indices go with the prior-day break" is not a family-wide effect; the kept cells are specific cells, which
is what selection from 1,460 tests would also produce. The control says the rule does not pick cells from shuffled
data, which counts against pure luck but does not rule it out.

## Power

Each kept cell has SD about 1 R a trade, so 250 forward trades give SE about 0.06 R. The DE30 cells (+0.07 to +0.11)
can show up in one forward year; the NQ cells (+0.04 to +0.06) cannot alone. The family pool is the realistic forward
read. A forward UNDERPOWERED is not a null.

## What changes

- market-stats.html edge-candidates table gains a "Prereg check" column (kept / demoted with the reason).
- Forward: rerun `python scripts/market-stats/prior_break.py --after 2026-12-12` after `extend_m1_cache.py`; monthly
  looks are descriptive only; judged at 250 trades or 2027-12-13.
- Nothing goes into a bot, the desk run or the day card from this.

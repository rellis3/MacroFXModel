# midnight-daily-bias-backfill: does a midnight call predict the next day? (exploratory, not pre-registered)

Owner 2026-12-06. Script `scripts/midnight-daily-bias-backfill/run.mjs` (data pull `fetch.mjs`), seed 20261206, lockbox 2026-08-21 untouched.
Numbers in `results.json`.

## Setup
- Each London midnight D, 15 pairs of USD/EUR/GBP/JPY/AUD/CAD (CHF and NZD have no long 2y history), 2016-01 to 2026-08-21.
- Outcome: the next midnight-to-midnight move in trailing 20-day sigma, signed by the call. A useful edge is about +0.05 sigma a trade or more.
- Only data known before midnight. Yields dated before D; releases with a London time on D-1; sigma from the last 20 days.
- Costs: 0.015 sigma per side, roughly 1.5 pips on a 50-pip daily sigma.

| Rule | Window | Pair-days | Hit | Gross / trade | Net / trade | Gross 95% CI (per day) | Placebo p |
|---|---|---|---|---|---|---|---|
| R1 rates fast (yesterday's 2y gap change) | 2016-26 | 40,879 | 50.3% | +0.012 | −0.004 | [−0.004, +0.027] | 0.018 |
| | 2016-20 | 19,182 | 50.9% | +0.022 | +0.007 | [+0.000, +0.044] | 0.000 |
| | 2021-26 | 21,697 | 49.8% | +0.003 | −0.013 | [−0.019, +0.025] | 0.36 |
| R2 slow side (3-month 2y gap change) | 2016-26 | 40,535 | 49.8% | +0.003 | +0.001 | [−0.013, +0.019] | 0.31 |
| R3 data surprises (yesterday) | 2018-26 | 16,006 | 49.9% | +0.005 | −0.015 | [−0.012, +0.016] | 0.29 |
| R4 fast combo (rates + surprises) | 2018-26 | 32,970 | 50.0% | +0.011 | −0.005 | [−0.006, +0.028] | 0.032 |
| R5 slow side only when fast agrees | 2018-26 | 17,588 | 49.9% | +0.015 | −0.000 | [−0.006, +0.021] | 0.044 |
| | 2018-21 | 8,258 | 49.8% | +0.010 | −0.005 | [−0.015, +0.025] | 0.22 |
| | 2022-26 | 9,330 | 50.0% | +0.020 | +0.004 | [−0.007, +0.028] | 0.040 |
| R6 R5 held until the bias flips | 2018-26 | 17,697 | 49.9% | +0.016 | +0.001 | [−0.004, +0.022] | 0.036 |

R6 holds a median of 2 days (p75 3, mean 2.1; 10,198 trades).

## Read
- **No rule beats costs.** The best gross edge is +0.015 to +0.022 sigma a trade, about a third of the +0.05 bar. After costs every rule is about zero.
- The hit rate is 50% everywhere.
- **Rates fast only worked in 2016-20.** It was +0.022 then and +0.003 after 2021. That matches yield-predictive-ladder (NULL for EURUSD at 1 day).
- **The slow side on its own predicts nothing at one day.**
- **The filter, and holding until the flip, help a little.** R5/R6 beat random sides (p 0.04) and are slightly better in 2022-26. But they are still net zero.
- Verdict in the protocol's words: no daily edge here. It is exploratory, so it is not banked as a verdict.

## Checks
- **Positive control:** a planted 53%-correct signal comes out at +0.049 sigma [+0.037, +0.060]. So the test sees an edge of the size that matters.
- **Price snapshots:** EURGBP against EURUSD/GBPUSD at the same midnight has a median gap of 0.8 bp (p95 3.7 bp). The Yahoo open is one London-midnight snapshot.

## Limits
- Yahoo prices, not our bid/ask M1. Flat cost.
- The slow side is a rates proxy: macro pillars, value and Taylor have no daily history.
- Surprises run from 2018 only, because consensus is missing before then. calendar_events times have known faults (ff-calendar-2023-date-shift).
- Six currencies only.

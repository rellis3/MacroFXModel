# gold-night-range-breakout: results

Prereg: `forge/GOLD_NIGHT_RANGE_BREAKOUT_PREREG.md` (committed in `2563b9f1c`, amendment A1 `5bde53873` pre-results), 2026-12-08.
Run 2026-12-08, seed 20261208, B = 2000, stationary block bootstrap (mean block 20 days). Branch `main`. Ledger id: `gold-night-range-breakout`.
Data: gold M1 bid/ask 2016-10-24 to 2026-12-03, 2,602 eligible weekdays (36 skipped for thin data), 2,558 trades.

## Verdict: NULL

THE GATE (V0, honest fills, net of the spread) needed four conditions. All four fail:
- Mean −0.022R per trade, 95% CI [−0.067, +0.023]. The MDE is 0.064R, so the claimed ≈ +0.14R is ruled out.
- Placebo: the real mean sits at the 23rd percentile of 200 shifted-box means (the 95th percentile is +0.005).
- Halves: 2016-20 −0.078R, 2021-26 +0.017R.
- Short side: −0.088R (n 1,224).

The range edges carry no information. Gross mid R (no spread) is +0.037 against +0.044 on the placebo boxes.

## Positive control

| Case | n | Mean R | 95% CI |
|---|---|---|---|
| GBM, zero drift, zero spread (must be ≈ 0) | 593 | −0.001 | [−0.089, +0.077] |
| GBM, planted drift 0.3σ, random sign each day | 593 | +0.095 | [−0.007, +0.218] |

The known-zero case returns zero. The planted case comes out positive at about the size expected from 593 days.

## Scored cell and variants

| Cell | n | Mean R | 95% CI | MDE | Win % | Long / short | 2016-20 / 2021-26 | Max DD (R) |
|---|---|---|---|---|---|---|---|---|
| **V0 honest (gate)** | 2,558 | **−0.022** | [−0.067, +0.023] | 0.064 | 42.7 | +0.038 / −0.088 | −0.078 / +0.017 | 135 |
| V0 optimistic fills | 2,558 | −0.021 | [−0.066, +0.024] | 0.064 | 42.7 | +0.040 / −0.088 | −0.078 / +0.019 | 134 |
| V1 both orders live | 2,558 | −0.049 | [−0.096, −0.002] | 0.068 | 42.8 | — | −0.121 / +0.002 | 193 |
| V2 broker clock (NY+7) | 2,555 | −0.015 | [−0.062, +0.035] | 0.069 | 42.6 | +0.014 / −0.046 | −0.065 / +0.021 | 134 |
| V3 stop 0.4% | 2,558 | −0.022 | [−0.072, +0.031] | 0.074 | 39.2 | +0.051 / −0.101 | −0.092 / +0.028 | 151 |
| V4 stop 1.0% | 2,558 | +0.001 | [−0.025, +0.029] | 0.038 | 48.2 | +0.028 / −0.027 | −0.024 / +0.019 | 57 |

The fill bound barely matters here (stop 0.5% ≈ $10-20 vs a spread of ≈ $0.3-0.5). The 42.7% win rate matches the video's 43.4%; the money per win does not.

## Controls

- **Placebo boxes** (same width, shifted, 200 per day): mean −0.013. Long +0.030, short −0.057. 2016-20 −0.079, 2021-26 +0.033. The real rule follows the placebo in every slice, so its profile is gold's drift, not the range.
- **Drift baseline** (long at 01:00 UTC, same stop, out at 14:00, every day): −0.013R overall, but +0.089 / +0.093 / +0.070 in 2024 / 2025 / 2026. Short −0.058.

## By year (V0 honest: all / long / short)

| Year | Mean R | n | Long | Short |
|---|---|---|---|---|
| 2016 (Nov-Dec) | −0.187 | 47 | −0.202 | −0.164 |
| 2017 | −0.049 | 253 | −0.019 | −0.077 |
| 2018 | −0.023 | 254 | −0.040 | −0.005 |
| 2019 | −0.071 | 251 | −0.050 | −0.093 |
| 2020 | −0.151 | 251 | +0.012 | −0.335 |
| 2021 | −0.013 | 255 | +0.026 | −0.054 |
| 2022 | +0.007 | 254 | +0.050 | −0.030 |
| 2023 | −0.141 | 256 | −0.097 | −0.200 |
| 2024 | +0.018 | 255 | +0.157 | −0.158 |
| 2025 | +0.068 | 255 | +0.227 | −0.112 |
| 2026 | +0.182 | 227 | +0.175 | +0.190 |

Only 2024-26 is positive, and that comes mostly from longs, which is the gold bull run. 2026 is the one year where shorts also pay. That year has big two-way moves, so it is a regime, not the rule.

## Components (null decomposition, placebo comparison, BH q 0.10)

| Component | Real | Placebo | Percentile | p (two-sided) | BH | Same side both halves |
|---|---|---|---|---|---|---|
| Price beyond the triggered level at the exit | 0.503 | 0.501 | 59 | 0.82 | no | yes |
| Stop survives to the exit | 0.645 | 0.648 | 31.5 | 0.63 | no | no |
| Gross mid R | +0.037 | +0.044 | 28.5 | 0.57 | no | yes |

No reusable component. A break of the night range calls the rest of the day no better than a break of a random box of the same size.

## Deviations from the prereg

- A1 (pre-results): the minimum range bars was lowered from 180 to 100 to keep winter Mondays.
- One run crashed before computing anything: a timestamp unit bug skipped every day. It was fixed and rerun with no rule change.

## Why the video looks good

- **The window:** about 6 years ending 2026 is mostly the 2024-26 gold bull. Our 2021-26 half is only +0.017R per trade, and longs alone in 2024-26 are about +0.19R.
- **The hours were searched:** the trader moved the hours until the backtest looked good, so the window is fitted in-sample.
- **No spread:** TradingView charges none by default. That is a small effect at this stop size.
- **Equity-percent sizing and compounding:** his 20-year +3,471% is compounded. None of it survives the 2016-20 half (−0.078R per trade).

## What this changes

- Do not trade it, and do not present it as an edge. As a stand-alone rule it is a long-gold bias that only paid in a bull run.
- The FTMO pass-rate claims rest on the same equity curve, so they fall with it.
- What would reopen it: a prereg that conditions on a validated regime or direction input. The breakout itself adds nothing over a random box.

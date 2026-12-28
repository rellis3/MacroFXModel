# swing-lines-timeframes: results

Prereg: `forge/SWING_LINES_TIMEFRAMES_PREREG.md` (committed in `86f8e268b`, pushed to `research/swing-lines-timeframes` before the run). Run 2026-12-28, seed 20261227, B = 2000, 40 coin-toss copies.
Branch `main` (laptop). Ledger ids: `swing-lines-timeframes-sr`, `swing-lines-timeframes-trend`, `swing-lines-timeframes-trend-4h-turn`.

## Verdict: NULL (one cell of thirty UNDERPOWERED)

No kind of line on any timeframe passes. 34 markets, OANDA 1-minute mid candles, 2016-10-21 to 2026-12-22, 11.1 million lines, 6.3 million first touches. Highs and lows are each candle's own; nothing is carried or filled.

- **S/R lines at swing highs and lows: NULL, 15 of 15.** Price does not turn at them, bounce from them, or hold them after a break by anything near the bar.
- **On 1h and 4h charts the bounce is worse than chance**, not better: 1.3 and 2.3 points fewer bounces than coin-toss charts give. See "Price goes through swing highs and lows".
- **Trend lines: NULL, 14 of 15.** Turning at a 4h trend line is UNDERPOWERED (only an effect of 0.066 on the ratio could be found, the bar needs 0.054); its estimate is below the coin toss.
- **No timeframe is better.** None passes.

## Scored cells

Turn = ratio to the strips beside the line. Bounce and flip = real line minus made-up lines; their bar is 2 points above the coin-toss reading ("Control").

| Cell | n | Estimate | 95% CI | Control | MDE | Pass bar | Holm p | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| turn-sr-5m | 896,091 | 1.084 | 1.079 to 1.090 | 1.065 | 0.011 | 1.110 | 0.000 | holm:pass above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| bounce-sr-5m | 2,140,964 | +1.32pp | +1.18pp to +1.46pp | +1.07pp | 0.28pp | +3.07pp | 0.008 | holm:pass above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| flip-sr-5m | 906,939 | +0.95pp | +0.76pp to +1.14pp | +0.84pp | 0.38pp | +2.84pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| turn-sr-15m | 570,294 | 1.077 | 1.069 to 1.085 | 1.064 | 0.016 | 1.110 | 0.043 | holm:pass above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| bounce-sr-15m | 1,062,556 | +0.49pp | +0.33pp to +0.65pp | +0.82pp | 0.31pp | +2.82pp | 0.001 | holm:pass above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| flip-sr-15m | 452,599 | +0.61pp | +0.39pp to +0.83pp | +0.71pp | 0.44pp | +2.71pp | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-sr-30m | 354,228 | 1.073 | 1.063 to 1.082 | 1.063 | 0.019 | 1.110 | 0.938 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| bounce-sr-30m | 592,658 | -0.16pp | -0.34pp to +0.03pp | +0.71pp | 0.37pp | +2.71pp | 0.000 | holm:pass above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| flip-sr-30m | 254,176 | +0.73pp | +0.46pp to +1.01pp | +0.63pp | 0.54pp | +2.63pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| turn-sr-1h | 215,649 | 1.056 | 1.044 to 1.067 | 1.062 | 0.023 | 1.110 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-sr-1h | 343,349 | -0.72pp | -0.94pp to -0.51pp | +0.61pp | 0.43pp | +2.61pp | 0.000 | holm:pass above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| flip-sr-1h | 165,138 | +0.45pp | +0.14pp to +0.76pp | +0.59pp | 0.62pp | +2.59pp | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-sr-4h | 60,268 | 1.034 | 1.011 to 1.057 | 1.060 | 0.045 | 1.110 | 0.471 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-sr-4h | 89,181 | -1.78pp | -2.18pp to -1.39pp | +0.53pp | 0.79pp | +2.53pp | 0.000 | holm:pass above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| flip-sr-4h | 44,122 | -0.02pp | -0.55pp to +0.51pp | +0.47pp | 1.05pp | +2.47pp | 0.983 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-trend-5m | 450,224 | 1.066 | 1.056 to 1.076 | 1.037 | 0.020 | 1.120 | 0.000 | holm:pass above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| bounce-trend-5m | 1,007,682 | +0.69pp | +0.52pp to +0.87pp | +0.40pp | 0.34pp | +2.40pp | 0.021 | holm:pass above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| flip-trend-5m | 260,659 | +0.17pp | -0.21pp to +0.54pp | +0.27pp | 0.75pp | +2.27pp | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-trend-15m | 306,804 | 1.059 | 1.048 to 1.070 | 1.041 | 0.023 | 1.120 | 0.049 | holm:pass above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| bounce-trend-15m | 541,374 | +0.52pp | +0.33pp to +0.70pp | +0.25pp | 0.37pp | +2.25pp | 0.097 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| flip-trend-15m | 170,518 | -0.06pp | -0.43pp to +0.31pp | +0.19pp | 0.74pp | +2.19pp | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-trend-30m | 196,378 | 1.060 | 1.047 to 1.074 | 1.047 | 0.027 | 1.110 | 0.869 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| bounce-trend-30m | 314,590 | +0.32pp | +0.12pp to +0.51pp | +0.21pp | 0.38pp | +2.21pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| flip-trend-30m | 107,965 | -0.32pp | -0.67pp to +0.02pp | +0.14pp | 0.69pp | +2.14pp | 0.172 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-trend-1h | 118,062 | 1.060 | 1.042 to 1.079 | 1.050 | 0.037 | 1.110 | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| bounce-trend-1h | 181,177 | +0.24pp | +0.01pp to +0.47pp | +0.14pp | 0.45pp | +2.14pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| flip-trend-1h | 70,711 | +0.05pp | -0.38pp to +0.47pp | +0.08pp | 0.84pp | +2.08pp | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-trend-4h | 35,808 | 1.053 | 1.020 to 1.086 | 1.057 | 0.066 | 1.110 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | UNDERPOWERED |
| bounce-trend-4h | 52,964 | +0.49pp | -0.01pp to +0.99pp | +0.09pp | 1.00pp | +2.09pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| flip-trend-4h | 22,892 | +0.07pp | -0.63pp to +0.77pp | -0.03pp | 1.39pp | +1.97pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |

## Controls and audit

- **Coin-toss copies**: column "Control". **Planted effects are found**: 1% more turns at the line reads 1.11 to 1.12 (prereg section 5).
- **Bug audit** (2026-12-28, `bug-audit` agent, given code and data only): clean. Lines rebuilt from the written definitions match exactly on two sets and to 1 line in 3,242 on a third; 30 of 30 verdict words reproduced; no lookahead.
- **What the audit limits.** Made-up lines on the near side can be scored for fewer swings than the real line, so the five rates come from different sets. On matched sets no bounce or flip cell exceeds +0.87 points.
  The small positive bounces that pass Holm (S/R 5m +0.25, trend 5m +0.29) change sign with the comparison set: they are not an effect. The shortfall on 30m, 1h and 4h S/R keeps its sign on every set; at 4h its size runs from 1.4 to 2.6 points.

## Deviations from the prereg

None in the scored cells. Two labels: "London+NY" and the halves go by when the line became known, not when it was touched; "swings on the line" for S/R counts the last 60 same-side swings.

## Descriptive (not part of the verdict)

### Bounce rate at the line and beside it: observed / coin toss (%)

| Lines | Drawn | 0.30 before | 0.15 before | **the line** | 0.15 beyond | 0.30 beyond | flip holds | Touched (%) | Median wait |
|---|---|---|---|---|---|---|---|---|---|
| S/R 5m | 4,403,983 | 48.6 / 46.6 | 49.7 / 47.2 | 50.2 / 48.1 | 49.0 / 47.3 | 48.3 / 46.9 | 49.4 / 47.2 | 93 | 1h |
| S/R 15m | 1,533,190 | 49.4 / 47.0 | 50.0 / 47.2 | 49.5 / 47.9 | 48.4 / 47.1 | 48.0 / 46.8 | 49.1 / 47.2 | 91 | 3h |
| S/R 30m | 775,812 | 49.7 / 47.1 | 50.1 / 47.2 | 48.7 / 47.7 | 47.9 / 46.9 | 47.8 / 46.7 | 49.1 / 47.2 | 87 | 5h |
| S/R 1h | 399,657 | 49.6 / 46.9 | 49.6 / 46.9 | 47.7 / 47.4 | 47.1 / 46.7 | 47.2 / 46.5 | 48.7 / 47.0 | 92 | 9h |
| S/R 4h | 107,605 | 48.7 / 46.7 | 48.8 / 46.6 | 45.8 / 47.0 | 46.1 / 46.4 | 46.6 / 46.3 | 48.3 / 46.8 | 84 | 25h |
| trend line 5m | 2,423,180 | 48.7 / 47.0 | 50.0 / 47.5 | 50.4 / 47.9 | 50.1 / 47.8 | 49.9 / 47.6 | 48.3 / 46.3 | 99 | 1h |
| trend line 15m | 823,365 | 49.5 / 47.2 | 49.8 / 47.5 | 50.0 / 47.6 | 49.4 / 47.5 | 49.2 / 47.3 | 48.4 / 46.5 | 98 | 2h |
| trend line 30m | 406,952 | 49.9 / 47.2 | 49.9 / 47.3 | 49.7 / 47.4 | 48.9 / 47.2 | 48.7 / 47.0 | 48.3 / 46.6 | 97 | 3h |
| trend line 1h | 207,917 | 50.0 / 47.0 | 49.6 / 47.0 | 49.2 / 47.0 | 48.1 / 46.9 | 48.0 / 46.7 | 48.4 / 46.5 | 99 | 6h |
| trend line 4h | 58,368 | 47.9 / 46.6 | 48.5 / 46.5 | 48.2 / 46.5 | 47.5 / 46.3 | 46.8 / 46.3 | 48.6 / 46.4 | 95 | 17h |

### Price goes through swing highs and lows

At S/R lines on 1h and 4h charts, and beyond them, price carries on more often than at levels just before them. Largest on gold: first touches of 4h swings bounce 36.9% (coin toss 47.5%), 36.3% before December 2021 and 37.6% after.
Post-hoc check (`touch_minute.py`, results seen): on gold 25% of those touches go 0.10 day moves through **inside the touch minute** (coin toss 8%); EURUSD 17%, NQ 11%. From that minute's close, price goes a further 0.10 on
before 0.10 back 53.9% of the time on gold and NQ and 49.9% on EURUSD. Before costs 53.9% is worth 0.008 of a day's move, less than the spread. So this describes how swing levels break. It is not a trade, and no stop or fill was modelled.

### Decomposition (260 cells, BH q = 0.10, same sign in both halves): 98 survive

The 30 largest. S/R bounces on indices, gold and FX at 1h and 4h are all below chance. The largest positive bounce is +1.2 points (5m trend lines known in Asia or late hours), below the 2-point bar.

| Lines | Test | Cut | n | Observed | Coin toss | z |
|---|---|---|---|---|---|---|
| S/R 30m | bounce | indices | 87,871 | -2.41pp | +0.68pp | -14.3 |
| S/R 1h | bounce | indices | 53,249 | -2.77pp | +0.59pp | -12.2 |
| S/R 15m | bounce | indices | 151,622 | -1.70pp | +0.77pp | -11.4 |
| S/R 5m | turn | FX | 748,775 | 1.097 | 1.065 | +10.9 |
| S/R 1h | bounce | touched within a day | 242,132 | -0.80pp | +0.66pp | -10.8 |
| S/R 15m | bounce | GOLD | 31,286 | -3.87pp | +0.35pp | -10.6 |
| S/R 4h | bounce | touched within a day | 43,742 | -2.02pp | +0.58pp | -9.9 |
| S/R 4h | bounce | Asia+late | 63,416 | -1.96pp | +0.52pp | -9.8 |
| S/R 4h | bounce | 1 swing on it | 68,305 | -1.72pp | +0.55pp | -9.7 |
| S/R 1h | bounce | GOLD | 9,943 | -6.01pp | +0.18pp | -9.4 |
| S/R 5m | bounce | indices | 286,652 | -0.80pp | +0.94pp | -9.3 |
| S/R 1h | bounce | 1 swing on it | 210,955 | -0.58pp | +0.62pp | -9.3 |
| S/R 1h | bounce | London+NY | 205,816 | -0.80pp | +0.56pp | -9.2 |
| S/R 4h | bounce | FX | 70,345 | -1.25pp | +0.56pp | -8.9 |
| S/R 5m | turn | Asia+late | 235,882 | 1.119 | 1.066 | +8.6 |
| S/R 30m | bounce | GOLD | 17,388 | -4.24pp | +0.25pp | -8.6 |
| S/R 4h | bounce | GOLD | 2,678 | -9.53pp | +0.33pp | -8.2 |
| S/R 30m | bounce | touched within a day | 495,456 | -0.15pp | +0.74pp | -8.2 |
| S/R 1h | bounce | 2 | 88,148 | -1.02pp | +0.61pp | -7.8 |
| S/R 5m | bounce | FX | 1,793,700 | +1.71pp | +1.11pp | +7.6 |
| S/R 30m | bounce | London+NY | 354,790 | -0.23pp | +0.65pp | -7.6 |
| S/R 30m | bounce | 1 swing on it | 310,740 | -0.15pp | +0.71pp | -7.5 |
| S/R 1h | bounce | Asia+late | 137,533 | -0.59pp | +0.66pp | -7.5 |
| S/R 5m | bounce | GOLD | 60,612 | -1.91pp | +0.58pp | -7.2 |
| S/R 4h | bounce | touched later | 45,439 | -1.54pp | +0.51pp | -7.0 |
| trend line 5m | bounce | Asia+late | 321,675 | +1.63pp | +0.41pp | +6.7 |
| S/R 15m | turn | indices | 80,332 | 1.000 | 1.063 | -6.5 |
| S/R 4h | bounce | indices | 16,158 | -2.78pp | +0.41pp | -6.5 |
| S/R 5m | turn | indices | 123,547 | 1.017 | 1.065 | -6.3 |
| S/R 1h | bounce | FX | 280,157 | -0.15pp | +0.63pp | -6.2 |

## What changes

Swing S/R and trend lines stay a drawing tool; no engine is built on them as evidence for a trade. Whether swing S/R should stop counting in the confluence rating is the owner's decision. No page or engine changed.

# swing-retrace-timeframes — results

Prereg: `forge/SWING_RETRACE_TIMEFRAMES_PREREG.md` (committed in `774abe82c`, pushed to `research/swing-retrace-timeframes` before the run). Run 2026-12-26, seed 20261226, B = 2000, 40 coin-toss copies.
Branch `main` (laptop). Ledger ids: `swing-retrace-timeframes-candle`, `swing-retrace-timeframes-size03`.

## Verdict: NULL

All 12 scored cells are NULL and all 12 were powered. No timeframe is better than another. 34 markets, OANDA 1-minute mid candles, 2016-10-21 to 2026-12-22. Highs and lows are each candle's own; nothing is carried or filled.

- **5m, 15m, 30m, 1h and 4h candle swings: NULL.** Pullbacks end at a fib as often as at the depths beside it (ratios 0.994 to 0.998; 1 = no different, bar 1.21).
  After a touch, price bounces from a fib at most 0.22 points more often than from its neighbours (bar 2 points).
- **The owner's 0.3 size: NULL.** Turn ratio 0.993 (bar 1.13). The bounce gap is larger than chance (+0.12 against +0.06 points, Holm p < 0.001), but the excess is 0.07 of a point.
- **Which test carries the null.** The turn test sees an extra 1% of pullbacks ending at a fib. The bounce test is blunter: the audit's plant in the price path suggests its 2-point bar
  needs roughly 20% extra turns on candle swings, about 50% at size 0.3, because neighbouring depths gain too.

## Scored cells

| Cell | n | Estimate | 95% CI | Control | MDE | Pass bar | Holm p | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| turn-5m | 2,134,327 | 0.994 | 0.988 to 1.001 | 0.999 | 0.013 | 1.210 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-5m | 2,531,741 | +0.07pp | -0.02pp to +0.16pp | +0.06pp | 0.17pp | +2.00pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-15m | 947,509 | 0.998 | 0.986 to 1.010 | 0.998 | 0.023 | 1.210 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-15m | 1,047,823 | +0.17pp | +0.06pp to +0.28pp | +0.04pp | 0.22pp | +2.00pp | 0.228 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| turn-30m | 511,163 | 0.998 | 0.982 to 1.014 | 0.998 | 0.031 | 1.210 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-30m | 554,389 | +0.12pp | -0.05pp to +0.29pp | +0.02pp | 0.34pp | +2.00pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| turn-1h | 266,831 | 0.998 | 0.976 to 1.020 | 0.998 | 0.042 | 1.210 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-1h | 286,495 | +0.11pp | -0.13pp to +0.35pp | -0.02pp | 0.46pp | +2.00pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:pass | NULL |
| turn-4h | 74,938 | 0.997 | 0.948 to 1.046 | 0.999 | 0.095 | 1.210 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-4h | 82,492 | +0.22pp | -0.35pp to +0.79pp | +0.03pp | 1.10pp | +2.00pp | 1.000 | holm:FAIL above_control:pass bar_whole_interval:FAIL halves:FAIL | NULL |
| turn-size0.3 | 4,271,415 | 0.993 | 0.990 to 0.997 | 0.994 | 0.007 | 1.130 | 1.000 | holm:FAIL above_control:FAIL bar_whole_interval:FAIL halves:FAIL | NULL |
| bounce-size0.3 | 7,960,350 | +0.12pp | +0.10pp to +0.15pp | +0.06pp | 0.05pp | +2.00pp | 0.000 | holm:pass above_control:pass bar_whole_interval:FAIL halves:pass | NULL |

## Controls and audit

- **Coin-toss copies**: column "Control". **Planted effects are found**: prereg section 5; the audit also planted a floor in the price path itself and the turn ratio moved +0.20 to +0.21 per 1% on candles and +0.12 at size 0.3, as registered.
- **Bug audit** (2026-12-27, `bug-audit` agent, given code and data only): rebuilt the engine separately and reproduced all 12 cells from raw prices; no lookahead; 12 verdicts stand. Faults found, in Amendment A1.
- **Neighbours of the result**: the same answer as `swing-retrace-m1` (0.5 to 4 day moves), so sizes from 0.3 to 4 day moves and five chart timeframes agree.

## Deviations from the prereg

Amendment A1 (post-hoc, describes or demotes only): exact ties, the 0.3 population, three marginal decomposition cells. Dropped: 5m: 1,452,494 short, 367,462 over before known, 1,633 both ends in one minute, 40 open; 15m: 214,282 short, 225,681 over before known, 715 both ends in one minute, 69 open; 30m: 46,929 short, 144,281 over before known, 349 both ends in one minute, 68 open; 1h: 9,047 short, 83,834 over before known, 119 both ends in one minute, 60 open; 4h: 836 short, 21,135 over before known, 10 both ends in one minute, 33 open; size0.3: 315,041 short, 0 over before known, 3,464 both ends in one minute, 92 open. "Short" includes the volatility warm-up; at 5m it is 37% of legs, mostly FX legs under 10 pips.

## Descriptive (not part of the verdict)

### How often price reaches each fib: observed / coin toss (%)

Of legs where the fib was still ahead when the swing was confirmed. At size 0.3: of pullbacks at least 10% deep.

| Swings from | Legs | Median size (day moves) | Wait to confirm | 38.2 gone | 50 gone | 61.8 gone | reaches 38.2 | reaches 50 | reaches 61.8 | reaches 78.6 |
|---|---|---|---|---|---|---|---|---|---|---|
| 5m | 2,134,327 | 0.33 | 18 min | 73% | 54% | 36% | 49.1 / 46.6 | 46.9 / 44.8 | 44.7 / 42.9 | 41.5 / 40.2 |
| 15m | 947,509 | 0.48 | 53 min | 76% | 59% | 41% | 47.9 / 46.2 | 45.9 / 44.6 | 44.1 / 43.1 | 41.6 / 40.9 |
| 30m | 511,163 | 0.68 | 104 min | 76% | 59% | 42% | 46.2 / 45.8 | 44.7 / 44.3 | 43.3 / 42.9 | 41.0 / 40.8 |
| 1h | 266,831 | 0.97 | 207 min | 74% | 57% | 41% | 45.0 / 45.7 | 43.4 / 44.1 | 41.9 / 42.7 | 39.9 / 40.7 |
| 4h | 74,938 | 1.97 | 814 min | 76% | 59% | 41% | 47.3 / 46.8 | 45.8 / 45.3 | 44.0 / 43.8 | 41.8 / 41.7 |
| size0.3 | 4,271,415 | 0.47 | none | 0% | 0% | 0% | 38.3 / 36.3 | 29.8 / 28.4 | 24.3 / 23.2 | 19.1 / 18.4 |

"Gone" = price had already passed that fib before the swing could be known. On 15m to 4h swings, 57 to 59% of the 50% levels were gone. Real price reaches fibs up to 2.7 points more often than a
coin toss on 5m swings and at size 0.3, and within 1 point on 1h and 4h; turning rates at fibs and beside them are the same, so this is not about fibs.

### Bounce after a touch: at the fib / at its neighbours (%)

| Swings from | 23.6 | 38.2 | 50 | 61.8 | 78.6 | 88.6 |
|---|---|---|---|---|---|---|
| 5m | 47.8 / 47.9 | 48.0 / 48.0 | 47.9 / 47.6 | 47.1 / 47.1 | 46.6 / 46.6 | 46.1 / 45.8 |
| 15m | 52.2 / 51.7 | 50.9 / 50.7 | 49.8 / 49.7 | 49.4 / 49.3 | 48.8 / 48.8 | 48.3 / 48.1 |
| 30m | 53.6 / 52.9 | 52.3 / 52.3 | 50.5 / 50.6 | 50.0 / 49.9 | 49.6 / 49.7 | 49.2 / 48.9 |
| 1h | 52.5 / 51.9 | 52.1 / 52.1 | 50.7 / 50.7 | 50.3 / 50.2 | 49.9 / 50.0 | 49.5 / 49.3 |
| 4h | 49.7 / 50.1 | 51.3 / 50.5 | 49.9 / 49.4 | 48.8 / 48.7 | 50.0 / 50.1 | 50.3 / 49.8 |
| size0.3 | 42.2 / 42.1 | 44.2 / 44.2 | 45.1 / 44.8 | 45.2 / 45.2 | 45.7 / 45.6 | 45.6 / 45.4 |

### Decomposition (156 cells, BH q = 0.10, same sign in both halves): 11 survive, all tiny

| Swings from | Test | Cut | Observed | Coin toss | z |
|---|---|---|---|---|---|
| 5m | bounce | 88.6 | +0.25pp | +0.04pp | +5.2 |
| size0.3 | bounce | 88.6 | +0.21pp | -0.00pp | +5.1 |
| size0.3 | bounce | indices | +0.19pp | +0.06pp | +4.4 |
| size0.3 | bounce | 50 | +0.35pp | +0.22pp | +3.7 |
| size0.3 | bounce | FX | +0.11pp | +0.06pp | +3.4 |
| size0.3 | bounce | London+NY, against trend | +0.12pp | +0.06pp | +3.1 |
| size0.3 | bounce | London+NY, with trend | +0.12pp | +0.06pp | +3.0 |
| 15m | bounce | 88.6 | +0.19pp | -0.00pp | +2.9 |
| 30m | bounce | 50 | -0.18pp | +0.15pp | -2.9 |
| 30m | bounce | 88.6 | +0.23pp | -0.03pp | +2.7 |
| size0.3 | turn | 61.8 | 0.983 | 0.998 | -2.7 |

The largest is about a third of a point. The audit found three of them (30m at 50, 30m at 88.6, size 0.3 turn at 61.8, which is FEWER turns) drop out with another bootstrap seed. None is a candidate for a system.

### The owner's own swings (illustration, no pass mark)

109 points on 8 days, gold, NQ and SPX500, drawn with hindsight: 77 pullbacks, 40 of them under 100%. Middle half: 42% to 68% given back, median 57%.
25% ended within 3 points of a fib, against 44% for the same fibs slid a few points (95% range 22 to 65%). Too few to conclude anything.

## What changes

Fibs stay a drawing tool. The search for a better timeframe or swing size is closed until a new mechanism is proposed. No page or engine changed.

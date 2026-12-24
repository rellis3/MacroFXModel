# swing-retrace-m1 — results

Prereg: `forge/SWING_RETRACE_M1_PREREG.md` (committed in `b52fe89aa`, pushed to `research/swing-retrace-m1` before the run). Run 2026-12-24, seed 20261223, B = 2000, 40 coin-toss draws, 40 shifted-level draws.
Branch `main` (laptop). Ledger ids: `swing-retrace-m1-wick`, `swing-retrace-m1-state`, `swing-retrace-m1-cluster`.

## Verdict: NULL

All 16 scored cells are NULL and all 16 were powered. Data: 34 markets, OANDA 1-minute mid candles, 2016-10-21 to 2026-12-22. Highs and lows are
each candle's own; nothing is carried or filled.

- **Fib depths with wicks (Q1, Q2): NULL.** Pullbacks turn at a fib as often as at the depths beside it (ratios 0.99, 0.98, 0.99, 0.97 for 0.5, 1, 2 and 4σ swings) and
  bounce at most 0.13 points more, against a 2-point bar. The 0.5σ bounce gap is larger than chance (Holm p < 0.001) but is a tenth of a point.
- **State of the move (Q3): NULL.** Adds at most 0.17% Brier skill over depth plus drift, against a 1% bar.
- **The engine's clustered fib levels (Q4, Q5): NULL.** 5.39% of swing highs and lows sit on a daily cluster against 5.28% for shifted copies
  (3.32% against 3.24% for the 15-minute clusters): about 2% more often, against a 10% bar, and not significant after Holm (all of the 15-minute figure and part of the daily one is an artefact of shifting, see below). First touches bounce 48.4% against
  48.5% (daily) and 48.5% against 48.3% (15-minute).

## Scored cells

Turn and cluster-turn: 1 = no different. Control = coin-toss paths (Q1 to Q3) or shifted levels (Q4, Q5).

| Cell | n | Estimate | 95% CI | Control | MDE | Pass bar | Holm p | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| Q1 turn-0.5 | 2,001,704 | 0.989 | 0.985 to 0.994 | 0.991 | 0.009 | 1.120 | 1.000 | holm:FAIL above_control:FAIL bar:FAIL halves:FAIL | NULL |
| Q2 bounce-0.5 | 3,205,625 | +0.11pp | +0.06pp to +0.16pp | +0.01pp | 0.09pp | +2.00pp | 0.000 | holm:pass above_control:pass bar:FAIL halves:pass | NULL |
| Q3 state-0.5 | 1,757,298 | +0.17% | +0.13% to +0.21% | +0.02% | 0.07% | +1.00% | 0.000 | holm:pass above_control:pass bar:FAIL halves:pass | NULL |
| Q1 turn-1 | 576,508 | 0.985 | 0.975 to 0.995 | 0.988 | 0.019 | 1.110 | 1.000 | holm:FAIL above_control:FAIL bar:FAIL halves:FAIL | NULL |
| Q2 bounce-1 | 806,536 | +0.13pp | +0.02pp to +0.23pp | +0.00pp | 0.20pp | +2.00pp | 0.204 | holm:FAIL above_control:pass bar:FAIL halves:pass | NULL |
| Q3 state-1 | 448,209 | +0.10% | +0.01% to +0.19% | -0.01% | 0.18% | +1.00% | 0.176 | holm:FAIL above_control:pass bar:FAIL halves:pass | NULL |
| Q1 turn-2 | 154,471 | 0.986 | 0.968 to 1.005 | 0.987 | 0.036 | 1.110 | 1.000 | holm:FAIL above_control:FAIL bar:FAIL halves:FAIL | NULL |
| Q2 bounce-2 | 204,692 | +0.00pp | -0.19pp to +0.19pp | -0.02pp | 0.37pp | +2.00pp | 1.000 | holm:FAIL above_control:pass bar:FAIL halves:FAIL | NULL |
| Q3 state-2 | 114,245 | +0.08% | -0.11% to +0.28% | -0.05% | 0.38% | +1.00% | 1.000 | holm:FAIL above_control:pass bar:FAIL halves:FAIL | NULL |
| Q1 turn-4 | 39,614 | 0.968 | 0.924 to 1.012 | 0.989 | 0.085 | 1.110 | 1.000 | holm:FAIL above_control:FAIL bar:FAIL halves:FAIL | NULL |
| Q2 bounce-4 | 52,055 | -0.04pp | -0.39pp to +0.32pp | -0.04pp | 0.69pp | +2.00pp | 1.000 | holm:FAIL above_control:pass bar:FAIL halves:FAIL | NULL |
| Q3 state-4 | 29,279 | -0.00% | -0.44% to +0.44% | -0.13% | 0.86% | +1.00% | 1.000 | holm:FAIL above_control:pass bar:FAIL halves:FAIL | NULL |
| Q4 cluster-turn-swing_fib | 390,146 | 1.021 | 1.006 to 1.036 | 1.000 | 0.029 | 1.100 | 0.070 | holm:FAIL above_control:pass bar:FAIL halves:pass | NULL |
| Q5 cluster-bounce-swing_fib | 104,483 | -0.08pp | -0.40pp to +0.23pp | +0.00pp | 0.61pp | +2.00pp | 1.000 | holm:FAIL above_control:FAIL bar:FAIL halves:FAIL | NULL |
| Q4 cluster-turn-fib15 | 390,678 | 1.024 | 1.007 to 1.040 | 1.000 | 0.032 | 1.100 | 0.069 | holm:FAIL above_control:pass bar:FAIL halves:pass | NULL |
| Q5 cluster-bounce-fib15 | 66,545 | +0.14pp | -0.18pp to +0.47pp | +0.00pp | 0.63pp | +2.00pp | 1.000 | holm:FAIL above_control:FAIL bar:FAIL halves:FAIL | NULL |

## Controls and audit

- **Coin-toss paths** (Q1 to Q3): column "Control". **Shifted levels** (Q4, Q5): 40 random shifts of 0.15 to 0.5σ.
- **Planted effects are found**: Q1 in prereg section 5; in Q4 a 10% / 30% plant reads 1.10 / 1.32 (daily clusters); in Q5 a 10% / 30% plant reads +1.6 to +1.8 / +4.8 to +6.0pp (4 markets).
- **Bug audit** (2026-12-24, `bug-audit` agent): sessions, σ, levels (198 sets rebuilt from raw bars, 0 differ) and about 3,540 real pullbacks
  matched independent versions; no lookahead; the 16 verdicts stand. It found one biased control and one departure from the prereg, both dealt with in Amendment A1.
- **The fairer cluster control** (Amendment A1, `cluster_null.json`): real levels, real history to midnight, coin-toss minutes after it, 8 draws. No level
  can matter there, yet the turn ratio still reads 1.008 for the daily clusters and 1.025 for the 15-minute ones. So the 15-minute clusters' 1.024 is entirely
  structure (the levels bunch near the open and shifting spreads them out), and about a third of the daily clusters' 1.021 is.

## Deviations from the prereg

Amendment A2 (post-hoc): 0.13% of pulls had a wrong start or end (1.95% at 4σ) because the reversal distance steps with σ each day. With the corrected swing function all 12
pullback cells are still NULL and no estimate moves by more than 0.002 (`strict.json`). See the pulls on a chart: `swing-pulls.html`.

Amendment A1 (post-hoc, demotes only). Also counted and dropped: 989 pullbacks at 0.5σ that passed both ends in one minute, about 0.4% of level
touches unresolved at 22:00, and Q3 rows in the volatility warm-up (1,018 to 2,009 per market at 0.5σ).

## Descriptive (not part of the verdict)

### Depth map: observed / coin toss

Chance of a new extreme before a full retrace; chance of the pullback reaching deeper; median time to resolve in trading hours.

**Swings of 1σ or more (a normal day's move)**

| Wick has reached | n | New extreme first | Reaches 50 | Reaches 61.8 | Reaches 78.6 | Resolves in |
|---|---|---|---|---|---|---|
| 20% | 308,702 | 80% / 79% | 41% / 41% | 33% / 34% | 26% / 27% | 3.0h |
| 30% | 208,057 | 70% / 69% | 60% / 61% | 49% / 50% | 38% / 39% | 5.3h |
| 40% | 156,795 | 60% / 59% | 80% / 80% | 65% / 65% | 51% / 52% | 6.7h |
| 50% | 125,860 | 50% / 49% | - | 81% / 81% | 64% / 64% | 7.2h |
| 60% | 104,897 | 40% / 39% | - | 97% / 97% | 76% / 77% | 6.7h |
| 70% | 89,918 | 30% / 30% | - | - | 89% / 89% | 5.1h |
| 80% | 78,603 | 20% / 20% | - | - | - | 2.7h |
| 90% | 69,991 | 10% / 10% | - | - | - | 0.6h |

**Swings of 0.5σ or more**

| Wick has reached | n | New extreme first | Reaches 50 | Reaches 61.8 | Reaches 78.6 | Resolves in |
|---|---|---|---|---|---|---|
| 20% | 1,185,143 | 79% / 78% | 43% / 43% | 35% / 35% | 27% / 28% | 0.7h |
| 30% | 824,250 | 69% / 69% | 61% / 62% | 50% / 50% | 39% / 40% | 1.2h |
| 40% | 627,502 | 60% / 59% | 81% / 81% | 65% / 66% | 51% / 52% | 1.5h |
| 50% | 505,281 | 50% / 49% | - | 81% / 81% | 64% / 65% | 1.6h |
| 60% | 421,765 | 40% / 39% | - | 97% / 97% | 76% / 77% | 1.5h |
| 70% | 361,452 | 30% / 29% | - | - | 89% / 89% | 1.1h |
| 80% | 316,341 | 21% / 20% | - | - | - | 0.6h |
| 90% | 280,556 | 10% / 10% | - | - | - | 0.1h |

### Each fib, 1σ swings: observed / coin toss

| Fib | Turn ratio | z | Bounce rate | Fib minus neighbours | z |
|---|---|---|---|---|---|
| 23.6 | 0.979 / 0.981 | -0.3 | 49.6% / 47.5% | +0.18pp | +2.2 |
| 38.2 | 0.988 / 0.993 | -0.6 | 49.5% / 47.4% | -0.02pp | +0.0 |
| 50 | 1.013 / 1.000 | +0.9 | 49.5% / 47.4% | +0.07pp | +0.5 |
| 61.8 | 0.976 / 0.995 | -1.0 | 49.4% / 47.2% | +0.16pp | +1.3 |
| 78.6 | 0.989 / 1.003 | -0.6 | 49.6% / 47.2% | +0.03pp | +0.1 |
| 88.6 | 0.981 / 1.003 | -0.9 | 49.5% / 47.1% | +0.33pp | +2.1 |

Real prices bounce about 2 points more than the coin toss at every depth, fib or not, so that is a property of short-horizon prices, not of fibs.

### The same turn statistic at every other depth

- 0.5σ swings: other depths average 0.998, range 0.98 to 1.02.
- 1σ swings: other depths average 0.995, range 0.94 to 1.06.
- 2σ swings: other depths average 0.995, range 0.94 to 1.08.
- 4σ swings: other depths average 1.006, range 0.89 to 1.16.

### Clusters: is the count the signal?

| Source | Swing pairs agreeing | Test | Estimate | Coin-toss sessions | z against that | Survives BH |
|---|---|---|---|---|---|---|
| swing_fib | 1 (not used in production) | turn | 1.008 | 1.005 | +0.3 | no |
| swing_fib | 1 (not used in production) | bounce | +0.10pp | +0.02pp | +0.4 | no |
| swing_fib | 2 | turn | 1.037 | 1.008 | +2.1 | no |
| swing_fib | 2 | bounce | +0.11pp | -0.02pp | +0.5 | no |
| swing_fib | 3 to 5 | turn | 1.017 | 1.004 | +1.0 | no |
| swing_fib | 3 to 5 | bounce | -0.04pp | +0.01pp | -0.2 | no |
| swing_fib | 6 or more | turn | 1.005 | 1.011 | -0.4 | no |
| swing_fib | 6 or more | bounce | -0.43pp | -0.11pp | -0.9 | no |
| fib15 | 1 (not used in production) | turn | 0.998 | 1.006 | -0.2 | no |
| fib15 | 1 (not used in production) | bounce | -2.61pp | +0.68pp | -3.3 | yes |
| fib15 | 2 | turn | 1.093 | 1.003 | +1.6 | no |
| fib15 | 2 | bounce | +1.17pp | +0.66pp | +0.3 | no |
| fib15 | 3 to 5 | turn | 1.016 | 1.020 | -0.1 | no |
| fib15 | 3 to 5 | bounce | +0.67pp | -0.19pp | +1.1 | no |
| fib15 | 6 or more | turn | 1.023 | 1.026 | -0.3 | no |
| fib15 | 6 or more | bounce | +0.08pp | +0.07pp | +0.1 | no |

Among the daily clusters production keeps (2 or more), the turn ratio falls as more swings agree, the opposite of the thesis; the differences between counts are within noise. No count that production uses survives on turns or bounces. The one survivor is the 15-minute single-swing level, which production discards: it bounces LESS than its shifted copies (about 3,000 touches).

| Source | Markets | Turn ratio | Bounce gap |
|---|---|---|---|
| swing_fib | FX | 1.022 ± 0.017 | -0.18 ± 0.36pp |
| swing_fib | GOLD | 1.187 ± 0.161 | +0.97 ± 3.01pp |
| swing_fib | indices | 1.011 ± 0.028 | +0.20 ± 0.53pp |
| fib15 | FX | 1.029 ± 0.022 | +0.21 ± 0.46pp |
| fib15 | GOLD | 0.970 ± 0.155 | -0.52 ± 3.12pp |
| fib15 | indices | 1.016 ± 0.029 | +0.04 ± 0.55pp |

### State cells that survive BH (excess over the coin toss, top minus bottom third, points of "new extreme first")

| Swing | State | Excess | z | Before 2023 / after |
|---|---|---|---|---|
| 0.5σ | leg size (sigma) | -0.8pp | -5.7 | -0.8 / -0.7 |
| 0.5σ | momentum into level (1h) | +0.4pp | +2.5 | +0.5 / +0.3 |
| 0.5σ | short vol / long vol | -0.3pp | -3.3 | -0.3 / -0.4 |
| 0.5σ | London+NY vs Asia+late | -1.0pp | -8.4 | -1.0 / -1.1 |
| 1σ | leg speed | +0.8pp | +2.5 | +1.2 / +0.3 |
| 1σ | 20-day trend with the leg | -1.6pp | -2.6 | -1.1 / -2.4 |
| 1σ | London+NY vs Asia+late | -1.3pp | -5.4 | -1.4 / -1.1 |
| 2σ | London+NY vs Asia+late | -1.3pp | -3.5 | -1.5 / -0.9 |
| 4σ | London+NY vs Asia+late | -1.8pp | -3.1 | -1.4 / -2.5 |

The only one present at every swing size is the session: a depth first touched in London or New York hours leads to a new extreme 1 to 2 points
less often than one touched in Asia or late hours. Candidates only, and small.

## What this changes

- Single-swing fib depths are not to be scored as a confluence, wicks included. Closed unless a new mechanism is proposed.
- `swing_fib` and `fib15`: proposal to the owner to stop counting them in the confluence bucket (still drawn), after rechecking the range-line bot's
  gate. Nothing has been removed.
- A retracement gauge may show depth and the plain odds as context.
- Not tested: trades or costs, fib extensions, fibs stacked with other level families, wicks inside a minute.

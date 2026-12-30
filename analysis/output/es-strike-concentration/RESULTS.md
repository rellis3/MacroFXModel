# es-strike-concentration: results

Prereg: `forge/ES_STRIKE_CONCENTRATION_PREREG.md` (commit 064bcb6df, 2026-12-30). Run 2026-12-30, seed 20261230, B = 2000. Ledger ids: `es-strike-bought`, `es-strike-sold`.

## Verdict: S1 NULL, S2 NULL

A strike where buying or selling piles up does not say where the S&P goes over the next hour by anything near the 0.05 sigma bar (about 4 points). Positive = towards the strike.
Units: the day's forecast sigma, before costs. 124 days, 29 Jun to 23 Dec 2026.

| Cell | n | Estimate | 95% CI | MDE | Bar | Beyond shuffles (needs 98.75%) | Verdict |
|---|---|---|---|---|---|---|---|
| S1 buying piled up | 310 events, 107 days | +0.012 | [-0.009, +0.034] | 0.034 | 0.05 | 85.6% | NULL |
| S2 selling piled up | 425 events, 111 days | -0.018 | [-0.037, -0.000] | 0.029 | 0.05 | 94.5% | NULL |

Failed gates: S1 the shuffles and the interval; S2 the shuffles (its interval clears zero on only 11 of 40 seeds). An effect of about 0.02 either way is not ruled out.

## The hindsight trap (the owner's point)

| Busy strike judged on | Towards it over the next hour | Average |
|---|---|---|
| The whole day (hindsight), n 437 | 65% | +0.065 [+0.031, +0.094] |
| Only the half hour before, n 777 | 49% | -0.003 [-0.016, +0.009] |

The hindsight arm differs in two ways: it uses the full day's trades, and it keeps strikes price had just touched. Of the trading at strikes price reached after 10:00, 67% came
after the first touch and 10% in the 30 minutes before it (1,123 strikes). Any study that picks busy strikes from a finished day will find this and it cannot be traded.

## Audit (independent, code and data only)
Events rebuilt 1,512 of 1,512; estimates reproduced; planted moves of 0.05 found. Three faults, none changing a verdict:
- **Whole-day gap between options and index (lookahead).** With a gap known at the time: S1 +0.021 (96.4%) or +0.016 (91.8%), S2 -0.019 (95.7%) or -0.018 (94.8%). All NULL, on all 20 seeds.
- **OANDA stepped about 12 points against the options on 15 Sep.** Repaired: S1 +0.012, S2 -0.018.
- **Sigma for 14 and 15 Jul came from 16 Jul.** Without them: S1 +0.011, S2 -0.019.

Weak spots: 31% (S1) and 43% (S2) of events rest on fewer than 5 past readings of "usual", and S2's lean sits in those (-0.039 against -0.003 in the rest). Of 24 one-at-a-time
setting changes, one passed (S2 at score 2.5) and it fails once the gap is known at the time.

## Controls
Shuffled means +0.000 and -0.003. With nothing planted all six gates pass in 1.3% and 4% of runs.

## Deviations from the prereg
Amendment A1.

## Descriptive (no weight)
Selling, to the close -0.029 [-0.066, +0.002]; buying, to the close +0.012 [-0.034, +0.058]; any busy strike, to the close -0.025 [-0.058, +0.003].

## What this changes
No page, bot or rule. The desk does not present a busy strike as a target. No more data is bought for it.

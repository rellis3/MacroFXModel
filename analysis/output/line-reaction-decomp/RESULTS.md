# line-reaction-decomp: results

Prereg: `forge/LINE_REACTION_DECOMP_PREREG.md`. Script: `scripts/line-reaction-decomp/run.py` (LS_EXT_TO=2026-12-02).
Seed 20261205, fake shuffles 20261131 (20 runs). Run 2026-12-05. Scored 2023 → 2026-12-02; R per trade after costs
unless marked gross.

## Verdict: NULL on all 9 cells (3 markets × 3 stops); no reusable component

Fading the first touch of Jordan's lines to VWAP, with a fixed stop and nothing else, does not make money on GC, NQ or 6E.
No cell has a confidence interval above zero (BH changes nothing: smallest p = 0.29).

| Market | Stop | n | Net R [90% CI] | Gross R | Halves 23–24 / 25–26 | Fake mean / p95 | New data (22 Aug → 2 Dec) | G1 G2 G3 |
|---|---|---|---|---|---|---|---|---|
| GC | 0.10σ | 1094 | +0.064 [−0.108, +0.227] | +0.192 | +0.023 / +0.107 | −0.205 / −0.126 | −0.157 (n 79) | ✗ ✓ ✓ |
| GC | 0.20σ | 1094 | +0.006 [−0.107, +0.101] | +0.070 | −0.021 / +0.034 | −0.126 / −0.055 | −0.084 | ✗ ✓ ✗ |
| GC | 0.30σ | 1094 | −0.005 [−0.095, +0.084] | +0.036 | +0.002 / −0.013 | −0.105 / −0.061 | −0.096 | ✗ ✓ ✗ |
| NQ | 0.10σ | 1043 | −0.087 [−0.241, +0.045] | −0.049 | −0.152 / +0.002 | −0.073 / +0.013 | −0.529 (n 63) | ✗ ✗ ✗ |
| NQ | 0.20σ | 1043 | −0.058 [−0.164, +0.030] | −0.039 | −0.152 / +0.073 | −0.053 / −0.006 | −0.044 | ✗ ✗ ✗ |
| NQ | 0.30σ | 1043 | −0.076 [−0.161, +0.003] | −0.064 | −0.147 / +0.022 | −0.044 / +0.012 | −0.092 | ✗ ✗ ✗ |
| 6E | 0.10σ | 1121 | −0.394 [−0.502, −0.265] | −0.058 | −0.409 / −0.374 | −0.354 / −0.242 | −0.650 (n 74) | ✗ ✗ ✗ |
| 6E | 0.20σ | 1121 | −0.209 [−0.292, −0.138] | −0.044 | −0.196 / −0.228 | −0.200 / −0.143 | −0.079 | ✗ ✗ ✗ |
| 6E | 0.30σ | 1121 | −0.135 [−0.191, −0.073] | −0.026 | −0.100 / −0.180 | −0.145 / −0.112 | −0.109 | ✗ ✗ ✗ |

In sample 2021–22 (0.10σ): GC −0.217, NQ −0.343, 6E −0.255.

## Where price goes after a touch (no stop; VWAP first vs the next line out first vs neither by 22:00)

| Market | Real lines: VWAP / next line / neither | Fake lines |
|---|---|---|
| GC | 16% / 45% / 39% | 19% / 47% / 34% |
| NQ | 15% / 47% / 38% | 21% / 50% / 29% |
| 6E | 16% / 50% / 34% | 18% / 51% / 31% |

Price does **not** come back to VWAP more often from a real line than from a shuffled one (it does so a little less).
What differs is that from a real line it more often goes **nowhere** (neither VWAP nor the next line by 22:00): +5, +9
and +3 points. The lines behave like places where the day's move runs out, not places it reverses from.

Component (race odds to VWAP vs the no-drift odds, real vs fake p95 in both halves): fails on all 9 cells. No reusable
candidate.

## Gold's beat over the fake lines is mostly the Asia session (descriptive, not a result)

Gold passes G2 (above the fake p95) at every stop, but by time of touch (0.10σ, 2023 → 2 Dec):
Asia 00:00–06:00 n 65 net +1.04R; London n 201 −0.01; New York n 828 +0.01. Without the 65 Asia touches gold is about
0. 65 trades, picked after seeing the split: a lead at most, and it needs fresh data before it means anything.

## What it means

- The template wasn't hiding a better trade. Stripped to "line → VWAP with a fixed stop", the lines do no better, and
  on new data since August every cell is negative.
- The thing the lines do carry is **where the move stops**: more days end between the line and the next one. That is
  context for the level engine (how far the day goes, when to stop expecting more), not a fade entry.
- Next: stop building fade trades on these lines; use them as reach/stall context. Jordan's answers (stop percentile,
  before/after costs, live results) are the remaining check on whether his live version differs from what we built.

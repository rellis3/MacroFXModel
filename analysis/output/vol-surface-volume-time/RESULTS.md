# vol-surface-volume-time: results

**Verdict: CONTEXT. Volume time brings no new information beyond clock time for C.OG's short-vs-long gaps.**
Prereg `forge/VOL_SURFACE_VOLUME_TIME_PREREG.md` (A1 5-minute rows, A2 gaps only, A3 raw returns in the volume windows).
Futures NQ, GC, 6E; rows every 5 minutes 07:00-20:00 London; 294,544-296,386 rows a market; test 2020-10-01 to 2026-07-02
(1,450-1,464 days); baseline = the strong control (recent realised vol 30 min / 2 h / day, releases, 15-min clock, forecast).
Score = % log-loss improvement, day bootstrap, halves at 2023-10-01. Size only; no direction scored.

| next-hour big move | NQ_F | GOLD_F | EURUSD_F |
|---|---|---|---|
| gaps, volume time, over control | +0.38 [0.10, 0.66], halves +0.33 / +0.44 * | +0.30 [0.13, 0.46], +0.25 / +0.36 * | -0.05 [-0.14, 0.03] |
| gaps, clock time, over control (comparison) | +0.75 [0.46, 1.05] * | +0.50 [0.31, 0.71] * | +0.44 [0.25, 0.63] * |
| volume over clock | -0.37 [-0.70, -0.06] | -0.20 [-0.44, 0.04] | -0.49 [-0.71, -0.28] |

| 2-hour expansion (secondary) | NQ_F | GOLD_F | EURUSD_F |
|---|---|---|---|
| volume time over control | +0.51 [0.15, 0.87] * | +0.14 [-0.10, 0.34] | -0.15 [-0.28, -0.02] |
| clock time over control | +0.90 [0.48, 1.32] * | +0.42 [0.18, 0.67] * | +0.51 [0.24, 0.80] * |
| volume over clock | -0.39 [-0.81, 0.05] | -0.28 [-0.57, -0.01] | -0.66 [-0.97, -0.37] |

\* = range clears 0 and both halves > 0. Pass rule (add passes AND beats the clock twin, on 2 of 3): **0 of 3**.

Power (A1): an 8-column family had 60% to pass on 2 of 3 at a true +0.3%; the adds seen here are at or above that size where they
exist, and the twin comparison is clearly negative, so the answer is not a power shortfall.

**Audit.** First build (A2) had a definition fault (time-of-day-adjusted returns inside volume windows); superseded by A3.
A3 rerun: AUDIT CLEAN (alignment, lookahead by perturbation, indexing, types, NaN, identical rows, scoring). Its placebo
(volume-time gaps moved to a random other session at the same slot): -0.02 / -0.05, about zero. Design property noted by
the audit: raw returns on a volume clock keep part of the time-of-day pattern (30m level, time-of-day range: clock-adjusted
0.15-0.19, clock raw 1.64-2.99, volume raw 0.70-1.08); variance per contract is not flat through the day. The 15-minute clock
in the control absorbs that part, and removing it barely changes how the two gap series relate (correlation 0.31-0.53).

**Reading.** Measured on a volume clock, the short-vs-long gap is a different and weaker quantity than the same gap on the
clock with the time-of-day profile removed. The clock-time gap remains the better reading of C.OG's dislocation state.

# LINE_SYSTEM_MAE_PCT_STOP: pre-registration

| | |
|---|---|
| Slug | `line-system-mae-pct-stop` |
| Date | 2026-12-02 |
| Seed | 20261202 (bootstrap); fake-line shuffles reuse 20261131 (as line-system-tick-3mkt onwards) |
| Owner go | 2026-12-02 ("go", on the proposal: size the stop the way Jordan does, P75 / P90 of the rolling MAE) |
| Scripts | `scripts/line-system-mae-pct-stop/run.py` (engine, lines, entry, fills and costs from `scripts/line-system-target-stop-pick/run.py`, unchanged) |
| Outputs | `analysis/output/line-system-mae-pct-stop/` |
| Verdict ceiling | UNDERPOWERED (2023–26 has been seen many times for this system; ticks are a spot/CFD proxy) |

## Question

Our rolling-MAE stop is the **median** MAE per line. Its median size is about half of the stops Jordan uses (GC 36 vs
75 ticks, NQ 75 vs 150 ticks, 6E 13 vs 24 ticks = 12 pips), and 71–79% of our trades stop out. In
`jordan-vwap-band-tp` part E, winners' MAE peaked (P90) at about 60–80% of Jordan's stop, so his stop is sized to let
winners live, while a median stop cuts about half of them by construction. On 6E the fixed 3-tick cost is 0.26R a trade
on a 13-tick stop, the whole loss.

**If the stop is the rolling 75th or 90th percentile of each line's MAE instead of the median, does Jordan's system
make money in 2023 → 2026-08-21 on GC, NQ and 6E, and beat the median stop?**

## Arms (per market, fixed before any result)

Everything is as `line-system-target-stop-pick` pair R-T1 (Jordan's setup):
- his 8 lines (HL projection up/down, Close+, Close−, at P75 and P90)
- poke-retest entry with the chase (`fill_any`); the poke (10% of the stop) and the cancel (1.2× the stop) scale with
  the stop, as in his rule
- target the VWAP line, fixed at the fill
- BE off, tick fills, costs as before, session 00:00–22:00 London
- the same rolling window per market (GC 2m, NQ 2m, 6E 1m) and the same MAE (touch until price trades through the next
  line out, the cap Jordan described); floor 5 ticks

Only the quantile of that rolling MAE changes:

| Arm | Stop |
|---|---|
| **P50** (control) | rolling median MAE per line = R-T1 today |
| **P75** | rolling 75th percentile MAE per line |
| **P90** | rolling 90th percentile MAE per line |
| JF (descriptive, no verdict) | Jordan's fixed stops from `Misc/mae_analysis.py`: GC 75 ticks, NQ 150 ticks, 6E 24 ticks (12 pips) |

Fake lines: 20 same-year shuffles; stops rebuilt from the shuffled lines at the same quantile.

## Gates (per market × arm P75, P90)

- G1: OOS avg R > 0 with the 90% 63-session block-bootstrap CI lower bound > 0 (B 2000).
- G2: OOS total R without the best 1% of trades > 0.
- G3: OOS avg R above the 95th percentile of the 20 fake runs (same arm).
- G4: both OOS halves (2023–24, 2025–26) > 0.
- G5: paired OOS difference arm − P50 has its CI lower bound > 0.

All five pass → UNDERPOWERED (the ceiling). Any fail → NULL. < 100 OOS trades → UNDERPOWERED. BH q = 0.10 over the 6
G1 p-values (3 markets × 2 arms). 2021–22 (IS) is reported for each arm but is not a gate, because the arms are fixed,
not picked.

## Reported alongside (descriptive)

- **Gross R (before costs) next to net R for every arm.** Jordan judges results before spread on bar data ("never use
  spread unless you are using tick data"; "the total R is positive"), so both yardsticks are shown.
- Cost check for 6E only: net R again with commission 0.4 tick instead of 1 tick (closer to a real 6E/M6E rate).
- Stop size (median ticks), stop-out %, target %, winners' MAE as a share of the stop.

## What each answer would mean

- P75 or P90 passes on a market: the stop size was the main thing between our build and Jordan's. Next would be the
  holdout (after 2026-08-21), once, with the owner's go.
- Better than P50 (G5) but still NULL: the stop helps, as on 6E in target-stop-pick, but the edge is still too small.
- Nothing changes: stop size is not the gap either; the remaining differences are his finished system's parts we haven't
  seen, and his gross-only yardstick.

## Checks before the run (data only, no outcomes)

- Positive control: the P50 arm reproduces line-system-target-stop-pick R-T1 trade for trade on all 3.
- The quantile builder at q = 0.5 equals the existing `rolling_stops` median on every session and line.

## Amendments

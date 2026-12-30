# vol-surface-volume-time — measured in traded volume instead of minutes, do C.OG's gaps, speed and acceleration add to next-hour big-move odds beyond recent vol?

**Pre-registered 2026-12-30, before any outcome was computed.** Owner direction 2026-12-30 ("Approved direction. Proceed
exactly as proposed"), under the standing decision of 2026-12-29 in `plans/OWNER_DECISIONS.md` (vol research reset to
C.OG's multi-horizon surface and its derivatives; information layer only, never direction).

| | |
|---|---|
| ID / ledger id | `vol-surface-volume-time` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `vol-surface-volume-time` |
| Data | NT8 continuous 1-minute futures with volume, unadjusted (`analysis/output/nt8/continuous/{NQ,GC,6E}_1m_unadj.parquet`; names `NQ_F`, `GOLD_F`, `EURUSD_F` in `scripts/vol-term-structure/common.py`). Forecast sigma and lines from each future's CFD twin (`forecast_history/{NQ,GOLD,EURUSD}.csv`), as every earlier futures run in the book. Grid 00:00-22:00 London weekdays. Window = the book's: warm-up from 2016-10-03, walk-forward test blocks 2020-10-01 → the release calendar's end (2026-07-02), `DATA_END` 2026-12-01 (owner unlock 2026-12-02) |
| Seed | `20261230` (bootstrap); the walk-forward and model code keep their own fixed seeds where reused unchanged |
| Uncertainty | day (session) bootstrap, B = 1000, 95% percentile range, as `strong_ctrl.score` |
| Scripts / outputs | `scripts/vol-surface-volume-time/` → `analysis/output/vol-surface-volume-time/` |
| Harness | own scripts, reusing `scripts/vol-term-structure/` (`common.py`, `a2_seasonal.py`, `a3_state_vars.py`, `c1_calibration.py`, `strong_ctrl.py`) unchanged, so the clock-time twin is the published code and the only change is the clock |

## 1. Claim

C.OG's surface, its short-vs-long gaps, its speed (first derivative) and its acceleration (second derivative) carry
information about next-hour vol that plain recent vol does not, **when the surface is measured on a traded-volume clock
instead of a minute clock**. Size only. No direction is tested or reported.

## 2. Why this is not already settled

Book `plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` tested the same families in clock time:

- §38 strong control: recent realised vol (30 min, 2 h, day so far) + clock + releases is worth 22-28% on next-hour
  big-move odds. On top of it **only the gaps add** (+0.3 to +1.0%, 4 of 4 at 30-min checkpoints). Speed adds on NQ and
  GBPUSD only. Curvature adds nothing.
- §47 D3, §49 D4, §50: the second derivative is speed and level in another form; next-hour confirm UNDERPOWERED 3/10.
- §47 names derivatives **in volume time on NT8 futures** as an untried reading of C.OG's M4. This study is that reading.

What is different: the clock. Per-minute derivatives are dominated by the time-of-day pattern and by bursts. On a
volume clock, returns behave more evenly, so a change in the surface is more likely to be a change in the market's
state than a change in the hour. That is the reason to run it. **It is not a prediction that it will pass.**

Not reopened (closed 2026-12-29): line direction, fade geometry, jump direction, any which-way edge, single-horizon
exhaustion, barrier races, payoff geometry. The test has no lines in it.

## 3. Definitions (frozen; nothing here is new except the clock)

**Clock-time surface (the twin).** Exactly as built in `scripts/vol-term-structure/` and ported live in
`js/volDistribution.js` (BE3, §41, 5808/5808 match):

- 1-minute log returns on the 1320-minute London grid (`common.returns_from_grid`).
- Level `L|h`: log realised variance over the trailing window h ∈ {5m (same-slot relative), 30m, 2h, 1d, 1w, 2w, 4w},
  deseasonalised by the A2 run 3 time-of-day profile, as a percentile against the prior 252 sessions (`a3_state_vars`).
- Gaps `G|p`: short-minus-long for the four pairs 5m-2h, 30m-1d, 2h-1w, 1d-4w, as percentiles.
- Speed `V|h|l`, `VG|p|l`: the EMA-smoothed change over lag l = 0.5, 1, 2 × h, span 5 steps (`a3_state_vars.speed_acc`),
  as percentiles against their own history.
- Acceleration `A|h|l`, `AG|p|l`: the change in speed over the same lag, same function, as percentiles.

**Volume-time surface (the only change).**

- Volume unit B(s) for session s = mean traded volume per grid minute over the 252 sessions before s (causal; no
  same-day volume).
- Volume clock: τ(t) = cumulative volume from the session's 00:00 London / B(s), carried across sessions as the grid
  carries minutes. A window of h "volume minutes" ending at the decision minute = the trailing run of 1-minute bars,
  newest first, until their volume sums to at least h × B(s). The partial oldest bar is weighted by the fraction needed.
- Every quantity above (L, G, V, A; the same horizons, pairs, lags and spans; the same A2 profile step and 252-session
  percentiles) is then computed with windows and lags counted in volume minutes instead of clock minutes. 1w, 2w and 4w
  = 5, 10 and 20 × 1320 volume minutes.
- Resolution rule: where an h-volume-minute window is shorter than 2 clock minutes at a decision point, the 1-minute
  bars cannot measure it; that cell is set missing and imputed as in the clock-time code. Step 0 reports how often.

**Rows.** The 30-minute checkpoints 07:00-20:00 London (`c1_calibration.CP_MIN`), every input to the minute before the
checkpoint.

**Outcome (primary): next-hour big move.** Realised variance over the 60 minutes after the checkpoint ≥ 1.5 × the
forecast-implied variance for that slot (forecast daily variance × the slot's average share of daily variance over the
previous 252 sessions). This is the "big" definition of the replay and of C1's O2, on a 60-minute window. Clock time,
for both the twin and the volume-time models, so the target is identical.

**Outcome (secondary): 2-hour vol expansion** = C1's O2 unchanged (the outcome where the gaps passed 4 of 4 in §38).

**Strong control (baseline).** `strong_ctrl.Strong` as used in `c1_strong.py`, unchanged: forecast size, range so far,
side terms, realised vol last 30 min / 2 h / day so far against what that clock window usually carries, 30m-vs-2h,
releases 30 min before / 60 min after, 15-min clock. **In clock time**, so the baseline is the same for every model.

**Models per market and outcome.** Strong control alone; + each family in clock time (the twin); + each family in
volume time. Families: level, gaps, speed, acceleration (each with its `*s` side interaction, as `c1_strong`).

**Walk-forward and score.** `strong_ctrl.oos_ll`: 3-year calibration, 6-month test blocks from 2020-10-01, L2 chosen
on the last 6 months of calibration. Score = % log-loss lift of (control + family) over control, day bootstrap.
Halves split at 2023-10-01.

## 4. Hypotheses, THE GATE and THE MIRROR

For each volume-time family f on each market:

- add(f) = lift of (control + f_volume) over control.
- twin gap Δ(f) = lift of (control + f_volume) over (control + f_clock), same rows, day bootstrap.

**VALIDATED (per family)**: on at least 2 of 3 markets, add(f) > 0 **and** its 95% range clears 0 **and** add(f) > 0 in
both halves **and** Δ(f) > 0 with its 95% range clearing 0 (it beats its clock-time twin).

**Close-call rule (THE MIRROR).** If f_volume passes the add tests but Δ(f) does not clear 0, volume time has brought
nothing the clock-time version did not already have: **no new information**. For speed and acceleration, that closes
them for this reading. For gaps, it confirms the existing clock-time result and changes nothing.

**NULL (per family)**: every add(f) range covers 0, on every market, **and** step 0 shows the design could have
detected +0.3% (the size of the surviving clock-time gap effect) at 80% power under the full pass rule.

**UNDERPOWERED (per family)**: the design cannot detect +0.3% at 80% under the full pass rule. Reported as such, never
as NULL.

**CONTEXT**: anything else (for example one market passes) is described, not promoted.

Primary outcome = next-hour big move. The secondary (2-h expansion) is reported beside it and can only describe; it
never upgrades a primary result.

## 5. Power (step 0, run and reported before any family is scored)

Step 0 computes, without any surface or derivative feature touching an outcome:

1. History per market: first and last bar, sessions with ≥ 50% grid coverage, test-window sessions and checkpoint
   rows, minutes with zero or missing volume, volume per minute by year (for shifts in the volume unit), and how often
   the 5m and 30m volume windows fall below the 2-clock-minute resolution rule.
2. The noise of a family add under this design, from the matched clock-time CFD runs already on file (`c1_strong_<I>`
   for the 2-h outcome, `u2_strong_qlike_<I>` for next-hour at touches): SE = 95% width / 3.92, scaled by
   √(CFD test days / futures test days).
3. MDE at 80% power, two-sided 5%: 2.8 × SE, and the power at +0.3% under the full rule (range clears 0 **and** both
   halves > 0, halves taken as independent with SE × √2).
4. The twin gap Δ is a difference between two correlated models; its noise is not on file and is reported as
   "not computable before scoring", with the add's SE as its lower bound.

The owner decides whether the power is adequate before step 1 runs.

## 6. Multiplicity

3 markets × 4 families, primary outcome only: 12 adds. The pass rule (2 of 3 markets, both halves, range clear of 0,
plus beating the twin) is the correction; no family is chosen after the fact. No lag, span, horizon or volume-unit
variants beyond those listed here.

## 7. What it does NOT test

Direction of any kind; line touches; trades, costs or P&L; any CFD market (futures only, because only they carry
volume); intraday implied vol (queued behind this, separate prereg); a volume-time control (the control stays in clock
time on purpose, so the comparison is the same baseline for every model).

## 8. What each verdict changes

- **VALIDATED** for a family: that family enters the live vol strip as a volume-time reading on the futures, as an
  information layer, after the owner's yes, and gets a forward record before anyone says "it works".
- **No new information / NULL**: speed and acceleration are closed for the volume-time reading. The gap stays the one
  C.OG add-on, in clock time. Next: the implied-vol derivatives prereg.
- **UNDERPOWERED**: nothing is closed; the study waits for more data or a design with more rows.

## Amendments

(none)

## RESULTS

### Step 0 (history and power), 2026-12-30. No outcome computed

`scripts/vol-surface-volume-time/step0_power.py` → `analysis/output/vol-surface-volume-time/step0_power.json`.

| | NQ_F | GOLD_F | EURUSD_F |
|---|---|---|---|
| NT8 bars | 2014-12-07 → 2026-12-30 | 2014-11-09 → 2026-12-29 | 2014-12-07 → 2026-12-29 |
| Sessions with ≥ 50% of the grid | 2,871 (from 2015-08-31) | 2,827 | 2,845 |
| Test sessions 2020-10-01 → 2026-07-02 (halves) | 1,464 (775 / 689) | 1,450 (760 / 690) | 1,455 (760 / 695) |
| Checkpoint rows in test | 39,528 | 39,150 | 39,285 |
| Grid minutes missing / zero-volume minutes | 1.3% / 0 | 1.1% / 0 | 2.4% / 0 |
| Volume per minute, 2016 → 2026 | 158 → 429 (x2.7) | 128 → 105 | 131 → 119 |
| 5 volume-min window under 2 clock min | 2.5% | 4.5% | 6.3% |

Power, from the clock-time CFD runs on file (noise scaled to the futures' test days). MDE = the add detectable at 80%
under the full rule (range clears 0 and both halves > 0); power = chance of passing that rule at a true +0.3%:

| family | NQ_F MDE / power | GOLD_F | EURUSD_F |
|---|---|---|---|
| gaps (2-h outcome / next-hour at touches) | 0.74 / 0.14 · 0.56 / 0.26 | 0.28 / 0.86 · 0.51 / 0.32 | 0.38 / 0.58 · 0.48 / 0.36 |
| speed | 0.81 / 0.12 · 0.98 / 0.08 | 0.56 / 0.26 · 0.75 / 0.13 | 0.59 / 0.23 · 0.64 / 0.19 |
| acceleration | 0.77 / 0.13 · 0.75 / 0.14 | 0.50 / 0.34 · 0.54 / 0.28 | 0.63 / 0.20 · 0.62 / 0.21 |
| level | 0.91 / 0.09 · 0.71 / 0.15 | 0.60 / 0.23 · 0.56 / 0.26 | 0.47 / 0.38 · 0.68 / 0.17 |

Reading: as designed, the test cannot detect +0.3% for speed or acceleration on any market (power 8-34% each; needing
2 of 3 markets makes it lower). Under section 4 those families would come back UNDERPOWERED, not NULL. The twin gap's
noise is not computable before scoring. Full run waits for the owner.

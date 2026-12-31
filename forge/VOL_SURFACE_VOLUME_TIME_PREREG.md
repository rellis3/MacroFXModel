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

### A1 — 2026-12-30 — PRE-RESULTS (power change only; owner decision on step 0, 2026-12-30: "Approve option B")

No surface, gap, speed or acceleration feature has been computed against any outcome. Step 0 used no outcome at all.

1. **Rows: every 5 minutes instead of every 30**, 07:00-20:00 London (157 a session instead of 27), inputs to the
   minute before. That is the only change to the design. The definitions in section 3 (frozen from
   `js/volDistribution.js` and `scripts/vol-term-structure/`), the strong control, the walk-forward, the outcomes, the pass /
   null / underpowered rules, the beats-its-clock-time-twin close-call rule and the 2-of-3-markets rule are unchanged.
   No pooling of markets.
2. **Futures open.** The row builder (`c1_calibration.build_rows`) takes the session open from the forecast file; for
   futures that file is the CFD twin's, whose price level differs (basis, forward points). Futures rows take the
   session open from the future's own first bar of the session. The forecast's sigma and lines are in % of open and are
   used unchanged. (Applies to step 1 too.)
3. **Power-only run (before any scoring), primary outcome (next-hour big move), per market and per family width.**
   Family widths as in `c1_strong` (each column plus its side copy): level 14, gaps 8, speed 54, acceleration 54.
   Control = the strong control, fitted once per market through the same walk-forward.
   - **Placebo (owner's ask):** the family's columns replaced by random numbers with the persistence of a surface
     reading (AR(1), 0.95 per 5-minute row, mapped to 0-1 like a percentile), plus their side copies. Gives the spread
     and the bias of an add that carries no information: the false-pass rate and the overfit cost of that width.
   - **Planted signal (to size a true +0.3% add):** a random placebo alone has near-zero row-by-row differences, so its
     spread understates the noise around a real effect. One column of the family is replaced by random noise plus a
     known dose of the outcome's surprise against the control (y minus the control's fitted chance), with the dose set
     so the add of that column alone is +0.3% in a single fit. The rest of the family stays random. Its walk-forward add
     and day-bootstrap 95% range, overall and per half, give the noise at a true +0.3%. This is a measuring instrument,
     not a feature, and it is never used outside this power run.
   - Report per market and family: the placebo's add and range, the planted add and range, the detectable effect at
     80% under the full rule (range clears 0 and both halves > 0) and the power at +0.3%, then the chance of passing
     on 2 of 3 markets.
   - The beats-its-twin test cannot be sized without the real features. Reported as not measurable before scoring.
4. Seed 20261230 for every random draw; bootstrap B = 1000 by session.

### A2 — 2026-12-30 — PRE-RESULTS (scope; owner decision 2026-12-30 in `plans/OWNER_DECISIONS.md`)

Speed and acceleration families dropped for this volume-time reading on power grounds (power run: 0-1% chance of
passing at a true +0.3%); gaps only. The level family is not run either (11% on 2 of 3; the owner named gaps only).
Governing object remains C.OG's multi-horizon distribution + derivatives + regime transition as an information layer.
No real feature had been computed against any outcome. Nothing else changes: 5-minute rows (A1), strong control,
walk-forward, day bootstrap, halves, 2 of 3 markets, beats the clock-time twin, pass / null / underpowered rules.

How the gaps are built (the section 3 rules, written out for the one family):
- **Clock twin**: `a3_state_vars.Inputs.slope` and `trailing_pct` unchanged, on each future's own `a1_grid` and A2 run 3
  `a2_rtilde`, rebuilt with `a1_surface.py` / `a2_seasonal.py --run 3`: 30m-1d, 2h-1w, 1d-4w = y_a - y_b with
  y_h = log mean r~^2 over the trailing h grid minutes; 5m-2h = log slot-relative 5m - log slot-relative 2h on raw r.
  Percentile vs the previous 252 sessions every 30 minutes. Read at the 5-minute mark ending the minute before the row.
- **Volume time**: the same, with the trailing window = the last h x B(s) contracts instead of the last h minutes
  (variance per volume minute = sum of r~^2 in the window / h; the oldest bar weighted by the share of it needed).
  Same r~ (A2 run 3) input, same slot-relative step for 5m-2h (raw r, trailing 60-session median of the same clock key),
  same percentiles. A window covering fewer than 2 clock minutes is missing.
- **One row set for every model**: rows where any clock or volume gap is missing are dropped from all models, so the
  control, the twin and the volume-time model are scored on the same rows.
- Families: 4 gap columns + their side copies (8), as `c1_strong`.
- Scored: add of control + gaps(volume) over control; add of control + gaps(clock) over control; the twin gap
  (control + gaps(volume) over control + gaps(clock)). Primary next-hour big move; secondary 2-hour expansion (O2) beside it.

### A3 — 2026-12-30 — PRE-RESULTS for the rerun (POST-HOC to the first gaps run; owner approval 2026-12-30)

The first gaps run's volume-time arm is not interpretable (bug audit: A2 fed the clock-deseasonalised r~ into volume
windows, which reinserts an inverse-volume time-of-day pattern). Fix, and nothing else: the 30m-1d, 2h-1w and 1d-4w
volume-time gaps use **unadjusted 1-minute returns r** inside the volume windows (the volume clock does the time-of-day
adjustment itself, the section 2 rationale), keeping the same availability mask (A2 warm-up sessions missing). The 5m-2h
pair, the clock twin, rows, control, walk-forward, bootstrap, halves, outcomes and the pass / null / underpowered and
beats-the-twin rules are unchanged. Gaps only. The first run's volume-time numbers are kept on file as the faulty build and
are not used. The clock-time gaps are the comparison, not a new result, and are not banked.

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

### Power-only run (amendment A1), 2026-12-30. No surface feature built

`scripts/vol-surface-volume-time/power_run.py` → `analysis/output/vol-surface-volume-time/power_<market>.json`. Rows every
5 minutes, 2017-10-02 → 2026-07-02 (NQ_F 348,771, GOLD_F 344,179, EURUSD_F 344,280; next-hour big move on 15-17%);
test days 1,450-1,464. Planted column dose: +0.30% alone in sample on each market.

| family (width) | market | random columns: add [95%] | planted +0.3%: add [95%], SE | detectable at 80% | power at +0.3% |
|---|---|---|---|---|---|
| level (14) | NQ / GOLD / EURUSD | -0.16 / -0.15 / -0.20 | +0.08 / +0.15 / +0.08, SE 0.09-0.10 | 0.44 / 0.42 / 0.49 | 23% / 29% / 10% |
| gaps (8) | NQ / GOLD / EURUSD | -0.10 / -0.04 / -0.12 | +0.13 / +0.25 / +0.17, SE 0.09 | 0.37 / 0.30 / 0.40 | 50% / 81% / 39% |
| speed (54) | NQ / GOLD / EURUSD | -0.49 / -0.28 / -0.37 | -0.27 / +0.03 / -0.10, SE 0.13-0.15 | 0.92 / 0.65 / 0.78 | 0% / 1% / 0% |
| acceleration (54) | NQ / GOLD / EURUSD | -0.50 / -0.51 / -0.34 | -0.28 / -0.20 / -0.07, SE 0.13-0.15 | 0.94 / 0.88 / 0.72 | 0% / 0% / 0% |

Chance of passing on 2 of 3 markets at a true +0.3%: gaps 60%, level 11%, speed 0%, acceleration 0%.

Reading: 5-minute rows cut the noise by about a third against the step 0 proxy (SE 0.09-0.15 against 0.10-0.26). What
blocks speed and acceleration is the cost of their width: 54 columns of pure noise lose 0.3-0.5% on their own through
the walk-forward, so a true +0.3% add would show as about zero or below. As designed, speed and acceleration would come
back UNDERPOWERED with certainty; gaps are close to adequate (80% on gold, 60% for 2 of 3). The twin test is not sized.
Full run waits for the owner.

### Gaps run (A2), 2026-12-30. Volume-time arm NOT INTERPRETABLE (construction fault); no verdict banked

`scripts/vol-surface-volume-time/gaps_run.py` → `analysis/output/vol-surface-volume-time/gaps_<market>.json`. Rows scored
296,386 / 294,645 / 294,544 (NQ / GOLD / EURUSD futures), 2018-09-28 → 2026-07-02, test days 1,450-1,464.

| | NQ_F | GOLD_F | EURUSD_F |
|---|---|---|---|
| next hour: gaps in clock time over control | +0.75 [0.46, 1.05], halves +0.66 / +0.85 | +0.50 [0.31, 0.71], +0.41 / +0.61 | +0.44 [0.25, 0.63], +0.35 / +0.55 |
| next hour: gaps in volume time over control (as built) | +0.33 [0.16, 0.51] | +0.12 [-0.05, 0.28] | +0.01 [-0.07, 0.09] |
| next hour: volume over clock (as built) | -0.42 [-0.69, -0.15] | -0.39 [-0.60, -0.17] | -0.43 [-0.63, -0.24] |
| 2 h: clock / volume (as built) | +0.90* / +0.52* | +0.42* / -0.17 | +0.51* / -0.02 |

**Bug audit (bug-audit agent, code and data only): FAULT FOUND, in the definition, not the code.** Alignment, lookahead,
indexing, types, NaN handling, identical rows and the bootstrap all clean; with constant volume the volume-time features
equal the clock twin exactly. The fault: A2 fed the clock-deseasonalised r~ into the volume windows. r~ already has the
time-of-day pattern removed, so a volume window of r~ measures (vol per clock minute) x (clock minutes per volume unit):
the second term is inverse trading intensity, which puts an inverted time-of-day pattern back in (NQ 30m level: time-of-day
range 4.05 as built against 0.19 for clock r~; 1.08 with raw r in the same volume windows). Removing that term lifts the
correlation of the volume-time gaps with their clock twins from 0.27-0.34 to 0.78-0.87. The 5m-2h pair (raw r, slot-relative)
is unaffected. So the volume-time numbers above score mostly a relative-volume gap, not vol on a volume clock, and say
nothing about the question. The choice was written by the session in A2, before results; it is a design error, owned.

What does stand: the clock-time gaps, built with the book's published code, pass on 3 of 3 futures on both outcomes at
5-minute rows (range clear of 0, both halves > 0). This repeats the book's clock-time gap result on a new market type;
it was the comparator here, not the pre-registered hypothesis.

Fix (needs the owner's dated amendment before any rerun): raw r inside the volume windows for 30m-1d, 2h-1w, 1d-4w
(the volume clock then does the time-of-day adjustment itself, which is the section 2 rationale), everything else unchanged.

### Gaps rerun (A3), 2026-12-30. Verdict CONTEXT, audit clean

Full tables in `analysis/output/vol-surface-volume-time/RESULTS.md`. Next hour, volume-time gaps over control: NQ +0.38*,
GOLD +0.30*, EURUSD -0.05; volume over clock twin: -0.37 / -0.20 / -0.49 (worse on 3 of 3). Pass rule 0 of 3. Close-call
rule: no new information beyond clock time.

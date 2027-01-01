# vol-gap-session-size — do C.OG's clock-time vol gaps add to the odds that the rest of the session is big, beyond the strong control?

**Pre-registered 2027-01-01, before any outcome was computed.** Owner yes 2027-01-01 ("Why not", to: check the Evidence
Book for a session-level size test of the gaps, and write the prereg if nothing covers it). Under the standing vol
decisions in `plans/OWNER_DECISIONS.md` (2026-12-29 reset; 2026-12-31 "Decision process: vol is size only"): size only,
an information layer, never direction.

| | |
|---|---|
| ID / ledger id | `vol-gap-session-size` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `vol-gap-session-size` |
| Data | OANDA M1 CFDs, the book's core four: EURUSD, GBPUSD, GOLD, NQ (`scripts/vol-term-structure/common.py` `INSTRUMENTS`). Forecast sigma from `analysis/output/forecast_history/{I}.csv` (`pit_sig_daily`), as `c1_strong.py`. Grid 00:00-22:00 London weekdays. Window = the book's: warm-up from 2016-10-03, walk-forward 6-month test blocks from 2020-10-01, `DATA_END` 2026-12-01; rows after the release calendar's end (2026-07-02) drop out, as in `c1_strong.py` |
| Seed | `20270101` (bootstrap). Walk-forward and model code keep their own fixed seeds where reused unchanged |
| Uncertainty | session (day) bootstrap, B = 1000, 95% percentile range, as `strong_ctrl.score` |
| Scripts / outputs | `scripts/vol-gap-session-size/` → `analysis/output/vol-gap-session-size/` |
| Harness | `scripts/vol-term-structure/` unchanged (`c1_calibration.py` features and forecast, `strong_ctrl.py` control and scoring); the new script changes only the checkpoints and the outcome, and adds one control column (§3) |

## 1. Claim

C.OG's short-vs-long vol gaps, in clock time, carry information about **how big the rest of the session will be** that
the strong control (forecast size, range so far, recent realised vol against the clock, day-so-far vol against the
forecast, releases, clock) does not. Size only.

What "the gap" is (corrected 2027-01-01 before writing: the owner-facing description "range run versus its usual size at
that clock time" is the control's `rvday` and the page's "budget used", not the gap). The gap `G|p` is the short-minus-long
log realised variance, deseasonalised, as a percentile against the previous 252 sessions, for the four pairs 5m-2h,
30m-1d, 2h-1w, 1d-4w: exactly `forge/VOL_SURFACE_VOLUME_TIME_PREREG.md` §3, clock-time twin.

## 2. Why this is not already settled

Evidence check 2027-01-01: **ADJACENT, not tested.**

- Book §38 / `vts-verify-queue-2026-12-13`: the gaps add +0.3 to +1.0% over the strong control at **1-2 hours** (next hour
  after a touch; 2-hour expansion at checkpoints; §49 sweep 16 of 16 cells). Not a session horizon.
- `vts-o1-realised-vs-implied`: gaps at **1 / 5 / 10 sessions, read at the prior 22:00**, against IV + HAR: CONTEXT at
  1 day (NQ only), NULL at 5 and 10. Not intraday, and a different control.
- Rest-of-day size with other inputs: §30 FE1 (day-so-far error updates the final range from 14:00, 4 of 4),
  `vol-layer-feedback-confirm-morning` (validated: a big morning means a big afternoon), `intraday-range` (validated),
  `live-range-clock` and `live-range-features` (null: range used × pace is mostly the clock; no gaps tested),
  `flow-range-*` (context). None puts the gap family on a rest-of-session outcome over the strong control.

So the question is new in one way only: the horizon. What FE1 and the morning-feedback result already found sits **in the
control** (`rvday` = realised variance since 00:00 against the forecast's expected share to this minute), so a pass here
means the gaps add something beyond "today has been busy". **No outcome is predicted.**

## 3. Definitions (frozen)

**Rows.** One per market per session per checkpoint, checkpoints 10:00, 12:00, 14:00, 16:00 London (minutes 600, 720,
840, 960; FE1's grid). Every input uses minutes before the checkpoint only.

**Outcome (primary): rest of session big.** Realised variance from the checkpoint to 22:00 London ≥ 1.5 × the
forecast-implied variance for that remainder (forecast daily variance × the trailing 252-session time-of-day share of
[checkpoint, 22:00), sessions before only: the `strong_ctrl` profile). Binary; scored by out-of-sample log loss.

**Outcome (secondary, describe only): rest of session above forecast**, the same with 1.0 ×. It never upgrades the primary.

**Control (baseline).** `c1_strong.py`'s strong control unchanged (forecast size, range so far, distance to the median
line, side terms, rv30 / rv120 / rvday against the clock, rv30-vs-rv120, release 30 min before / 60 min after, 15-min
clock), **plus one column, `rel_rest`**: a scheduled major release between checkpoint + 60 min and 22:00 (the release
calendar is published in advance, so this is known at the checkpoint). Added because the outcome now runs to 22:00 and the
control's release terms stop at + 60 min; without it a gap could win by standing in for the afternoon's calendar.

**Model.** Control + the gap family `G|` with its `*s` side interactions, as `c1_strong.py`'s "strong + gaps". Only the
gaps; level, speed and curvature are not scored (speed and curvature are closed as early warnings, book §47-50).

**Walk-forward and score.** `strong_ctrl.oos_ll`: 3-year calibration, 6-month test blocks from 2020-10-01, L2 strength
chosen on the last 6 months of calibration. add = % log-loss lift of (control + gaps) over control, pooled over the four
checkpoints per market, session bootstrap. Halves split at 2023-10-01.

## 4. Hypotheses, THE GATE and THE MIRROR

- **VALIDATED**: on at least 3 of 4 markets, add > 0 **and** its 95% range clears 0 **and** add > 0 in both halves.
- **NULL**: no market passes, **and** step 0 shows the design detects +0.3% at 80% power under the full rule.
- **UNDERPOWERED**: step 0 shows it cannot. Reported as such, never as NULL.
- **CONTEXT**: anything else (1 or 2 markets pass), described, not promoted.
- **THE MIRROR**: a placebo family of four random columns with the same 252-session percentile construction, run through
  the same walk-forward (as the A1 power runs). If the placebo passes on 2 or more markets, the design is not trusted and
  no verdict is banked.

Per-checkpoint adds (16 cells) are reported as description only; none is picked after the fact.

## 5. Power (step 0, run and reported before the gaps touch any outcome)

Step 0, on the real rows and the real outcome, with **no gap column read**:

1. Rows per market, test-window sessions, the outcome's base rate per checkpoint, and rows lost to the calendar end.
2. Placebo: four random columns (seeded) added to the control; 100 draws per market; false-pass rate under the full rule.
3. Planted signal: a column carrying a known lift of +0.3, +0.6 and +1.0% (constructed as in the A1 power run), 100 draws
   each; power = share passing the full rule per market, and the market-level chance of 3 of 4 passing.

The owner decides whether the power is adequate before step 1 (the gaps) runs. If power at +0.3% is below 80%, the
owner chooses between running it as UNDERPOWERED-by-design or stopping and banking UNDERPOWERED unrun.

## 6. Multiplicity

One family, one primary outcome, four markets: four adds. The 3-of-4 rule with both halves and a range clear of 0 is the
correction. No checkpoint, threshold, pair or window variants beyond those listed.

## 7. What it does NOT test

Direction of any kind; line touches; trades, costs or P&L; volume time; implied vol; the other 36 markets (a pass would
be confirmed on the §33 replication markets under a new prereg before anything goes live); speed, acceleration,
transitions.

## 8. What each verdict changes

- **VALIDATED**: the gap state may be shown as a rest-of-session size reading (an information layer, after the owner's
  yes) and gets a forward record before anyone says it works. It never sets a side (owner rule 2026-12-31).
- **NULL**: the gaps stay a 1-2 hour size refinement only; the session read stays with the forecast and day-so-far vol.
- **UNDERPOWERED**: nothing is closed.
- **CONTEXT**: described in the book, nothing changes on the site.

## Amendments

(none)

## RESULTS

### Step 0 (power), 2027-01-01. No gap column built or read

Script `scripts/vol-gap-session-size/power.py` (seed 20270101, 100 draws per market, below-normal priority); outputs
`analysis/output/vol-gap-session-size/power_<I>.json` and `.log`. Control as §3 (strong control + `rel_rest`); family
width 4 columns + side copies, as the gaps.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| Rows (test rows, test sessions) | 9,064 (5,959, 1,492) | 9,065 (5,960, 1,492) | 9,032 (5,936, 1,484) | 9,031 (5,944, 1,486) |
| Rest of session big, base rate 10:00 / 12:00 / 14:00 / 16:00 | 20 / 20 / 19 / 16% | 21 / 22 / 20 / 18% | 18 / 19 / 19 / 18% | 19 / 19 / 19 / 21% |
| Placebo: mean add, false-pass | −0.16%, 0% | −0.19%, 0% | −0.18%, 0% | −0.33%, 0% |
| Power at +0.3% | 1% | 10% | 2% | 1% |
| Power at +0.6% | 0% | 25% | 3% | 3% |
| Power at +1.0% | 6% | 48% | 14% | 11% |
| Mean 95% range width of the add (+0.3% arm) | 1.07 | 1.63 | 1.26 | 1.41 |

Rows lost to the release calendar's end (2026-07-02): about 430 per market.

Chance the 3-of-4 gate passes if every market carries the effect: +0.3% 0.01%, +0.6% 0.02%, +1.0% 1.4%. Placebo on 2 or
more markets: 0% (the mirror is clean). **80% power is not reached at +1.0% on any market**, let alone +0.3%, the size of
the effect at 1-2 hours. Reason: four rows a session (about 6,000 test rows a market, against about 43,000 at the 1-2 hour
horizon), and an outcome that is one draw per checkpoint per day. The design is UNDERPOWERED. Per §5, the owner chooses:
run the gaps as underpowered-by-design, or bank UNDERPOWERED unrun. The gaps have not been scored.

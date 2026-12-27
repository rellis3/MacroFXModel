# funding-stress-rerun — results

Prereg: `forge/FUNDING_STRESS_RERUN_PREREG.md` (committed in `c7ddcc65b`, 2026-12-27). Run 2026-12-27, seed 20261227, B = 2000.
Branch `main (laptop)`. Ledger id: `funding-stress` (re-banked; was null, run 2026-10-02, reopened by the 2026-10-31 code audit).

## Verdict: UNDERPOWERED

Neither setup passes the registered gate, and neither can be called null. S2, real Standing Repo Facility take-up of
$1bn or more, gives 11 episodes against a registered floor of 20. S1, SOFR 3bp or more over the floor away from
month-end, gives 37 episodes; no instrument ran wider than control, but no interval excludes the +0.10 ATR pass bar
on all three instruments. Numbers below are from the audit-corrected run (amendment A1, post-hoc). The as-registered
run gave the same verdict and is kept in `results_as_registered.json`.

## Scored cells

Next-five-session range minus matched control, in ATR14. Sample: 2,096 SOFR sessions, 2018-04-02 to 2026-08-21.

| Cell | n | Estimate | 95% CI | MDE | Pass bar | Holm p | Cell verdict |
|---|---|---|---|---|---|---|---|
| S1 SPX500 | 37 | -0.128 | [-0.451, +0.215] | 0.48 | +0.10 | 1 | underpowered |
| S1 EUR/USD | 37 | -0.041 | [-0.313, +0.250] | 0.40 | +0.10 | 1 | underpowered |
| S1 USD/JPY | 37 | -0.259 | [-0.616, +0.159] | 0.55 | +0.10 | 0.71 | underpowered |
| S2 SPX500 | 11 (floor 20) | -0.526 | [-0.869, -0.174] | 0.50 | +0.10 | 0.006 | underpowered (below floor) |
| S2 EUR/USD | 11 (floor 20) | -0.234 | [-0.457, +0.028] | 0.35 | +0.10 | 0.38 | underpowered (below floor) |
| S2 USD/JPY | 11 (floor 20) | -0.047 | [-0.654, +0.585] | 0.89 | +0.10 | 1 | underpowered (below floor) |

## Checks that can fail the result (each printed pass or fail)

- **Episode floor (20):** S1 pass (37). **S2 FAIL (11).**
- **A cell clearing +0.10 with an interval above zero:** FAIL on both setups (0 of 6).
- **Both halves, month-end mirror:** not reached, because no cell clears.
- **Date alignment:** pass. All 11 S2 episode dates are bar dates on all three instruments.
- **Bars:** OANDA daily bars closing 17:00 New York; highs and lows are the broker's own. Weekend-dated stub bars
  are dropped (amendment A1).

## Controls

- **Month-end mirror** (30 episodes): SPX500 +0.356 [-0.139, +0.909], EUR/USD +0.204 [-0.188, +0.618], USD/JPY
  +0.279 [-0.304, +0.960]. Positive in sign on all three, every interval across zero.
- **Bug audit (2026-12-27, bug-audit agent, briefed with code and data only):** planted +1.0 ATR recovered exactly;
  bootstrap, p-values and Holm correct; no lookahead; no setup dropped (37/37, 11/11, 30/30 on each instrument);
  RPONTTLD confirmed in $ billions. Faults found and fixed under amendment A1: weekend stub bars, a control pool
  one-third from before 2014 (a placebo of random SOFR-era days read -0.118 ATR on EUR/USD against it), and a
  single random control per setup (seed sd 0.16 to 0.27). Verdict UNDERPOWERED on 80 of 80 seeds before the fixes.
- **Known limit:** bar D+1 opens at 17:00 New York on D, about 15 hours before SOFR for D is published. This is as
  registered and affects S1 only.

## Deviations from the prereg

Amendment A1 (post-hoc, results seen): weekend stub bars dropped; control days from 2018-04-02 only; the control for a
setup is the mean of its matched pool. The interval now reflects the setups' own spread only, so it is narrower than
a two-sample interval would be. Post-hoc changes can describe or demote, never promote.

## Descriptive (not part of the verdict)

- **Facility take-up, from the right series.** RPONTTLD since the facility opened on 2021-07-28: 1,265 sessions; any
  take-up on 496 (39%), almost all of it test-size; $1bn or more on 35 (2.8%). The 11 episodes: 2024-09-30 $2.6bn,
  2025-06-30 $11.1bn, 2025-09-15 $1.5bn, 2025-09-30 $6.0bn, 2025-10-16 $8.3bn, 2025-10-31 $50.4bn, 2025-11-25
  $10.6bn, 2025-12-15 $16.8bn, 2025-12-31 $74.6bn, 2026-02-17 $30.5bn, 2026-04-15 $10.5bn. Six of the 11 fall in
  the month-end window. The banked "drawn on 667 of 2,123 sessions (31%)" counted test operations and pre-facility repo.
- **S2 on SPX500 reads narrower, -0.526 [-0.869, -0.174], negative in both halves (-0.451 / -0.588).** This is 11
  episodes inside 19 months, under the floor, on a control changed after results were seen. The as-registered run
  read -0.150 [-0.617, +0.342]. It is not a finding and is not evidence the backstop works.
- **S1 calendar.** 15 of the 37 episodes fall on the 14th to 18th of a month (the banked run: 12 of 15).
- **Direction** (9 cells, uncorrected): S2 USD/JPY +1.02% [+0.43, +1.72] and S2 EUR/USD -0.39% [-0.73, -0.03] on 11
  episodes; S1 all across zero. Not scored.

## What this changes

- `funding-stress` is demoted from null to underpowered. Nothing may say a drawn facility is followed by a calmer
  tape, or that the facility is drawn on a third of sessions.
- Lessons, slide decks and classes that quote the entry are rewritten to these numbers.
- Reopen when there are 20 or more real-draw episodes (11 in the 19 months to 2026-08), under a new prereg, with a
  control that takes month-end out.

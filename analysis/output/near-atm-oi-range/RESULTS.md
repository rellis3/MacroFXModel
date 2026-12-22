# near-atm-oi-range — results

Prereg: `forge/NEAR_ATM_OI_RANGE_PREREG.md` (committed before the run). Run 2026-12-22, seed 20261222, B = 2000. Branch `main`. Ledger ids: `near-atm-oi-range`, `near-atm-oi-range-own`.

## Verdict: NULL (six years of monthly expiries); our own captures UNDERPOWERED

In expiry weeks, days with an unusually large near-expiry book near price were no wider or narrower than days with a small one: -0.9% [-6.6%, +4.7%] bottom to top. An effect
the size of the one reported for SPY (about 16% wider) is ruled out here, on nine CME markets' monthly and quarterly options. Our own captures, the only sample with weeklies and
daily expiries, lean wider (+8.3%) but 71 days cannot separate that from zero or from 16%.

## Scored cells

| Cell | n / dates | Estimate (log range) | 95% CI | MDE | Halves | Verdict |
|---|---|---|---|---|---|---|
| hist, full session, IV in the benchmark | 2,747 / 682 | -0.009 | [-0.066, +0.048] | 0.081 | +0.035 / -0.073 | NULL |
| own, full session, IV in the benchmark | 744 / 71 | +0.083 | [-0.037, +0.202] | 0.17 | +0.037 / +0.077 | UNDERPOWERED |

## Controls

Planted +0.10 recovered as +0.100 in both samples; shuffled shares -0.001 / +0.002. Time-shifted books: mean +0.014 (hist), 0.000 (own). Mirror (8 to 45 day share): +0.025 hist, -0.046 own, nothing.

## Deviations from the prereg

A1 (post-hoc): own-capture strike offsets around rolls and index expiry dates corrected (was +0.086 [-0.037, +0.208]).

## Descriptive (not part of the verdict)

- Without implied vol in the model, large-book days in hist were about 7.7% QUIETER ([-13%, -2%]); implied vol absorbs it. The options price it before we could.
- Highs and lows are OANDA M1 mid bars as stored. Seven own-sample days dropped with an outcome were quiet holidays; leaving out Thanksgiving week gives +0.106.
- hist indices alone (214 rows): +0.20, standard error 0.13. Too few quarterlies to read.

## What this changes

No page should say a large expiring book widens or calms the day. `oi-strike-cross-section-q2` (smaller moves after near-dated strikes) gets no support from the day's range.
Re-read the own cell at about 260 capture dates.

# priced-in-rerun — results

Prereg: `forge/PRICED_IN_RERUN_PREREG.md` (committed in `c7ddcc65b`, 2026-12-27). Run 2026-12-27, seed 20261227, B = 2000.
Branch `main (laptop)`. Ledger id: `priced-in` (re-banked; was null, run 2026-09-17, reopened by the 2026-10-31 code audit).

## Verdict: UNDERPOWERED

With the lead-up measured from t-21 to t-1, no instrument shows a narrower decision day after heavy prior repricing
at the registered bar, and no interval rules the claimed -0.10 ATR out. The registered alignment control also failed
on 3 of 4 instruments, which by the prereg leaves the result not interpretable as a test of the claim. Numbers are
from the audit-corrected run (amendment A1, post-hoc); the as-registered run gave the same verdict and is kept in
`results_as_registered.json`.

## Scored cells

Decision-day range ÷ prior ATR14, top tercile of prior 2-year repricing minus bottom tercile. 84 FOMC decision days,
2016-01-27 to 2026-07-29. Cut-points about 7bp and 15bp.

| Cell | n | Estimate | 95% CI | MDE | Pass bar | Holm p | Cell verdict |
|---|---|---|---|---|---|---|---|
| EUR/USD | 84 (27 / 28) | -0.11 | [-0.33, +0.13] | 0.33 | -0.10 | 1 | underpowered |
| USD/JPY | 84 (27 / 28) | +0.07 | [-0.20, +0.37] | 0.40 | -0.10 | 1 | underpowered |
| XAU/USD | 84 (27 / 28) | +0.04 | [-0.19, +0.27] | 0.33 | -0.10 | 1 | underpowered |
| SPX500 | 84 (28 / 28) | -0.13 | [-0.63, +0.28] | 0.65 | -0.10 | 1 | underpowered |

## Checks that can fail the result (each printed pass or fail)

- **Alignment control: FAIL (1 of 4, needs 3).** Mean range ÷ ATR at bar offsets -1, 0, +1: EUR/USD 1.00, 1.34,
  1.29 (pass); USD/JPY 1.01, 1.24, 1.51 (fail); XAU/USD 0.94, 1.28, 1.30 (fail); SPX500 0.97, 1.25, 1.30 (fail). The
  bug audit checked the daily bars against hourly candles on three decision days and four instruments: the bars are
  dated correctly and contain the 14:00 New York decision. The control fails because the session after the decision
  is as wide or wider. The decision-day bar holds only three hours after the announcement.
- **A cell at -0.10 or lower with an interval below zero, passing Holm:** FAIL (0 of 4).
- **Every interval ruling out -0.10:** FAIL (0 of 4), so not null.
- **Both halves:** not reached (no cell passes). Signs by half: EUR/USD -0.17 / -0.19, USD/JPY +0.01 / +0.22,
  XAU/USD -0.00 / +0.10, SPX500 +0.10 / -0.43.
- **Mirror** (lead-up t-41 to t-21): +0.09, +0.04, +0.10, +0.32, every interval across zero.
- **Bars:** OANDA daily bars closing 17:00 New York; highs and lows are the broker's own; weekend stubs dropped.

## Controls

- **The audit's point, shown.** The old lead-up (ending on the decision day's close) and the new one correlate 0.88
  to 0.89, and 22 to 25 of 84 meetings change tercile. On the same sample the old feature gives -0.14, +0.04, +0.13,
  -0.09, so the fix moves individual cells by up to 0.1 ATR and leaves the reading the same.
- **Bug audit (2026-12-27, bug-audit agent, briefed with code and data only):** 84 of 84 meetings scored on every
  instrument; DGS2(t-1) excludes the decision; no lookahead; planted -0.5 ATR recovered exactly; a shuffled-outcome
  placebo centres on zero. Faults found and fixed under amendment A1: weekend stub bars, float ties at the
  cut-points, and the alignment control not gating the verdict.

## Deviations from the prereg

Amendment A1 (post-hoc, results seen): weekend stub bars dropped; lead-up rounded to whole basis points; a failed
alignment control now forces UNDERPOWERED. The alignment control as registered was a poor test of alignment, which
is a design fault of this prereg.

## Descriptive (not part of the verdict)

- Decision days ran 1.24 to 1.34 times the prior ATR against 0.94 to 1.01 the session before, on all four
  instruments. The session after ran 1.29 to 1.51.

## What this changes

- `priced-in` is demoted from null to underpowered. Nothing may say prior repricing "does not" make the decision
  day calmer; it is not shown either way on about eight meetings a year.
- "A decision day runs about a third wider than the day before" stays, as a description.
- Lessons, slide decks and classes that quote the entry are rewritten.
- Reopen with a window that holds the reaction (decision to the next New York close, from intraday bars) and
  pricing taken from fed funds futures, under a new prereg.

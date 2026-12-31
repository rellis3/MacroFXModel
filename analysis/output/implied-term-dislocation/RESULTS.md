# implied-term-dislocation — results

Prereg: `forge/IMPLIED_TERM_DISLOCATION_PREREG.md` (power design, 2026-12-31). Run 2026-12-31, seed 20261231.
Branch `main`. Ledger id: `implied-term-dislocation`.

## Verdict: UNDERPOWERED

Power step only; no implied-vol feature was read. On 1,484 out-of-sample S&P days (2017-10 → 2026-07; big session 21.0%)
against the daily strong control (forecast, realised vol 1/5/22 days, releases, weekday), a planted signal passes the rule
(add > 0, 95% range clear of 0, both halves > 0) 3% of the time at +0.3%, 8% at +0.6%, 20% at +1.0% and 38% at +2.0% with
3 random columns (6 columns: 0 / 4 / 4 / 14%). 80% power is not reached even at +2.0%. The effect size this study was
looking for (the intraday gaps' +0.3 to +1.0%) cannot be detected on daily S&P. Owner 2026-12-31: bank UNDERPOWERED, no real run.

## Scored cells

| Cell | n (days) | Recovered add (mean) | SE | Power | Pass bar |
|---|---|---|---|---|---|
| Placebo, 3 cols | 1,484 | −0.27% | 0.33 | false-pass 0% | add > 0, range clear of 0, both halves |
| Planted +0.3%, 3 cols | 1,484 | +0.12% | 0.63 | 3% | same |
| Planted +0.6%, 3 cols | 1,484 | +0.41% | 0.79 | 8% | same |
| Planted +1.0%, 3 cols | 1,484 | +0.84% | 0.90 | 20% | same |
| Planted +2.0%, 3 cols | 1,484 | +1.97% | 1.09 | 38% | same |
| Placebo, 6 cols | 1,484 | −0.47% | 0.42 | false-pass 0% | same |
| Planted +0.3 / +0.6 / +1.0 / +2.0%, 6 cols | 1,484 | −0.19 / −0.08 / +0.35 / +0.80% | 0.66–1.14 | 0 / 4 / 4 / 14% | same |

## Controls

Placebo random columns never pass (0 of 200 at each width). Planted signals are recovered close to their in-sample size at
3 columns, so the machinery measures what it should; the limit is the noise (SE 0.6–1.1%).

## Deviations from the prereg

A1 (post-hoc, demotes only): banked at the power step on the owner's decision; no full prereg, no real run.

## What this changes

Nothing on the desk: implied term structure is not used as a size input on the S&P. Reopen only with intraday implied,
a much longer term-structure history, or a test declared large-effect-only up front.

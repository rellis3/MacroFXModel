# implied-term-dislocation — does the S&P options market's own short- vs longer-dated implied vol add to next-day big-move odds beyond recent realised vol?

**Power design written 2026-12-31, before any outcome was computed. This file holds the power step only; the full
pre-registration (definitions, pass rules) is written on the owner's yes after the power numbers.**

| | |
|---|---|
| ID / ledger id | `implied-term-dislocation` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `implied-term-dislocation` |
| Data | OANDA SPX500 1-minute bars (2016-01 →), forecast history `forecast_history/SPX500.csv` (2016-03 →), release calendar to 2026-07-02. Cboe VIX9D / VIX / VIX3M / VIX6M daily closes (2011 →) are **not read** in the power step |
| Seed | `20261231` |
| Uncertainty | session bootstrap, B = 1000, 95% percentile range |
| Scripts / outputs | `scripts/implied-term-dislocation/` → `analysis/output/implied-term-dislocation/` |

Owner decisions 2026-12-29 / 2026-12-30 / 2026-12-31 (`plans/OWNER_DECISIONS.md`): C.OG's framing governs (multi-horizon
distribution, dislocation, derivatives only if power allows), information layer, size only. Prior record on the S&P curve
front: `vix-inversion` and `vol-curve-front` VALIDATED as range reads; the market-state flags added nothing on top of
persistence + implied-vol lines; `event-vol-ramp` UNDERPOWERED. None used the strong control or the big-move outcome.

## Design the power step sizes (daily form of the strong-control standard)

- **Rows:** one per London session (00:00-22:00, weekdays, ≥ 50% grid coverage), decision at 00:00 London, inputs from
  earlier sessions and the previous US close only.
- **Outcome:** next-session big move = the session's realised variance (sum of squared 1-minute returns, 00:00-22:00)
  ≥ 1.5 × the forecast's daily variance for that session (point-in-time sigma).
- **Strong control (daily):** log forecast sigma; realised vol of the previous session, the previous 5 and the previous 22
  (each as log ratio to forecast variance, floored as `strong_ctrl`); a scheduled US major release in the session; weekday.
- **Walk-forward:** `c1_calibration.blocks` (3-year calibration, 6-month test blocks from 2020-10-01), L2 chosen on the
  last 6 months of calibration, base columns weighted as `c1_calibration.fit_pred`; score = % log-loss lift; halves split
  at 2023-10-01.
- **Family widths to size:** implied gaps (3 columns: 9-day vs 30-day, 30-day vs 3-month, 3-month vs 6-month) and their
  speed (3 columns), and both together (6).
- **Pass rule the power refers to:** add > 0, 95% range clear of 0, both halves > 0.

## Power method

No implied feature is built. Per width, 200 draws each of:
- **placebo:** persistent random columns (AR(1) 0.95 per session, mapped to 0-1 like a percentile);
- **planted:** the same, with one column carrying a dose of the outcome's surprise against the control set so that the
  column alone adds +0.3% in a single in-sample fit (the bar used for the realised gaps).
Report: placebo add (mean and spread) and false-pass rate; planted add, SE, and the share of draws that pass the rule
(empirical power at +0.3%); the detectable effect at 80% (doses +0.3, +0.6, +1.0, +2.0%).

## Power results (2026-12-31, no implied feature read)

Script `scripts/implied-term-dislocation/power_daily.py`, seed 20261231; outputs `analysis/output/implied-term-dislocation/power_daily_w{3,6}.json`.
1,484 test days (halves 774 / 710), big-session share 21.0%.

| | 3 random columns | 6 random columns |
|---|---|---|
| Placebo add (mean, sd) | −0.27%, 0.31 | −0.47%, 0.46 |
| Placebo false-pass | 0% | 0% |
| Planted +0.3%: recovered mean, SE, power | +0.12, 0.63, 3% | −0.19, 0.66, 0% |
| Planted +0.6% | +0.41, 0.79, 8% | −0.08, 0.81, 4% |
| Planted +1.0% | +0.84, 0.90, 20% | +0.35, 0.93, 4% |
| Planted +2.0% | +1.97, 1.09, 38% | +0.80, 1.14, 14% |

The detectable effect at 80% power is above +2.0% at both widths. The intraday gaps effect (the size this study hoped to
find) was +0.3 to +1.0%. A real run under the pass rule above would be UNDERPOWERED for any effect of that size.

## Amendments

**A1 (2026-12-31, POST-HOC: power results seen; demotes only).** Owner 2026-12-31: "Yes, bank it as underpowered."
The full pre-registration and the real run are not written. No implied-vol feature was ever read, so there is no estimate
of the implied effect in either direction. Reopen only with intraday implied history, a materially longer term-structure
history, or a test stated up front as large-effect only (crisis / event regimes).

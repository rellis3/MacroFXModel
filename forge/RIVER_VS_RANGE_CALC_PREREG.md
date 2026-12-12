# River vs the live range calc: whose forecast of today's London range is better at 00:00?

Owner go 2026-12-12 ("Yes and then other things you suggest too"). Registered before any run.

## Why
The Multiverse river beat its own clock on the rest-of-day range (Q4 VALIDATED, +6.4%). That benchmark is weak: the clock is
the same library with equal weights. The desk's real range forecast is the live export ladder calc (QLIKE-fitted, on the site
for every market). If the river cannot beat that, its width adds nothing the desk does not already have.

## Forecasts compared (both point in time)
- **Calc:** `analysis/output/forecast_history/<SYM>.csv`, columns `pit_hl_p50`, `pit_hl_p75`, `pit_hl_p90`, rows with `oos = 1`
  only (the walk-forward fold spec trained before that session). In % of the session open.
- **River:** the Multiverse cloud at k = 0 (London 00:00, nothing traded yet), library days strictly before the session, the
  live kernel (no calendar library changes; the laptop library as built 2026-12-12). Its weighted 50/75/90% quantiles of the
  session range in σ_pt units, converted to % of open as `q · σ_pt · 100`.
- **Secondary benchmark:** ladder-v2 `HARCJ` (`analysis/output/ladder-v2-<sym>/test_C.parquet`, `HARCJ_hl_50/75/90`) on the
  markets where it exists. Reported, not gated.

## Outcome and score
- **Realised:** `r_hl` from the forecast-history file (London 00:00–22:00 high minus low, % of open, from M1).
  Check: the library's own realised range × σ_pt × 100 must agree with `r_hl` (median absolute gap < 2% of `r_hl`), else stop.
- **Loss:** mean pinball loss over the three quantiles (0.50, 0.75, 0.90).
- **Skill** per market = 1 − loss(river) / loss(calc). Headline = equal-weight mean over markets.
- **CI:** date-block bootstrap (blocks of 20 sessions, B = 2000, seed 20261212), resampling dates jointly across markets.
- **Sample:** sessions 2023-01-02 to 2026-08-21 present in both (inner join per market). Halves: to 2024-10-31 and after.
- Markets: the 34 with both a library and a forecast-history file.

## Verdicts
- **VALIDATED (river better):** headline CI lower bound > 0 and both halves > 0.
- **Calc better:** headline CI upper bound < 0. That is a clean answer too: keep the calc as the desk width, the river as
  a visual only.
- **NULL (tie):** otherwise.
- Also reported, not gated: per market skill, the 90% coverage of each (share of days `r_hl` ≤ p90), and a 50/50 blend of the
  two quantile sets (looked at after; CONTEXT only).

## Bug audit before any null
Units (σ log vs % open), date alignment (London date both sides; one known session checked by hand), point in time (river
library index strictly before the date; calc `oos = 1` only), NaN and dropped-row counts per market, and a control: the river
with clock weights must score worse than the kernel river (Q4 says so) or the run is wrong.

## Files
`scripts/river-vs-calc/run.py` → `analysis/output/river-vs-calc/results.json`; results appended here.

## RESULTS
(empty until run)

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

## RESULTS (run 2026-12-12, `analysis/output/river-vs-calc/results.json`)
**VALIDATED (river better than the live calc)**, with a caveat that changes what it means: the research HARCJ model beats both.

| | Skill | 95% CI |
|---|---|---|
| River vs live calc (34 markets, 32,026 sessions) | **+4.2%** | [+2.7, +6.0] |
| Halves (to 2024-10 / after) | +3.2% / +4.9% | |
| Markets where the river wins | 32 of 34 (losers AUDNZD −2.4%, NZDCAD −2.9%) | |
| Control: kernel river vs clock river | +3.4% | [+2.0, +4.9] |
| 50/50 blend vs calc (CONTEXT) | +3.8% | [+2.9, +4.7] |
| **River vs ladder-v2 HARCJ (33 markets, secondary)** | **−3.4%** | [−5.4, −1.7] |
| Live calc vs HARCJ | −7.9% | [−11.8, −5.0] |

- 90% coverage: river 0.881 to 0.915 by market, calc 0.890 to 0.931; both close to 90%.
- Bug audit clean: library realised range vs `r_hl` median gap 0.1% to 0.5% (units and dates line up); river library strictly
  before each date (asserted); calc `oos = 1` rows only; no NaN rows dropped inside the window; the kernel beats its own clock
  (the control). ladder-v2's realised `hl` equals `r_hl` exactly on joined dates (EURUSD, GOLD), so HARCJ is a like-for-like rival.
- US30's forecast file is named DOW.csv; the first run skipped it, the second (reported) run includes it via an alias. The
  first run's headline was +4.1% [+2.6, +5.8] on 33 markets.

**What it means.** The river is a better width than the one the desk shows today, on 32 of 34 markets, out of sample. It is
not the best width we have: the ladder-v2 HARCJ forecaster is better than both, by more than the river beats the calc. The
honest next step is not "use the river for width"; it is to ask why the live calc still trails HARCJ (that is the 7.9% gap),
and whether a river + HARCJ blend beats HARCJ (a new prereg; not looked at here).

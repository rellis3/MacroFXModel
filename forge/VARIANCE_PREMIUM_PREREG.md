# Variance premium: does "options price more movement than we forecast" predict index returns, and is it worth harvesting?

Owner 2026-12-12 ("Yeah do it, sounds interesting"; then "Either, in your hands"): run 2026-12-13.

## The idea in plain words
Options usually charge for more movement than actually happens. That gap is the **variance risk premium (VRP)**:
implied variance (VIX squared) minus the variance the market will really deliver. Two published uses:
1. **Direction from width.** Bollerslev, Tauchen and Zhou (2009) found that a high VRP predicts higher S&P returns over the next
   one to three months (investors pay up for insurance when scared; the market then pays them back). Their data ended in 2007,
   so **2008 to 2026 is out of sample for the published claim**: a clean replication.
2. **Selling the premium.** A short-variance position earns implied minus realised. The common version always sells. The
   question for us: does knowing *when* the premium is fat (implied well above our forecast) make it a better trade?

Our part is the forecast of the variance to come. We have shown that we forecast realised range well (Multiverse Q4, river vs
calc, ladder-v2 HARCJ). This study asks whether that skill turns into returns.

## Data (all point in time)
- **Implied:** FRED VIXCLS (S&P, 1990 on), VXNCLS (Nasdaq 100, 2001 on), GVZCLS (gold, 2008 on). Daily close. Fetched from
  FRED's public CSV (the core holds only the last 90 days; noted, not a core bypass).
- **Prices:** S&P 500 and Nasdaq 100 daily closes (Yahoo ^GSPC, ^NDX) for the long sample; our M1 (SPX500, NQ, GOLD CFDs,
  2016-01 to 2026-12-11) for intraday realised variance.
- **Realised variance to come**, RV(t, t+21): sum of squared daily log returns over the next 21 trading days (long sample), or
  of 5-minute returns including overnight (M1 sample), annualised to VIX units.
- **Forecast of RV**, made at day t from data up to t only: HAR on log RV (daily, weekly, monthly lags; Corsi 2009), refit
  each month on an expanding window. M1 sample: HAR on 5-minute RV (our better measure).
- **VRP(t)** = VIX(t)² − forecast RV(t, t+21). The published simple version (VIX² − last month's RV) is reported alongside.

## Questions and pass marks (fixed now)
**Q1, primary: direction from width.** S&P, monthly sampling (last trading day), excess return over the next 3 months on
VRP(t). Score: out-of-sample R² against the historical-mean forecast (Campbell and Thompson 2008), recursive from 1996
(first 6 years train), headline on **2008-01 to 2026-11** (post-publication).
- **VALIDATED** if out-of-sample R² > 0 with its 95% block-bootstrap CI above 0, and the slope is positive in both halves
  (2008-2016, 2017-2026).
- **NULL** if the CI includes 0. **UNDERPOWERED** if the power check (below) says the sample cannot detect R² = 2%.
- Secondary (reported, Holm-corrected across 4): 1-month horizon; Nasdaq 100 with VXN; gold with GVZ; and the M1-forecast VRP
  (2016-2026) against the simple VRP over the same dates. The last is the question "does our better forecast sharpen it?"

**Q2: harvesting.** A variance-swap proxy P&L per month = VIX(t)² − realised RV(t, t+21), in variance points, per unit vega
notional. Arms: always short (the benchmark), short only when VRP(t) is above its trailing median, short scaled by VRP(t).
Cost: 1 vol point on the strike each trade.
- The conditional arms **beat always-short** if the Sharpe difference has a 95% CI above 0 *and* the worst month is no worse.
- Reported with crash months named (2008-10, 2020-03 and so on). This is a measure of the premium, not a tradable book:
  variance swaps are not available to us. A tradable version (VIX futures or straddles) is a separate prereg.

## Power check before anything else
Monthly data overlapping at 3 months leaves about 75 independent quarters post-2008. Simulate the regression at the published
effect (in-sample R² about 7% at 3 months) and at 2%: if power at 2% is below 50%, Q1 is reported as UNDERPOWERED whatever it
shows.

## Bug audit before any null
Alignment (VIX at t's close, returns from t's close forward); no future data in the HAR fit (refit uses data to t only); VIX
units (annualised percent; VIX² / 12 for a month); a placebo (shuffle VRP across months: R² must be ≤ 0); and reproduce the
published in-sample slope sign on 1990-2007 as a control.

## What each answer changes
- Q1 VALIDATED: a slow direction input (1-3 months) for the indices that is not a 50/50 macro call; it would go to the macro
  outlook (L4) as a validated 20-day rule, with its hit rate.
- Q1 NULL: the premium does not tell direction any more; we stop there and say so.
- Q2 conditional beats always-short: brief a tradable version. Otherwise: the premium is real but timing it adds nothing.

## Files
`scripts/variance-premium/run.py` → `analysis/output/variance-premium/results.json`; results appended here.

## RESULTS (run 2026-12-13, `analysis/output/variance-premium/results.json`)
**Q1 UNDERPOWERED. Q2 NULL (timing adds nothing over always-short).**

**Power check (ran first, as registered).** With month-end sampling from 2008 (224 months, about 75 independent quarters), the
registered test detects an out-of-sample R² of 2% only **9%** of the time, and the paper's own in-sample 7% only **37%** of the
time. So Q1 could not have given a verdict either way; the estimate below is for the record.

| Q1: 3-month S&P excess return on VRP, recursive OOS, 2008-01 to 2026-11 | |
|---|---|
| OOS R² vs the historical mean | **+4.3%** [−9.7%, +14.7%] |
| Slope by half (2008-16 / 2017-26) | +1.40 / +0.62 (both positive) |
| Simple VRP (VIX² − last month's RV) instead of the HAR forecast | reported in results.json (`Q1_simple_vrp`) |
| Secondaries (Holm across 3, all p = 1.0) | S&P 1-month +1.4% [−5.4, +7.6]; Nasdaq 3-month −4.1% [−16.1, +2.5]; gold 3-month +0.1% [−2.7, +1.7] |

- Right sign and the paper's order of magnitude, with an interval exactly as wide as the power check said it would be. Not evidence.
- Audit: 1990-2007 control reproduces the published positive slope (1.03 simple, 1.15 HAR); shuffled-VRP placebo mean OOS R²
  −0.4%; HAR forecast vs realised log-correlation 0.72, median realised/forecast 0.83 (the forecast runs a little high, which
  makes the measured premium conservative). Point in time: HAR refit monthly on windows closed by the fit date; returns from
  the month-end close forward; T-bill excess.
- **Our M1 forecast vs the simple VRP (descriptive, 92 months 2019-26, in-sample correlations with the 3-month return):** M1-HAR VRP
  +0.28, daily-HAR VRP +0.19, simple VRP −0.19. The better the variance forecast, the cleaner the premium looks. 92 months cannot
  test it; it is the one thread here worth a longer sample, which only time gives.

| Q2: short variance, monthly, 2008-2026 (226 months), variance points per unit vega | Always | Above-median VRP | Scaled |
|---|---|---|---|
| Sharpe | 0.11 | 0.20 | 0.17 |
| Mean / month | +22 | +33 | +55 |
| Worst month | −7,408 (Feb 2020) | −7,408 | −14,816 |
| Sharpe difference vs always, 95% CI | | +0.09 [−0.26, +0.74] | +0.07 [−0.35, +1.04] |

- Since 1994 (394 months) always-short Sharpe 0.35; timing arms 0.42 and 0.40, again not separable from it.
- Crash months: Feb 2020, Sep 2008, Aug 2008, Oct 2008, Mar 2025. The premium is real on average and is paid for in a handful
  of months; neither timing rule avoided them (both were short going into Feb 2020).

**What it means.** The variance premium does not give us a direction call we can stand behind: the horizon is too long for the
data to ever decide it at our bar, so it does not enter the macro outlook. Harvesting the premium is a known trade whose return
is a crash-insurance fee; our forecast did not show a way to time it. Neither result is reopened without a materially longer
sample or a different (shorter-horizon, higher-frequency) design under a new prereg.

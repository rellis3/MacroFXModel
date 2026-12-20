# noise-area-nq-oot — does noise-area momentum V3 on Nasdaq hold on 11 years it has never seen (2005-2015)?

**Pre-registered 2026-12-20, before any outcome on 2005-2015 was computed.** Read so far: the banked
`noise-area-momentum` and `validation-noise-area-nq` results (2015-12-28 → 2026-08-21) and `prop-all-systems`. On the new
window only a data-coverage check was run (days with ≥ 200 cash-session bars per year, median quoted spread per year:
§3); no strategy, return or signal was computed on it.

| | |
|---|---|
| ID / ledger id | `noise-area-nq-oot` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `noise-area-nq-oot` |
| Owner go | 2026-12-20, "yes do it" (confirmation step named by `validation-noise-area-nq` and `prop-all-systems`) |
| Data | OANDA NAS100_USD M1 mid with bid/ask, `VolRangeForecaster/data/m1_long/nq_m1.parquet` (git-ignored, fetched 2026-12-14), cash session 09:30-16:00 New York. Built 2004-12 (warm-up) → scored **2005-01-03 → 2015-12-24** (the last full week before the banked window's first day 2015-12-28). No day of the banked window is scored |
| Seed | `20261220` |
| Uncertainty | ISO-week-clustered bootstrap of daily net returns, B = 2,000 (the banked study's `boot`); within-day permutation null, 200 draws (the banked study's `permute`) |
| Scripts / outputs | `scripts/noise-area-nq-oot/run.py` → `analysis/output/noise-area-nq-oot/` |
| Harness | the banked engine `scripts/noise-area-momentum/engine.py`, functions `features`, `run_variant`, `permute` imported unchanged; only the day-matrix builder is new (CFD-only source, same rules as `build_days`: ≥ 200 bars, last bar ≥ 220, in-session gaps carried, NaN after the last bar) |

## 1. The claim

`noise-area-momentum` V3 on NQ (current noise band + VWAP stop, entries at :00/:30 from 10:00 ET, flat at 16:00,
vol-targeted leverage min(4, 0.02 / σ14), lookback 14, band 1.0) has a positive net edge outside the window it was
built and chosen on. Banked in-sample (2015-12 → 2026-08): net Sharpe 1.15, 100th percentile of the permutation null;
deflated probability 0.92 at 91 trials (fails 0.95). Nothing in the rule is changed or re-tuned.

## 2. Why it is not already settled

Every number so far comes from one 10.7-year window that also chose the variant (best of 91 tries). The validation
checklist named an out-of-time test as the step that can move it. `market-stats-pd-break-oot` used the same OANDA file
for a different rule (prior-RTH break, NQ did not hold); it says nothing about this rule.

## 3. Definitions

- **Instrument**: the NAS100 CFD (the instrument FTMO trades), not NQ futures. Price level ≈ the NDX index, as NQ.
- **Volume** for VWAP: OANDA tick volume (the banked study used it on its 36 CFD-filled days). Deviation from futures
  volume, stated.
- **Data coverage (checked before registering):** 250-256 full days a year 2005-2015; median bars a day 373 (2005),
  388 (2006), 390 after. **OANDA history shows bid = ask for every bar before 2012** (median spread 0); 2012-13 median
  1.0 point, 2014-15 0.6 point.
- **Cost, primary (C1):** the banked rule, 0.725 index points a round trip (1 NQ tick each side + $4.50), applied as
  points on the day's unadjusted open, unchanged. In 2005 that is ~4.7 bp a round trip against ~0.4 bp in 2025.
- **Cost, CFD (C2):** the day's median quoted cash-session spread (ask − bid) where it is > 0 (2012 on), else 1.0
  point (the 2012-13 median) — one full spread a round trip.
- **Daily net return** r_d = `run_variant(Z, F, "V3", cost, sized=True)["net"]`.
- **Halves**: split at the median scored day.

## 4. Hypotheses and THE GATE (the banked study's P1 bar for one instrument, plus the checklist's cost check)

On the scored window, at cost C1:

- **VALIDATED** if **all**: (a) annualised net Sharpe above the 97.5th percentile of its own 200-draw permutation null;
  (b) week-bootstrap 95% CI of mean r_d above 0; (c) net Sharpe > 0 in both halves; (d) at 2× C1, the week-bootstrap
  95% CI lower bound of mean r_d > 0.
- **NULL** if the bootstrap 95% upper bound of annualised net Sharpe is **below 0.58** (half the banked 1.15).
- **UNDERPOWERED** otherwise.

**Printed beside it, not gated:** the same four numbers at C2 (the CFD question: does it pay at OANDA's spread), net
Sharpe by year, long vs short, the V2 1× cell (the banked P1 primary) for comparison, and 2008 alone (the market-stats
OOT found 2008 carried a third of its total). If C1 passes and C2 fails, the system has an edge that the CFD spread
eats: that would be said in those words.

**What each verdict means for the owner's prop decision:** VALIDATED at C1 and C2 → a challenge is a bet on the
system (still "best of 91 tries", and on 2026 FTMO spreads, which are not measured here). VALIDATED at C1 only → edge
out of time, but not at CFD cost: no challenge on the CFD. NULL or UNDERPOWERED → no system we have is a funded-account
edge; any challenge is a bet on the firm rules.

### 4a. Prop re-run (descriptive, after the gate)

`validation-noise-area-nq` check 7 found drawdowns cluster at year scale (real max DD 30.3% at the 97.8th pct of i.i.d.
shuffles), so `prop-all-systems`' 5-day blocks overstate the funded rate. Re-run the FTMO 2-step and Goat sims
(`scripts/prop-all-systems/propsim.py`, unchanged rules and fees) with **block 250 days** on (i) the banked window's
daily series and (ii) the OOT series at C2, each vs its zero-edge twin, sizes 0.25 / 0.5 / 1%. Described only; it
changes no verdict.

## 5. Power

Banked per-day Sharpe 0.0727 (skew 2.7, kurtosis 24.7). On ~2,750 scored days the SE of the per-day Sharpe is
≈ √((1 − skew·SR + (kurt − 1)/4·SR²)/T) ≈ 0.0174, so the MDE (80% power, 2.5% one-sided) is ≈ 0.049 a day = **0.77
annualised**. Powered to see the banked 1.15 if it held; a true Sharpe near the deflated expectation (below 0.77) would
most likely come out UNDERPOWERED, not NULL.

## 6. Multiplicity

One primary cell (V3, C1). Everything else is printed, not gated. This is a confirmation of a single pre-chosen rule.

## 7. What this does NOT test

2026 FTMO spreads and fills; the NQ futures contract before 2015; any re-tuned variant; ES or other indices.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - the scored window 2005-2015 is wholly before the 2026-08-21 lockbox cut; the data file
itself runs to 2026-12 but no day after 2015-12-24 is scored.

## 8. What each verdict changes

See §4. Nothing goes live on any verdict; a challenge purchase stays the owner's call.

## Amendments

## RESULTS

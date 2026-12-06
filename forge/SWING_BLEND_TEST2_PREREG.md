# swing-blend-test2 — Test 2 of the owner's 7-engine design: does a walk-forward weighted blend of the engines forecast pair direction at 5/10/20/40 sessions, and does it beat each engine alone, momentum alone, macro alone and an equal-weight blend?

**Pre-registered 2026-12-06, before any blend was fitted or scored.** Inputs and their single-engine results are known
(`plans/SWING_ENGINE_EVIDENCE_MAP.md`); the blend's weights are learned walk-forward only.

| | |
|---|---|
| ID / ledger id | `swing-blend-test2` (cells `swing-blend-test2-h<h>`, comparisons `swing-blend-test2-vs-<baseline>`) |
| Branch | `ccr-3797e99a-x2xnyh` |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-blend-test2` |
| Data | 15-pair London-midnight panel 2004-01 → 2026-08-21 (`LOCK=2026-08-21 DUMP_ROWS=...`, prices from 2004, 2y yields from 2005); daily drivers from 2003 (HYG from 2007-04); CFTC TFF leveraged-fund positions (publicreporting.cftc.gov `gpe5-46if`) for EUR, GBP, JPY, AUD, CAD and the USD index from 2006-06 |
| Scored window | Walk-forward predictions for entries 2010-01-01 → outcome end <= 2026-08-22 (lockbox) |
| Seed | `20261206` |
| Uncertainty | Date-clustered moving-block bootstrap on per-day means, block = max(20, h), B = 2000 |
| Scripts / outputs | `scripts/swing-blend-test2/` → `analysis/output/swing-blend-test2/` |

## 1. The claim

The owner's design: seven engines, combined with walk-forward weights, shrinkage and correlation handling, into a
calibrated probability; enter at 45/55 bands. Test 1 found few single pieces. Test 2 asks whether the combination
does what single engines don't.

## 2. Features (pair value = base minus quote; known at 00:00 London on D; z = value / the pair's trailing 250-row sd, >= 60 rows, current row excluded; levels marked * are demeaned by the trailing 250-row mean first; clipped at ±3; missing = 0)

- **E1 macro:** F1, F5, S63 (2y gap 1/5/63-day change); REAL_d5, REAL20 (DFII10 5/20-obs change); BE_d5 (T10YIE).
- **E2 carry & momentum:** L (2y gap level); MOM21, MOM63, MOM252, MOM12_1.
- **E3 positioning:** COT* (leveraged funds (long − short) / open interest per currency; USD from the USD index
  contract), COT4 (4-report change). A report dated Tuesday T is used from D >= T + 4 days.
- **E5/E6 regime & cross-asset:** VIXL*, VIX_d5, VIX20, SPX_d5, SPX20, HY_d5, HY20, OIL_d5, OIL20, DXY_d5, DXY20,
  NETLIQ20, each × the exposure vectors of `daily-driver-horizon-map`; lags as there (Yahoo D−1, FRED D−2, H.4.1 Friday).
- Engines 4 (structure) and 7 (asset-specific) have no daily inputs here: not in the blend (stated).

## 3. Models (pooled over the 15 pairs, no intercept so a pair's quoting direction carries no bias)

- **ENS (primary):** L2 logistic regression of 1[R_h > 0] on all 25 features, C = 0.05 fixed in advance (no tuning).
- **EQ (equal weight):** each feature signed by its training-window correlation with R_h; score = mean of signed z;
  P = logistic(b·score), b fit on the training window.
- **MACRO alone:** ENS on E1 + L. **MOM alone:** ENS on MOM21/63/252/12_1. **Family alone** (E1, E2, E3, E5/6):
  ENS on that family (descriptive).
- **B0:** P = 0.5. The old desk bias cannot be rebuilt here; its banked result is `bias-engine-backtest` (cited).
- **Walk-forward:** for each year Y = 2010 … 2026, train on entries D in [Y−5, Y) whose outcome ended before Y-01-01
  (rolling 5 years: recent conditions, per the owner); predict entries in Y. Every scored prediction is out of sample.

## 4. Outcomes and statistics, per h in {5, 10, 20, 40}

- R_h as in `macro-input-horizon-map` (sigma_D·sqrt(h) units).
- **Brier skill vs B0:** per-day mean of (0.25 − (P − y)²); BSS = that / 0.25. Paired difference vs each baseline
  the same way.
- **Trading:** sign(P − 0.5) when |P − 0.5| >= 0.05 (the owner's 45/55 band), per-day portfolio, cost 0.03/sqrt(h);
  random-sign placebo (500).
- **Calibration:** reliability by P bins (descriptive), and mean y in the 55%+ / 45%− bins.
- Sub-windows: halves 2010-17 / 2018-26, and 2023-26 (descriptive gates 4-5 below).

## 5. Gates

ENS at horizon h is **VALIDATED** if all hold:
1. Brier skill > 0 with day-block 95% CI low > 0, one-sided p passes Holm over the 4 horizons;
2. trading net >= +0.05 with CI low > 0, gross above the placebo 95th percentile;
3. both halves net > 0;
4. 2023-26 net > 0.

**"The combination improves"** (the owner's Test 2 question) at h: ENS Brier beats EQ, MACRO alone and MOM alone, each
paired CI low > 0. Reported per baseline.

Verdict words as usual: UNDERPOWERED if it fails and the MDE exceeds the bar (net 0.05; Brier skill 0.4%), NULL if
the CI rules out the bar.

## 6. Expectation and power

Expectation: about 0. `bias-learner` (a walk-forward regularised learner, same-day to +5) was a powered FX NULL;
`fx-factor-stack` monthly was UNDERPOWERED. 16.6 years of walk-forward predictions × 15 pairs: at h = 5 the Brier SE
is about 0.1-0.15% (powered for 0.4%); at h = 40 about 0.4% (borderline). Trading MDE about 0.03 (h 5) to 0.10 (h 40).

## 7. Not tested

Indices and gold; CHF, NZD; intraday monitoring (Test 3, next); calibration recalibration layers; hyperparameter tuning.

## 8. What each verdict changes

- **VALIDATED at some h, and it beats the baselines:** the blend becomes the swing engine's Clock A (shadow), with
  that h as the thesis horizon; Test 3 runs on its entries.
- **Not:** the swing engine keeps single validated pieces as context; Test 3 runs on the plain midnight bias instead.

## Amendments

(none)

## RESULTS — run 2026-12-06

See `analysis/output/swing-blend-test2/RESULTS.md`. The blend fails at every horizon: Brier skill significantly negative
(overconfident), worse than equal-weight, macro-alone and momentum-alone (all paired CIs < 0); trading about 0. 2010-17
loses, 2018-26 wins. h5 NULL, h10-40 UNDERPOWERED on the trading bar.

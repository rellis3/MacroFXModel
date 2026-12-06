# cross-asset-swing-test — Tests 1 and 2 of the owner's 7-engine swing design for indices, metals, oil and copper (not FX)

**Pre-registered 2026-12-06, before any outcome was computed for these instruments with these inputs.** The owner's
brief (2026-12-05) covers FX, indices, gold, silver, WTI and copper; the FX tests are banked
(`plans/SWING_ENGINE_EVIDENCE_MAP.md`). This is the rest.

| | |
|---|---|
| ID / ledger id | `cross-asset-swing-test` (Test 1 cells `cross-asset-swing-test-<class>-<input>-h<h>`; Test 2 `cross-asset-swing-test-blend-<class>-h<h>`) |
| Branch | `ccr-3797e99a-x2xnyh` |
| Register row | `plans/RESEARCH_REGISTER.md` → `cross-asset-swing-test` |
| Instruments / classes | **IDX:** ES, NQ, YM, RTY (from 2017-07), Nikkei (NIY, CME yen). **METAL:** GC, SI. **COMM:** CL, HG. Yahoo continuous front-month futures daily bars, 2004 → |
| Entry price | The futures daily open = the 23:00 London evening open (checked: median 0.7-6.6 bp from the first evening hourly bar on ES/GC/CL, 43 bp on NIY). This is the nearest history to a London-midnight entry. DAX and FTSE have no futures history here (cash opens 08:00): NOT tested, stated |
| Drivers | As `daily-driver-horizon-map` and `swing-blend-test2` (Yahoo ^VIX, ^GSPC, HYG, CL=F, DX-Y.NYB; FRED DFII10, T10YIE, WALCL, WTREGEN, RRPONTSYD; lags D−1 / D−2 / H.4.1 Friday); US 2y from `js/yield2y.js` sources (FRED DGS2 path as in y2.json); CFTC positioning: TFF leveraged funds for ES 13874A, NQ 209742, YM 124603, RTY 239742, NIY 240743; disaggregated managed money for GC 088691, SI 084691, CL 067651, HG 085692; report dated T used from T + 4 days |
| Scored window | Walk-forward predictions for entries 2008-01-01 → outcome end <= 2026-08-22 (lockbox). Includes 2008 out of sample |
| Seed | `20261206` |
| Uncertainty | Date-clustered moving-block bootstrap on per-day class portfolios, block = max(20, h), B = 2000; random-sign placebo 500 |
| Scripts / outputs | `scripts/cross-asset-swing-test/` → `analysis/output/cross-asset-swing-test/` |

## 1. The claim

Does any engine input (Test 1), or a walk-forward blend of them (Test 2), call the direction of indices, metals or
oil/copper 5, 10, 20 or 40 sessions from the evening open, beyond each instrument's own drift, after costs?

## 2. Definitions, fixed in advance

- **Outcome:** R_h = ln(o[t+h]/o[t]) / (sigma_t·sqrt(h)), sigma_t = sd of the 20 daily open-to-open log returns
  ending at t. **Drift removed:** R_h minus the instrument's mean R_h over that year's training window (this also
  absorbs the average futures roll gap). Any outcome window containing a non-positive price (CL April 2020) or a move
  above 8 sigma_20 (bad print or roll gap) is dropped. Cost 0.03 sigma round trip (0.03/sqrt(h)).
- **Inputs (same value for every instrument in a class unless own-price or own-COT; z = value / trailing 250-row sd
  of that instrument's series, >= 60 rows; * = demeaned by the trailing 250-row mean first; clip ±3):**
  - E1 macro/rates: US2Y_d5, US2Y_63 (US 2y change); REAL_d5, REAL20; BE_d5.
  - E2 momentum: MOM21, MOM63, MOM252, MOM12_1 (own price).
  - E3 positioning: COT* (net / OI), COT4 (4-report change), own contract.
  - E5/E6 regime & cross-asset: VIXL*, VIX20, HY_d5, HY20, SPX20, DXY_d5, DXY20, OIL20, NETLIQ20.
  - 20 inputs. Signs are not imposed: each is learned on the training window.
- **Walk-forward:** for each year Y = 2008 … 2026: training = entries in [Y−5, Y) (from 2005 at the start) whose
  outcome ended before Y-01-01; predictions for entries in Y.
- **Test 1 (each input alone):** on the training window, per class, pick side k in {+1, −1} and threshold q in
  {0, 1.0, 1.5} by the highest training net (>= 100 active days); trade k·sign(z) when |z| >= q in Y.
- **Test 2 (blend):** per class, L2 logistic of 1[R_h > 0] on all 20 inputs, C = 0.05, no intercept (drift removed
  already). **ENS-S** (shrunk, declared now because `swing-blend-test2` was overconfident): P_s = 0.5 + 0.5·(P − 0.5).
  Trade sign(P − 0.5) when |P_s − 0.5| >= 0.05. Baselines: equal-weight (EQ, as `swing-blend-test2`), MOM alone,
  B0 = 0.5.
- **Class portfolio:** per day, mean over the class's active calls; scored on the per-day series.

## 3. Gates

- **Test 1 cell VALIDATED:** net >= +0.05, CI low > 0, gross > placebo 95th pct, net > 0 in both 2008-16 and 2017-26,
  and passes Holm over that class's 80 cells (20 inputs × 4 horizons). Other verdicts as usual (CONTEXT if all but
  Holm with CI low > 0).
- **Test 2 VALIDATED (per class, h):** ENS-S Brier skill CI low > 0 (Holm over 12 = 3 classes × 4 h), trading net >=
  +0.05 with CI low > 0 and above placebo, both halves > 0. "Combination improves": ENS-S Brier beats EQ and MOM alone,
  paired CI low > 0.
- 2023-26 reported for every cell (descriptive).

## 4. Expectation and power

Expectation: indices and metals have known weak 1-12 month time-series momentum in the literature (Moskowitz-Ooi-
Pedersen), and gold's link to real yields and the dollar is mostly same-day; after drift removal, most cells about 0.
18.6 years × 2-5 instruments: per-class SE roughly 0.02-0.03 at h 5, 0.05-0.08 at h 40 (MDE 0.06-0.22); h >= 20 cells
are mostly UNDERPOWERED by design.

## 5. Not tested

DAX, FTSE (no futures history), other Asia indices, Brent, platinum; intraday monitoring (Test 3); earnings,
inventories and China data (Engine 7: no daily point-in-time history here).

## 6. What each verdict changes

VALIDATED pieces become that class's swing inputs in shadow; the blend becomes the class's Clock A only if Test 2
passes. Otherwise the class keeps bias as context.

## Amendments

(none)

## RESULTS — run 2026-12-06

See `analysis/output/cross-asset-swing-test/RESULTS.md`. Test 1: 0 VALIDATED; indices nothing; 5 CONTEXT in metals and
oil/copper (dollar 20d → metals 20d against; breakevens 5d → oil/copper 20d with; 3-month 2y rise → oil/copper 20d
against; VIX/credit cells for metals flip side). Test 2: the blend fails in every class and horizon (Brier skill
negative even shrunk; does not beat equal weight or momentum).

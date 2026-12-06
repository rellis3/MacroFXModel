# swing-engine-gap-test — Test 1 gaps of the owner's 7-engine swing design: momentum, risk regime and 20-day cross-asset trends at 5/10/20/40 sessions from a London-midnight entry

**Pre-registered 2026-12-06, before any outcome was computed for these inputs at these horizons.** Gaps come from
`plans/SWING_ENGINE_EVIDENCE_MAP.md`; banked engine tests are not re-run.

| | |
|---|---|
| ID / ledger id | `swing-engine-gap-test` (cells `swing-engine-gap-test-<input>-h<h>`) |
| Branch | `ccr-3797e99a-x2xnyh` |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-engine-gap-test` |
| Data | Same 15-pair London-midnight panel and the same daily driver files as `daily-driver-horizon-map` (Yahoo HYG, ^VIX, ^GSPC, CL=F, DX-Y.NYB; FRED DFII10, WALCL, WTREGEN, RRPONTSYD), same lags (Yahoo D-1, FRED D-2, H.4.1 from the Friday) |
| Window (owner: recent years) | Fit (IS) 2020-01-01 → 2022-12-31 (outcome ends inside). Test (OOS) 2023-01-01 → outcome end <= 2026-08-22 (lockbox 2026-08-21), scored once |
| Seed | `20261206` |
| Uncertainty | Date-clustered moving-block bootstrap of the per-day portfolio, block = max(20, h), B = 2000 |
| Scripts / outputs | `scripts/swing-engine-gap-test/` → `analysis/output/swing-engine-gap-test/` |

## 1. The claim

The owner's Clock A (swing thesis) runs at 5, 10, 20 and 40 sessions. The engine families with no test at those
horizons on recent years are: Engine 2 momentum, Engine 5 risk regime, and Engine 6 cross-asset trends. Does any of
them call pair direction at those horizons from a midnight entry, after costs, beyond random sides and simple 20-day
momentum? Carry (Engine 2) is added only at 40 days, the one horizon it has not had.

## 2. Why it is not already settled

See the map. `slow-bias-clock` used 1/3/12m trend as a DAILY bias (NULL); `fx-factor-stack` ranked monthly (UNDERPOWERED);
`g10-2y-gap-momentum` saw 20-day price momentum reverse at 5/20d (descriptive). `daily-driver-horizon-map` stopped at 5
days with 1/5-day changes. Nothing tested vol-scaled 1/3/12-month and 12-1 momentum per pair, VIX regime, or 20-day
driver trends at 5-40 sessions.

## 3. Definitions, fixed in advance

- **Outcome:** R_h = ln(o[D+h]/o[D]) / (sigma_D·sqrt(h)), h in {5, 10, 20, 40}, as in `macro-input-horizon-map`.
- **Inputs (pair value, known at 00:00 London on D):**
  - Engine 2: **MOM21, MOM63, MOM252** = ln(o[D]/o[D−n]); **MOM12_1** = ln(o[D−21]/o[D−252]). **L** (2y gap level) at h = 40 only.
  - Engine 5: **VIXL** = VIX (last close <= D−1) minus the mean of its previous 250 closes; **VIX20** = 20-close change. Pair value = input × (e_base − e_quote) with the risk-off exposure of `daily-driver-horizon-map` (JPY +1, USD +0.5, EUR 0, GBP −0.5, CAD −0.5, AUD −1).
  - Engine 6: 20-observation change of **HY** (−ln HYG), **SPX** (−ln ^GSPC), **OIL** (ln CL=F), **DXY** (ln), **REAL** (DFII10), **NETLIQ**, each × its exposure from `daily-driver-horizon-map`.
- **Standardising, rule, choice on IS, portfolio, cost, momentum benchmark (sign of the prior 20-day move), placebo:**
  exactly as `daily-driver-horizon-map`: z = value / trailing 250-row sd (>= 60); trade k·sign(z) when |z| >= q;
  k in {+1, −1} and q in {0, 1.0, 1.5} picked on IS by highest IS net (>= 100 active IS days), frozen, applied once to
  OOS. Cost 0.03 sigma round trip = 0.03/sqrt(h).

## 4. Hypotheses, expectation first

- **Expectation:** MOM252/MOM12_1 continuation at 20-40d is the literature's prior (Moskowitz-Ooi-Pedersen; Menkhoff et
  al.), but repo evidence says FX trend weakened after 2016, so about 0 is likely. VIXL risk-off at 5-20d is plausible
  given the daily-driver CONTEXT cell. 20-day driver trends: about 0.
- **THE GATE** (all on OOS): net >= +0.05; CI low > 0; gross > placebo 95th pct; net > momentum benchmark at the same h
  (for MOM21 the benchmark is nearly itself: reported, gate still applied); IS net > 0. Plus Holm.
- **THE MIRROR:** placebo mean within ±0.01; the opposite k is reported for every cell.

## 5. Power

About 945 OOS days. Blocks of max(20, h) give about 47 blocks at h <= 20 and about 23 at h = 40. From the earlier maps,
SEs at q = 0 are about 0.02 (h 5), 0.03 (h 10), 0.045 (h 20) and 0.065 (h 40), so MDEs are about 0.06, 0.09, 0.13 and
0.18 against the 0.05 bar: **every cell at h >= 10 is UNDERPOWERED by design on 3.6 years**, and h = 5 is borderline.
Recent years were the owner's choice. A cell that passes all gates but Holm, or any VALIDATED cell, gets a 2005-19
confirm under its own prereg before the engine uses it.

## 6. Multiplicity

49 cells: 4 momentum + 2 regime + 6 cross-asset inputs × 4 horizons, plus L at 40d. Holm alpha 0.05 over the 49 OOS
one-sided bootstrap p-values. Per-year and per-pair splits are descriptive.

## 7. What this does NOT test

Engines 1, 3, 4 (banked; see the map), indices and gold, combinations (Test 2), monitoring (Test 3), intraday.

## 8. What each verdict changes

- **VALIDATED / CONTEXT:** a candidate input for Test 2's walk-forward blend at that horizon, after a 2005-19 confirm.
- **All NULL/UNDERPOWERED:** Test 2 is built only from the pieces already shown (F5 shock, COT state D, VIX risk-off,
  carry as context), and the map records these families as untested-at-power or null at swing horizons.

## Amendments

(none)

## RESULTS — run 2026-12-06

See `analysis/output/swing-engine-gap-test/RESULTS.md`.
- 1 VALIDATED (just): VIX 20-day rise → risk-on side, 40-session hold, OOS +0.177 [+0.038, +0.335], p 0.0010 vs Holm 0.00102; few separate episodes, 2023 negative. 2005-19 confirm required before use (§5).
- 2 CONTEXT: S&P 20-day fall → risk-on, 10 and 40 sessions. 46 UNDERPOWERED. Momentum (12m, 12-1) about 0; 1-month momentum reverses.

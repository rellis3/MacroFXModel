# commodity-rules-heldout — do the three CONTEXT commodity rules hold on platinum, Brent and natgas?

**Pre-registered 2026-12-06, before any outcome was computed on PL, BZ or NG.** Follow-up named in
`analysis/output/cross-asset-swing-test/RESULTS.md` ("candidates for a confirm on held-out data: platinum, Brent,
natgas, under their own prereg"). Owner's brief: `plans/SWING_ENGINE_BRIEF.md` (all assets).

| | |
|---|---|
| ID / ledger id | `commodity-rules-heldout` (cells `commodity-rules-heldout-<rule>`) |
| Branch | `ccr-3fcd63ad-cc43v9` |
| Register row | `plans/RESEARCH_REGISTER.md` → `commodity-rules-heldout` |
| Data | Yahoo continuous front-month futures PL=F, BZ=F, NG=F (held out) and GC, SI, CL, HG (fit only), daily open = 23:00 London evening open; drivers DX-Y.NYB, FRED T10YIE, US 2y (FRED DGS2 via y2.json) with `cross-asset-swing-test` lags. Entries 2005-01-01 → outcome end <= 2026-08-22 (lockbox) |
| Periods | **Fit (threshold only): 2020-01-01 → 2026-08-22 on the original markets. Confirm: held-out markets 2005-01-01 → 2019-12-31 (outcome end <= 2019-12-31).** Held-out 2020-26 reported, descriptive |
| Seed | `20261206` |
| Uncertainty | Moving-block bootstrap on the per-day portfolio, block = 20, B = 2000; random-sign placebo 500 |
| Scripts / outputs | `scripts/swing-monitor-test3/heldout.py` → `analysis/output/commodity-rules-heldout/` |

## 1. The claim

Three rules, sides frozen from `cross-asset-swing-test` (majority side picked by its walk-forward):

| Rule | Input (as `cross-asset-swing-test`) | Side | Hold | Fit markets | Held-out markets |
|---|---|---|---|---|---|
| R1 `dollar-metals` | DXY20: 20-day change in log DXY, lag 1 | against | 20 sessions | GC, SI | PL |
| R2 `breakevens-energy` | BE_d5: 5-day change in T10YIE, lag 2 | with | 20 | CL, HG | BZ, NG |
| R3 `rates3m-energy` | US2Y_63: 63-obs change in US 2y, lag 2 | against | 20 | CL, HG | BZ, NG |

Does each rule earn after costs on markets it was never fitted on, in years before the fit?

## 2. Why not settled

The three are CONTEXT (CI above 0, both halves positive, fail Holm over 80) on GC/SI/CL/HG with a walk-forward that
chose the side each year. A held-out market with a frozen side is the next step; nothing has scored PL, BZ or NG.

## 3. Definitions

- Outcome, drift removal, cost, bad-print screen, z: exactly `scripts/cross-asset-swing-test/run.py`. R_h =
  ln(o[t+20]/o[t])/(sigma_t·sqrt(20)); drift removed = minus the instrument's mean R over the 5 years before the entry
  year (outcomes ended before 1 January); windows with a non-positive price or a > 8 sigma_20 move dropped; cost
  0.03/sqrt(20). Daily overlapping entries; per-day portfolio = mean over active calls; scored on the per-day series.
- **Threshold q** in {0, 1.0, 1.5}: per rule, the highest net on the fit markets over 2020-26 (>= 100 active days).
  Frozen before the held-out score is read.
- **Primary cell per rule:** held-out markets pooled (R1: PL; R2, R3: BZ + NG), 2005-19.

## 4. Gates (per rule, on the confirm sample)

VALIDATED: net >= +0.05; CI low > 0; gross > placebo 95th percentile; net > 0 in 2005-11 and 2012-19; Holm over the
3 rules. CONTEXT: CI low > 0 and both halves > 0 but misses Holm or the bar. UNDERPOWERED: MDE (2.8 SE) > 0.05 and
not the above. NULL otherwise. Per market (BZ, NG separately), held-out 2020-26, and the original markets 2005-19 are
descriptive.

## 5. Power

20-session overlapping outcomes, one to two markets, 15 years: SE about 0.04-0.06, MDE 0.11-0.17 against a 0.05 bar.
**Likely UNDERPOWERED by design**; a CI above 0 would still be informative. Brent on Yahoo starts 2007 (fewer years).
Natgas front-month rolls are large: the 8-sigma screen removes the worst roll gaps; stated.

## 6. Not tested

Spot vs futures basis, inventories, OPEC, weather (Engine 7). Silver/copper as held-out (they were fit markets).

## 7. What each verdict changes

VALIDATED: the rule becomes a shadow swing input for its class (with Test 3's exit choice). CONTEXT/UNDERPOWERED: kept
as context. NULL: dropped from the swing engine.

## Amendments

(none)

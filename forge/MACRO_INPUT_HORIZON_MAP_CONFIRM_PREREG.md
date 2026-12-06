# macro-input-horizon-map-confirm: do the frozen yield-shock and carry rules hold on 2005-2015, data no test has used?

**Pre-registered 2026-12-06, before any 2005-2015 outcome was computed.**

| | |
|---|---|
| ID / ledger id | `macro-input-horizon-map-confirm` (cells `-F5-h3`, `-L-h10`, `-L-h20`) |
| Branch | `ccr-3797e99a-x2xnyh` |
| Register row | `plans/RESEARCH_REGISTER.md` → `macro-input-horizon-map-confirm` |
| Data | The same 15 pairs and sources as `macro-input-horizon-map`, extended back: Yahoo London-midnight FX from 2004; 2y yields from 2005 (FRED, ECB, BoE GLC archive, MoF, BoC Valet, RBA F2 historical). Scored window: calls dated 2005-07-01 to 2015-12-31, with outcomes ending by 2015-12-31. This window was never used by either earlier study (they start in 2016) |
| Seed | `20261206` |
| Uncertainty | Moving-block bootstrap on the per-day portfolio, block max(20, h), B = 2000. 500 random-sign placebo draws |
| Scripts / outputs | `scripts/macro-input-horizon-map/confirm.py` → `analysis/output/macro-input-horizon-map-confirm/` |

## 1. The claim
The two candidates from `macro-input-horizon-map` hold on an independent decade, with every setting frozen:
- **F5-h3:** trade the side of an extreme 5-day change in the 2y yield gap (|z| >= 1.5), hold 3 days.
- **L-h10, L-h20:** trade the carry side (2y gap level, |z| >= 1.0), hold 10 or 20 days.

## 2. Why it is not settled
On 2023-26, F5-h3 passed all five gates but failed Holm over 30 cells (p 0.011). L was underpowered. This study tests
the same rules, unchanged, on 2005-15.

## 3. Definitions (frozen; identical to `macro-input-horizon-map` §3)
- Thresholds q and horizons h are as above. Nothing is refitted.
- z = input / sd of the pair's previous 250 rows (>= 60).
- Outcome R_h = ln(o[D+h] / o[D]) / (sigma_20 * sqrt(h)).
- Cost 0.03 sigma per round trip = 0.03 / sqrt(h) in R_h units.
- Per-day portfolio = mean over that day's active calls.
- The shared panel is built by `scripts/midnight-daily-bias-backfill/run.mjs` with `LOCK`, the last call date, set to
  2015-12-31 for this run.

## 4. Hypotheses and gates
- **Expectation:** F5-h3 weaker than on 2023-26 (winner's curse); carry positive pre-2008 and hurt in 2008.
- **Gates per cell:**
  1. net per trade > 0, with the bootstrap 95% CI lower bound > 0;
  2. gross above the random-sign placebo's 95th percentile;
  3. net > 0 in both halves (2005-07 to 2010-12 and 2011-01 to 2015-12).
- **VALIDATED** = all three gates, after Holm. F5-h3 is the primary test at alpha 0.05. L-h10 and L-h20 share Holm
  over 2.
- F5-h3 is then validated on two independent samples (2023-26 all gates; 2005-15 all gates). It remains research-only
  until |t| >= 3 or a forward record.

## 5. Power
About 2,600 scored days. The 2023-26 F5-h3 CI half-width was 0.115 on 945 days, so here SE ≈ 0.036 and MDE ≈ 0.10.
The 2023-26 estimate, +0.131, is detectable; an edge of 0.05 is not. A miss with the CI still including +0.05 is
UNDERPOWERED. The carry cells have a larger SE (overlap): MDE about 0.15-0.2.

## 6. Multiplicity
Three cells: F5-h3 is primary (alpha 0.05), L-h10 and L-h20 are Holm over 2. Per-pair and per-year splits are
descriptive only.

## 7. What this does NOT test
Bid/ask fills, CHF and NZD, intraday entry timing, other thresholds or horizons.

## 8. What each verdict changes
- **F5-h3 VALIDATED:** it becomes the first fast trigger of the swing bias (shadow), with a 3-day hold.
- **Not validated:** the 2023-26 result is treated as chance. The fast layer stays without a direction weight.
- **Carry VALIDATED at 10-20 days:** it becomes the slow side's weight in place of the 63-day rate trend.

## Amendments
### A1: 2026-12-06, PRE-RESULTS (data screen)
The pre-2016 Yahoo prices hold bad prints. The triangle check max is 1,454 bp, AUDCAD shows a −189 sigma day on
2004-10-04, and the EURUSD and USDJPY 8+ sigma days fall on the 8th of four months in 2008. 10 pair-days in 2004-2015
move more than 8 sigma_20.

Primary run: drop any call whose outcome window (D to D+h) contains a pair-day with a move > 8 sigma_20. The unscreened
run is reported beside it and must not change the verdict's sign. No 2005-2015 outcome of these cells had been
computed. (The shared-panel build printed the backfill's rules for windows from 2016 on only, so it scored nothing in
2005-15.)

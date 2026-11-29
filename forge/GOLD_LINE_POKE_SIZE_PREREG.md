# gold-line-poke-size: does the poke size change the gold line system, on tick fills?

**Pre-registered 2026-11-29, before any poke size other than the PDF's 10% has been simulated on tick fills.**

| | |
|---|---|
| ID / ledger id | `gold-line-poke-size` |
| Branch | `jvphone` (pushed to main) |
| Register row | `plans/RESEARCH_REGISTER.md` → `gold-line-poke-size` |
| Source | Jordan to Ken (chat the owner pasted, 2026-11-27): "I think you need to set a value for the poke… don't over fit… IS and OOS too… I would try poke as a % of stop size too." Our system fixed the poke at 10% of the stop (from the ForecastBandFade.cs PDF) and never tested it (review 2026-11-29) |
| Base (unchanged, never overwritten) | `gold-line-tick-check` tick engine: Jordan's 8 shadow lines (HL up/down, Close+, Close−, P75/P90); Jordan's gold entry (poke arms a stop order at the line, fill on the retest, cancel 1.2× stop beyond the line, chase); target VWAP ± 0.5σ_v fixed at the fill; rolling-MAE stop (3 months per line, 5-tick floor); BE off; costs $0.10 in, $0.10 out on non-target exits, $0.12 commission; flat 22:00 London. Fills from the Dukascopy XAUUSD spot tick path mapped onto each GC minute (no intrabar lookahead). VWAP filter off |
| Layer | **Poke size only**: how far past the line price must trade before the order is armed. Nothing else changes. Cancel stays 1.2× stop beyond the line, measured from the line |
| Data | GC futures M1 (NT8) + Dukascopy XAUUSD ticks. IS 2021–2022, OOS 2023 → 2026-08-21. Lockbox untouched |
| Seed | `20261129` |
| Uncertainty | 63-session block bootstrap, B = 2000, 90% CI; differences by day blocks |
| Scripts / outputs | `scripts/gold-line-poke-size/` → `analysis/output/gold-line-poke-size/` |
| Live impact | None |

## 1. Arms (10, fixed now)

- **% of the line's stop:** 5%, **10% (base, the PDF)**, 20%, 35%, 50%.
- **Fixed dollars** (median stop is about $3): $0.30, $0.60, $1.00, $1.50, $2.50. Where the poke is beyond the cancel
  distance (1.2× stop), that line can't trade that day; counted, not dropped silently.

## 2. Selection and test (no in-sample search on OOS)

1. **Pick on IS only:** the arm with the highest IS (2021–22) mean net R a trade, among arms with ≥ 150 IS trades.
2. **Judge that one arm on OOS** (2023 → 2026-08-21):
   - G1: OOS mean net R > 0 with the 90% CI lower bound > 0;
   - G2: OOS better than the base (10%) by a day-block bootstrap of the difference, CI lower bound > 0;
   - G3: OOS total R without the best 1% of trades > 0.
3. If the IS pick is the base itself, the poke question answers "keep 10%" and the base's own OOS is reported against
   G1 and G3.

**Verdict ceiling: UNDERPOWERED.** The OOS years have been looked at many times for this system, and the ticks are a
spot proxy for GC. All of G1–G3 pass → UNDERPOWERED (confirm on GC ticks and the lockbox). Any fail → NULL.

## 3. Tick coverage

A different poke can move trades into hours not yet downloaded. The run lists every trade whose arm, fill or exit
minute lacks ticks, fetches those hours and re-runs until coverage is ≥ 97% for every arm. The coverage of each arm
is reported.

## 4. Descriptive (not judged)

Every arm's IS and OOS mean, total, total without the best 1%, trade count, cancel count, stop-out share; by year
for the pick; same-minute vs later fills; the same picks with the VWAP 2σ filter on.

## Amendments

(none)

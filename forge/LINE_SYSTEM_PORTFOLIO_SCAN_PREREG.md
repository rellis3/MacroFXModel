# line-system-portfolio-scan: on which futures does Jordan's 8-line system make money, and does a portfolio picked in-sample hold out of sample?

**Pre-registered 2026-12-09, before any outcome on the new markets was computed.**

| | |
|---|---|
| ID / ledger id | `line-system-portfolio-scan` |
| Branch | `ccr-2e7ffad7-k3ixh5` (PR #1804) |
| Register row | `plans/RESEARCH_REGISTER.md` → `line-system-portfolio-scan` |
| Owner go | 2026-12-09: "do the same analysis on indices like S&P 500, FTSE and Dow etc and other stronger FX to see if we can find a nice portfolio of assets which this analysis does work on. Jordan trades both CFD and futures. Think futures was where the analysis started." |
| Data | NT8 continuous unadjusted futures M1 (as `line-system-tick-3mkt`), Dukascopy tick paths inside each minute. Sessions 00:00–22:00 London. IS 2021-01-01 → 2022-12-31; OOS 2023-01-01 → 2026-12-02 |
| Markets | Seen before: GC, NQ, 6E. **New:** ES (SPX500), YM (US30), RTY (US2000), FDAX (DE30), 6B (GBPUSD), 6A (AUDUSD), 6N (NZDUSD), 6C (USDCAD), 6S (USDCHF), 6J (USDJPY). 13 in all. FTSE and EUR/JPY have no future in our data: they go to the CFD study (§7) |
| Seed | `20261209` |
| Uncertainty | 63-session block bootstrap over the OOS session calendar, B = 2000, 90% intervals; 20 same-year shuffled line sets per market and window |
| Scripts / outputs | `scripts/line-system-portfolio-scan/run.py` → `analysis/output/line-system-portfolio-scan/` |
| Harness | a wrapper around `scripts/line-system-tick-3mkt/run.py` arm `base` (as `line-edge-gold-vs-eur`), so the numbers compare with the banked line-system studies |
| Live impact | none |

## Run brief (plain English)

**What we test.** The same system we've tested on gold, NQ and EUR/USD (Jordan's 8 lines, arm-then-retest entry, VWAP ± 0.5σ_v
target, rolling median-MAE stop, tick fills, costs on) on ten more futures: four stock indices and six FX pairs. Then we
pick a portfolio using 2021–22 only, and check whether that portfolio makes money in 2023–26.

**Why.** Gold leans positive, NQ is flat and EUR/USD loses. If the system works on a group of markets, the group is
the product. If it only works on gold, that's chance or a gold-only effect.

**Outcomes.** VALIDATED: the picked portfolio makes money in 2023–26 after costs, beats shuffled lines, and still holds
on the ten new markets alone. Otherwise NULL or UNDERPOWERED, with a per-market table either way.

## 1. The claim

- **H1.** The portfolio P_sel (rule in §3) has OOS mean net R per trade > 0.
- **H2.** The same, using only P_sel's new markets (the ten never run through this system).

Guess (labelled as a guess): most markets will be near zero before costs, as NQ is. Index costs in R are small and FX
futures costs are heavy (as 6E), so any positive cells are more likely in indices.

## 2. Why it's not already settled

`gold-line-target-stop` ran a different entry (OH/OL shadow lines, fixed-fraction stops) on 17 futures and was NULL.
Jordan's 8-line template with tick fills and rolling-MAE stops has only been run on GC, NQ and 6E
(`line-system-tick-3mkt`, `line-system-target-stop-pick`, `line-system-mae-pct-stop`, `line-edge-gold-vs-eur`).

## 3. Definitions, fixed in advance

- **System.** `line-system-tick-3mkt` arm `base` unchanged:
  - lines: HL projection up/down, Close+, Close−, at P75 and P90;
  - entry: `fill_any`;
  - target: tmode 1, VWAP ± 0.5σ_v;
  - stop: S2, the rolling median MAE per line;
  - floor 5 ticks, flat at 22:00 London.
- **Lines.** Our walk-forward shadow widths (`gold-rolling-mae-window/widths.py`), extended to 2026-12-02 with
  `line-system-tick-3mkt/extend_widths.py`. That script asserts that rows up to 2026-08-21 are unchanged.
- **Costs.**
  - Gold: (0.10, 0.10, 0.12) USD.
  - Every other market: 1 tick slippage in, 1 tick out and 1 tick commission.
  - The tick is the session's tick in spot terms. For 6C, 6S and 6J that is the futures tick × price², because those
    markets are inverted.
  - Gross R is also shown.
- **Ticks.** Dukascopy:
  - Indices: USA500IDXUSD, USA30IDXUSD, USSC2000IDXUSD, DEUIDXEUR. NQ uses USATECHIDXUSD.
  - FX spot pairs: GBPUSD, AUDUSD, NZDUSD, USDCAD, USDCHF, USDJPY, EURUSD; gold uses XAUUSD.
  - The engine prices inverted futures in spot terms, so the spot tick shape maps onto them directly.
- **Stop window (Jordan: "it will be different for each instrument").**
  - Each market runs with 1m, 2m and 3m windows.
  - The window is picked per market as the one with the highest IS (2021–22) net mean R. A tie goes to 2m.
- **Selection rule.** A market enters P_sel if its IS net mean R at the picked window is > 0 and IS n ≥ 30.
- **Portfolio statistic.**
  - Pool every OOS trade from the P_sel markets at their picked windows. Each trade risks 1R.
  - The statistic is the trade-weighted mean net R.
  - The bootstrap resamples blocks of the OOS session calendar, so all markets' trades on a date move together.
- **Fake portfolio.**
  - For shuffle k = 1..20, pool shuffle k's OOS trades from the same markets at the same windows.
  - Take the p95 of the 20 means.

## 4. Gates

For H1 (and the same for H2, on P_sel's new markets only):

| Gate | Test |
|---|---|
| G1 | 90% CI lower bound of the OOS mean net R > 0 |
| G2 | OOS total R > 0 without the best 1% of trades |
| G3 | OOS mean > the fake portfolio p95 |
| G4 | Both OOS halves (2023–24, 2025-01-01 → 2026-12-02) have mean > 0 |

- **VALIDATED:** H1 and H2 pass all four gates.
- **UNDERPOWERED:** H1 passes and H2 fails. GC, NQ and 6E OOS have been seen many times, so they can't carry a VALIDATED
  verdict alone. Also UNDERPOWERED if P_sel has fewer than 100 OOS trades.
- **NULL:** otherwise.
- **If P_sel is empty:** NULL, with the per-market table.

**Per market (descriptive):**
- OOS net and gross with a CI, mean cost in R, fake mean and p95, longs vs shorts, and results by year.
- One-sided bootstrap p for OOS net > 0, with BH at q = 0.10 over the 13 markets. This is descriptive only and does not
  change the verdict.

**Also reported:** the all-13 equal-weight portfolio (no selection), and the portfolio of markets with OOS > fake p95
(hindsight, labelled as such).

## 5. Bug audit before any verdict

- Coverage of tick minutes per market.
- Sessions skipped because the minute counts don't match.
- The cost in R per market against its tick and stop sizes.
- Inverted-market sanity: prices near spot, and the tick in spot terms.
- The GC, NQ and 6E numbers at their old windows must reproduce `line-edge-gold-vs-eur` Q exactly (same widths, same
  engine, same END).
- No session after 2026-12-02.

## 6. Multiplicity

- 13 markets × 3 windows are run, but only one window per market is used, and it is picked on IS.
- The portfolio verdict is a single test (H1, then H2).
- The per-market p-values go through BH and are descriptive only.

## 7. Next, not part of this run

- **CFD replication (Jordan trades CFDs too).** This will be registered as its own study before it runs. It covers:
  - P_sel's CFD twins, plus UK100 (FTSE) and EURJPY;
  - OANDA M1 mid, with VWAP weighted by OANDA tick volume;
  - CFD widths;
  - OANDA spread costs.

## Amendments

**A1 (2026-12-09, before any new-market outcome was computed).** Two faults were found while extending the widths.
- **IV leak.** `gold-rolling-mae-window/widths.py` patches the ladder module's `iv_series` in place, so when
  `extend_widths.py` builds several symbols in one process, each symbol after the first is built with the previous
  symbol's implied vol.
  - US2000 was built with VXD instead of RVX: median 27% off.
  - Fix: `extend_widths.py` (and `line-system-cfd-scan/widths_c.py`) now restore `iv_series` after each build. US2000
    was rebuilt alone, and its old rows now match the August file exactly.
  - Already-banked builds were checked against their own index and are clean: GC = GVZ, NQ = VXN, ES = VIX, YM = VXD,
    all exact. 6E's `iv` column holds a leaked series, but 6E's line calc doesn't use IV (no IV regressor; N7_ALL drops
    `iv`), so its widths and `line-edge-gold-vs-eur` stand.
- **FDAX has no lines on the futures track.** The calc's common sample is 0 sessions, and the original August
  `F_DE30.parquet` is empty too. One input needs bars FDAX doesn't trade. **DE30 is dropped from this futures scan**
  and moves to the CFD study. The scan has 12 markets: 3 seen, 9 new. BH runs over 12.
- Old rows of the other new builds differ from the pre-NT8-fix August files by a median 0.2–0.8%. That is data
  refreshes: the GC NT8 fix, and VIX.csv was refreshed on 2026-12-07. The new builds are the current standard, the same as
  `line-edge-gold-vs-eur`.

# Swing book: a decade of stress (Multiverse stress tool on the replayed v2 book)

**Verdict: CONTEXT.** This describes how widely the replayed history can vary. It is not evidence of edge. Run 2026-12-12 on the laptop.

## What was done
1. The v2 swing-book engine (`js/core/swingBook.js`, as it is now) was replayed night by night on free daily history (Yahoo, FRED, ECB, BoE, MoF, BoC, RBA) for 2010-19 and 2023-26 (`scripts/replay_trades.mjs`).
2. Daily book P&L was built in % of equity, using the engine's own risk per trade (grouping and the 3% cap included; indices are watch-only and carry no risk). P&L is booked on the exit date (`scripts/build_pnl.py`). A cost version takes 0.03σ per trade (the RESULTS.md estimate, not measured), which is about 0.004% of equity per trade.
3. `scripts/multiverse-engine/stress_book.py` ran each series through 10,000 ten-year universes: block bootstrap, mean block 10 sessions, seed 20261212 (`scripts/run_stress.py`).

**Reproduction check: passed.**

| Window | Trades | σ by class | Book total | Max drawdown |
|---|---|---|---|---|
| 2010-19 | 4,377, as `v2_results_2010_2019.json` | every class matches the v2 table | +91.2% | −19.5% |
| 2023-26 | 1,496 vs 1,499 | every non-index class matches | +13.79% | −11.29% |

In 2023-26 the whole gap is in index watch-only trades. FRED now serves the high-yield spread only from 2023-12, and only indices read it.

## The replayed book (% of equity)

| Window | Before costs: total / per year / max DD | After 0.03σ cost: total / per year / max DD |
|---|---|---|
| 2010-19 (3,661 risk trades) | +91.2% / +8.8% / −19.5% | +75.9% / +7.3% / −20.6% |
| 2023-26 (1,082 risk trades) | +13.8% / +3.7% / −11.3% | +9.2% / +2.4% / −11.9% |

## Stress quantiles

Each cell gives 5% / median / 95% of 10,000 ten-year universes, in % of equity. Recovery is in sessions.

| Series | Days of history | Max drawdown | Worst year | 10-year total | P(losing year) | Longest recovery |
|---|---|---|---|---|---|---|
| 2010-19, before costs | 2,608 | 8.2 / 12.7 / 21.9 | −12.3 / −3.6 / +3.4 | +44.5 / +88.0 / +133.2 | 14.9% | 204 / 416 / 979 |
| 2010-19, after costs | 2,608 | 8.8 / 14.0 / 24.8 | −13.8 / −5.1 / +1.9 | +29.9 / +73.2 / +118.2 | 19.3% | 234 / 496 / 1,224 |
| 2023-26, before costs | 950 | 9.5 / 15.8 / 29.8 | −15.2 / −7.1 / −0.9 | −1.1 / +37.0 / +74.2 | 30.5% | 327 / 755 / 1,935 |
| **2023-26, after costs** | 950 | **10.4 / 18.1 / 35.5** | **−16.6 / −8.4 / −2.2** | **−13.4 / +24.8 / +61.8** | **36.6%** | 389 / 955 / 2,272 |
| Combined, before costs | 3,558 | 8.5 / 13.4 / 23.9 | −13.2 / −4.7 / +2.1 | +31.0 / +74.1 / +117.3 | 18.4% | 228 / 480 / 1,203 |
| Combined, after costs | 3,558 | 9.2 / 14.9 / 27.4 | −14.6 / −6.1 / +0.7 | +17.0 / +60.0 / +103.0 | 23.3% | 265 / 578 / 1,445 |

**Plan for the bold row.** On the recent history, after costs, expect:
- a drawdown of about 18% in a typical decade, and about 35% in a bad one;
- a losing year about one year in three;
- recoveries that take years;
- a decade that ends below −13% about one time in twenty.

## Caveats
- **2010-19 is in-sample.** It overlaps the confirm samples of the engine's rules, so its spread is optimistic.
- **2023-26 is the more honest window, but short.** It has 950 days, so its bootstrap is noisy.
- **The combined series has a seam.** It joins the two windows over the 2020-22 gap, and some blocks splice across that join.
- **Prices are Yahoo daily opens.** They stand in for the London-midnight / 23:00 prints. Stops are checked on daily highs and lows for metals and futures only. **Correction 2026-12-12 (river-stops audit):** the FX bars come from `prices.json` opens with high = low = open (`scripts/replay_trades.mjs` line 17), so FX stops were only checked at midnight prices. On M1 the same 2023-26 FX trades stop out 15.4% of the time, not 5.3%, and mean R per trade is +0.013, not +0.042 (`forge/RIVER_STOPS_PREREG.md`). The FX trades in this stress are therefore flattered per trade. The M1 stress of the 891 FX + gold trades (median 10-year max drawdown 14.3%) covers a different subset, so it does not size the bias in the whole-book numbers above. The replay holds 15 FX pairs; live trades 28.
- **Some inputs are missing.** COT, data surprises, the calendar and the swing-bias slow layer are absent. Yields are same-day 2y yields, not nowcasts.
- **The cost is an estimate.** It comes from RESULTS.md, not measured fills.
- **What the tool measures.** It resamples the history and describes how much it can vary. It does not test for edge.

## Not committed
- The per-trade files (about 1.4 MB) and the daily P&L CSVs. They were rebuilt from free data in the session scratchpad and can be regenerated with the scripts here.
- `fetch.sh`'s Yahoo FX step does not run on Windows: its "main script" check never matches Windows paths. A scratch copy without that check fetched the data.

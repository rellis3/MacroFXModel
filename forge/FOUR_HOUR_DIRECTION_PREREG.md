# four-hour-direction: can all the site's inputs together say which way a market goes over the next 4 hours?

**Pre-registered 2027-01-01, before any outcome was compared with any signal.** Owner, 2027-01-01: "the ability to predict bias of the asset for the next 4 hours, we have volatility forecasts, range lines, oi data, plus macro analysis data" and "lets crack on now, we have enough data to backtest the idea".

| | |
|---|---|
| ID / ledger ids | `four-hour-direction` (six scored cells: `-linear-info`, `-linear-net`, `-trees-info`, `-trees-net`, `-lag-info`, `-lag-net`) |
| Branch | `four-hour-direction` |
| Register row | `plans/RESEARCH_REGISTER.md` -> `four-hour-direction` |
| Data | OANDA M1 bid/ask (`data/m1_bidask/`), 2-year yields (`y2.json`), US 2-year hourly price (`all_macro_h1.parquet`), VIX and CFTC leveraged-fund share (`features/`), `calendar_events.csv`, option profiles for the euro and gold |
| Window | panel 2017-01-03 to 2026-08-21 (the lock is respected); **every scored window is out of sample, 2019-01-01 to 2026-08-21** |
| Seed | `20270101` |
| Uncertainty | circular block bootstrap of London days, block 20, B = 4000; both slots of a day move together |
| Scripts / outputs | `scripts/four-hour-direction/build.py`, `run.py` -> `analysis/output/four-hour-direction/` |
| Harness | own scripts |

## 1. The claim
At 08:00 and 12:00 London, the site's inputs taken together say whether a market will be higher or lower four hours later, often enough to (a) be real and (b) pay the spread.

## 2. Why it is not already settled
Single inputs have been tested at or near this horizon and mostly failed (`rates-residual-catchup`, `rates-pivot-lead`, `bias-fast-layer`, `macro-lean-backtest-sameday`, `gamma-regime-trades`, `asia-day-bias-all`; `bias-learner-fx` and `pa-bias-model` are daily models). No entry pools price, range used, rates, the dollar, mood, commodities, releases and positioning in one walk-forward model at four hours with costs. `bias-fast-lag` (3 hours, no costs, flagged by the audit) has never been scored after costs; cells 5 and 6 do that at four hours with a simpler flag.

## 3. Definitions, fixed in advance
- **Markets (13):** EURUSD GBPUSD AUDUSD NZDUSD USDJPY USDCHF USDCAD (each turned so that up = the other currency gains on the dollar), gold, S&P 500, Nasdaq, DAX, FTSE 100, WTI.
- **Slots:** T = 08:00 and 12:00 London, each held four hours. They never overlap.
- **Knowable when:** price features use M1 bars that closed by T. Yields need 1 business day (US, Japan), 2 (euro, UK, Canada) or 6 (Australia). VIX: dated before the day. Positioning: Tuesday's count from the following Monday. Releases: stamped before T, as surprise over the sd of that event's earlier surprises (at least 6).
- **Entry / exit:** opening quotes of the first bar at T+1 minute and T+4h+1 minute, at most 10 minutes late. Buy at the ask, sell at the bid. The worst quote inside those minutes is printed beside it. No overnight financing applies.
- **Unit:** ln return divided by the sd of that market's previous 60 moves over the same slot.
- **Inputs:** own move over 1h, 4h, since 00:00, yesterday, 5 and 20 days; today's range as a share of the 20-day average range; place in today's range; short over long volatility; the other six currencies against the dollar since 00:00 and over 4h, and the gap to them; US 2-year this morning, over 4h, 5 and 20 days; 2-year gap over 5 and 20 days; VIX level and 5-day change; US shares, oil and copper since 00:00; US, euro and UK surprises over 7 days; leveraged-fund positioning. Missing values take the training mean.
- **Models, one per class (currencies, indices, gold, oil), refit each 1 January on all earlier years (5-day gap before the test year):**
  - *Linear:* ridge on inputs standardised on the training years and clipped at 4 sd; penalty chosen from 0.01, 0.1, 1, 10 times n on the last fifth of the training years.
  - *Trees:* sklearn HistGradientBoostingRegressor, depth 3, 200 rounds, rate 0.03, leaf 500, L2 10. Not tuned.
- **Lag flag:** the seven dollar pairs, when the pair and the average of the other six have moved opposite ways against the dollar since 00:00 and differ by at least 0.25 of a usual day. Side = the way the other six went. Same test years.
- **Info cells:** side = sign of the prediction, every window, scored at mid. **Net cells:** only when the prediction is as large as the top fifth of the training years' predictions, scored after the spread. The lag flag is the same calls in both.
- **Statistic:** the average over the markets called in a slot, then the average over slots. Who is in a slot's average is known at T (the lookahead found in `bias-fast-layer` A2 does not arise).

## 4. Hypotheses
**Expectation: no for every net cell.** A small positive info reading is possible. Written so the result can surprise.

**THE GATE, each cell:**
1. one-sided bootstrap p passes Holm at 0.05 across the six cells, and the plain 95% interval is above zero;
2. beats the 95th percentile of 500 books with random sides on the same windows and fills;
3. both halves positive (split 2022-11-01);
4. more than both simple rules on the same windows and fills: always long, and follow the market's own move since 00:00;
5. **controls:** a planted input (outcome plus noise, correlation about 0.1) is found by both models, and inputs shifted by 250 days do not pass gate 1.
- **VALIDATED:** all. **NULL:** the 95% interval's top is under +0.04 of a usual four-hour move. **UNDERPOWERED:** anything else. A failed control is a fault, not a result.

**THE MIRROR:** the opposite side at the same fills.
**DISCLOSED, NO VERDICT (the parts):** each input family alone (own price, range and volatility, dollar, rates, mood, commodities, releases, positioning) in the linear model; each market, year and slot; hit rate; for the euro and gold, whether option walls, max pain or net gamma add to the linear model over their own history; the intercept-only model.

## 5. Power
From coin-flip sides only. The most concentrated book (one coin per class per slot) has an sd of 0.53 over 3,963 slots: MDE 0.027 at the strictest Holm step, under the 0.04 bar. **POWERED** for the info cells. Net cells trade fewer windows, so expect an MDE near 0.035 to 0.045: borderline. The average round-trip spread is 0.057 of a usual four-hour move (EURUSD 0.058, NZDUSD 0.094, DAX 0.021).

## 6. Multiplicity
Six scored cells, Holm at 0.05. Trials for the ledger: 6. Nothing is tuned on the test years.

## 7. What this does NOT test
News (no history long enough). The live QLIKE lines themselves: the range used here is measured against a plain 20-day average range. Options on markets other than the euro and gold. Other start times. Release surprises outside the US, euro area and UK. Stops and targets. These years have been seen by related studies, so a pass is "in sample" until a forward record confirms it. AUD yields come with an approximate lag.

## 8. What each verdict changes
- **VALIDATED (net):** the four-hour card may show a side, marked "passed on past data", with a forward record opened first. **VALIDATED (info only):** it may show the chance as a percentage beside 50%, and say it does not pay the spread.
- **NULL:** the card says "no tested edge on direction" and shows size, drivers and what would change the story.
- **UNDERPOWERED:** shown as NULL is, with the reason.

**QA exemption:** NOT_REPLICATED - a pass would open a forward record as the replication (section 8).

## Amendments

- **2027-01-01, PRE-RESULTS.** The first run stopped on a code error while fitting the trees (a column with no history in the early years), before any prediction was scored; nothing was printed or saved. Before it was run again the owner asked whether the table held "education and macro analysis, credit data, plumbing, repo, strength of currency, futures info buyers/sellers hedging from open interest, correlation and causation of assets and competing markets". It held some. Added, each dated by when it was published:
  - *Credit:* Baa and Aaa spreads over the 10-year (level, 5 and 20 days), 3-month commercial paper over the Fed's rate.
  - *Plumbing:* Fed assets less the Treasury's account less the overnight facility (20-day change), the facility itself, bank reserves, SOFR less the Fed's rate, foreign official repo, custody holdings, swap lines, and cross-currency funding for the euro, pound, yen and franc.
  - *Economies:* the other country less the US on yearly prices, output and shop sales and the half-year change in unemployment (OECD editions known that day); 90 days of data surprises for all eight currencies.
  - *Releases:* 7-day surprises now cover all eight currencies.
  - *Positioning:* retail buyers against sellers (OANDA position book, euro, pound, yen and gold, from May 2017), beside the futures count.
  - *Currency strength:* the currency against the other six over 5 and 20 days.
  - *Links between markets:* each market's own 60-day link to the dollar, US 2-year, shares, oil and gold; the move they imply since midnight; the gap to it, weighted by how strong the link is; gold and the DAX since midnight.
  The cells, gates, bar, seed, models and test years do not change. A link that leads in time is what "causation" can mean in this test; it is not proof of a cause. Options hedging stays a side look on the euro and gold, the only two with history. More inputs on the same rows make the linear model shrink harder; it is not re-tuned.
- **2027-01-01, PRE-RESULTS.** "News" in section 7 still stands: no headline history long enough.
- **2027-01-01, POST-HOC (results seen).** The bug audit found faults in the inputs. Corrected and re-run; the first run is kept as `results_as_run.json`. None of this can promote a verdict, and none changed. (1) 46% of `features/surprises.parquet` rows carry a placeholder stamp on the day before the release, so payrolls were known early: they now take the next day at that series' usual time; UK claimant count sign turned. (2) The US 2-year link was fitted on price and applied to yield. (3) The Treasury account and bank reserves change from billions to millions on 2025-11-12: put on one scale. (4) Back-filled custody rows blanked that series until July 2018: dropped. (5) The euro area's OECD file (EA20) starts in May 2023: EA19 is used before. (6) The midnight price needed a bar by 00:30, which the FTSE and often the DAX do not have: now by 02:10. (7) Option walls took the first listed, not the largest. (8) Corporate spreads are used one business day later. Left: weekend stamps on overnight rates, slow OECD price editions, and the gap in the surprise file from about April 2025.

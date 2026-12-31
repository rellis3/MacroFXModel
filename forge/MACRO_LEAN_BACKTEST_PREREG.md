# macro-lean-backtest: would the site's macro bias, asked at 08:00 London on past days, have made money after costs?

**Pre-registered 2026-12-30, before any outcome was computed.** Owner, 2026-12-30: "Yes, build the box and start the macro lean backtest."

| | |
|---|---|
| ID / ledger ids | `macro-lean-backtest` (two scored cells: `-sameday`, `-5d`) |
| Branch | main (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md` → `macro-lean-backtest` |
| Data | Seven dollar pairs: EURUSD, GBPUSD, AUDUSD, NZDUSD, USDJPY, USDCHF, USDCAD. OANDA M1 bid/ask (`data/m1_bidask/`), 2-year yields (`analysis/output/prop-all-systems/inputs/swing_data/y2.json`), VIX, VIX3M and HY spread (`features/`), S&P 500, Brent and copper M1, `calendar_events.csv` (consensus), `data/costs/financing_daily.parquet` |
| Window | mornings 2018-07-02 → 2026-07-01 (the calendar holds consensus from 2018 and ends 2026-07-02); every exit is before the 2026-08-21 lock |
| Seed | `20261230` |
| Uncertainty | circular block bootstrap of the daily portfolio, block 20 sessions, B = 2000; 500 random-side placebo books |
| Scripts / outputs | `scripts/macro-lean-backtest/` → `analysis/output/macro-lean-backtest/` |
| Harness | own script; the mood is the engine's own `riskScore` (`js/biasEngine.js`) and `directionOf` (`js/core/riskState.js`), imported |

## 1. The claim
At 08:00 London, taking the side the macro bias leans (rule `macro-bias-1`, `js/core/macroBias.js`), one equal unit per pair, pays after spread and financing.

## 2. Why it is not already settled
The Evidence Book holds the parts and near relatives, not this combination: `bias-engine-backtest-sameday` and `-5d` (UNDERPOWERED, a weighted engine), `bias-day-trade-fx` (NULL), `g10-2y-gap-l20h5` (NULL, ranked), `gr-risk-tone-direction` (NULL), `yield-gap-shock-bidask` (UNDERPOWERED). The rule itself is on a forward record (`forge/MACRO_BIAS_FORWARD_PREREG.md`), which starts 2026-12-31. This run does not replace that record: these years were seen by the related studies, and the rule was written in 2026.

## 3. Definitions, fixed in advance
A pair's lean is the live tally: one vote per KIND of fact, each -1, 0 or +1 for the base currency; more votes one way = lean that way; equal votes = mixed (no position); no votes = none.
- **Rates.** The pair's 2-year gap on dates both legs hold, last common date before the morning's date (both legs' observations dated at least one day before D). Month move = 20 common observations, week move = 5. Side = sign of the month move if 5bp or more, sign of the week move if 3bp or more; opposite = 0; either alone counts. A gap older than 7.5 days = no vote. NZD and CHF have no point-in-time daily 2-year series here: **NZDUSD and USDCHF have no rates vote.** Live falls back to rate futures; there is no history of those, so none is used.
- **Data.** For each leg, the newest release before 08:00 on D with an actual and a consensus, Major or Moderate, under 7 days old. z = surprise / sd of that event's EARLIER surprises (at least 6), sign turned for unemployment and claims. |z| ≥ 0.5 votes its sign, otherwise 0. Quote leg's sign is reversed. The two legs' sides are added and the sign is the vote.
- **Mood.** `riskScore` on VIX (percentile of the prior year), VIX/VIX3M, HY spread 20-day change where held (from 2023-10), S&P 500 20-day return; every point dated before D. `directionOf` gives risk-on, risk-off or neutral. Votes for AUD and NZD with risk-on, for JPY and CHF with risk-off. Before 2023-10 credit is missing and the score rests on the other three, as the engine does.
- **Goods.** Brent for CAD, copper for AUD: the mid move from 21:00 London on the previous trading day to 08:00 on D; 1% or more votes its sign for that currency. The live figure is the day's change at the same minute.
- **Entry:** the first M1 bar at or after 08:00 London, at most 30 minutes late. **Exit:** same day = first bar at or after 21:00 (20:59 bar if none by 21:05); five sessions = 08:00 five trading days later.
- **Honest fill (headline):** the worst quote inside the entry and exit minute (long: ask high in, bid low out). The opening quotes are printed beside it. No decision uses the entry bar.
- **Financing** (five sessions): the instrument's long or short rate × calendar days / 365. Same day carries none.
- **Unit:** ln return / sigma, times 1/√5 for five sessions; sigma = sd of the previous 20 moves from 08:00 to 08:00, all ended by D.
- **Day portfolio:** the mean over that morning's leaning pairs. Mornings with no lean are counted, not scored.

## 4. Hypotheses
**Expectation (before the run):** from the related entries, no edge. Written so the result can surprise.

**THE GATE, each horizon at 0.025 one-sided (two cells):**
1. 95% bootstrap interval of the net day portfolio wholly above zero;
2. net above the 95th percentile of 500 random-side books on the same pairs, mornings and fills;
3. both halves positive (split 2022-07-01);
4. **the controls** pass: (a) a planted lean equal to the sign of the same outcome gives a clearly positive net, and (b) a lean from the outcome's date shifted by 250 sessions does not pass gate 1.
- **VALIDATED:** all four. **NULL:** the interval's top is under +0.05 of a usual day's move. **UNDERPOWERED:** anything else. A failed control is a fault, not a result.

**THE MIRROR:** the opposite side at the same fills is printed; if both sides lose, the loss is cost.
**DISCLOSED, NO VERDICT:** clear leans only; each kind of vote alone (rates, data, mood, goods); each pair; each year; long the same pairs always; hit rate; count of dropped mornings. These parts are listed now so none can be chosen afterwards.

## 5. Power
About 2,000 mornings. A day portfolio of three to five correlated dollar pairs has an sd near 0.6 to 0.7 of a usual day, so the interval is about ±0.03 and the MDE near 0.045 same day; five-session trades overlap, so about ±0.07 and 0.10. Same day can see an effect the size of the +0.05 bar. Five sessions cannot, and will most likely say UNDERPOWERED unless the answer is clearly bad.

## 6. Multiplicity
Two cells, Bonferroni (0.025 each). Nothing is tuned. Trials for the ledger: 2.

## 7. What this does NOT test
The live rule with rate futures; gold, indices and oil (their votes need the 63-session link store, not rebuilt here); whether the lean helps a person choose; unseen years.

## 8. What each verdict changes
- VALIDATED: the site may say the lean passed on past data, "in sample", and the forward record decides. No size, no trade words.
- NULL: the card keeps its line "no proven edge on direction" with this study named; the lean stays as an explanation.
- UNDERPOWERED: the card's words do not change; the forward record continues.

**QA exemption:** NOT_REPLICATED - the forward record `macro-bias-forward` is the replication.

## Amendments

- **2026-12-31, PRE-RESULTS** (after the vote count, before any outcome was read). `calendar_events.csv` holds releases for USD, EUR and GBP only, so the data vote never sees an Australian, New Zealand, Canadian, Japanese or Swiss release: on those pairs it is the dollar's alone. The live rule sees all eight. Nothing is changed; it is stated as a limit. Vote count: 2,074 mornings, a lean on 71% of pair-mornings, clear on 26%.
- **2026-12-31, POST-HOC (results seen).** The bug audit found faults in the run; both cells had already missed every money gate. Corrected and re-run, and the first run is kept as `results_as_run.json`. None of this can promote a verdict. (1) `calendar_events.csv` is in UTC from 2016 (`plans/DATA_SPEC.md` #26); the script read it as London time, so in summer a release up to an hour after the entry was known early. (2) Section 3 let a yield dated the day before D vote. The ECB and Bank of England curves come out about noon the next business day, so EUR, GBP and CAD (assumed the same) now need one more business day, and AUD, whose file changes about weekly, five more calendar days (an approximation). (3) Releases in the same minute: the largest surprise counts, as the live rule does, not the last line in the file. (4) The count of dropped mornings was always 0; it now counts leaning pair-mornings with no exit price. Also disclosed: on 139 mornings 21:00 London was 17:00 New York, when spreads are widest; and the shifted control cannot fail in practice, because any side without information loses the cost.

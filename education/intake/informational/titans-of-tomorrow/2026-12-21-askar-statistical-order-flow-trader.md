# Morad Askar (FuturesTrader71): statistics for targets, order flow for entries, scaling for risk

| | |
|---|---|
| Lane / source | informational / titans-of-tomorrow |
| Speaker(s) | MA = Morad Askar (FuturesTrader71; ex prop-shop owner, runs the broker EdgeClear). HOST = the interviewer (unnamed) |
| URL | not supplied (transcript pasted by the owner 2026-12-21) |
| ReelScribe id | none (pasted text) |
| Recorded | unknown; the sponsor read mentions a 2027 payout goal, so about late 2026 |
| Processed | 2026-12-21 |

Raw transcript not kept: it arrived as pasted text in a cloud session, and `raw/` is gitignored there.

## Lesson
MA trades index futures intraday in three layers. Statistics on reference ranges (first-hour "initial balance",
overnight range, prior day) tell him which targets are likely to be touched. "Stalk zones" (prices where volume was
very heavy or absent before) tell him where to act. The order tape tells him when: he buys when sellers hit the bid
and fail to move it, not when buyers look strong. He then scales out early, re-adds on pullbacks, and cuts size as a
day's losses build. He says the purpose of all the management is to hold less risk, not to earn more.

## Approach
- **Question**: for the session he trades, what are the odds a reference level is touched, and how big is a 1 and 2
  standard deviation range. Refreshed monthly; "24 to 26 statistics that I can recite".
- **Evidence**: his own monthly stats report and trader statements from his prop firm. No benchmark is named for any
  statistic (no random-walk rate beside the touch rate). All performance figures are self-report.
- **Kill rule**: per trade, "it's trying and trying and it's not able to. Close that trade", with a far stop only for
  disconnection or complacency. Per trader: the *trend* of expectancy; a falling trend gets size cut 100 → 60 → 30 → 15 → 5.
- **Habit**: judge on hundreds of trades, never the last five. Same risk on every trade. No P&L on screen while
  trading. Size down a third of the way to the daily loss limit, so the limit is reached on one-lots if at all.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | "The probability that the market will take out the high or the low [of the initial balance] is 98.2% in the Nasdaq" (MA) | trading | ON FILE: `market-stats` CONTEXT. Reproduces (NQ 96.2%) but a random walk with the same day's volatility gives 97.8%. Geometry, not an edge. |
| 2 | "Once it breaks the high, there's a 28% probability that it would take out the IB low" (MA) | trading | ON FILE: `market-stats`. NQ 22.9% against 27.2% for the walk. |
| 3 | Opens inside the Globex range: touches the overnight high or low "98.2% for the S&P, somewhere around 97.6% in the Nasdaq" (MA) | trading | ON FILE: `market-stats`. NQ 95.8% against 96.1% for the walk. Geometry. |
| 4 | "If the market takes out the overnight high the probability of it taking out the overnight low is like 2%" (MA) | trading | ON FILE and **not reproduced**: `market-stats` found no reading near 2% over 2016-26 (NQ 12 to 31%). Closest: high taken and held 30 minutes, last 250 sessions, 4.7%. |
| 5 | Open inside the prior day's initial balance: the break odds are "even higher and the move out of it will likely be explosive" (MA) | trading | PARTLY ON FILE (corrected 2026-12-22): the break-rate half is in `market-stats` and **not seen**. IB taken when the open is inside / outside yesterday's IB: NQ 94.9% / 96.8%, SPX500 98.0% / 98.1%, US30 96.3% / 96.2%, US2000 95.3% / 94.7%, each within 3 points of the random walk. The "explosive" half (extension split) was not computed; rows added to the script (prereg A4), numbers at the next refresh. |
| 6 | Scale out a little under half at 1R, re-add on pullbacks: "booking profits which are improving your average... this is a big edge" (MA) | management | ON FILE as method lesson #27 (management is not an edge; test on placebo entries). The "theoretical average" is bookkeeping: total P&L is the sum of the round trips either way. Third source for #27. |
| 7 | "I'm interested in how weak are the sellers": sellers hit the bid, the bid refills, price does not fall, then enter long (MA) | mechanism | PARTLY ON FILE: `footprint-absorption` NULL on 6E/6J bars (about -0.3R net), `value-migration-nq-absorption-proxy` UNDERPOWERED. Both read bars; his read is the live order book inside a chosen zone, which neither tested. Open as volume-footprints Q3. |
| 8 | What is advertised in the book is noise ("the biggest order is usually bait"); only what trades counts (MA) | mechanism | UNTESTED here (no order-book history). Consistent with the MatFinOg market-maker note. |
| 9 | "The very next trade is still a 50/50 outcome" even with a 70% historical win rate (MA) | method | DISAGREE as stated: two outcomes are not equal odds. If the process is stable the historical rate is the best estimate. What survives is his use of it: one trade is unknown, so every trade gets the same risk. |
| 10 | "A coin tossed 5,000 times only wins 30-35% of the time... if you choose a side" (MA) | method | FALSE as stated: a fair coin wins about 50%. With a 20:1 target on a driftless path the win rate is about 1 in 21 and the expectancy is zero before costs. |
| 11 | "I don't use averages": ranges are skewed, so he uses 1 and 2 standard deviation bands and looks at skew (MA) | method | ALREADY DO: quantile ladders and bands (`market-stats`, the range ladder). Note a standard deviation is also a moment that assumes a shape; quantiles are the cleaner fix. |
| 12 | Regressive sizing: cut size as the day's loss grows, "stay in the fight" on smaller risk (MA) | management | UNTESTED on our trade logs. Arithmetic: with independent trades it leaves expectancy per unit of risk unchanged and shrinks both the loss tail and the recovery; it only adds if losses cluster. |
| 13 | Track the trend of expectancy, not its level; it moves because "it's hard to tell what's you and what's the market" (MA) | method | ON FILE as #20 (PROPOSED): decompose expectancy and read it against the backtest band. Third source. |
| 14 | "Statistically speaking on the indices, the performance is actually better overnight" (MA) | trading | ON FILE: `overnight-hold-nq` UNDERPOWERED (+6% a year net, decaying, below buy and hold). |
| 15 | Volume through the day is a smile: heavy for two hours until Europe closes, heavy in the last hour (rebalancing, margin, closing imbalance) (MA) | mechanism | Descriptive; not screened (OANDA CFDs carry no real volume). |
| 16 | Trader win rate "around 78%"; a team "three months without a loss"; "92% of traders would end up positive" (MA / HOST intro) | self-report | Not evidence. A high win rate from small frequent wins with no hard stop is a payoff shape (#27), and says nothing about expectancy. |

## What we could learn
- **Use touch statistics to choose targets, and say they are base rates** (ALREADY DO: `market-stats.html`, `market-stats`
  use line). He uses them exactly as we label them: which target is realistic today, not a reason to enter.
- **Entry matters least, exit and size most** (ALREADY DO in spirit: #27, #33). His own account agrees with our
  placebo results: the entry is "a range, not a price".
- **Expectancy trend per trader, with size tied to it** (DO WORSE: #20 is PROPOSED, not yet in a skill; third source).
- **Hide P&L while trading; judge after** (owner's own practice, not a research rule).
- **Check the trader's number before borrowing it** (ALREADY DO): claim 4 did not reproduce, claims 9 and 10 are
  wrong as stated. A practitioner can be good at the job and loose with probability.

## Research ideas
None carded. Claims 1 to 4 and 14 are on file. Claim 7 is the existing volume-footprints Q3 and needs order-book
data we don't hold. Claim 5: the break-rate row already existed; the extension split was added to the `market-stats` script on
2026-12-22 (prereg A4) and fills at the next refresh. Claim 12 would be a question for `prop-ev` only if a system's losses were shown to cluster.

## Routes
- Reasoning -> `education/knowledge/microstructure.md` (tagged reasoning): the three-layer routine and "weak sellers".
- Knowledge(microstructure) -> same file: what scaling out does and does not do to a position.
- Method -> `education/RESEARCH_METHOD_LESSONS.md`: third source on #20 and #27; two rows in Disagree (claims 9, 10).
- Build -> `education/knowledge/BUILD_IDEAS.md`: "opens inside prior-day IB" row on the stats page.
- Podcast log -> `education/podcast_transcripts/PODCAST_INSIGHTS.md` T02.

## Quotes
- "My job is not to get the absolute most out of the trade... My job is to manage risk first." (MA)
- "I'm not looking for how strong are the buyers... I'm interested in how weak are the sellers." (MA)
- "I'm looking at hundreds of trades to evaluate whether I'm doing well, not the last five." (MA)
- "You become a P&L trader versus a crude oil trader." (MA)
- "What I want to see is what is the trend of your expectancy." (MA)

# Auction-market playbook: the 13 systems in plain words

Written 2027-01-01 from the owner's spec (13 market-profile and VWAP strategies for EURUSD, GBPUSD, USDJPY and gold).
It says what each system means, how it would be traded, what this repo has already found, and the first question to test.

**Nothing here has been shown to make money.** These are methods to test, not trades to place. Rules come from the spec
unless marked as an addition. "On file" names the Evidence Book entry (`js/deskEvidence.js`) or the results file.

## How to read the examples

- Prices are made up, all on EURUSD, to show where the entry, stop and target go.
- **R** is the amount risked: the distance from entry to stop.
- **Chance alone** is how often a coin-flip market would reach the target before the stop.
- **Break-even** is the win rate needed after a 1.4-pip cost, the typical EURUSD spread on file. It leaves out slippage,
  commission and, for swing trades, overnight financing, so the real hurdle is higher.
- The gap between the two is what the system has to add just to stop losing. Each row treats its target as the only exit.

## Rules shared by all 13

1. Volume comes from CME futures (6E, 6B, 6J, gold) and orders go on spot or CFD. Simplest build: attach futures volume to the matching spot minute.
2. Times are London. The FX session and opening hour used for each system must be fixed before testing.
3. Risk is small and fixed per trade (the spec starts at 0.5%). Paper trading only until a system passes.
4. Avoid 21:00 to 23:00 London, when spreads widen, and the minutes around major releases unless the system is about them.
5. Every level is compared with a made-up level at the same distance and time of day. Without that, hit rates mislead.
6. A pass needs a gain after costs that survives doubled costs and holds in both halves of the history. The pass mark must allow for 13 systems being tried.

## Testing order

This ranks what is worth testing next. It is a judgement, not a ranking of which makes money.

| Order | System | Status on file | Why here |
|---|---|---|---|
| 1 | I7 thin zones | Not tested | New question, likely many cases |
| 2 | I8 poor highs and lows | Not tested | New, and fits in the same study as I7 |
| 3 | S1 balance breakout | Loosely related tests only | Multi-day moves dwarf the spread, but few trades |
| 4 | S5 gap between zones | Not tested | Needs I7's detection code |
| 5 | S4 event VWAP | Related test null | New anchor, few events |
| 6 | I5 New York reversal | Related test lost | The push past the extreme is new |
| 7 | I4 London drive | Related tests: size yes, direction no | Exact rule untested |
| 8 | S3 weekly rejection | Related test null | The daily-close entry is new |
| 9 | I2 and I3 initial balance | Null on Nasdaq and S&P | Only the narrow/wide filter is new |
| 10 | S2 value migration | Null on Nasdaq and S&P | FX, gold and longer holds are new |
| 11 | I6 VWAP | Lost on all 26 pairs | Only the mode switch is new |
| 12 | I1 80% rule | Null | Core claim already answered |


# Intraday systems

## I1: Value-area re-entry (the "80% rule")

**The idea.** The value area is the price band holding 70% of yesterday's trading. Price opens outside it, fails to stay out, and comes back in. The claim is that it then crosses to the other side.

**Typical hold:** 1 to 6 hours.

**How to trade it**

1. Today opens outside yesterday's value area.
2. Wait for two 30-minute closes in a row back inside.
3. Enter towards the far edge.
4. Stop 0.25 x ATR beyond the furthest point reached outside.
5. Take half off at yesterday's busiest price (POC), the rest at the far edge.
6. Skip if the value area is narrower than 0.3 x the average daily range.

**Example.** Yesterday's value area is 1.0980 to 1.1040, busiest price 1.1012. Today opens at 1.0965, dips to 1.0955, then closes twice back inside. ATR is 60 pips.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| To the far edge | Buy 1.0990 | 1.0940 (50 pips) | 1.1040 (50 pips) | 1.0R | 50% | 51% |

**On file.** `profile-levels-suite-eighty`, NULL: the far edge was reached 38.1% of the time, against 38.3% for a made-up value area (2,167 cases on Nasdaq, S&P, gold, euro and crude futures, US cash day). That tested the hit rate, not this full trade.

**Weak points**

- FX has no single daily open, so "opens outside" needs a fixed time.
- The stop is wide because it sits beyond the whole failed move. Taking half off early lowers the average win further.

**First question to test.** Already answered: no better than a made-up area. Reopen only for a stated new reason.

## I2: Initial-balance breakout

**The idea.** The initial balance is the range of a session's first hour. If it is unusually narrow, the bigger traders may not have acted yet. When price breaks out and stays out, the range should extend.

**Typical hold:** 30 minutes to 4 hours.

**How to trade it**

1. The first hour's range is under 0.7 x its 20-day average.
2. Two 5-minute closes outside, and at least 15 minutes held outside.
3. Enter on the first retest of the broken edge.
4. Stop at the middle of the range.
5. Targets at 1 x and 1.5 x the range beyond the edge.

**Example.** The 08:00 to 09:00 range is 1.1010 to 1.1030: 20 pips against a usual 32. Price breaks up, holds, and comes back to the edge.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| First target | Buy 1.1031 | 1.1020 (11 pips) | 1.1050 (19 pips) | 1.7R | 37% | 41% |
| Second target | Buy 1.1031 | 1.1020 (11 pips) | 1.1060 (29 pips) | 2.6R | 27% | 31% |

**On file.** `tpo-ib-follow`, NULL on Nasdaq and S&P. `opening-range-break`, NULL on eight markets: the first London hour's range broke on 99% of days and price was back inside within an hour 83 to 86% of the time. No test split out narrow first hours.

**Weak points**

- Break rates prove nothing, because the range nearly always breaks.
- The spec also cancels on a 30-minute close back inside. With an entry at the edge, that will often fire before the midpoint stop.
- `narrow-day-expansion` found that narrow days tend to lead to more narrow days, not breakouts. That is days, not first hours.

**First question to test.** After a narrow first hour, does a held break go further than the same break after a normal first hour?

## I3: Initial-balance failure

**The idea.** The mirror of I2. The first hour is already wide, so much of the day's move may be done. A small poke outside that can't hold traps breakout traders, and price falls back through the range.

**Typical hold:** 30 minutes to 3 hours.

**How to trade it**

1. The first hour's range is over 1.2 x its 20-day average.
2. Price pokes outside by less than 0.25 x the range.
3. A 30-minute bar closes back inside: enter towards the middle.
4. Stop just beyond the poke.
5. Targets at the middle, then the opposite edge.

**Example.** The 08:00 to 09:00 range is 1.1000 to 1.1045: 45 pips against a usual 32. Price pokes to 1.1053, then closes back at 1.1040.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| To the middle | Sell 1.1040 | 1.1055 (15 pips) | 1.1022 (18 pips) | 1.2R | 45% | 50% |
| To the far edge | Sell 1.1040 | 1.1055 (15 pips) | 1.1000 (40 pips) | 2.7R | 27% | 30% |

**On file.** `tpo-ib-fade`, NULL on Nasdaq and S&P. As a trade it lost about 0.14R after costs, about the same as placebo entries (`tpo-ib-strategy`, UNDERPOWERED). No test split out wide first hours.

**Weak points**

- A stop just beyond the poke is tight, so costs bite.
- I2 and I3 can't both apply on the same day and side. Days between 0.7 and 1.2 x average have no trade at all.

**First question to test.** After a wide first hour, does a failed poke reverse more than one after a normal first hour?

## I4: London open drive

**The idea.** London opens and price moves one way at once without revisiting the open. That suggests large orders being worked, so the move may carry on through the morning.

**Typical hold:** 30 minutes to 3 hours, out by 11:00.

**How to trade it**

1. In the first 15 minutes from 08:00, the open sits within 10% of the bar's extreme.
2. The move is bigger than 0.5 x the Asian range.
3. Enter on a 38 to 50% pullback, or on a break of the 15-minute high or low if none comes.
4. Stop just behind the 08:00 open.
5. Target: the Asian range projected from the side that broke.
6. Skip if the Asian range is already over 0.6 x the average daily range.

**Example.** The Asian range is 1.1000 to 1.1025. Price opens at 1.1020, dips one pip to 1.1019 and runs to 1.1040. It then pulls back 38%.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| Pullback entry | Buy 1.1032 | 1.1017 (15 pips) | 1.1050 (18 pips) | 1.2R | 45% | 50% |

**On file.** `fast-start-rest-of-day`, VALIDATED for size only: a fast first two hours meant a wider rest of day, but direction was close to a coin flip (47 to 60%). `noise-area-fx`: momentum from the London and New York opens didn't pay on FX or gold after spread.

**Weak points**

- The strongest drives never pull back, so the pullback entry can miss the best days and catch the failing ones. Test both entries together.
- The spec ends Asia at 07:00. The house rule is 00:00 to 06:00 London.

**First question to test.** After a drive that fits the rule, does price finish further in that direction by 11:00 than after an ordinary opening move of the same size?

## I5: New York reversal of the London extreme

**The idea.** London has used up most of a normal day's range. New York pushes just past London's high or low, sets off the stops there, then turns back.

**Typical hold:** 1 to 4 hours, flat by 20:00.

**How to trade it**

1. By 13:00, London has made the day's high or low and the range is at least 0.8 x ATR.
2. Between 13:30 and 15:00, price pushes past that extreme.
3. A 5-minute bar closes back inside: enter against the push.
4. Stop beyond the push.
5. Targets at the session VWAP, then the middle of London's range.
6. Skip if a major US release is due within 30 minutes.

**Example.** London's range is 1.1030 to 1.1085: 55 pips against a 60-pip ATR. At 13:50 price pushes to 1.1092, then closes at 1.1082. VWAP is 1.1060.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| To VWAP | Sell 1.1082 | 1.1094 (12 pips) | 1.1060 (22 pips) | 1.8R | 35% | 39% |

**On file.** Nearest test: fading London's move at 13:00 UTC back to VWAP lost after costs on 25 of 26 pairs and made nothing before costs (`education/jordan_vwap_session_reversion_backtest/RESULTS.md`). It had no push past the extreme and no range condition.

**Weak points**

- US data at 13:30 falls right at the start of the entry window, so the news filter removes many days.
- The stop is tight, so costs bite.
- Having used a normal day's range doesn't by itself mean the move is over.

**First question to test.** After a push past London's extreme and a close back inside, does price turn more often than at a made-up line at the same distance and time?

## I6: VWAP fade and VWAP trend

**The idea.** VWAP is the average price paid in the session, weighted by volume. On a sideways day, stretches away from it should snap back. On a trending day, pullbacks to it should hold.

**Typical hold:** 15 to 90 minutes (fade), 1 to 4 hours (trend).

**How to trade it**

1. Decide the mode first: flat VWAP and overlapping value means fade; sloping VWAP with price on one side means trend.
2. Fade: enter at 2 standard deviations, stop at 3, target VWAP.
3. Trend: enter on a pullback to VWAP or the first band, stop on the other side, target the last swing high or low.
4. No fades in a session's first 30 minutes.

**Example.** Fade: VWAP is 1.1030 and one standard deviation is 10 pips. Trend: VWAP is rising at 1.1040 and the last high is 1.1064.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| Fade | Sell 1.1050 | 1.1060 (10 pips) | 1.1030 (20 pips) | 2.0R | 33% | 38% |
| Trend | Buy 1.1042 | 1.1030 (12 pips) | 1.1064 (22 pips) | 1.8R | 35% | 39% |

**On file.** Both modes lost after costs on all 26 pairs (`MD files/VWAP_REVERSION_FINDINGS.md`). That fade used a 1.5 standard deviation stop and tick volume. Fades towards VWAP on real futures volume, entered at forecast lines, lost too (`futures-exhaustion-vwap`).

**Weak points**

- Everything rests on the sideways/trend switch, the one untested part. A switch must be known at the time, not after the day has shown itself.
- VWAP moves while you are in the trade, so the target moves too.

**First question to test.** Does the switch, fixed in advance, separate days when the fade works from days when it doesn't?

## I7: Thin-zone rejection or flip

**The idea.** Price raced through some levels, leaving a thin zone where little was traded. On its first return it should either turn back quickly or, if accepted, cross quickly to the next busy area.

**Typical hold:** 15 minutes to 2 hours.

**How to trade it**

1. Before the day starts, mark thin zones from the last 1 to 5 sessions: volume below 35% of the busiest price, or prices visited in only one 30-minute period.
2. Ignore thin areas at a day's high or low. Those are tails.
3. First return only.
4. Rejection: enter at the near edge, stop past the far edge, target the nearest busy area.
5. Flip: two 5-minute closes through the zone cancel that and trigger a trade to the next busy area.
6. My additions: test a confirmed entry (a 5-minute close back out of the zone) beside the resting order; skip zones where the stop is under 10 x the cost.

**Example.** Yesterday price was busy near 1.1040, dropped fast through 1.1020 to 1.1010, and settled near 1.0980. Today it climbs back to the zone.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| Rejection | Sell 1.1010 | 1.1022 (12 pips) | 1.0980 (30 pips) | 2.5R | 29% | 32% |
| Flip | Buy 1.1023 | 1.1009 (14 pips) | 1.1040 (17 pips) | 1.2R | 45% | 50% |

**On file.** Not tested. Carded as Q6 in the `volume-footprints` research agenda. Busiest prices and value-area edges did no better than made-up lines (`profile-levels-suite-reject`, NULL).

**Weak points**

- The flip usually follows a losing rejection trade, so judge the two together.
- The spec gives no stop for the flip (1.1009 is my choice) and no row size for the profile, which changes which zones appear.
- Low volume and single prints may be the same fact counted twice.
- Resting orders can fill mostly when price is about to run through (`line-touch-limit-unseen`). By my 10 x cost rule, this example's 12-pip rejection stop just misses.

**First question to test.** Does price turn at thin zones more often than at made-up zones of the same width and distance?

## I8: Poor high or low revisit

**The idea.** A healthy high leaves a thin tail where price was pushed back. A poor high is flat: price spent two or more 30-minute periods there and simply stopped. The claim is that the market comes back to finish the job.

**Typical hold:** 1 hour to the end of the session.

**How to trade it**

1. Mark untested poor highs and lows from the last 5 sessions.
2. Enter towards the level when price leaves the current value area in its direction.
3. Stop 0.25 x ATR back inside the value area.
4. Target: the level plus 0.02 x the average daily range.
5. Skip if the level is more than one average daily range away.

**Example.** A poor high sits at 1.1075. The value area's top is 1.1050 and price closes above it at 1.1053. ATR is 60 pips, the average daily range 70.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| To the poor high | Buy 1.1053 | 1.1035 (18 pips) | 1.1076 (23 pips) | 1.3R | 44% | 47% |

**On file.** Not tested. Nearest: untouched busiest prices were reached 24.5% of the time against 23.9% for made-up lines (`profile-levels-suite-naked`, UNDERPOWERED).

**Weak points**

- Nearby highs get revisited often anyway. A high hit rate means nothing without a comparison at the same distance.
- "Current value area" isn't defined: yesterday's, or today's so far?
- The spec mainly wants this as a target for other systems, so the revisit rate matters more than the trade.

**First question to test.** Are poor highs and lows revisited more often than ordinary highs and lows at the same distance and age?


# Swing systems

## S1: Multi-day balance breakout

**The idea.** Price goes sideways for a week or more and positions build on both sides. When trading finally moves outside the range, the trapped side has to exit, and the move may run about the height of the range.

**Typical hold:** 3 to 15 trading days.

**How to trade it**

1. Five or more days in a row whose value areas overlap by more than 50%, merged into one profile.
2. A daily close outside the merged value area, and the next day's value area also forms outside.
3. Enter on a retest of the broken edge.
4. Stop at the merged profile's busiest price.
5. Target: the height of the range, projected from the edge.

**Example.** Six overlapping days merge into a value area of 1.0950 to 1.1020, busiest price 1.0988. Price closes at 1.1040, the next day's value forms above, then price comes back to the edge.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| Full projection | Buy 1.1022 | 1.0986 (36 pips) | 1.1090 (68 pips) | 1.9R | 35% | 36% |

**On file.** Only loosely tested. `narrow-day-expansion`, NULL: a single narrow day isn't followed by a bigger one. `failed-auction-volume`, UNDERPOWERED, faded short intraday balances, the opposite trade.

**Weak points**

- Few trades: a week-long balance that breaks cleanly and then retests is rare.
- Waiting for the retest misses breakouts that never look back.
- "Next day's value forms outside" is only known after that day ends.

**First question to test.** After a multi-day balance breaks, does price go further than after an ordinary close of the same size?

## S2: Value migration

**The idea.** If the value area and busiest price step higher three days running, the market is accepting higher prices, not just spiking. Pullbacks to yesterday's value are the entry. Reverse for falling markets.

**Typical hold:** 3 to 10 trading days.

**How to trade it**

1. Three days in a row of higher value area and busiest price.
2. Buy a pullback to yesterday's value-area top or busiest price.
3. Stop below yesterday's value-area bottom, moved up each day.
4. Exit after two days of overlapping value, or at the stop. There is no fixed target.
5. Skip if price is more than 2 x ATR from its 20-day average.

**Example.** Value has risen for three days. Yesterday's value area is 1.1025 to 1.1060. Price pulls back to the top of it.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| Trailing exit | Buy 1.1060 | 1.1022 (38 pips) | none | open | n/a | n/a |

**On file.** `value-migration-daily-nq-es`, NULL on Nasdaq and S&P: rising value didn't predict the next session, including two days running. `value-migration-daily-edge`, NULL: yesterday's edge held no better than nearby lines. FX, gold, three days running and multi-day holds are untested.

**Weak points**

- Three rising days may be plain price momentum under another name. It has to beat the same rule on closing prices.
- With no target, results depend on a few big winners, so many trades are needed to judge it.

**First question to test.** On FX and gold, does three days of rising value add anything beyond three rising closes?

## S3: Weekly value rejection

**The idea.** The weekly version of I1. Price goes outside last week's value area, fails, and closes back inside. The claim is that it returns to the week's busiest price, and often the far edge.

**Typical hold:** 2 to 5 trading days.

**How to trade it**

1. Price trades beyond last week's value area.
2. A daily close back inside: enter towards the weekly busiest price.
3. Stop beyond the furthest point reached outside.
4. Targets at the busiest price, then the far edge.
5. Skip if the weekly value area is narrower than one daily ATR.

**Example.** Last week's value area is 1.0950 to 1.1030, busiest price 1.0985. Price reaches 1.1062, then closes the day at 1.1022.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| To the busiest price | Sell 1.1022 | 1.1065 (43 pips) | 1.0985 (37 pips) | 0.9R | 54% | 55% |
| To the far edge | Sell 1.1022 | 1.1065 (43 pips) | 1.0950 (72 pips) | 1.7R | 37% | 39% |

**On file.** Weekly edges turned price about as often as made-up lines (+0.9 points [-0.9, +2.7], `profile-levels-suite-reject`, NULL). That was first touch, not a daily close back inside. The daily version of the idea, I1, failed.

**Weak points**

- In this example the first target is closer than the stop, so taking half off there gives little reward for the risk.
- At most a few signals per market each month.

**First question to test.** After a daily close back inside, is the weekly busiest price reached more often than a made-up price at the same distance?

## S4: Event-anchored VWAP

**The idea.** Start a VWAP at the minute of a major release. It shows the average price of everyone who has traded since. While price holds above it, buyers are in profit and may defend it. Reverse when price holds below.

**Typical hold:** 2 to 10 trading days.

**How to trade it**

1. Anchor at US inflation, US jobs, the Fed or another central-bank decision.
2. Direction is the side price settles on after the first full session.
3. Enter on the first or second pullback to the line.
4. Stop 1 x ATR beyond it.
5. Target the furthest point reached since the event, then trail.

**Example.** After US inflation data, price settles above the anchored VWAP and reaches 1.1120. It then pulls back to the line at 1.1040. ATR is 60 pips.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| To the post-event high | Buy 1.1042 | 1.0980 (62 pips) | 1.1120 (78 pips) | 1.3R | 44% | 45% |

**On file.** The anchored line is untested. `post-release-momentum-pooled`, NULL: following the first 15-minute move after a US release showed no edge up to three days out.

**Weak points**

- The spec also exits on a daily close through the line. That will often fire before the 1 x ATR stop.
- Few events a year, and the markets react to the same ones together, so four markets aren't four separate samples.
- Another major release often lands inside the holding period.

**First question to test.** Does price turn at the anchored line more often than at a made-up line at the same distance?

## S5: Gap between two value zones

**The idea.** A multi-day profile sometimes has two busy areas with a thin gap between them. Once price is accepted into the gap, there is little to stop it before the other busy area.

**Typical hold:** 2 to 8 trading days.

**How to trade it**

1. A 5 to 20-day profile with two busy areas split by a thin gap at least 1 x ATR wide.
2. Two 4-hour closes inside the gap.
3. Enter towards the other busy area.
4. Stop back inside the area price came from.
5. Target the other area's busiest price.

**Example.** Busy areas sit around 1.0950 (up to 1.0970) and 1.1080 (down to 1.1060), with a 90-pip gap between. Price leaves the lower one and closes twice in the gap, at 1.0990.

| Trade | Entry | Stop | Target | Reward | Chance alone | Break-even |
|---|---|---|---|---|---|---|
| To the other zone | Buy 1.0990 | 1.0965 (25 pips) | 1.1080 (90 pips) | 3.6R | 22% | 23% |

**On file.** Not tested.

**Weak points**

- Whether a profile shows two busy areas depends on how many days you include and how much you smooth it. Fix both before looking at results.
- It is the slow version of I7's flip, so it shares that detection code. If thin zones show nothing in I7, this one starts weaker.

**First question to test.** Once inside the gap, does price reach the other side more often than it crosses an equally wide stretch with normal volume?

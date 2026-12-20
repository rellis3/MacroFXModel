# Stop Guessing Your Daily Bias. Measure It.

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg); self-described ex bank market maker, hedge-fund owner, sells a paid community |
| URL | https://www.youtube.com/watch?v=WUh7nIIRo9g |
| ReelScribe id | j571e9qfy3bk2w0cekgt56730d8mf32g · 15:36 |
| Recorded | unknown (channel started 2025-05; data to 2026-09-28) |
| Processed | 2026-12-20 |

## Lesson
An "intraday bias" is an hour of the day that drifts one way on average over years. MC measures it with a one-input
MultiCharts strategy: long at hour h, out one hour later, one ES contract, no stop; an optimiser runs h = 0..23 and
ranks the hours. He then turns the best hours into a long block and the worst into a short block, optimises a
stop and target, and then shows why that is overfitting: he picked the hours and the brackets on the same years he
scored. The fix he shows is an in-sample/out-of-sample split (pick hours on 2018-2024, run once on 2025-2026). On his
own data **the out-of-sample run is weak**, so the hours he found did not hold. The teaching value is the honest
failure, not the hours.

## Approach
- **Question**: signed mean return per clock hour (CT), ES 60-min bars, full 24-hour session, 2018-01-01 to 2026-09-28.
- **Evidence**: per-hour totals on one contract. Long 22:00-06:00 CT positive "consistently" (he reads it as the overnight
  drift); 09:00 CT (10:00 ET) worst hour, about -$30k over 8 years; 14:00 and 21:00 CT also negative.
- **First strategy (full sample, in-sample)**: long midnight-03:00 CT, short 14:00 (the video's inputs are muddled:
  it also says long 09:00-10:00 and short 06:00-09:00). Net +$75k, PF ~1.0, 49.22% win, average trade $16.72 **before costs**.
  Caption: "Results shown are gross of costs unless stated otherwise."
- **Bracket optimisation**: stop 0-$10k x target 0-$10k in $500 steps = 441 combinations, best by PF (1.08) is stop $4,500 / target $2,000. He calls it illustration.
- **Proper version**: hours chosen on 2018-2024 (avg trade > $6 rule): long 22:00->01:00 CT, short 09:00 CT. Out of sample 2025-2026: "the performance is weak. So we cannot apply that specific set of hours".
- **Kill rule**: in-sample and out-of-sample equity lines must both rise with similar average trade and win rate.
- **Habit**: the same three lines of code work for weekday and month seasonality and for any instrument.

**Not a result by our standards.** Gross only. An ES round trip (commission plus a tick of slippage each side) is
roughly $25-30, larger than the $16.72 gross average trade; the full-sample block is very likely negative net, and PF 1.0
says the same before costs. 24 hours were searched with no multiplicity correction and no interval. The one stable
observation he reports is "the worst hour to be long is 09:00 CT" in both cuts, still gross and unbootstrapped.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Some clock hours carry a directional drift that you can measure (MC) | mechanism | PARTLY ON FILE: `raw-line-touch-clock-hour` NULL ("no time of day makes fading or following a raw line pay", 12 markets); `close-window-momentum` / `-trade` NULL (15:30-16:00 ET drifts slightly down, -0.14 to -0.54 bp, not tradable). An unconditional signed-return-by-hour profile for NQ/ES/gold is not on file |
| 2 | Long 22:00-06:00 CT is positive across the sample, the overnight drift (MC) | mechanism | PARTLY: `overnight-hold-nq` UNDERPOWERED (window 20:00->14:30 UK). See the overnight-drift note |
| 3 | 10:00 ET (09:00 CT) is the worst hour to be long, in both cuts (MC) | mechanism | UNTESTED. Consistent in direction with the high-open/first-hour decline in Cooper et al. (2008), cited in MC's overnight video |
| 4 | A long/short hour-block strategy picked on 2018-24 is weak on 2025-26 (MC) | method | Consistent with our nulls above; his own negative OOS |
| 5 | The same method finds day-of-week and month seasonality (MC) | method | PARTLY: `macro-trend-weekday-weekday` CONTEXT (Tue-Wed +0.8pp continue, trivial); `month-end-rebalance` on file |

## What we could learn
- **Pick on in-sample, run once on out-of-sample; both curves must rise.** ALREADY DO (lockbox, `lookahead-and-oos.md`,
  research-protocol prereg). Independent confirmation; his demo of doing it wrong first is a good teaching sequence (Teach route).
- **Correct for the 24 hours searched.** DO WORSE on his side; ALREADY DO for us (data-rules item 7, Holm/BH in preregs).
- **Gross average trade vs cost per trade is the first screen.** ALREADY DO (results-honesty §3; net first). His $16.72 vs a ~$25-30 round trip is the worked example.
- **Optimising a stop/target grid on the same sample** is a known trap; ALREADY DO the opposite (lesson #27: management
  is judged on placebo entries first; `raw-line-touch-clock-hour` ran both stop-fill models).
- **Measure the calendar with a single-input probe and an optimiser sweep.** We do this in scripts (cell grids with
  BH), not as a strategy-tester sweep. Nothing to adopt.

## Research ideas
- **Not carded alone.** A signed hourly profile (NQ, SPX500, gold, 24 cells, sigma units, Holm, block bootstrap by day,
  IS 2016-2022 / confirm 2023-2026-08) is cheap and descriptive, but our closest tests say direction by hour does not
  pay. It is best run as a by-product of the overnight-segment card (`2026-12-20-overnight-drift-nasdaq.md`), which
  covers the hours with a mechanism. The 10:00-11:00 ET "worst hour" would be one pre-named cell there.

## Routes
- Method -> lessons (ALREADY DO confirmations: IS/OOS pick-then-run, net before gross, multiplicity).
- Teach -> `education/knowledge/LESSON_CANDIDATES.md`: "how an hour-of-day sweep overfits, shown live, then failing out of sample" (proposed line).
- Test -> folded into the overnight-segment card; not carded on its own.

## Quotes
- "this is not a strategy, but it's a measurement tool"
- "Basically, we are building it on the answers, and this is overfitting"
- "it was looking good in sample, but out of sample, the performance is weak"
- "over the past 8 years, the worst hour to be long is 9:00 a.m. Central Time"

# I distilled liquid gold from 9 years of MBO data (largest print of the minute on NQ)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg); ex bank market maker (self-described), sells "The Institutional Protocol" and an MBO-to-MultiCharts "bridge" |
| URL | https://www.youtube.com/watch?v=IeaFAj83Ufg |
| ReelScribe id | j57dn4cr3yn5wz28assvtny5t18mfns7 · 12:32 |
| Recorded | unknown (channel started 2025-05; the data run to July 2026) |
| Processed | 2026-12-20 |

## Lesson
The question is whether the single biggest trade printed in each NQ minute predicts the next move. The data are CME
market-by-order (MBO) records, May 2017 to July 2026, about 3M one-minute bars. The bet is the same everywhere: enter at
the next bar's open, exit after n minutes, no stops, **gross of costs** ("predictability before tradeability"). Following
the aggressor side of a print of 100+ lots earns $1.88 per 1-minute trade, against $0.41 for plain candle continuation.
The win rate is 49%, so the edge is in payoff, not hit rate. Then come three "surprises", all found by sweeping
parameters on the same data:
- the edge builds to a plateau at 13 to 23 minutes and peaks near 19;
- it rises with size from 70 to 190 lots, vanishes above 200 lots and even inverts ("size is exhaustion");
- it lives in RTH (79% of the prints), in prints at the candle wick, and when the resting book is balanced.

Stacking all the filters gives 1,587 trades at $53 gross, profit factor 1.24, with long and short contributing equally.
MC calls this insight, not a strategy, which is right: it is in-sample, gross and filter-stacked.

## Approach
- **Question**: is there information in large aggressive prints, and on what horizon? The baseline is the
  candle-direction bet on identical terms.
- **Evidence**: "basic optimisation" sweeps in MultiCharts: hold 1-30 min; size threshold 10-300 lots in steps of 10 ×
  hold 5-30 min in steps of 5 (180 cells), read sorted by size. Context splits by session, location (wick vs body) and
  book balance. Side split as a drift control.
- **Kill rule**: not stated. He reads "edge below the spread at 1 minute" as untradeable, not as a kill.
- **Habit**: a common unit (average P&L per identical bet) is used as "a pure measure of information"; he separates
  predictability from tradeability.

## Claims
Our t-values are rough estimates, not his. They assume a 15-minute NQ σ of about $1,000 per contract.

| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Candle continuation, 1-minute hold: ~3M trades, +$0.41 a trade, "statistically real, economically nothing" (the spread is 35× bigger) (MC) | mechanism | PARTLY ON FILE: on NQ, 5-minute tick-rule imbalance doesn't lead (`orderflow-lead` NULL, 189 sessions); 1-minute candle continuation itself is UNTESTED here, and it is gross |
| 2 | Following a 100+ lot print, 1-minute: +$1.88 (4.6× the candle), win rate 49% (MC) | trading | UNTESTED on NQ (we have no NQ aggressor-flagged trades; NQ tick ~1 yr is tick-rule only). Aggressor imbalance on 6E/6J doesn't lead at 5/15 min (`orderflow-lead-aggressor` NULL, powered), but that is a bar total, not the single largest print |
| 3 | The edge plateaus at 13-23 min and peaks at ~19: "the market needs 15 to 20 minutes to digest a block trade", against scalping culture (MC) | mechanism | UNTESTED. Consistent with the metaorder-impact literature (impact builds while a parent order executes, then partly reverts). Our `flow-range-flow` found hourly one-sided flow forecasts next-hour *range* marginally (0.9978, below the 1% bar) |
| 4 | Size has a ceiling: nothing below 50 lots; grows 70-190; gone above 200 and inverted at some horizons (blocks, stop cascades reprice then partly reverse) (MC) | mechanism | UNTESTED. 30 thresholds × 6 holds picked in-sample. The inversion is the more interesting half and the least shown |
| 5 | 79% of 100+ prints are in RTH; overnight ones "predict nothing … plumbing, rolls, hedges, spread legs"; RTH 15-min +$24.31 (MC) | mechanism | UNTESTED. The "spread legs" point is a real data trap: calendar-spread and roll legs print as outright size in some feeds (a data-rules check if we ever buy NQ trades) |
| 6 | Location: a whale in the wick (absorbing at the extreme) +$34 at 15 min vs +$8 mid-body (MC) | trading | PARTLY ON FILE: `footprint-absorption` (6E/6J, aggressor flag): flow at the bar extreme h15 +0.003, h60 +0.051, net −0.32R; delta divergence h60 +0.092 [+0.028,+0.163], held in both halves but below the +0.15 bar. His construct is one large print, on NQ |
| 7 | Balanced resting book: the whale predicts; leaning book: nothing ("the informative whale is the one the market didn't see coming") (MC) | mechanism | UNTESTED (we hold no NQ depth history; "balanced" is not defined in the video) |
| 8 | Final stack (100+ lots, RTH, balanced book, wick, 15 min, with the print): 1,587 trades, +$53 a trade, PF 1.24, long and short equal (MC) | trading | UNTESTED. Our estimate t ≈ 2.1 gross; after a $10-19 round trip about t 1.3-1.7, PF near 1.1. Filters were stacked in-sample over at least 4 dimensions |

## What we could learn
- **Predictability before tradeability; gross first** (MC): ALREADY DO, but we always show both (e.g. `footprint-absorption`:
  "gross R about 0 … net −0.29R"). A gross-only result never gets a verdict here (data-rules item 6).
- **Average P&L per identical bet as "a pure measure of information"**: ALREADY DO in standardised form (d in σ, slope
  per SD of flow). Dollar means pool regimes with different σ (2017 NQ ~6k vs 2026 ~22k), so a σ-unit outcome is
  better. DO WORSE on his side, not ours.
- **Win rate 49%, edge in payoff**: ALREADY DO (distribution, not hit rate; lesson #27).
- **Side split as a drift control** ("long and short contribute equally, so not the index drifting"): ALREADY DO (mirror, side split).
- **Read the plateau, not the peak** (13-23 min): ALREADY DO (plateau check in `stats-defaults`). He then picks 15
  anyway, which is fine, but the size and hold sweeps are 180 cells with no multiple-testing count. Counter-example.
- **Filter stacking found in-sample, then reported as "now you know what you should do"**: counter-example of the
  forking-paths problem. Our prereg fixes the stack before scoring, and the lockbox holds the final read.
- **Overnight big prints are roll / spread-leg plumbing**: DON'T DO (no data yet). If NQ trades are bought, add a
  data-rules check: drop spread-leg / implied prints and roll-week blocks before any size statistic.

## Research ideas
- **Card: largest aggressor print per minute, follow vs fade, by size bin** (for `volume-footprints.md`, new Q). Variable:
  the largest single aggressor trade per minute, as a percentile of that hour-of-day's distribution, signed by the
  aggressor flag. Condition: size bins (p90-p99, p99-p99.9, >p99.9), RTH vs overnight, wick vs body. Horizons 1, 5, 15,
  20, 30, 60 min. Noise threshold: same-hour random minutes, and minutes with the same total volume but no outsized
  print, session-block bootstrap. Benchmark: bar-level aggressor imbalance on the same minutes (what `orderflow-lead-aggressor`
  measured), plus the mirror. What it changes: a yes would be the first flow lead on the desk and would justify buying
  NQ trades; a no on 6E/6J closes "follow the whale" on FX futures. **Runs on data in hand**: the 6E/6J Databento trades
  with the aggressor flag (2023-10+), with size bins by percentile because FX futures block sizes differ. NQ needs a
  trades/MBO purchase quote. The size inversion above the top bin is the falsifier to watch.

## Routes
- Test → `volume-footprints.md` card (largest-print follow, 6E/6J first).
- Method → `RESEARCH_METHOD_LESSONS.md`: σ-unit outcomes over dollar means across price regimes; spread-leg / roll prints (data-rules candidate). Both WATCH.
- Knowledge → `education/knowledge/microstructure.md`: block-print information horizon and size ceiling (MC, in-sample, gross).
- Build: nothing.

## Quotes
- "Everything is going to be gross of costs because we are measuring predictability before measuring tradeability" (~3:25)
- "The win rate is 49%. The edge … is in the winners running slightly further than the losers" (~4:30)
- "Size is information up to one point. Past it … size is exhaustion" (~7:00)
- "The informative whale is the one that the market didn't see it coming" (~8:28)

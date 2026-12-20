# The 100-Year-Old GOLD Strategy (Institutions Won't Trade It)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg); self-described ex bank market maker, hedge-fund owner, sells a paid community |
| URL | https://www.youtube.com/watch?v=mUeDgNf84o0 |
| ReelScribe id | j57ep6a35wcjqvkgb8rffmr2mx8mf364 · 14:00 |
| Recorded | unknown (channel started 2025-05; data to 2026-06) |
| Processed | 2026-12-20 |

## Lesson
MC re-tests another YouTuber's gold rule, a false break below a 4-hour low that is reclaimed (Wyckoff spring /
Raschke-Connors "Turtle Soup" / ICT sweep), and declines to trade it because it "is missing a why": no study shows who is
on the other side or why it should keep working. He then shows that equal-dollar-risk sizing (contracts = $10k / stop
distance) lifts the same trade list from Sharpe ~0.44 to ~1.0 and caps the worst loss, citing Moreira & Muir
(volatility-managed portfolios) and "the impact of volatility targeting". He still would not trade it. Two lessons: a
pattern without a mechanism is an observation, not a strategy; and fixed-contract sizing lets a few wide-stop trades
dominate. The second needs care: the sizing did not create edge, it changed how the existing win rate shows up.

## Approach
- **Rules (caption)**: COMEX GC, 4h bars, long only. Candle 2 bearish and breaks candle 1's low; candle 3 bullish and
  closes back above candle 1's low; buy stop at candle 3's high; stop at the pattern low; target 1R; cancel the order if
  price returns to the low first.
- **Evidence (fixed 1 contract)**: Jan 2020-Jun 2026, "realistic cost included", no optimisation: ~600 trades, 57% win,
  PF 1.26, net $149k, max DD 11% of a $500k account ($79k), Sharpe 0.44; largest loss 18x the average loss (~8% of
  account). **Buy and hold gold: $456k.**
- **Evidence (equal $10k risk per trade)**: same ~600 trades, 57% win, same PF; net $644k (beats buy and hold, in the
  market 34% of the time); Sharpe ~1.0; largest loss $19k vs average loss ~$9k.
- **Kill rule**: no mechanism, no live capital, "even if we got incredible backtesting results". A strong why would be,
  e.g., evidence that central banks buy gold at recent lows.
- **Caption disclaimer**: "the entry has no proven academic edge, no out-of-sample testing or further validation was performed".

**Reading the numbers.** All in-sample. The right benchmark for a long-only 1:1 bracket is not buy and hold but
**random long entries with the same stop distances**: in a market that roughly doubled over the window, drift alone
pushes a long 1:1 bracket's win rate above 50% (our rough Brownian-bracket estimate: low-to-mid 50s% for 1-2% stops;
not computed on data). So 57% may be mostly drift. Equal-risk sizing makes every trade ±1R, so the curve becomes
win-rate x count; that is why the Sharpe "doubles". It is a reshaping of an existing edge, not new edge, and the $644k vs
$149k comparison is at different exposure (up to 6 contracts vs 1), so the dollar totals are not comparable. Sharpe is
the fairer comparison and is still in-sample.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | A false break below a low that is reclaimed, entered on the reclaim, wins 57% at 1:1 on GC 4h (MC, re-testing Ruben Villarmosa) | trading | PARTLY ON FILE: `failed-auction-volume` UNDERPOWERED (failed probe of a balance edge, reclaim entry, NQ/ES/YM/RTY/GC/CL 2019-26: all setups -0.35R net, -0.14R gross; mirror -0.35R). Differs: no impulse/balance requirement, 1R target not the far edge, GC 4h only. `gold-night-range-breakout` NULL shows the gold-long trap: longs positive only 2024-26, the drift |
| 2 | Shapes on a chart with no reason behind them are where retail money disappears; a strategy needs a why (MC) | method | ALREADY DO: method lesson #4 (name the edge source) |
| 3 | Equal-dollar-risk / vol-scaled sizing improves risk-adjusted return (Moreira & Muir) (MC) | method | ON FILE, and **we disagree on the return part**: `vol-managed-mm` UNDERPOWERED (NQ Sharpe 0.622 vs 0.628, gain not shown; drawdown -26% vs -55%); `vol-target` VALIDATED for steadier risk with "same Sharpe" (LONG), not more return; `vol-layer-sizing-confirm-a/b/e` VALIDATED (risk steadiness, 1/sigma beats 1/sigma^2) |
| 4 | Vol targeting reduces drawdown and the worst-trade-to-average ratio (MC) | method | ON FILE: `vol-managed-mm` (best drawdown of any arm), `vol-target` (worst month 20-25% smaller) |
| 5 | Sizing works because of volatility clustering (MC) | mechanism | ON FILE: `plans/STYLIZED_FACTS.md` (GARCH persistence) |

## What we could learn
- **A rule needs a named edge source before it is traded.** ALREADY DO in principle (lesson #4), DO WORSE in practice:
  prereg §1 asks for it since lesson #4 but trader-playbook re-tests (`gold-night-range-breakout` §1) still run when the
  source is "forecasting skill" with no counterparty named. Second source for #4 (with QG).
- **Benchmark a long-only bracket against random long entries with the same stops, not buy and hold.** ALREADY DO
  (lesson #27 placebo entries; `gold-night-range-breakout` drift baseline and shifted boxes). His comparison to buy and
  hold is the weaker one.
- **Sizing is a risk tool, not a return tool.** DISAGREE with his framing (Sharpe 0.44 -> 1.0 as an improvement from
  research): our `vol-managed-mm` and `vol-target` show the Sharpe gain does not reliably survive out of sample, and for a
  1:1 bracket equal-R sizing only unmasks the win rate. We agree on drawdown and worst-trade.
- **Compare at equal exposure.** ALREADY DO (vol-matched drawdowns in `stress-filter-hold`, `vol-managed-mm`).

## Research ideas
- Not carded: the gold false-break is close to `failed-auction-volume` (UNDERPOWERED, negative net) and the gold-long drift
  trap is documented. If the owner wants this rule re-tested, the prereg must use random long entries with matched stops
  as the benchmark, both stop-fill models, and report fixed-size and equal-R separately.

## Routes
- Method -> lesson #4 repeat (second source); DISAGREE line on sizing-as-return.
- Knowledge -> `education/knowledge/microstructure.md`: "one pattern, three names" (spring / Turtle Soup / ICT sweep) with its stop-run story and on-file status (proposed).
- Nothing new on the test side: duplicates `failed-auction-volume`, `vol-managed-mm`, `vol-target`.

## Quotes
- "This strategy is missing a why."
- "just this story is not a proven edge"
- "all you have is just an observed market behavior. You still don't have a trading strategy"
- "Our largest losing trade is 18 times as big as our average losing trade"

# MatFinOg: how he approaches problems

Matteo Conti (MC), YouTube `@matfinog`. He says he spent 7 years as a market maker at a large bank (EUR 30M+ P&L) and
now runs a fund that automates every strategy. Grown one item at a time by `learn-intake` (technical lane). One line per
idea, with the notes it came from in brackets (slug without the date). A repeat adds a citation, not a line. 17
long-form items as of 2026-12-20 (the whole long-form channel; 839 Shorts not processed). Ledger:
`education/intake/INDEX.md`. What it means for our analysis: [SYNTHESIS.md](SYNTHESIS.md).

**Read with care:**
- Every video sells his paid community ("The Institutional Protocol").
- His background is not verified.
- No code is shown.
- **Every number he shows is in-sample, mostly gross of costs, with no confidence interval.** The algo video's
  caption says "gross of costs unless stated".

He is useful in two ways: the frames he teaches are usually right, and his backtests often break those same frames,
which makes them counter-examples.

## Framing
- **A strategy needs a "why"** (a mechanism or counterparty) plus an exact entry, exit and size, and must be testable before risk. "A pattern without a why is an observation, not a strategy." Concepts (FVG, sweep, order block) are not strategies. [concept-vs-strategy, trading-explained-grandma, gold-turtle-soup-vol-sizing]
- **Turn the mechanism into predictions, then test the predictions.** Example: the NY Fed dealer-inventory account of overnight drift predicts both *when* (the European open) and *after what* (a red cash day). [overnight-drift-nasdaq]
- **Start from a paper**: take its rules, test them as published, then change one thing at a time. [pead, overnight-drift-nasdaq, trading-explained-grandma, turtles-simple-strategy]
- **Test the belief exactly as stated, then its mirror** (fade the wall, then follow it). [gamma-exposure-ex-market-maker]
- **Predictability before tradeability**: first measure whether the variable leads, at a fixed hold, before building exits. [mbo-whale-prints]
- **A strategy has three parts (entry, exit, sizing); improve sizing before stacking conditions.** [improve-fabervaale-orb]
- **Questions are yes/no and testable.** [trading-explained-grandma, autopsy-retail-trading]
- **Market-maker P&L splits into spread and inventory, depending on liquidity**: FX >90% spread, structured credit >90% positioning, his Nordic equity desk ~70% directional. Inventory has to be backed by client flow. [market-makers-exposed]

## Models
- **Simplest version first.** Every rule is a breaking point ("if your strategy has 50 rules it can break in 50 points"). Add complexity in isolated steps. [turtles-simple-strategy, reintroduce-algo-trading]
- **One fixed bet (fixed hold, no exits) so the exit can't flatter the entry.** [gamma-exposure-ex-market-maker, mbo-whale-prints]
- **Size by account risk over the stop distance** (ATR or range width). [turtles-simple-strategy, improve-fabervaale-orb, gold-turtle-soup-vol-sizing]
- **An alt-data reading must beat "repeat last week" against a public truth before it is traded.** In his example the satellite Cushing reading gets the direction right 72% of the time out of sample, against 58% for persistence. [cushing-satellite-midstream]

## Validation
- **Pick on the in-sample period, freeze, run out of sample once; both equity curves must rise.** His hour-of-day picks failed out of sample and he said so. [intraday-hour-bias, cushing-satellite-midstream, orderflow-automation-delta]
- **An addition must improve both halves of the data, or it's "a coin toss".** [improve-fabervaale-orb, gamma-exposure-ex-market-maker, mbo-whale-prints]
- **History, then resampled histories** (Monte Carlo of the trade list). [trading-explained-grandma, passing-prop-challenges, scale-500k-funded-process]
- **Strategy health gate**: place each strategy's last 10/20/30/50/100 trades in Monte Carlo bands from its own history, switch it off beyond the p99 drawdown and back on when it recovers. Selection on outcome in his pool is not addressed. [scale-500k-funded-process]
- **Chart scrolling is confirmation bias.** [autopsy-retail-trading]
- *His practices we disagree with:*
  - trust the platform backtest, treat every input as a knob to tune [reintroduce-algo-trading]
  - port a failed strategy to other instruments until one works [turtles-simple-strategy]
  - stack filters in sample over ~180 sweep cells with no multiple-testing count [mbo-whale-prints]
  - use drift as the baseline for a two-sided rule, with no placebo lines [gamma-exposure-ex-market-maker]
  - a 20-name surviving large-cap universe with no market benchmark, then drop the losing short leg after seeing it [pead]
  - buy-and-hold as the benchmark for a long-only bracket [gold-turtle-soup-vol-sizing]
  - strategy-of-the-month winners as evidence [scale-500k-funded-process]

## Statistics
- **Know expected return, drawdown and losing streaks in advance; judge a loss against that band.** [autopsy-retail-trading, reintroduce-algo-trading, scale-500k-funded-process]
- **When you add a filter, compare the average trade and check what the dropped trades earned.** [overnight-drift-nasdaq]
- **The average trade decides tradeability, not total profit.** [intraday-hour-bias, overnight-drift-nasdaq]
- **Win rate 49%: the edge is in the payoff.** [mbo-whale-prints]
- **Read the top-k trade share**: in the gamma flip rule the top 20 trades are ~90% of profit. He reads that as "take every signal"; we read it as low power. [gamma-exposure-ex-market-maker]
- *We disagree:* net profit / max drawdown as the decision metric. Max DD is one path's extreme and grows with the window. [improve-fabervaale-orb]

## Costs
- **Gross first, costs only on the final arm.** This is a counter-example: costs should come in at every stage, because they decide which arm survives. Flip rule: $80/trade net after $19. Whale prints: $53 gross. Hour-of-day: $16.72 gross against ~$25–30 round trip. [gamma-exposure-ex-market-maker, mbo-whale-prints, intraday-hour-bias]
- "Stayed profitable after commissions and slippage" is claimed but not shown. [improve-fabervaale-orb]

## Failure modes
- **Optimising hours or stop/target grids on the same sample** ("building it on the answers"). [intraday-hour-bias]
- **Using a number the day before it is released** (EIA). [cushing-satellite-midstream]
- **Fixed-contract sizing lets one wide-stop trade decide the year.** [gold-turtle-soup-vol-sizing]
- **Overnight big prints are rolls, hedges and spread legs**: drop them before any trade-size statistic. [mbo-whale-prints]
- **The gamma centroid is the shadow of price** (it hugs spot; trading it gives ~$3). [gamma-exposure-ex-market-maker]
- **Regime concentration**: Fabio's ORB edge is mostly 2021 onward and "much smaller" back to 2015. [improve-fabervaale-orb]
- **Selective execution destroys the tested edge.** [trading-explained-grandma]
- **Prop-firm marketing hides the denominator**; firms earn from failures. [autopsy-retail-trading, passing-prop-challenges]

## Sayings
- "Complexity hides ignorance." [turtles-simple-strategy]
- "Be the casino, not the gambler." [trading-explained-grandma]
- "Richer in concepts, poorer in dollars." [concept-vs-strategy]
- "Not a regime line, a trigger line." (the gamma flip) [gamma-exposure-ex-market-maker]
- "Size is information up to a point; past it, size is exhaustion." [mbo-whale-prints]
- "Either you automate it or it's not worth trading." [orderflow-automation-delta]
- "That's not a big test, that's an anecdote." [intraday-hour-bias]
- "The harder the data is to collect, the easier it is to find value in it." [cushing-satellite-midstream]
- "The entire strategy is in the calendar." [pead]

<!-- Edition 2026-12-17 (refresh). Previous edition: PAGE_TEXT_2026-10-20.md -->
<!-- Source: the licensed PDF export "Overnight Hold Against Buy And Hold | Additional Materials", supplied by the owner 2026-12-17 -->
<!-- Per-licensee watermarks (zero-width runs) and the page Ref footer stripped — see ../README.md -->
Task 1 Of 1
Part 1, Research Tasks

# Overnight Hold Against Buy And Hold

A research task to carry out yourself, on two markets. It asks whether holding an instrument only overnight beats simply holding it, and then a second question that matters more for a funded account: would the trades survive a prop firm's rules? The task is a pipeline of seven stages, each with a gate, and you finish it owning the pipeline.

22 Minute Read · 7 Chapters · 7 Figures

## By The End You Can
- Say what the task tests, on which two markets, and why the two are expected to disagree.
- Take one-minute data from a broker's clock to UK time, through the weeks when the clocks of two countries disagree.
- Build the strategy and its benchmark on the same footing, and prove the build with the mirror test.
- Charge spread, slippage and financing to every trade, and say which night costs three.
- Measure the result beside buy and hold, with time in market and correlation.
- Export the trades in the Prop Firm Toolkit's format, with a maximum adverse excursion for each, and run the rule check.

## In This Lesson
1. Why This One Is Worth Your Time
2. What We're Testing
3. The Pipeline: Sourcing And Preparing The Data
4. Building The Strategy And Charging Its Costs
5. Measuring It
6. Exporting The Trades And Checking The Rules
7. What You Should Have At The End

1
## Why This One Is Worth Your Time
A funded account is won by a modest return in a particular shape. Whether a set of trades has that shape can be tested before a fee is paid.

This is a research task on two markets, Nasdaq and gold, and its question is its name: overnight hold against buy and hold.

Does holding an instrument only overnight beat simply holding it the whole time? We run it on two markets chosen because they should disagree, then take the trades through the prop firm toolkit to answer the separate question that actually decides funding: would it survive the rules?

The rule: entry at 20:00 UK, exit at 14:30 UK the next day. The data: one-minute bars, called M1, of NAS100 and XAUUSD.

### The Bar For A Funded Account
The bar for a funded account is lower than people think, and it isn't the bar they're training for.

Most traders assume a prop challenge demands a brilliant strategy. It doesn't. It demands a modest return delivered in a particular shape: without tripping a daily loss limit, a drawdown line, or a consistency cap. Those are two completely different problems, and the second one is far more solvable than the first.

That gap is where the opportunity lives. A boring strategy with small, regular, well-behaved returns can pass comfortably while a spectacular one with a single violent drawdown fails on day three. The work below is how you find out which one you're holding, before you pay a fee to find out the expensive way.

What You Risk
One challenge fee. Known in advance. Capped. Identical whether you fail on day one or day thirty.

What actually decides it. Four rules: daily loss, max drawdown, profit target, consistency. Every single one of them is testable on historical trades, for free, before a fee is ever paid. That is the whole point of this task.

### A Challenge Fee Can Be Lost Before The First Trade
People test whether a strategy makes money. They almost never test whether it makes money in the shape the rules allow. An account can be lost by a good strategy meeting a rule nobody modelled, and not only by a bad one.

### You Can Know Your Odds Before You Pay
Run the trade history through the toolkit and you see it directly: which days breach the daily cap, how close the trailing drawdown comes, how many trading days it takes to reach target, and whether one lucky gap is quietly carrying the entire result. That is the difference between an informed attempt and a donation.

### Capital Stops Being Your Ceiling
Once you hold something that survives the rule set on the evidence, the constraint changes completely. You're no longer limited by the size of your own account, and the same tested strategy can be put in front of more than one firm.

### The Method Outlives The Strategy
Whatever this particular test concludes, you finish it owning a repeatable pipeline: source, clean, cost, measure, export, rule-check. Every future idea you have runs through the same machine, and gets an answer in an afternoon rather than a quarter.

> Said plainly. A backtest is evidence, not a guarantee: forward results differ, costs move, and a failed challenge still costs the fee. The purpose here isn't certainty. It's to be wrong on a spreadsheet instead of wrong with your money, and to know which of the two you're looking at before you commit anything.

2
## What We're Testing
One rule, run on two markets that are expected to give different answers.

One rule, two markets, opposite characters.

Enter long at 20:00 UK, exit at 14:30 UK the following session. Compare that against simply buying and holding across exactly the same window. We run it on Nasdaq and gold together because they behave very differently overnight, and the contrast is the interesting part.

Figure 1 — Illustration
### The Two Windows On The UK Clock
The rule, and its mirror, across one day.

The Rule Holds For: 18.5 hours, from 20:00 to 14:30 the next day
The Mirror Holds For: 5.5 hours, from 14:30 to 20:00 the same day
Open At The Rollover: every trade, so every trade pays a night of financing

One day on the UK clock. The rule under test buys at 20:00 and sells at 14:30 the next day. The mirror test buys at 14:30 and sells at 20:00. Between them they cover a whole day, 18.5 hours and 5.5. The United States cash session runs from 14:30 to 21:00 for most of the year, so the rule enters an hour before that session closes and leaves as the next one opens. Every trade is open at 22:00, when a broker charges financing for the night.

The rule holds for 18.5 hours and the mirror for the other 5.5, so between them they cover the whole day. That is what makes the mirror test of stage 3 possible.

Notice also where the rule begins: at 20:00, an hour before the United States cash session closes at 21:00. That hour is part of what you are testing.

### NAS100, Also Listed As US100: Expect Something Here
There is published research on an overnight effect in equity indices. Kelly and Clark (2011) compared the hours when the market is closed with the hours when it is open, on funds that track broad indices, and found the return earned from close to open far higher than the return from open to close. For the Nasdaq-100 fund over 1999 to 2006 the first was positive and the second negative. Lou, Polk and Skouras (2019) found that the overnight and intraday parts of returns each persist for years. The gross result is likely to look reasonably strong. The real question is whether it survives costs.

Two things separate those studies from this task. They measured from the close to the open, which in UK time is 21:00 to 14:30, and they measured funds before any cost of holding. You are testing 20:00 to 14:30, on an instrument that charges for every night held. So put the expectation as a hypothesis people can test and a first beginning point, not as a result waiting to be collected.

### XAUUSD: Expect Much Less
Gold trades close to 23 hours a day, so "overnight" barely means anything, the effect is far weaker, and swap costs bite harder. Do not be disappointed: this leg is a control, not a failure.

> Before you start. If the two instruments reach opposite conclusions, that is the finding. A result that holds on one market and collapses on another tells you the effect is structural rather than universal, which is far more useful than two vague half-answers. Write the divergence up properly rather than treating the gold leg as a write-off.

3
## The Pipeline: Sourcing And Preparing The Data
Seven stages, each with a gate. The first two decide whether every later number means anything.

The pipeline has seven stages. Each stage has a gate. Don't pass it until the gate clears.

The order matters. An error early doesn't produce a slightly wrong answer: it produces a completely fictional one that still looks perfectly plausible. Each stage below carries the single check that catches its own failure mode.

Figure 2 — Illustration
### Seven Stages, Seven Gates
The pipeline, and the check that ends each stage.

| Stage | Gate |
| 01 Source The Data | a known release lands on its minute |
| 02 Prepare It | expected days match trades made |
| 03 Build The Strategy And Its Benchmark | the mirror test adds back up |
| 04 Apply The Costs | gross and net in one table |
| 05 Measure It | both lines on one chart, drawdown under |
| 06 Export For The Toolkit | each market alone, then combined |
| 07 Run The Rule Check | a breach on history is a breach live |

The whole task on one drawing. Seven stages in order, and under each the gate that has to clear before the next begins. The gates matter more than the stages. An error at an early stage does not make the answer a little wrong. It makes it fiction that still looks plausible, and each gate is the one check that catches its own stage's failure.

### Stage 1: Source The Data
The foundation. M1 one-minute data for NAS100, also listed as US100, and for XAUUSD, from the data channel in the server.

Minute resolution specifically: not M5, not hourly. The 14:30 exit sits inside US cash-open volatility, and MAE has to be measured minute by minute later on.

- Find the overlapping date range across both instruments and trim both to that common window. If gold carries three more years than Nasdaq, the comparison is meaningless.
- Before anything else, establish what timezone the source data is actually in. Broker feeds usually run two hours ahead of UTC in winter and three in summer, with their own rules for changing the clocks: not UTC, and not UK time.
- Get that wrong and every entry and exit in the entire backtest is offset by hours. The results will look completely plausible while being fiction.

> Gate. Find a known high-impact release, such as an NFP print, the United States payrolls report, which comes out at 13:30 UK time on a Friday, usually the first Friday of a month. Confirm the volatility spike lands on the exact minute it should. That single check shows a timezone error immediately.

### Stage 2: Prepare It
Where backtests quietly fall apart. Convert to UK local time, and handle the change between winter time and British Summer Time, BST.

UK clocks change on different dates to US clocks, so for three weeks each spring and one each autumn the gap between UK time and the US session shifts by an hour. The 20:00 and 14:30 boundaries must stay fixed in UK local terms throughout: that's the whole reason they're specified that way.

Figure 3 — Illustration
### When The Clocks Disagree
Four weeks of 2026 in which 14:30 in the UK is not the United States open.

Weeks Out Of Step In 2026: 4 (21 days in March and 7 in October)
The United States Opens At: 13:30 UK time in those weeks, and at 14:30 in the rest
The Rule's Exit Stays At: 14:30 UK time all year: that is the test as set

The two countries change their clocks on different Sundays. In 2026 the United States moves on 8 March and 1 November, and the United Kingdom on 29 March and 25 October. For three weeks in March and one in October the gap between them is an hour less, and the United States session opens at 13:30 UK time. The rule's hours are fixed in UK time, so in those weeks its 14:30 exit comes an hour after the open, not at it. A test that converts times with one fixed offset gets those four weeks wrong, and they are the easiest weeks to check.

- Decide and document the fill rule for a missing minute: first tick after, or last tick before. Either is defensible; it just has to be consistent across both instruments and both directions.
- Handle session edges explicitly: Friday 20:00 has no following session so no trade opens; Sunday reopen differs between gold and Nasdaq; half-days around Christmas, New Year, Thanksgiving and Independence Day; broker maintenance gaps.
- Log every skipped or gap-filled day to a separate exceptions file rather than forward-filling quietly. If an edge shows up, you need to prove it isn't an artefact of fifty invented prices.

> Gate. Report total expected trading days against actual trades generated. If those two numbers are far apart, stop and find out why before going a single step further.

4
## Building The Strategy And Charging Its Costs
The strategy and its benchmark are built on the same footing, proved against each other, and then charged for every night they hold.

### Stage 3: Build The Strategy
And its benchmark. Long only, unlevered, fixed notional, one position at a time.

Enter long at 20:00 UK, exit 14:30 UK the following session. No overlapping or pyramiding. Fixed notional so the equity curve isn't distorted by position-sizing effects: we're isolating the overnight effect itself before layering anything on top.

- Use the actual traded price at both timestamps, not a synthetic mid or a bar average, and apply whatever convention you pick identically to the benchmark.
- Build the benchmark on exactly the same footing: continuous buy & hold, same instrument, same notional, same price convention.
- The benchmark starts on the date of the first overnight trade and ends on the date of the last one, not the first and last row of the raw file.

> Gate: integrity check. Run the mirror test: enter 14:30, exit 20:00, to isolate the intraday session return. Overnight plus intraday should roughly reconstruct buy & hold. If the components don't add back up, there's a bug in the pipeline. It costs almost nothing once the rest is built.

"Roughly" has an exact meaning here. Under the rule no trade opens on a Friday evening, so the stretch from Friday 20:00 to Monday 14:30 belongs to neither the rule nor its mirror. It is a third piece. On the example instrument of Figure 6 the rule made +25.1% before costs and the mirror −11.3%. Together they make +11.0%, well short of buy and hold at +26.5%. The weekend stretch made +14.0%, and the three compounded give +26.5% exactly. So check that all three pieces rebuild buy and hold to the last decimal. If they do not, the bug is in your pipeline and not in the market.

### Stage 4: Apply The Costs
Do not skip this. Spread, swap, triple-swap Wednesday and slippage, before believing a single result.

This section decides whether the whole thing is real. Every trade here is held through rollover by definition, so this strategy structurally pays a financing charge on every trade it makes. That is the crux of the entire test.

Set against time in the market, it pays more than buy and hold does. The rule pays for 4 nights in the 74 hours a week it is exposed. A position held all week pays for 7 nights in 168 hours. For each hour of exposure that is 1.3 times as much financing, and 1.9 times where one of the four nights is charged three times over.

- Spread on both legs, entry and exit, ideally wider at 20:00 for gold, where liquidity is thinner outside the main session.
- Overnight swap and financing on every single trade. Check whether triple-swap Wednesday applies. For currencies and metals it usually does, and with four trades a week that is one trade in four carrying three times the cost. For an index, many brokers put the triple charge on Friday night instead, which this rule never holds.
- Slippage on both legs. The 14:30 exit sits right in the US open, where fills can be meaningfully worse than the printed price.

Figure 4 — Illustration
### The Week's Nights
Which nights the rule holds, and which night costs three.

Trades A Week: 4 (Monday to Thursday evenings. Friday has no session after it)
Gold: Triple Charge: 1 trade in 4 (Wednesday night, which the rule holds)
Indices: Triple Charge: often Friday, a night the rule never holds. Check your broker

The nights of a week. The rule opens a trade on four evenings, Monday to Thursday. A broker charges financing each night at the rollover, and on one night a week it charges for three, to cover the weekend. For currencies and metals that night is Wednesday, because those trades settle two days on. The rule is open on Wednesday night, so for gold one trade in four pays three times over. For indices many brokers put the triple charge on Friday night, which this rule never holds. The two markets of the task can therefore carry quite different costs, and only your broker's own specification says which.

> Gate. Produce gross and net side by side in the same table. Gross tells you whether the effect exists at all; net tells you whether it's tradeable. If gross is strong and net is flat, that is not a failed test: it's a real finding, and it should be stated plainly rather than buried.

5
## Measuring It
One table for each instrument, two figures that a table of returns leaves out, and one chart.

### Stage 5: Measure It
One table per instrument. Overnight strategy and buy & hold in adjacent columns, so differences read immediately.

- Total return
- Annualised return (CAGR)
- Max drawdown: % and duration
- Sharpe ratio
- Sortino ratio
- Calmar ratio
- Win rate
- Profit factor
- Avg win against avg loss
- Largest win and largest loss
- Longest losing streak
- Total trades
- Std dev of returns

Data Foundations, Lesson 2, says what most of these measure and how far to trust each one.

### Time In Market
The one that changes the answer. The overnight version is exposed for 18.5 hours in every 24-hour weekday cycle on the four nights it trades, and none of the weekend. Work out true exposure and report return per unit of exposure alongside raw return.

Four nights of 18.5 hours are 74 hours of a week of 168: 44% of the time. Eighty percent of the return on forty percent of the exposure is a better strategy, not a worse one, and the headline number hides that completely.

Figure 5 — Illustration
### Time In Market
Seventy-four hours of a week, against all of it.

Time In Market: 44% (74 hours of the 168 in a week)
Return After Costs: +5.9% (on the example instrument, over two years)
For Each Unit Of Exposure: +13.4% (the same return, divided by the share of time held)

Time in market. The rule holds for 18.5 hours on four nights, which is 74 hours of a week of 168, or 44%. Buy and hold is exposed for all of it, the weekend included. So the two returns are not for the same amount of risk taken, and the task asks for return per unit of exposure beside the raw figure. On the example the rule made +5.9% after costs: divided by 0.44, that is +13.4% for a full unit of exposure, against +26.5% for buy and hold.

### Correlation To Buy And Hold
The one that decides if it's new. Correlate the overnight returns against buy & hold for the same instrument. Near 1.0 and you haven't found something new: just a lower-beta version of the same exposure. Meaningfully lower and something more independent is happening, which makes it far more interesting as a portfolio component.

On the example instrument the weekly returns of the two have a correlation of 0.46. Measure it on returns over the same periods, week against week, and not on the two account lines, which rise together whatever the trades do.

> Gate. Plot both equity curves on one chart per instrument with drawdown underneath. A table hides the shape of the losses in a way a chart doesn't.

Figure 6 — Illustration
### Gross, Net, And Buy And Hold
An example of the finished chart: the lines, and the drawdown under them.

Before Costs: +25.1% (the rule over 416 trades, against +26.5% for buy and hold)
After Costs: +5.9% (costs took 0.04% a trade from an average of 0.06%)
Deepest Drawdown: 7.2% (after costs, against 11.0% for buy and hold)

What the finished chart of stage 5 looks like, drawn for an example instrument and not for either market of the task. Before costs the rule nearly keeps up with buy and hold, with a shallower drawdown. After a spread on every trade and a financing charge on every night, most of that is gone: +5.9% against +25.1%. That is the case the task warns of. Gross says whether the effect exists. Net says whether it can be traded. Both lines belong on the chart, and the drawdown belongs under them.

Figure 6 is that chart for an example instrument. It shows the case the task warns about. Before costs the rule made +25.1% over 416 trades, close to buy and hold at +26.5%, with a shallower drawdown. The average trade made 0.06% and costs took 0.04% of it. After costs the rule made +5.9%.

Nothing about the idea changed between the two lines. A financing charge and a spread did that, on every one of the trades. Your own chart may show the opposite, or show it on one market and not the other. Either way both lines go on it.

6
## Exporting The Trades And Checking The Rules
The trades go to the Prop Firm Toolkit in its own format. The Toolkit then answers the question that decides funding.

### Stage 6: Export For The Toolkit
Exact format. Three columns, in this order. Build the export to match rather than reformatting a generic trade log afterwards. Of the formats the Toolkit reads, this one, % Returns, is the one it marks Preferred.

```
Date,Return %,MAE %
2025-01-02,-1.20,-1.40
2025-01-02,0.30,-0.10
2025-01-03,2.10,-0.20
2025-01-06,-0.50,-0.70
2025-01-06,1.00,-0.60
2025-01-07,0.65,-0.30
```

Date: YYYY-MM-DD, using the trade's entry date, consistent on every row. Multiple rows can share a date, so trades don't need aggregating.

Return %: the net return of the individual trade after spread, swap and slippage. Percentage of position notional, not of account equity, and not cumulative. Signed, so losses are negative.

MAE %: Maximum Adverse Excursion, the furthest the trade ever went against you before it closed. Always negative or zero, never positive.

MAE is the reason the M1 data matters. For a long trade, scan every one-minute bar between entry and exit, find the lowest low across that window, and express it as a percentage move from entry. Do not approximate it from the entry candle's low or the daily low: it will be wrong.

Round to two decimals. No currency symbols, no percent signs inside the cells: just the number.

Figure 7 — Illustration
### One Trade, Minute By Minute
Where the two figures of a row of the export come from.

Return %: +0.65 (the exit against the entry, after costs)
MAE %: −0.30 (the lowest low of 1,110 one-minute bars, at about 04:43)
The Entry Bar's Low: −0.01 (what the entry candle alone would have given)

One example trade, one point a minute from 20:00 to 14:30. Its return is where it ends. Its maximum adverse excursion, MAE, is the furthest it went against the position on the way: the lowest low of every one-minute bar between entry and exit, as a percentage of the entry price. This trade made +0.65% and was 0.30% under water at its worst. Those are the two figures of one row of the export. The low of the entry bar alone would have given −0.01%, which is why the task asks for one-minute data.

The trade of Figure 7 is the last row of the example file: a return of +0.65% and an MAE of −0.30%. Its lowest point came at about 04:43, in the middle of the night, nowhere near the entry bar or the exit. A daily low would not do either: the trade runs across two calendar days and ends before the second is over.

The Toolkit uses the MAE to test the rules on the worst moment of each trade and not only on where it closed. A trade that closed in profit may still have broken a daily loss limit on the way.

> Gate. Run the instruments as separate files first, then combined as a third pass. Combining blends two equity curves into one synthetic portfolio, a legitimate thing to look at, but a different question to how each performs alone.

### Stage 7: Run The Rule Check
The real verdict. In the Prop Firm Toolkit, check the rules that actually fail accounts, not just the headline profit target.

1. Daily loss limit, the account killer. Aggregate trades by day and look for any single day breaching the cap. A strategy can have an excellent Sharpe and still blow an account on one bad overnight gap.
2. Max drawdown. Both the static and trailing versions, since firms differ on which they apply, and trailing is considerably harder to survive.
3. Profit target and time. Not just whether it reaches target, but how many trading days it takes. Getting there in nine months is technically passing and practically useless if there's a time limit.
4. Consistency rules. Many firms cap the share of total profit allowed from a single day. If one enormous overnight gap is carrying the whole result, it fails, however good the equity curve looks.

> Gate: final. If it breaches on historical data, assume it breaches live. The honest response is to change the strategy or the sizing, not to soften the assumptions until it passes. A model tuned to clear the rules on paper is the single most expensive thing you can build here.

7
## What You Should Have At The End
Six things, and an honest answer.

1. A cleaned, timezone-verified M1 dataset for both instruments over a common date window, with an exceptions file listing every skipped or gap-filled day.
2. One comparison table per instrument: overnight strategy against buy & hold, gross and net side by side.
3. Time in market and return per unit of exposure, plus correlation to buy & hold.
4. Equity curves for both, on one chart per instrument, with drawdown plotted underneath.
5. A three-column CSV per instrument in the exact toolkit format, plus a combined third pass.
6. The rule-check verdict: which limits it breaches, how many days to target, and whether a single day is carrying the result.

> The point of all of it. A clear verdict beats a flattering one. If the effect exists gross and dies net, say so. If Nasdaq works and gold doesn't, say that too. The value of this task isn't a strategy: it's the ability to answer "would this actually survive?" about any idea you have from here on, with evidence, before it costs you anything.

### Risk Warning
Educational content only: not financial advice. All content provided within this group is for educational and informational purposes only. Nothing here constitutes financial advice, investment advice, or a personal recommendation. Trading and investing carries significant risk of loss, including the possible loss of all capital. Past performance and backtested results are not indicative of future results. Backtests are subject to assumptions, data errors and survivorship effects, and results achieved historically may not be achievable in live conditions. This group is not regulated by the Financial Conduct Authority. Please seek independent advice from a qualified, FCA-authorised professional before making any investment decisions.

Checkpoint
## Check What You Can Now Do
Seven questions to answer before you start. Answer each one before you open it.

1. The task could have been set on Nasdaq alone. Why is gold in it?
2. Your data is stamped in the broker's time. Name the check that shows whether you have converted it to UK time correctly.
3. The rule made a profit and its mirror made a loss, and together they come to far less than buy and hold. Is there a bug?
4. How many trades a week does the rule make, and how many of them carry a triple financing charge?
5. The rule returns less than buy and hold. Why is that not the end of the comparison?
6. What is the MAE of a trade, and why can it not be read from the daily low?
7. The trades breach the daily loss limit on history, but only twice. What do you do?

## What To Carry Away

### Two Questions
Does it make money, and does it survive the rules? They are different questions, and a funded account turns on the second.

### Gates Before Stages
Clear each gate before the next stage. An early error does not bend the answer. It replaces it with a plausible fiction.

### Fix The Clock First
Know what time your data is in. Check a known release to the minute, and check the weeks when two countries' clocks disagree.

### Gross Beside Net
Charge every night. The rule holds through every rollover. Gross says the effect exists. Net says it can be traded.

### Three Pieces, Not Two
The rule, its mirror and the weekend rebuild buy and hold exactly. If yours do not, the bug is in the pipeline.

### A Clear Verdict
Say what you found. If it lives gross and dies net, or works on one market and not the other, that is the result.

## Disclaimer
Educational content only. Not financial advice. The figures and worked examples in this lesson use simulated data, made for the purpose of example. No figure in this task shows a price of Nasdaq, of gold or of any real instrument: the test on those is yours to run.

Next
Lesson 1
Reading The Daily Vol And Range Forecast
Reading The Daily Vol And Range Forecast: the manual for the daily forecast.

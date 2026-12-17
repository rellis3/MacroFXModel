<!-- Edition 2026-12-16 (refresh). Previous edition: PAGE_TEXT_2026-10-20.md -->
<!-- Per-licensee watermarks (zero-width runs) and the page Ref fingerprint stripped — see ../README.md -->
Quantitative And Macro Insights
Open Interest
Lesson 1
Lesson 1 Of 6
Part 3, Open Interest

# Foundations Of Open Interest

Every futures and options contract that is open is counted, and the count is published. This lesson is about that count: what it is, how a trade changes it, how large the market behind it is, and what people believe it can tell them, set out as ideas you can test.

12 Minute Read · 7 Chapters · 5 Figures

## By The End You Can
- Say what open interest counts, and how it differs from volume.
- Work out what each of the four kinds of trade does to volume and to open interest.
- Say what "notional" means, and how large the derivatives market is by notional and by market value.
- State the four things open interest is said to reveal, as hypotheses, and say how each could be tested.
- Read a grid of open interest by strike and expiry.

## In This Lesson
1. What Is Open Interest?
2. How Contracts Are Created And Closed
3. The Scale Of The Derivatives Market
4. Why Most Traders Miss This Edge
5. What Open Interest May Reveal: Four Hypotheses
6. What Real OI Data Looks Like
7. Your Learning Path

01
## What Is Open Interest?

The derivatives market is one of the largest and most systematically important markets in the world. Open interest is your window into how it operates.

Before we can use open interest as an analytical tool, we need to understand exactly what it represents and why it matters.

Definition
Open Interest (OI) is the total number of outstanding derivative contracts (futures or options) that are currently open and have not been closed, exercised, or expired.

Every futures or options contract requires two parties: a buyer and a seller. When a new contract is created, open interest increases by one. When an existing contract is closed, open interest decreases by one. This simple mechanic contains profound information about market positioning and participant behaviour.

Open interest is not the same as volume. This is a critical distinction that most retail traders miss entirely. Volume measures activity: how many contracts changed hands today. Open interest measures commitment: how many contracts are still being held.

| Metric | What It Measures | Resets Daily? | Tells You About |
| Volume | Number of contracts traded | Yes: starts at zero each day | Activity and liquidity |
| Open Interest | Number of contracts held | No: cumulative total | Positioning and commitment |

Figure 1 — Illustration
### One Contract, Twenty Days, Two Counts
Volume is how much traded. Open interest is how much is still held.

Each panel has its own scale. Open interest began at 12,000 contracts. In the last five days holders close out before the contract expires.

Figure 1 follows one contract for 20 days. Its busiest day was day 12, when 9,150 contracts traded, and open interest fell that day, by 940. The largest change in open interest came on day 16, a fall of 3,120, on a smaller volume. Across the 20 days 127,290 contracts traded, and 50% of them changed nothing: they were positions passing from one holder to another. The two counts rose or fell together on only 9 of the 19 days.

02
## How Contracts Are Created And Closed
Four kinds of trade. Each adds one to volume. Only two change the count.

Understanding how open interest changes requires understanding the four possible scenarios when two parties trade a contract.

Scenario 1: New Contract Created
Buyer Opens New Long + Seller Opens New Short = Open Interest +1 Contract
Both parties are initiating new positions. A new contract is born.

Scenario 2: Contract Closed
Long Holder Closes Long + Short Holder Closes Short = Open Interest -1 Contract
Both parties are closing existing positions. The contract ceases to exist.

The Two Neutral Scenarios
Transfer of Position: When an existing long sells to a new buyer, or an existing short buys from a new seller, open interest stays the same. The contract simply changes hands: one party exits, another enters. Volume increases, but OI is unchanged.

Figure 2 — Interactive
### Four Trades, One Count
Each trade adds to volume. Only two of the four change open interest.

- New Buyer Meets New Seller
- A Long And A Short Both Close
- A Long Sells To A New Buyer
- A Short Buys From A New Seller

Volume Today: 0 (every trade adds one)
Open Interest: 100 (change today: 0)

Press a trade and watch both counts. The day opens with 100 contracts already held. Every trade is one contract changing hands between a buyer and a seller. Arithmetic, not market data.

This is why open interest is so valuable. Rising OI means new positions are being opened. Falling OI means positions are being closed. Volume alone can't tell you this: high volume could be new positions or old positions closing.

Every contract has two sides. A rise of 15,000 in open interest is 15,000 new longs and 15,000 new shorts. The count cannot say which side wanted the trade more. That has to be read from the price, and reading it is a hypothesis: Chapter 5 takes it up.

03
## The Scale Of The Derivatives Market
How large the market behind the count is, and by which measure.

Most retail traders focus exclusively on spot markets: buying and selling the actual asset. They're completely unaware of the massive derivatives market operating alongside it, often with far greater size and influence.

Figure 3 sets the three markets side by side from published totals, and adds the measure that is usually left out.

Figure 3 — Published Figures
### How Large, And By Which Measure
Notional is the amount contracts refer to. Market value is what they are worth.

By Notional: 2.66 times equities and bonds together
By Market Value: 7% of equities and bonds together

Published totals, in US dollars. Equities and bonds: SIFMA, 2026 Capital Markets Fact Book, for the end of 2025. Derivatives traded off-exchange: Bank for International Settlements, for the end of June 2025. The dates are six months apart, and derivatives traded on exchanges are not in the BIS total, so read the comparison as a matter of scale and not to the last trillion.

The derivatives traded off-exchange alone had a notional value of $846 trillion in the middle of 2025: about 2.7 times the combined size of global equity and bond markets. This isn't a peripheral market. It's the market where institutions hedge risk, express macro views, and manage enormous portfolios.

Notional is the amount a contract refers to, not what it is worth. A contract on 1,000 units of something priced at $50 has a notional of $50,000. It may take a few thousand dollars of margin to hold, and on the day it is opened it is worth nothing to either side. So the notional total says how much the market's contracts refer to. What they are worth is the second number: about $22 trillion, or 7% of the equity and bond markets together. Both numbers are true. Know which one you are being quoted.

When a pension fund needs to hedge currency exposure, they use derivatives. When a bank manages interest rate risk, they use derivatives. When a hedge fund wants leveraged exposure to an index, they use derivatives. The real institutional activity happens here.

Hedging Activity
Institutions use options to protect portfolios. Large put positions at specific strikes show where protection has been bought. Whether that marks where the "smart money" sees risk is a reading to test.

Leverage And Exposure
Futures provide efficient exposure with margin. Open interest shows where leveraged positions are concentrated.

Market Making
Dealers hedge their books dynamically. The idea that their activity around key strikes shapes how price moves there is taken up, and tested, in Lesson 5.

04
## Why Most Traders Miss This Edge
The data is public. Few look at it.

Open interest data is publicly available. It's not hidden, not expensive, not restricted. Yet the vast majority of retail traders never look at it. Why?

Education Gap
Retail education focuses on chart patterns and indicators. Derivatives analysis is rarely taught, creating a structural blind spot.

Complexity Barrier
Options data requires understanding strikes, expirations, and Greeks. Most traders avoid what they don't immediately understand.

Platform Limitations
Retail platforms emphasise price charts. OI data requires going to exchanges directly: an extra step most won't take.

CFD/Spot Focus
Many retail traders use CFDs or spot markets, never realising that futures and options data is directly relevant to their trading.

The Information Asymmetry
Institutions see OI data, analyse positioning, and trade accordingly. Retail traders draw lines on charts without any awareness of the massive option structures sitting at key levels. This isn't a level playing field, but it can be, once you know where to look.

05
## What Open Interest May Reveal: Four Hypotheses
What open interest is said to show. Each is an idea to test, and this block tests them one by one.

When you know how to read it, open interest data offers ideas that price charts simply cannot. Each of the four below is a hypothesis: a place to start, to be tested in the lessons that follow and on your own market.

Support And Resistance Levels
Large concentrations of put OI may act as support, and large call OI as resistance. These aren't arbitrary lines: they're levels where real money is positioned. Lessons 4 and 5 put the idea to work.

Price Magnets
Near expiration, price is often said to drift to the strikes with maximum pain for option holders. OI shows where those strikes are. Lesson 4 looks at the idea.

Trend Confirmation
Rising price with rising OI: new positions are being opened as price climbs (read as a healthy trend). Rising price with falling OI: positions are being closed, often shorts buying back (read as a weak rally). OI gives a move its context.

Gamma Acceleration
When price breaks through levels with concentrated OI, dealer hedging may add to the move. Understanding gamma shows where that could happen. Lesson 5 takes it up.

Example: interpreting OI and price action. Scenario: price rises from 100 to 105.

| Case | What Open Interest Did | The Usual Reading |
| Case A | OI increases by 15,000 contracts | New positions opened into the rise: trend likely to continue |
| Case B | OI decreases by 15,000 contracts | Shorts covering: rally may be exhausted |

Same price move, two different readings. Both are hypotheses.

Figure 4 — Diagram
### Price And Open Interest Together
Four cases, and the reading usually given to each.

Price Up, Open Interest Up
New positions are being opened as price rises. Read as: buyers are pressing, the rise has support.

Price Up, Open Interest Down
Positions are being closed as price rises. Read as: shorts are buying back, the rise may tire.

Price Down, Open Interest Up
New positions are being opened as price falls. Read as: sellers are pressing, the fall has support.

Price Down, Open Interest Down
Positions are being closed as price falls. Read as: longs are selling out, the fall may tire.

A day's move in price and its change in open interest, taken together, make four cases. Each has a reading that is usually given to it. Each reading is a hypothesis: make the same four counts on your own market before leaning on it.

Figure 4 holds the usual reading of all four cases. Each is a hypothesis and a starting point. Make the same four counts on your own market before leaning on the reading: after each kind of day, how often did the next day move the same way?

Whether a move carries on or fades is one of the first questions of quantitative finance. Its simplest tools are time-series models such as ARMA and ARIMA, which are very basic models, and trend following is the same question put to work as a strategy.

06
## What Real OI Data Looks Like
Where the data is published, and what it looks like.

Your Destination
The CME Options Open Interest Heatmap
This is the tool you'll learn to navigate. It is free with a login, and used by institutions worldwide. Here's a preview of what you're working towards.

The Chicago Mercantile Exchange (CME) provides an options heatmap that visualises open interest across all strikes and expirations. It is free, and since at least December 2026 its page asks for a free login before it shows the grid. This is the same data institutions use, and in the next lesson, you'll learn exactly how to access and read it.

This lesson first carried two pictures of the CME's own screen here. They are the exchange's pictures and are not reproduced. What they showed is described, and Figure 5 is a grid of the same kind.

Navigation Path: the CME interface lets you drill down by Asset Class, then Product Family, then Product. The old page went to Foreign Exchange, then FX Majors, then EUR/USD (6E). Lesson 2 walks through it step by step.

The Heatmap Grid: Strikes run vertically, in the left column. Expirations run horizontally, one date to a column. C = Calls, P = Puts. The highlighting shows OI concentration: the darker the cell, the more contracts. You're looking at where option positions are held.

Figure 5 — Interactive
### What An Open Interest Grid Looks Like
A grid of the kind the exchange publishes: one cell for each strike and expiry.

Calls: open interest, in contracts
| Strike | 2 Weeks | 1 Month | 2 Months | 3 Months |
| 1.1100 | 670 | 640 | 320 | 150 |
| 1.1050 | 920 | 350 | 370 | 350 |
| 1.1000 | 5,560 | 3,910 | 630 | 310 |
| 1.0950 | 620 | 190 | 470 | 80 |
| 1.0900 | 280 | 270 | 90 | 170 |
| 1.0850 | 80 | 150 | 120 | 90 |
| 1.0800 | 130 | 100 | 40 | 40 |
| 1.0750 | 50 | 100 | 30 | 60 |
| 1.0700 | 130 | 70 | 20 | 30 |

Switch between calls and puts. Strikes run down the side and expiries across the top. The stronger the shade, the more contracts are open at that strike and expiry. The market is taken to be trading at 1.0900.

In the grid of Figure 5 the calls are heaviest at 1.1000 in the nearest expiry, with 5,560 contracts, and the puts at 1.0800, with 5,390. One sits above the market and one below it. Lesson 4 calls such concentrations walls, and asks what they do.

What You're Seeing
Each cell shows the open interest at a specific strike price and expiration date. The strength of the shade shows concentration: stronger cells = larger positions. In Figure 5, notice how certain strikes have significantly more OI than others. On a real grid these aren't random: they're levels where large positions have been taken. We'll teach you how to interpret these patterns in Lessons 4 and 5.

Don't worry if this looks overwhelming right now. By the end of Lesson 2, you'll be navigating this interface confidently. By Lesson 4, you'll be identifying walls, magnets, and key levels. By Lesson 6, you'll be incorporating this data into your trading process.

07
## Your Learning Path
Five more lessons, each built on this one.

This lesson established the foundation. You now understand what open interest is, how it works mechanically, and why it matters. The remaining lessons will build on this foundation systematically:

| Lesson | Topic | You'll Learn |
| 02 | Reading the CME | How to access and navigate professional-grade OI data |
| 03 | Futures to CFD Conversion | Translating futures strikes to levels you can use on any chart |
| 04 | The Open Interest Matrix | Walls, max pain, magnetism, and the analytical framework |
| 05 | Gamma & Dealer Dynamics | How hedging activity creates predictable price behaviour |
| 06 | Trading Frameworks | Systematic approaches to incorporating OI into your process |

The next lesson is Reading the CME.

Checkpoint
### Check What You Can Now Do
Six questions. Answer each one before you open it.

1. A contract trades 9,000 times in a day and open interest ends the day where it began. How can that be?
2. A long sells her contract to a trader who has no position. What happens to volume, and to open interest?
3. Open interest rises by 15,000. How many new longs is that, and how many new shorts?
4. The derivatives market is quoted as $846 trillion. Of what, and what is it worth?
5. Price rises and open interest falls. What is the usual reading, and what do you need before relying on it?
6. On a grid of open interest, what do the rows, the columns and the shade show?

## Key Takeaways

What It Counts
Open interest is the total number of outstanding contracts that haven't been closed, exercised, or expired

Not Volume
OI is not Volume: volume measures activity, OI measures commitment and positioning

Rising And Falling
Rising OI means new money entering; falling OI means positions being closed

Notional Is Not Value
By notional value the derivatives market ($846 trillion off-exchange) is larger than the equity and bond markets together. By market value it is far smaller. Know which measure is being quoted

Four Hypotheses
OI reveals support/resistance, price magnets, trend health, and potential acceleration zones

A Blind Spot
Most retail traders ignore OI entirely. Understanding it removes a blind spot. Whether it gives you an edge is something to test

Public Data
The CME publishes professional-grade OI data through its options heatmap. The tool is free, and since at least December 2026 it asks for a free login first

Disclaimer
Educational content only. Not financial advice. The figures and worked examples in this lesson use simulated data, made for the purpose of example. Figure 3 uses four published totals, with their sources and dates given under it.

Previous: Lesson 5, Position Sizing With Volatility
Next: Lesson 2, Reading The CME: Data Access
The count is public. The next lesson goes to where it is published and reads it.

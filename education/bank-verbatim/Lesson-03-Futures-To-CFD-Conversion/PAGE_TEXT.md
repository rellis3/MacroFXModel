<!-- Edition 2026-12-16 (refresh). Previous edition: PAGE_TEXT_2026-10-20.md -->
<!-- Per-licensee watermarks (zero-width runs) and the page Ref fingerprint stripped — see ../README.md -->
Quantitative And Macro Insights
Open Interest
Lesson 3
Lesson 3 Of 6
Part 3, Open Interest

# Futures To CFD Conversion

The grid of Lesson 2 is marked in futures prices and your chart is not. This lesson is the gap between the two: where it comes from, how large it should be, how to measure it without fooling yourself, and how to take it off a strike.

14 Minute Read · 9 Chapters · 4 Figures

## By The End You Can
- Say why a strike from the exchange's grid cannot be drawn as it stands on a spot chart.
- Work out roughly how large the basis should be from two interest rates and the days left, and which way it goes.
- Convert a strike to a level on a spot or CFD chart.
- Say why the two prices must come from the same moment, and what a late futures quote does to the sum.
- Pick the right future for a column of the grid.
- Convert a yen strike, and say which kind of index CFD you trade.

## In This Lesson
1. Why You Can't Just Copy The Strikes
2. What Causes The Difference?
3. Converting Strikes To Spot Levels
4. Where To Get The Prices You Need
5. Handling Inverted Pairs (JPY)
6. Indices, Gold, And Oil
7. Putting It All Together
8. Conversion Cheat Sheet
9. Now You Can Read The Map

Before this lesson: Lesson 2, Reading The CME: Data Access.

01
## Why You Can't Just Copy The Strikes

CME strikes are in futures format. You trade spot or CFDs. Here's how to bridge the gap and plot the levels on your charts.

You've found the CME heatmap. You see massive open interest at EUR/USD strike 1.1500. You open your trading platform, draw a line at 1.1500, and wait for price to react.

But price never gets there. Or it blows right through. The level seems useless.

This isn't because the data is wrong: it's because you're comparing apples and oranges. The CME shows futures prices. Your broker shows spot prices. They're related, but they're not the same number.

The Core Issue
Futures prices differ from spot prices by a component called the "basis." To use CME data on a spot/CFD chart, you must convert the strikes using the current basis.

Figure 1 sets the futures price and the spot price of one moment side by side, each on its own scale. The gap between them is the basis.

Figure 1 — Illustration
### One Market, Two Scales
The exchange's grid is marked in the left-hand scale. Your chart is marked in the right.

The same market on two scales. A level on the left is level with the price 20 pips lower on the right, all the way up. So the future at 1.1520 and spot at 1.1500 are one and the same moment, and a strike of 1.1600 belongs at 1.1580 on a spot chart.

In this example, futures trade at a 20-pip premium to spot. This gap must be accounted for.

02
## What Causes The Difference?
Two interest rates and a number of days.

The basis exists because futures contracts have an expiration date, while spot is immediate. The difference reflects the cost of carry: primarily interest rate differentials between the two currencies.

Interest Rate Differential
If USD rates are higher than EUR rates, holding EUR means forgoing USD interest. Futures price this in: the EUR/USD future stands at a premium to spot. If EUR rates are the higher, it stands at a discount.

Time To Expiration
The basis shrinks as expiration approaches. At expiry, futures and spot converge. Far-dated contracts have larger basis.

Supply And Demand
Market positioning can temporarily push futures above or below fair value, creating additional basis variation.

The size of the basis is a sum, not a mystery. The price of a currency future is spot, scaled up by the interest on one currency and down by the interest on the other, over the days left to expiry. For EUR/USD the dollar rate scales it up and the euro rate scales it down.

The future = Spot × (1 + dollar rate × days ÷ 360) ÷ (1 + euro rate × days ÷ 360)
Spot at 1.1500, dollars at 4%, euros at 2%, 32 days left:
1.1500 × 1.003556 ÷ 1.001778 = 1.1520

Those two rates are round example rates. They give the example its 20 pips. A quicker sum lands in the same place: spot, times the gap between the rates, times days over 360. Here that is 1.1500 × 2% × 32 ÷ 360 = 0.0020. Keep that sum. It is the check on any basis you measure.

Figure 2 — Interactive
### A Year Of The Front Contract's Basis
The sign, the running off and the jump at each new contract.

The Gap Between The Two Interest Rates: Dollar rates 2 points higher
With 32 Days Left: +20 pips (where the dot sits on the first contract)
A New Contract Starts At: +58 pips (with 91 days to run)
It Runs Off By: 0.64 of a pip a day (all the way to nothing at expiry)

Move the gap between the two rates. Four quarterly contracts, one after another, with spot held at 1.1500 so that only the carry shows. When dollar rates are the higher, the EUR/USD future stands above spot. When euro rates are the higher, it stands below. Either way it runs to nothing at expiry, and the next contract starts with three months of carry.

Three things to read off Figure 2. The sign: with dollar rates the higher, the future stands above spot, and with euro rates the higher it stands below. The running off: the example's 20 pips goes at about 0.64 of a pip a day, steadily, to nothing at expiry. And the jump: when one contract expires, the next takes over with three more months of carry. In the example a new contract starts about 58 pips above spot, and on the day the front contract stands at 20 the next one stands at about 78.

The Good News
You don't need to calculate theoretical fair value. You just need to measure the current difference between the futures price and spot price. This is a simple subtraction that gives you the live basis.

Measure it, then check it against the sum. If the two are far apart, the fault is in the prices you used. Chapter 4 shows the two usual faults.

03
## Converting Strikes To Spot Levels
Take the basis off the strike.

The conversion is straightforward once you understand the concept. Here's the formula:

Conversion Formula
Spot Level = Futures Strike − Basis
Where Basis = Current Futures Price − Current Spot Price

Let's break this down step by step with an example.

Example: converting EUR/USD strikes. Given: CME 6E Futures trading at 1.1520, your broker's EUR/USD spot at 1.1500, and a strike you want to convert at 1.1600.

Step 1: Calculate the basis
Basis = 1.1520 − 1.1500 = +0.0020 (+20 pips)
Step 2: Apply to the strike
Spot Level = 1.1600 − 0.0020 = 1.1580
Draw your line at 1.1580 on your spot chart.

Figure 3 is the same sum as a calculator. It opens on this example and takes any three prices you type.

Figure 3 — Interactive
### Convert A Strike
Two prices and a strike in. The level for your chart out.

Current Futures Price: 1.1520
Current Spot Price, From Your Broker: 1.1500
CME Strike You Want To Convert: 1.1600

Spot Equivalent Level: 1.1580 — 1.1600 − 0.0020 (Strike − Basis)
The Basis: +0.0020 — 1.1520 − 1.1500 (Futures − Spot)
The Exact Answer: 1.15799 — the strike scaled by spot over the future: 0.00001 away

Type the future's price, spot and a strike. Take the two prices at the same moment, for the future named above the strike's column. Subtracting the basis moves every strike by the same amount. The exact answer scales the strike instead, and for strikes anywhere near the market the two agree to a small fraction of a pip. Arithmetic on what you type, not advice.

Subtracting the basis moves every strike by the same 20 pips. Strictly, the conversion is a scaling: the strike times spot over the future. For the strike of 1.1600 that gives 1.15799, about 0.1 of a pip from the simple answer. For a strike as far off as 1.2000 the two differ by 0.8 of a pip. Use the subtraction.

04
## Where To Get The Prices You Need
Two prices from one moment, and the right future.

To calculate the basis, you need both the current futures price and the current spot price. Here's where to find each:

Futures Price
CME Group website: the same place you get OI data. Look for "Last" or "Settlement" price on the contract page. TradingView also shows CME futures (6E, 6B, etc.). Both show them late unless you pay for live prices: see below.

Spot Price
Your broker's platform: Use whatever price feed your broker shows. This is the price you'll actually trade at, so it's the relevant reference.

Use Matching Timeframes
Capture both prices at the same moment. The basis itself hardly moves in a day, but the two prices it is measured from do. If you grab futures at 9am and spot at 3pm, your calculation will be off by as far as the market moved in between. Do it simultaneously: even a few minutes is enough to spoil it.

Here is the catch. The exchange says of the quotes on its own site: "Prices are delayed at least 10 minutes." TradingView shows the CME's data free with a 10-minute delay, and live only as a paid extra. Your broker's spot price is live. Put a futures price that is ten minutes old beside a spot price from this second, and the difference is not the basis. It is the basis plus whatever the market did in the last ten minutes.

Figure 4 — Interactive
### A Late Quote Is Not A Basis
The same market, read with a futures price that arrives late.

The Futures Quote Is: 10 minutes late
Lines: What you would measure · The true basis

What You Would Measure: +15 to +28 pips (across the hour, minute by minute)
The True Basis: +20 pips (at every minute of the hour)
Furthest From The Truth: 7.6 pips (the worst single reading)

Set how late the futures quote is. One hour of a market in which the future is exactly 20 pips above spot at every minute. The line is the future's price from some minutes ago, less spot now: what you get by reading a late futures quote beside a live spot price. With a live quote the line lies flat on the truth.

In Figure 4 the true basis is 20 pips at every minute. Read with a futures quote 10 minutes late, it comes out anywhere from 15 to 28 pips, and the worst reading is 7.6 pips out. Nothing about the basis changed. Only the timing did.

There are three ways to get a basis you can trust.
- Two live prices. If your broker or your platform gives you the future live, read both prices at once.
- Two prices equally late. If both come with the same delay, their difference is the basis as it stood that many minutes ago. That is good enough, because the basis hardly moves.
- The sum. Work out spot, times the rate gap, times days over 360, and hold your measurement up against it. A measured basis several pips from the sum means the two prices were not from the same moment.

Pro tip: TradingView lets you view both CME futures and spot FX on the same screen. Create a layout with both and calculate the basis visually, once you have made sure the two prices are equally fresh.

Use the right future as well. Each column of the grid sits under a named future (Lesson 2, Figure 2), and it is that future's price you need. On the exchange's grid of 4 August 2025 every August expiry sat under the September future. What a chart calls the front contract may be a different one, and one contract out is the size of the jump in Figure 2: about 58 pips in the example.

05
## Handling Inverted Pairs (JPY)
One pair is quoted the other way up.

Most CME FX futures are quoted the same way as spot. But there's one major exception: Japanese Yen.

JPY Inversion
CME quotes Yen as JPY/USD (dollars for one yen), while retail platforms quote USD/JPY (yen for one dollar). You need to invert the CME price before calculating basis.

Example: converting JPY strikes. Given: CME 6J (JPY/USD) trading at 0.006700. This means 1 JPY = 0.0067 USD.

Step 1: Invert to get USD/JPY equivalent
USD/JPY = 1 ÷ 0.006700 = 149.25
Step 2: Compare to your broker's USD/JPY spot
Spot: 149.72. Basis = 149.25 − 149.72 = −0.47
Step 3: Convert a CME strike
CME strike: 0.006650 (JPY/USD format). Inverted: 1 ÷ 0.006650 = 150.38. Spot level: 150.38 − (−0.47) = 150.85

The basis is negative here, and that is the right way round. With dollar rates above yen rates (4% and 0.5% in this example, with 32 days left) the yen future stands above spot when both are priced in dollars for one yen. Turn both upside down and the order flips: the future stands below your USD/JPY spot. Taking a negative basis off a strike moves the level up, from 150.38 to 150.85.

Simplification
Once you've calculated the basis in USD/JPY terms, you can apply it directly to inverted strikes. Invert all the CME strikes you care about first, then subtract the basis from each. The math is the same, just with an extra inversion step upfront.

06
## Indices, Gold, And Oil
The same sum with a different carry.

FX isn't the only market with a basis. Equity indices, gold, and crude oil all have differences between futures and spot/CFD prices.

| Market And CME Symbol | What Sets The Basis | Notes |
| S&P 500 (ES) | The interest rate less the dividends, over the days left | Futures typically trade at premium to SPX cash index |
| Nasdaq 100 (NQ) | The same, with smaller dividends | Same dynamic as S&P; premium varies with rates |
| Gold (GC) | The interest rate, over the days left | Futures usually at slight premium; contango is common |
| Crude Oil (CL) | Storage, interest and how scarce oil is today | Can be contango or backwardation; check curve structure |

The sizes follow from the same sum. In round example numbers: an index at 6,000, interest at 4%, dividends at 1.5% a year and 60 days to expiry give 6,000 × 2.5% × 60 ÷ 360 = 25 points. Gold at $3,000 with the same rate and the same days gives $20. Halve the days and both halve. That is why a single "typical" figure does not hold.

The conversion process is identical: find the current futures price, find the equivalent spot/CFD price on your platform, calculate the difference, and apply it to the strikes you want to plot.

Index CFDs
Retail brokers price index CFDs (US500, US100, etc.) in one of two ways. A futures CFD follows the futures price, and against it the basis is very small: sometimes just a few points. A cash CFD follows the cash index, and against it the whole carry has to come off. Always verify which you have with your specific broker.

07
## Putting It All Together
Six steps, and when to do them again.

Here's the complete workflow for converting CME strikes to usable levels on your chart:

1. Pull up the CME heatmap: Identify strikes with significant OI that you want to track
2. Note the current futures price: of the future named above the strike's column, from CME or TradingView
3. Note your broker's spot price: from the same moment as the futures price, not merely the same time on your clock
4. Calculate the basis: Futures minus Spot
5. Convert each strike: Strike minus Basis = Spot Level
6. Plot on your chart: Draw lines at the converted levels

Recalculate Regularly
The basis isn't static. It runs off a little every day as the contract approaches expiration, and it jumps when the contract changes. Recalculate at least once per session, and always after a new contract takes over. A basis from the wrong contract, or from two prices that were not taken together, can put your levels 10 pips or more off target.

Efficiency tip: Most traders focus on 3-5 key strikes at any given time: the largest call wall, the largest put wall, and max pain (covered in Lesson 4). You don't need to convert every strike, just the ones that matter.

08
## Conversion Cheat Sheet
Three cases on one card.

| Case | What To Do |
| Standard Pairs (EUR, GBP, AUD, etc.) | Spot Level = CME Strike − (Futures Price − Spot Price) |
| Inverted Pairs (JPY) | Step 1: Invert CME price: 1 ÷ (CME JPY/USD). Step 2: Calculate basis in USD/JPY terms. Step 3: Invert strike, then subtract basis |
| Indices And Commodities | Same formula as FX: Spot Level = CME Strike − Basis. Basis is close to nothing against a futures CFD, and the whole carry against a cash CFD |

09
## Now You Can Read The Map
The levels are on your chart. What they mean comes next.

You now have the complete toolkit to access CME data and convert it to levels you can actually use. The next step is learning what those levels mean: which strikes matter, why certain concentrations are called walls, and how to pick out the levels that may influence price.

Lesson 4 introduces the Open Interest Matrix: the analytical framework for interpreting OI data and identifying actionable levels.

| Lesson | Topic |
| 01 | Foundations of Open Interest |
| 02 | Reading the CME & Data Access |
| 03 | Futures to CFD Conversion |
| 04 | The Open Interest Matrix |
| 05 | Gamma & Dealer Dynamics |
| 06 | Trading Frameworks |

The previous lesson is Reading the CME. The next lesson is The Open Interest Matrix.

Checkpoint
### Check What You Can Now Do
Six questions. Answer each one before you open it.

1. The grid shows heavy open interest at 1.1600. The future is at 1.1520 and your broker shows spot at 1.1500. Where does the level go on your chart?
2. Dollar rates are 2 points above euro rates and the contract has 32 days left. With spot at 1.1500, about how large should the basis be, and which way?
3. You read the future from a free chart and spot from your broker in the same second, and the basis comes out several pips away from the sum. What is the likeliest reason?
4. You convert a strike from a column that sits under the next contract, using the front contract's price. Roughly how wrong is the level?
5. The yen future trades at 0.006700. What is that in USD/JPY terms, and on which side of your USD/JPY spot should it stand when dollar rates are above yen rates?
6. Your index CFD and the future show almost the same price. Which kind of CFD is it, and what does that do to the conversion?

## Key Takeaways

Two Scales
Futures are not spot: CME strikes are in futures format; direct plotting on spot charts won't work

The Basis
The basis is the difference between futures and spot, driven by interest rate differentials and time to expiry

The Formula
Conversion formula: Spot Level = Futures Strike − Basis

One Moment
Calculate basis by subtracting spot price from futures price at the same moment

The Yen
JPY is inverted: CME quotes JPY/USD; invert to USD/JPY before calculating

Index CFDs
Index CFDs come in two kinds. A futures CFD tracks futures, making conversion simpler (smaller basis). A cash CFD tracks the cash index, and the whole carry has to come off

Do It Again
Recalculate the basis regularly: it runs off a little each day as expiration approaches, and it jumps when the contract changes

A Few Strikes
Focus on converting only the key strikes: call walls, put walls, and max pain

Disclaimer
Educational content only. Not financial advice. The figures and worked examples in this lesson use simulated data, made for the purpose of example. The two statements about delayed quotes were read on the exchange's and the chart provider's own pages on 3 December 2026.

Previous: Lesson 2, Reading The CME: Data Access
Next: Lesson 4, The Open Interest Matrix
The levels are on your chart. The next lesson asks which of them matter.

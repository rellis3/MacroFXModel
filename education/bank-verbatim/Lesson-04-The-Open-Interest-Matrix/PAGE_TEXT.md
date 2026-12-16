<!-- Edition 2026-12-16 (refresh). Previous edition: PAGE_TEXT_2026-10-20.md -->
<!-- Per-licensee watermarks (zero-width runs) and the page Ref fingerprint stripped — see ../README.md -->
Quantitative And Macro Insights
Open Interest
Lesson 4
Lesson 4 Of 6
Part 3, Open Interest

# The Open Interest Matrix

Three levels come out of one expiry: a wall of calls above, a wall of puts below and max pain between them. This lesson finds each on one example matrix, puts them on a chart, and sets out the claims made for them as hypotheses you can test.

16 Minute Read · 10 Chapters · 4 Figures

## By The End You Can
- Find the call wall and the put wall of an expiry, and say how far each stands out.
- Say what the hedging story needs to be true, and why open interest alone cannot tell you.
- Work out max pain as a sum over the prices the market could finish at.
- Put the levels on a spot chart.
- Say what you would count on your own market to test each claim.
- Work out the put/call ratio, and say what it does and does not show.

## In This Lesson
1. From Data To Actionable Levels
2. Resistance From Above
3. Support From Below
4. The Price Magnet
5. Mapping The Battlefield
6. Reading The Heatmap For Key Levels
7. Put/Call Ratio And OI Skew
8. Tracking Changes In Open Interest
9. The OI Analysis Checklist
10. The Mechanics Behind The Walls

Before this lesson: Lesson 3, Futures To CFD Conversion.

01
## From Data To Actionable Levels
Walls, magnets, max pain, and a framework for picking out the levels that may matter.

You can now access CME data and convert strikes to spot levels. But you're staring at thousands of contracts across dozens of strikes. Which ones actually matter?

The Open Interest Matrix is a framework for identifying the key levels that may influence price. It's built on four core concepts: Call Walls, Put Walls, Max Pain, and Magnetism. Understanding these turns raw OI data into levels you can test.

Call Walls
Strikes with massive call OI that are said to act as resistance. The claim: price tends to stall or reverse here.

Put Walls
Strikes with massive put OI that are said to act as support. The claim: price tends to find a floor here.

Max Pain
The strike where option holders lose the most. The claim: price gravitates here near expiration.

Magnetism
The idea that price is "pulled" toward high-OI strikes as expiration approaches.

One expiry will do for the whole lesson. Figure 1 is an example matrix of six strikes. Every wall, every sum and every level below is read off it.

Figure 1 — Illustration
### One Expiry, Six Strikes
Open contracts at each strike: calls in one column, puts in the other.

Sample OI Matrix: EUR/USD Front Month
| Strike | Calls | Puts | Total | Notes |
| 1.1600 | 8,450 | 1,200 | 9,650 | Call Wall |
| 1.1550 | 3,100 | 1,800 | 4,900 | |
| 1.1500 | 2,400 | 2,200 | 4,600 | Max Pain |
| 1.1450 | 1,900 | 2,600 | 4,500 | |
| 1.1400 | 1,100 | 3,400 | 4,500 | |
| 1.1350 | 800 | 7,800 | 8,600 | Put Wall |

One expiry, used for every example in this lesson. The bar in each cell is drawn to the largest count in the table. The future is taken to be trading at 1.1420, and spot at 1.1400.

A word on the four ideas before going on. Each is a claim about what a heap of open contracts does to price. None is a law, and the count itself says only how many contracts are open at a strike, not who holds them (Lesson 1). So this lesson does two things with each idea. It shows how to find the level. And it says what you would count to test the claim.

02
## Resistance From Above
The largest heap of calls, and the claim made for it.

Call Wall
A strike with exceptionally high call open interest relative to surrounding strikes. It is said to act as resistance: dealers who hold these calls and hedge them sell the underlying as price approaches, which would be selling pressure.

When you see a strike with 10,000 call contracts while surrounding strikes have 2,000-3,000, that's a call wall. The size matters: you're looking for relative outliers, not just high absolute numbers.

Identifying a Call Wall: in Figure 1, scan the Calls column. The 1.1600 strike holds 8,450 contracts, 2.7 times the next largest count in the column. This is a call wall.

Why A Call Wall Might Resist
It depends on who holds the calls. Market makers who own them are long gamma at this strike. As price rises toward 1.1600, their delta exposure increases, and they sell the underlying to stay hedged. This selling pressure would be the resistance. Market makers who sold them are short gamma and must do the opposite, buying as price rises, which pushes price on. Open interest counts the contracts. It does not say which side the dealers are on. We'll explore this mechanism in detail in Lesson 5.

03
## Support From Below
The mirror image, on the same condition.

Put Wall
A strike with exceptionally high put open interest relative to surrounding strikes. It is said to act as support: dealers who hold these puts and hedge them buy the underlying as price approaches, which would be buying pressure.

Put walls are the mirror image of call walls. High put OI at a strike means that dealers who own those puts will need to buy to hedge as price falls toward that level, which would make a floor. Dealers who sold them hedge the other way.

Identifying a Put Wall: in Figure 1, scan the Puts column. The 1.1350 strike holds 7,800 contracts, 2.3 times the next largest. This is a put wall.

Identifying Walls: The 3x Rule of Thumb.
| Name | How Far It Stands Out | What It Means Here |
| Weak Wall | 1.5x surrounding OI | minor level |
| Moderate Wall | 2x surrounding OI | worth watching |
| Strong Wall | 3x+ surrounding OI | the kind the framework leans on |

Context matters: a 3x wall in a liquid market is more significant than in an illiquid one.

By that rule of thumb the two walls of Figure 1 are moderate, at 2.7 and 2.3 times, not strong. The multiple is a way of naming how far a strike stands out from the strikes around it. It is not the chance that price will stop there.

04
## The Price Magnet
A sum, a valley, and a claim about expiry.

Max Pain
The strike price at which option holders (both calls and puts) would experience the maximum financial loss if the underlying expired at that price. Also called the "maximum pain point" or "op-ex price."

Max pain is calculated by taking each price at which the underlying could finish and adding up what every option would then be worth: for a call the finish less its strike, for a put its strike less the finish, each times its open interest. The finish with the lowest total is max pain. It is where the largest value of options expires worthless.

Why would price gravitate to max pain? Option sellers (primarily market makers and institutions) profit when options expire worthless. There's debate about whether there is active "pinning", or simply a result of gamma hedging dynamics, or no steady tendency at all. The best-known study is of US shares: Ni, Pearson and Poteshman (2005) found that on option expiry days the closing prices of shares with listed options cluster at strikes. That is shares, on the day of expiry. For currency futures it is a hypothesis, and even firms that sell this kind of analysis describe max pain theory as controversial and unproven.

Max Pain Calculation. For each price the market could finish at, calculate:
Call Pain — for every strike below the finish, Call OI × (Finish − Strike), added up
Put Pain — for every strike above the finish, Put OI × (Strike − Finish), added up
Total Pain — Call Pain + Put Pain
Max Pain Strike — the finish with the lowest Total Pain

"Pain" here is what the writers of the options would have to pay out. In practice, use online calculators, or Figure 2, which does the sum for the matrix of Figure 1.

Figure 2 — Interactive
### What Each Finish Would Pay
Max pain is the bottom of a valley, and the valley is a sum.

The Future Finishes At: 1.1420
Lines: Total paid to holders · Paid to call holders · Paid to put holders

Total Paid To Holders: $9.8 million — $3.1 million above the lowest, which is $6.7 million at 1.1500
To Call Holders: $1.0 million — calls struck below the finish
To Put Holders: $8.8 million — puts struck above the finish

Move the finish and watch the total. Each point is the whole of Figure 1 added up for one finishing price: every call worth the finish less its strike, every put worth its strike less the finish, each times its open interest and $12.50 a pip. The lowest point of the total is max pain.

For the matrix of Figure 1 the total is lowest at 1.1500, at about $6.7 million. At 1.1350 it would be $17.75 million, and at 1.1600 it would be $13.75 million. The valley has a flat floor: one strike either side comes to $7.6 million and $8.7 million. That is worth knowing before anyone calls max pain a target.

There is a quick way to see where the floor is. The total stops falling at the finish where the calls struck below it outweigh the puts struck above it. Just below 1.1500 that is 3,800 calls against 5,200 puts, so the total is still falling. Just above it is 6,200 against 3,000, and the total is rising.

Max Pain Limitations
Max pain is said to be most relevant close to expiration (within 2-3 days). Earlier in the cycle, other factors dominate. Also, max pain can shift as OI changes: it's a snapshot, not a fixed target. Use it as one input among many, not a guaranteed price target.

Timing Matters
The max pain effect, where there is one, is said to be strongest in the final 48 hours before expiration. Earlier in the cycle, it's less predictive.

Quick Estimation
Look for the strike with roughly equal call OI below it and put OI above it. That is where the total stops falling, so it is max pain or the strike next to it.

05
## Mapping The Battlefield
Four levels on one map, and the picture the framework expects.

When you combine call walls, put walls, and max pain, you get a map of the range the framework expects and its key levels. Here's how they line up for the matrix of Figure 1:

On the usual reading, the OI structure suggests a range between 1.1350 (put wall) and 1.1600 (call wall), with gravitational pull toward 1.1500 (max pain). With the current price at 1.1400 on the spot chart and the 20-pip basis of Lesson 3, those three levels go on that chart at 1.1330, 1.1580 and 1.1480. Figure 3 shows all four on both scales: the put wall, max pain, the call wall and the current price.

Figure 3 — Illustration
### The Map, On Both Scales
A put wall below, a call wall above, max pain between them and the price now.

The four levels of Figure 1, each on both scales. The left-hand prices are the exchange's, in futures terms. The right-hand prices are where the same levels go on a spot chart, with the 20-pip basis of Lesson 3 taken off. It is a map of where the contracts are heaped. Whether price respects it is the question of the next figure.

This structure tells you several things:
| Observation | The Usual Reading |
| Price below max pain | Upward bias toward max pain, especially approaching expiry |
| Put wall below current price | Strong support level; shorts may struggle below this |
| Call wall above current price | Strong resistance level; longs may struggle above this |
| Price between walls | Range-bound behavior likely until catalyst or expiry |

Figure 4 puts a path on the map: what the framework expects price to do over the last days of an expiry.

Figure 4 — Illustration
### What The Framework Expects To See
One example path into expiry, with the call wall, the put wall and max pain.

1. The fall holds above the put wall, at 1.1357
2. The rise stalls under the call wall, at 1.1592
3. Price ends near max pain, at 1.1499

The levels of Figure 3 with one example path of the future through the last 10 trading days of the expiry. The path is drawn to show the framework's three claims at once: a rise that stalls under the call wall, a fall that holds above the put wall, and a finish near max pain. It is a picture of the claim. Whether your own market does this is something to count, expiry by expiry.

That is the claim in one picture: the walls hold, and price ends near max pain. Treat it as a hypothesis and a starting point, not as a rule.

The test is a count on your own market. For each expiry, note whether price finished between the two walls, whether it finished nearer to max pain than it began, and whether a wall that was touched held. A dozen expiries will tell you more than any one chart.

Whether price is drawn back to a level or runs on through it is an old question of quantitative finance: do moves turn back or carry on? Its simplest tools are time-series models such as ARMA and ARIMA, which are very basic models, and trend following is the same question put to work as a strategy.

06
## Reading The Heatmap For Key Levels
Four steps, on the matrix of Figure 1.

Let's walk through how to extract key levels from a CME heatmap systematically.

Step-by-step analysis:
Step 1: Identify Call Wall
Scan the Calls column for the largest value: 1.1600 with 8,450 contracts (2.7x the next largest)
Step 2: Identify Put Wall
Scan the Puts column for the largest value: 1.1350 with 7,800 contracts (2.3x the next largest)
Step 3: Estimate Max Pain
Look for the finish with the lowest total in Figure 2: 1.1500. At that strike Call OI and Put OI are nearly balanced (2,400 calls and 2,200 puts), but that is a coincidence and not the test
Step 4: Define the Range
Expected range, on the usual reading: 1.1350 to 1.1600. Gravitational center: 1.1500

Then convert (Lesson 3). With a 20-pip basis the three levels go on a spot chart at 1.1330, 1.1480 and 1.1580.

The 80/20 Rule
You don't need to analyze every strike. Focus on the top 1-2 call strikes and top 1-2 put strikes by OI. These are your walls. Then identify the rough max pain zone. That's 80% of the value from 20% of the effort.

07
## Put/Call Ratio And OI Skew
One number for the whole expiry, and what it cannot say.

Beyond individual strikes, the overall distribution of puts against calls is read as context about market sentiment.

Put/Call OI Ratio
Total put open interest divided by total call open interest. A ratio above 1.0 means more puts than calls; below 1.0 means more calls than puts.

| P/C Ratio | The Usual Reading | Typical Market Behavior |
| Below 0.7 | Very bullish positioning | Market may be overextended to upside; watch for reversal |
| 0.7 to 1.0 | Moderately bullish | Normal uptrend conditions |
| 1.0 to 1.3 | Neutral to cautious | Balanced market or hedging activity |
| Above 1.3 | Bearish positioning / heavy hedging | Downside protection in demand; may signal fear or support |

For the matrix of Figure 1 the sum is 19,000 puts to 17,750 calls: a ratio of 1.07.

Two cautions before reading anything into it. The bands in the table have no source. They are a convention from share options, where the ratio is usually taken on a day's trading and not on open interest. And every open put has a holder and a writer (Lesson 1). A high ratio says that many puts are open. It does not say who is afraid.

Contrarian Signal
Extreme P/C ratios are often read as contrarian indicators: very high put ratios (fear) as marking bottoms, very low put ratios (complacency) as marking tops. That is a hypothesis to test on your own market. And context matters: during strong trends, "extreme" readings can persist.

OI Skew refers to the asymmetry of open interest across strikes. If put OI is concentrated at strikes far below current price while call OI is at strikes near current price, that's negative skew, suggesting more downside hedging. The reverse suggests participants are positioned for upside.

08
## Tracking Changes In Open Interest
Yesterday's count against the day before's.

OI levels aren't static. Positions open and close daily. Tracking changes in OI can be as valuable as the absolute levels.

OI Increasing At Strike
New positions being opened. The level is becoming more significant. Walls are strengthening.

OI Decreasing At Strike
Positions being closed. The level is losing significance. Walls are weakening.

OI Shifting Strikes
Large OI moving to different strikes suggests repositioning: new expected range.

Wall Break + OI Drop
Price breaking a wall with falling OI = positions closing = wall may not hold on retest.

These four are the framework's readings, and each can be counted. After a wall gained contracts, did it hold more often than after it lost them? That is a test you can run from the daily counts alone.

Scenario: Watching a Put Wall at 1.1350.
| Day | What Happened | The Usual Reading |
| Day 1 | Put OI = 7,800 | The count to compare with |
| Day 2 | Put OI = 8,200 (+400) | Wall strengthening, support more reliable |
| Day 3 | Price touches 1.1350, bounces | The count for this day is not out until the next |
| Day 4 | Put OI = 6,100 (−2,100) | Positions closed on the bounce: wall weakened. Next test of 1.1350 may break through |

Data Lag
Remember: CME OI data is from the previous day's close. You're always looking at yesterday's positioning. Significant intraday moves may have already changed the OI picture before you see updated data.

Lesson 2 has the hours: the first count for a trading day is out at about 06:00 UK time the next morning (Figure 5 there).

09
## The OI Analysis Checklist
Eight steps before a session.

Here's your systematic process for analyzing OI before each session:

| Step | What To Do | What You're Looking For |
| 1 | Pull up CME heatmap for your product | Focus on front-month expiration (highest liquidity) |
| 2 | Identify the call wall | Highest call OI strike: on the usual reading, this is your resistance |
| 3 | Identify the put wall | Highest put OI strike: on the usual reading, this is your support |
| 4 | Estimate max pain | The finish at which the options are worth least in total (Figure 2), which the framework treats as a gravitational center |
| 5 | Calculate basis & convert strikes | Get spot-equivalent levels for your chart |
| 6 | Plot levels on your chart | Draw lines at converted call wall, put wall, max pain |
| 7 | Note P/C ratio and skew | Context for overall positioning sentiment |
| 8 | Compare to previous day | Are walls strengthening or weakening? |

10
## The Mechanics Behind The Walls
Why the levels might work at all.

You now know how to identify walls, max pain, and key levels from OI data. But why would these levels work? What mechanism could create support and resistance from option positioning?

The answer lies in gamma and dealer hedging dynamics. Lesson 5 dives into the mechanics: how market makers hedge, what gamma exposure means, and why price accelerates or decelerates at certain levels.

| Lesson | Topic |
| 01 | Foundations of Open Interest |
| 02 | Reading the CME & Data Access |
| 03 | Futures to CFD Conversion |
| 04 | The Open Interest Matrix |
| 05 | Gamma & Dealer Dynamics |
| 06 | Trading Frameworks |

The previous lesson is Futures to CFD Conversion. The next lesson is Gamma & Dealer Dynamics.

Checkpoint
### Check What You Can Now Do
Six questions. Answer each one before you open it.

1. In Figure 1, which strike is the call wall, and how far does it stand out?
2. A dealer has sold the calls at a wall and hedges them. Price rises toward the strike. Does the hedge resist the move?
3. What is max pain for the matrix of Figure 1, and how is it found?
4. The call wall is 1.1600 on the exchange's grid. Where does it go on a spot chart when the future stands 20 pips above spot?
5. The framework says price stays between the walls and ends near max pain. How would you test that?
6. The put/call ratio of the matrix is 1.07. Does that say the market is afraid?

## Key Takeaways

Call Walls
Call Walls = strikes with highest call OI. The claim: they act as resistance (dealer selling pressure, if dealers hold the calls)

Put Walls
Put Walls = strikes with highest put OI. The claim: they act as support (dealer buying pressure, if dealers hold the puts)

Max Pain
Max Pain = the finish at which options are worth least in total. The claim: it is a price magnet near expiration

Naming A Wall
Use the 3x rule to name walls: a strike stands out when its OI is 3x+ surrounding strikes

Timing
Max pain is said to be most relevant within 48 hours of expiry; less predictive earlier

Put/Call Ratio
The P/C ratio provides context; extremes are read as contrarian signals, which is a hypothesis

Changes
Track changes in OI: the framework holds that strengthening walls are more reliable than weakening ones

Front Month
Focus on front-month expirations for highest liquidity and relevance

Disclaimer
Educational content only. Not financial advice. The figures and worked examples in this lesson use simulated data, made for the purpose of example.

Previous: Lesson 3, Futures To CFD Conversion
Next: Lesson 5, Gamma And Dealer Dynamics
The hedging story needs dealers on one side of the options. The next lesson looks at that story closely.

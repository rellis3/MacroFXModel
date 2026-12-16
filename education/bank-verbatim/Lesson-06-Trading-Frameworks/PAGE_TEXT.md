<!-- Edition 2026-12-16 (refresh). Previous edition: PAGE_TEXT_2026-10-20.md -->
<!-- Per-licensee watermarks (zero-width runs) and the page Ref fingerprint stripped — see ../README.md -->
Quantitative And Macro Insights
Open Interest
Lesson 6
Lesson 6 Of 6
Part 3, Open Interest

# Trading Frameworks

Five lessons gave you the count, the grid, the conversion, the levels and the hedging story. This one sets out the frameworks traders build on them: a morning routine and four ways of using the levels, each with what it assumes, and each with rules clear enough to test.

18 Minute Read · 11 Chapters · 4 Figures

## By The End You Can
- Run the morning routine: find the three levels, convert them and mark them on your chart.
- State each of the four frameworks: when it is used, its entry, stop and target, and what it assumes about who holds the options.
- Work out the risk, the reward and the share of wins a setup needs to break even.
- Name the common mistakes, and say where open interest sits beside fundamentals, technicals and risk management.
- Keep a record that can tell you whether any of it works on your market.

## In This Lesson
1. From Analysis To Action
2. Pre-Session Preparation Workflow
3. Wall-To-Wall Range Trading
4. Max Pain Reversion
5. Wall Break Momentum
6. OI Confirmation
7. Position Management With OI
8. Common Mistakes To Avoid
9. Integrating OI With Your Process
10. Framework Summary
11. Course Complete

Before this lesson: Lesson 5, Gamma And Dealer Dynamics.

01
## From Analysis To Action
Systematic approaches for incorporating open interest analysis into your trading process. From preparation to execution.

You now understand open interest, where to find it, how to convert it, which levels the framework picks out, and the mechanism claimed for them. The final piece is systematic application: how these ideas are put to use, and how to test them as you go.

This lesson presents five distinct trading frameworks, each suited to different market conditions and trading styles. You don't need to use all of them. Find what resonates with your approach and integrate it gradually.

Framework 1 — Wall-to-Wall Range Trading: Exploit the boundaries
Framework 2 — Max Pain Reversion: Trade the magnet
Framework 3 — Wall Break Momentum: Ride the gamma squeeze
Framework 4 — OI Confirmation: Validate technical setups
Framework 5 — Pre-Session Preparation: Daily ritual

One thing before the frameworks. Each of them rests on the hedging story of Lesson 5, and that story runs two ways. A wall is a brake if dealers own the options there and an accelerator if they sold them, and open interest does not say which. So each framework below is set out with what it assumes. Frameworks 1 and 3 assume opposite things about the same wall.

None of the four is a rule that has been shown to work. Each is a hypothesis with rules clear enough to be tested, which is the most useful thing a framework can be.

02
## Pre-Session Preparation Workflow
Six steps before the session, and what they leave on your chart.

Before any trading framework can be applied, you need current OI levels. This workflow should become a daily habit: 10-15 minutes before your trading session begins.

1. Pull Up CME Heatmap: Sign in (the account is free, Lesson 2) and navigate to your product. Focus on the front-month expiration (or weekly if within 5 days of that expiry). The count on the grid is the last one published: the first figures for a trading day come out at about 06:00 UK time the next morning.
2. Identify Key Levels: Find the largest call OI (call wall), largest put OI (put wall), and work out max pain (Lesson 4). Note any secondary walls.
3. Calculate Current Basis: Get the price of the future named above your column and your broker's spot price, both at the same moment. Free futures quotes are 10 minutes late, so do not set one beside a live spot price (Lesson 3). Subtract to get the basis for today's conversion.
4. Convert Strikes: Convert call wall, put wall, and max pain to spot equivalents. Apply the formula: Spot = Strike − Basis.
5. Plot on Chart: Draw horizontal lines at converted levels. Label them (CW = call wall, PW = put wall, MP = max pain).
6. Assess Current Position: Where is price relative to these levels? Near a wall? Between walls? Above/below max pain? This sets the context for the session.

Figure 1 is what the six steps leave on your chart, for the matrix of Lessons 4 and 5.

Figure 1 — Interactive
### The Morning's Three Lines
What the six steps leave on your chart, and what the day's basis does to it.

Today's Basis: The Future Less Spot — 20 pips
Call Wall On Your Chart: 1.1580 — 180 pips above price
Max Pain On Your Chart: 1.1480 — 80 pips above price
Put Wall On Your Chart: 1.1330 — 70 pips below price

Move the basis and watch the three lines. The three strikes of Lesson 4 (call wall 1.1600, max pain 1.1500 and put wall 1.1350 on the exchange's grid), each drawn on a spot chart at the strike less the day's basis and labelled as step 5 says. Price is at 1.1400. The strikes stay where they are. The lines move with the basis.

With a basis of 20 pips the three lines go at 1.1580, 1.1480 and 1.1330. With price at 1.1400 that is 180 pips up to the call wall, 80 up to max pain and 70 down to the put wall. Move the basis to 35 pips and each line drops by 15: 1.1565, 1.1465 and 1.1315. The strikes did not change. That is why step 3 is done every morning, and again on the day the contract above your column changes (Lesson 3).

Before the session, have written down:
- Call wall level, converted to spot
- Put wall level, converted to spot
- Max pain level, converted to spot
- Days to expiration for the primary contract, read off the grid
- P/C ratio, as context: how many puts are open against calls
- OI changes: any significant shifts from the count before

03
## Wall-To-Wall Range Trading
Trading between the two walls, and what that needs to be true.

Concept
The claim: when price is between a put wall and a call wall, the market tends to oscillate within this range, because dealer hedging provides buying support at the put wall and selling resistance at the call wall. The framework trades the range until it breaks.

What It Assumes
That dealers own the options at both walls. Dealers who sold them would be pushing price through the walls, not holding it between them (Lesson 5).

When To Use
When walls are clearly defined (3x+ OI against surrounding strikes), price is mid-range between them, and there's no major catalyst expected. It is said to work best 5+ days from expiration, when gamma effects are moderate.

| Setup | The Framework's Rule |
| Long Entry | Price approaches put wall with momentum exhaustion |
| Short Entry | Price approaches call wall with momentum exhaustion |
| Stop Loss | Beyond the wall (10-20 pips for FX) |
| Target | Max pain or opposite wall |

Example: an EUR/USD setup on the matrix of Lesson 4, with the levels converted at a 20-pip basis.
Put Wall: 1.1330 (converted)
Call Wall: 1.1580 (converted)
Max Pain: 1.1480 (converted)
Trade: Long at 1.1340 (near put wall)
Stop: 1.1310 (below wall)
Target 1: 1.1480 (max pain): 140 pips
Target 2: 1.1560 (near call wall): 220 pips
Risk And Reward: Risk: 30 pips. Reward: 140 to 220 pips

Figure 2 — Illustration
### Framework 1, Drawn
A long near the put wall, with max pain and the far wall as targets.

Wins Needed To Break Even: 18% — at the first target: 1 in 1 + 4.7
Risk: 30 pips — entry 1.1340, stop 1.1310
Reward: 140 pips — to 1.1480; 220 to 1.1560

The setup as the framework describes it, on an example path. Price falls to the put wall. The long is opened 10 pips above it with the stop 20 pips beyond it, and the path turns and reaches both targets. The band between the entry and the target is the reward. The band between the entry and the stop is the risk. This is the setup going right. The row under the chart says how often it has to: a win pays the reward and a loss costs the risk, so it breaks even at 1 win in 1 + the ratio of the two.

Figure 2 draws the example. The reward to the first target is 140 pips for a risk of 30: a ratio of 4.7 to 1. By the sum of the Volatility lessons, a setup with that ratio breaks even if it wins 18% of the time. So that is what the neat picture has to do on your market: turn at the wall more than about one time in six. A ratio is not an edge. Count the turns.

Range Invalidation
The framework's rule: exit, or flip your bias, if price closes decisively beyond a wall. A "clean" break with follow-through volume is read as the range being broken, and the framework then switches to Framework 3 (Wall Break Momentum). Note what the switch does. It changes the assumption about that wall from brake to accelerator, after the fact.

04
## Max Pain Reversion
Trading back to max pain in the last two days.

Concept
The claim: price tends to gravitate toward max pain as expiration approaches. If price is extended away from max pain within 48 hours of expiry, the framework positions for a move back toward it, and holds that the pull is strongest in the final hours before settlement.

What It Assumes
That there is a pull at all. The one well-known study found the prices of US shares gathering at strikes on expiry days (Lesson 4). For currency futures it is a hypothesis.

When To Use
Within 2 days of expiration (ideally final 24 hours). Price should be meaningfully away from max pain (the framework's rule of thumb is 50+ pips for FX, 20+ points for indices). It is said to work best when there's no major news catalyst that could override the positioning dynamics.

| Setup | The Framework's Rule |
| Long Entry | Price below max pain, showing signs of stabilization |
| Short Entry | Price above max pain, showing signs of exhaustion |
| Stop Loss | Beyond the nearest wall |
| Target | Max pain level (or close partial there) |

Key principle: how strong the pull is said to be, by days to expiry (DTE).
| Days To Expiry | The Claim |
| 5+ DTE | Weak: other factors dominate |
| 2-4 DTE | Moderate: starting to matter |
| 1 DTE | Strong: clear gravitational pull |
| Expiry Day | Maximum |

Don't fight a clear trend far from expiry. Near expiry, the framework holds that max pain reversion is powerful.

Figure 3 — Illustration
### Framework 2, Drawn
A short from above max pain, two days before expiry.

Wins Needed To Break Even: 46% — 1 in 1 + 1.2
Risk: 55 pips — entry 1.1545, stop 1.1600
Reward: 65 pips — to 1.1480

The setup as the framework describes it, on an example path. Price stands 65 pips above max pain with 48 hours left. The short is opened there with the stop 20 pips beyond the call wall, and the path drifts back to max pain by expiry. The band between the entry and the target is the reward. The band between the entry and the stop is the risk. This is the setup going right. The row under the chart says how often it has to: a win pays the reward and a loss costs the risk, so it breaks even at 1 win in 1 + the ratio of the two.

Figure 3 draws a short from 65 pips above max pain with two days to go. The stop goes beyond the nearest wall, at 1.1600, so the risk is 55 pips for a reward of 65: a ratio of 1.2 to 1, which needs 46% of such trades to win. A reversion trade has to be right nearly half the time to pay, so this is the framework that most needs a count behind it. Over your last twenty expiries, how many finished nearer to max pain than they stood two days before?

Timing Matters
The framework treats max pain as a same-day or overnight trade near expiration, not one to hold for days: the effect it relies on is time-specific. Its rule is to cut quickly if wrong. If the idea is right, price should move toward max pain relatively fast.

05
## Wall Break Momentum
Trading with a break, on the opposite assumption.

Concept
The claim: when price decisively breaks through a major OI wall, dealer hedging accelerates the move. The framework trades momentum in the direction of the break: the gamma squeeze.

What It Assumes
That dealers sold the options at that wall, so that their hedging chases price (Lesson 5). This is the opposite of what Framework 1 assumes about the same wall. One position cannot cap price and then fuel it.

When To Use
When price breaks through a significant wall (not just a touch, but a convincing break with momentum). The framework rates a break higher when there's a fundamental catalyst driving the move, and looks for clean breaks, not choppy grinding through the level.

| Setup | The Framework's Rule |
| Long Entry | Price breaks above call wall with momentum |
| Short Entry | Price breaks below put wall with momentum |
| Stop Loss | Back inside the broken wall |
| Target | Next major OI level or technical target |

Confirming a real break. Not all breaks are equal:
| | Weak Break | Strong Break |
| Price | Barely crosses the wall | Pushes 20+ pips beyond wall |
| Session | Low volume / thin session | Elevated volume / active session |
| Afterwards | Immediate reversal attempt | No immediate reversal |
| Catalyst | None | Fundamental catalyst present |
| The Framework's Reading | Likely to fail: avoid or wait | Continuation |

Figure 4 — Illustration
### Framework 3, Drawn
A long through the call wall, with the stop back inside it.

Wins Needed To Break Even: 38% — 1 in 1 + 1.7
Risk: 30 pips — entry 1.1600, stop 1.1570
Reward: 50 pips — to 1.1650

The setup as the framework describes it, on an example path. Price closes 20 pips beyond the call wall. The long is opened there with the stop 10 pips back inside the wall, and the path carries on to the target. The band between the entry and the target is the reward. The band between the entry and the stop is the risk. This is the setup going right. The row under the chart says how often it has to: a win pays the reward and a loss costs the risk, so it breaks even at 1 win in 1 + the ratio of the two.

Figure 4 draws a break of the call wall: a long at 1.1600, 20 pips beyond the wall, a stop back inside it at 1.1570 and a target at 1.1650. Risk 30 pips, reward 50, a ratio of 1.7 to 1, which needs 38% of such breaks to carry on.

Whether a move that has broken a level tends to carry on is the momentum question, one of the first in quantitative finance. Its simplest tools are time-series models such as ARMA and ARIMA, which are very basic models, and trend following is the same question put to work as a strategy.

The Bigger the Wall, The Bigger the Squeeze
On the framework's account a break of a 10,000 contract wall generates more gamma-driven acceleration than a break of a 3,000 contract wall, so it gives priority to breaks of the largest OI concentrations. That holds only where dealers sold those options. Where they own them, a larger wall is a larger brake.

06
## OI Confirmation
Open interest as a filter on setups you already take.

Concept
Use OI levels to check technical setups. The claim: a technical support level that aligns with a put wall is stronger than one that doesn't, and a breakout trade toward a call wall is less likely to work than one with clear air above. OI adds a confirmation layer to existing strategies.

What It Assumes
The brake reading of both walls, as Framework 1 does.

Application:
| Technical Setup | OI Alignment | The Framework's Reading |
| Long at support | Put wall nearby | Take the trade: high conviction |
| Long at support | No significant put OI | Caution: reduced conviction |
| Long breakout | Call wall directly above | Avoid: resistance ahead |
| Long breakout | No OI until much higher | Take the trade: clear air |
| Short at resistance | Call wall nearby | Take the trade: high conviction |
| Trend continuation | Moving toward max pain | Trend aligns with magnetism |
| Trend continuation | Moving away from max pain | Caution: fighting the magnet |

Key principle: OI doesn't replace technical analysis. The framework uses it as a filter, not a standalone signal. When technicals and OI align, conviction increases. When they conflict, it either skips the trade or reduces size.

This is the easiest of the four to test, because it only sorts trades you already take. Mark each trade in your journal as aligned, conflicting or neither, and compare the three groups after fifty trades. If the aligned group has not done better, the filter has not earned its place.

07
## Position Management With OI
Targets, stops, size and changes, as the framework handles them.

Beyond entry signals, OI provides guidance for managing trades in progress.

Target Setting
The framework uses walls and max pain as natural targets: partial profit at max pain; full exit near opposite wall or when OI structure suggests resistance.

Stop Placement
The framework places stops beyond walls, not at arbitrary levels, on the view that a stop below a put wall has structural protection. That is so only if the wall is a brake. If dealers sold those puts, the selling is heaviest just where that stop sits (Lesson 5). Measure the distance in ATRs as well (Volatility, Lesson 5).

Position Sizing
The framework sizes by conviction: larger when OI aligns, reduced when signals conflict, minimum size or skip with no alignment. The Volatility lessons size a position from the stop distance and a fixed risk. Conviction is an untested input until your record shows that the aligned trades do better.

Adjustment Triggers
If OI changes significantly mid-trade (new wall appears, old wall shrinks), reassess. The structure you traded may no longer exist.

Scaling Out
One version is a three-tier exit: 1/3 at max pain, 1/3 at halfway to the opposite wall, final 1/3 at the wall or trailing stop. The framework's case for it is that it takes the nearer targets and leaves room for runners.

08
## Common Mistakes To Avoid
Six from the framework, and a seventh from Lesson 5.

1. Treating OI as Absolute: OI levels are not guaranteed support/resistance. Whether they improve the odds at all is what your record has to show. Always use stops.
2. Ignoring Time to Expiry: Max pain and wall effects are time-dependent. Gamma gathers at the strike nearest the price as expiry nears and leaves the others, so a wall close to the price matters more at 2 DTE than 20 DTE, and a wall far from it matters less (Lesson 5). Adjust expectations accordingly.
3. Stale Data: The count is always a day behind, so the levels are yesterday's by design. The mistakes are using them without recalculating basis, or forgetting that big moves may have changed positioning overnight.
4. Over-Complicating: Trying to track every strike across multiple expirations. Focus on the 2-3 key levels that matter most.
5. Fighting Fundamentals: OI structure can be overwhelmed by major news events. Don't fade a central bank announcement just because there's a wall.
6. Confirmation Bias: Only seeing the OI levels that support your existing view. Look at the full picture objectively.

A seventh, from Lesson 5: assuming the side. Reading every wall as a brake, or every break as a squeeze, without having counted which your market does.

09
## Integrating OI With Your Process
Where open interest sits in a whole process.

OI analysis works best as one component of a complete trading process. Here's how it fits with other analytical layers:

| Analysis Layer | What It Provides | How OI Interacts |
| Fundamental/Macro | Directional bias, catalysts | OI shows where positioning may accelerate or stall the move |
| Technical Analysis | Entry timing, patterns, levels | OI confirms or conflicts with technical S/R levels |
| Sentiment | Crowd positioning, extremes | P/C ratio counts puts against calls: context, not a reading of mood (Lesson 4) |
| Risk Management | Position sizing, stop placement | OI levels are candidate stop locations, to be checked against the day's range |

The Hierarchy
Fundamentals provide directional bias. Technicals provide entry timing. OI provides a map of where the hedging story expects price to stall, accelerate, or reverse. Risk management decides how much any of it is allowed to cost. Together they make the complete picture.

10
## Framework Summary
The four frameworks side by side, with what each assumes.

| Framework | Best When | Key Levels | What It Assumes | Risk Profile, As Usually Given |
| Wall-to-Wall Range | Price between defined walls, no catalyst | Put wall to call wall | Dealers own the options at both walls | Lower risk, lower reward |
| Max Pain Reversion | Within 48 hours of expiry, price extended | Max pain as target | A pull to max pain near expiry | Moderate risk, moderate reward |
| Wall Break Momentum | Clean break of major wall with catalyst | Broken wall to next wall | Dealers sold the options at that wall | Higher risk, higher reward |
| OI Confirmation | Technical setup exists | Alignment check | The brake reading of both walls | Depends on base setup |

Set the last column beside Figures 2 to 4. The range trade risks 30 pips for 140 and needs 18% of wins. The reversion risks 55 for 65 and needs 46%. The break risks 30 for 50 and needs 38%. "Lower risk" and "higher risk" are labels. The sums are what your record is measured against.

11
## Course Complete
What the series leaves you with, and the record that tests it.

You now have a comprehensive understanding of open interest analysis, from the fundamentals through to trading frameworks with rules clear enough to test. Whether there is an edge in them on your market is for your own record to show. Apply them systematically, and keep the count.

What makes OI analysis worth anything isn't knowledge of it. It's consistent application and an honest record. Make the pre-session preparation a daily habit. Start with one framework that fits your style, log every setup it gives whether you take it or not, and build from there.

A record that can answer the question needs four columns: the framework, the setup (entry, stop and target), what the three levels were that morning, and the result in multiples of the risk. Thirty rows for one framework will tell you more than any lesson can.

| Lesson | Topic |
| 01 | Foundations of Open Interest |
| 02 | Reading the CME & Data Access |
| 03 | Futures to CFD Conversion |
| 04 | The Open Interest Matrix |
| 05 | Gamma & Dealer Dynamics |
| 06 | Trading Frameworks |

The previous lesson is Gamma & Dealer Dynamics. To start again, go to Lesson 01.

Checkpoint
### Check What You Can Now Do
Six questions. Answer each one before you open it.

1. The grid shows the call wall at 1.1600 and the future stands 20 pips above spot. Where does the line go on your chart, and what would move it tomorrow?
2. Framework 1 buys near the put wall. What does it assume about the dealers there?
3. A range trade risks 30 pips to make 140. What share of such trades must win for it to break even?
4. Frameworks 1 and 3 are both applied to the same call wall, one before a break and one after. What is wrong with that?
5. Why is using yesterday's open interest not a mistake in itself?
6. What four things does a record need, to tell you whether a framework works?

## Key Takeaways

Preparation
Pre-session preparation is non-negotiable: 10-15 minutes daily to plot key levels

Framework 1
Wall-to-Wall Range: the framework trades between put wall and call wall, and needs dealers to own the options at both

Framework 2
Max Pain Reversion: the claim is that near expiry price gravitates to max pain. For currency futures it is a hypothesis

Framework 3
Wall Break Momentum: the claim is that a broken wall feeds a gamma squeeze. It needs dealers to have sold the options there

Framework 4
OI Confirmation: use OI to sort technical setups into aligned and conflicting, and let your record say whether aligned does better

Stops
A stop beyond a wall is protected only if the wall is a brake. Check the distance against the day's range

Time
Time matters: gamma gathers at the strike nearest the price near expiration

Risk
OI is not a guarantee, and whether it improves the odds is for your record to show. Always manage risk

Integration
Integrate OI with fundamentals and technicals for the complete picture

Disclaimer
Educational content only. Not financial advice. The figures and worked examples in this lesson use simulated data, made for the purpose of example.

Previous: Lesson 5, Gamma And Dealer Dynamics
End Of The Series: Technical And Open Interest
Back To The Education Bank
This is the last lesson of the Open Interest series.

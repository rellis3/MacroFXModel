<!-- Edition 2026-12-16 (refresh). Previous edition: PAGE_TEXT_2026-10-20.md -->
<!-- Per-licensee watermarks (zero-width runs) and the page Ref fingerprint stripped — see ../README.md -->
Quantitative And Macro Insights
Open Interest
Lesson 5
Lesson 5 Of 6
Part 3, Open Interest

# Gamma And Dealer Dynamics

Lesson 4 left the hedging story with a condition attached. This lesson works the story through with numbers: what delta and gamma are, what a hedger does as price moves, and why the same heap of contracts can act as a brake or as an accelerator.

21 Minute Read · 10 Chapters · 5 Figures

## By The End You Can
- Say what delta and gamma measure, and read both off a curve.
- Work out a hedger's position and trades as price moves, for a hedger who sold the option and for one who owns it.
- Say what an estimate of dealer gamma assumes, and what the flip level is.
- Say what happens to gamma as expiry nears, at the strike and away from it.
- Name what you would count to tell a brake from an accelerator.

## In This Lesson
1. Why Would Walls Work?
2. Delta And Gamma: What You Need To Know
3. How Market Makers Stay Neutral
4. Long Gamma And Short Gamma
5. What Happens At A Call Wall
6. What Happens At A Put Wall
7. What Changes Near Expiration
8. Gamma Squeezes And Acceleration
9. The Complete Mental Model
10. From Theory To Trading

Before this lesson: Lesson 4, The Open Interest Matrix.

01
## Why Would Walls Work?
Why walls might work. How dealer hedging could make support, resistance, or acceleration. The mechanics behind the levels.

In Lesson 4, you learned to identify call walls and put walls from open interest data. One question was left open: what mechanism could make these levels matter?

The usual answer lies in how market makers hedge their option positions. When they hold options, bought or sold, they take on risk that must be managed. This hedging activity creates real buying and selling in the underlying market, and its direction follows from the mechanics once you know which side of the options they are on.

Core Concept
Market makers who hold options hedge their exposure by trading the underlying. The hedge follows a rule, so its direction can be worked out, but only once you know whether they bought the options or sold them. The claim to be tested is that this hedging makes the support and resistance seen at high-OI strikes.

This lesson sets the mechanism out with numbers. It uses the matrix of Lesson 4 throughout: the call wall at 1.1600 with 8,450 calls, the put wall at 1.1350, and the future at 1.1420.

02
## Delta And Gamma: What You Need To Know
Two numbers that say how an option follows the price.

Options have several risk metrics called "Greeks." For understanding dealer hedging, you only need two: Delta and Gamma.

| Greek | What It Measures |
| Delta (Δ) | How much the option price moves for each unit the underlying moves |
| Gamma (Γ) | How much delta changes for each unit the underlying moves |
| Theta (Θ) | Time decay. Not critical for this analysis |
| Vega (V) | Volatility sensitivity. Not critical for this analysis |

Delta
Measures how much an option's value changes when the underlying moves. A call with 0.50 delta gains $0.50 when the underlying rises $1. Delta is also used as a rough guide to the chance that the option expires in-the-money: close for options with little time left, and not the same thing.

On the euro future one pip on one contract is $12.50 (Lesson 4). So a call with a delta of 0.50 gains about $6.25 when the future rises one pip, as half a future would. That is the useful way to hold delta in mind: the share of one future that the option behaves like at this moment.

Gamma
Measures how fast delta changes. High gamma means delta changes rapidly with price movement. Gamma is highest for at-the-money options near expiration: this is where hedging activity is most intense.

Figure 1 draws both for one option: a call struck at 1.1600, the call wall of Lesson 4, with five trading days left. The figures in this lesson price the option with the simplest rule that will do: a market that moves about 55 pips a day, with no interest to pay. Real desks use fuller formulas, which give slightly different numbers and the same shapes.

Figure 1 — Illustration
### Delta And Gamma Of One Call
How far the option follows the future, and how fast that changes.

One call struck at 1.1600, with 5 trading days to expiry. Far below the strike the call hardly moves with the future, and far above it moves almost one for one. Delta is that share. Gamma is how fast the share is changing, and it is largest at the strike.

Read three points. With the future 150 pips below the strike, at 1.1450, the delta is 0.11: the call hardly follows the future. At the strike it is 0.50. At 1.1750 it is 0.89, and the call moves almost one for one. Gamma is the slope of that S. At the strike a 10-pip move changes delta by 0.032, and at either of the other two points by 0.015, about half as fast.

Why Gamma Matters More
Delta tells dealers how much to hedge right now. Gamma tells them how much they'll need to adjust that hedge as price moves. High gamma means constant rehedging, and so more trading in the underlying. This is why strikes with large OI near current price are where the hedging story expects the largest effects.

03
## How Market Makers Stay Neutral
What a market maker trades to stay neutral, on either side of the option.

When a market maker sells a call option, they're exposed to unlimited upside risk. If price rises, they lose money. To neutralize this, they buy the underlying: this is called delta hedging.

The key insight: as price changes, delta changes, and the hedge must be adjusted. This continuous adjustment is what creates market impact.

The size of the hedge is the delta. A market maker who sold one call with a delta of 0.50 buys half a future against it. A market maker who bought that call does the opposite and sells half a future. Both are neutral for the moment: what the option gains or loses on a small move, the futures give back.

Hedging flow, step by step, for each kind of position:
| Position | Trigger | Effect | Dealer Action | Market Impact |
| Sold a call | Price Rises | Call Delta Increases | Buy Underlying | Supports Rally |
| Sold a put | Price Falls | Put Delta Increases | Sell Underlying | Accelerates Decline |
| Owns a call | Price Rises | Call Delta Increases | Sell Underlying | Leans Against Rally |
| Owns a put | Price Falls | Put Delta Increases | Buy Underlying | Leans Against Decline |

When price rises toward a call strike, dealers who sold the call buy to hedge, adding fuel to the move. When price falls toward a put strike, dealers who sold the put sell to hedge, adding pressure to the move. Dealers who own the options do the reverse.

Wait, this seems backwards. If dealers buy when price rises and sell when price falls, aren't they accelerating moves rather than creating support/resistance?

Yes, when dealers are short gamma. But when they're long gamma, the opposite happens. This is the key to understanding market structure.

Figure 2 takes one position of real size, the 8,450 calls at 1.1600, and lets you be the hedger on either side.

Figure 2 — Interactive
### One Position, Hedged Two Ways
The same calls, seen from the side that sold them and the side that owns them.

Sides: Sold The Calls · Owns The Calls
The Future Is At: 1.1550

Futures Held Against The Calls: 2,891 bought — 34% of the 8,450 that would cover every call
If Price Rises 10 Pips: Buys 257 — with the move
If Price Falls 10 Pips: Sells 248 — with the move

Move the price, and switch sides. The 8,450 calls struck at 1.1600 in the matrix of Lesson 4, with 5 trading days left. Each call behaves like a share of one future, its delta, so the hedge against all of them is 8,450 times that delta: bought by a hedger who sold the calls, sold by one who owns them. At the strike the hedge is half done, and the trading for each 10 pips is at its largest.

Start with the hedger who sold the calls. With the future at 1.1550 each call has a delta of 0.34, so the hedge is 2,891 futures bought, 34% of the 8,450 that would cover every call. If price rises 10 pips the hedger buys 257 more. If it falls 10 pips the hedger sells 248. Both trades go with the move.

Now switch sides. The hedger who owns the calls holds 2,891 futures sold, sells 257 more into the same rise and buys 248 back on the same fall. Both trades go against the move. Same calls, same delta, same number of futures: only the side differs.

Then move the price to the strike. The hedge is 4,225 futures, exactly half, and each 10 pips now takes 274, the most anywhere on the line. One hundred pips beyond the strike, at 1.1700, the hedge is 6,692 and still growing by 190 for each 10 pips. A hedge is not complete at the strike. It is half done there, and changing at its fastest.

04
## Long Gamma And Short Gamma
An estimate, and the assumption every such estimate starts from.

The direction of hedging flow depends on whether dealers are long gamma (they bought options) or short gamma (they sold options). Which of the two they are cannot be read from open interest, which counts contracts and not sides (Lesson 1).

| Dealer Position | When Price Rises | When Price Falls | Market Effect |
| Short Gamma | Must buy underlying | Must sell underlying | Amplifies moves: trends accelerate |
| Long Gamma | Must sell underlying | Must buy underlying | Dampens moves: mean reversion |

So every estimate of "dealer gamma" starts from an assumption about who holds what. The best known comes from a paper on US share options by the firm SqueezeMetrics (2016, revised 2017). It assumes that investors sell calls and buy puts, so that market makers own the calls and have sold the puts. Gamma times open interest is then counted as plus for every call and minus for every put, and added up. Others assume that dealers have sold most options of both kinds. For currency futures nobody publishes which is nearer the truth.

Figure 3 makes the estimate for the matrix of Lesson 4 three times: hedgers own every option, hedgers sold every option, and hedgers own the calls and sold the puts.

Figure 3 — Interactive
### Who Holds What Changes The Map
The same open interest, read under three assumptions about which side the hedgers are on.

Assumptions: Own Every Option · Sold Every Option · Own Calls, Sold Puts

Hedgers own every option. They trade against the move at every price: a brake across the whole range.
At The Put Wall, 1.1350: Sell 671 futures for a 10-pip rise: against the move
At The Price Now, 1.1420: Sell 842 futures for a 10-pip rise: against the move
At The Call Wall, 1.1600: Sell 710 futures for a 10-pip rise: against the move

Switch the assumption. The whole matrix of Lesson 4, with 5 trading days left. For each price, the gamma of every option is multiplied by its open interest, counted as plus where hedgers are taken to own it and minus where they are taken to have sold it, and added up. The open interest is the same in all three. Only the assumption changes, and the map changes with it.

Read the three at the price now, 1.1420. If hedgers own every option they would sell 842 futures into a 10-pip rise. If they sold every option they would buy 842. On the third assumption they would buy 179. One set of open interest, and the hedging is a brake, an accelerator or a mild accelerator, depending on something the count does not show.

There is a fourth case, the mirror of the third: hedgers sold the calls and own the puts. Nothing in the count rules it out either.

| Zone | What Dealers Do | The Claim |
| Long Gamma Zone | Dealers sell into rallies, buy into dips | Price Stabilizes |
| Flip Point | Gamma exposure changes sign | Transition |
| Short Gamma Zone | Dealers buy into rallies, sell into dips | Price Accelerates |

The Gamma Flip
On an estimate of the third kind there is a price level where aggregate dealer gamma exposure flips from negative to positive. For the matrix of Figure 3 it is 1.1489. Below it the hedgers of that estimate trade with moves, and the claim is that price tends to accelerate; above it they trade against moves, and the claim is that price tends to stabilize. The mirror assumption gives the mirror, and if dealers sold every option there is no flip at all. This "gamma flip" level can be estimated from the OI distribution only once an assumption has been made.

05
## What Happens At A Call Wall
The same strike, seen from both sides of the calls.

Now we can set out the mechanism claimed for call walls. Let's trace through what happens when price approaches a strike with massive call OI, once for each side the dealers could be on.

Scenario: price approaching the 1.1600 call wall. Setup: large call OI at the 1.1600 strike. Current price: 1.1550, rising.

| Stage | If Dealers Are Short These Calls (They Sold Them) | If Dealers Are Long These Calls (They Own Them) |
| As price approaches 1.1600 | Call delta increases (options getting closer to ITM). Dealers must buy underlying to hedge. This buying supports the rally | Call delta increases. Dealers must sell underlying to hedge. This selling leans against the rally |
| As price reaches 1.1600 | Calls are now ATM: delta is about 0.50. Dealers are half hedged, and buying for each pip is at its largest | Dealers have sold half of the full hedge, and selling for each pip is at its largest |
| As price exceeds 1.1600 | Calls are ITM: delta approaches 1.0. Buying continues, and fades only well beyond the strike. No resistance in this | Selling continues, and fades only well beyond the strike. This is the resistance |

So the resistance in this story isn't dealers who sold calls running out of buying. At the strike they have half their buying still to do. It is dealers who own the calls, actively selling into the rise. Which of the two is at work at a given strike, the open interest does not say.

Call Wall Mechanism
If dealers own the calls, their hedging sells on the way up, most of all at the wall, and price would stall or reverse there. If dealers sold the calls, their hedging buys on the way up and on through the wall, and momentum would build there. The count of open contracts is the same in both.

06
## What Happens At A Put Wall
The put wall, on the same two conditions.

Put walls are the same in reverse. Dealers who sold puts must sell the underlying as price falls (to hedge increasing put delta). At the put strike they are half hedged, with the selling for each pip at its largest. Dealers who own the puts buy as price falls, and that buying would be the support.

Scenario: price approaching the 1.1350 put wall. Setup: large put OI at the 1.1350 strike. Current price: 1.1400, falling.

| Stage | If Dealers Are Short These Puts (They Sold Them) | If Dealers Are Long These Puts (They Own Them) |
| As price approaches 1.1350 | Put delta increases (magnitude). Dealers must sell underlying to hedge. This selling accelerates the decline | Put delta increases (magnitude). Dealers must buy underlying to hedge. This buying leans against the decline |
| As price reaches 1.1350 | Puts are now ATM: delta is about −0.50. Dealers are half hedged, and selling for each pip is at its largest | Dealers have bought half of the full hedge, and buying for each pip is at its largest |
| As price falls below 1.1350 | Puts are ITM: delta approaches −1.0. Selling continues, and fades only well beyond the strike. No support in this | Buying continues, and fades only well beyond the strike. This is the support |

Put Wall Mechanism
If dealers own the puts, their hedging buys on the way down, most of all at the wall, and price would stall or bounce there. If dealers sold the puts, their hedging sells on the way down and on through the wall, and the decline would gather pace there.

The Counterintuitive Part
Dealer hedging does not push price toward a wall and then stop at the wall. On one side of the options it pushes price toward the strike and on through it. On the other it leans against every move near the strike. So a wall can be a brake or an accelerator, and the same open interest fits both. A move into a wall that is sharp and then suddenly stalls needs more than one hedger on one side.

Put the two walls together under the share-option convention of Figure 3, in which hedgers own the calls and sold the puts. The call wall is then a brake. The put wall is an accelerator, which is the opposite of support. The tidy picture of resistance above and support below needs hedgers to own both the calls and the puts.

07
## What Changes Near Expiration
Gamma gathers at the strike as expiry comes closer.

Gamma is highest for at-the-money options near expiration. This means hedging activity at the strike nearest the price grows in the final days before expiry, and with it whatever market impact the hedging has. At strikes further away it fades.

Gamma profile of one option over time. Figure 4 draws it at 30, 14, 7 and 1 trading days to expiry (DTE).

At the strike, gamma increases as expiration approaches, in step with one over the square root of the time left. From 30 days to 1 day that is about 5.5 times: 0.013 to 0.073 of delta for 10 pips. It grows, and it does not explode. Away from the strike it rises for a while and then falls away: 150 pips from the strike it is 0.002 with 1 day left, down from 0.015 with 5.

Figure 4 — Illustration
### Gamma Gathers At The Strike
One option at four dates, as expiry comes closer.

The gamma of one call struck at 1.1600, at 30, 14, 7 and 1 trading days to expiry. As expiry nears the hump grows at the strike and dies away from it: the hedging gathers at the strike nearest the price and leaves the rest.

This is the sense in which effects grow near expiry. The hedging does not get larger everywhere. It gathers at the one or two strikes nearest the price and leaves the others. A wall 150 pips away with one day to go has almost no gamma left, however many contracts are open there.

2+ Weeks Out
Gamma relatively flat across strikes. Hedging adjustments are gradual. On the hedging story, OI levels matter but effects are muted.

1 Week Out
Gamma rising at strikes near the price. Hedging becomes more active. On the hedging story, walls near the price start to exert stronger influence.

Final 48 Hours
Gamma peaks at the strike nearest the price. Hedging there is rapid. The framework holds that max pain magnetism is strongest and walls are most effective now.

Practical Implication
Focus your OI analysis on the nearest expiration with significant liquidity. That's where gamma is largest. Read the expiry dates off the grid (Lesson 2) and do not assume them: the third Friday is the share market's convention, and on the grid of 4 August 2025 the monthly euro option of August expired on Friday 8 August, the second Friday of that month.

08
## Gamma Squeezes And Acceleration
The accelerator case, and how to tell it from the brake.

Walls don't always hold. The framework's account of a break: when price goes through a major OI concentration with momentum, hedging accelerates the move.

Scenario: call wall break. Setup: price breaks above the 1.1600 call wall, and dealers sold these calls. What happens:
- Calls go from ATM to ITM
- Delta rises from about 0.50 toward 1.0
- Dealers were half hedged at the strike and now need more long exposure
- They buy to catch up, and the claim is that price accelerates higher
This is a "gamma squeeze": hedging chases price.

Gamma Squeeze
When price breaks through a high-OI strike, dealers who sold the options there must adjust hedges in the direction of the move. This forced buying (for calls) or selling (for puts) would add to the breakout. Dealers who own the options there do the opposite, and take away from it.

This is the account given for violent wall breaks. But the same positioning cannot make resistance and then become fuel for acceleration. Hedgers who own the calls lean against moves on both sides of the strike. Hedgers who sold them push on both sides. For a wall to resist and then to feed a squeeze, the holders have to change, or a second group has to take over. The bigger the wall, the bigger either effect could be.

Wall Holds
The reading: dealers own the options here and their hedging leans against the move. Price stalls, momentum dies. The framework looks for reversal or consolidation.

Wall Breaks
The reading: dealers sold the options here. Hedging chases price, gamma squeeze ignites. The framework expects acceleration toward the next major level.

A brake or an accelerator: which is it at a given strike? The count cannot say, but the two cases would leave different marks on a chart. Figure 5 draws one example path three ways to show them.

Figure 5 — Illustration
### A Brake Or An Accelerator
One strike, the same moves, and three cases for who is hedging.

Lines: Hedgers sold the calls · No hedgers · Hedgers own the calls

One example path of the future over the last 5 trading days, starting at 1.1550, 50 pips under the 8,450 calls at 1.1600. The moves that drive it are the same in all three lines. With hedgers who own the calls, each move makes them trade against it, and the path stays closer to the strike. With hedgers who sold the calls, each move makes them trade with it, and the path swings wider. How hard the hedging pushes is an example value, set so that at its strongest it doubles a move or takes a third off it. The figure shows which way each case leans.

With no hedgers the path covered 133 pips from its high to its low. With hedgers who own the calls the same moves covered 89 pips, and the path finished at 1.1602, beside the strike. With hedgers who sold the calls they covered 227 pips, and it finished at 1.1694.

The direction is the point. A brake narrows the range and holds price near the strike. An accelerator widens the range and carries price away from it.

That gives a first test on your own market, as a starting point. Take the last five days of each expiry in which price began within 50 pips of the largest strike. Record the high-to-low range and where price finished, and set the range beside your usual one (the Volatility lessons show how to measure it). Narrower ranges and finishes at the strike point to a brake. Wider ranges and finishes away from it point to an accelerator. No difference means the strike told you nothing.

There is published evidence that hedging of this kind moves markets, on a different scale. Baltussen, Da, Lammers and Martens (2021) studied more than 60 futures markets, currencies among them, from 1974 to 2020. They found that the move up to the last half hour of the day tends to carry on in that last half hour, and tied it to the hedging of option market makers and leveraged funds that are short gamma. That supports the accelerator case in general. It says nothing about any one strike.

Whether moves carry on or turn back is one of the first questions of quantitative finance. Its simplest tools are time-series models such as ARMA and ARIMA, which are very basic models, and trend following is the same question put to work as a strategy.

09
## The Complete Mental Model
Six scenarios, each from both sides.

Here's how to think about gamma and dealer hedging when analyzing markets:

| Scenario | If Dealers Sold The Options | If Dealers Own Them | The Framework's Reading |
| Price approaching call wall | Dealers buying, most of all at the wall | Dealers selling, most of all at the wall | Rally supported, then stalls at wall. Look for resistance / reversal |
| Price breaks call wall | Dealers chase with more buying | Dealers keep selling into the move | Acceleration / gamma squeeze. Ride momentum to next level |
| Price approaching put wall | Dealers selling, most of all at the wall | Dealers buying, most of all at the wall | Decline accelerates, then stalls at wall. Look for support / bounce |
| Price breaks put wall | Dealers chase with more selling | Dealers keep buying into the move | Acceleration / gamma squeeze down. Ride momentum to next level |
| Price between walls | Still buying rises and selling falls. In Figure 3 the trades are as large here as at the walls | Still selling rises and buying falls | Minimal hedging activity. Range-bound, technical-driven. Trade the range; watch for breakout |
| Near expiration | Gamma gathers at the strike nearest the price | Gamma gathers at the strike nearest the price | Gamma effects amplified. Max pain magnetism, sharp moves. Expect volatility; respect walls |

The last column is the reading as it is usually given. It follows the first column when a wall breaks and the second when a wall holds, and that is the trouble with it: it borrows from both sides as needed. Before leaning on any line of it, find out by counting which side your market behaves like.

The Feedback Loop
Price movement, then delta change, then hedging activity, then more price movement, or less. The loop feeds moves where dealers sold the options and starves them where dealers own them. OI tells you where the loop could engage; gamma tells you how large the hedging trades would be. Neither tells you which way the loop runs.

10
## From Theory To Trading
From the mechanism to a routine.

You now have the complete picture: what open interest is, where to find it, how to convert it to usable levels, which levels the framework picks out, and the mechanism claimed for them.

The final lesson brings it all together into actionable trading frameworks. You'll learn systematic approaches for incorporating OI analysis into your trading process, from pre-session preparation to trade execution to position management.

| Lesson | Topic |
| 01 | Foundations of Open Interest |
| 02 | Reading the CME & Data Access |
| 03 | Futures to CFD Conversion |
| 04 | The Open Interest Matrix |
| 05 | Gamma & Dealer Dynamics |
| 06 | Trading Frameworks |

The previous lesson is The Open Interest Matrix. The final lesson is Trading Frameworks.

Checkpoint
### Check What You Can Now Do
Six questions. Answer each one before you open it.

1. A call on the euro future has a delta of 0.50. What does a one-pip rise in the future do to its value?
2. A dealer sold the 8,450 calls at 1.1600. Price is at the strike with five trading days left. How much of the hedge is in place?
3. Another dealer owns those calls and hedges them. Price rises 10 pips from the strike. What does this dealer do?
4. On the estimate that takes dealers to own the calls and to have sold the puts, where is the flip for the matrix, and which side of it is the calm one?
5. From 30 trading days to 1, what happens to gamma at the strike, and 150 pips away from it?
6. What would you count to tell a brake from an accelerator at a large strike?

## Key Takeaways

Delta And Gamma
Delta = how much option value changes with price; Gamma = how fast delta changes

The Hedge
Dealers hedge by trading the underlying. The hedge follows a rule, and its direction depends on which side of the option they are on

Short Gamma
Short gamma = dealers buy rallies, sell dips, which adds to moves

Long Gamma
Long gamma = dealers sell rallies, buy dips, which takes away from moves

Call Walls
A call wall resists only if dealers own the calls. Dealers who sold them are half hedged at the strike and keep buying through it

Put Walls
A put wall supports only if dealers own the puts. Dealers who sold them are half hedged at the strike and keep selling through it

Squeezes
A gamma squeeze is the short gamma case: hedging chases price. It needs dealers to have sold the options at that strike

Expiry
Gamma gathers at the strike near expiration: about 5.5 times larger there with 1 day left than with 30, and all but gone at strikes far away

Size
The bigger the OI at a strike, the bigger the potential gamma effect at that level, in whichever direction

Disclaimer
Educational content only. Not financial advice. The figures and worked examples in this lesson use simulated data, made for the purpose of example.

Previous: Lesson 4, The Open Interest Matrix
Next: Lesson 6, Trading Frameworks
The final lesson of the series puts all of this to work as a routine before a session.

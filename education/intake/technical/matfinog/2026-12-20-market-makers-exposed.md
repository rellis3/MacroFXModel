# Market Makers Exposed

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg); says he was one of three market makers for stocks, ETFs and futures at "the biggest bank in the Nordics" (~2,000 instruments, ~10,000 trades a day) |
| URL | https://www.youtube.com/watch?v=Mx1ErAkPkQQ |
| ReelScribe id | j57c6ytq16ar3yjyvt95xehh498meqkc · 12:28 |
| Recorded | unknown (says the community launched five months earlier, with a price rise "before December 1st"). About the last third is a sales pitch |
| Processed | 2026-12-20 |

## Lesson
A market maker earns in two ways: the spread, and directional positions carried on the inventory that client flow
leaves. The mix depends on liquidity. On an FX desk more than 90% of P&L is spread, because offsetting client flow
arrives almost at once and hedging is cheap. On a structured-credit desk more than 90% is positioning. His Nordic equity
desk was about 70% directional and 30% spread, because client flow was scattered across many names and rarely netted.
Directional positions must be "justified by client flow": the strategy decides how to skew the inventory, but he can't
go long a name nobody is trading with him. Risk is set as a yearly profit target T with limits: maximum drawdown about
20% of T, and a daily VaR limit about 60% of T, which is a worst-case scenario limit, not an expected loss. A fund manager
does the same job (develop, test and validate strategies, then monitor risk) inside a mandate and on a pool of capital
rather than on client flow.

## Approach
Mostly career and industry context, no data. Useful only where it changes how we read dealers.
- **Framing**: the "dealers are always delta-neutral" assumption is wrong. Inventory is skewed on purpose within the flow.
- **Risk habit**: limits are fixed against the profit target before the year starts (drawdown stop, scenario VaR).

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Spread vs directional share of MM P&L scales with liquidity: FX >90% spread; structured credit >90% positioning (MC) | mechanism | UNTESTED (industry anecdote; we have no dealer P&L data) |
| 2 | His desk: ~70% directional / ~30% spread, because client flow didn't net across many Nordic names (MC) | mechanism | UNTESTED (single-desk anecdote) |
| 3 | "Your directional positions need to be justified by the client flow" (MC) | mechanism | UNTESTED. It bears on how we read dealer positioning: the dealer's net exposure is part hedge, part chosen skew |
| 4 | Risk limits in proportion to the yearly target T: max drawdown ≈ 20% T, daily VaR ≈ 60% T; "these are the exact proportions" (MC) | industry | UNTESTED. Internally odd: a one-day scenario limit three times the yearly drawdown stop only makes sense as a stressed / all-positions-go-wrong number, which is how he describes it. Treat it as one person's example |
| 5 | 99% of desks quote fully automatically (MC) | industry | UNTESTED; plausible for listed products |

## What we could learn
- **Drawdown limit fixed against the target before the year** (MC): ALREADY DO in spirit (the Portfolio Book and prop
  studies size to a drawdown budget). Nothing to change.
- **Dealers are not delta-neutral by default**: worth keeping in mind when we read GEX as pure hedging flow. The desk's
  gamma work already treats the dealer-short-options sign as an assumption; this is an extra reason why a gamma sign
  could be a weak proxy (`gex-split-book` NULL reads the CME sign as a proxy for a common state). Knowledge, not method.

## Research ideas
Not carded: no testable market claim on data we hold.

## Routes
- Knowledge → `education/knowledge/microstructure.md`: MM P&L split by liquidity; inventory skew backed by client flow; risk-limit shape (MC, anecdote).
- Teach → `education/knowledge/LESSON_CANDIDATES.md`: "how a market maker earns (spread vs inventory) and why FX desks are spread businesses", a clear explainer for a Theory Lab microstructure lesson.
- Nothing new for research method.

## Quotes
- "99% of the internet thinks that market makers only make money out of the spread. They're always delta neutral" (~1:45)
- "The more liquid the market … the larger the percentage of the money that you make out of the spread" (~3:45)
- "Your directional positions need to be justified by the client flow" (~4:45)
- "Developing trading strategies on the back of client flow and monitoring the risk" (~6:25)

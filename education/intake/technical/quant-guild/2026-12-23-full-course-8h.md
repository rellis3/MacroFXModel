# Quant Guild: the 8-hour full course (toolkit, sell side, buy side)

| | |
|---|---|
| Lane / source | technical / quant-guild |
| Speaker(s) | QG = Roman Paolucci (all claims) |
| URL | not supplied (pasted transcript, 2026-12-23) |
| ReelScribe id | none · about 8 hours (~74k words) |
| Recorded | unknown; a compilation of earlier lectures |
| Processed | 2026-12-23 |

**Not an independent source.** It splices his own lectures, several already processed, so a point repeated here adds
no weight to it. Raw text: `raw/technical/quant-guild/2026-12-23-8h-full-course.txt` (gitignored, lost when a cloud session ends).

## Lesson
Three layers. **Toolkit:** probability, random variables, stochastic processes, Brownian motion, Itô. **Sell side:** the
fair value is a discounted risk-neutral expectation; quote a spread round it and hedge; Black-Scholes, implied vol,
Heston and Fourier pricing, rough vol, deep hedging. **Buy side:** survival and geometric growth, not prediction;
diversify what can be diversified, hedge market beta, run unrelated "pods", and judge combining by drag and drawdown.
The thread: nobody knows one outcome, so act on a positive expectation, many times, without going broke.

## What is in it, against what we already had
| Segment | Already noted | New in this cut |
|---|---|---|
| Probability, events, Bayes, counting | stochastic-processes course | teaching only |
| Random variables, processes, Brownian motion | brownian-motion, abm-gbm-masterclass | nothing |
| Itô's lemma and integral | (lectures 29, 31: not done before) | teaching only |
| Dice market making; Black-Scholes derivation; trading a mispriced option | — | yes: checked below |
| Stochastic vol, Heston + FFT | volatility-is-rough (partly) | teaching only |
| Rough volatility | volatility-is-rough (same lecture) | nothing |
| Deep hedging | deep-hedging (same lecture) | one claim checked below |
| Portfolio theory, alpha vs beta, volatility drag, tail hedging | volatility-drag, engineer-portfolios, diversification-vs-hedging | little |
| PCA risk decomposition; pods; market-neutral pairs; levered alpha overlay | hedge-funds shorts (partly) | yes |

## Approach
- **Framing**: pricing and trading are expectation problems; "positioning and survival", never predicting a path.
- **Model choice**: a model you know is wrong beats quoting blind; reject on mechanism first (variance must mean-revert).
- **Evidence**: mostly simulations that are true by construction; the real-data parts (PCA, pairs) are in-sample.
- **Kill rule**: none stated for any strategy.
- **Costs**: named often (hedging frictions, short borrow), left out of every equity curve shown.
- **Failure modes he names**: model risk, non-converging statistics, correlation rising in stress, drifting beta.
- **Missing**: **adverse selection.** His market maker never trades against someone who knows more, so "quote round
  fair value and collect spread/2" is shown only for a counterparty who picks a side at random.

## Claims checked (scratch simulation, 2026-12-23, numpy seed 7)
1. **"Buy the 14.23 call at 14.10, repeat, and the average is positive" (his demo, 100,000 trades).** True on average,
   but invisible in practice: edge 0.13, payoff sd 22.5, so about **118,000 independent trades** for t = 2 and 230,000 for
   80% power. Unhedged, the P&L is also mostly drift if the real drift is not the risk-free rate. Delta hedging daily cuts
   the sd to 0.66. The lesson to keep: an edge is only usable beside the number of trades needed to see it.
2. **"Discrete hedging: lower expected P&L, higher variance."** Only half right. With no costs, mean P&L is zero at 5, 52
   and 252 rehedges (+0.009, -0.003, +0.001, all within 1 se); sd falls 4.39, 1.43, 0.66. The lower mean comes from
   **costs**: at 10 bp of stock traded, -0.19, -0.36, -0.63. So fewer rehedges buy mean with variance.
3. **Shannon's demon: "two net zero in expectation strategies... generate equity."** Wrong if it means zero mean return:
   rebalancing gives mean wealth 1.006 (true 1) and median 0.91 after 1,000 steps at 2% sd. It needs a positive mean
   return (mean = half the variance, so each leg alone goes nowhere): then the median goes 1.00 alone, 1.11 rebalanced.
   Rebalancing removes drag; it creates no expected return.

## Claims not checked, to distrust
| Claim (QG) | Why | On file? |
|---|---|---|
| Equal-weight pairs long/short: single Sharpes modest, together 1.9, beta 0.03 | pairs chosen with hindsight, no costs or borrow, one window | UNTESTED; our reversion spreads are NULL or thin (`residual-reversion-fx`, demoted `yield-spread-sleeve`) |
| That book levered and stacked on the S&P: 164% vs 86% | the same in-sample book plus leverage | PARTLY: `rule-a-portfolio-second-book`, `portfolio-book-validate` (our CFD book 0.21 after haircuts) |
| Dollar-neutral Coke/Pepsi is beta neutral "assuming" equal betas | the assumption is the thing to test | UNTESTED: `portfolio-construction` Q5 |
| Watches or sports market making are uncorrelated with equities, "no back test needed" | illiquid marks are stale and smoothed; mechanism is a prior, not a result | UNTESTED: Q1 |
| First principal component is market risk, second is sector | 9 stocks, no stability check | method lesson #3 |
| A hedged book beats an unhedged one over the long run | one simulation | UNTESTED: Q3 (use a priced hedge index) |

## Against other teachers
| Theme | QG here | Others on file | Where it lands |
|---|---|---|---|
| How a market maker earns | spread only; hedging erodes it | MatFinOg (ex-market maker): spread **and** client-flow positioning, over 90% spread in FX, mostly positioning in thin books | MatFinOg's is the fuller picture; both anecdotes |
| Diversify by mechanism, not fitted correlation | yes, with beta and pods | his Dalio note; Macro Trading Floor E06 (trailing correlation misprices stress) | agree; our test is Q1, not yet run |
| Hedge ratio | beta ratio, rebalanced; then uses dollar-neutral | Crown: market-cap ratio "is beta neutral" (disputed in CROWN_WATCH) | neither shown to stay neutral: Q5 |
| Volatility targeting and leverage | lever the diversified book to a vol target with min/max clamps | MatFinOg: sizing lifts Sharpe 0.44 to 1.0 | DISAGREE that it is a return tool: `vol-target`, `vol-managed-mm` |
| Prop or casino survival | a positive edge reaches the long run only if ruin is avoided | C.OG EV modeler, MatFinOg prop items: read pass rates against a zero-edge twin | ours is stricter (#28) |
| Variance risk premium | sell overpriced insurance, pay out in crises | VRP note; `variance-premium-direction`, `positioning-flow-vrp` UNDERPOWERED as direction | vol information only |

## Interesting points
- The call demo above: a "positive expected value" can need more trades than anyone will ever make.
- "Correlation is time-varying and mean reverting; diversification fails when you need it": his own picture of pods is
  to get independence from different jobs, not from more names (27% of 9-stock variance is one factor; 20% of 100).
- Scaling a 4x horizon by 4^0.14 (about 1.2) instead of 2 is a good house unit for any roughness claim.

## What we could learn
- **Say how many trades it takes to see the edge** (claim 1). ALREADY DO in studies (MDE); not shown on the desk's
  forward records or tools. Carded as a build idea, not a method lesson.
- **Known-answer check before believing a simulation statement** (claims 2, 3). Lesson #1 again, same source.
- **Name the edge source** (his "mispricing vs performance-driven"). Lesson #4 again, same source.
- **Asynchronous marks understate correlation** (mine, not QG's): Q1 already reads weekly beside daily; keep both.

## Research ideas
No new cards. Added to `portfolio-construction`: an extra readout on Q1 (share of the first principal component across
the books, calm vs stress), a known-answer line on Q2, and this item as a source on Q5. Rough vol: nothing beyond its agenda.
Not carded: equity pairs long/short (no single-stock data here); deep hedging and rehedge bands (the desk runs no options book).

## Routes
- Method -> `education/RESEARCH_METHOD_LESSONS.md`: two "Disagree" rows (zero-mean rebalancing; decorrelation asserted without data).
- Test -> `portfolio-construction` Q1, Q2, Q5 (additions only).
- Knowledge -> `education/knowledge/microstructure.md`: market-making edge and what it leaves out.
- Teach -> `education/knowledge/LESSON_CANDIDATES.md`: dice market making to option pricing.
- Build -> `education/knowledge/BUILD_IDEAS.md`: "trades needed to see this edge" readout.
- Playbook updated; no market calls to score.

## Quotes
- "Nobody can ever predict the value of one trade. The question is whether or not that distribution has a positive expected value."
- "Just because you assumed more risk in this AI startup, it does not mean that you are going to achieve a greater return."
- "If we had true dynamics, we wouldn't be building models in the first place."

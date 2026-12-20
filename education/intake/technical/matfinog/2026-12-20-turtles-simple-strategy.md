# The Trading Strategy That Made HUNDREDS of MILLIONS (And Why It's SIMPLE)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; says 7 years bank market maker, EUR 30M+ P&L, now runs a hedge fund that automates all its strategies; sells "The Institutional Protocol") |
| URL | https://www.youtube.com/watch?v=rNC90QEgp-Q |
| ReelScribe id | j570psk7jne0bcxxntxb68qwsn8mfer9 · 9:07 |
| Recorded | unknown (channel started 2025-05) |
| Processed | 2026-12-20 |

## Lesson
Start with the simplest version of a published idea, backtest it as is, and add complexity only if the plain version
already shows a positive drift; otherwise discard it and test the next. Complexity adds places to break and makes it
impossible to tell whether the strategy is doing what you meant. His worked example is a "Turtle-style" trend breakout on
hourly NQ futures: trade only in the direction of the 200-period SMA, enter on a break of the prior 40-bar high/low,
2×ATR stop, risk 2% of the account per trade (so size scales inversely with volatility). He shows a rising equity
curve, about 30% winners, an average win of $4,850 against an average loss of $1,700. The test he shows is in-sample,
with no stated window, trade count, costs or benchmark.

## Approach
- **Question**: "does a simple rule set have a positive drift in its equity curve?" Judged by eye first, then by win rate
  and payoff. No benchmark is named (not buy-and-hold NQ, not random entries with the same exits).
- **Evidence**: one in-sample MultiCharts backtest, one instrument, one timeframe. The video spec (2×ATR stop only)
  differs from the caption spec (adds a 40-bar opposite-break exit, 20-period ATR, a close beyond the level).
- **Kill rule**: "if it doesn't [have positive drift], throw it away and test the next one".
- **Habit**: the strategy pipeline is papers → simplest code (via an LLM) → backtest → add complexity in "small isolated
  steps" → port to other instruments → a portfolio of strategies.
- **Model choice**: simplicity for interpretability and debuggability ("you instantly know when your strategy stops
  working"), not for fit.
- **Failure modes named**: complexity as cover for ignorance (guru "20 confluences"), neural nets with no logic behind them.
- **Not addressed**: costs, out-of-sample, multiple testing across "hundreds of ideas" and across instruments.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Richard Dennis's Turtles were taught "one of the simplest trend-following strategies" and made "hundreds of millions" (MC) | history | Not ours to test. Factual caveat: the published Turtle rules are 20/55-day Donchian breakouts on daily bars of a diversified futures list with N-unit sizing; the 200-SMA/40-bar/60-minute version is MC's own, and "60-minute is the time frame Dennis used" is not what the published rules say |
| 2 | 200-SMA filter + 40-bar breakout + 2×ATR stop on 60-min NQ: about 30% win, avg win $4,850 vs avg loss $1,700, rising equity curve (MC) | trading | PARTLY ON FILE: Strategy Lab Turtle 20/10 daily (sweep 10/5, 30/15, 55/20), in `MD files/BACKTEST_INDEX.md` row `strategy-lab.html`: 0 of 12 famous strategies survive (DSR, costs, one split, none beat buy-and-hold OOS), 2026-07-18. `trend-following-fx` NULL; broad multi-asset ~0.3 OOS, barely beats B&H. Differs: hourly NQ, 200-SMA gate, ATR stop. Arithmetic on his numbers: 0.3×4,850 − 0.7×1,700 = +$265 a trade gross, payoff 2.85; no costs, n or window given, and on a long-drift index the benchmark is B&H |
| 3 | A breakout system "loses a little, wins big", as a long-run breakout should (MC) | mechanism | ON FILE as a property of trend payoffs (positive skew); the shape alone is not edge: lesson #27 (management on a no-drift entry reshapes win rate vs payoff, mean ~0R) |
| 4 | Size = 2% account risk over an ATR stop, so size falls when vol rises (MC caption) | method | ON FILE: `vol-target` VALIDATED (sizing by forecast σ: steadier risk, TREND Sharpe −0.16 → +0.16, +0.32 [+0.14, +0.50]; which σ does not matter) |
| 5 | "A strategy that fails on ES might work beautifully on gold or oil" (MC) | method | DISAGREE as stated: per-instrument hunting without a correction is the multiple-testing trap; Strategy Lab applies DSR across every variant tried |
| 6 | LLMs let you "test hundreds of ideas fast" (MC) | method | ALREADY DO the speed; the count of ideas tried is what the trial ledger (`MD files/TRIAL_LEDGER.md`) and DSR exist to charge for |

## What we could learn
- **Simplest version first, add one isolated change at a time** — ALREADY DO: `research-director` incremental value,
  RESEARCH_METHOD_LESSONS "Mechanism before features; no kitchen sink", lesson #12 (name what an extension gives up).
- **Equity-curve drift by eye as the gate to add complexity** — DISAGREE: an in-sample, no-cost curve with no benchmark is
  not a result (`results-honesty` §2–3). On NQ 2010s–2020s almost any long-biased rule drifts up; the gate needs B&H and
  a random-entry control with the same exits.
- **Port a failed strategy to other instruments until one works** — DISAGREE (data-rules multiple testing; Strategy Lab
  DSR; the trial ledger). Porting is fine if the instrument set is fixed before the run and all of it is reported.
- **Vol-scaled risk per trade as the default sizing** — ALREADY DO (`vol-target`).
- **Industry context**: he says simplicity lets you "verify that the execution matches your rules" — ALREADY DO via
  live-vs-backtest alignment (`backtest-artifacts` CONTEXT: Fib Atlas 85.7% bt vs 39.6% live).

## Research ideas
- Hourly NQ "Turtle-variant" (200-SMA gate, 40-bar break, 2×ATR stop, 40-bar opposite exit, ATR risk sizing) · net of
  NQ costs · 2010–2026 with the lockbox · benchmark B&H NQ at matched vol and the same exits on random entries (lesson #27)
  · what it changes: little; the prior from Strategy Lab, `trend-following-fx` and `portfolio-book-validate` (trend sleeve
  0.00 CFD-tradeable) is weak, and a single-instrument trend sleeve is thin by design (`CROSS_ASSET_TREND_DESIGN.md` §1).
  **Not carded**: the family is on file; one more single-market trend variant would add a trial, not information. If the
  owner wants it, it belongs as a new spec in Strategy Lab (which needs an intraday mode), not a study.

## Routes
- Method -> RESEARCH_METHOD_LESSONS: simplest-first (ALREADY DO), cross-instrument hunting and eyeball drift (DISAGREE).
- Knowledge (reasoning) -> `education/knowledge/microstructure.md` or a trend entry: trend payoff shape (30% win, 2.85
  payoff) and why that shape alone is not edge.
- Teach -> LESSON_CANDIDATES: "the Turtle rules vs the YouTube Turtle rules" as a worked example of spec drift and benchmarks.
- Test: not carded (on file, see above).

## Quotes
- "Complexity hides ignorance and it gives them insurance." (~1:31)
- "Your goal should always be the best P&L, the lowest drawdown, and the smoothest equity curve with the least possible amount of complexity." (~3:20)
- "The strategy is profitable around 30% of the time. But we have an average winning trade of $4,850 versus an average losing trade of $1,700." (~6:36)
- "If it doesn't, throw it away and test the next one." (~7:55)

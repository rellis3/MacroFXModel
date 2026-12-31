# Allow Me To Reintroduce Algo Trading

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; caption links "code templates" in "The Institutional Protocol") |
| URL | https://www.youtube.com/watch?v=ES3YcoZ5RLY |
| ReelScribe id | j57ej15pagny8r0xm63jtsjy818memyz · 13:15 |
| Recorded | unknown (channel started 2025-05; says "in 2026") |
| Processed | 2026-12-20 |

## Lesson
MC says retail algo trading needs two tools: an off-the-shelf backtest and execution platform (MultiCharts, TradingView,
NinjaTrader, MT5), so the same code that was tested is the code that trades, and an LLM used iteratively (build the
entry, check it; add a condition, check it; add the exit, check it). Once a rule is in code you can test anyone's claims,
run "what if" experiments on every input, and automate. Automation means you know the distribution of outcomes, so you
can tell a normal losing stretch from a broken strategy and stop at a pre-set loss. It also lets you run a portfolio of
strategies. Start with "stupidly simple strategies" (SSS), e.g. open at 9:30 and close at 10:00 with one contract, or go
long on a break of the previous session high with the stop at the session low, 1R target, flat by the close. The caption
says results on the channel are "gross of costs unless stated otherwise".

## Approach
- **Question**: SSS-style yes/no rules, "in sample, out of sample, that's it".
- **Evidence**: backtest on the platform; "a proper validation process" before live (not described here).
- **Kill rule**: per-strategy loss limit taken from the outcome distribution (his example: expected +$5,000 over 10
  trades, "most you can lose is $3,000"; at −$2,000 keep going, at −$3,000 stop).
- **Habit**: LLM coding in small verified steps; same code for backtest and live.
- **Model choice**: few rules, since "every rule that you add is a breaking point" (3 rules break in 3 places, 15 in 15).
- **Costs**: gross unless stated (caption). Not discussed in the video.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Commercial backtest engines are "stress tested by thousands of traders", so "whatever the backtest is telling you, you can trust it"; a failure is the idea's, not the engine's (MC) | method | DISAGREE: `backtest-artifacts` CONTEXT (QMR's edge was stops not live for the first hour; Fib Atlas 85.7% backtest vs 39.6% live; vol CLI scored 95% of wins before entry). Platform engines also make intrabar fill assumptions on OHLC bars, and the user's own code can look ahead. The engine is not the only failure point |
| 2 | Same code for backtest and live removes a whole class of mismatch (MC) | method | ALREADY DO partly: `MD files/LIVE_BACKTEST_ALIGNMENT.md`; NT8 automation proposal (`plans/archive/NINJATRADER_AUTOMATION_PROPOSAL.md`) |
| 3 | Iterative LLM coding, verifying each piece (MC) | method | ALREADY DO in spirit (tests, guard tests, `bug-audit`); lesson #1 (positive control from outside the pipeline) is the stronger form |
| 4 | Turning every input as "a knob" (10:30 vs 10:00, RR 1.5 vs 1 vs 2) is "tremendously beneficial" optimisation (MC) | method | DISAGREE: unpenalised parameter search is data snooping; we use plateau checks, the lockbox, DSR and the trial ledger. His own concept video warns against "that single setting that looked perfect by accident" |
| 5 | Automating 100% of trades means you know your outcome distribution; stop at the expected worst loss (MC) | method | PARTLY: lesson #20 / `model-audits` Q6 (track legs against a bootstrap band). DISAGREE with the specifics: 10 trades is too few to tell broken from unlucky, and a stop at the band's edge kills a sound strategy at that band's false-alarm rate. Use a block-bootstrap drawdown percentile and a minimum trade count |
| 6 | "90% of consistently profitable traders automate; 98% of institutional trades are automated; prop firms fight you to stop you automating" (MC) | context | Unsourced; not used |
| 7 | A portfolio of strategies is "the only realistic way to make money virtually every single month" (MC) | mechanism | ON FILE (diversification): `rule-a-portfolio-second-book` VALIDATED (corr −0.013, combined Sharpe 1.61 upper figure), lesson #7 |
| 8 | SSS: 9:30→10:00 one contract (MC) | trading (example) | PARTLY ON FILE: `close-window-momentum` NULL for the first half hour (NQ/ES) |
| 9 | SSS: long on break of previous session high, stop at session low, 1R, flat EOD (MC) | trading (example) | PARTLY ON FILE: `market-stats-pd-break-oot` UNDERPOWERED (NQ prior-RTH break −0.002R [−0.040, +0.035], n 3,058; DE30 cash-day break +0.062R [+0.009, +0.116]); `market-stats-prior-break` UNDERPOWERED. His stop (session low) and 1R target differ |
| 10 | Student passed a challenge and got a payout while at work after 47 blown (MC) | anecdote | Not evidence (see autopsy note claim 6; lessons #28, #29) |

## What we could learn
- **Backtest engine ≠ trusted** — DISAGREE (above). Our rule stays: a too-good backtest has a bug, usually in what it was
  allowed to see.
- **Unpenalised input sweeps** — DISAGREE (`data-rules` multiple testing, lockbox, DSR, plateau).
- **Pre-set per-strategy loss limit from the outcome distribution** — DON'T DO as a written rule. This is the second source
  after the autopsy video, and QG covers the band half (lesson #20). Adopting it would take: each FORWARD row
  stating a stop condition (block-bootstrap p95 drawdown at the trade count reached, minimum n before it can fire) beside
  its read date.
- **One shared code path for test and live** — ALREADY DO where bots exist; worth keeping as the house standard for the
  NT8 automation.

## Research ideas
Not carded. Both SSS examples are on file (`close-window-momentum`, `market-stats-pd-break-oot`). The kill-rule
idea is a method change to `research-protocol` FORWARD rows, not a market question; the measurement half is `model-audits` Q6.

## Routes
- Method -> RESEARCH_METHOD_LESSONS: lesson #20 (+ kill-rule extension, 2 MC items + QG); DISAGREE rows: "trust the
  platform's backtest", "every input is a knob".
- Build -> BUILD_IDEAS: per-forward-record "inside / outside expected band" chip with drawdown vs bootstrap p95 at the
  current trade count (owner's call; reads the same band as `model-audits` Q6).
- Knowledge: none.

## Quotes
- "Whatever the backtest is telling you, you can trust it. If the strategy doesn't make money, it is the idea that failed." (~2:45)
- "You build your entry logic, you check it. You add another entry condition, you check it. You add the exit, you check it again." (~4:45)
- "Every rule that you add is a breaking point." (~11:00)
- "In sample, out of sample, that's it. That's a strategy." (~12:00)

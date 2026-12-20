# Why Your Trading 'Strategy' Will Never Make You Money (concept vs strategy)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; sells "The Institutional Protocol", linked in the video) |
| URL | https://www.youtube.com/watch?v=3qMArQutPmE |
| ReelScribe id | j573wrj4vd5camw67x2srg0scs8mfzft · 9:11 |
| Recorded | unknown (channel started 2025-05) |
| Processed | 2026-12-20 |

## Lesson
A concept (fair value gap, liquidity sweep, order block, footprint, gamma exposure) is not a strategy. A strategy has a
"why" (a reason a specific behaviour should pay), then a precise entry, a precise exit and a defined size, written so
plainly that "a computer or a complete stranger" would take the same trade. Only then can it be tested on history
before risking money, including a check that it hasn't been bent to fit the past. Stitching several untested concepts
into one discretionary trade ("Frankenstein") means the parts were never tested apart or together. Plato's cave is the
frame: concepts are shadows, data and models are what cast them. No data or numbers in this video.

## Approach
- **Question**: does a fully specified rule have positive expectancy on history, and could the result be a fit to the past?
- **Evidence**: none shown; it is a framing video.
- **Kill rule**: implicit: a strategy that fails the historical test is not traded; the concept trader "finds out ... by
  losing real money".
- **Habit**: write the mechanism first ("before anything else, it has a why"), then the rules, then the test.
- **Failure modes named**: combining components never tested apart or together; mistaking learning for progress;
  "the single setting that looked perfect by accident" (overfitting).

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | "A concept is not a strategy"; an untested combination of concepts has no expectation (MC) | method | ALREADY DO: every desk idea is a pre-registered rule with entry/exit/benchmark (`research-protocol`) |
| 2 | Components must be tested "together and ... apart" (MC) | method | ALREADY DO in parts: filter studies test the add-on against the base (`ema-regime-line-filter`, confluence work `MD files/CONFLUENCE_LIVE_VS_BACKTEST.md`); Disagree-table row (Darius FX) on stacked descriptors overlapping |
| 3 | A model needs a "why": a reason a specific behaviour should hand you an edge (MC) | method | Lesson #4 "Name the edge source" (DON'T DO in prereg §1). Second independent source for the same rule |
| 4 | Rules clear enough that a stranger takes the same trade (MC) | method | ALREADY DO: bots, specs, `forge/*_PREREG.md` |
| 5 | Check you "haven't just stumbled on that single setting that looked perfect by accident" (MC) | method | ALREADY DO: plateau check, DSR, lockbox (`stats-defaults`, data-rules) |
| 6 | SMC/ICT concepts are shadows of something real moving underneath (MC) | mechanism | PARTLY: several ICT/SMC-style levels tested and mostly null vs placebo (`confluence-levels-trade` NULL: retail levels incl. M15/H1 fair value gaps at a vol line, 0 of 32 survive BH; `gold-night-range-breakout`, `opening-range-break`); not a claim we can test as stated |

## What we could learn
- **Mechanism ("why") before rules** — ALREADY DO in spirit (`cog-question-style` "mechanism first") / DON'T DO as a prereg
  field: lesson #4 proposes "Edge source: skill / structural mispricing / risk premium; who is on the other side". MC is a
  second, independent source (QG was the first), which meets the 2+ rule for putting the edit to the owner.
- **Test each component alone and in combination** — ALREADY DO for single filters; DO WORSE for multi-condition rules:
  we rarely report the full ablation (each leg alone, all pairs, all together). Candidate line for `stats-defaults`:
  "a rule with k ≥ 3 conditions reports each condition's marginal effect (leave-one-out) beside the full rule".
- **Specification so a stranger gets the same trade** — ALREADY DO.

## Research ideas
Not carded: a framing video with no market claim.

## Routes
- Method -> RESEARCH_METHOD_LESSONS: lesson #4 second source (now PROPOSED with 2+ sources); new candidate "ablation table
  for k ≥ 3 condition rules" (WATCH).
- Teach -> LESSON_CANDIDATES: "concept vs strategy" and the Frankenstein test, a plain intro for the owner's lessons on
  why discretionary confluence can't be scored.
- Nothing new on markets.

## Quotes
- "You don't have a trading strategy. You have a collection of concepts." (~0:40)
- "A body assembled out of parts that were never tested together and never properly tested apart either." (~2:30)
- "A model is a complete idea with a reason to exist. Before anything else, it has a why." (~5:45)
- "Conditions clear enough that a computer or a complete stranger could follow them and take the exact same trade." (~6:20)
- "Every month you get richer in concepts and poorer in dollars." (~4:00)

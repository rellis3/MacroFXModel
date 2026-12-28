# range-line-fillable: lines price had already passed were counted as touches

**Exploratory for the range-line book (not pre-registered). For `range-ladder-placebo-confirm` it is a RE-RUN under that study's own registered rule, with the fault fixed.** 2026-12-27/28, branch `main`.

## Verdict of the re-run: NULL (was VALIDATED)

## The fault

`js/rangeLineAnalyser.js` `analyseRangeWindow` looks for the first bar, once a line is known, whose high is above the line (or low below it). If price is already beyond the line, that is the very first bar.
The "touch" is then priced at the line, which nobody could have traded. The live bot does not take such trades ("never retro-enter"), so its backtest promised what it could not get.

## 1. The range-line book (Asia and Monday lines, 19 markets, out of sample mid-2022 to 2026-12-11)

`scripts/fib-gate-ab/run.mjs --near`, rows in `bot_book_near.jsonl` (without `--near`: `bot_book.jsonl`). Correct touch rule = the first bar that opens on the near side of the line and touches it. Average net result per trade, in % of price. Between 27% and 51% of the trades were impossible fills, by market.

| Book | Trades | Net per trade | Markets positive |
|---|---|---|---|
| As coded | 50,955 | +0.1295% | 19/19 |
| **Correct touch rule, rules relearned on it** | 24,341 | -0.0082% | 2/19 |
| ... confluence gate on, fibs counted | 10,015 | -0.0100% | 1/19 |
| ... confluence gate on, fibs not counted | 7,591 | -0.0106% | 2/19 |
| Correct rule, relearned with the bot's own exit | 21,618 | -0.0035% | 6/19 |
| ... gate on, fibs counted | 8,526 | -0.0072% | 2/19 |
| ... gate on, fibs not counted | 6,172 | -0.0098% | 2/19 |
| Correct rule, bot's own exit, before costs | 21,618 | +0.0153% | 18/19 |
| First pass: old rules, impossible fills simply dropped | 37,667 | -0.0151% | 0/19 |

The whole result came from fills nobody could get. What is left before costs is smaller than the costs. The confluence gate does not help, with or without fibs counted.

## 2. The "validated" Asia and Monday range edges (15 markets, 2016 to 2026-08-20)

`scripts/range-line-fillable/recheck_edges.mjs`: the original script, same seed, same shifted ladders, but the touch that counts is the first whose minute opens on the near side of the line.
19% of real edge touches and 33% of shifted ones were already past the line. Those mostly score as "continued", so they lowered the shifted ladders' rate more.

| Version | Real edges revert | Shifted | Difference | Verdict by the registered rule |
|---|---|---|---|---|
| As banked 2026-10-20 | 45.31% | 42.38% | +2.92 pp [+2.68, +3.19] | validated |
| **Corrected** | 51.71% | 51.13% | **+0.58 pp [+0.30, +0.87]** | **null** (bar 1.0 pp, MDE 0.42) |
| Original rule on a random path | 43.80% | 41.11% | +2.69 pp [+2.48, +2.91] | "validated", on prices with no levels in them |
| Corrected rule on a random path | 50.28% | 50.16% | +0.12 pp [-0.13, +0.37] | null, as it must be |

Per line, corrected: Asia low +0.77, Asia high +0.33 (both null); Monday low +0.43, Monday high +0.87 (both underpowered, MDE 1.15 and 1.12). A tilt of about half a point is still there; it is under the bar and far under costs.
The study's own control compared shifted ladders with other shifted ladders, so it could not see this.

## Audit

`bug-audit` agent, 2026-12-28, code and data only: rebuilt the test separately on 15 markets, matched the original exactly (+2.924), confirmed the fault with its own random paths (+2.68), and found that my first correction (+0.31)
threw away lines that price later came back to. Fixed; its own figure for the fixed rule is +0.60 [+0.32, +0.89]. The race also starts inside the touch minute; starting it a minute later moves the figure by 0.02.

## What else reads the same function (effect not measured)

`range-ladder-placebo` (same method, banked underpowered: its +0.91 pp and its edge figures carry the same fault), the range-line strategy page and the bot's plan, levels-v2 grades, the liquidity backtest, `js/confluenceTest.js`.
`range-edge-limit-fade` used resting orders on real bid and ask and was null already.

The analyser has the correct rule as an option (`nearSideOnly`), off by default: switching it on changes the strategy page and the bot's plan, which is the owner's decision.

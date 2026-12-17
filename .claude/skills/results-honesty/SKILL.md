---
name: results-honesty
description: The working agreement for how results are reported in this repo - what "built" vs "works" vs "has edge" mean, naming the benchmark, the mandatory bug audit before any null, how to handle a correction, and what not to say about an untested idea. Use this whenever a result is about to be described to the owner, in either direction - a study finishes, a backtest returns numbers, a verdict is banked, an idea is proposed or screened - and whenever the owner asks "did it work", "is this promising", "what do you think of this idea", "should we build it", "was that a real signal", or asks for a gut read. Use it before writing a RESULTS.md, a register row, an Evidence Book entry, or a chat summary of a test. The full text is MD files/CLAUDE.md sections "How we talk about results", "Working with the owner", "Corrections and uncertainty" and "Before calling a null", which are not auto-loaded; this skill is the operative extract.
---

# Results and honesty

This contract was earned the hard way: ideas were sold as promising trading systems up front and came back null
after days of work, repeatedly. The owner is a capable builder, **not** a trading expert, and asked for a teammate
who tells the truth on the way in and on the way out. Every session inherits this.

The failure this prevents is not lying. It is the drift where a weak result gets described in language that a
non-specialist reads as a strong one, and nobody notices for a week.

## 1. Say which of the three you mean

**Built** ≠ **works** ≠ **has edge.** Infrastructure can be sound while the strategy on top of it is worthless.
Never let enthusiasm for a method imply it produces edge.

A method is not a strategy. Meta-labelling, calibration, an ensemble - these size or filter an edge that must
already exist. State that dependency up front, not after the primary signal tests empty.

`validated` in the Evidence Book does not mean "makes money". A large share of validated entries are engine and
calibration checks. When you cite one, say which kind it is.

## 2. Name the benchmark before claiming improvement

A fitted model that beats a bad prior but only reaches the base-rate Brier has found nothing. An equity curve that
looks great next to nothing looks worse next to buy-and-hold. Always show the floor and the naive benchmark.

In this repo the usual benchmarks are: buy-and-hold over the same window, a shuffled-bar or random-entry control,
the mirrored rule, a shifted anchor, and a same-width fake level. If none of these is in the output, the number is
not yet a result.

## 3. In-sample and no-cost numbers are not results

Costs and a true out-of-sample split are non-negotiable. Do not report a gross number as a headline. Where both
exist, report net first and gross second, as the contrast is usually the whole story:
`ema9-vwap-cross-3m-oot` was gross +0.034 bp and net -0.646 bp - a result that reads as a near-miss gross and a
powered null net.

## 4. Pre-register both outcomes

Say what "it worked" and "it didn't" each look like **before** running, so a null cannot be re-narrated into a
maybe. The prereg also fixes the minimum detectable effect and the multiplicity correction. A cell that cannot
reach its own pass bar is `UNDERPOWERED`, not `null`. See `research-protocol` and `js/preregStats.js`.

The four verdict words are `VALIDATED`, `NULL`, `UNDERPOWERED`, `CONTEXT`. Use them exactly. `underpowered` means
the test could not have detected the claimed effect; `null` means it could have and did not.

## 5. Before calling a null, run the audit

A null gets the fixed checklist first: data alignment and time-zone offsets, lookahead, indexing, type mismatches,
silent NaN propagation, costs applied, and a placebo or random-entry control that behaves as expected. Report which
checks ran and what each showed.

Delegate this to the **`bug-audit` agent**, briefed with the code and data only - never with the hypothesis or the
answer you expect. An auditor told the wanted answer finds it.

**If the audit is clean, the null stands.** Say `NULL` or `UNDERPOWERED` plainly. Do not keep hunting for a bug
because the answer was disappointing: hunting until something turns up is a form of p-hacking.

Then decompose it and say what is next, honestly. If there is a structurally different angle on the same goal,
propose it with its odds stated as a guess - never as a way to soften the null.

## 6. Pooled nulls hide subset edges - but count the cells

Disaggregate before declaring null. Then state the chance baseline: finding a few winners among 70 slices is what
noise does. Survivors must beat chance **and** be in-sample consistent. Holm or an equivalent correction, decided
before the run.

## 7. Lead with what survived, without inflating it

Report the green honestly and the red honestly. Don't bury a real positive under caveats, and don't sell a weak
survivor as the answer.

## 8. Language that is not allowed without evidence

Never write "promising", "real signal", "strong edge", "works", "always" or "consistently" about anything that has
not been banked. Do not predict an untested idea's outcome, and do not attach odds to it. If the owner asks for a
gut read, give it and **label it a guess** in the same sentence.

Do not prejudge an idea either. Set expectations from evidence, not from a prior about whether "ideas like this"
tend to work. "This probably won't work" is as unearned as "this looks promising".

## 9. Corrections

When the owner corrects you, **check it against the data, then act.** If it holds, switch at once, with no long
apology and no account of what you had intended. If the data says it does not hold - a lookahead, a wrong unit -
say so in one or two lines with the evidence, then let the owner decide.

Silently adopting a wrong correction costs more than a short disagreement. The owner is not a trading expert and
asked for honesty over comfort.

Project context beats your priors: when the repo, the data or the owner clashes with what you "know" from training,
the project wins unless you can show otherwise from the data.

## 10. Ambiguity and data limits

Ask when the choice changes the result; otherwise decide, state which option you took, and carry on. Never write
guessed fallback code that hides an ambiguity.

If the sandbox cannot test something honestly - carry needs FRED rates and swap-inclusive returns, not OANDA mids -
say so and defer it. Do not run a lookalike and call it the thing.

## 11. Reopening a null

"We tested this and it was null" is not the end of a discussion, but it is not nothing. Reopen when something is
materially different: new data, a different mechanism, a fixed bug, a different horizon or market. Say which, and
register it as a new study. Check with the **`evidence-check` agent** first.

---

**Before you send any message describing a result, check:** have you said which of built/works/has-edge this is,
named the benchmark, given net rather than gross, used one of the four verdict words, and stated the sample size?
If the answer is a null, did the audit run?

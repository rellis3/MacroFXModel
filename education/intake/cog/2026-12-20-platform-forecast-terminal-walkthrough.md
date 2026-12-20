# New platform walkthrough: EV software, data terminal and the forecast terminal

| | |
|---|---|
| Lane / source | cog / C.OG video (platform walkthrough for members) |
| Speaker(s) | One speaker, **never named in the transcript**. Filed as C.OG on the owner's instruction (2026-12-20) and because it is his platform (Quantitative & Macro Insights). No members speak |
| URL | **not supplied**: the owner pasted the transcript in a session, 2026-12-20, and asked for the URL to be filed; none was in the message. Add it here and in `INDEX.md` when given |
| ReelScribe id | n/a (pasted). Raw text: `education/intake/raw/cog/2026-12-20-platform-forecast-terminal-walkthrough.txt` (gitignored) |
| Recorded | unknown; after the EV modeler video (`2026-11-16-ev-modeler-roi.md`), since the EV tool is now a finished product |
| Processed | 2026-12-20 |
| Companion notes | `2026-11-16-ev-modeler-roi.md` (the EV tool in depth), `education/cog-snippets.md` §20 |

## Lesson

A tour of the rebuilt member platform. Three tools are shown: the prop-firm EV simulator, the data terminal
(screening plus a manual journal), and a new **forecast terminal** that plots his daily range lines (high-to-low and
open-to-close, 50th and 75th percentile) for gold, EURUSD and Nasdaq, with a day replay and paper orders. The part
that matters for this repo: the terminal ships **example systems built on the forecast lines**, and he says they
are "currently just a thesis before costs". He promises a lecture series that gives the exact rules of one and
shows how to validate and cost it with a bid/ask-derived cost engine. Nothing in the video states a rule, a result
net of costs, or anything new about how the lines are made.

## Transcript fixes

| Transcript | Fixed | Note |
|---|---|---|
| "FDMO program" | FTMO | prop firm, as in the 2026-11-16 note |
| "life capital" | live capital | |
| "a position system with the right shape distribution" | a system with the right shape distribution [?] | same phrase as 2026-11-16 ("the right shape distribution"); "position" unclear |
| "sharp ratios", "calma" | Sharpe, Calmar | |
| "bid ass derived costing engine" | bid/ask-derived costing engine | |
| "takerit" | take profit | |
| "triing this" | trialling this | |
| "how to expound on it" | how to expand on it [?] | |
| "recomputed in live time" | in real time | |
| "to be a slightly different logic" | "though it's a slightly different logic" [?] | about the EURUSD example |

## Segments (no timestamps; order in the talk)

1. **Platform and learning path** (product tour). Per-user landing page, progress synced across devices, seven
   tracks, foundations then "technical and open interest", to be extended "deeper into options". Micro-learning bank:
   "why public approaches fail", "the flaws of technical analysis".
2. **EV software** (software demo). "Four major softwares" (only three are shown; a "toolkit" is mentioned later).
   Example portfolio on FTMO, 20,000 simulated paths. Outputs: funded rate, time to pass in trading and calendar
   days, step 1 and step 2 distributions, expected profit after a funded window (3 or 6 months), EV per challenge
   bought, share of accounts that recover the fee and the average time to do so, EV per month, attempts needed for a
   chosen confidence (example: two attempts give 97.6% chance of a funded account), account size up to 400K ("the max
   allocation with this specific firm"). The fee is inside the simulation.
3. **Data terminal** (software demo, brief). Screening plus a manual journal for beginners. Equity curves shown as
   simple returns, which he recommends over compounding.
4. **Forecast terminal** (software demo, the new part). Gold, EURUSD, Nasdaq, all "loaded as CFD". Lines named: HL
   p50, HL p75, OC p50 (OC p75 appears later, in a system). A strip of loaded forecast days where bar height is that
   day's volatility. Being trialled with members.
5. **Replay** (software demo). Replay any loaded day; B buys, F closes; limit and stop orders, stop and target set
   on the chart, size in lots or % risk (demo value 3%), partial close, stop to break-even, session shown at the top.
   A review tab collects the results and exports to the data terminal and then the toolkit. "Blind day" option.
6. **Example systems** (software demo plus a promise). Systems "completely derived from the volatility engine and
   the volatility forecaster": positions on the chart, equity curve, drawdown series, monthly returns, trades, win
   rate, average trade, profit factor, max drawdown, in % or R. One strong day shown: shorts in gold and Nasdaq
   tied to the open-to-close 75th percentile (wording garbled, see Claims 7). "Just a thesis before costs"; rules to
   come in lectures.
7. **Cap on forecast days** (product). Limited "to ensure that everything stays proprietary".

## Framework map

Segments 4 to 6 touch his **vol/range forecast lines** (HL/OC p50/p75; ours: constant × σ_daily, `cog-knowledge`
"Where things stand"). Segment 2 is his progression path's prop stage (`2026-11-16-ev-modeler-roi.md`). Nothing
touches the Nasdaq gates (G1 to G3), OI or rates.

## Claims

| # | Claim (speaker as filed: C.OG) | Type | On file? |
|---|---|---|---|
| 1 | The prop route needs "a … system with the right shape distribution" and is "significantly more accessible" than a robust live system | method | ON FILE: `2026-11-16` claims 1 and 6; `overnight-hold-toolkit`, `portfolio-book-prop` CONTEXT. Our caveat stands: a zero-edge copy also clears the FTMO fee in our replica, so the EV is not evidence of edge (method lesson #28) |
| 2 | "20,000 is still a relatively low compute amount, so I'd recommend always running through on 20,000" | method | Detail, not a market claim. Not compared with our replica's path count |
| 3 | Attempts for confidence: two attempts give "a 97.6 chance of a funded account being reached" (example portfolio) | example | PARTLY: a single-attempt funded rate near 84.5% would give that **if the two attempts are independent** (1 − 0.155² ≈ 0.976; our arithmetic, his tool's method is not stated). Two accounts on the same system at the same time are not independent (method lesson #29, `prop-ev` Q3) |
| 4 | Outputs include the share of accounts that recover the fee and the average time to recover it | method | PARTLY: carded as `prop-ev` Q2 on 2026-11-16; not yet run |
| 5 | Simple returns "is what I personally would always recommend over compounding. Compounding returns naively … completely ignores factors such as capital ceilings, volatility drag" | method | Not a testable market claim. No written default on simple vs compounded reporting found in `data-rules`, `research-protocol` or `validation-checklist` (grep 2026-12-20). Method lesson #37 |
| 6 | Work in percent, not R; learn Sharpe, Sortino, then Calmar | method | ALREADY DO for Sharpe and drawdown in %; many of our cog tests report in R (`verdicts.md`) |
| 7 | Example systems are "completely derived from the volatility engine and the volatility forecaster"; one day shows gold and Nasdaq shorts "from the open to close and then a short to the open to close 75th percentile" | trading (rules not stated) | PARTLY ON FILE. He gives no rules: entry, direction rule, stop, exit and hours are unknown, and the quoted sentence does not say whether the p75 line is the entry or the target. Our tests at his lines: fade at his line vs our bands NULL; setups A/B × 5 direction rules, nothing passes; `regime-picks-rule-*` NULL / UNDERPOWERED (all in `cog-knowledge/references/verdicts.md`). Whether his example systems are the same thing as any of those cannot be said until the rules are published |
| 8 | The example systems are "currently just a thesis before costs" | status | Taken as stated: the equity curves, win rates and profit factors in the terminal are gross and in-sample. Not results |
| 9 | "overall, we're seeing fairly consistent performance" (the example system, by month) | example | No figures given. Gross of costs by his own statement (claim 8) |
| 10 | Costing: "a main engine overlaid with a bid/ask-derived costing engine so we can walk everything through the book … similarly to how you would in a live market" | method | PARTLY: several of our studies are net of real bid/ask (`regime-picks-rule`, `rate-surprise-events`), but the research M1 cache is mid-price (`data-rules`) and we have no order-book depth. Method to learn when the lecture appears |
| 11 | The forecast days are capped "to ensure that everything stays proprietary. We don't want people to be exporting any of the data" | product | New. Earlier in the same video: "we have the full history loaded here" (replay / explore). The two statements are in tension; which one bounds the line history is an open question |
| 12 | "A lot of the publicly accessible information has complete fundamental flaws and are simply structurally incorrect" (on public trading education and technical analysis) | opinion | Not testable as stated |

## Contradictions with our verdicts

None stated outright, because no rule or net result is given. The one place a contradiction could appear is claim 7:
his platform shows profitable-looking systems at the forecast lines, and our tests of trading at those lines are null.
The differences that could explain it, none of which we can check yet: his numbers are before costs (his words);
the rules are unknown; the sample shown is the capped set of loaded days; and we do not know how the systems were
chosen. This is not evidence that our nulls are wrong, and not evidence that his systems fail net of costs.

## What we could learn

- **Report simple (non-compounded) returns as the default and say when compounding is used**: no written rule here.
  Method lesson #37 (WATCH, first source).
- **Attempts-for-confidence reads as independent draws**: same point as lesson #29; this video added as a source.
- **Bid/ask cost engine overlaid on the signal engine**: wait for the lecture; compare with how `data-rules` costs
  trades then. Not a lesson yet: he has only named it.

## Research ideas

Not carded. The example systems are the obvious candidate, but he has not stated their rules, and guessing them
would repeat the fade and setup tests already on file. When the lecture series gives the rules, card one question:
his rules exactly as stated, on our reproduced lines, net of real bid/ask, against the mirror and a random-entry
control. Logged in `cog-knowledge/references/open-questions.md` so it is picked up.

## Routes

- **Method** → `education/RESEARCH_METHOD_LESSONS.md` #37 (simple vs compounded), #29 (source added).
- **Knowledge (cog)** → `education/cog-snippets.md` §20 and `cog-knowledge/references/open-questions.md`: what the
  platform now contains and what he has promised.
- **Test**: none yet; held until the rules are published (see Research ideas).
- **Build**: not filed. The replay and review features are his product; nothing here is a display the desk lacks a
  reason for.

## Second read

Fresh subagent on the raw text only: 124 items. **Added from it:** "four major softwares" but only three shown;
the 97.6% two-attempt figure and the 400K max allocation; "full history loaded" against the later cap (claim 11);
OC p75 is not among the lines he names when introducing the terminal and first appears in the system example; the
sentence describing the example trade is ambiguous about entry and target (claim 7); the speaker is never named.
**Disputed 0.** No numbers differed.

## Quotes

- "We're going to take one of these as they're currently just a thesis before costs."
- "Having a main engine overlaid with a bid/ask-derived costing engine so we can walk everything through the book."
- "We'll be covering in lectures exactly what the rules are, exactly what the system itself is doing."
- "There is a slight cap on the forecast days … just to ensure that everything stays proprietary."
- "Compounding returns naively has a lot of assumptions that are incorrect … capital ceilings, volatility drag."

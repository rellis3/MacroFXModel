# Mariana Antaya: two places to learn quant finance (Numerai, QuantConnect)

| | |
|---|---|
| Lane / source | informational / mariana-antaya (provisional: new creator, owner may reassign) |
| Speaker(s) | MA = Mariana Antaya ("AI/ML, Cars & Investing") |
| URL | https://www.facebook.com/share/r/1EUTUHDEqt/ |
| ReelScribe id | j57fcrtrk80jx33d95pehqb3h18mwnmk · 58 s · ~350,000 views (1 credit) |
| Recorded | posted 2026-12-27 |
| Processed | 2026-12-27 |

## Lesson
A one-minute pointer to two free resources. **Numerai** is a hedge fund run as a data-science tournament: it hands out
a prepared dataset, people build models to predict stock returns, and its Discord is where she says you learn the
field. **QuantConnect** is a backtesting platform (the successor in spirit to Quantopian, now closed) with a library
of ready-made strategies to edit, and it can hold several asset classes in one strategy.

## Approach
- **Question**: "where do I start?" No market claim, no method.
- **Evidence**: her own use of Quantopian. No result shown.

## Claims
| # | Claim (MA) | Type | On file? |
|---|---|---|---|
| 1 | Numerai is "an AI powered crowdsourced hedge fund... basically a data science competition"; "sign up for the Discord, you are going to learn so so much" | resource | NOT ON FILE: the repo has no Numerai material. Its data is obfuscated equity features, so it teaches modelling and validation discipline, not FX or macro |
| 2 | QuantConnect has "a whole library of pre-made strategies... more on the basic side... that you can tweak" | resource | ON FILE: the library is already digested in `education/quantconnect_strategies.md` and `education/quantconnect_blogs.md` (reference only, none run through our harness) |
| 3 | On QuantConnect "you can have a multi-asset portfolio" (crypto, equities, indices) | resource | True of the platform. The desk has its own data and engine; nothing to add |

## What we could learn
Nothing for the research rules. For the owner's own learning: Numerai's tournament is a way to practise out-of-sample
modelling with a live, scored target and no way to peek, which is the habit `research-protocol` enforces here by hand.
It needs Python and ML, and it is equities, so it is practice, not a source of desk ideas.

## Research ideas
None. Not carded: no market claim.

## Routes
- **Nothing new** for QuantConnect: duplicates `education/quantconnect_strategies.md`.
- Numerai is noted in `education/RESEARCH_METHOD_LESSONS.md` ("For the owner's own learning") as optional practice.

## Quotes
- "At the core of it, it's basically a data science competition."

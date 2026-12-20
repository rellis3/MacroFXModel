# How I'd Explain Trading To My Grandma (as an INSTITUTIONAL Trader)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; ends with the "Institutional Protocol" waiting list) |
| URL | https://www.youtube.com/watch?v=mUvzcpcIAc0 |
| ReelScribe id | j57a39e2v7pacgrq0xh04sn3ph8mev6w · 9:33 |
| Recorded | unknown (channel started 2025-05) |
| Processed | 2026-12-20 |

## Lesson
Trading is finding an event that repeats for a reason, checking on history that it really repeated, and then taking it
every single time the conditions appear. It is "a numbers game, not a guessing game": be the casino, not the gambler.
Three steps: research (a yes/no testable question plus a reason, preferably borrowed from published research),
validation (history, then "many different versions of how things could have gone", i.e. resampling), and implementation
(small risk spread across many ideas, and no skipping signals). His example is post-earnings drift: stocks that beat
and had a good next day were higher three months later "seven out of 10" times, year after year, because news spreads
and big investors re-position slowly. No data source, window or benchmark is given for the 7/10.

## Approach
- **Question**: a testable yes/no question ("buy at 9:30, sell at 10:00 — do I make money?") paired with a mechanism.
- **Evidence**: history first; then a resampling layer ("test many different versions of how things could have gone").
- **Kill rule**: "If it says no, we throw the idea in the bin and we don't feel sad about it."
- **Habit**: take every signal. Skipping trades by gut ("only four of ten") changes the sample you proved; you can end up
  with 1 winner and 3 losers and wrongly conclude the idea is broken.
- **Habit**: small risk per idea, many ideas.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Post-earnings drift: beat + good next day → higher 3 months later ~7/10, every year (MC) | trading | UNTESTED here, outside the desk's universe (no single-stock earnings data). PEAD is a well-documented anomaly in the literature, but his 7/10 has no benchmark: over a rising market most stocks are up after 3 months anyway, so the base rate matters |
| 2 | "Something that works without a reason is just luck, and luck always runs out" (MC) | method | Lesson #4 (name the edge source): third mention across sources (QG, MC concept video, this) |
| 3 | Validation 2: resample "versions of how things could have gone" (MC) | method | ALREADY DO: block bootstrap, shuffled/placebo controls (`stats-defaults`) |
| 4 | Take every signal; discretionary skipping destroys the proven edge (MC) | method | PARTLY: bots execute every signal; lesson #24 (test discretion from an ex-ante ON/OFF log) and `portfolio-construction` Q4 cover the inverse question, whether an owner's ON/OFF adds value |
| 5 | "9:30 to 10:00 — do I make money?" as a model testable question (MC) | trading (example) | PARTLY ON FILE: `close-window-momentum` NULL (first half hour, prior close → 10:00 ET, NQ −0.014 [−0.032, +0.004], ES −0.019); `market-stats` (CONTEXT) reports opening-range statistics |
| 6 | "Seven times out of 10, the numbers are on my side" (MC) | method | DISAGREE as phrased: win rate alone isn't edge; expectancy needs payoff and a base rate (lesson #20, #27) |

## What we could learn
- **A question must be yes/no testable and carry a mechanism** — ALREADY DO (`research-director` question cards: variable,
  condition, horizons, benchmark). The mechanism field is the gap (lesson #4).
- **Resample beyond the single history** — ALREADY DO.
- **Execution fidelity: the live sample must be the tested sample** — ALREADY DO for bots (live-backtest alignment);
  DON'T DO for the owner's manual use of desk signals: there is no log of which signals were taken vs skipped. This is
  the ex-ante ON/OFF log of lesson #24, seen from MC's side (skipping hurts) rather than QG's (discretion may help).
- **Win rate as the headline** — DISAGREE (expectancy and base rate; #27).

## Research ideas
Not carded. PEAD is single-stock and outside the data we hold. The 9:30–10:00 example is on file (`close-window-momentum`).

## Routes
- Method -> RESEARCH_METHOD_LESSONS: #4 third source; #24 second angle (skipping signals).
- Teach -> LESSON_CANDIDATES: "be the casino" explainer (research → validation → execution) for the owner's intro path;
  pair it with the win-rate-vs-expectancy caveat.
- Knowledge -> `education/knowledge/macro.md` (or a new equities entry): PEAD claim with its mechanism (slow diffusion),
  status UNTESTED / outside universe.

## Quotes
- "Trading is taking advantage of events that keep happening. And which they keep happening for a good reason." (~1:40)
- "The goal is to stop being the gambler and start being the casino." (~4:25)
- "Something that works without a reason is just luck, and luck always runs out." (~5:25)
- "The advantage only exists if you take all of it." (~8:40)

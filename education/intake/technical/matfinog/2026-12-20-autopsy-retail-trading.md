# The AUTOPSY of Retail Trading (by an Institutional Trader)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; the video ends in a sales pitch for "The Institutional Protocol" waiting list) |
| URL | https://www.youtube.com/watch?v=lQHatsTEqFE |
| ReelScribe id | j57cnfjrxf2zrjsah4xssy7ms58mf3ej · 17:27 |
| Recorded | unknown (channel started 2025-05) |
| Processed | 2026-12-20 |

## Lesson
MC gives three causes of retail failure: (1) nothing is validated, and the "testing" that is done is scrolling a chart
for the pattern already believed in, which is confirmation bias; (2) a get-rich-fast mindset that skips capital
preservation, which the prop-firm model monetises (fees from the many who fail, payouts shown without the denominator);
(3) teachers who were lucky once or only ever marketed. He contrasts this with an institutional desk: a 12-month horizon
rather than a few trades, risk "wrapped in statistics" (expected return, expected drawdown, expected losing streaks known
in advance, so a loss inside limits causes no panic), and about 90% of hours spent building and testing in code rather
than on charts. The second half is a testimonial: one student ("Tariq") went from 47 blown evaluations to two passes and
a payout within a month, trading automatically.

## Approach
- **Question**: why the retail loss rate is stable; framed as structural, not bad luck.
- **Evidence**: broker disclosures ("70 and 90%"), unsourced; one testimonial.
- **Habit (institutional)**: know expected drawdown and expected consecutive losses before going live, so a losing
  stretch is judged against its band, not by feel. The chart displays a decision, it doesn't make one.
- **Failure modes named**: chart scrolling as "collecting evidence for a verdict you reached in advance"; survivorship in
  prop-firm marketing ("you are never shown the denominator"); teachers blaming the student instead of the method.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Broker disclosures: 70–90% of retail accounts lose; "has not moved over the past 30 years" (MC) | context | Not ours to test. Caveat: the EU disclosure exists only since ESMA's 2018 CFD measures, so "30 years" can't come from those disclosures. The range is about right for published CFD disclosures |
| 2 | Scrolling a chart bar by bar is confirmation bias, not testing (MC) | method | ALREADY DO: everything is coded and scored against placebo; Disagree-table row on "a single clean chart" (Darius FX) |
| 3 | The prop model earns more from failures; payouts shown without the denominator (MC) | mechanism | ON FILE in spirit: `portfolio-book-prop` CONTEXT (zero-edge copy funds 16% vs book 33%), lesson #28 (read a pass rate against the zero-edge copy), Disagree row on prop-payout survivorship (Max Cole). We have no data on firm revenue split |
| 4 | Institutions know expected return, drawdown and losing streaks; a loss inside limits is "nothing to panic about" (MC) | method | PARTLY: lesson #20 (decompose expectancy, track each leg against its backtest bootstrap band) is DON'T DO; `model-audits` Q6 is the card; forward records exist (`FORWARD` rows) but are judged on totals at a fixed date |
| 5 | ~90% of institutional traders' hours go to building/testing (MC) | context | Unsourced; career context only |
| 6 | Student passed 2 evaluations and got a payout within a month of the "protocol", after 47 blown (MC) | anecdote | Not evidence: n = 1, selected for the video, and he failed the first challenge then passed the next with the same strategy, which is what variance alone produces. Lesson #28 (zero-edge copy already passes ~16–33%) and #29 (several accounts on one system are one bet) |
| 7 | Hypotheses should come from research papers (MC) | method | ALREADY DO: e.g. `noise-area-momentum-spy` (paper reproduction), `close-window-momentum` (paper, NULL here), `CROSS_ASSET_TREND_DESIGN.md` (MOP 2012) |

## What we could learn
- **Judge a live losing run against its pre-computed band, not by feel** — DON'T DO (lesson #20 / `model-audits` Q6). MC is
  a second source for the same practice (QG was the first). Worth noting his version adds a kill rule: stop when the loss
  exceeds the band. We have no written kill rule per forward record beyond the read date (`register.md` FORWARD rows).
- **Read prop claims with the denominator** — ALREADY DO (lesson #28, `portfolio-book-prop`).
- **Hypotheses from the literature first** — ALREADY DO.
- **Chart is display, not decision** — ALREADY DO.

## Research ideas
Not carded: no new market claim. The live-vs-band idea is already `model-audits` Q6.

## Routes
- Method -> RESEARCH_METHOD_LESSONS: lesson #20 gets a second source; #28 another citation.
- Reasoning -> knowledge entry (tagged `reasoning`): how a desk frames a year (12-month target, capital preservation,
  losses judged inside statistical limits).
- Call: none. Testimonial logged as anecdote only.

## Quotes
- "That is not testing. That is collecting evidence for a verdict you reached in advance." (~2:10)
- "You are never shown the denominator." (~4:20)
- "The goal is never only to get rich. The goal is to get rich and staying rich. Capital preservation, it is the entire game." (~3:40)
- "Charts never disappeared, but they became a way to visualize a decision. They stopped being the way to make one." (~8:00)
- "A real teacher tells you when an idea doesn't work." (~6:00)

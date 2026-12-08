# "The curve is getting closer to inverting, and the economy has nothing to do with it"

| | |
|---|---|
| Lane / source | informational / marilee-cordova |
| Speaker(s) | MC = Marilee Cordova |
| URL | https://www.facebook.com/share/v/1EDq4iGDkq/ |
| ReelScribe id | j576s2j9vdss81ys8r89p5amc58kp9zn · 106 s |
| Recorded | posted 2026-12-08 18:09 UTC, the day before the 9 Dec FOMC |
| Processed | 2026-12-08 (owner pasted the transcript) |

## Lesson
2s10s (10-year minus 2-year yield) has gone from about 70 bp in January to 18 bp. A flatter curve has two possible
causes. Either the 10-year falls, which is the market pricing weaker growth (a bull flattener), or the 2-year rises,
which is the market pricing more Fed hikes (a bear flattener). This year it has been the second: the 2-year has risen
faster than the 10-year. So read which end moved before reading "flat" as "recession". Her conclusion is that this is
"a policy story, not a growth story". The numbers check out; that conclusion does not follow from history (below).

## Approach
- **Question**: decompose a spread move into its two legs before interpreting it. A sound habit (ALREADY DO: the curve
  board's `shapeMove`, `js/curveBoardCore.js`, labels bull/bear flatteners and steepeners from the 2y and 10y changes).
- **Evidence**: two point-to-point changes (since January, since early November). No history of what each kind of
  flattening was followed by.
- **Kill rule**: none stated.

## Claims (verified 2026-12-08 against FRED DGS2 / DGS10 / T10Y2Y)
| # | Claim (MC) | Type | Verdict |
|---|---|---|---|
| 1 | "In January that gap… was about 70 basis points. Today it's closer to 18" (caption: 67 → 19) | fact | **TRUE.** January 2026 ranged 0.61–0.74 (2 Jan 0.72); T10Y2Y on 8 Dec is **0.18**, the lowest of the year. Not a straight line: it bounced back to 0.45–0.46 in August and October. |
| 2 | "Since early November, the ten-year's up about 10 basis points, and the two-year's up about 30" | fact | **TRUE in shape, the size depends on the start day.** From 2 Nov to 7 Dec: 2y **+20**, 10y **+10**. From the 5 Nov low: 2y **+33**, 10y **+17**. Either way the front end moved about twice as much: a bear flattener. |
| 3 | The whole year's flattening is the policy kind | fact | **TRUE, and stronger than she says.** Since 2 Jan: 2y **+132 bp** (3.47 → 4.79), 10y **+82 bp** (4.19 → 5.01). The 10-year never fell, so no part of this year's flattening is a growth scare. |
| 4 | "The two-year tracks the Fed policy" | mechanism | **TRUE.** The 2-year is roughly the expected average policy rate over two years plus a small term premium. Desk: `stir-curve-map` CONTEXT (SOFR 6–12 months is the part of the curve that moves markets). |
| 5 | "The hike itself is already pretty much priced, so that shouldn't move the two-year very much" | mechanism | **TRUE as of the eve.** Prediction-market and futures-based snapshots put a 25 bp hike on 9 Dec at about 90–96%. A priced move moves little; the dots and the statement move the 2-year. |
| 6 | "The economy side actually has nothing to do with it… a policy story, not a growth story" (implied: so not a recession signal) | mechanism | **MISLEADING.** Correct that the move is policy-led. Wrong as a reason to set the recession read aside: the curve's recession record comes mostly from exactly this kind of inversion, the Fed hiking until the front end crosses the long end. See the table below. |
| 7 | "If they signal more hikes… push the two-year up even more, causing even more flattening" | call (conditional) | **Plausible, to score.** See Calls to score. |

**History of the ten inversion episodes since 1976** (descriptive, exploratory, not pre-registered and not banked;
episode rule from the desk's `curve-inversion` test; change over the 250 trading days before the inversion; NBER
recession start within 24 months):

| Inversion starts | 2y change | 10y change | Which end drove it | Recession within 24 months |
|---|---|---|---|---|
| 1978-08 | +176 | +98 | front rose more (bear flattener) | yes, 18 months |
| 1980-09 | +136 | +207 | long end rose more (re-inversion under Volcker) | yes, 11 months |
| 1988-12 | +115 | −8 | front rose, long end fell | yes, 20 months |
| 1990-03 | −89 | −67 | both fell (re-inversion) | yes, 5 months |
| 1998-05 | −64 | −115 | long end fell more (bull flattener) | no |
| 2000-02 | +186 | +171 | front rose more (bear flattener) | yes, 14 months |
| 2005-12 | +127 | +3 | front rose (bear flattener) | no within 24 (it came at 25 months, Dec 2007) |
| 2019-08 | −110 | −133 | long end fell more (bull flattener) | yes, 7 months (COVID) |
| 2022-04 | +227 | +66 | front rose more (bear flattener) | no |
| 2022-07 | +275 | +156 | front rose more (bear flattener) | no |

Of the six "front end rose more" inversions (her policy kind), three were followed by a recession within 24 months and a
fourth at 25 months (2005). The two "long end fell" ones (her growth kind) split one each. With ten episodes nothing
here separates the two kinds, but nothing supports "policy-led, so not a recession signal" either. The usual reading is
the reverse: the Fed tightens until something slows, and the growth signal often shows later, as a bull **steepener**
once cuts get priced. The desk's own test also says the inversion is no trading signal at all (below).

**Screened:** `evidence_map "yield curve 2s10s flattening steepening inversion recession bear bull"` returned 0 entries
by keyword, but the book has `curve-inversion` **NULL** (2026-10-01): recession within 24 months after 6 of 10 inversions,
95% CI 31–83%; forward Nasdaq doesn't separate from a month-matched control; steepenings were followed by worse returns.
Also `rate-curve-structure` NULL (curve-shape features overfit for Nasdaq) and `yield-slope-magnitude` NULL.
Splitting the episodes by which end drove them is UNTESTED, and ten episodes can't power it.

## What we could learn
- **Decompose the spread before reading it** (ALREADY DO: `shapeMove` on the curve board).
- **Check the history of each kind before saying what it means** (her missing step). Reading a regime from the label
  alone ("policy, so not growth") is the error the desk's `curve-inversion` use-line warns against.

## Research ideas
Not carded: "does a bear- vs bull-flattened inversion separate recession or equity outcomes" has ten episodes since 1976
(six against two clean cases). Underpowered by construction; the `curve-inversion` NULL already covers the trading half.

## Routes
- **Knowledge** → `education/knowledge/rates.md` (new): bear vs bull flattening, and this year's numbers.
- **Call** → Calls to score below (her file has fewer than 5 notes, so no LOG.md yet).
- **Reasoning** → Approach above: decomposition first.
- **Build**: nothing new. Her tool's bull/bear flattener read already exists as `shapeMove` on the curve board (`yield-coupling.html`).
- **Teach**: nothing new. The Theory Lab lesson "What the Yield Curve Says About Growth" covers bear/bull flattening, 2s10s vs 3m10y.

## Calls to score
| Made | Call (MC) | Score when | How |
|---|---|---|---|
| 2026-12-08 | A hike on 9 Dec barely moves the 2-year; a hawkish signal (more hikes) pushes it up and flattens further | close of 10 Dec | 2y change from 8 Dec to 10 Dec close, and its sign against the dots/statement; 2s10s lower if hawkish |
| 2026-12-08 | "Only about 19 basis points left until we invert, it's getting pretty tight" (no date given) | 2027-03-31 | did T10Y2Y close below 0 by then? Context only, not a forecast she dated |

## Quotes
- [0.0] "Yield curve is getting closer to inverting, and the economy side actually has nothing to do with it."
- [30.8] "The question is why is it flat?"
- [55.5] "Recently, it's been the second one—the flattening because of tightening."
- [64.0] "this is a policy story, not a growth story"
- [78.4] "The hike itself is already pretty much priced, so that shouldn't move the two-year very much."

Sources for the checks: FRED DGS2, DGS10, T10Y2Y, USREC (fetched 2026-12-08; the 8 Dec 2s10s from T10Y2Y, the latest
full 2y/10y row is 7 Dec); Kalshi and futures-based reports on the 9 Dec FOMC odds.

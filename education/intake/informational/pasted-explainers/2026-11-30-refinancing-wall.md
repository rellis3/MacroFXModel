# The Refinancing Wall (macro explainer page)

| | |
|---|---|
| Lane / source | informational / pasted-explainers |
| Speaker(s) | RW = the page's unnamed author (an HTML explainer the owner pasted; likely AI-assisted). OWNER / CLAUDE tags for our comments |
| URL | none (pasted HTML, "The Refinancing Wall (Copy).html") |
| Recorded | data as of 2026-11-30 (markets to 25–27 Nov, Treasury debt to 25 Nov, maturities to 31 Oct) |
| Processed | 2026-11-30 |

## Lesson
The US has to roll about $31.9tn of marketable debt, much of it issued near zero rates, into today's 4.3–5.2% curve,
so the interest bill keeps rising after yields stop. The split that matters is **bills vs coupons**. Of the $10.9tn due
in 12 months, $7.4tn is T-bills that already pay the bill rate. The cheap-to-dear roll is about $3.2tn a year of notes and
bonds, so the **Fed's policy rate reaches the interest bill faster than the 10-year does**. The page then traces the same
forces into the 10-year's makeup (real yield vs breakeven vs term premium), into equities (the discount-rate channel, and how its sign flips) and into gold.
Rule of thumb from the data: 1pp on the whole stock ≈ $320bn a year once fully re-priced, about $80bn of it within
months through bills.

## Approach
- **Question**: framed as "what does each rate path cost the Treasury", on Treasury's own security-level maturity table.
  That makes it a mechanism and arithmetic page, not a forecast.
- **Evidence**: FRED series, Treasury MSPD Table III, OANDA gold. A sanity check: the calculator's starting cost ($1.08tn)
  is compared with the actual $1.14tn net interest, and the gap (TIPS uplift) is named. Good habit.
- **Weak spots**: (a) the gold model regresses log(gold) on log(debt) + real yield, in levels, fitted 2006–21. Two trending series
  give a high R² (0.82) and correlation (0.89) by shared trend. The "debt premium" (1× → 4.25× → 3.8×) is the
  model's residual, i.e. the model stopped fitting in 2022, not a measured quantity. (b) The Oct–Nov correlations sit on ~9
  weekly points. (c) Scenario weights are subjective (the page says so).
- **Kill rule**: none stated.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | "$7.4tn of the $10.9tn due in 12 months is T-bills… the Fed's policy rate reaches the interest bill faster than the 10-year does" (RW) | mechanism | UNTESTED (arithmetic from Treasury data; nothing to test, Knowledge) |
| 2 | Since 27 Feb, 10y +0.88pp = real +1.01, breakeven −0.10, term premium +0.43: "a supply and fiscal-risk premium more than an inflation scare" (RW) | mechanism | PARTLY: arithmetic re-checks on the page's own FRED data. `yield-ladder-eurusd`/`-nq` UNDERPOWERED say the decomposed legs explain the same day but don't lead; the page makes no lead claim |
| 3 | Nasdaq vs 10y weekly correlation −0.24 (Jan–Sep) → +0.58 (Oct–Nov) (RW) | mechanism | PARTLY: `stock-bond-flip` CONTEXT (71 episodes since 2008, median 5 sessions; no claim on what follows). The page's flip is ~9 weeks: description, not a regime |
| 4 | Gold weekly corr with Δreal yield −0.51 (Jan–Sep) → +0.08 (Oct–Nov); with the dollar −0.42 → −0.62; with Brent −0.32 → −0.54 (RW) | mechanism | PARTLY: `which-gold` CONTEXT (rolling 60-session gold on Δreal + Δdollar, 2010–Sep 2026: rates 19%, dollar 18%, both 16%, neither 45%; 2026 to Sep dollar 36%, neither 64%). Differs: adds oil as a leg, and covers Oct–Nov, which the banked run never saw → carded gold-drivers Q1 |
| 5 | "Debt sets the upward drift and real yields set the swings"; debt premium 3.8× (RW) | mechanism | UNTESTED, and not testable as written (levels regression, see Approach). Knowledge with the caveat |
| 6 | "In 2026, weeks when Brent rose were usually weeks when gold fell": oil → hotter CPI → hikes priced → real yields and dollar up (RW) | mechanism | PARTLY: `oil-to-breakevens` NULL says oil and breakevens move in the same window, with no lag. The page's chain runs through the Fed, not breakevens → in Q1 |
| 7 | Scenarios: base 50% (10y 4.6–5.1%, gold $3,400–3,900), relief 30% (10y 3.9–4.4%, gold $4,500–4,800), stress 20% (10y 5.2–5.8%) over 3–12 months (RW) | call | Calls to score (below); never the Evidence Book |

## What we could learn
- **Bills vs coupons framing**: ALREADY DO in part. The rates chain on `today.html` carries the 2y and Fed funds, but no
  page shows the interest-bill channel. Knowledge entry, not a study.
- **Levels regression on two trending series** (gold on debt): DON'T DO, and we don't; our gold studies use daily
  log returns on Δ (`which-gold`). Logged as method lesson #30 so a future "gold fair value" idea is built in changes,
  or with a residual-stationarity check, before any premium is quoted.
- **Sanity-check the model's starting point against an actual** ($1.08tn model vs $1.14tn actual, gap named): ALREADY DO
  (positive-control habit, #1).

## Research ideas
New agenda `research-director/agendas/gold-drivers.md`:
- **Q1** Which gold is trading now? Re-run `which-gold` G2 to the latest date, with Brent added as a third leg.
- **Q2** Does the which-gold state change how far gold travels against the ladder (forecast miss and P75/P90 hit rates)?
- **Q3** At Jordan's gold lines, does a fade fill do better when the live driver (dollar, via EURUSD) is moving the fade's way?
  This would be a removable layer on the line system, checked forward and on the lockbox only.
Not carded: the debt-premium model (not testable as built); the refinancing calculator (arithmetic, Knowledge); the
Nasdaq–yield flip (on file as `stock-bond-flip`, too short to add a test).

## Routes
- Knowledge → `education/knowledge/macro.md`: the refinancing wall, the bills vs coupons channel, the 10y split.
- Knowledge → `education/knowledge/commodities.md`: gold's drivers in 2026 (real yield → dollar/oil), the debt-premium caveat.
- Test → `gold-drivers` Q1–Q3 (new agenda).
- Method → `RESEARCH_METHOD_LESSONS.md` #30 (levels regression on trending series).
- Call → calls to score, below.

## Calls to score (RW, dated 2026-11-30, horizon 3–12 months)
| Call | Score on |
|---|---|
| FOMC 9 Dec hikes to 4.00–4.25% (~99% priced) | 2026-12-09 |
| Base case (50%): 10y 4.6–5.1%, 30y 5.0–5.5%, Fed funds 4.13–4.38%, gold $3,400–3,900 | 2027-05-30 and 2027-11-30 |
| Relief (30%): 10y 3.9–4.4%, gold $4,500–4,800 | same |
| Stress (20%): 10y 5.2–5.8%, Fed funds 4.5%+ | same |

## Quotes
- "The cheap-to-expensive roll is about $3.2tn of notes and bonds a year. So the Fed's policy rate reaches the interest bill faster than the 10-year does."
- "Every 1pp on the whole $31.9tn is about $320bn a year once fully re-priced, and about $80bn of that comes within months through bills."
- "High real yields left valuations fragile, and the AI trade was the trigger."
- "Almost all of 2026's fall is the real-yield effect. The debt premium is still there."

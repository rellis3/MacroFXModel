# Gold falling with inflation at 3.7%: the dollar and real rates

| | |
|---|---|
| Lane / source | informational / marilee-cordova |
| Speaker(s) | MC = Marilee Cordova (every claim is hers) |
| URL | https://www.facebook.com/share/v/1A8zjoik2a/ |
| ReelScribe id | j57czwwbf5ejrk6pj80h2n4vy98mmw6s · 91 s |
| Recorded | posted 2026-12-22 22:09 UTC, the day before PCE |
| Processed | 2026-12-23 |

## Lesson
Gold pays no income, so two things weigh on it: a stronger dollar, and a higher **real yield** (the 10-year yield minus
the inflation the bond market expects, the "breakeven"). That is why it can fall while inflation is high. Her view: the
market expects too little inflation, because core inflation over the last 3 months is running hotter than over 12.

## Approach
- **Question**: which lever is squeezing gold now? Three checks in order: dollar trend, real-yield gap, 3-month against
  12-month core CPI. A short, repeatable routine.
- **Evidence**: current levels only; no history of how gold or breakevens behaved after the same readings.
- **Kill rule**: implicit: she watches PCE for breakevens rising, rate differentials narrowing, the dollar rolling over.

## Claims (checked against FRED, 2026-12-23)
| # | Claim (MC) | Check | On file? |
|---|---|---|---|
| 1 | Gold down a third day, about 3,600 | **Not checked** (no gold price source reachable in this session) | — |
| 2 | Headline CPI 3.7% | **TRUE**: November 3.73% y/y (CPIAUCSL) | — |
| 3 | Core CPI 2.9% over 12 months, about 3.5% annualised over 3 | **TRUE**: 2.93% and 3.56% (CPILFESL, November) | PARTLY: core **PCE** 3-month against y/y is already on a board (`js/paperBoardsCore.js` `inflationBoard`) |
| 4 | Real rate = 10-year nominal minus 10-year breakeven; breakevens about 2.2 | **TRUE**: 5.02 − 2.15 = 2.87, equal to the TIPS yield DFII10 (21 Dec) | — |
| 5 | Dollar and real rates are the two levers on gold | often neither | PARTLY: `which-gold` CONTEXT (rates 19%, dollar 18%, both 16%, neither 45%; 2025 neither 96%) |
| 6 | DXY near 106; US 2-year gap pulls capital in | **Not checked** (DXY and foreign 2-years not pulled) | — |
| 7 | Breakevens near 2.2 are too low given 3.5% 3-month core | **Weak comparison**: a 10-year average expectation of headline CPI against 3 months of core | UNTESTED |
| 8 | If breakevens reprice higher and nominal stays, real rates fall | Arithmetic is right; **the "if" usually fails**, below | UNTESTED as a gold claim |

**Claim 8, a quick descriptive look** (exploratory, not pre-registered, nothing banked): month-end changes, 2003 to
November 2026, 286 months. In the 62 months where the 10-year breakeven rose 10 bp or more, the median change was
breakeven +18 bp, **nominal +15 bp**, real −3 bp. The nominal yield rose in 85% of them and stayed within 5 bp in only
10%. The real yield fell in 58%. So higher inflation expectations mostly came with higher yields, not lower real rates.

## What we could learn
- **Check what an "if" has done historically** before building on it (claim 8).
- **Read short and long inflation windows together**: ALREADY DO for core PCE.

## Research ideas
One card, `gold-drivers` Q4: core-inflation momentum against breakevens, real yield and gold. Ranked low: monthly, few episodes.

## Routes
- Knowledge -> `education/knowledge/commodities.md`: the two levers, and why breakevens up rarely means real rates down.
- Test -> `gold-drivers` Q4.
- Call -> below (three notes on this creator, so no LOG.md yet).
- Build: nothing new (the core PCE pace is already shown). Teach: nothing new.

## Calls to score
| Made | Call (MC) | Score when | How |
|---|---|---|---|
| 2026-12-22 | 10-year breakevens look too low and "could reprice higher" (no date given) | 2027-01-22 | T10YIE against 2.16 (22 Dec), and DFII10 against 2.87 (21 Dec) over the same window |

## Quotes
- "Gold pays no yield, so real rates are the opportunity cost of holding it."
- "The bond market inflation expectations are two around two. Which looks too low to me."

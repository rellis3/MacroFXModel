# Rates up, stocks up: "growth-driven, not inflation-driven"; the risk is credit

| | |
|---|---|
| Lane / source | informational / marilee-cordova |
| Speaker(s) | MC = Marilee Cordova (every claim is hers) |
| URL | https://www.facebook.com/share/v/1FrWaoLwPc/ |
| ReelScribe id | j577fckv669z0p72tgz981zmnx8m0mnq · 1m45s |
| Recorded | 2026-12-13 |
| Processed | 2026-12-13 |

## Lesson
Don't just watch price; watch what price is reacting to. Track each market's rolling sensitivity (correlation) to a few
macro drivers (2y yield, 10y yield, oil, credit spreads). The sign of the stock/yield link tells you the kind of move:
stocks rising with yields means yields are rising on growth; stocks falling as yields rise means inflation (2022).
Right now US indices move up with the 2y, which reads as growth. The risk she flags is credit: equities track the
high-yield spread closely, and that spread has started to widen from tight levels.

## Approach
- **Question**: what is the market most sensitive to right now? Compare a short window (20 days) with a long one (6 months).
- **Evidence**: rolling correlations only. She says outright it is "not a prediction", just a read of what is moving the market.
- **Habit**: a fixed small set of drivers, checked daily, read as a regime label, not a signal.

## Claims (checked against FRED data to 2026-12-10/11)
| # | Claim (speaker) | Type | Check | On file? |
|---|---|---|---|---|
| 1 | "S&P, Nasdaq and Russell have all flipped to moving up with the two-year … last six months basically zero … last 20 days +0.5" (MC) | mechanism / current state | **TRUE for S&P and Nasdaq.** Daily returns vs daily DGS2 changes: 20-day corr SPX +0.52, Nasdaq +0.54; 126-day +0.12, +0.14. The 20-day was −0.40/−0.31 seven weeks ago and flipped positive about six weeks ago. A 20-day reading ≥ +0.5 happened on 8% (SPX) and 13% (Nasdaq) of days since 2015, so it is unusual but not rare. **Russell not checked**: our local US2000 daily series stops at 2026-08-21. | PARTLY: `stock-bond-flip` CONTEXT (episodes of a negative 20-day stock/yield corr: median 5 sessions, p75 17) |
| 2 | "When yields rise because of growth, stocks rise with them. When yields rise because of inflation, stocks fall with them" (MC) | mechanism | Standard finance (the sign of the stock-bond correlation follows the inflation regime, e.g. Campbell, Sunderam & Viceira 2017). One caveat: 20-day correlations are noisy and episodes are short (our median 5 sessions), so read it as "this month's driver", not a lasting regime. | PARTLY: `stock-bond-flip` CONTEXT (durations only, no forward claim) |
| 3 | "All three are strongly tied to the high-yield spread" (MC) | mechanism | **TRUE.** Index returns vs HY OAS (BAMLH0A0HYM2) daily changes: 20-day corr SPX −0.84, Nasdaq −0.86; 126-day −0.68, −0.69. This is a same-day link and partly mechanical, because HY bond prices move with equities. | ON FILE (lead version): `credit-leads-equities` NULL (spread widening does not predict index returns or vol at 1–20 sessions) |
| 4 | "Spreads still pretty historically tight … but have started to widen, especially the junk end" (MC) | current state | **Widening TRUE.** HY OAS 3.76% on 12-10: +0.56 pp in 20 days, +1.06 pp in 60 days, from a 2.60% low within the last six months. "Historically tight" is fair against the long-run history (from memory, not checked: long-run median about 4.5–5%), though it is no longer near the lows. Our keyless FRED pull holds only 3 years of this series. "Especially the junk end" (CCC vs BB) not checked. | — |
| 5 | Widening credit → weaker growth → lower yields → lower equities (MC) | mechanism chain / conditional | A chain story, not a measured one. Our lead test (`credit-leads-equities` NULL) finds no forward edge from widening. | ON FILE: `credit-leads-equities` NULL |

## Do we track this?
- **Equity vs 2y sensitivity: YES.** Desk Terminal → Correlations & hedges factors: the RATES factor is the daily US 2y
  change (FRED DGS2) with beta and correlation (`js/terminal/corrMath.js` `RATES_2Y`). Also global read's SPY/TLT 20-day
  stock-bond corr (`js/globalReadCore.js`).
- **Credit as a sensitivity factor: NO.** HY/Baa spreads are on the credit board and credit-stress engine as levels and
  stress, but not as a factor beta next to dollar, rates, S&P and oil in the terminal factors. That is the gap → Build.
- **"Growth vs inflation" label from the sign: NO.** Nothing on the desk turns the sign of the 20-day equity/2y corr
  into a plain-English line. The base rates exist (`stock-bond-flip`) → Build.

## What we could learn
- ALREADY DO: rolling factor betas against the 2y (terminal factors panel).
- DO WORSE: we show the numbers but don't put the short window next to the long window ("20d +0.5 vs 6m ~0") as the
  read. That comparison is the whole point of her clip.

## Research ideas
**Tested 2026-12-14** (owner go): `stock-yield-sign-persistence`. The sign repeats into the next 20 days 66% vs 60% by chance
(CONTEXT, under the pre-set bar); on CPI/Fed days the 20-day sign going in calls how stocks take the day's 2y move 61% vs 54%
for the slow 252-day sign (VALIDATED; on ordinary days both hit ~59%). See `analysis/output/stock-yield-sign-persistence/RESULTS.md`.

Other ideas not carded. Claim 5 (credit leads equities) is already NULL on file, and she makes no forward claim. A conditional variant
(does widening matter more when the equity/2y corr is positive?) would be a new cut, but there are too few episodes to power it.

## Routes
- Knowledge → `education/knowledge/macro.md`: stock/yield sign as the growth-vs-inflation read; the same-day equity/HY link.
- Build → `education/knowledge/BUILD_IDEAS.md`: credit (HY OAS change) as a 5th terminal factor, plus a 20d-vs-126d "what
  the market is reacting to" line with the `stock-bond-flip` duration base rate.
- Reasoning → the Approach section above (watch the drivers, not the price).

## Quotes
- "Everybody watches price, but I like to watch what price is actually reacting to." (0:00)
- "Over the last six months, that link was basically zero, and then over the last 20 days, it's moved to positive 0.5." (0:23)
- "When yields rise because of growth, stocks rise with them. When yields rise because of inflation, stocks fall with them." (0:27)
- "It's not a prediction of what's going to happen." (1:24)

# The macro horizon contract

What the macro engine is allowed to say, at which horizon, on whose authority.

**Source of the horizons:** `education/QUANT_MACRO_COURSE_2026.md` — C.OG's 13-lesson 2026 rewrite, from the owner's
licensed copy of 16–17 December 2026. Lesson and figure references below are to that file. Where the older 6-lesson
cut (`education/QUANT_MACRO_LESSONS_1-6.md`) says something different, the rewrite wins, because it derives what the
old one asserted.

**Why this file exists.** Every macro direction test on this desk has been run at 1 to 40 sessions, and nearly all of
them came back null or underpowered. The course says macro's signal lives at weeks to months and that short-horizon
macro trading is where retail loses money. So before any engine is built, the horizon each input is allowed to speak at
is written down once, with the evidence we actually hold beside it. An engine that emits a 3-day call off a
quarters-long channel is wrong even when it is right.

---

## 1. The arithmetic that sets the cadence (Lesson 1)

The course does not assert the horizon; it derives it. Edge grows linearly with time, random movement with the square
root of time. For an 8%/yr edge in a market with 16% annual vol:

| Holding period | Expected gain | Typical random move | Ratio |
|---|---|---|---|
| One day | 0.03% | 1.01% | **0.03** |
| One month | 0.67% | 4.62% | 0.14 |
| One year | 8.00% | 16.00% | 0.50 |
| Four years | 32.00% | 32.00% | 1.00 |

And the same 2bp round trip, applied at different frequencies:

| Frequency | Round trips/yr | Annual cost |
|---|---|---|
| Five a day | 1,250 | **25.0%** |
| One a day | 250 | 5.0% |
| One a week | 52 | 1.0% |
| One a month | 12 | 0.24% |

> *"The double penalty: short horizons have both the lowest SNR and the highest cost."* — Lesson 1

**What this binds the engine to.**

1. **A decision budget, printed on the page.** One decision per market per month is the default. Any design that
   implies more states its own annual cost line beside its expected edge, in the same units.
2. **A review cadence, not a signal cadence.** The engine recomputes daily because its inputs arrive daily. It is
   allowed to *change its mind* on a schedule set by the channel that produced the call (§2), not whenever an input
   moves.
3. **No call shorter than its channel allows.** The two validated fast inputs we hold (§3) are the exceptions, and they
   are labelled as rate-shock trades, not macro positioning.

---

## 2. The horizon per level, from the course's own figures

Lesson 1 Figure 3 gives the five levels with their typical lag and signal quality; Figure 4 puts numbers on both
(signal quality out of 10, average lag in months):

| Level | Course lag (Fig 3) | Signal quality / lag months (Fig 4) | Engine horizon |
|---|---|---|---|
| 1 Central banks | source | 9.5 / 0 | the state, not a call |
| 2 Government bonds | hours to days | 8.2 / 0.5 | days to 2 weeks |
| 3 G10 FX | days to weeks | 7.0 / **1.5** | **2 to 8 weeks** |
| 4 Equity indices | weeks to months | 5.5 / **4** | **1 to 6 months** |
| 5 Corporate credit | months to quarters | 4.2 / 8 | quarters |
| (a single stock) | — | 2.8 / 12 | not a level; out of scope |

Lesson 12's five transmission channels, fast to slow, give the same answer from the flow side: carry (hours–days) ·
fixed-income reallocation (1–4 weeks) · pensions and insurance (2–6 months) · reserve managers (quarters) · corporate
treasury (variable, months).

Lesson 9's regime transitions set the regime clock: Goldilocks→Reflation 3–6 months · Reflation→Stagflation 2–4 months ·
**Stagflation→Deflation 1–3 months, credit-led and the fastest** · Deflation→Goldilocks 3–6 months.

---

## 3. Channel by channel, with our evidence

The engine may state a direction only where the Evidence column says so. Everything else is context, size or a
watch item. Ledger ids are entries in `js/deskEvidence.js`.

| Channel | Course horizon | Our evidence | Engine may say |
|---|---|---|---|
| 5-day shock in the 2y yield gap → FX | days (carry channel) | **VALIDATED** `macro-input-horizon-map-confirm-F5-h3` +0.085σ [+0.026, +0.141] on 2005–15, all gates; +0.131 on 2023–26, failed Holm; t ≈ 2.9 | a 3-day call, shadow only until t ≥ 3 |
| 20-day VIX rise → risk-on FX side | 2–8 weeks | **VALIDATED, just** `swing-engine-gap-test-VIX20-h40` +0.177 [+0.038, +0.335] vs Holm 0.00102, **against its own MDE of 0.212**; did not hold on 2005–19 (`risk-reversal-confirm` −0.050) | a 40-day lean, shadow only, with the confirm failure stated |
| Dollar 20d → platinum; US 3m 2y → Brent/natgas | 20 days | **VALIDATED** `commodity-rules-heldout`, t ≈ 2.5, **study reopened (DESIGN)** | nothing; shadow, no vote |
| 2y yield gap *level* (carry) → FX | weeks–months | **NULL** at 10 and 20 days on 2005–15 and 2023–26 (`macro-input-horizon-map-confirm-L-h10` −0.028, `-L-h20` −0.041) | carry as context only |
| 10Y spread level/change → FX | 2–8 weeks | **NULL** ×5: `spread-leads-fx-hours`, `yields-to-fx-direction`, `price-vs-spread-divergence`, `cog-spread-direction`, `g10-2y-gap-l5h20` | the spread as a reading, never a lean |
| Curve shape (bull steepener etc.) → FX | week | **UNDERPOWERED, wrong sign in 3 of 6** `bull-steepener-fx`, MDE ~0.14 | shape as description only |
| Credit leads equity at turning points | the cascade | **NULL** `credit-leads-equities`, 22 years, 1–20 sessions, direction and vol — they move together. `js/liveClaimGuard.test.mjs` fails CI if a page drifts back | that they move together |
| MOVE leads VIX | the cascade | **NULL** `move-leads-vix` (2026-12-17), 0 of 12 cells, lag-0 Spearman +0.241; the three wrong-sign cells collapsed once VIX's own level-z was held | that they move together |
| Net liquidity → risk assets | weeks–months | **UNDERPOWERED** `net-liquidity-tailwind-spx`/`-nq`; `macro-confluence-direction` **NULL**. The course agrees: *"a condition, not a signal"* | a condition |
| Growth × inflation quadrant → next month | monthly | `MD files/REGIME.md` 2007–26: S&P +1.2%/+1.5% and Nasdaq +1.4%/+2.4% in goldilocks/reflation, gold +2.3% in deflation; **no tilt in any FX pair, bond, copper, oil or the dollar**. `regime-divergence-fx` **NULL** | the measured next-month tilts, by name, with their intervals |
| Quadrant → 3 and 6 months | 1–6 months | **never tested here.** The longest direction horizon any study has reached is 40 sessions | nothing yet |
| Rate differentials → FX at 6–8 weeks; bonds → equities at 3–6 months | the course's two headline claims | **never tested here** (`capital-flow-lags`, EXPLORATORY, visual only) | nothing yet |

**The power ceiling behind all of this.** `pa-bias-portfolio` ran the course's own momentum entry model — the published
12-month trend book — on 56 markets: Sharpe **+0.10** for 2017–26 and **−0.23** for FX, against 1.07 over 1973–2026
(t 7.8). Only **68% of 10-year windows clear t > 2 even over 50 years**. A flat recent decade is not evidence the
channel is broken, and it is not evidence it works. Any study at a 3–6 month horizon gets ~4 independent reads per
market per year and must say its MDE before it says its result.

---

## 4. Rules the engine obeys

1. **The ladder is structure, not timing.** Lesson 1's hierarchy is that *"each level's price is an input to the next"* —
   policy rate → bond yield → exchange rate → share price → corporate bond — and *"run it backwards and it fails"*.
   Two of its timing claims are now null here (credit→equity, MOVE→VIX). The engine draws dependency, never arrows
   implying lead time, and never prints a lead in weeks or months for a link in the table above that says NULL.
2. **Every percentile carries its window.** Lesson 12 shows the same reading, 148.5bp, as the 6th, 3rd, 23rd and 21st
   percentile against 1Y, 2Y, 3Y and all-history lookbacks. *"A percentile is a claim about its window as much as about
   the reading, and the window is a choice. Always state it."*
3. **The two regime constructions are named apart.** Lesson 9 defines the four quadrants from *macro data* (ISM,
   employment, GDP; CPI, PCE, breakevens). Our `js/crossAssetCore.js` `transitionLean()` infers the same four names from
   *market prices* (curve, breakevens, HY, VIX, commodities). Same labels, different objects. Both may be shown; neither
   may borrow the other's name. Where they disagree, that is information, not a fault.
4. **The fourth regime is disinflation.** The course's own correction: *"In most of its examples prices did not fall.
   Inflation fell, which is properly called disinflation. The regime takes its name from the extreme case."*
5. **Quadrant stances are starting points.** *"The stances … are where an allocator starts, on average and over many
   cycles. They are not instructions."* And: *"no single cycle is the average."*
6. **The first question is provenance.** *"The first question on any day is not 'what did the Fed do?' but 'where did
   this start?'"* A shock can enter the ladder from below (March 2020, March 2023); credit can warn early even though it
   is last to feel policy; and markets move the central bank through financial conditions.
7. **Macro sets the side, the horizon and the size. Price sets the entry.** Lesson 11's four model families — mean
   reversion, momentum, statistical arbitrage, lead–lag — *"fail in opposite conditions… Knowing the regime… is knowing
   which family has the wind behind it."* The regime layer chooses the family; the family chooses the entry.
8. **Check the course's own data codes.** Lesson 11 flags four of its 36 as wrong or stale: `TEDRATE` discontinued,
   `GOLDAMGBD228NLBM` withdrawn from FRED in 2022, `DTWEXBGS` labelled "DXY" but the Fed's **broad** index on a
   different scale, `BAMLEMCBPIOAS` labelled "EM Sovereign" but **EM corporate**. The third caught a live bug here:
   `js/signal.js` banded the dollar at 100/105 on a broad-index input sitting at 125, leaving the `<100` branch
   unreachable since 2014 (fixed 2026-12-17, PR #1829). Our own additions the course does not carry: net liquidity's
   millions-vs-billions units trap and its 5-day publication lag.

---

## 5. What the engine does not have yet

- Any tested direction beyond **40 sessions**. The 1–6 month band the course points at is empty.
- A growth score built the way Lesson 9 specifies. **ISM pulled all 22 of its series from FRED**
  (`js/ismEngine.js`), so `js/regimeCore.js` substitutes CFNAI, claims, production and payrolls. That is a defensible
  proxy and it is not what the lesson says. A literal build needs a paid or scraped ISM feed — owner decision.
- An answer to whether the quadrant conditions the trend book. `pa-bias-portfolio` gives the unconditional benchmark;
  nothing conditions on it.

---

*Written 2026-12-17 from the 2026 course notes. Amend in place when a channel's evidence changes, and say which ledger
id moved it.*

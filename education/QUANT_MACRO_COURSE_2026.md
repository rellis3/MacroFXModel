# Quant & Macro Insights — the 2026 rewrite, Lessons 1–13 (study notes)

**Source:** "Quantitative And Macro Education" (C.OG / Colez Trades), the 13-lesson 2026 rewrite at
`education.quantitativeandmacroinsights.com`. Taken from the owner's own licensed copy, 16–17 December 2026.

**What this file is.** Study notes in our own words: the facts, mechanisms, figure values, worked-example
arithmetic and the course's own caveats. Same job as `QUANT_MACRO_LESSONS_1-6.md` does for the older cut.
**This is the referenceable artefact — search here, not for the raw pages.**

**Where the raw copies are, and why they are not in the repo.** Every page is stamped
"Licensed to Richard Ellis, member 0003" with a per-view reference, and the HTML carries invisible zero-width
watermark runs. The repo is public. So the printed PDFs and their extracted text live under
`education/intake/raw/cog-course-v2/`, which is **gitignored and local to the machine that fetched them**.
They are not available to other sessions or to a fresh container. To re-obtain: open each lesson in Chrome,
Share → Print → Save as PDF, then `pdftotext -layout`. The site is behind a members' email sign-in
(`noindex, nofollow, noarchive`); there is no public mirror — the new slugs 404 on `cog000.github.io` and
`free-education0.github.io`, which still serve the older Education Bank (`education/bank-verbatim/`).

**Relation to the old course.** This is a rewrite, not an update. `education/QUANT_MACRO_LESSONS_1-6.md` and
the pages `cog/lessons/qm-1-repositioning.html` … `qm-6b-episodes-and-implementation.html` are the earlier
6-lesson cut. Topic coverage overlaps heavily; the difference is that the rewrite **derives** what the old one
asserted, and then **reuses** the derivation two lessons later. See "What is actually new" at the end.

**Data note, from the course itself:** unless a source and date are given, correlations, percentages and figures
are examples standing for typical historical ranges. The relationships are well established; exact numbers vary
with period, regime and measurement. Figures are tagged `Illustration`, `Interactive`, `Diagram` or `Chart`;
only where a source and date are printed is a figure real data.

---

## Structure

| Part | Lessons |
|---|---|
| 1, The Map | 1 Why Macro Comes First |
| 2, The Machinery | 2 The Federal Reserve · 3 Liquidity And The Other Central Banks · 4 Bonds: Price, Yield And Duration · 5 The Yield Curve, Real Yields And Credit · 6 Currencies: Structure And Drivers · 7 The Dollar, Carry And Funding Stress · 8 Risk Appetite, Flows And Positioning |
| 3, Synthesis | 9 Macro Regimes · 10 Three Episodes: 2022, Late 2023, March 2023 · 11 From View To Position |
| 4, Applied | 12 The Transatlantic Yield Spread · 13 Reading The Options Market: Five Lenses |
| 5, Readings | Reading 1 (17–18 Feb 2026) · Reading 2 (April 2026) — both held, notes below |

---

## Lesson 1 — Why Macro Comes First (Part 1; 4 chapters, 4 figures)

**Noise and the cost of trading.** Markets aggregate participants with different horizons, mandates and
information. A pension fund paying pensions, a dealer clearing inventory and an algorithm working a large order
all move price and none says anything about where it goes next. That is market noise.

`SNR = Signal Power / Noise Power`. Below 1 noise dominates; near 1 edge is uncertain; above 1 patterns are
exploitable. Nobody can measure it directly, but its change with holding period can be worked out, and that is
enough.

**Why time favours signal.** An edge grows linearly with time; random movement grows with the square root of
time. For an 8%/yr edge in a market with 16% annual vol:

| Holding period | Expected gain | Typical random move | Ratio |
|---|---|---|---|
| One day | 0.03% | 1.01% | 0.03 |
| One month | 0.67% | 4.62% | 0.14 |
| One year | 8.00% | 16.00% | 0.50 |
| Four years | 32.00% | 32.00% | 1.00 |

Over one day the random move is ~32× the edge. Two conclusions: a longer hold improves the ratio with no
improvement in skill; or make very many independent bets (50 bets ≈ 7× the ratio of one — which needs HFT
costs, speed and scale).

**What a trading habit costs.** A round trip costing 2 bps, whole account each trade:

| Frequency | Round trips/yr | Annual cost |
|---|---|---|
| Five a day | 1,250 | 25.0% |
| One a day | 250 | 5.0% |
| One a week | 52 | 1.0% |
| One a month | 12 | 0.24% |

The cost per trade is identical in every row. Frequency turns a small cost into a large one. **The double
penalty:** short horizons have both the lowest SNR and the highest cost.

**The capital flow hierarchy.** Central Banks → Sovereign Bonds → FX → Equity Indices → Credit. The ordering is
*not* by size (2025: world bonds ~$160.7tn, listed shares ~$157.8tn — SIFMA Capital Markets Fact Book 2026;
FX turnover $9.6tn/day April 2025 — BIS Triennial). It is that **each level's price is an input to the next**:
policy rate → bond yield (expected average policy + term premium) → exchange rate (yield gap) → share price
(discount rate) → corporate bond (govt yield + spread). Run it backwards and it fails.

Figure 3's five levels, with typical lag and signal quality: Level 1 central banks (source, highest, policy
committees/primary dealers); Level 2 government bonds (hours to days, high); Level 3 G10 FX (days to weeks,
medium-high); Level 4 equity indices (weeks to months, medium); Level 5 corporate credit (months to quarters,
lower). A single stock is **not** a sixth level — it is Level 4 plus one company's news.

Figure 4 signal quality / average lag (months): central banks 9.5 / 0; sovereign bonds 8.2 / 0.5; G10 FX
7.0 / 1.5; equity indices 5.5 / 4; corporate credit 4.2 / 8; single stocks 2.8 / 12.

**Where the map bends** (the course's own caveats, and the useful part): a shock can enter from below
(March 2020, March 2023); credit can be an early warning of a slowdown even though it is last to feel policy;
and markets move the central bank through financial conditions. "The first question on any day is not 'what did
the Fed do?' but 'where did this start?'"

**Markets move on surprise.** The consensus is already in the price; only the gap is news. The same surprise
means opposite things in different regimes.

Worked example, one CPI morning (made-up numbers, New York): 8:30:00 prints 0.5% vs 0.3% consensus → within a
second the priced chance of a cut falls ~80% → ~35% → 8:31 2Y +12bps, 10Y +7 → 8:32 USD +0.6% vs JPY, +0.4% vs
EUR → 8:35 index futures −1.1% → 9:30 growth −2%, banks flat → close HY spreads +6bps → following weeks,
analysts cut forecasts for indebted companies.

**Calendar tiers.** Tier 1 (can move every level in minutes): central bank decisions, US jobs report, US CPI.
Tier 2 (matters when the regime makes it matter): PCE, GDP, retail sales, PMIs, JOLTS, claims, Treasury
auctions. Tier 3 (background): housing, regional surveys, confidence, trade.

---

## Lesson 2 — The Federal Reserve (6 chapters, 4 figures)

Chapters: structure and decision-making · how the policy rate is actually set · the FOMC communication cycle ·
the dot plot and rate expectations · reading Fedspeak · trading around Fed events.

**New vs the old course:** the old cut had the dual mandate, the voters, hawk/dove and the reaction function but
**nothing on how the Fed actually holds EFFR inside its range**. This lesson gives that a chapter (the corridor:
IORB and ON RRP as floor/ceiling).

**Fed funds futures, worked by hand** — the old course just pointed at CME FedWatch. Implied rate = 100 − price;
each contract settles on the month's *average* effective rate, so a mid-month decision must be weighted:

```
30-day month, decision effective the 19th, contract at 96.08, effective rate 3.88% today
implied average for the month        100 − 96.08            = 3.92%
first 18 days at 3.88%               18 × 3.88              = 69.84
whole month must total               30 × 3.92              = 117.60
so the last 12 days average          (117.60 − 69.84) ÷ 12   = 3.98%
implied change at the meeting        3.98% − 3.88%           = +0.10 points
chance of a quarter point            0.10 ÷ 0.25             = 40%
```
Two cautions the course gives: it assumes the only outcomes are no-change and one quarter point, and a meeting
late in the month leaves few days at the new rate, so the next month's contract reads cleaner.

**The dot plot.** Each dot is one participant's view of the right policy rate at each year-end, plus the
longer-run estimate. Dots are *conditional projections*, not forecasts. Figure 2's default tab (The Median Dot):
Year 1 median 3.875%, Year 2 3.375%, Year 3 3.125%, longer run 3%. "The dot plot's dirty secret": poor track
record — March 2021 median showed near zero through 2023; by end-2022 rates were above 4%.

Dots vs market pricing: dots > market = Fed more hawkish than priced (yields rise, stocks fall, USD up); dots <
market = more dovish (yields fall, stocks rise, USD down); dots = market (focus shifts to tone); dispersion
widening = committee uncertain (vol rises, path unclear).

Figure 3 (illustration): dots are revised frequently; "dots tell you where the Fed THINKS it's going, not where
it WILL go."

**Not captured:** two "Show The Numbers" panels, the nine checkpoint answers, and Figure 2's other three tabs
(The Range / The Shift / Longer-Run Dots).

---

## Lesson 3 — Liquidity And The Other Central Banks (7 chapters, 3 figures)

Chapters: central bank liquidity regimes · the Fed's balance sheet (QE/QT) · the mechanics of QE · the mechanics
of QT · the liquidity equation · the other central banks · policy divergence as the FX driver.

Balance sheet grew from ~$900bn pre-2008 to nearly $9tn at the 2022 peak. When the Fed buys assets it pays with
newly created reserves, which enter the banking system. QT runs the same steps in reverse.

**Figure 2, "One Balance Sheet, Five Moves"** — the best thing in the lesson, because it separates the balance
sheet *total* from the liquidity actually in the banking system. Illustration, $tn. Start: assets 8.0
(Treasuries 5.2, MBS 2.4, loans/other 0.4); liabilities 8.0 (currency 2.0, reserves 3.0, RRP 1.8, TGA 0.6,
other 0.6); net liquidity 5.6.

| Move | Changes | Balance sheet | Reserves | Net liquidity |
|---|---|---|---|---|
| The Fed Buys | Treasuries +0.5, reserves +0.5 | 8.5 (+0.5) | 3.5 (+0.5) | 6.1 (+0.5) |
| Bonds Run Off | Treasuries −0.5, reserves −0.5 | 7.5 (−0.5) | 2.5 (−0.5) | 5.1 (−0.5) |
| Run Off, Funds Pay | Treasuries −0.5, RRP −0.5 | 7.5 (−0.5) | 3.0 (no change) | 5.6 (no change) |
| Treasury Builds Cash | reserves −0.4, TGA +0.4 | 8.0 (no change) | 2.6 (−0.4) | 5.2 (−0.4) |
| Funds Leave The Facility | reserves +0.4, RRP −0.4 | 8.0 (no change) | 3.4 (+0.4) | 6.0 (+0.4) |

In three of the five the total and the reserves part company (Run Off, Funds Pay; Treasury Builds Cash; Funds Leave The
Facility). (Corrected 2026-12-31: this note first said two.) Composition: Treasuries ~60-70%,
MBS ~25-30%, loans/other ~5%; currency ~25%, reserves ~35-40%, RRP ~20-25%, TGA ~5-10%.

**Policy divergence is the FX driver** (chapter 7): what moves a currency is the *gap* between two central
banks and how that gap compares with what was expected — not the level of either rate.

---

## Lesson 4 — Bonds: Price, Yield And Duration (5 chapters, 9 figures)

**A bond is its payments.** $50/yr for three years plus $1,000 back:

| Market yield | Year 1 | Year 2 | Year 3 | Price |
|---|---|---|---|---|
| 4% | $48.08 | $46.23 | $933.45 | $1,027.75, a premium |
| 5% | $47.62 | $45.35 | $907.03 | $1,000.00, at par |
| 6% | $47.17 | $44.50 | $881.60 | $973.27, a discount |

(Checked: each is the payment ÷ (1+y) per year of waiting; the three sum to the stated price.) "$973.27, a quote
of 97.33. Nobody decided that. It is the only price at which this bond earns its buyer the same 6% as a new one."

**Treasury quote convention:** `99-16+` = 99 whole points + 16/32 (0.50) + 1/64 (0.015625) per 100 of face.

**Duration as a balance point.** Ten-year bond at a 4% yield, semiannual:

| Coupon | Macaulay (balance point) | Modified | Price |
|---|---|---|---|
| none | 10.00 years | 9.80 | 67.30 |
| 4% | 8.34 years | 8.18 | 100.00 |
| 8% | 7.50 years | 7.35 | 132.70 |

(Checked: 100/1.02²⁰ = 67.30; Modified = Macaulay ÷ 1.02 throughout.) Only a zero-coupon bond has duration equal
to maturity. Three forms: **Macaulay** (average wait in years), **Modified** (the rule-of-thumb % move per point
of yield — what people mean by "duration"), **DV01 / dollar duration** (money per basis point = modified ×
position × 0.0001).

`Price change ≈ −Duration × Yield change`. At +0.50 points: 2Y (duration 2) −1.0%, 10Y (8) −4.0%, 30Y (18) −9.0%.

**Convexity** is where the straight line stops being true: the price curve sits above the duration line.

**A rate cycle, market by market** (tendencies, not rules):

| Market | Rates rising | Rates falling |
|---|---|---|
| Domestic currency | Strengthens (inflows seeking yield) | Weakens (capital seeks yield elsewhere) |
| Bond prices | Fall | Rise (duration gains) |
| Growth stocks | Underperform (higher discount rate) | Outperform |
| Value / banks | Outperform (NIM expansion) | Underperform (NIM compression) |
| Gold | Pressured (higher real rates) | Supported |
| EM assets | Outflows | Inflows |

The two tabs mirror each other row for row, but the lesson flags where that breaks: **gold answers to real
rates**, so it can rally through a hiking cycle if inflation outruns nominal rates — watch TIPS yields.

**Chapter 3 section summary:** duration ≈ % price change per 1% yield move; longer maturity = higher duration;
growth stocks are long-duration assets that trade like long bonds; **2022's bond crash = ~2.5% yield rise ×
~8 duration ≈ 20% loss**; convexity means prices rise more than they fall for equal yield moves (usually).

---

## Lesson 5 — The Yield Curve, Real Yields And Credit (6 chapters, 10 figures)

**Four curve shapes, and the spreads they imply** (example yields, not market data):

| Shape | 3M | 2Y | 5Y | 10Y | 30Y | 2s10s | 3M-10Y | 2s30s |
|---|---|---|---|---|---|---|---|---|
| Normal | 3.00 | 3.60 | 4.00 | 4.40 | 4.70 | +80 | +140 | +110 |
| Flat | 4.20 | 4.25 | 4.25 | 4.30 | 4.30 | +5 | +10 | +5 |
| Inverted | 5.30 | 4.90 | 4.30 | 4.10 | 4.20 | −80 | −120 | −70 |
| Humped | 3.90 | 4.60 | 4.80 | 4.50 | 4.20 | −10 | **+60** | −40 |

The humped case is the instructive one: 2s10s and 2s30s are negative while 3M-10Y is +60, so *which spread you
watch decides whether you call the curve inverted*. The course notes 3M-10Y is the Fed's preferred measure and
some research gives it better recession-predictive power than 2s10s; 2s30s is more volatile and can move
differently.

**The four curve moves**, all from the same +80 bps start:

| Move | 2Y | 10Y | 2s10s after | What it signals |
|---|---|---|---|---|
| Bull steepener | −93 | −37 | +136, steeper | Market pricing Fed cuts; often early recession or crisis |
| Bear steepener | +27 | +83 | +136, steeper | Growth/inflation expectations rising |
| Bull flattener | −27 | −83 | +24, flatter | Flight to quality; growth fears |
| Bear flattener | +93 | +37 | +24, flatter | Fed tightening; inversion risk |

Symmetric at ±56 bps. **The point: the same slope arrives from opposite directions and means opposite things.**
Bull/bear says which way yields went; steeper/flatter says what happened to the gap.

**What sets each part of the curve:** expected policy + term premium. Worked forward rate — ten years at 3.5%
= 35.0, less the first two years at 4.5% = −9.0, leaves 26.0 over eight years = **3.25%** priced for years 3–10.
"That implied rate is called a forward rate, and it is what traders mean when they say cuts are priced in."

**Real yields:** real yield (TIPS) + breakeven inflation = nominal yield, always.

**Sizing a curve trade so only the slope matters:** a basis point is worth ~$818 on $1m of 10Y notes and ~$190
on $1m of 2Y (par, 4% yield, from Lesson 4). A steepener is buy $4.3m of twos against short $1m of tens —
$190 × 4.3 = $817 ≈ $818, so each leg gains/loses the same per bp of its own yield. **This is Lesson 4's DV01
being spent two lessons later.**

---

## Lesson 6 — Currencies: Structure And Drivers (5 chapters, 3 figures)

Chapters: FX market structure · how FX is quoted · G10 currency characteristics · what drives currencies (by
timeframe) · yields as the FX driver.

No interactive figures. The cleanest-captured lesson: Figures 1–2 are diagrams, Figure 3 an illustration.

Core: a currency price is always one currency in terms of another, and reading it the right way round is the
first skill. Each major currency has a "personality" — how it behaves in different conditions, what drives it,
how it relates to risk sentiment. **Different factors dominate at different timeframes**, and using the wrong
lens for the horizon is the common error. Rate differentials are the primary driver over medium horizons —
this is where fixed-income knowledge becomes actionable for FX.

---

## Lesson 7 — The Dollar, Carry And Funding Stress (6 chapters, 4 figures)

**The dollar smile** — the dollar is strong at both extremes and weak in the middle. A way of thinking, not a
measurement; the curve has no scale.

| Regime | Dollar | Other assets | What ends it |
|---|---|---|---|
| **US Exceptionalism** (left) | Strong — US growth outperforms, Fed more hawkish | US equities hold up; EM and exporters pressured; gold struggles vs higher yields | US data weaken or RoW catches up; rate gap closes |
| **Synchronized Growth** (middle) | Weak — global growth strong, risk appetite high | Carry works; EM and commodities do well; vol low | Either end takes over |
| **Global Risk-Off** (right) | Strong — fear, flight to safety | Almost everything falls together; **yen and franc rise with the dollar**; funding tightens | Panic passes, usually once central banks supply dollars; if the US economy is weak by then the dollar can fall quickly |

**Key insight:** "A strong dollar doesn't always mean the same thing. In 2022, USD was strong for left-side
reasons (Fed hawkish, rate differentials). In March 2020, USD was strong for right-side reasons (panic). The
implications for other assets differ."

**Carry, and why it loses quickly.** Borrow yen at 0.1%, hold pesos at 10%: interest earned +9.9% over a year;
at five times leverage +49.5% on own capital; **a 9.0% fall in the peso wipes out the year**. (Checked:
10 − 0.1 = 9.9; × 5 = 49.5; 9.9/1.1 ≈ 9.0.) "The income arrives slowly and is known in advance. The currency
can take it back in a week."

Also covered: cross-currency basis as a dollar-funding-stress gauge (a blowout is a crisis signal, March 2020).

---

## Lesson 8 — Risk Appetite, Flows And Positioning (3 chapters, 5 figures)

**Risk-on / risk-off, market by market** (the levels are guideposts, not rules):

| Market | Risk-on | Risk-off |
|---|---|---|
| S&P / Nasdaq | Rallies | Drops |
| AUD/JPY | Rises — "best risk-on proxy" | Falls — carry unwind signal |
| VIX | Falls | Spikes |
| Treasury prices | Fall (money leaves safety) | Rally (flight to quality) |

Risk-on characteristics: VIX below 18, spreads tightening, EM outperforming DM, carry profitable. Risk-off:
VIX above 25 and spiking, spreads widening sharply, EM underperforming, carry unwinding violently.

**The third case the switch cannot show** (and the important one): in both positions stocks and Treasuries move
in *opposite* directions, and that opposition is what makes a mixed portfolio work. "When the fear is inflation,
and with it higher policy rates, stocks and bonds fall together. Money is not moving from risk to safety. It is
leaving both. The dollar tends to rise, gold can go either way, and the usual havens give little shelter. 2022
was a year of this kind."

**Correlation bands:** 0.2–0.4 normal (diversification works); 0.5–0.7 elevated stress (reduce exposure);
0.8–1.0 crisis (everything moves together, cash is king). **Regime indicators:** VIX sub-15 calm, 15–25 normal,
25–35 elevated, 35+ panic; VIX term structure contango normal, backwardation fear; HY OAS below 350bps risk-on,
above 500bps risk-off; JPY/CHF strengthening = risk-off flows; gold and Treasuries rising together = classic
flight to quality.

**Forced flows — a month-end rebalance.** A 60/40 fund, equities +5% and bonds flat in the month: equity weight
ends at 61.2% against a 60% target, so the mandate requires selling 1.2% of the fund in equities — **$120m on a
$10bn fund**. (Checked: 60×1.05 = 63.0 vs 40.0, total 103.0, equities 63/103 = 61.2%; back to 60% means shedding
1.2 units = 1.165% of the fund.) "The better equities did this month, the more of them the fund has to sell."

---

## Lesson 9 — Macro Regimes (Part 3; 6 chapters, 2 figures)

Chapters: the institutional cross-asset framework · drivers of asset prices · the regime framework · correlation
regimes · systematic regime classification · regime transition signals.

**The growth–inflation quadrant.** Growth read from ISM, employment, GDP; inflation from CPI, PCE, breakevens.

| | Inflation falling | Inflation rising |
|---|---|---|
| **Growth rising** | **Goldilocks** | **Reflation** |
| **Growth falling** | **Deflation / Risk-Off** | **Stagflation** |

- **Goldilocks** — overweight equities, credit, growth, EM; underweight commodities, gold, cash. Duration
  neutral, credit overweight, growth over value, sell volatility. Examples: 2017, mid-2019, late 2023.
- **Reflation** — overweight commodities, value, TIPS, energy; underweight duration, growth, bonds. Examples:
  2021 reopening, 2004–2006.
- **Deflation / Risk-Off** — **duration max overweight**, quality, USD, defensives; underweight cyclicals, EM,
  high yield. Safe-haven FX JPY/CHF/USD; credit IG only; long volatility. Examples: 2008, March 2020, 2015–16.
- **Stagflation** — overweight gold, energy, cash, TIPS; underweight equities, bonds, credit. **Duration
  "complex"** — the one cell that declines to give a direction, because the central bank is trapped: cut and
  inflation worsens, raise and growth does. Examples: 2022 (partial), 1970s.

**Two caveats the course puts on its own figure**, both worth keeping:
1. "The stances … are where an allocator starts, on average and over many cycles. They are not instructions."
   And: "no single cycle is the average."
2. **The fourth regime is misnamed.** "In most of its examples prices did not fall. Inflation fell, which is
   properly called disinflation. The regime takes its name from the extreme case." Read it as a *disinflation*
   quadrant.

**Note for us:** our own `js/crossAssetCore.js` `transitionLean()` uses the same four names but infers them from
*market-price changes* (curve, breakevens, HY, VIX, commodities), whereas the course defines them from *macro
data*. Same labels, different construction — not a bug, but say which you mean.

---

## Lesson 10 — Three Episodes (4 chapters, 3 figures, all timelines)

### 2022 — when diversification failed

Nov 2021 Fed retires "transitory", 2Y begins its climb from 0.5% → Jan 2022 2Y past 1%, 10Y real yields flip
from −1.0% toward 0%, Nasdaq corrects with growth leading down "exactly as duration math predicts" → Mar 2022
first hike plus Ukraine, oil to $130, curve inverts (2s10s negative in April) → May–Jun 50 then 75bps, 2Y hits
3%, real yields positive first time since 2019, HY 300 → 500+, **stock-bond correlation firmly positive at
+0.5** → Sep–Oct peak stress: 2Y ~4.5%, 10Y real +1.7%, DXY above 114, UK gilt crisis, MOVE spikes, S&P −27%.

Seven hikes in 2022: 25bps 16 Mar, 50 on 4 May, 75 at each of 15 Jun / 27 Jul / 21 Sep / 2 Nov, 50 on 14 Dec =
**425 bps in nine months**, from a range topping 0.25% to one topping 4.50%. (Checked.)

What worked: short duration; long commodities early; long USD; long volatility; value over growth; cash.

### Late 2023 — peak coherence

The October trough first: 10Y spiked to 5%, S&P −10% from July highs, spreads widened modestly, VIX ~20.
**"Crucially, this was a rates-driven selloff, not a credit-driven selloff. HY spreads didn't blow out. Credit
was not confirming a hard landing. This divergence was informative."**

Then: 27 Oct soft core PCE → 1 Nov FOMC holds, "proceed carefully" → 3 Nov weak payrolls, 10Y 4.9% → 4.5% in
days → Nov–Dec everything rally → 13 Dec projections show a median of three cuts for 2024.

| Asset | October lows | Year-end |
|---|---|---|
| 10Y | ~5.0% | ~3.9% |
| 2Y | ~5.2% | ~4.2% |
| HY spreads | ~450bps | ~330bps |
| S&P 500 | ~4,100 | ~4,770 |
| DXY | ~107 | ~101 |
| VIX | ~21 | ~12 |
| Gold | ~$1,820 | ~$2,060 |

Every class told the same story: soft landing, Fed pivot coming, risk-on.

### March 2023 — SVB

Wed 8 Silvergate winds down, treated as idiosyncratic → Thu 9 SVB discloses a $1.8bn bond loss and a capital
raise, stock −60%, regional bank CDS spikes → Fri 10 FDIC seizes SVB after a **$42bn one-day deposit outflow**,
largest failure since 2008; Monday 13th the 2Y collapses >50bps in a day → Sun 12 Signature closed, **BTFP**
announced, all depositors of both banks covered → 13–15 stabilisation, First Republic worries persist, Credit
Suisse taken over by UBS on 19 March, and the Fed **still hikes 25bps on 22 March**.

BTFP in the Fed's own words: loans "of up to one year in length" against Treasuries, agency debt and MBS, with
collateral **"valued at par"**, $25bn from the Treasury behind it. Valuing at par was the point: a bank could
borrow against maturity value instead of selling at a loss.

| Signal | Pre-crisis 8 Mar | Peak stress 13 Mar | Post-response 20 Mar |
|---|---|---|---|
| 2Y | 5.05% | **3.98% (−107bps)** | 4.17% |
| 10Y | 3.97% | 3.55% | 3.60% |
| Fed funds expectations | +50bps priced | cuts priced for 2023 | +25bps priced |
| KRE | $58 | $40 (−30%) | $42 |
| HY spreads | ~450bps | ~520bps | ~480bps |
| MOVE | ~120 | ~180 (spiked before VIX) | ~140 |
| VIX | ~19 | ~26 | ~22 |

> ⚠️ **Checked against FRED, 2026-12-31.** Closing 2Y: 5.05% (8 Mar), 4.03% (13 Mar), 3.92% (20 Mar); 4.17% is the 21 March
> close. The table's 20 March 10Y and VIX also look like 21 March values (FRED: 3.47% and 24.15). Our pages use the FRED figures.

The course's three observations: **credit led** (bank CDS and sub debt moved before equity on 9 March);
**MOVE led VIX**; **the 2Y move was historic**.

> ⚠️ **Both of those "led" claims have now been tested here and neither survived.** See "What we tested" below.

---

## Lesson 11 — From View To Position (7 chapters, 3 figures)

Chapters: the macro dashboard (data architecture) · confirmation and divergence · expressing views across the
capital structure · sizing a position · systematic trading strategies · rigorous strategy testing ·
implementation reality.

**The 36-series dashboard**, six tiers of six, each with publisher, code and purpose.

> ⚠️ **The course flags four of its own codes as wrong or stale, as of 2 Dec 2026. Check before wiring
> anything:** `TEDRATE` discontinued (died with LIBOR) · `GOLDAMGBD228NLBM` withdrawn from FRED in 2022 ·
> `DTWEXBGS` is labelled "DXY" but is the Fed's **broad** index, a different index on a different scale ·
> `BAMLEMCBPIOAS` is labelled "EM Sovereign" but is **EM corporate**.

| Tier | Series (FRED unless noted) |
|---|---|
| 1 Policy & liquidity | `WALCL` · `RRPONTSYD` · `WTREGEN` · `NFCI` · `DRTSCILM` (SLOOS) · global M2 (custom) |
| 2 Rates & curve | `DGS2` · `DGS10` · `T10Y2Y` · `DFII10` · `T10YIE` · MOVE (Bloomberg) |
| 3 Credit & risk appetite | `BAMLC0A0CM` · `BAMLH0A0HYM2` · CDX.NA.IG · CDX.NA.HY · `BAMLEMCBPIOAS` · `TEDRATE` |
| 4 FX & global flows | `DTWEXBGS` · `DEXUSEU` · `DEXJPUS` · `DEXUSAL` · EUR/USD basis swap · EM FX index |
| 5 Volatility surface | `VIXCLS` · VIX term structure · `VVIX` · `SKEW` · MOVE · MOVE/VIX ratio |
| 6 Commodities | `DCOILWTICO` · `PCOPPUSDM` · `GOLDAMGBD228NLBM` · copper/gold · BCOM · `DHHNGSP` |

**Net liquidity proxy:** `Net Liquidity ≈ Fed Balance Sheet − TGA − RRP`, with the course's own caveat worth
keeping verbatim: *"The relationship is not mechanical. It is a condition, not a signal."*

**Four families of systematic model**, each with its reason prices should be predictable at all:

| Family | Core idea | Signal | Best conditions |
|---|---|---|---|
| Mean reversion | Prices oscillate around a central tendency | `Z = (Price − MA)/σ`, entry at \|Z\| > 2; RSI <30/>70; Bollinger; pairs on a cointegrated spread | Range-bound, low vol, no strong catalyst |
| Momentum | Winners keep winning (behavioural bias, slow diffusion) | `Signal = Return(t−252 to t−21)`; 50/200 cross; Donchian/ATR breakouts; cross-sectional deciles | Trending markets, regime changes, high dispersion |
| Statistical arbitrage | Related securities keep stable relationships | `Spread = β₀ + β₁·Asset₁ − Asset₂ + ε` | **Cointegration, not just correlation**; an economic linkage; liquidity in both legs |
| Lead–lag | Information doesn't propagate instantly | `ρ(lag) = Corr(X_t, Y_{t+lag})`; copper→equities, credit→equity, large→small cap, futures→cash | **Requires Granger causality, OOS stability, an economic rationale** |

The framing is the useful part: all four already appeared in the course unnamed (2022's sellers were momentum;
Lesson 7's carry bets a rate gap persists; Lesson 1's hierarchy is a lead-lag claim; Lesson 8's "extremes" invite
mean reversion). **"They also fail in opposite conditions… Mean reversion earns a little at a time in quiet
markets and loses heavily when a regime changes. Momentum does the reverse. Knowing the regime… is knowing which
family has the wind behind it."**

Chapters 6–7 (rigorous testing, implementation reality) cover similar ground to our own `research-protocol` and
`data-rules` skills but as a summary, with no lockbox, register or verdict vocabulary. **Where they disagree,
the repo's own rules win.**

---

## Lesson 12 — The Transatlantic Yield Spread (7 chapters, 3 figures)

US 10Y less German 10Y. Snapshot kept at 2 September 2025 on purpose — "a dated reading you can check is worth
more than a current one you cannot": US 10Y 4.27%, Bund 2.79%, spread +149bps, 21st percentile of five years;
daily record low 101 (24 Apr 2023), high 227 (24 Dec 2024), average 169.

**The percentile demonstration — the most transferable thing in the course.** The same weekly reading, 148.5 bps,
against different lookbacks:

| Span | Lowest | Highest | Average | Where 148.5 sits |
|---|---|---|---|---|
| 1Y (52w) | 135.5 | 220.3 | 182.2 | **6th percentile** (3 of 52 narrower) |
| 2Y (104w) | 135.5 | 220.3 | 183.2 | **3rd percentile** (3 of 104) |
| 3Y (156w) | 107.9 | 220.3 | 170.1 | **23rd percentile** (36 of 156) |
| All (268w) | 102.9 | 220.3 | 168.6 | **21st percentile** (57 of 268) |

(Checked: every percentile equals its stated count over its window.) The 2Y→3Y jump happens because three years
reaches back to April 2023, when the spread hit 107.9 after SVB. **A percentile is a claim about its window as
much as about the reading, and the window is a choice. Always state it.**

**Five periods, 2020–2025** (weekly series, low / high / average in bps):

| Period | Lowest | Highest | Average | What happened |
|---|---|---|---|---|
| 2020 from late July | 102.9 | 151.8 | 129.3 | Both central banks eased into the same shock; ECB deposit rate already −0.50% and did **not** cut. EUR/USD 1.08 → 1.22 |
| 2021 | 148.2 | 200.6 | 174.4 | US recovery faster; spread widened as markets priced Fed tightening before the ECB's |
| 2022–23 | 107.9 | 202.4 | 162.6 | Fed +525bps, ECB +450bps; EUR/USD below parity first time since 2002; spread touched 101 in April 2023 after SVB |
| 2024 | 150.4 | 220.3 | 186.0 | Fed higher for longer, ECB cutting from June; spread widest in the dataset at 227 in December; EUR/USD tested 1.02 |
| 2025 to the snapshot | 135.5 | 215.2 | 177.4 | Compressed to ~149 as markets priced slower ECB cuts |

**The course tests its own rule of thumb — and reports it failing half the time.** Rule: ten times the change in
the spread, sign reversed, against what EUR/USD did.

| Episode | What the sum said | What EUR/USD did | Verdict |
|---|---|---|---|
| Sep–Dec 2024 | −6.9% | −6.0% | Confirmed |
| First week of March 2025 | +4.4% | +4.4% | Confirmed |
| 4–11 April 2025 | −6.0% | +2.8% | **Broken, wrong sign** |
| Aug–Sep 2022 | +2.8% | −3.8% | **Broken, wrong sign** |

Two of four, and both failures are *sign* errors. The mechanism it gives for the breaks: hedged buyers respond to
the difference between the two curves' *slopes*, not the spread, and hedged buying leaves the exchange rate alone
because the forward sale cancels the purchase. **"So a wide spread does not mean money is pouring across the
Atlantic."**

**Provenance, in the lesson's own words:** Figure 1 draws the *original* lesson's weekly series and "the old page
did not name the source of the series, so the figure is a picture of that series and not a checked record."
Daily yields are the Fed's H.15, FX the H.10, both read 2 Dec 2026 from FRED. The Figure 3 panes are the original
lesson's "corrected in four places" — the ECB did not cut in 2020, the 2021 range is restated, and two events are
given their dates.

---

## Lesson 13 — Reading The Options Market: Five Lenses (8 chapters, 4 figures)

Five questions, asked in order: **where** (open interest) · **how much** (implied volatility) · **when** (term
structure) · **rich or cheap** (volatility cones) · **which way** (skew). Then putting them together, and a
glossary shared with Reading 2.

**IV is a width, and a price.** Worth keeping verbatim because it's the thing most often got wrong:
*"It is not a forecast: it is a price. When you buy an option, you are paying for exposure to a distribution of
future outcomes; IV is the width of that distribution the market is currently charging for."*

At 20% annualised: ±20.0% over a year, ±5.8% over a month (21 trading days), ±1.26% a day — "divide by about 16".
(Checked: 20/√252 = 1.26; 20×√(21/252) = 5.77. The old note rounded 1.26 to 1.25.) The shaded band is one
standard deviation, ~two thirds of outcomes if moves are normal.

**The smile, in two numbers.** At a fixed expiry, implied vol against strike is rarely flat.
- **Risk reversal** `RR = 25Δ call vol − 25Δ put vol` — which wing is dearer. Positive = calls bid (upside skew),
  negative = puts bid (downside skew).
- **Butterfly** `BF = average of the two wings − ATM` — how dear both wings are.

Worked example at RR −3.0, BF 1.0, ATM 20%: put 22.5%, ATM 20.0%, call 19.5% — "puts are dearer: the downside is
being paid for", and "large moves either way cost extra". (Checked: 19.5 − 22.5 = −3.0; (22.5+19.5)/2 − 20 = 1.0.
Any pair rebuilds as put = ATM + BF − RR/2, call = ATM + BF + RR/2.)

Overlaps our own work: Lens 1 with the open-interest book and the cog G2 GEX gate; Lens 4 (vol cones) with the
vol-forecasting track. Check `cog-knowledge` before reopening anything here.

---

## Part 5 — The two Readings (worked examples, not lessons)

Both are **kept as they were written**: a desk note and a research note, replayed with the course's tools.
They are examples of the method on real days, not new teaching. Both are unusually honest about their own
limits, which is the part worth carrying.

### Reading 1 — The Spread Moved First, 17–18 February 2026 (7 chapters, 1 figure)

Follows Lesson 12. One episode of the US/German yield spread leading EUR/USD by about 24 hours.

**The sign trap, first.** Lesson 12 quotes the spread as **US minus German**. This note quotes it as
**German minus US** and calls it the DE-US spread. So here a *falling* spread is Lesson 12's *widening* one.
Both say the euro should weaken. "When the note says 'the spread declines', read 'dollars now pay more'."

**What happened.** Tuesday 17 Feb: the DE-US spread fell steadily all session — the US yield advantage
widening, bearish for EUR/USD. The euro did nothing: ranged, mean-reverted, "spot traders had nothing
actionable". Overnight the spread kept falling and the gap widened to ~12–18 hours. Wednesday 18 Feb: EUR/USD
capitulated, selling hard and accelerating into the close.

| Timeframe | Yield spread | EUR/USD | Signal |
|---|---|---|---|
| Tue morning | Declining | Flat, choppy | Divergence forming |
| Tue afternoon | Still falling | Mean-reverting | Divergence widening |
| Wed afternoon | Accelerating | Hard selloff | Full alignment |

In Lesson 12's four cases, Tuesday was **"waiting"** — the spread has moved and the currency has not — and
Wednesday turned it into **"confirmed"**, because the spread did not turn back. The note is explicit that
*"on Tuesday evening nobody could know whether this was lead time, or a move the currency would never follow.
'Not if but when' is how it looked afterwards."*

**Cross-checked against the public record** — the Fed's H.10 and H.15, read from FRED:

| Day | Dollars per euro, noon NY | US 10Y |
|---|---|---|
| Fri 13 Feb | 1.1870 | 4.04% |
| Tue 17 Feb | 1.1831 | 4.05% |
| Wed 18 Feb | 1.1810 | 4.09% |
| Thu 19 Feb | 1.1762 | 4.08% |
| Fri 20 Feb | 1.1781 | 4.08% |

(16 Feb was a US holiday.) The daily record agrees in direction: the 10Y rose 4bps on the Wednesday and the
euro fell ~0.6% from Tuesday noon to Thursday noon. Lesson 12's rule of thumb — 4–5bps of spread ≈ 0.4–0.5%
of exchange rate — puts the size in line. The German yield is not in those figures, and nothing between noons
is either.

**The author's four rules of thumb**, with the course's own caveats attached: watch for divergence; don't
fight the spread; use it for confirmation; estimate your lead time (hours to a couple of days normally, ~24h
here — and *"in high-volatility regimes the lag compresses and the relationship becomes more coincident or can
temporarily invert"*). The course immediately qualifies "the bigger the divergence, the more likely a
snapback" by pointing at Lesson 12's April 2025 week, where a large divergence resolved the *other* way.

**The honest ending, in the course's own words:**
> **One Episode Is Not A Test.** "A case chosen because it worked shows how the mechanism looks. How often it
> works is a question for many days, tested as Lesson 11 describes."

**Its own prescription for the next stage** is a proper lead-lag study: rolling lag correlation (the optimal
lag expands in quiet markets and compresses in volatile ones), **Granger causality testing** — including
testing whether causality *reverses*, since "EUR/USD may lead the spread rather than follow it" — dynamic or
regime-switching lag models, and regime conditioning. And: *"a lag found by searching a history has been
fitted to that history, and has to be tried on days it has not seen."*

> **Note for us:** that is exactly the design we ran for `move-leads-vix`, on a different pair, and it came
> back NULL with the mirror direction *stronger* than the forward one. Reading 1's warning that causality can
> reverse is the thing our asymmetry gate was built to catch. If anyone wants to run the spread→EUR/USD
> version, it needs its own prereg and the same mirror.

### Reading 2 — Rates, Duration And Equity Options, April 2026 (10 chapters, 12 figures)

> ⚠️ **Our check, 2026-12-31: the event dates do not fit.** CME SOFR options stop trading on the Friday before the third
> Wednesday of the contract month, so SR3N26 ended on 10 July 2026 and SR3V26 on 16 October, both BEFORE the 28-29 July and
> 27-28 October FOMC meetings the note ties them to. They span the June and September meetings. And its own numbers (55 against
> 40 bp, 80 days) imply about an 18 bp event, not 40-50.

Follows Lesson 13. A research note of 21 April 2026 taking the five lenses to three CME products on one day:
**SR3** (3M SOFR options), **TN** (10Y Ultra), **NQ** (Nasdaq-100). Reference futures that day: SR3M6 96.35,
TNM6 114.02, NQM6 26,835.5.

**The finding: three markets pricing different worlds.**

- **SR3** — implied vol term structure is a *step function* with sharp lifts at the July and October FOMC
  windows; skew positive and near historical highs; butterfly elevated in the same contracts. The 2-year
  yield CVOL printed 103.87, up 4.38 on the day. "The front end of the rates complex is live and pricing
  specific events with specific directional conviction."
- **NQ** — every dimension signals structural complacency: ATM vol ~30th percentile of its one-month
  distribution, risk reversal materially less negative than its historical average, butterfly at its
  historical mean, and the term structure **smooth through the very FOMC meetings SR3 is flagging as binary**.
- **TN** — in between: a mild parallel lift, no event signature, "watching without committing".

The note's one-sentence version: *"the rates options market is paying up for specific identifiable scenarios
the equity options market is not pricing at all."*

**What the note declares about its own evidence**, up front, and the reason it is worth keeping: the figures
are read off CME QuikStrike screens by eye — its percentiles are *"visual-eyeball reads from the QuikStrike
charts … one person's reading of one day"*; the probability weights in chapters VIII–IX are *"my own"* and
"reasonable observers could arrive at different weights"; and the trade structures "illustrate the method",
not a recommendation.

**Chapter X, what could falsify this read** — six named failure modes, each with what to watch. This is the
best-constructed part of the whole course:

| # | Failure mode | The claim it kills | Watch |
|---|---|---|---|
| 01 | **Vol-selling saturation** — NQ vol is cheap because passive short-vol flow suppresses it, not because macro is benign | Scenarios A/B/C; asymmetry persists unresolved | realized-implied spread; dealer gamma |
| 02 | **Rates vol decay** — the FOMC events pass benignly and SR3 RR/butterfly decay into expiry | right that an event was priced, wrong on direction | SR3N26/V26 vol post-FOMC |
| 03 | **Asymmetric resolution** — rates move but don't transmit, because the move is equity-benign (e.g. a dovish cut on falling inflation) | the transmission story | front-end realized vs SR3N26 IV on FOMC day; NQ vol over the next 3 sessions |
| 04 | **Regime flip** — gold vol, FX vol or credit spreads lift, so it becomes general risk-off | thesis "works but for a different reason" | GCVL, EUVL, HY OAS, DXY |
| 05 | **Data mining** — "rates-equity vol divergences exist all the time in small sizes. A biased observer, looking hard at a specific moment, might be pattern-matching noise." Explicitly flags that the readings may be **sensitive to lookback choice** | the whole read | alternative lookbacks (60d, 90d); whether readings hold across window choices |
| 06 | **Implementation cost** — the edge is real but smaller than bid-offer, gamma-hedging and theta | not a thesis failure, an execution failure | carry estimates; bid-offer at entry; theta/vega |

Plus a six-indicator monitoring dashboard with explicit triggers, e.g. SR3N26 ATM vol ~55bp (trigger: sustained
sub-50 or above-60); SR3V26 25d RR +8bp vol (trigger: ±4bp); NQM26 ATM vol 19.8 (22+ validates, 18− weakens).

> **Note for us:** failure mode 05 independently arrives at Lesson 12's percentile-window point — a percentile
> is only as good as the window it is measured against — and says so about its *own* numbers. That is the same
> discipline we applied to the COT percentile and the broad-dollar bands. Worth citing when anyone quotes a
> percentile here without its lookback.

**Where this sits relative to our work:** Lens 1 (open interest) overlaps the OI book and the cog G2 GEX gate;
Lens 4 (vol cones) overlaps the vol-forecasting track. Nothing in Reading 2 is tested — it is one day, read by
one person, and it says so.

---

## What we tested against this course, and what happened

Run from this material in December 2026. **These are the repo's answers, not the course's.**

| Course claim | Where | Our verdict |
|---|---|---|
| "Credit typically leads equity at turning points" (Lessons 1, 5, 10, 11) | Tier 3, March 2023 | **NULL** — `credit-leads-equities` (2026-10-19), 22 years of Moody's spreads, 1–20 sessions, direction *and* vol. Credit and equities move in the same window. Five live surfaces were asserting the lead and were corrected; `js/liveClaimGuard.test.mjs` now fails CI if any page drifts back. |
| "MOVE leads VIX" / "elevated MOVE often precedes equity vol spikes" (Lessons 10, 11) | Tier 2 and 5 | **NULL** — `move-leads-vix` (2026-12-17), prereg `forge/MOVE_LEADS_VIX_PREREG.md`, results `analysis/output/move-leads-vix/`. 0 of 12 cells pass; lag-0 Spearman +0.241 (+0.340 in the recent half). They move **together**. Three cells cleared a CI with the *wrong* sign, and all three collapsed to zero once VIX's own level-z was held — it was VIX mean-reverting, not MOVE. |
| Curve-shape signals (Lesson 5, Figure 5) | the four moves | The taxonomy already exists as `js/curveBoardCore.js` `shapeMove()`. The *predictive* readings are not adopted: `bull-steepener-fx` is banked **underpowered** with "curve regime stays description only". |
| Net liquidity → risk assets (Lesson 11) | Tier 1 | Banked **underpowered** (`net-liquidity-tailwind-spx` / `-nq`); `macro-confluence-direction` **underpowered** (corrected 2026-12-21 against the Evidence Book; this note first said null). The course agrees — "a condition, not a signal". |
| `DTWEXBGS` mislabelled "DXY" (Lesson 11's own warning) | Tier 4 | **Caught a real bug here.** `js/signal.js` banded the dollar at 100/105 (DXY levels) on a broad-index input sitting at 125. The `<100` branch was last reachable in 2014. Fixed 2026-12-17 (PR #1829). |

Where we were already ahead of the course: net liquidity (correct formula *plus* the millions-vs-billions units
trap and a 5-day publication lag, neither of which the course mentions); `BAMLEMCBPIOAS` correctly labelled
corporate; copper sourced daily from OANDA rather than the course's monthly `PCOPPUSDM`.

---

## What is actually new vs the old 6-lesson cut

Topic coverage overlaps more than it first appears — the old bank already mentions net liquidity, Macaulay
duration, convexity, DV01 and `100 − futures price`. The difference is treatment:

- **Convexity**: old *Fixed-Income* gives three sentences ending "for most trading purposes, duration is enough".
  New Lesson 4 separates Macaulay / Modified / DV01, with a figure moving the balance point 10.00 → 8.34 → 7.50.
- **Then Lesson 5 spends it** on sizing a curve trade ($818 vs $190 a bp). The old course never cashed in its own
  definitions.
- **The corridor** (how EFFR is actually held in the range) is new; the old *Central-Bank-Policy* has no such
  section.
- **Fed funds futures** are worked by hand rather than delegated to FedWatch.
- Honest-practice additions: the percentile-window demo (L12), the course testing its own rule of thumb and
  reporting 2-of-4 (L12), the "where the map bends" caveats (L1), the mislabelled-code warnings (L11), and the
  four corrections it makes to the original lesson's own figures (L12).

**What it is not:** none of it is evidence. The lead-lag claims are exactly the kind of thing that goes through
`research-protocol` before any page states it — and two of them have now come back null.

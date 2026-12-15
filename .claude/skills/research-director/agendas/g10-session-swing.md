# Agenda: G10 session swing (enter around London open, exit before NY close)

Set 2026-12-01 by research-director, then rebuilt the same day from a clean review at the owner's request
("ignore what we already have, re-review everything we know"). Past verdicts were deliberately not used to steer this.
Four parallel reviews: data inventory, dashboard computations, educator teaching, published literature.

## The review in brief

**Literature (strongest first, for a 07:00 to 20:45 London hold)**
1. Carry is earned in trading hours, about nothing overnight (Krohn, Mueller & Whelan, FX Premia Around the Clock /
   UIP in High Frequency). FX momentum is earned overnight, not in the session.
2. A W-shaped USD day: the USD rises into the ECB 13:15 and WM/R 16:00 London fixes and falls after them (KMW, JF 2024).
   Month-end 16:00 fix equity-hedge flow (Melvin & Prins 2015).
3. A currency weakens in its own home hours: European currencies in London, the USD in NY (Breedon & Ranaldo 2013).
   No published post-2013 check.
4. Short USD on FOMC days (Mueller, Tahbaz-Salehi & Vedolin 2017).
5. Data surprises: the price jump is over in minutes (ABDV 2003). Order flow carries the news over hours (Evans & Lyons
   2008), the only academic support for a post-release drift.
- Weak or absent: intraday momentum in G10, VIX/equities *leading* FX, central-bank verbal guidance. Yields and FX
  move together in the same window; the evidence that yields *lead* FX is thin.

**Educators**
- C.OG: the 2y spread leads FX ("Policy → Bonds → FX"); "don't fight the spread"; a spread move FX hasn't followed
  means a snapback; risk-off overrides rates (JPY purest); the dollar smile; "London open is the key breakout window";
  the overlap prints most of the range; the day's range is about 2–3.5× the Asia range; don't chase the first FOMC
  spike. He also says "don't try to day-trade macro" (the edge is weeks to months).
- Max: "90% of fundamentals is the US dollar"; enter 07:00–08:00 after Asia; flat before tier-1 US data, then trade the
  surprise; neutral on 30–50% of days; no more than 3 USD pairs; exit 21:00.
- Crown: positioning sets the near-term direction; find the one driver.
- Jay/Craig: price-only (VWAP, pivots, EMA agreement); no macro.
- Disagreements: whether macro can be traded day by day; follow vs wait after a surprise; how long to hold.

**Dashboard (what is computed, not whether it works)**
- Morning per-currency scores with replayable snapshots: Bias V1/V2 (05:30–06:00), Desk Bias Process (06:00), LLM desk
  (06:45, off by default), hourly re-runs, the fast layer (dollar + US 2y since 07:00).
- Four different currency-strength definitions (`macro.js`, `biasEngine.basketIndex`, `ccyStrengthCore` 28-pair WLS,
  `biasRecord`) that can disagree on sign. V1's "rate differential" is each currency's own rate z-score, not a gap.
  `fx-macro-model.js` uses the AUD short rate for NZD.
- Forward records mostly start Nov 2026, so they are too short to backtest; history has to be rebuilt from raw data.

**Data (what can be backtested)**
- FX: OANDA M1 mid 2016-01 → 2026-08-20 (after that is lockbox); bid/ask M1 2016-10 →; CME FX futures M1 2014 →.
- Intraday rates with history: US ZT/ZF/ZN M1 2014 → (NT8, with holes); OANDA US02Y/BUND/GILT CFDs H1 2016 →;
  Euribor M1 2020-12 →; SOFR 2021-08 →. **Nothing intraday with history for JPY, AUD, CAD, CHF, NZD, NOK, SEK rates**
  (from Nov 2026 only).
- Daily G10 2y/10y yields (CA/AU 2013 →, EA, JP, UK, CH partly); BoE OIS 2009 →.
- Calendar with actual and consensus 2007 → (seam at 2026-07-02); surprise backfill 2007 → 2025-04.
- COT/TFF weekly 2006 →; CVOL FX IV 2016 → 2026-08; VIX, MOVE, ES/NQ/CL/GC M1 2014 →.

## Reference system: Jordan's Macro Bot (owner, 2026-12-01)

- Decided the evening before (bot reply 19:37 on 11-30 for Tue 1 Dec), with the score assumed re-checked before entry.
- Two tiers. Tier 1: GBP/USD short, USD/JPY long (borderline). Tier 2: GBP/USD long, USD/JPY long, USD/CAD long,
  EUR/JPY long, GBP/JPY long, EUR/USD short, AUD/USD short. Tier 2 is one consistent currency ranking
  (GBP > USD > EUR/AUD/CAD > JPY), so the output is a currency score turned into pairs where the gap is big enough.
  Tier 1 is USD-first and disagrees on GBP/USD; both sides were held.
- MT5 entries at broker 02:00 (about London midnight if UTC+2, unconfirmed). Earlier positions carried from 11-30 16:11;
  one add at 16:00. So his holds start at the day roll and can span days.
- Consequences: (1) every card tests two entry anchors, the day roll and London 07:00; (2) Q2 (currency strength
  ranking) is how his output is shaped, so it moves up; (3) before building new scores, check whether our morning
  scores reproduce his ranking (card Q0).

**Q0 (dropped by the owner 2026-12-01, see Owner calls). Can our scores reproduce Jordan's ranking? Tool check, not a market finding.**

> For each day we have a Macro Bot list, take each of our per-currency scores as of the evening before (Bias V1/V2
> snapshots, 28-pair strength, surprise index, rate gap) and see which one orders the currencies the way his
> tier-2 list does, and at what gap threshold a pair makes the list. Collect his lists daily as a forward record.

## Design frame

The 07:00 → 20:45 window is not one uniform hold. Both the literature and the educators put the structure *inside* it:

| Leg | London time | What drives it (claimed) |
|---|---|---|
| A. Europe | 07:00 → 13:15 | London open sets direction (C.OG); European currencies weak in home hours (B&R); rates lead (C.OG) |
| B. US data + ECB fix | 13:15 → 16:00 | 13:30 US surprises; USD up into fixes (KMW); overlap prints the range |
| C. After the fix | 16:00 → 20:45 | USD down after the fix (KMW); USD weak in its home hours (B&R); carry earned (KMW) |

The system is a **base layer** (structural, time-of-day plus carry, needing no forecast) with **macro layers on top**
(rates, surprise, risk regime, strength), each removable with its own switch and score. An **abstain** rule sits over
both. Every layer is scored per leg and for the whole window.

## Hold time (owner question 2026-12-01)

Each layer's mechanism has its own natural horizon: time-of-day and fix flows are hours; a surprise jump is minutes
and its order-flow follow-through is hours (C.OG: FOMC trends set on days 3–5); risk-off runs hours to days; rates
spread lead is hours to 2 days in volatile markets, 1–2 weeks trending, 2–4 weeks ranging (C.OG); positioning is days
to weeks; carry and policy divergence are weeks to months. Max holds until the bias flips and is flat by Friday 21:00;
Jordan carries positions across days. So hold time is a swept parameter, not a fixed 20:45 exit: same day 16:00 /
20:45, next day, 3 days, 5 days (flat Friday), and "until the score flips". Step 0 records multi-day outcomes too.

Entry anchors to compare: 22:00 London (the daily close / rollover, score final), 00:00 London (after the rollover
spread spike, where Jordan's entries appear to sit), 07:00 London. Step 0 also measures the spread by minute around
the 22:00 rollover and adds overnight swap to the cost of any hold that crosses it.

## Step 0: one clean dataset (a build, not a study)

Per day 2016 → 2026-08-20, per currency (8, from one 28-pair WLS strength split, replacing the four definitions for
research): strength path on M1, return per leg and for the whole window in σ, with bid/ask cost at the actual minute.
Join point-in-time inputs at each decision time: US 2y futures, Bund/Gilt CFD, Euribor, daily G10 2y at the prior close,
calendar surprises, VIX/ES, COT (lagged), carry (policy-rate gap). This is a tool check, not a market finding.

## Cards, in rank order

### Q1. Where does the day's move live, by currency and by leg? — score 13/15

> Using the Step 0 panel, map each currency's mean return and distribution in legs A, B and C and in the whole window.
> Read the home-hours pattern and the fix W-shape on our 2016–2026 data, split by month-end, FOMC day and US data day,
> against a shifted-clock placebo.

- Builds the **base layer** and replicates B&R / KMW out of their samples (post-2013 / post-2015 fix reform).
- If yes: a no-forecast structural book (e.g. short EUR/GBP/CHF leg A, short USD leg C) is the benchmark every macro
  layer must beat. If no: the base layer is flat and macro layers are scored against drift.
- Falsifier: leg means sit inside the shifted-clock placebo spread for every currency.

### Q2. Does the 2y spread lead the currency through the session? — score 12/15

> At 07:00, take the change in the 2y spread since the prior NY close and the currency's own move over the same span.
> Where they disagree, hold in the spread's direction to 13:15, 16:00 and 20:45. Sweep the gap size against its own
> 12-month distribution, separating a true lead from a same-bar co-move, against a shifted-date placebo.

- C.OG's central claim. Testable with history for USD, EUR and GBP (ZT, Euribor, Bund/Gilt CFD); for JPY, AUD, CAD and
  CHF only with daily 2y at the prior close; NZD, NOK, SEK parked.
- Condition: risk regime (C.OG says the link compresses or inverts in risk-off); vol regime (lead time shortens).
- Falsifier: no lead beyond the same-bar co-move at any horizon.

### Q3. After the 13:30 US release: follow, wait, or fade? — score 12/15

> On tier-1 US days, take the surprise sign and the 2y's move in the release window. Compare three rules from the
> educators to 16:00 and 20:45: follow at +15 min (Max), follow only if other markets confirm (C.OG), fade when the
> move was against positioning or as expected (C.OG). Pool the USD basket. Read the drift by surprise size.

- The literature says the jump is instant, and that order flow may carry it for hours. This settles which rule
  holds, if any, net of the 16:00 fix effect from Q1.
- Falsifier: no rule's 20:45 return beats the same-time random-sign placebo.

### Q4. Risk-off switch: does stress override the macro read for the day? — score 11/15

> On mornings where three or more stress flags are on (VIX, HY OAS, JPY/CHF strength, overnight equity futures
> drop), compare long JPY/CHF against AUD/NZD to the rates-led side from Q2, over the session.

- C.OG's "risk sentiment overrides"; Ranaldo & Söderlind show the co-move. Tests whether it *leads* within the day.
- Falsifier: the switch side does no better than the Q2 side on stress mornings.

### Q5. Daytime carry as a layer — score 10/15

> Hold long the top two and short the bottom two by policy-rate gap only from 07:00 to 20:45 (never overnight).
> Compare with the 24-hour carry return and with the same basket held overnight only.

- KMW's strongest result, out of their sample. Cheap to run on the Step 0 panel.

### Q6. Abstain and combine — score 10/15 (run last)

> Combine whatever survives Q1–Q5 as layers on the base. Add stand-aside rules from the educators: flat before tier-1
> US data until 13:45, skip when layers disagree, skip once more than 2.5× the Asia range has printed by 12:00. Does
> return per trade rise enough to pay for the skipped days?

## Parked

- Non-US intraday rates for JPY, AUD, CAD, CHF, NZD, NOK, SEK: history only from Nov 2026. Forward record only.
- Intraday positioning: none available (OANDA books withdrawn). COT used only as a weekly condition.
- Dashboard fixes (one strength definition, V1 rate differential, NZD proxy): side-by-side layers, never edits to
  live calculations, and only if a study needs them.

## Owner calls

- 2026-12-01: Jordan won't share his inputs and the owner doesn't want him to. Q0 is dropped. We build our own engine,
  fully backtestable, with Jordan's output shape (currency ranking → pairs past a gap threshold, decided the evening
  before, re-checked at entry) kept as a design option only.

- 2026-12-01: owner asked to set aside prior verdicts and rebuild from a full review. This agenda is that rebuild.

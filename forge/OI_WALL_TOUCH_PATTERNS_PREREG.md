# oi-wall-touch-patterns — does a gold OI line's touch hold or break depending on its days to expiry, the session, the touch number, the line type and the regime?

**Pre-registered 2026-12-10, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `oi-wall-touch-patterns-a` (main effects), `oi-wall-touch-patterns-b` (pattern search) |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `oi-wall-touch-patterns` |
| Data | Databento OG monthlies (gold options), OI two business days before the session (T-2), sessions 2022-11-08 → 2026-04-16 (all of the Databento file; it ends before the 2026-08-21 lockbox line). Price: OANDA XAU_USD M1 mid. Window 00:00–22:00 London |
| Seed | `20261210` |
| Uncertainty | bootstrap clustered by session date, B = 2000 (as `oi-profile-gold-history`) |
| Scripts / outputs | `scripts/oi-wall-touch-patterns/` → `analysis/output/oi-wall-touch-patterns/` |
| Harness | own scripts: copies of `scripts/oi-profile-gold-history/` (prep.py, events.py) with the changes listed in §3, the unchanged `build.mjs`, and a new `score.py` |

## 1. Claim

The owner's question (2026-12-10): track each OI line over different days to expiry and different times of day, and
find patterns such as "the GEX flip's third touch in the afternoon fades 67% of the time".

Two families:

- **A, main effects.** Does a line's hold rate on a touch, compared with placebo lines, depend on (a) the days to the front
  gold option expiry, (b) the session the touch happens in, (c) the touch number that day, (d) the line type, or (e) the
  gamma regime?
- **B, pattern search.** Is there any combination of those five (for example GEX flip × 3rd touch × New York) whose
  lines hold, or break, clearly more than the same combination on placebo lines?

## 2. Why this is not already settled

Nearest banked work:

- `oi-profile-gold-history-g1..g4`. On the same gold data, first touches held like placebo (−1.0pp). G2 split by line
  type, null. The gamma peak leaned toward breaking (−8pp, NULL against a positive bar). A 3rd touch after held → broke
  was UNDERPOWERED (n 45).
- That study scored 07:00–22:00 only, never split by days to expiry or by session, never scored the GEX flip, and pooled touch numbers
  only through the held/broke path.
- `oi-level-read`, exploratory on the 66-day capture: hour and touch path gave no edge in a state model.
- `oi-wall-building-forward`, NULL on 2026-12-10. In that sample the capture's DTE × hour splits flipped sign between
  periods. Only the PIN/BREAKOUT split by DTE kept its sign.
- `oi-profile-lines-s2`: PIN vs BREAKOUT was null against an 8pp bar.

This study is new because it uses days to expiry, session (with Asia) and the GEX flip, on 3½ years, as a planned grid
with a correction for the number of cells. It does not re-run G1–G4: those numbers stand.

## 3. Definitions

**Sessions and lines.**
- One profile per London business day S, built from T-2 OI through the unchanged live path: `buildOIEntry` →
  hedging map → `buildOiProfile`, strongest book, ±3σ window.
- The profile is built at **00:00 London**, from the spot at 00:00 London, rather than at 07:00. This is the only change in
  `prep.py`, made so that Asia touches use lines that were known at the time.
- σ (U) is the EWMA(0.94) daily σ through S−1, unchanged.

**Lines scored.** Call wall, put wall, gamma peak and GEX flip.
- The GEX flip is the profile's `gex_flip`, or `zero_gamma` when that is present, from `otherTypes`, as the live
  chart draws it. It is added to the line list in `events.py`; this is the only change there apart from the seed and the DTE column.
- Max pain is scanned and reported but not gated: it has too few touches.
- Lines within 0.05U of each other are one site, with all their types (unchanged).

**Touch, race, placebo.** Unchanged from `oi-profile-lines` / `oi-profile-gold-history`:
- Arm 0.25U away on a close. A touch is the first bar that reaches the line.
- **Held** means price goes 0.25U back before it goes 0.25U through. The hold rate is back / (back + through).
- Placebos: the same site moved ±0.25U and ±0.5U, dropped if within 0.1U of any real line.
- E = real hold rate − placebo hold rate in the same cell, with the cell defined the same way on the placebo touches.

**Factors.** Every one is known at the moment of the touch, without lookahead.

| Factor | Levels |
|---|---|
| D: days to expiry | calendar days from S to the nearest live OG expiry: **0–5**, **6–15**, **16+** |
| S: session of the touch (London time) | **Asia** 00:00–06:00, **London** 06:00–13:30, **New York** 13:30–22:00 |
| T: touch number of that line that day | **1**, **2**, **3+** |
| L: line type | **call wall**, **put wall**, **gamma peak**, **GEX flip**. A merged site counts in every type it holds |
| R: regime | **PIN** / **BREAKOUT**, the profile's net-GEX sign (as in `oi-profile-gold-history`) |

## 4. Hypotheses, gate and mirror

**Family A** has 15 cells: 3 D + 3 S + 3 T + 4 L + 2 R. Each cell pools every touch in its level. A cell passes if **all** of
these hold:
1. |E| ≥ 5pp.
2. The 95% CI excludes 0.
3. Both date halves have the same sign as E.
4. It passes BH q = 0.10 across the 15 cells.

The test is two-sided: a line that breaks more than placebo is as useful as one that holds more.

**Family B** is every cell of every crossing of 2 to 5 factors that has at least 60 resolved real touches. A cell passes if
**all** of these hold:
1. |E| ≥ 8pp.
2. The 95% CI excludes 0.
3. Both date halves have the same sign and are each at least 4pp.
4. It passes BH q = 0.10 across every eligible cell in family B. The count of eligible cells is reported.

A passing cell is reported in the owner's form, for example "gamma peak, 3rd+ touch, New York: held X% vs placebo Y%,
n N". Raw hold rates are shown for every cell. A cell is never judged against 50%: the placebo is the benchmark.

**THE MIRROR.** The whole family B search is run again with the +0.25U placebo copies standing in as "real" lines,
against the other placebo copies. The expected count of passing mirror cells is 0. If the mirror passes as many cells as the real
lines do, the real passes are treated as artefacts, and every family B pass is demoted to CONTEXT.

**Verdicts.**
- A or B cell: VALIDATED if it passes.
- Family A cell: NULL if its CI sits inside ±5pp, otherwise UNDERPOWERED.
- Family B overall: VALIDATED if at least 1 cell passes and the mirror passes none. NULL if no cell passes, and fewer
  than 5% of eligible cells reach a nominal p < 0.05. Otherwise UNDERPOWERED.

## 5. Power

Counts come from the touch detector run without outcomes. Filled in before outcomes, in A1 below.

## 6. Multiplicity

- BH q = 0.10 within each family.
- Family B is large by design: it is the owner's pattern search. BH, the halves rule and the mirror are what make a pass
  believable.
- There are no other variants. A T-1 OI run and ±0.5U-only placebos are reported, not gated.

## 7. What it does NOT test

- No trade, entry, stop or cost: this scores how a line reacts, not P&L.
- Gold only. The 66-day capture with weekly expiries is too short for this grid.
- Days to expiry is measured to the front monthly gold expiry. The lines are built from the whole book, not split by
  expiry.
- Weekly options are about 2% of gold OI, so DTE 0–5 here means "near a monthly expiry".

## 8. What each verdict changes

- **A family A cell passes:** that factor becomes a strength or weakness tag on gold OI lines on OI Lab 2 / S/R zones, with
  its rate. It is a candidate for a forward check on the IBKR intraday capture and on other markets.
- **A family B cell passes:** it is shown as a named pattern with its rate and n, labelled "historical, gold". A forward
  check goes on the research board.
- **Nothing passes:** OI line reactions on gold do not depend on DTE, session or touch number at a size we can detect.
  The S/R reads stay 50/50, and the per-cell rates are published as CONTEXT so the owner can see them.

## Amendments

### A1 — 2026-12-10 — PRE-RESULTS
**Power (§5), from the detector run without outcomes.** No outcome had been computed.
- The build check passed 20 of 20. Sessions with touches: 853. Real touches: 2,447. Placebo touches: 8,578.
- Family A real touch counts (before resolution):

  | Factor | Counts |
  |---|---|
  | DTE | 0-5: 641, 6-15: 814, 16+: 992 |
  | Session | Asia 395, London 724, New York 1,328 |
  | Touch | 1st: 1,104, 2nd: 635, 3rd+: 708 |
  | Regime | PIN 1,882, BREAKOUT 565 |
  | Line | call wall 1,184, put wall 954, gamma peak 627, GEX flip 216 |

- MDE at 80% power, two-sided 5%, date-clustered (design effect about 1.4 on the variance):
  - n 1,000: about 6pp.
  - n 400: about 9pp.
  - n 216 (GEX flip): about 13pp.
  - So the 5pp family A bar is reachable only by the larger cells. GEX flip, Asia and BREAKOUT can come out UNDERPOWERED rather than NULL.
- Family B: 325 cells reach 60 real touches before resolution. MDE at n 60 is about 22pp, at n 150 about 14pp.
  - Only large patterns can pass. A "67% vs 50%" pattern on 60 touches would not.
  - This is stated now, so a family B with no pass is read as "no large pattern", not "no pattern".

**Dropped:** the T-1 OI sensitivity (§6). It needs a second 00:00 build. ±0.5U-only placebos for family A stay reported.

## RESULTS

Scored 2026-12-10: `analysis/output/oi-wall-touch-patterns/RESULTS.md`. Family A UNDERPOWERED (0/15 pass; DTE, London/NY, regime, call/put wall NULL; Asia +7.2pp and GEX flip +8.2pp leads). Family B UNDERPOWERED (0/308 pass, mirror 0/294).

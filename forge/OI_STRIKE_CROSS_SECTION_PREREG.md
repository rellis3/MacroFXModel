# oi-strike-cross-section — does the reaction at an option strike grow with its size, and does expiry or regime change that?

**Pre-registered 2026-12-15, before any outcome at a real strike was computed.**

| | |
|---|---|
| ID / ledger ids | own captures: `oi-strike-cross-section-q1`, `-q2`, `-q3`; long history: `oi-strike-cross-section-hist-q1`, `-hist-q2`, `-hist-q3` |
| Branch | `research/oi-strike-cross-section` |
| Register row | `plans/RESEARCH_REGISTER.md` → `oi-strike-cross-section` |
| Data | **Own:** nightly CME captures 2026-08-21 → 2026-12-14, 81 dates, 859 market-days, EURUSD GBPUSD USDJPY AUDUSD USDCAD USDCHF GOLD NQ US30 SPX500 US2000, all expiries including weeklies. **History:** Databento CME, 2020-09 → 2026-08-21, EURUSD GBPUSD AUDUSD USDCAD USDCHF USDJPY GOLD NQ SPX500, monthly/quarterly expiries only. Prices: OANDA M1 mid bars |
| Seed | `20261215` |
| Uncertainty | cluster bootstrap by date and, separately, by ISO week, B = 2000; both must exclude zero for a pass |
| Scripts / outputs | `scripts/oi-strike-cross-section/` → `analysis/output/oi-strike-cross-section/` |
| Harness | own script: a strike-level cross-section does not fit `runStudy` |

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12): own captures only exist from 2026-08-21 on, so this half scores dates past the lockbox cut on purpose; the history half stops at the cut

## 1. The claim

Owner, 2026-12-14: "its all about touch and move in different regimes ... not all walls will be good and not all dte will be good so a
cross sectional analysis to find the trend". Underneath: dealers hedge more around big strikes, so price should react more there, more for
the expiries with the most gamma, and in opposite ways when dealers are long gamma (PIN) and short gamma (BREAKOUT).

## 2. Why it is not already settled

Nearest entries: `oi-profile-lines-s1..s4`, `oi-profile-gold-history-g1..g4`, `wall-placebo`, `wall-dte-style-h1..h3`,
`level-local-gamma*`. All compare **labelled** lines (the top one or two walls, gamma peak, flips) with **shifted** lines: the average wall is
no better than a nearby price. None asks whether the reaction **rises with size** across every listed strike. The exploratory `oi-level-map`
cut strength and DTE on about 35 captures over about 330 cells and is a source of hunches, not evidence. How far price moves after a touch has
only ever been described, never scored. The gamma peak on PIN days stays with its own forward test (`oi-gamma-peak-pin`) and is not scored here.

These own-capture dates have been looked at before with other questions, so a pass is "in sample" and needs a forward record.

## 3. Definitions

- **Session.** Own: from the capture time (before 12:00 London, same day, weekday) to 22:00 London. History: 00:00 to 22:00 London.
- **U**, the day's sigma in price. Own: the vol forecast computed the evening before. History: 20-session SD of New York-close returns ending before the session.
- **Strike price** in spot terms, each expiry shifted by **its own** futures month's basis (own: matrix header prices; history: put-call parity per
  expiry). Earlier studies used the front month for all, which puts a deferred quarterly strike up to a sigma out of place.
- **Book known when.** Own: the capture itself. History: CME date D is public on the next CME date, so a session uses the book two CME dates back.
- **Cell.** Strikes within ±2U of the session's first price are grouped in 0.25U cells. The cell's line is its largest strike. A session needs at least 4 cells.
- **Size** = sum over expiries (up to 120 DTE; own: all listed) of OI / (IV × sqrt(T)), T floored at a quarter day. This is the gamma the strike has **when
  price is at it**, so it carries no distance-from-spot effect by construction. History uses the 20-session SD for IV.
- **r** = percentile rank of size among that session's cells, 0 (smallest) to 1 (largest). `r_near` uses 0-7 DTE only, `r_far` 8+ DTE only.
- **Regime.** Own: the OI Profile's PIN / BREAKOUT at capture. History: sign of net gamma at the open (calls plus, puts minus): plus = PIN.
- **Touch.** First touch of the line in the session, lines at least 0.25U from the first price. Touch = the M1 high/low reaches it.
- **hold** = 1 if price goes 0.25U back before 0.25U through, 0 if through first. The touch bar itself can only count as "through". Unresolved and both-in-one-bar
  are dropped from hold and counted.
- **move** = log of (furthest back + furthest through in the 60 minutes after the touch, in U) over the market's mean 60-minute range at that London hour.
  Needs a full 60 minutes before 22:00.
- **Highs and lows** come straight from OANDA M1 mid bars; no bar is filled.

Regression: outcome on r plus side, distance band (4) and market. The coefficient on r is the difference between the session's largest and smallest strike.

## 4. Hypotheses

| # | Scored quantity | Expectation |
|---|---|---|
| Q1 | coefficient on r, for hold and for move | two-sided. Mechanism says bigger strikes react more; earlier wall tests say about zero |
| Q2 | coefficient on r_near minus coefficient on r_far, hold and move | two-sided. Mechanism says near matters more |
| Q3 | coefficient on r on PIN days minus BREAKOUT days, hold and move | hold positive, move negative if the dealer story is right; tested two-sided |

**THE GATE (every one must hold for VALIDATED):**
1. size: at least 0.10 in absolute value. For hold that is 10 points from smallest to largest strike, so the largest sit about 5 points above average, roughly 0.10R
   gross on a 0.25U race, which is about what spread and slippage cost. For move it is about 10%.
2. the 95% interval excludes zero clustered by date **and** by week;
3. Holm p < 0.05 over the six cells of that data set;
4. same sign in both halves of the dates;
5. same sign in at least two thirds of the markets with enough touches (40);
6. outside the middle 95% of 500 runs with strike sizes shuffled within each session;
7. same sign and at least half the size once round-number strikes are controlled for (big strikes sit on round numbers: correlation 0.42).

**THE MIRROR / PLACEBO:** the other-day path in §5 (same strikes, another day's price) and the size shuffle in gate 6.

**Verdicts.** VALIDATED: all gates. NULL: both intervals sit inside ±0.10 and MDE ≤ 0.10. Otherwise UNDERPOWERED. A question's verdict is the better supported of
its two outcomes only if that one is VALIDATED; if both are NULL it is NULL; otherwise UNDERPOWERED, with each outcome reported.

## 5. Power

From null draws only: each market-day's real strikes are run against **another day's** price path, so the numbers read no real outcome. MDE = 2.8 × the larger of
the spread of the draws and the bootstrap SE.

| Cell | Own: touches | Own: mean of null draws | Own: MDE | Own | History: touches | History: mean of null draws | History: MDE | History |
|---|---|---|---|---|---|---|---|---|
| Q1-hold | 2,075 | -0.001 | 0.101 | UNDERPOWERED by design | 30,970 | -0.000 | 0.025 | POWERED |
| Q1-move | 2,144 | -0.005 | 0.107 | UNDERPOWERED by design | 32,061 | +0.002 | 0.023 | POWERED |
| Q2-hold | 1,943 | +0.017 | 0.171 | UNDERPOWERED by design | 6,055 | -0.011 | 0.092 | POWERED |
| Q2-move | 2,009 | +0.011 | 0.175 | UNDERPOWERED by design | 6,268 | +0.001 | 0.083 | POWERED |
| Q3-hold | 2,075 | -0.004 | 0.201 | UNDERPOWERED by design | 30,970 | +0.009 | 0.055 | POWERED |
| Q3-move | 2,144 | +0.006 | 0.171 | UNDERPOWERED by design | 32,061 | +0.006 | 0.056 | POWERED |

Positive control: a planted 0.10 hold effect is read back as 0.098 (own) and 0.098 (history).

Read plainly: the history can find or rule out the bar on all six cells. Our own captures sit right at the bar on Q1 and can only find very large effects (17 to 20 points) on Q2 and Q3, so an empty result there is UNDERPOWERED, never NULL. They are scored anyway because they are the only data with weeklies on indices.

## 6. Multiplicity

Six scored cells per data set (3 questions × 2 outcomes), Holm within each. The owner was told "three questions"; splitting hold and move doubles the count, and the correction
pays for it. Everything else is the descriptive map: thirds of size by regime, market group, expiry mix, call/put mix, OI change, distance, and regime × expiry.
Slices get BH at q = 0.10 and carry no verdict. One design was tried; no variants.

## 7. What this does NOT test

Direction of the day, entries, stops, costs or a system. Whether price is drawn to strikes (`oi-gold-magnet`). Which expiry is best on indices over years: the history has no weeklies.
A pass does not say dealers caused it.

## 8. What each verdict changes

- **Pass** → ledger entry, forward record from the next capture, and only then a strike score on the OI pages.
- **Null** → ledger entry: pages may not say bigger strikes hold better or move price more.
- **Underpowered** → kept open with the number of capture days needed, re-read when reached. No page change.

## Amendments

None.

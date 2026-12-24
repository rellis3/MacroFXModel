# swing-retrace-m1: with 1-minute wicks, do pullbacks react at fib depths, does the state of the move change the odds, and do the engine's clustered fib levels mark turns or bounces?

**Pre-registered 2026-12-23, before any outcome was computed.** Only coin-toss paths (every minute's direction randomised) and
shifted placebo levels were read for §5.

| | |
|---|---|
| ID / ledger ids | `swing-retrace-m1-wick` (Q1, Q2), `swing-retrace-m1-state` (Q3), `swing-retrace-m1-cluster` (Q4, Q5) |
| Branch | `main` (laptop); this prereg is pushed to `research/swing-retrace-m1` first so its date is on GitHub without a deploy |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-retrace-m1` |
| Data | 34 markets (27 FX pairs, GOLD, NQ, SPX500, US30, DE30, UK100, US2000). OANDA 1-minute mid candles from the laptop bid/ask store `data/m1_bidask`, 2016-10-21 → 2026-12-22 (the last complete London session). Past 2026-08-21 on purpose, see §7b |
| Seed | `20261223` |
| Uncertainty | calendar-month cluster bootstrap shared by all markets, B = 2000; 40 coin-toss draws (A); 40 shifted-level draws (B). The larger SD is used |
| Scripts / outputs | `scripts/swing-retrace-m1/` → `analysis/output/swing-retrace-m1/` |
| Harness | own scripts: the unit is a pullback episode / a level touch, which `runStudy.mjs` does not handle |

## Run brief (plain English)

- **What we test.** The earlier study (`swing-retrace-map`, 15-minute closes) could not see a wick that tags a fib and snaps back, and it tested
  fibs from one swing. The engine does something different: it only marks prices where fibs from two or more different swings agree. This run
  tests both, on 1-minute highs and lows.
- **Why it matters.** It decides whether fib levels may count as a confluence in the engines, the desk terminal and Helix Live.
- **What changed since the last run.** 1-minute highs and lows instead of 15-minute closes; 34 markets instead of 11; ten years to yesterday;
  a smaller swing size (half a day's move); the engine's own clustered levels, built by the production function.
- **The rule, written down first.** §4. A fib has to beat the depths a few points either side of it, and beat a coin-toss copy of the market.
  A clustered level has to beat the same level shifted a random distance.
- **What each outcome leads to.** §8.
- **One concept.** A level "working" has to mean more than "price turned near it": price turns somewhere all the time. The test is whether it
  turns there more often than at a made-up level nearby.

## 1. The claim

Owner, 2026-12-23: fib retracements as a confluence for the engines, desk terminal and Helix Live. Three forms are tested.
(a) A pullback inside a swing turns at, or bounces from, a fib depth, at wick precision. (b) At a given depth, the state of the move changes the
odds of a new extreme before a full retrace. (c) The engine's thesis, in the words of `js/levelSources.js`: "price reacts where fib projections
from several different swing pairs agree ... The confluence count is the signal."

## 2. Why it is not already settled

- `swing-retrace-map-fib` / `-state` (null, 2026-12-23): 15-minute closes, 11 markets, single-swing depths. Its results file lists "wick
  reactions untested" and "reopen with 1-minute highs and lows" as the reopen reason. This is that reopening: new data resolution, 34 markets.
- `level-p2-identity` (null) scored whether a level's family changes the chance of REACHING it; its results say "Reaction after a touch was
  not studied". `level-p2-race` (null) pooled families. `swing-fib`, `confluence-levels-*`: fibs only where they sat on a vol line.
- `reversal-zones-*` (null): 1-minute touches against shifted placebos, but for ladder lines on three markets.
- Evidence check 2026-12-23: the clustered `swing_fib` / `fib15` levels have never been scored for turns or bounces on their own.

Method lessons applied (`education/RESEARCH_METHOD_LESSONS.md`): 1 positive control before the real run (planted effects, §5); 5 linear
baseline first (the state model is a logistic over a fixed random-walk offset, reported beside depth alone); 25 the full ladder across depths is
shown, not only fib-minus-neighbour. From `stats-defaults.md`: placebos are many draws and gated on a percentile; the disaggregation cells are
centred on the control from the start (the fault found in `swing-retrace-map` Amendment A1).

## 3. Definitions, fixed in advance

**Bars.** OANDA 1-minute mid candles. Highs and lows are each candle's own; nothing is carried or filled. σ = sd of the last 20 completed 17:00
New York day returns from days before the bar's day (days with under 60 minutes, and weekend stubs, are not days).

**Part A: swings and pullbacks** (`lib.py`)
- **Leg A→B**: zigzag on highs and lows; reversal at θ × σ × price. Scales θ = 0.5, 1, 2, 4.
- **Episode**: opens at every new extreme B of a confirmed leg; ends when a high/low passes B (**resumed**) or A (**full retrace**). Depth = share
  of |B−A| given back, linear price, at the deepest wick. Episodes whose deepest wick is under 10% are counted, not stored.
- **Inside a minute** the order of high and low is unknown, so: the minute that makes B does not show its own pullback; the minute that passes B
  does not add its adverse wick to the pullback; a touch can only be credited with a bounce from the next minute on, while 10 points deeper inside
  the touch minute scores as through; both barriers in one minute = 0.5; a minute that passes both A and B is counted and dropped.
- **Q1 turn**: pullbacks whose deepest wick is within ±1.5 points of a fib (23.6, 38.2, 50, 61.8, 78.6, 88.6) ÷ the number expected from the
  turning rate in the windows 2 to 5 points either side. 1 = the fib is like its neighbours.
- **Q2 bounce**: after the first wick touch of a depth, P(10 points back before 10 deeper), fib minus the mean at −4, −3, +3, +4 points.
- **Q3 state**: at the first wick touch of 20, 30 … 90% depth, a logistic model of "new extreme before full retrace" with the random-walk answer
  (1 − depth) as a fixed offset. Inputs, all from bars before the touch minute: leg size, leg speed, pullback time ÷ leg time, 60-minute momentum
  into the level, pullback speed, 20-day trend with the leg, 5d/60d vol, session; each allowed to vary with depth. Ridge 20, not tuned. Fitted
  on pullbacks that start and finish before 2023; scored 2023-01 → 2026-12. Benchmark: (1 − depth) plus a drift term per asset class and leg direction.
- **Chance control**: the same pipeline on a copy in which every minute keeps its size and shape but its direction is a coin toss (a down flip
  mirrors the candle), the same toss for every market at a timestamp. 40 draws.
- **All-depth scan** (control on real prices): the Q1 statistic at every half point from 20 to 93; the fibs are read against the centres more
  than 3 points from any fib.

**Part B: the engine's clustered levels** (`levels.mjs`, `clusters.py`)
- **Levels**: production `swingFibLevels`, called as `scripts/levels/build_registry.mjs` calls it. `swing_fib`: the last 80 NY-close daily bars
  before 00:00 London, lookback 60 days, strength 3, top 6, cluster 8 pips. `fib15`: 15-minute bars of the previous 6 calendar days, strength 3,
  cluster 8 pips. **Production set = clusters of 2 or more distinct swing pairs.** The function is called with `minConfluence 1` only so that each
  cluster's count is kept; the clusters themselves are identical. Fixed at 00:00 London; session = 00:00–22:00 London, weekdays, ≥ 600 minutes.
- **Q4 turn**: of all swing highs and lows formed in the session (zigzag pivots at θ = 0.5), the share within 0.03σ of a production level, divided
  by the same share for the levels shifted.
- **Q5 bounce**: for each production level between 0.10σ and 1.5σ from the session open, the first wick touch; then 0.10σ back before 0.10σ
  through (same in-minute rules as Part A; unresolved at 22:00 counted and dropped). Real minus shifted.
- **Placebo**: every level of the session shifted by one random distance, 0.15 to 0.5σ either way; 40 draws; the shifted level must meet the
  same distance rule.

## 4. Hypotheses

No expectation is stated for any cell.

| # | Question | Pass bar |
|---|---|---|
| Q1 | Do pullbacks turn at fibs (deepest wick) more than at neighbouring depths? | the ratio a 1% extra chance of turning at each fib produces (§5) |
| Q2 | After a wick touch, does price bounce from a fib more than from neighbouring depths? | +2 points |
| Q3 | Does the state of the move improve the odds over depth alone? | Brier skill ≥ 1% over depth + drift |
| Q4 | Do swing highs/lows sit on the engine's clustered fib levels more than on shifted levels? | ratio ≥ 1.10 |
| Q5 | Does a first touch of a clustered fib level bounce more than a shifted level? | +2 points |

**THE GATE**, per cell; all must hold and each is printed: Holm p < 0.05 over the 16 scored cells; above the control mean (coin-toss for
Q1–Q3; shifted levels for Q4–Q5, and above 95% of the individual shift draws); at or above the bar; both halves above the control mean (Q1, Q2,
Q4, Q5: split at 2021-12-01; Q3: the scored window split at 2025-01-01). Fails with the 95% interval below the bar and MDE ≤ bar = `NULL`;
otherwise `UNDERPOWERED`.
**THE MIRROR**: up and down legs are measured symmetrically; up minus down is a state cell. Levels above and below the open are pooled.

## 5. Power (coin-toss paths and shifted levels only)

MDE = 3.8 × SD (80% power at the Holm 16-cell level).

| Cell | Planned n | SD | MDE | Pass bar | Verdict |
|---|---|---|---|---|---|
| Q1 turn, θ 0.5 / 1 / 2 / 4 | ~1.86M / 541k / 147k / 38k pullbacks | 0.002 / 0.004 / 0.010 / 0.022 | 0.01 / 0.02 / 0.04 / 0.08 | ratio 1.12 / 1.11 / 1.11 / 1.11 | POWERED |
| Q2 bounce, θ 0.5 / 1 / 2 / 4 | those reaching each fib | 0.02 / 0.05 / 0.10 / 0.18 points | 0.1 / 0.2 / 0.4 / 0.7 points | +2 points | POWERED |
| Q3 state, θ 0.5 / 1 / 2 / 4 | decision rows from 2023 | 0.01 / 0.02 / 0.05 / 0.23% | 0.04 / 0.1 / 0.2 / 0.9% | 1% | POWERED (θ 4 only just) |
| Q4 cluster turn, swing_fib / fib15 | ~390,000 swing points | 0.0075 / 0.0083 | 0.03 / 0.03 | ratio 1.10 | POWERED |
| Q5 cluster bounce, swing_fib / fib15 | ~104,000 / 65,000 touches | 0.16 / 0.16 points | 0.6 / 0.6 points | +2 points | POWERED |

Control means: turn 0.99 at every size; bounce gap 0.0 points; skill +0.02 / −0.01 / −0.05 / −0.13%.
**Planted signals.** Q1: a 1% extra chance of turning at each fib reads 1.12 / 1.11 / 1.11 / 1.11 (the bar); 2% reads 1.25 / 1.23 / 1.23 / 1.23. Q3 (exact
pipeline, 8 markets): a state effect of about 5 points per sd at even odds reads +0.4 to +0.6% skill, 10 points +1.7 to +2.0%; so the 1% bar is
roughly 7 points per sd. The engine agrees with a brute-force version on 3,103 episodes and passes a changed-future test (`check.py`). The
clustered levels match the existing production-function registry (99.6 to 100% of daily levels on two markets; 90% of EURUSD 15-minute ones, a separate download of the bars).

If the real month-bootstrap SD is larger than the control's, the MDE is restated from it in RESULTS.md and rules the verdict word.

## 6. Multiplicity

- **Scored: 16 cells** (Q1, Q2, Q3 × 4 swing sizes; Q4, Q5 × `swing_fib`, `fib15`), Holm 0.05.
- **Disaggregation, never a pass**, Benjamini–Hochberg q = 0.10 with the same sign in both halves:
  - 36 state cells (9 states × 4 sizes), each centred on the coin-toss draws. Also the registered decomposition of a Q3 null.
  - cluster count (1 = not in production, 2, 3–5, 6+) for Q4 and Q5, each against its own shifted levels. Also the decomposition of a Q4/Q5 null:
    it asks whether "the count is the signal".
- Descriptive only: per-fib rows, the all-depth scan, the depth map against chance, per-asset-class rows, a 0.06σ tolerance and a 0.25σ barrier,
  θ = 1 pivots, how much of a day's range sits near a level.

## 7. What this does NOT test

A trade, an entry, a stop or anything after costs (mid prices; no spread). Fib extensions. Fibs stacked with other level families (that is the
range-line bot's confluence gate, whose own backtest is unbanked). Wicks shorter than a minute. Cause. The live producer's level set differs
slightly from the research build (London-day daily bars and the last 5 sessions, against NY-close bars and 6 calendar days here).

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12-02, repeated 2026-12-03 "never cap analysis at Aug again"): descriptive analysis for an information layer, run to the end of the data; no trading system is configured from it.

## 8. What each verdict changes

- **Q1/Q2 pass** → a fib depth may be shown as a confluence, with its measured size. **Null** → single-swing fib depths are not scored as a
  confluence, wicks included; the question is closed until a new mechanism is proposed.
- **Q3 pass** → a retracement gauge with state is proposed for the core, forward-recorded first. **Null** → the gauge may show depth and the
  plain odds only.
- **Q4/Q5 pass** → `swing_fib` / `fib15` keep their place in the confluence count; the NQ cluster spacing still gets fixed. **Null** → proposal
  to the owner to stop counting them (still drawn), with the range-line bot's gate rechecked first. Nothing is removed without the owner's yes.
- **Underpowered** → say what would make it testable, or close as untestable here.

## Amendments

### A1 — 2026-12-24 — POST-HOC (results seen)
Found by the bug audit. The 16 scored cells are unchanged; this only demotes or describes.
- The shifted copies are not a neutral control for Q4: `fib15` levels bunch near the open, and shifting spreads them out. Measured on real levels
  with coin-toss sessions (`cluster_null.py`, 8 draws). The cluster-count cells are now centred on that. Both turn cells that had survived BH no longer do; one bounce cell
  still does (15-minute, a single swing, not used in production: 2.6 points FEWER bounces than shifted copies).
- The cluster-count cells first ran with 10 shift draws, not the registered 40. Rerun with 40.
- The Q3 rule for "finished before 2023" can miss a weekend closure: 15 of about 134,000 training rows on two markets checked. Immaterial, left as is.

### A2 — 2026-12-24 — POST-HOC (results seen): the swing function missed some true extremes
Found while building `swing-pulls.html`, by a separate check of every pull (`pulls.py`). The reversal distance follows σ, which steps once a day. When it shrinks, a leg can be
confirmed late, and it then ended on the confirming minute, not on the true extreme before it. 3,482 of 2,773,675 pulls (0.13%; 1.95% at 4σ) have a wrong A or B for this reason.
A further 11,465 (0.41%) have a high and a low inside one start or end minute, whose order cannot be known. Corrected version: `episodes(..., strict=True)`. All 12 pullback cells
rerun with it (`strict.py`, `strict.json`), against the registered control draws: still NULL, largest change 0.002 (the 2σ turn ratio). Q4/Q5 not rerun: 273 of 423,004 half-σ swing points are affected.
The registered numbers stay as banked. New work uses the corrected version.

## RESULTS

Written to `analysis/output/swing-retrace-m1/RESULTS.md`.

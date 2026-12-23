# swing-retrace-map: how deep does price retrace a swing, do fib depths matter, and does the state of the move change the odds?

**Pre-registered 2026-12-23, before any outcome was computed.** Only sign-flipped (random direction) returns were read for §5.

| | |
|---|---|
| ID / ledger ids | `swing-retrace-map-fib` (Q1, Q2), `swing-retrace-map-state` (Q3) |
| Branch | `claude/wizardly-planck-k5hz53` |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-retrace-map` |
| Data | EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, GOLD, SILVER, NQ, SPX500, DE30; OANDA M15 **closes** (`analysis/output/rates_residual/m15`), 2018-01-01 → 2026-08-21 |
| Seed | `20261223` |
| Uncertainty | calendar-month cluster bootstrap shared by all markets, B = 2000; and 100 sign-flip draws. The larger of the two SDs is used |
| Scripts / outputs | `scripts/swing-retrace-map/` → `analysis/output/swing-retrace-map/` |
| Harness | own script: the unit is a pullback episode, which `runStudy.mjs` does not handle |

## 1. The claim

Owner, 2026-12-23, after reviewing a TradingView "Fibonacci Research Dashboard": not a trading system. Map how price retraces a swing
high/low, scanning fibs, swing, price, time and momentum inside the swing, so that "price is approaching the 38.2 and, given the
move, there is an x% chance of ..." could be a confluence in the engines, the desk terminal or Helix Live.

## 2. Why it is not already settled

- `swing-fib`, `confluence-levels-trade` (null): swing fibs only where they sat on a vol line. `level-p2-identity` (null): does the
  family of a level change its reach. `vol-asia-fib-confluence`, `daily-open-fib-retest` (null): other anchors. None scans every depth.
- `DailyOpenResearch/FINDINGS.md` §5 and `education/jordan_trade_geometry/RESULTS.md` (unbanked): measured only at fib depths or with
  no chance control, so neither can say whether a fib differs from the depth beside it.
- `iep-direction`, `mtf-structure-pullback`, `approach-speed`, `level-p2-race`: momentum, age or approach elsewhere, not leg depth.

## 3. Definitions, fixed in advance

- **σ**: sd of the last 20 completed 17:00 New York day returns, from days before the bar's day.
- **Leg A→B**: zigzag on M15 closes; a leg is confirmed once price is θσ from A. Scales θ = 1, 2, 4 (about intraday, multi-day, multi-week).
- **Episode**: opens at every running extreme B of a confirmed leg; ends when a close passes B (**resumed**) or A (**full retrace**).
  Everything used is known at that bar. Depth = share of |B−A| given back. Episodes open at the data end are counted and dropped.
- **No highs or lows are used.** Wicks are invisible: a wick through a level that closes back does not count as reaching it.
- **Q1 turns**: retracements whose deepest close is within ±1.5pp of a fib (23.6, 38.2, 50, 61.8, 78.6, 88.6), divided by the number
  expected from the turning rate in the 3pp windows either side (−5 to −2, +2 to +5). 1 = the fib is like its neighbours.
- **Q2 bounce**: after the first close at/through a depth, P(10pp back before 10pp deeper), fib minus the mean at −4, −3, +3, +4pp.
- **Q3 state model**: at the first close at/through 20, 30 … 90% depth, logistic model of "resumes before full retrace" with the
  random-walk answer (1 − depth) as a fixed offset. Inputs: leg size, leg speed, pullback time ÷ leg time, last-hour momentum into
  the level, pullback speed, 20-day trend with the leg, 5d/60d vol, session; each allowed to vary with depth. Ridge 20, not tuned.
  Fitted on episodes that start and finish before 2023; scored from 2023-01 on. Benchmark: the random-walk answer plus a drift
  intercept per asset class and leg direction, so index drift is not credited to the state.
- **Chance control**: the same pipeline on returns whose sign is flipped at random, the same flip for every market at a timestamp.
  Volatility, sessions and cross-market size are kept; direction is removed.

## 4. Hypotheses

| # | Question | Expectation | Pass bar |
|---|---|---|---|
| Q1 | Do pullbacks turn at fibs more than at neighbouring depths? | none stated; prior tests nearby are null | ratio ≥ 1.06 / 1.16 / 1.21 at θ 1 / 2 / 4 = what a 2% extra chance of turning at each fib would show |
| Q2 | Does price bounce from a fib more than from neighbouring depths? | none stated | +2pp |
| Q3 | Does the state of the move improve the odds over depth alone? | none stated | Brier skill ≥ 1% over geometry + drift |

**THE GATE**, per cell, all four must hold and each is printed: Holm p < 0.05; above the chance-control mean; at or above the bar; both
halves above the chance mean (Q1/Q2: 2018–22 and 2023–26; Q3: the scored window split at 2024-11-01).
Fails with the 95% interval below the bar = `NULL`; otherwise `UNDERPOWERED`.
**THE MIRROR**: up and down legs are measured symmetrically; up minus down is a reported state cell.

## 5. Power (from the sign-flipped control only)

MDE = 3.6 × SD (80% power at the Holm 9-cell level).

| Cell | Planned n | SD (100 flips) | MDE | Pass bar | Verdict |
|---|---|---|---|---|---|
| Q1 turn, θ1 / θ2 / θ4 | ~130,000 / 71,000 / 37,000 episodes | 0.013 / 0.024 / 0.044 | 0.05 / 0.09 / 0.16 | +0.06 / +0.16 / +0.21 | POWERED |
| Q2 bounce, θ1 / θ2 / θ4 | same episodes, those reaching each fib | 0.09 / 0.17 / 0.37pp | 0.3 / 0.6 / 1.3pp | 2pp | POWERED |
| Q3 skill, θ1 / θ2 | decision rows from 2023 | 0.09% / 0.20% | 0.3% / 0.7% | 1% | POWERED |
| Q3 skill, θ4 | same | 0.45% | 1.6% | 1% | UNDERPOWERED by design |

Control means: turn 0.99 / 0.99 / 0.98; bounce gap 0.0pp; skill +0.2% / −0.1% / −0.4%.
**Planted signals.** Q1: a 2% extra chance of turning at each fib, smeared by half an M15 bar, reads 1.07 / 1.15 / 1.22; 5% reads 1.17 / 1.37 /
1.56. Q3 (exact pipeline): a state effect of about 5pp per sd at even odds gives +0.5% skill, 10pp gives about +2%; so the 1% bar is
roughly 6 to 7pp per sd. The engine was checked against a brute-force version and for lookahead (`check.py`).

If the real month-bootstrap SD is larger than the control's, the MDE is restated from it in RESULTS.md and rules the verdict word.

## 6. Multiplicity

- Scored: 9 cells (3 questions × 3 scales), Holm 0.05.
- Disaggregation, never a pass: 27 state cells (9 states × 3 scales; top minus bottom third, cuts from pre-2023, of resumed minus
  (1 − depth)), Benjamini–Hochberg q = 0.10 and the same sign in both halves. These are also the registered decomposition of a Q3 null.
  Per-fib rows, per-market rows and the depth map are descriptive.

## 7. What this does NOT test

A trade, an entry, a stop or anything after costs. Wick reactions or swings smaller than 1σ (needs 1-minute highs and lows). Fib
extensions. Fibs stacked with other levels. Cause.

## 8. What each verdict changes

- **Q1/Q2 pass** → fib depth may be shown as a confluence, with its measured size. **Null** → a fib depth is not to be scored as a
  confluence; show depth itself.
- **Q3 pass** → a layer-3 "retracement gauge" (depth, odds, state) is proposed for the core, forward-recorded first. **Null** → the gauge
  may show depth and the plain geometric odds only.
- **Underpowered** → re-run on the 1-minute bid/ask store on the laptop (34 markets).
- The descriptive map (how deep, how long) may be shown as context whatever the verdicts.

## Amendments

### A1 — 2026-12-23 — POST-HOC (results seen)
Found by the bug audit and by `state_null.py`. The nine scored cells are unchanged; everything here only demotes or describes.
- The 27 state cells were tested against zero, but "resumed minus (1 − depth)" is not zero under random direction: M15 closes overshoot the
  exits. They are now centred on 40 sign-flip draws with the larger SD (`state_vs_chance.json`). Survivors fall from 5 to 1.
- The depth map is shown beside the sign-flip rate instead of 1 − depth (`map_vs_chance.json`).
- `score.py` first printed `null` for Q3 at θ4; §5 calls that cell underpowered by design, so the code now returns `underpowered`.
- Disclosure: depth is measured in log price, not linear. The audit's linear re-run of Q1 and Q2 moved no cell near its bar.
- Disclosure: 56 of about 120,000 Q3 training rows (θ1 and θ2) resolve just after the split because of weekend gaps; removing them moves skill by < 0.002pp.

## RESULTS

Written to `analysis/output/swing-retrace-map/RESULTS.md`.

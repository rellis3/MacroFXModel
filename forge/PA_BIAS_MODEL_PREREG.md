# pa-bias-model — does a pooled price-action bias add to the drift side, per call and as a book?

**Pre-registered 2026-12-08, before any outcome was computed.** Steps 3-4 of the fresh bias system (owner 2026-12-08).
Built on `pa-bias-baseline` (labels, benchmark bars) and `pa-bias-portfolio` (institutional trend as positive control).

| | |
|---|---|
| ID / ledger id | `pa-bias-model-a-fx`, `-a-metal`, `-a-index` (scorecard); `pa-bias-model-b-fx`, `-b-metal`, `-b-index` (logistic); `pa-bias-model-book-fx`, `-book-metal`, `-book-index`; `pa-bias-model-long` (FRED long-history leg) |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `pa-bias-model` |
| Data | pa-bias-baseline panel: 27 FX, gold, NQ, SPX500, US30, DE30, UK100, US2000; OANDA mid M1; London-midnight decisions 2016-03-01 → 2026-12-03. Test years 2019-2026. No sealed period: owner rule 2026-12-04 ("analysis shows all data"). The out-of-sample guard is the walk-forward plus a forward shadow. Context: CME CVOL (2016/2018 → 2026-08-20), Cboe VIX/VIX3M. Long leg: FRED H.10 FX and DGS10/DGS2, 1971 → 2026 |
| Seed | `20261208` |
| Uncertainty | date-clustered moving-block bootstrap, block 20 decision dates, B = 2,000 (as pa-bias-baseline) |
| Scripts / outputs | `scripts/pa-bias-model/` → `analysis/output/pa-bias-model/` (imports `scripts/pa-bias-baseline/pabias.py`) |
| Harness | own script: the panel and labels already live in pa-bias-baseline, with a passing future-scramble test |

## 1. The claim

A direction call made at London midnight from price action (trend, trend quality, structure, short-term reversal,
yesterday's intraday shape, volatility regime, cross-sectional currency strength for FX, and options/VIX context) beats
the instrument's own drift over the next 5 London sessions. It is judged per call (paired forward z) and as an
institution would judge it (a vol-scaled, diversified book, net of costs).

## 2. Why it is not already settled

Nearest entries: `bias-learner` (FX NULL, gold/indices UNDERPOWERED; same-day to +5 targets, 15 readings, no M1
structure, no cross-sectional strength, scored on Brier only), `midnight-daily-bias-backfill` and `day-bias-replay`
(exploratory, 1-day target, rates/macro inputs), `dbp-without-v1` (structure entries, R per trade). This study differs
on the target (5-session forward z, paired against drift), the inputs (M1 intraday shape, confirmed-pivot structure,
8-currency strength factors), and the scoring (book Sharpe and P(edge > 0) beside the call-level test). pa-bias-portfolio
showed that one 10-year window can't confirm a Sharpe-0.5 edge (t > 2 in only 68% of 10-year windows over 1973-2026, even
for a strategy with t 7.8 overall). So the book cells report a graded probability as well as the verdict word.
Owner's rule: new analysis trumps past nulls.

## 3. Definitions, fixed in advance

**Decision, labels, sigma:** exactly as pa-bias-baseline (`pabias.py`). Primary outcome `fz5` = log return over 5 London
sessions / (sigma × √5). Secondary: `tb5` barrier race, `fz1`, `fz20` (descriptive).

**Features** (all from NY-close daily bars closed at or before the decision, or M1 bars before it; each enters as a
z-score with mean and SD from the training window only, per instrument; clipped at ±3):

| family | features (sign: + = bullish) |
|---|---|
| T trend | vol-scaled return 5, 20, 60, 120, 250 days; close minus EMA 20/50/100 in sigma; 20/60-day OLS slope t-stat |
| Q quality | efficiency ratio 20/60 (net move / path) × sign of the move; share of up days in 20 (minus 0.5) |
| S structure | position in the 20- and 60-day range (−0.5..+0.5); last close beyond the prior day's high (+1) / low (−1); 20-day breakout (+1/−1/0); confirmed fractal pivots (k = 2, a pivot exists only 2 days after it): +1 for each higher high and higher low in the last 3 swings, −1 for each lower |
| R reversal | minus the vol-scaled 1-day and 3-day return |
| I intraday (last NY day, M1) | close location in the day's range (−0.5..+0.5); London 07:00-16:00 return / sigma; NY 13:00-21:00 London return / sigma; up-minus-down semivariance share |
| V vol regime | 5/60-day realised-vol ratio; 60-day correlation of daily return with the change in realised vol (enter as interactions only, see B) |
| X cross-section (FX only) | 8 currency factors from a daily least-squares fit of the 27 pair returns (sum-to-zero); per pair, base minus quote factor, cumulated over 20 and 60 days, vol-scaled |
| C context | own CME CVOL upvar − dnvar where a product exists (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, gold), else missing → 0; VIX/VIX3M − 1 (sign: + = backwardation), for indices and gold only, entered negatively for indices |

**A, scorecard (no fitting):** each family score = mean of its features; A = mean of the family scores present;
side = sign(A). V is excluded from A.

**B, pooled logistic:** per class (FX, metal, index), L2 logistic regression of 1[fz5 > 0] on all family features,
plus T×V-ratio and R×V-ratio interactions, plus instrument dummies (they carry the drift). Penalty C = 0.1 fixed, not tuned.
Walk-forward: expanding training window from 2016-03-01; test years 2019-2026; refit once a year on 1 January; training rows
must have their label resolved 5 sessions before the first test date (embargo). Side = sign(p − 0.5); strength = |p − 0.5|.
Calibration (isotonic on the training years' out-of-fold predictions) is descriptive only.

**Drift side (the benchmark):** `s_drift5` from pa-bias-baseline (expanding mean of resolved fz5).

**Book:** per market, position = clip((p − 0.5) / 0.05, −1, 1) × (10% / √252) / EWMA sigma (B), or sign(A) × the same size (A),
held 1 day, rebalanced daily, equal risk across markets, 1 bp per unit turnover. The drift book uses sign(drift) the same way.

**Long-history leg (`pa-bias-model-long`):** families T and R only (the ones FRED daily data can carry), scorecard A,
on the 7 FRED series 1973-2015, then 2016-2026, book Sharpe. It answers whether the T/R families earned historically
and have decayed. No fitting.

## 4. Hypotheses, expectation first

Expectation (from pa-bias-baseline and -portfolio): FX small or zero (single-pair trend failed this decade, so any edge
must come from X or I); gold and indices hard to beat because of drift; the book will be positive in 2022.

- **H1 (primary, per class, A and B):** mean of (side − drift side) × fz5 > 0.
  **THE GATE:** bootstrap 95% CI lower > 0 after Holm over the 6 cells, AND both test halves (2019-2022, 2023-2026) > 0,
  AND at least 5 of 8 test years > 0.
  **THE MIRROR:** the same pipeline with labels permuted in 20-date blocks within instrument (100 permutations) must give a
  paired mean inside its own 95% range around 0; random sides with the model's long share must score ~0.
- **H2 (book, B per class):** book Sharpe minus drift-book Sharpe > 0, same bootstrap; gate CI lower > 0.
  Also reported for every book: P(Sharpe > 0) from the bootstrap, as graded weight.
- **H3 (components):** each family's own scorecard side, H1 metric, per class (8 × 3 = 24 cells), BH q = 0.10;
  a component passing both halves is a reusable candidate, never a result.

## 5. Power

From pa-bias-baseline, the date-block SE of a paired 5-day difference over 11 years is about 0.020 (FX), 0.045 (gold),
0.040 (indices) (half-widths of the vs-drift CIs / 1.96). Over the 8 test years, SE ≈ 0.024 / 0.053 / 0.047, so the MDE
(80% power, two-sided 5% after Holm ×6: (2.64 + 0.84) × SE) ≈ **0.08 sigma per call (FX), 0.18 (gold), 0.16 (indices)**. A book Sharpe has SE ≈ 1/√8 ≈ 0.35, so its MDE ≈ 1.0. **This
design can only confirm a large edge.** A realistic institutional-sized edge (per-call 0.02-0.04 sigma, book Sharpe 0.3-0.6)
will most likely come back UNDERPOWERED. That is why P(edge > 0) is reported, and why the forward shadow decides.

## 6. Multiplicity

Primary family: H1 × {A, B} × {fx, metal, index} = 6 cells, Holm at 5%. H2: 3 cells, Holm. H3: 24 cells, BH q = 0.10.
No other variants. Penalty, horizon, features and test years are fixed above; anything else goes in Amendments first.

## 7. What this does NOT test

Entry timing within the day, stops, exits and trade management (where Max's record says his edge sits: next study);
carry and value; costs beyond 1 bp; the 1-day and 20-day horizons as gates (reported, descriptive only); Jordan's lists
(no history).

## 8. What each verdict changes

- **VALIDATED (a class):** the B model becomes a layer-4 shadow engine in `js/core/engines.js` (1-day bias successor
  candidate) with a forward record at London midnight. Live weights change only after the owner says yes.
- **UNDERPOWERED with P(edge > 0) ≥ 0.8:** a shadow engine with graded weight; the forward record decides.
- **NULL (CI upper below the MDE and P(edge > 0) < 0.6):** that class's price-action direction stops being a bias input;
  work moves to trade management (entries, stops, exits) and to cross-asset inputs.
- **CONTEXT:** families that pass H3 go to the family index as inputs for later preregs.

## Amendments

### A1 — 2026-12-08 — PRE-RESULTS
Implementation details fixed while writing the feature code; no outcome had been computed.
1. Feature z-scores are expanding and point-in-time per instrument (mean/SD of that feature's own history up to the
   decision, at least 250 days), used by A and B alike; this is stricter than "training window" and needs no refit.
   Missing values (before 250 days, CVOL outside its products/dates) enter as 0.
2. Timing: VIX and VIX3M close of US day d (16:15 New York) are used from the London midnight after it. CME CVOL of
   settlement date d is used from the second London midnight after d (publication time is not recorded); its sign is
   flipped where CME quotes the inverse (CAD, CHF, JPY futures).
3. X (FX only): the base-minus-quote factor difference reproduces the sign of the pair's own return, so it would just
   repeat T. X is defined as the cross-sectional extreme instead: +1 when the base currency is in the top 2 of the 8 by
   20-day (and separately 60-day) vol-scaled factor return and the quote is in the bottom 2; -1 for the reverse; else 0.
4. The B interactions use family means: mean(T) × (5/60 vol ratio z) and mean(R) × the same.
5. The mirror permutes fz5 in 20-date blocks within each instrument, 100 times, and refits B each time (A has no fit, so
   its mirror is the random-side check).

### A2 — 2026-12-08 — POST-HOC (results seen)
Describe-only; no verdict promoted. (1) B:metal had 6 test years (2021-2026): the fitting code needs at least 1,000
training rows, and gold alone has fewer before 2021. (2) The FX mirror was stopped after the results: B:fx is NULL, and a
mirror can only demote a pass. (3) Book verdicts are UNDERPOWERED by construction (MDE ~1.0 Sharpe on 8 years), as §5 said.

## RESULTS — run 2026-12-08

See `analysis/output/pa-bias-model/RESULTS.md`. FX and gold NULL (A and B); indices B UNDERPOWERED: +0.036 sigma per call
[+0.006, +0.073], both halves positive, 6/8 years, Holm p 0.14, mirror 100/100, book Sharpe 0.54 vs drift 0.27 (P beats
drift 0.94); concentrated in UK100/DE30. Scorecard A NULL everywhere; long leg: trend +0.99 Sharpe 1973-2015, about 0 since
2006, and FX/rates continue over 1-3 days rather than revert.

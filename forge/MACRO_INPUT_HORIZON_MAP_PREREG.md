# macro-input-horizon-map — at which horizon, and above which threshold, does each macro input call FX direction from a London-midnight issue?

**Pre-registered 2026-12-06, before any outcome was computed for this design.** (The exploratory `midnight-daily-bias-backfill`
used the same data and saw the 1-day results of signs F, S and U, and a descriptive decile table of them; that is stated
in §2 and is why the scored test is out of sample only.)

| | |
|---|---|
| ID / ledger id | `macro-input-horizon-map` (cells `macro-input-horizon-map-<input>-h<h>`) |
| Branch | `ccr-3797e99a-x2xnyh` |
| Register row | `plans/RESEARCH_REGISTER.md` → `macro-input-horizon-map` |
| Data | 15 FX pairs of USD/EUR/GBP/JPY/AUD/CAD. The price is the London-midnight snapshot (Yahoo daily open, bars start 00:00 Europe/London; triangle check median 0.8 bp). The 2y yields come from the central-bank sources in `js/yield2y.js`. Surprises come from `calendar_events.csv` (deduplicated). Training (IS) is 2016-01 → 2022-12-31 (surprises from 2018-01). The test (OOS) is 2023-01-01 → 2026-08-21. Nothing after the lockbox (2026-08-21) |
| Seed | `20261206` |
| Uncertainty | Date-clustered moving-block bootstrap on the per-day portfolio, block = max(20, h) days, B = 2000 |
| Scripts / outputs | `scripts/macro-input-horizon-map/` → `analysis/output/macro-input-horizon-map/` |
| Harness | Own script: the daily panel comes from `scripts/midnight-daily-bias-backfill/run.mjs` (DUMP_ROWS), so both studies use the same numbers |

## 1. The claim

The owner wants a midnight-issued bias that is held and closed when it flips. The exploratory backfill found no edge at
one day. The question here is whether any macro input carries direction at some horizon from 1 to 20 days, perhaps only
at its extremes. The answer sets the bias engine's thresholds and holding time from evidence instead of priors.

## 2. Why it is not already settled

- `midnight-daily-bias-backfill` (exploratory, 2026-12-06) tested only 1 day and only signs. Its result: every rule was
  net about 0, and the best gross edge was +0.022 sigma. Its decile table showed no monotone shape. Those sign/1-day
  looks are now SEEN, so they are not re-scored as new findings. Here they are one cell of a grid that is scored only on
  the 2023-26 holdout, with thresholds fitted on 2016-22.
- `yield-predictive-ladder` (NULL for EURUSD at 1/5/20 days) used decomposed US-DE rates on one pair. This study is
  cross-sectional across 15 pairs and adds surprises and thresholds.
- `bias-day-trade` (NULL) tested V1 at one day. `desk-anchor-composite` (CONTEXT, underpowered) tested fundamentals
  composites over 57 days. Neither tested horizons with thresholds.

## 3. Definitions, fixed in advance

- **Day D:** a London weekday. Price o[D] is the midnight snapshot. The h-day return is
  R_h = ln(o[D+h] / o[D]) / (sigma_D * sqrt(h)), where sigma_D is the sd of the 20 daily log returns that ended by D.
- **Inputs** (pair value = base minus quote, known before D):
  - **F1**: 1-day change in the 2y yield gap.
  - **F5**: 5-day change in the 2y yield gap.
  - **S63**: 63-day change in the 2y yield gap.
  - **L**: 2y yield gap level (carry).
  - **U**: summed surprise z of the base currency's releases on D-1 (Friday to Sunday on a Monday), minus the quote's.
    Each release's surprise is (actual − consensus) divided by the sd of that event's past surprises (>= 6 prior). The
    sign is flipped for unemployment, jobless and claims releases. Clipped at ±3.
- **Standardising:** z = input / sd of the same pair's input over the previous 250 rows (>= 60). Nothing uses a later
  value.
- **Horizons h:** 1, 2, 3, 5, 10, 20 days.
- **Threshold rule:** trade sign(z) when |z| >= q, with q in {0, 0.5, 1.0, 1.5}. For each input × horizon cell, q is
  picked on IS only, by the highest IS net per-trade edge. It is then frozen and applied to OOS once.
- **Position overlap:** a call is made every day and held h days. The per-day portfolio is the mean over the
  calls of all pairs active that day, and each call is scored once on its own R_h. Costs are 0.03 sigma per round trip,
  in R_h units: 0.03 / sqrt(h).
- **Momentum benchmark:** sign of the pair's previous 20-day return, same horizons, same cost.
- **Placebo:** the same active call-days with random signs, 500 draws.

## 4. Hypotheses, expectation first

- **Expectation:** most cells about 0. If anything shows, it is S63 or L at 10-20 days (carry and rate trend are slow,
  per the institutional literature: Lustig-Roussanov-Verdelhan 2011; Menkhoff et al. 2012). F1/U are expected to fade
  after 1-2 days, if they show at all.
- **THE GATE** (a cell passes only if all hold on OOS):
  1. net per-trade edge >= +0.05 (R_h units);
  2. the date-clustered bootstrap 95% CI lower bound > 0;
  3. it beats the random-sign placebo's 95th percentile;
  4. it beats the momentum benchmark at the same h by its point estimate;
  5. the IS net edge, with the same q, is also > 0.
- **THE MIRROR:** the opposite sign of a passing cell must fail. This is automatic for a sign rule. The mirror reported
  is the placebo, which must sit near 0. A placebo mean above |0.01| means the design is biased.

## 5. Power

Control-sample SD (random signs, no signal used): the per-day portfolio sd is 0.302 at h = 1 with all 15 pairs active,
over 945 OOS days, so SE ≈ 0.0098. MDE (80% power, 2.8 SE):

| Cell type | SE (approx) | MDE | vs bar 0.05 |
|---|---|---|---|
| q = 0, h = 1-3 | 0.010-0.017 | 0.028-0.048 | powered |
| q = 0, h = 5 | 0.022 | 0.061 | UNDERPOWERED by design |
| q = 0, h = 10-20 | 0.031-0.044 | 0.087-0.12 | UNDERPOWERED by design |
| q >= 1.0 (about 30% active), any h | about 1.8x the row above | 0.05-0.22 | powered only at h = 1 |

The overlap is handled by the block, which is >= h. A cell whose fitted q gives an MDE above 0.05 and does not pass is
`UNDERPOWERED`, never `NULL`.

## 6. Multiplicity

30 scored cells: 5 inputs × 6 horizons, each with its IS-chosen q. Holm alpha = 0.05 runs over the 30 OOS p-values (from
the bootstrap). The q choice is made on IS, so it adds no OOS tests. It does add selection in IS, which the frozen OOS
application handles. Disaggregation (per pair, per year) is descriptive at BH q = 0.10. A slice that survives BH is a
candidate for its own prereg, never a result.

## 7. What this does NOT test

- Intraday windows (midnight → 07:00, 07:00 → 21:00): Yahoo intraday history is about 2 years. These need the
  laptop's bid/ask M1 and are a follow-up.
- CHF and NZD: no long 2y history.
- Macro pillars, value and Taylor gap: no daily history.
- The risk state, and combinations of inputs: a map first, combinations only from passing cells.
- Real bid/ask fills.

## 8. What each verdict changes

- **A cell VALIDATED:** that input, at that horizon and threshold, sets the bias engine's weight, entry threshold and
  holding time. It goes to a forward shadow record before anything live (|t| >= 3 needed for live).
- **All NULL/UNDERPOWERED:** these rate and surprise inputs do not set direction at 1-20 days from midnight. The engine
  keeps them as context only, and the daily edge has to come from price and vol work (follow-up).
- **CONTEXT:** something real in IS but not OOS, or below the bar. It is noted on the reference page and nothing changes.

## Amendments

(none)

## RESULTS — run 2026-12-06

See `analysis/output/macro-input-horizon-map/RESULTS.md`.
- The grid is UNDERPOWERED: 0 of 30 cells pass Holm.
- CONTEXT: F5 extremes held 3 days, OOS net +0.131 [+0.016, +0.247]. It passes all 5 gates but fails Holm (p 0.011 against 0.0017).
- S63 and L at 1 day are NULL.


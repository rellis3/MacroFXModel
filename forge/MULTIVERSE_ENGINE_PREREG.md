# multiverse-engine — Is a date-resampling market generator realistic enough to measure our studies, and does its conditioned live cloud describe the rest of the day better than a clock?

**Pre-registered 2026-12-12, before any outcome was computed.** Design: `plans/MULTIVERSE_ENGINE.md`.

| | |
|---|---|
| ID / ledger ids | `multiverse-engine-realism` (Q1), `multiverse-engine-oracle` (Q2), `multiverse-engine-calibration` (Q3), `multiverse-engine-skill` (Q4), `multiverse-engine-forward` (Q5) |
| Branch | `claude/bold-newton-iyqnot` |
| Register row | `plans/RESEARCH_REGISTER.md` → `multiverse-engine` |
| Data | every instrument in `data/m1_bidask/` (34: 28 FX, gold, nq, spx, dow, dax, uk100, us2000), M1 mid, London sessions 2016-10 → **2026-08-21** (lockbox). Library slots 15 min. Q5 only: live OANDA 15-min bars from the first session the library is live on R2 |
| Seed | `20261212` (every script) |
| Uncertainty | date-block bootstrap (blocks of 20 sessions, B = 2000) for Q3/Q4; binomial intervals for Q2 rates |
| Scripts / outputs | `scripts/multiverse-engine/` → `analysis/output/multiverse-engine/` |
| Harness | own scripts: the questions are about a generator and a distribution forecast, which `runStudy.mjs` does not cover |

## 1. The claim

(a) Resampling whole real London sessions in date blocks across all instruments gives alternate histories that a
classifier cannot tell from real ones and that keep vol clustering, so harness outputs on them are a fair measure of
false-positive rate and power. (b) A power oracle built on it catches a harness with lookahead and recovers a known
injected edge. (c) A live distribution of the rest of the session, made from library days weighted by the state known at
the time, is calibrated and beats the same engine with equal weights (the clock) on CRPS.

## 2. Why it is not already settled

- `market-stats` (banked CONTEXT) used one vol-clock shuffle per day as a null control; nobody has checked that the shuffle,
  or any resampler, is realistic across days and markets. Q1 and Q2 are new.
- Nearest banked entries for Q3/Q4: the remaining-range study ("THE MOVING LINE IS A CLOCK": the 3x3 page model beat the
  hour-only clock at 12 of 21 checkpoints by 1 to 1.5%, short of its bar) and the indicator follow-up (0 of 22). Those were
  point forecasts of remaining range from a fitted model; Q4 scores the **whole distribution** (CRPS) of the close and the
  remaining range, from a nonparametric kernel on state, against an equal-weight version of itself. Different question;
  the banked result sets the expectation low.
- Direction is not re-tested (§7): the cloud is mirror-symmetric by construction.

## 3. Definitions, fixed in advance

- **Universe.** Stationary bootstrap of the common date index (mean block 10 sessions); one draw serves every instrument.
  A date where an instrument has no session is skipped for that instrument only.
- **Realism features (Q1)**, per instrument, from session log returns r (open to 22:00 close) and 15-min returns:
  excess kurtosis of r; autocorrelation of |r| at lags 1 to 10; mean |15-min return| by slot (U-shape); the pairwise
  correlation of r across instruments. Windows for the classifier: non-overlapping 20-session windows; features per window:
  log mean RV, std of log RV, lag-1 autocorrelation of |r|, kurtosis, mean session range / σ_pt, max drawdown in σ units.
  Classifier: gradient-boosted trees (sklearn `HistGradientBoostingClassifier`, defaults, `random_state` = seed), 5-fold
  CV AUC, one synthetic universe the same length as the real history.
- **Oracle (Q2).** Demo harness: signal = sign of the previous session's r; statistic = mean of signal × r_t / σ_pt over all
  sessions; p from a date-block bootstrap (blocks of 20, B = 400) two-sided at α = 0.05. Leaky demo: signal = sign of the
  **same** session's r over its first 88 slots (that is, its own close). Edge injection: δ·σ_pt added to the day's path,
  linearly across slots, signed by the clean signal. 500 universes at δ = 0, 200 each at δ = 0.05 and 0.10.
- **Cloud (Q3/Q4).** As in the design note: mirror augmentation; kernels on vol momentum, range used so far, RV so far
  against σ_pt², calendar tag, weekday, recency. **Point in time:** for a scored day, only library days strictly before
  it enter. Checkpoints 07:00, 12:00, 15:00 London (slots 28, 48, 60).
- **Outcomes.** (i) the 22:00 close as log return from the price at the checkpoint, in σ_pt units; (ii) the remaining
  range: max(high after) − min(low after) relative to the checkpoint price, in σ_pt units.
- **Scores.** CRPS of the weighted empirical distribution (exact formula for weighted samples) for (i) and (ii);
  coverage of the central 90% band of (i); PIT values for a histogram.
- **Control.** The clock: same library, same σ_pt scaling, every weight 1 (point in time as well).
- **Sample.** Q3/Q4 scored on 2023-01-02 → 2026-08-21 (library from 2016-10). Halves: 2023-01 → 2024-10-31 and
  2024-11 → 2026-08-21.

## 4. Hypotheses, expectation first

| # | Question | Pre-registered expectation |
|---|---|---|
| Q1 | Realism | **Yes** for within-day facts (they are real days). The open risk is block seams: expect AUC 0.50 to 0.58 |
| | **GATE Q1** | CV AUC < 0.60 on ≥ 80% of instruments **and** the synthetic |r| autocorrelation at lags 1 to 5 inside the real series' 95% date-block bootstrap band on ≥ 80% of instruments. Fail → the generator is not used for verdicts until revised under an amendment |
| Q2 | Oracle validity | **Yes** |
| | **GATE Q2** | clean harness false-positive rate in [0.02, 0.09] (500 zero-edge universes); leaky harness false-positive rate > 0.50; at δ = 0.10 the mean estimated effect within ±25% of 0.10 and power reported. All three must hold |
| Q3 | Calibration of the cloud | **Yes, roughly**: coverage of the 90% band 0.87 to 0.93 pooled; per instrument within 0.85 to 0.95 on ≥ 80% |
| Q4 | Skill vs clock | **Small or none** (banked remaining-range result): pooled CRPS skill (1 − cloud/clock) +0% to +2% |
| | **GATE Q4** | pooled CRPS skill on outcome (ii) ≥ +1.0% with its 95% CI above 0, positive on ≥ 2/3 of instruments, positive in both halves. Outcome (i) reported, same bar, as its own cell |
| | **MIRROR** | not applicable: the cloud has no direction |
| Q5 | Forward | the first 60 live London sessions: Q3 coverage and Q4 skill sign hold on the stored snapshots |

## 5. Power

No setup outcome has been computed. Q2's rates are binomial: with 500 universes the SE of a 5% rate is 1.0 pp, so the
[0.02, 0.09] band is about ±3 SE. For Q4 the MDE is computed on the laptop before scoring from a **clock-vs-clock control**
(two clocks with recency half-lives of 4 and 8 years, whose CRPS difference has no state information), date-block bootstrap:
the CI half-width of that difference is the MDE proxy. If the MDE exceeds the +1.0% bar, Q4 is UNDERPOWERED by design and
is run as description only; that check is recorded as amendment A2 before Q4 is scored.

Planned n for Q4: about 930 sessions × 34 instruments × 3 checkpoints; the instruments are correlated (data-rules item 7:
cross-instrument σ errors correlate about 0.47), so dates are the bootstrap unit.

## 6. Multiplicity

Verdict cells: Q1 (1), Q2 (1), Q3 (1), Q4 outcome (ii) (1), Q4 outcome (i) (1), Q5 (1). Q4's two outcome cells are
Holm-corrected at α = 0.05 (bars 0.025 and 0.05). Per-instrument and per-checkpoint numbers are descriptions under the
gates, not separate verdicts. Kernel bandwidths are fixed above and are not tuned; any change is an amendment and demotes
Q4 to CONTEXT.

## 7. What this does NOT test

- Direction. The cloud is symmetric; nothing here says which way any market goes. Analogue direction is banked null.
- Whether any trading rule makes money. The oracle measures power and leaks; the stress tool describes drawdowns of rules
  whose own verdicts stand where they are banked.
- Costs: the cloud is a description, not a trade.
- Sessions after 2026-08-21 (lockbox), except Q5's forward record from go-live.

## 8. What each verdict changes

- Q1 + Q2 VALIDATED → the power check becomes a gate in `research-protocol` (a study below 50% power at its claimed
  effect is parked before it runs), and the 103 UNDERPOWERED register rows get a retro pass (separate prereg).
  Either fails → the oracle stays a demo; the failure is described and the generator revised under an amendment.
- Q3 holds → the touch odds and bands can be shown as calibrated on the desk and spoken in Helix. Fails → the river is
  shown with a "not calibrated" badge and Helix does not speak its numbers.
- Q4 VALIDATED → the conditioned cloud is the default; NULL or UNDERPOWERED → the clock is the default (cheaper, same
  picture), and the conditioning stays as a shadow scored by Q5.

## Amendments

### A1 — 2026-12-12 — PRE-RESULTS
Zero-edge universes mirror each drawn date at random (every instrument together: close, high and low negated, high and
low swapped). Reason: a date-block resample of real days keeps any real day-to-day direction pattern (e.g. the FX 1-day
reversal in `pa-bias-baseline`), so a "zero-edge" universe would not have zero edge for a directional harness, and Q2's
false-positive rate would mix a real effect into the leak check. Mirroring keeps |r| clustering, the intraday shape and
the cross-market co-movement (all instruments flip together) and removes direction. It also makes index skew symmetric
inside universes; that is noted, not corrected. Q1 is run on mirrored universes, as Q2 uses them.
Decided from the design, before any registered outcome. In the same session the scripts were run end to end on
**dev data only** (about two years of free Yahoo hourly bars, 7 instruments, `*_dev` outputs, not the registered M1
data or window) to check the plumbing; those numbers are not results and are not reported as such.

### A2 — 2026-12-12 — PRE-Q4: the noise floor (MDE check reserved above)
Run on the laptop on the registered M1 libraries: 34 markets, scored 2023-01-02 to 2026-08-21, before any Q3/Q4 run
(`walkforward.py --mde --all`, `analysis/output/multiverse-engine/walkforward_mde.json`).
- **Remaining range:** clock4 against clock8 skill +0.03%, 95% CI [+0.01%, +0.05%]. The CI half-width is about 0.02%.
- **22:00 close:** skill +0.00%, CI [-0.00%, +0.00%].

The MDE proxy, about 0.02%, is far below Q4's +1.0% bar, so **Q4 is adequately powered** and is scored as registered.
The Q4 bar is unchanged. Recorded before `walkforward.py --all` was run.

### A3 — 2026-12-12 — PRE-RESULTS (A2 stays reserved for the MDE check above)
Q5's live library. Until the laptop uploads M1 libraries, the server builds its own for 12 markets (EURUSD, GBPUSD, USDJPY,
AUDUSD, USDCAD, USDCHF, NZDUSD, EURJPY, GOLD, NQ, SPX500, DE30) from OANDA **15-minute** mid bars since 2021-01-01, with
`js/core/multiverse.js libraryFromBars`, parity-tested against `common.py sessions_from_bars + build_library + live_export`.
It holds no calendar history, so every library day's tag is 0 and the calendar kernel has no effect (every day gets the
same factor). Snapshots record the library's `source`; Q5 is read **separately by source**: rows from the server library
are a forward record of the cloud without its calendar kernel; rows after a laptop upload are the registered Q5. A laptop
library is never overwritten by the server. Decided before any snapshot was stored.

### A4 — 2026-12-12 — PRE-RESULTS: Q6, the book river (phase 2)
`/api/multiverse/book` runs every open swing-book trade through the same past sessions together (`js/core/multiverse.js
bookCloud`): the book's rest of today in R (stops closed at the stop), each stop's odds, and the same trades drawn
independently. At 07:00, 12:00 and 15:00 the book cloud and its clock (equal weights) are stored before the outcome; after
22:10 they are scored (CRPS of the book's realised R; Brier of each trade's stop odds).
**Q6**: over the first 60 sessions with a stored book snapshot, (a) the book cloud's CRPS skill against the clock is > 0
with a block-bootstrap 95% CI above 0, and (b) its mean stop-odds Brier is below the clock's. VALIDATED if both, NULL if
the CI of (a) covers 0 and (b) is not lower, UNDERPOWERED if fewer than 60 sessions or fewer than 20 stops hit.
Description either way: the book river is shown as "being scored" until Q6 reads. Decided before any book snapshot.

### A5 — 2026-12-12 — PRE-RESULTS: Q7, the chosen path (phase 3)
Owner, 2026-12-12: "a million paths laid out, then a single line draws through it", picked by all the analysis layers.
`js/core/multiverse.js chosenPath`. The lean is set by the macro outlook (`js/core/macroOutlook.js`, layer 4). Its 1-day bias and its
validated 5- and 20-day rules each count at their **tested hit rate**; untested leans count 50%. Each view is spread over
its tested hold and over the share of the session left (`leanFromOutlook`), and the views are added in z. The cloud is
tilted to that probability of closing up (exponential tilting: the least change to the weights that hits it). The line is
the tilted cloud's weighted medoid: the real past session closest, slot by slot, to all the others. At 07:00, 12:00 and
15:00 the lean, the tilted close quantiles and the line are stored with the snapshot, before the outcome. After 22:10 they
are scored: (a) CRPS of the tilted close against the untilted cloud; (b) mean |line - realised path| per quarter-hour in sigma
units, against a flat line at the price (the "nothing moves" path).
**Q7a (the lean)**: over the first 60 sessions, rows where the lean is off 50% by more than half a point. VALIDATED if
the pooled tilt skill (1 - tilted CRPS / untilted CRPS) is > 0 with a date-block bootstrap 95% CI above 0. NULL if the CI
covers 0 or sits below it. UNDERPOWERED if fewer than 300 leaning rows.
**Q7b (the line)**: over the same 60 sessions, every row. VALIDATED if the pooled line skill (1 - line error / flat error)
is > 0 with CI above 0. NULL otherwise. A NULL here means the line is a picture of a typical day, not a forecast of
this one, and is labelled that way.
Until Q7 reads, the line is shown as "being scored". It never carries a long/short call into published output (Helix
programmes, podcast). Decided before any chosen-path snapshot was stored.

### A6 — 2026-12-12 — POST-Q1: generator v2 replaces the universe generator
Q1 failed on the old generator (stands as banked). Generator v2 (`forge/MULTIVERSE_GENERATOR_V2_PREREG.md`, vol-matched block
joins, mean block 10) passed its own registered gates (realism 88%, oracle FP 0.042, variety kept). From now on every study
that draws universes (stress, oracle) uses v2 (`scripts/multiverse-engine/generator_v2.py`, `make_draw("V", state)`), and
says so. Results already banked on the old generator (the swing-book stress, CONTEXT) are not re-labelled; a re-run is a new row.


### A7 — 2026-12-31 — PRE-RESULTS (Q7 not yet scored): the lean is switched off
Owner, 2026-12-31, carrying out the 2026-12-14 decision "how far only, never which way": the chosen path is picked for its shape
alone, with no outlook lean (`js/multiverseRoutes.js` `LEAN_ON = false`). From 2026-12-31 every snapshot stores pUp = 0.5.
**Q7a** is scored on the leaning rows stored from 2026-12-12 to 2026-12-30 only, under its own rule (UNDERPOWERED below 300 leaning rows).
**Q7b** (the line against a flat line) carries on unchanged over its 60 sessions; the line is now the untilted cloud's medoid.

## RESULTS

2026-12-12, laptop, registered M1 libraries (34 markets; NZDCHF has no M1). Full write-up: `analysis/output/multiverse-engine/RESULTS.md`.
- **Q1 FAIL.** AUC < 0.60 on 71% of markets (need 80%); the |r| ACF is inside the band on 100%. Bug audit: no code fault.
  The tell is volatility-level jumps at block joins (long memory), with mirroring adding to it on some markets. The verdict stands.
- **Q2 PASS.** Clean false-alarm rate 3.8%, leaky harness caught 100%, effect recovered, power 1.00 at delta 0.10.
- **A2** recorded before Q4: noise floor about 0.02%.
- **Q3 PASS.** 90% band coverage 90.2% pooled.
- **Q4 PASS.** Remaining-range CRPS skill against the clock is +6.4% [+4.9%, +8.1%], positive on 34/34 markets and in
  both halves (+5.5% / +7.2%). The 22:00 close: +0.42% [+0.26%, +0.62%].
- **Q5, Q6, Q7** are forward and pending.

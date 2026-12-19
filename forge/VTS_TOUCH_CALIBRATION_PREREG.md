# vts-touch-calibration — can the vol-line touch odds be made honest in the large without losing their ranking?

**Pre-registered 2026-12-16, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `vts-touch-calibration` (H1, H2), `vts-touch-live-gap` (H3, forward record) |
| Branch | `claude/laughing-gates-lr3xzx` |
| Register row | `plans/RESEARCH_REGISTER.md` → `vts-touch-calibration`, `vts-touch-live-gap` |
| Data | 40 markets (the §48/§51/§52 board), OANDA M1 CFD mid, London minute grid. Backtest: the frozen BE1 chain, C1 walk-forward test blocks **2020-10-01 → 2026-12-01**. Forward (H3): live logged touches from **2026-12-17** only. Lockbox: see §7b |
| Seed | `20261216` (every script in this study) |
| Uncertainty | Date-block bootstrap, block = 1 London session, B = 2,000, percentile 95% range; the family's `B.score` convention (range clear of 0 **and** both halves the same sign) |
| Scripts / outputs | `scripts/vts-touch-calibration/` → `analysis/output/vts-touch-calibration/` |
| Harness | Own scripts, on the existing `scripts/vol-term-structure/` chain (`be10_which_return.py`'s `walk()`, `c1_calibration.blocks()`, `be1_base_engine.calib`). Reason: the engine, its walk-forward blocks and its calibration statistic already exist there and must not be re-implemented (Lego Principle 1) |

---

## 1. The claim (required)

Owner, 2026-12-16, after reading the live page: the touch panel's odds should be worth reading as numbers, not only as a
ranking. Two things say they are not, today:

- **Backtest.** §54 flagged **30 of 40 markets** more than 3 pp off on at least one which-way outcome. Re-read across all
  40 market tables, the defect is concentrated: on **return touches** the median worst absolute gap is 3.36 pp and
  **30 of 40** markets exceed 3 pp; on **inside touches** the median is 1.92 pp and only **2 of 40** exceed it.
- **Live.** The forward scorecard (from 2026-12-10, 970 touches with outcomes, 5 sessions) over-calls the big-move odds in
  every band, worst in the middle, while ranking them well (log-loss lift +11.9%, `nearerPct` 65.9):

  | band | said | happened |
  |---|---|---|
  | 0–20% | 10.7 | 7.4 |
  | 20–35% | 26.9 | 14.6 |
  | 35–50% | 42.2 | 20.8 |
  | 50–65% | 57.5 | 39.2 |
  | 65–100% | 82.4 | 70.6 |

  Which-way live is the same shape: said through 24.2 / rejected 17.9 / neither 57.9, happened 20.2 / 12.9 / **66.9** —
  the engine expects the 4 hours to resolve more often than they do.

The claim is that this is a **calibration defect, not a ranking defect**, and that it is fixable by a layer that rescales
the odds without touching the ranking. The study also asks whether the defect is **static or regime-dependent**, because
only the first kind can be fixed by a layer fitted on history.

**Edge source** (method lesson 4): none claimed. This is forecast *honesty*, not an edge. The thing on the other side of
a calibration fix is nobody; it changes what a number means, not what a trade earns.

## 2. Why it is not already settled (required)

| Nearest entry / section | Verdict | Why this is a different question |
|---|---|---|
| §54 BE10 part 1 (`vts-one-read-cog-vs-ours`) | VALIDATED 40/40 | Scored **ranking** (log-loss lift over the line's own shares). It *computed* the calibration gaps and **flagged** them; it never tested a repair. Its own words: "A candidate for a registered upgrade." |
| §53 BE9 (`vts-return-touch`) | VALIDATED 40/40 | Same: lift over the forecast-and-clock benchmark. Arm A ("today's engine as is") failed its ≤ 3 pp calibration condition on 20 of 40 and the answer was to **refit**, not to recalibrate. |
| §43 BE5 (`vts-early-calibration`) | NULL 0/4 | A calibration layer for the **00:01–02:04 early touches only**, a window that is not scored at all today. This study is about the 02:05–20:00 rows that *are* scored, on 40 markets, and about return touches, which did not exist when BE5 ran. Different rows, different defect. |
| §42 BE4 (`vts-touch-rules`) | NULL 0/4 (part 1) | Asked whether scoring could *start earlier*. Not a repair of the odds that are shipped. |
| §44 BE6 (`vts-arrow-direction`) | NULL 0/4 | Direction. Explicitly out of scope here (§7). |
| §50 (`vts-curv-confirm`) | UNDERPOWERED 3/10 | A new *input*. This study adds no input to the engine; H2's regime term enters the **recalibrator**, not the engine. |

No register row is open on this question (`research_status.mjs`, 2026-12-16).

**Method lessons applied** (`education/RESEARCH_METHOD_LESSONS.md`): **1** positive control from outside the pipeline
(G4); **5** linear/minimal-DOF baseline first (temperature scaling, 1 parameter, before vector scaling); **18**
Mincer–Zarnowitz separation of bias from slope (G6); **19** the recalibrator's fit window is itself a choice, so a rolling
arm is reported beside the expanding one; **25** the quantile ladder is the display, not top-minus-bottom.

## 3. Definitions, fixed in advance (required)

- **The setup.** Every scored touch row the live engine produces: inside touches and return touches, 02:05–20:00 London,
  40 markets, exactly as `touchRows()` emits them. No new rows, no re-definition of a touch.
- **The two models being recalibrated.**
  - *Big move* — binary `p` = P(realised variance over the 60 minutes from m+1 ≥ 1.5 × σ² × clock share).
  - *Which way* — 3-class `pw` = [through, rejected, neither] within 4 h from m+1. The live version is **S** (§54).
- **Knowable when?** Unchanged: every input uses minutes `< m`; the outcome window starts at `m+1`. The recalibrator is
  fitted **only on the calibration window of each C1 block** and applied to that block's test rows. It never sees a test row.
- **The recalibration layer R.** Fitted on **cross-fitted (out-of-fold) predictions** over the whole calibration window —
  5 date-contiguous folds within `cal`, so the recalibrator trains against a model fitted on about as much data as the one
  it will correct. (Fitting it on the engine's in-sample `cal` predictions would read a model that is already too sharp.)
  - *Primary, big move*: **Platt** — logistic on `logit(p)`, 2 parameters.
  - *Primary, which way*: **temperature scaling** — one parameter T on the 3 logits (Guo et al. 2017). Minimal DOF first.
  - *Alternates, reported beside, never used to rescue a fail*: isotonic (big move), vector scaling (which way).
  - *Fit window arm (lesson 19)*: expanding `cal` (primary) and a 2-year rolling `cal` (reported).
- **H2's regime term.** The same layer with one extra input: `rvday` at the touch minute (log realised-to-expected
  variance so far today) — already an engine input, so the test is whether the *miscalibration* depends on it even though
  the *odds* already do. Pre-specified, one term, no sweep.
- **The outcome.** `mean_abs_gap_pp` from `be1_base_engine.calib` — the existing statistic §52/§53/§54 flagged on, in
  percentage points. For which-way, the **worst** of the three outcomes, as the family reports it.
- **Instruments.** The 40 on the board, reported separately, never pooled into a basket. Inside and return touches are
  separate cells throughout.
- **The control.** Three: (a) the raw engine odds (the thing being improved on); (b) the shuffled-outcome placebo (G5);
  (c) the synthetic known-temperature case (G4).
- **De-clustering.** None at the row level: touches within a day are correlated, and the date-block bootstrap carries that.
  The design effect is handled by blocking on the session, not by thinning.
- **Sample / halves.** The C1 test blocks 2020-10-01 → 2026-12-01, split at the median test date for the both-halves gate.

## 4. Hypotheses, expectation first (required)

| # | Question | Pre-registered expectation |
|---|---|---|
| H1 | Does R cut the worst absolute calibration gap of the **return-touch** which-way odds? | **Yes**, on most markets. A monotone rescale can only help a proper score when the odds are systematically off in one direction, and the live bands say they are. Expected median reduction 0.5–1.5 pp |
| H1b | Same for the **inside-touch** which-way odds and the **big-move** odds | **Little to gain**: inside gaps already sit at a 1.92 pp median with 2 of 40 over 3 pp. Registered so a null there is readable, not as a hoped-for pass |
| H2 | Does a regime-aware R (adding `rvday`) beat the static R? | **Guess, labelled a guess**: yes on return touches. The live over-call appeared in a quiet mid-December stretch, and the outcome bar is set from the day's *forecast* σ, so a forecast that runs high mechanically produces "said > happened". If this is right, the static layer will under-fix |
| H2b | Is the residual gap explained by **forecast-σ bias** rather than the touch model? Descriptive: the day's realised variance against the day's forecast σ², against the per-day gap | **Guess**: partly. If it is mostly this, the fix belongs in the ladder, not here, and H1 passing would be papering over it |
| H3 | Does the live over-call persist on sessions the engine has not yet seen? | **Not predicted.** 5 sessions cannot tell. Registered as a forward record precisely so the answer is not read off the sample that prompted the question |
| | **THE GATE** | Per market and per cell: G1 **and** G2 **and** G3 below. Counted: **VALIDATED ≥ 28 of 40**, partial 20–27, **NULL < 20** — the family's bar (§53, §54). G4 and G5 are study-wide and block every verdict word |
| | **THE MIRROR** | A rescale that improves calibration must not improve it by flattening toward the base rate. The mirror is the **refinement term**: the ladder's monotonicity and the lift over the benchmark (G3) must survive. A layer that fixes the gap by throwing away the ranking fails |

**The gates, each enforced** (owner's rule, 2026-12-13 — every computed check that can fail the claim is part of the verdict):

- **G1 — reduction.** Worst `mean_abs_gap_pp` after R < before R; 95% range of the reduction clear of 0; both halves the
  same sign. **Materiality: the reduction must be ≥ 0.5 pp** (below that no market changes flag status).
- **G2 — absolute.** After R, worst gap **≤ 3.0 pp**, the threshold the page already flags on. A market that passes G1 but
  fails G2 is reported as "improved, still flagged", and does not count toward the 28.
- **G3 — no loss of skill.** Log-loss lift over the benchmark must not fall: 95% range of the change clear of **−1.0 pp**.
  Reported with the band ladder (lesson 25), which must stay monotone.
- **G4 — positive control, from outside the pipeline.** Synthetic probabilities drawn with a **known** temperature
  T₀ ∈ {1.3, 1.6} must be recovered within the bootstrap range; and on already-calibrated synthetic probabilities the
  layer must return T ≈ 1 (range covering 1) and **no** gap reduction. Failing either voids the study.
- **G5 — placebo.** Outcomes shuffled within date: R must produce no lift over the benchmark and no gap reduction clear
  of 0. A gap reduction on shuffled outcomes means the layer is reading the test rows.
- **G6 — Mincer–Zarnowitz (descriptive, no pass weight).** Bias (intercept) and efficiency (slope) reported separately,
  before and after, so the *kind* of error is named rather than just its size.

## 5. Power — what this design can and cannot find (required)

Planned n is the §54 walk-forward out-of-sample count per market, read from the existing tables (no setup outcome read).

| Cell | Planned n per market | Sessions | Design effect | MDE (80%, α per §6) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| Return which-way, per market | 7,200–9,400 (median ≈ 8,500) | ≈ 1,520 | session block | **from the G5 placebo SE**, `mdeFromCI` | ≥ 0.5 pp | POWERED if MDE ≤ 0.5 pp |
| Inside which-way, per market | 19,300–21,600 | ≈ 1,520 | session block | as above | ≥ 0.5 pp | POWERED if MDE ≤ 0.5 pp |
| Big move, per market | as the touch rows | ≈ 1,520 | session block | as above | ≥ 0.5 pp | POWERED if MDE ≤ 0.5 pp |
| H3 live pooled | ≈ 194 touches a session, 40 markets | **TBD, ≥ 60** | session block | 2.80 × SE(daily share) | ≥ 3 pp | **UNDERPOWERED by design today** |

**The gap statistic has no closed-form SE**, so the MDE is taken from the **G5 placebo run** (control vs control, which
reads no real setup outcome) with `mdeFromCI`, and the table is completed from it **before any real gate is read**. The
rule stands as written: **a market whose MDE exceeds 0.5 pp is UNDERPOWERED by design for that cell**, is reported as
such, and does not count toward the 28 in either direction.

**H3 is underpowered today and is registered as a forward record, not scored now.** 5 sessions of a pooled, heavily
cross-correlated daily share cannot separate a 10 pp over-call from sampling noise; the effective unit is the session, and
there are five. It is scored when the forward sample reaches **60 sessions** *and* the MDE computed from the observed
daily dispersion is ≤ 3 pp, whichever is later. Score date recorded in the register row.

## 6. Multiplicity — how many cells, and the corrected bar (required)

- **Scored cells.** Three families × 40 markets = 120 market-cells for H1/H1b, plus 120 for H2. Each market-cell's own
  pass is **conjunctive** (G1 ∧ G2 ∧ G3, each needing a 95% range clear of 0 and both halves): already stricter than Holm,
  so **no further correction within a market-cell**.
- **Across markets**, the verdict is a **count against a fixed bar (≥ 28 of 40)**, fixed before the run, not a
  search for significant markets. The chance baseline for 28/40 at a 50% per-market pass rate is < 0.002
  (`chanceBaseline`), and is reported.
- **H2 is a second family.** Its 120 cells are corrected against H1's by **Holm at α = 0.05 on the two family-level
  statistics** (the counts), not cell by cell, because the H2 question is "does the regime term beat the static layer"
  — one comparison per cell, pre-specified, one term.
- **Disaggregation** (per rung, per hour, per line family) is **descriptive only**, reported with **BH at q = 0.10** and
  its chance baseline, and is never a result — at most a candidate for its own prereg.
- **Bootstrap ranges → p-values** for the corrections via `pFromCI` (normal approximation), stated as such.
- **Promotion bar.** This never sizes or gates a position (§7), so the |t| ≥ 3 live-trading bar does not apply. It gates
  what a **page prints**, and the bar for that is G1–G3 as written.

## 7. What this does NOT test (required)

- **Direction.** Nothing here says which way price goes. §44 closed that (NULL, 0 of 4: the arrow's margin adds nothing
  over "always call breakout"). A better-calibrated `pw` is a better *base rate*, not a signal.
- **Tradability.** No trade, no cost, no R. `vol-line-touch-layers` measured that separately: every touch trade loses
  after spread (−0.09 to −0.19 R), and the best model's top fifth still loses. Recalibration changes none of it.
- **Cause.** It does not test that the line makes price do anything. §54 part 3 is the live answer: price bounces at real
  lines about as often as at fake ones (NULL for both sets).
- **The engine's inputs.** No input is added to the engine. H2's `rvday` term enters the *recalibrator*.
- **Whether S should be live on inside touches.** §54 measured S over N on inside touches as a reported-only secondary
  and it passed 40 of 40 on **ranking**. Re-reading the tables for this prereg shows S is **worse calibrated than N on 22
  of 40 inside and 28 of 40 return markets** — S buys ranking and pays in calibration, which is why the flagged count rose
  from 27 (N) to 30 (S). Promoting S is therefore **not** a free upgrade and is deliberately **not** proposed here. It is
  re-opened only after this study says whether a recalibrated S beats N on both counts at once.

## 7b. QA exemptions

**QA exemption:** `MISALIGNED` — the BE1–BE10 chain is scored on the family's frozen window **2020-10-01 → 2026-12-01**,
past the 2026-08-21 lockbox cut, as §48, §51, §52, §53 and §54 all were, on the owner's go. The lockbox manifest
(`forge/lockbox_manifest.json`) freezes the layer-3 **ladder** files (`forecastLadderParams*.js`, `har800_sigma.mjs`,
`forecastSigma.js`, `forecastLadder.js`); the vol-line touch engine is not among them. **Stated plainly: sessions
2026-08-21 → 2026-12-01 are no longer a clean holdout for this engine**, because §48–§54 have already scored it on them.
The only genuinely unseen data for this engine is post-2026-12-01, which is why **H3 is a forward record** and is scored
on sessions from 2026-12-17 only.

**Disclosure, not an exemption:** the live over-call that motivates H3 (said 34.6% vs happened 24.2%) was **seen before
registration** — the owner showed it in the 2026-12-16 session. H3 is therefore not a blind test of that sample and does
not score it. It scores forward sessions only, from the day after registration.

## 8. What each verdict changes (required)

**H1/H2 pass (≥ 28 of 40)** → bank `vts-touch-calibration` as `validated`; the layer is frozen and exported beside
`params.ret.which` the way `be10_freeze.py` does, the touch panel prints recalibrated odds, and the per-market
"typical miss" figure and the `HOTR` warnings on `vol-line-live.html` are regenerated from the new gaps. A **forward
record** is opened (protocol step 7) — banking validated says it passed on the sample it was scored on, not that it works.

**H1/H2 null (< 20)** → bank as `null`. The page stops implying the odds are readable as levels: the touch panel keeps
the ranking language and the scorecard, and says plainly that the numbers are a ranking whose level is off by the
flagged amount. The `HOTR` warnings widen to every flagged market rather than the three listed today.

**Underpowered** → bank as `underpowered`, with the MDE per cell. What would make it testable is stated in the results
file: more sessions, or the forward record alone.

**H2b descriptive** → if the residual gap tracks forecast-σ bias, that is a finding **about the ladder**, not the touch
engine, and gets its own register row rather than a fix here.

**H3 (forward)** → scored at the date in the register row. If the live gap is real and larger than the backtest gap, a
layer fitted on history is the wrong instrument and the results file must say so rather than shipping it anyway.

---

## Amendments

### A1 — 2026-12-16 — PRE-RESULTS

**No real outcome had been computed.** G4 was built and run first, on synthetic data only, as registered. Running it
showed something the prereg should have said and did not: **the gap statistic has a noise floor.** A decile gap
computed on *perfectly* calibrated probabilities is not 0, because each decile's happened-share is a finite sample.
On the synthetic generator it reads:

| rows | median worst gap, perfectly calibrated | p90 |
|---|---|---|
| 20,000 (an inside-touch market) | 0.84 pp | 1.20 pp |
| 8,500 (a return-touch market) | 1.28 pp | 1.59 pp |
| 970 (the live forward sample, pooled) | **4.20 pp** | **5.14 pp** |

This is the `chosen_calibrated_to_noise` mistake the 2026-12-13 mechanics audit found across the ladder-v2 and
exhaustion-v2 studies — a floor computed and then not gated — so it is added here **before** any real gate is read:

1. **Every market reports its own floor**, by parametric bootstrap from its own fitted probabilities
   (`calib_common.floor_from_P`: draw `y ~ P`, which makes `P` true by construction, and recompute the worst gap).
   The synthetic floor above is indicative only, because the floor depends on the base rates and on how spread out
   the probabilities are.
2. **G2 is read against that floor.** The 3.0 pp bar stands as registered, because it is the threshold the page
   already flags on, but a market whose floor-adjusted headroom (`gap − floor`) is under the 0.5 pp materiality bar
   is reported as **UNDERPOWERED by design for G2**, not as a pass or a fail. On the numbers above that is likely to
   catch most inside-touch markets, whose median worst gap is 1.92 pp against a floor near 0.84 pp.
3. **The floor is reported beside every gap in RESULTS.md**, so no gap is quoted as if the statistic bottomed at 0.

This can only make the study harder to pass, never easier.

It also sharpens H3 without changing it: at 970 rows the floor is already about 4 pp, so the live scorecard's
decile gaps are nearly all statistic at that sample size. The forward record's score date stands.

### A2 — 2026-12-16 — PRE-RESULTS

**No real outcome had been computed.** G5 was written and self-tested before the real run, and the self-test failed —
on the gate as registered, not on the code. **The registered G5 mark was wrong**, and it is re-specified here. What
§4 said:

> **G5 — placebo.** Outcomes shuffled within date: R must produce no lift over the benchmark and **no gap reduction
> clear of 0**.

Two errors in that, both found by running it:

1. **"No gap reduction" is the wrong null.** Shuffling makes the odds uninformative, and for uninformative odds the
   *correct* calibration is to flatten them to the base rate — so a layer that works **must** show a large reduction
   there. On the self-test it did: gap 23.4 → 3.8 pp. Reading that as a failure would have voided a sound study.
2. **A within-date shuffle is not a leakage test.** It permutes inside each session and so **keeps the day-level
   signal** — a quiet day stays quiet for every touch in it. Odds that know the day therefore beat the pooled base
   rate under it honestly (self-test: lift +0.37% [0.03, 0.72], with no leakage present). Only a **full** shuffle,
   across sessions as well as inside them, leaves nothing to know.

G5 is therefore:

- **G5a (the mark, blocks every verdict word).** Outcomes permuted across **all** rows. The recalibrated odds, fitted
  on the calibration window and applied to the test rows, must carry **no log-loss lift over the calibration window's
  base rate**: the 95% range must not sit clear of 0. A positive lift is the layer reading the test rows.
- **G5b (the mark, and the source of the MDE).** The **calibrated-input null**: draw `y ~ P`, which makes `P` true by
  construction, fit the layer on the calibration side and measure the gap reduction on the other. The honest answer is
  0; the 95% range must cover it, and the spread is the study's MDE (`calib_common.null_from_P`). This replaces the
  shuffle as the MDE source, because it holds the probabilities at their real spread and the sample at its real size.
- **Reported, never a mark**: the within-date shuffle, and the gap reduction under either shuffle.

Self-test figures (synthetic, `analysis/output/vts-touch-calibration/g5_self_test.json`): full shuffle lift
−0.30% [−0.62, −0.00] (no leakage); within-date +0.37% [0.03, 0.72] (honest, as above); calibrated-input null mean
−0.05 pp, range [−0.42, +0.14], **MDE 0.436 pp**, inside the 0.5 pp materiality bar. The real per-market MDE is
computed the same way from each market's own `P` and fills the §5 table before any real gate is read.

Both amendments tighten the study. Neither was made with a real outcome in view: G4 and G5 are synthetic by
construction, and the research chain's row tables have not been read on this branch.

### A3 — 2026-12-19 — POST-HOC (results seen)

**The first full run completed and was audited before any verdict was written. The audit found implementation faults
that make three of the four cells measure something other than the engine the desk ships, and a fourth fault that
understates the study's own uncertainty. This amendment records them and the corrections. Every change here makes the
study harder to pass or less conclusive; none makes it easier.** The 2026-12-19 run is therefore **void** and is not
scored. The corrected run replaces it.

**F1 — two of the four cells recalibrated a differently-regularised model.** `run.py` passed `nb = len(cols)` to
`C1.fit_pred`, where `nb` is how many leading columns are scaled by `BASE_W = 10` after standardising (a 100× weaker L2
penalty, `c1_calibration.py:265-277`). The chain fits the same big-move model with `nb = len(old)`
(`be10_which_return.py:112`), and `len(slim) = len(old) + 4`. So both `*_big` cells recalibrated a **less regularised**
model than the one the engine ships, and their `gap_raw_worst` was not the engine's calibration gap: EURUSD return
2.472 against the chain's 2.078, EURUSD inside 0.904 against 0.787. The which-way cells were unaffected, because there
`len(cols)` happens to equal the chain's `nb`. **Corrected**: `nb` is now passed explicitly and matches the chain.

**F2 — the inside which-way cell recalibrated model N, not the shipped S.** `be10_summary.json` records `use: "S"` and
`S_beats_N_inside: 40 of 40`, and the only shipped which-way engine files are the S ones. `run.py` used `W.BASE` (N) for
the inside tag. The choice is not cosmetic: GOLD inside N 2.059 vs S 2.029, NQ inside N 1.824 vs S 2.321.
**Corrected**: both tags now recalibrate S. Only the **return which-way** cell of the void run measured the shipped
engine correctly (2.979 against the shipped 2.97).

**F3 — the MDE, and so the `powered` flag, was taken from outcome noise alone.** A2 made `null_from_P` the MDE source.
It resamples only the outcomes (`y ~ P`) with `P`, the dates and the fit held fixed, so it measures Bernoulli noise and
**not** the session-clustered variation that this study's own date-block bootstrap measures for the same quantity.
Measured ratio of the two standard errors: **4.00× on return/which** (0.717 pp vs 0.170 pp) and 2.86× on inside/which;
the binary cells agree (1.09×, 0.90×). The reported median MDE on return/which was 0.478 pp; from the study's own
bootstrap SE it is **2.01 pp**, four times the 0.5 pp materiality bar. **This is the correction that changes the verdict
word**: a 0-of-40 result against a bar the design cannot resolve is UNDERPOWERED, not NULL. **Corrected**: `mde_pp` is
now `2.8 × ` the date-block bootstrap SE (the same 2.8 convention A2 used); `null_from_P` is kept and reported as
`mde_null_only_pp`. A2's choice of it as *the* MDE source is hereby superseded. Also noted: `null_from_P` uses 25 reps
(≈14% relative error on the SE itself) and the same seed in every market, so its 40 values were never independent.

**F4 — G5a is not a working leakage control, and no placebo exercises the walk.** Three findings, all measured:
(a) in the binary arm, a full shuffle drives the Platt slope to ~0, so the "recalibrated" odds *are* the base-rate
benchmark and the lift is identically zero — across 40 markets `lift_pct` ranges 0.00 to 0.04 in both big cells, so
**the gate cannot fail**; (b) in the 3-class arm the temperature runs to 2.18–3.58, flattening toward uniform, so the
lift is strongly negative (−0.12 to −6.59 pp) whatever the pipeline does; (c) most important, G5a shuffles the
**already-computed** out-of-sample predictions and fits one layer on the pooled rows in-sample — it never re-runs
`pass_blocks`, so the engine walk, the block boundaries and the cross-fit, the only parts that could leak, are never
exercised by any placebo in this study. **Recorded, not repaired**: a real placebo means running shuffled labels through
the full walk, which is the cost of the study again. Until one exists, **no verdict from this study may be reported as
backed by a leakage control**; `G5a_degenerate` is now written into every binary cell so the output says so itself.
Lookahead was separately checked and is clean: the block test windows tile with no overlap, the cross-fit uses
calibration rows only, and `rvday` is normalised with calibration-window statistics.

**F5 — the worst-of-three is a difference of two maxima.** `_worst3` takes `max` over the three one-vs-rest gaps
independently before and after the layer, and the winning class switches in 3 of the 6 cross-checkable cells. The
statistic is monotone so this cannot flip the sign when all three classes improve, but it **hides per-class
improvement**: on GOLD return at T = 1.3 the *rejected* gap falls 2.89 → 2.45 while the reported worst rises
2.98 → 4.36. **Corrected**: the per-class gaps before and after, and a `worst_class_switched` flag, are now recorded in
every 3-class cell and reported beside the worst. The worst-of-three remains the registered statistic and the gate.

**F6 — a verdict-printing bug.** `summarise.py` tested `len(under) + len(unpow) > n/2` on two **overlapping** sets, so a
market underpowered on both counts was counted twice. On the void run that printed `inside_big` as UNDERPOWERED
(11 + 10 = 21 > 20) where the union is 18 and the same rule gives NULL. **Corrected**: the union is used. (A second
`summarise.py` fault, a median that indexed a filtered list at the unfiltered midpoint, raised `IndexError` rather than
printing a wrong number, and is also fixed.)

**What stands unchanged.** G4 recovers the planted temperature from outside the pipeline (1.3 → 1.2955, 1.6 → 1.5945,
1.0 → 0.9966 with no gap reduction) and the planted Platt slope (a·a0 = 1.0084); the row join reproduces the chain's
stored odds to 3 dp in all six cross-checkable which-way cells; no rows are dropped by this study; the units are right
throughout; and the walk is free of lookahead. The faults are in **which model was recalibrated**, **how the
uncertainty was measured**, and **what the placebo tests** — not in the plumbing that joins prices to outcomes.

**A design finding the audit surfaced, which no correction removes and which the corrected run must report.** The layer
minimises NLL while the gate reads the worst-of-three decile gap, and on the chain's own odds the two optima differ
with the NLL optimum on the wrong side (gap-minimising T vs NLL-minimising T: GOLD inside 0.99 vs 1.05, GOLD return
1.04 vs 1.10, EURUSD return 1.13 vs 1.24). Applying the NLL optimum *fitted on the test rows themselves* already raises
the worst gap above its T = 1 value in 4 of the 6 cross-checkable cells. That is what `oracle_beats_raw: false` records,
and it is a statement about the registered design, not about any bug: **a layer fitted to maximise likelihood is not
fitted to minimise the statistic this study gates on.** It is reported as a result of the corrected run, not amended away.

---

## RESULTS — run <YYYY-MM-DD>

*Nothing above this line changes after the run. Amendments go in an `## Amendments` section above this one, each dated and
tagged `PRE-RESULTS` or `POST-HOC (results seen)`; a post-hoc amendment can only demote or describe.*

# move-leads-vix — does bond volatility (MOVE) lead equity volatility (VIX), or do they move together?

**Pre-registered 2026-12-17, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `move-leads-vix` (one scored question; the mirror runs beside it as a control, not as a claim) |
| Branch | `claude/move-leads-vix` |
| Register row | `plans/RESEARCH_REGISTER.md` → `move-leads-vix` |
| Data | ICE BofA MOVE daily close (Yahoo `^MOVE`, 2002-11-12 →) and VIX daily close (FRED `VIXCLS`, 1990 →). Overlap used: **2002-11-12 → 2026-08-21**, 5,879 common trading days. Ends at the lockbox cut. |
| Seed | `20261217` (every script in this study) |
| Uncertainty | Stationary block bootstrap, block 21 trading days (month block, amendment A1), B = 2,000. Newey–West HAC (lags = h) for overlapping-window cells. |
| Scripts / outputs | `scripts/move-leads-vix/` → `analysis/output/move-leads-vix/` |
| Harness | Own script. `js/harness/runStudy.mjs` is built around instrument price bars and a setup/outcome shape; this is a two-series information-coefficient study on index closes, so the harness would be fought rather than used. Bootstrap and FDR come from `references/stats-defaults.md` defaults. |

---

## 1. The claim (required)

From the rewritten Quantitative & Macro course, stated in two lessons:

- Lesson 11, Tier 2 (MOVE Index): *"Treasury volatility index. Bond market's VIX. **Elevated MOVE often precedes equity vol spikes**."*
- Lesson 11, Tier 5 (MOVE Index): *"Bond volatility. **Often leads VIX at macro turning points.** MOVE spikes preceded March 2023 banking stress."*
- Lesson 10, March 2023 key observations: *"**MOVE led VIX**: Rate volatility spiked before equity volatility. This was fundamentally a rates/duration crisis."*

Put as a question: **does a move in MOVE at day `t` carry information about the change in VIX over `t+1 … t+h` that VIX's own persistence does not already contain — and is that information asymmetric, i.e. larger in the MOVE → VIX direction than in the VIX → MOVE direction?**

**Edge source** (method lesson #4): if real, this is *information diffusion across segmented markets* — rates-vol desks repricing a macro shock before equity-vol desks do. The other side would be equity-vol market makers slow to mark a rates-driven risk. It would persist only if that segmentation is real and costly to arbitrage. A priori this desk's prior is weak: the three nearest tests (below) all found contemporaneous coupling rather than a lead.

**This study does not score a trading rule.** It scores whether a lead exists at all. A rule would be a separate prereg.

## 2. Why it is not already settled (required)

Nearest Evidence Book entries, and why this is a different question:

| id | verdict | why this is not that |
|---|---|---|
| `credit-leads-equities` | **null** (2026-10-19) | Same *family* — a cross-asset "X leads equities" claim, scored as direction and vol-beyond-persistence at 1/5/20 sessions — but a different X (credit spreads, not rates vol) and a different Y (equity index returns and realised vol, not implied equity vol). Its `use` field warns against writing that credit moves first; it says nothing about MOVE. |
| `rates-pivot` (ledger lines on 15-minute rate pivots) | **null**, well powered | Found rates *levels* and equities move in the same bar (+0.23 at M15), not in sequence. That is the level channel; MOVE is the *volatility* channel, which the course claims separately. |
| `oil-breakeven-lag` | **null** | Same "a quiet link will catch up" shape, different series. Confirms the desk's prior that cross-asset lags here tend to be zero. |

None of them tests MOVE against VIX. No register row, on main or on any of the 25 active branches, covers it (`research_status.mjs`, 2026-12-17).

**Why it is worth testing rather than assuming.** The claim is currently live on this desk's own surfaces as hedged wording (`today.html` MOVE tooltip and the stocks/bonds divergence card, both saying "untested on this desk"). It is either worth stating with a number or worth retiring. The course asserts it from **one episode** (March 2023), which is exactly the evidential weight that produced `credit-leads-equities`' folklore.

## 3. Definitions, fixed in advance (required)

- **MOVE**: Yahoo `^MOVE` daily close. Index points. No revisions.
- **VIX**: FRED `VIXCLS` daily close. Index points.
- **Alignment**: both are same-session closes. A day enters the sample only if both series print. The predictor is known at the close of `t`; the outcome window begins at `t` and runs to `t+h`, so it never includes a bar the predictor already saw.
- **Predictor, spec A (change)**: `x_t = log(MOVE_t) − log(MOVE_{t−1})`.
- **Predictor, spec B (level)**: `z_t` = z-score of `log(MOVE_t)` against its own trailing 252 trading days, computed from data up to and including `t` only.
  (Two specs because a statistic on a latent vol proxy depends on the window — method lesson #10. Both are reported; neither is chosen after the fact.)
- **Outcome, target 1 (direction/size)**: `y_{t,h} = log(VIX_{t+h}) − log(VIX_t)`, `h ∈ {1, 5, 20}`.
- **Outcome, target 2 (spike)**: `s_{t,h} = 1` if `max(VIX_{t+1..t+h}) / VIX_t ≥ 1.20`, else 0. The 20% threshold is fixed here and not swept.
- **Persistence control**: every cell is scored on the **residual** of `y` after regressing it on the VIX's own recent change (`log(VIX_t) − log(VIX_{t−5})`) and, for target 2, on the same control via logistic regression. The claim is explicitly *beyond persistence*; an uncontrolled correlation would mostly restate that vol is autocorrelated.
- **Statistic**: Spearman rank information coefficient (IC) between predictor and persistence-residual outcome. For target 2, the lift in spike probability between the top and bottom quintile of the predictor.
- **Halves**: 2002-11-12 → 2014-12-31 and 2015-01-01 → 2026-08-21.
- **March 2023 episode**: 2023-03-01 → 2023-03-31, the dates the course's claim is drawn from.

## 4. Hypotheses, expectation first (required)

**Expectation before running:** no lead. The desk's three nearest results all found same-window coupling, and both series respond to the same macro shocks within a session. I expect a large contemporaneous correlation and an IC near zero once persistence is controlled. I am registering this because "I expect nothing" is not evidence, and because the claim is currently on our pages.

| # | Hypothesis | Pass requires |
|---|---|---|
| H1 | MOVE carries information about the next `h` days of VIX, beyond VIX's own persistence | IC ≥ **+0.03** with a bootstrap CI excluding 0 |
| H2 | An elevated MOVE raises the probability of a VIX spike in the next `h` days | top-minus-bottom quintile lift ≥ **+5 pp**, CI excluding 0 |
| — | **THE GATE** | A cell passes only if **all** of: (a) IC ≥ 0.03 (or lift ≥ 5pp) with CI excluding zero; (b) **same sign and above bar in BOTH halves**; (c) survives BH-FDR q = 0.10 across the 12 primary cells; (d) beats its **60-session-lagged placebo** (placebo IC must sit outside the real cell's CI); (e) **survives dropping March 2023** — if the cell only passes with the source episode in, it is reported as CONTEXT, not VALIDATED; (f) the **asymmetry condition** below. |
| — | **THE MIRROR** | The same machinery run in reverse: **VIX → MOVE**, same horizons, specs, targets and controls. A genuine lead is asymmetric. **Asymmetry condition:** the MOVE → VIX IC must exceed the VIX → MOVE IC at the same horizon by at least 0.03, with non-overlapping bootstrap CIs. If both directions score alike, the finding is a **common factor, not a lead**, and the verdict is CONTEXT however large the ICs are. |

**Positive control** (method lesson #1), run before the real cells and reported with them:
1. *Known effect, from outside the pipeline*: a synthetic MOVE series built as `0.15 × y_{t,1} + noise` — a planted lead of known size. The pipeline must recover IC ≈ 0.15 ± its own CI.
2. *Known-zero*: MOVE's own values shuffled within each calendar year. The pipeline must return IC ≈ 0.
Most likely assumption to break: that the persistence residual is the right control — if the 5-day VIX change is itself contaminated by MOVE, the control removes part of the signal and the test is conservative. Stated here so a null is read as "no lead beyond this control", not "no relationship".

**Contemporaneous reading, reported but not scored:** lag-0 correlation of the two daily log changes, whole sample and by half. This is description, not a hypothesis, and cannot pass or fail anything.

## 5. Power — what this design can and cannot find (required)

Control-sample figures, computed 2026-12-17 on the control series only (no lagged relationship was computed — the template permits control SDs for this table):

| | |
|---|---|
| Scoreable days | **5,879** (2002-11-12 → 2026-08-21) |
| SD of 1-day `dlog(VIX)` | **0.0740** |
| SD of 5-day `dlog(VIX)` | 0.1450 |
| SD of 20-day `dlog(VIX)` | 0.2323 |

Minimum detectable IC (≈ 1.96/√n):

| Horizon | n (overlapping, HAC) | MDE | n (non-overlapping) | MDE | Can it reach the 0.03 bar? |
|---|---|---|---|---|---|
| h = 1 | 5,878 | **0.026** | 5,878 | 0.026 | **Yes** |
| h = 5 | 5,874 (HAC, lags 5) | ~0.026 inflated by HAC | 1,175 | 0.057 | Overlapping yes; non-overlapping **no** |
| h = 20 | 5,859 (HAC, lags 20) | ~0.026 inflated by HAC | 293 | **0.115** | Non-overlapping **no** |

**Said plainly:** h = 1 is the only horizon where a non-overlapping design can find an effect at the desk's 0.03 bar. h = 5 and h = 20 are scored on overlapping windows with Newey–West (lags = h) as the primary, with the non-overlapping version printed beside them as the robustness check (method lesson #11). **Where the non-overlapping version cannot reach the bar, that cell is reported UNDERPOWERED, not NULL**, however small the point estimate. A null at h = 20 from 293 observations would not be a null.

## 6. Multiplicity — how many cells, and the corrected bar (required)

**Primary, scored and corrected: 12 cells** = 3 horizons × 2 predictor specs (A change, B level) × 2 targets (direction, spike), all in the MOVE → VIX direction.

Correction: **Benjamini–Hochberg, q = 0.10**, over all 12. A cell that clears its own CI but not BH does not pass the gate.

**Not added to the correction, and not claims:**
- the 12 mirror cells (VIX → MOVE) — they are the asymmetry control;
- the 2 positive-control cells;
- the 12 placebo cells;
- the lag-0 correlations.

These are all *printed*, every one, pass or fail (owner's rule, 2026-12-13: every computed gate is an enforced gate). No cell is added, swept or re-specified after the first result is seen. The spike threshold (1.20), the quintile split, the persistence control window (5 days) and the z-score window (252 days) are all fixed above and are not swept.

## 7. What this does NOT test (required)

- **The intraday lead.** Yahoo serves MOVE as a daily close only (`js/dataCatalogue.js` records this trap). The March 2023 claim is partly intraday — "rate vol spiked before equity vol" within days or hours — and a daily-close study cannot settle that. A null here does not refute an intraday lead; it refutes a daily one.
- **The conditional claim.** The course hedges: *"when the stress is a rates story, rate vol moves first."* Conditioning on "a rates story" is a second, harder question needing a regime definition fixed in advance. Not tested here. Named as the natural follow-up, under its own prereg, and **only if this one does not already answer it** — a strong unconditional lead would make it moot.
- **Equity returns.** Only equity *implied vol* is the outcome. Nothing here says anything about index direction.
- **Causation.** An asymmetric IC is consistent with a lead; it does not establish one. The course's own Lesson 11 asks for Granger causality, out-of-sample stability and an economic rationale, and this design supplies the second and third but only a rank-correlation version of the first.
- **Live tradability.** No costs, no execution, no instrument. MOVE is not directly tradable by this desk.

## 7b. QA exemptions

None. The study ends at the lockbox cut, registers before the run, and is powered at h = 1.

## 8. What each verdict changes (required)

| Verdict | What changes on the desk |
|---|---|
| **VALIDATED** | The `today.html` MOVE tooltip and the stocks/bonds divergence card may state the lead **with its number and horizon**, replacing the current "untested on this desk" wording. A ledger entry records which horizons passed. Still not a trading rule — that needs its own prereg. |
| **NULL** (well powered) | The current hedged wording stays, and a ledger entry says MOVE does not lead VIX at a daily horizon beyond persistence — the companion to `credit-leads-equities`. `js/liveClaimGuard.test.mjs` gains a BANNED entry so no page can later drift into asserting it. The course's Lesson 10/11 notes in `education/intake/raw/cog-course-v2/` get a line recording that we tested it. |
| **UNDERPOWERED** | Name the horizons that could not be reached and what sample would reach them. No wording changes anywhere. |
| **CONTEXT** | The likely outcome if the two series co-move strongly but symmetrically: the desk may say "bond vol and equity vol move together, and neither leads" with the contemporaneous number, and the asymmetry figure is recorded so nobody re-opens it as a lead. |

---

## Amendments

### A1 — 2026-12-17 — PRE-RESULTS

Bootstrap block raised from **10 to 21 trading days** (a month block), and B stays 2,000.
`references/stats-defaults.md` sets the default block as "the outcome horizon or 20 sessions, whichever is longer; a
month block (≈ 21 sessions) for daily-or-slower studies". Both series here are strongly autocorrelated implied-vol
indices, so a 10-day block would understate the uncertainty, which biases **towards** a false pass. The h = 20 cells
would also have had a block shorter than their own horizon. No outcome had been computed when this was changed.

### A2 — 2026-12-17 — POST-HOC (results seen)

Two changes, both of which **demote or describe only**; neither turns a fail into a pass.

1. **The gate was coded two-sided; corrected to signed, as registered.** §4 states H1 as `IC >= +0.03` and H2 as
   `lift >= +5pp` — both directional. The first implementation tested `abs(stat) >= bar`, which let two
   **negative** cells through as "passes". The prereg governs, so gates (a) and (b) now require the registered
   sign. This makes the test **stricter**, and the pass count falls from 2 to 0. The wrong-signed cells are
   reported as observations, never as passes.

2. **A post-hoc level diagnostic was added**, because the registered persistence control is a CHANGE control,
   `log(VIX_t / VIX_{t-5})`, which does not hold VIX's own LEVEL. MOVE and VIX co-move at lag 0 (+0.241
   Spearman), so a MOVE level-z is partly a VIX level-z, and VIX mean-reverts from a high level. That alone
   would produce a negative IC with nothing to do with MOVE. The diagnostic runs VIX's own level-z against
   future VIX, and re-runs MOVE's level-z additionally residualised on VIX's level-z. Result: the wrong-signed
   cells collapse to zero (§RESULTS). This **demotes** an observation; it promotes nothing.

This is a design weakness worth naming for the next study in this family: a level-spec predictor needs a level
control, not only a change control.

### A3 — 2026-12-18 — POST-HOC (results seen)

Corrections from the repo's mandatory pre-null bug audit (`bug-audit` agent). It returned **FAULT FOUND** on
four items; **none changed a scored estimate**, and all four are fixed. Every change here demotes or
describes.

1. **results.json was not the output of `run.py`.** The first run wrote the research-protocol fields
   (`cells`, `verdict`, `ranAt`, ...) with a separate script afterwards. That reshape silently dropped
   `half1`, `half2`, `nw_t`, `first` and `last`, so gate (b) could not be checked from the banked file, and a
   re-run would have overwritten it with a shape `research_qa` cannot read. `run.py` now emits the schema
   itself.
2. **`data.first` was a hand-written number that matched nothing in the pipeline.** It read 2003-02-12; the
   true first scored dates are 2002-11-19 (spec A) and 2003-11-25 (spec B). Now derived from the cells.
3. **The non-overlapping arm reported phase 0 only, and phase 0 was the extreme.** A non-overlapping grid is
   one of h disjoint subsamples; the audit measured phase 0 at the maximum or minimum of the phase
   distribution in all three cells whose CI excluded zero (`A_change h20 direction` +0.107 against a phase
   mean of −0.002; `B_levelz h20 direction` −0.240 against −0.175; `A_change h5 spike` −6.21 against +0.42).
   Every phase is now swept and reported as mean and range. The two single numbers RESULTS.md quoted have
   been removed. The gate does not score this arm, so the 0-of-12 headline never depended on it.
4. **The attenuation figure was overstated, in the direction that softened the null.** "~17% conservative"
   compared a single noise draw against the *Pearson* correlation implied by the construction, while the
   statistic scored is a *Spearman*. Measured over 200 draws at three planted sizes against the Spearman the
   construction implies, attenuation is **~8–9%**, flat across sizes. A true +0.03 reads ≈ +0.027, not +0.025.

Also fixed, which cleared the QA block: the cached `series.csv` is now fetched only to the lockbox cut. The
study never scored a row past it, but the cache's extent was what `research_qa` read as the scored extent.

**Limitation recorded:** the audit was **not blind**. It was pointed at this prereg for the registered
definitions, and §4 states the expectation while RESULTS.md stated the verdict. A future audit should be
briefed with the definitions quoted, not with a link to the registration.

## RESULTS — run 2026-12-18 (first run 2026-12-17; re-run after the bug audit)

*(not yet run)*

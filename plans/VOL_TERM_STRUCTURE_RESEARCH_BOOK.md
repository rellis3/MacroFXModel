# Volatility term structure research book: vol state, its speed and acceleration, and how expansions resolve

Started 2026-11-29. Slug: `vol-term-structure` (sub-studies get `vol-term-structure-<track><n>`, e.g.
`vol-term-structure-a3`). Status: **design**. Nothing has been run and no outcome data has been looked at.

This book is the one working document for the programme. We work through it chapter by chapter. Every chapter that
scores an outcome gets its own register row and prereg under `research-protocol` before it runs. The book holds the
plan, the definitions and the decisions; preregs and results hold the numbers.

**Guiding rule (owner, 2026-11-29):** don't set out to find a profitable strategy. Set out to **disprove** the
hypothesis. First establish whether the vol term structure, its speed and its acceleration carry information that the
existing models don't. If they do, study how that information resolves. If they don't, stop before building another
complicated indicator.

---

## 0. Source material

### 0.1 The conversation with C.OG (verbatim, as the owner pasted it, 2026-11-29)

> **Me**
> Evening. Tell me to bog off, I understand as this maybe to Close to your chest to answer.
>
> When you are trading forecast, you enter fades as well as continuation i believe?
> i did lots of analysis on how to understand fade vs continuation at an entry zone hence the above message on meta
> labeling etc. Gone through multiple ideas and everything doesnt seem to add anything. Am i right in thinking your
> decision of direction is probability based on historical analytics, assume mixed in with correlation and causation
> of yeilds/credits/macro data?
>
> Or are you a wizard?
>
> **Cog**
> The way I actually translate it into a system
> Isn't just by a simple continuation/fade
> I use the forecaster as a single layer within a several layer structure
>
> So rather than the actual ' alpha engine' it's more of an information layer
>
> And rather than just the vol zones, I create an actual vol distribution
> So from 1-5 min all the way to 1-4 weeks
> Then you can also do first derivatives
> So rather than saying volatility is x
> We can say what is the rate of change of volatility
> And then second derivative
> How fast is the rate of change in volatility itself actually changing
> So rather than the alpha coming from the fades/ continuations
> The change between volatility regimes offers big opportunities
> If there's a significant increase in short term volatility relative to the longer term baseline
> Then you have an indication of a developing vol event
> So you're potentially pre positioning before large breakouts or large mean reversion
> Then from all of the above you can solve historically for what tends to lead to what
>
> As certain characteristics you can now define will point to a mean reversion opportunity vs continuation opportunity

Filed 2026-12-05 as `education/cog-snippets.md` §16.

### 0.2 What the message claims, split into testable parts

| # | His words | Our construct | Track |
|---|---|---|---|
| M1 | "the forecaster as a single layer … more of an information layer", not the "alpha engine" | Vol work gives context (size, state), not direction by itself | all; C is where it pays |
| M2 | "an actual vol distribution … from 1-5 min all the way to 1-4 weeks" | Realised vol at about 6 horizons per instrument, each as a percentile in its own history (the *vol surface*) | A1-A3 |
| M3 | "first derivatives … the rate of change of volatility" | Speed: Δ log σ_h over a lag, smoothed | A3 |
| M4 | "second derivative … how fast the rate of change … is changing" | Acceleration: Δ speed, smoothed | A3 |
| M5 | "the change between volatility regimes offers big opportunities" | State transitions, not states, are the object of study | A4 |
| M6 | "a significant increase in short term volatility relative to the longer term baseline → a developing vol event" | Ignition: short/long vol ratio (seasonally adjusted) crosses a threshold | A5, B1 |
| M7 | "pre positioning before large breakouts or large mean reversion" | Ignition predicts that a large move follows, before it says which kind | A5, B |
| M8 | "solve historically for what tends to lead to what … characteristics … point to a mean reversion opportunity vs continuation" | Conditional distribution of resolution types given the state at ignition | B2-B4 |

Open: we don't know his exact horizons, his smoothing, what "baseline" means (a long realised window? a forecast?) or
whether his derivatives are taken in clock time or in bars. Section 9 lists the questions to put to him. Until then
we sweep those choices as families and correct for the search.

### 0.3 How the plan was put together

1. Claude's first answer (this session, `/cog` explain mode) set out eight chapters and the split between **magnitude**
   (how big the next move is) and **resolution** (which way it goes).
2. A second AI reviewed that answer. It agreed with the split and the chapters and made five points. They are taken on
   board as follows:

| Review point | What we changed |
|---|---|
| "Almost certainly predicts magnitude" was too confident | Restated as a hypothesis with a kill gate (A5). Vol persistence makes it plausible; the question is whether the *term structure plus derivatives* adds anything beyond HAR and our production forecaster, which already use several horizons |
| Seasonality has to be removed by instrument, time of day, weekday, session and scheduled events | A2 is now a full chapter with its own validation check |
| Outcome labels need mathematical definitions before anything is looked at, and reversal ≠ return to VWAP | B2 defines five labels with a priority order; VWAP and anchor reversion are kept separate |
| The four earlier tests Claude cited had to be shown with ids, files and numbers | §2 gives ledger ids, prereg paths and results for every related test, plus four more that turned up while checking |
| Split into three tracks (forecast / resolution / application) so a good vol forecast isn't mistaken for a trading edge | Adopted: Tracks A, B, C, with gates between them |

3. A ChatGPT version of the same programme (owner upload, 2026-11-29, "Volatility State, Transition & Resolution
   Research Programme" v1.0) mostly matches this book. These parts of it were adopted:

| From the ChatGPT plan | Where it went |
|---|---|
| Gate 0 (data) and Gate 1 (the state can be measured reliably in real time) before any forecast test | §1 decision tree, A1, A3 |
| State the exact quantity being differentiated (vol level, the short/long ratio, or a standardised score) | A3 (both are carried, named separately) |
| A readable 2×2 map: compression / ignition / established expansion / cooling | A4 |
| Calibration of the P50/P75/P90 quantile forecasts, not just a point loss | A5 |
| GARCH(1,1) on the benchmark ladder | A5 |
| An explicit *ambiguous* label instead of forcing one when barriers are hit in the same bar | B2 |
| A price-only / momentum baseline in Track B, since an ignition is a move that has already happened | B3, B5 |
| Add context feature groups one at a time and measure each increment | B4 |
| Interpretable models first (frequency tables → multinomial logit → GAM), with calibration plots | B3 |
| Overlapping labels: purging and embargo in walk-forward splits | §4 |
| Check that the lockbox really hasn't been touched before the final step | §4 |
| More questions for C.OG (estimator, normalisation, the output form, the intended use) | §9 |

   Its "verify the prior experiments" caution is answered by §2.

---

## 1. Hypotheses

Each track has a null we try to keep, and a gate that has to be passed before the next track opens.

| Track | Question | Null to beat | Gate to move on |
|---|---|---|---|
| **A. Forecasting** | Do the vol surface's level, slope, speed and acceleration forecast future vol (and the chance of a vol event) better than the existing models? | Forecast skill = HAR-RV on the same horizons, and = the production forecaster for daily range | A5 below |
| **B. Resolution** | When vol ignites, does the state at ignition change the distribution of what happens next (continuation, reversion, reversal, fizzle)? | Resolution mix in a given state = the mix at matched placebo ignitions (same hour, same vol level, no ignition) | B5 below |
| **C. Application** | Does knowing the state improve real decisions (sizing, stops, filtering existing signals, direction) net of costs? | Equal sizing / fixed stops / unfiltered signal / random entries in the same state | C-chapter bars |

**Decision tree:**

- Gate 0, data: coverage, duplicates, DST seams, rolls and bad ticks pass the A1 checks, or fix the data first.
- Gate 1, state: the A3 variables can be computed in real time with no revision and are stable to small changes in
  smoothing. Otherwise keep only the ones that are.
- A fails → record the null, decomposed by component (rule: a null gets decomposed). **Amended 2026-11-29 (§12,
  amendment 4): Track B still runs.** C.OG's claim is about regime changes and how moves resolve, not about beating
  HAR at forecasting vol, so B gets its own test against placebo ignitions and a price-only baseline.
- A fails, B passes → a **resolution layer** without a magnitude edge: C3-C4 in the B5 cells, no C1 sizing claim.
- A passes, B fails → the result is a **sizing and filter layer** (M1, "an information layer"). Go to C1-C2 only.
  Don't build a direction engine.
- A and B both pass → C1-C3, including direction trades in the cells where B separated.

---

## 2. What the repo has already tested (checked against `js/deskEvidence.js`, 2026-11-29)

These are our designs, one input each; none of them is a veto. The "fair test?" column says whether it tested *this*
idea as framed in §0.2.

| Ledger id | Verdict | Prereg / results | What it found | Fair test of this idea? |
|---|---|---|---|---|
| `vol-curve-front` | **validated** (2026-10-04) | `forge/VOL_CURVE_FRONT_PREREG.md`, `analysis/surfaces/VOL_CURVE_FRONT_RESULTS.md` | The *implied* front slope VIX9D/VIX says whether NQ/SPX production range lines are too tight or too wide: days past hl p75 (design 25%) calm 18-19%, dear 32-33%, z ±5-6, and not just the event calendar. Follow/fade trades on it fail | **Yes for A, on implied vol.** This is direct evidence that a short/long term-structure slope carries magnitude information. Our question is whether the *realised* surface does the same intraday, across FX and gold, and whether speed/acceleration add to it |
| `vix-second-derivative` | underpowered (deflated from validated 2026-11-28) | `forge/VIX_CALCULUS_PREREG.md`, `analysis/output/vix-calculus/RESULTS.md` | d²R/dt² at extremes: 0 of 8 cells. dR/dt of VVIX/VXN top decile → Nasdaq 20d +0.23 SD [+0.08, +0.39], passes its own Holm, fails the 82-cell family Holm | **Partly.** Daily implied series, direction outcome, Nasdaq only. The second derivative found nothing there; it is still untested on intraday realised vol for magnitude |
| `vix-beta-change` | underpowered (deflated 2026-11-28) | `forge/VIX_NASDAQ_BETA_PREREG.md` | C.OG's dR/dt of the VIX-per-Nasdaq ratio, bottom decile → Nasdaq 5d +0.21 SD, fails family Holm | Related construct (speed of a vol ratio), different object |
| `event-vol-ramp` | underpowered (2026-11-14) | `forge/EVENT_VOL_RAMP_PREREG.md`, `analysis/output/event-vol-ramp/RESULTS.md` | A rise in VIX9D/VIX over the 2 sessions before FOMC/CPI/NFP adds +0.03/+0.04 event-day range per SD (MDE 0.11); carried by NFP. On ordinary days a rising front goes with a *slightly narrower* range | **Narrow first look at M3** (speed of an implied slope, daily, event days only). Too few events. Note the ordinary-day sign: speed and level can point opposite ways |
| `vmc-nq-vol-transition` | null (2026-10-31) | `forge/VMC_NQ_VOL_INCREMENT_PREREG.md`, `analysis/output/vmc-nq-vol-increment/RESULTS.md` | Cipher B adds ≤0.2% Brier skill for a vol onset (next 12 bars range in the top 20% for that NY half-hour) | **No for the construct** (a price oscillator, not a vol variable). **Useful for design:** the onset target, seasonal by half-hour, and the finding that price alone recognises the current state (AUC 0.88). Our A5 onset target can reuse it |
| `regime-picks-rule-atr` / `-hmm` / `-chain` | null / underpowered / null (2026-11-15) | `forge/REGIME_PICKS_RULE_PREREG.md` | 13 markets, 20k sessions: every rule (fade p50 line / follow / Asia break) loses net of spread in every ATR or HMM regime | **No.** Regime *level* picks a *fixed rule*. No slope, speed, acceleration or transitions; daily lines, not ignition events |
| `meta-labelling` | underpowered (2026-11-15) | `forge/META_LABELLING_PREREG.md` | A second-stage classifier on the bias-learner's daily call learned "trade the indices"; no selection within a group | **No.** It labels right/wrong on a direction call. Track B labels resolution types and conditions on the vol state first |
| `meta-label-proper`, `meta-label-yield-spread`, `meta-label-trust-lines` | null (2026-10-06/07) | `forge/META_LABEL_PROPER_PREREG.md` etc. | Vol-state features added nothing to the yield-spread book (ablation −0.021/+0.000); the forest failed its own sanity check | **No.** Same reason, and the sanity check failed, so it's uninformative |
| `overnight-vol-regime-nq` / `-gold` | underpowered (2026-11-02) | `forge/OVERNIGHT_VOL_REGIME_PREREG.md` | Risk-adjusted overnight return is flat across RV20 percentile regimes; a large effect is ruled out | Shows that vol level doesn't change risk-adjusted *drift*: what you'd expect if vol is a size layer (M1) |
| `level-context-engine` H5 | context (2026-11-26) | register row | A fast ladder (range used quickly) gives +12pp continuation at the line | **Pointer for B:** pace into a level relates to continuation. This is momentum; the level part is unproven |
| `gold-calc-upgrades` | validated (corrected 2026-11-26) | register row | HAR-CJ plus GVZ beats the export by −2.8% on gold; pre-open hour −1.2% | **Sets the A5 benchmark for gold:** the bar is the upgraded forecaster, not plain HAR |

Also related: `plans/VOL_EXHAUSTION_RUNBOOK.md` (the per-instrument reach ladder plus exhaustion read, started
2026-11-18). Track A's daily-horizon work must not duplicate it. A5's daily cell uses that runbook's best forecaster as
its benchmark, and B2's *time to exhaustion* should share its definitions.

**Summary of prior evidence:** an implied short/long slope predicts range (validated). Speed of implied slopes and
ratios gives faint, underpowered direction hints. The one second-derivative test found nothing. Nobody here has tested
the **intraday realised** surface, **transitions**, or **resolution types after ignition**. Those are open.

---

## 3. What the wider literature says

These are cited from memory and haven't been checked this session. Verify the details before quoting them in a
results file.

| Finding | Source | Bearing |
|---|---|---|
| Realised vol at daily, weekly and monthly horizons forecasts future RV well and simply (HAR-RV) | Corsi (2009), *J. Financial Econometrics* 7(2) | The A5 benchmark. HAR already is a term-structure model: slope only adds through nonlinearity or conditioning |
| Different horizons reflect different participants (heterogeneous market hypothesis) | Müller, Dacorogna et al. (1997), *J. Empirical Finance* | The economic story for M2 |
| Intraday vol has a strong U/W-shaped time-of-day pattern in FX and equities; it has to be removed before reading short-horizon vol | Andersen & Bollerslev (1997, 1998), *J. Empirical Finance*; *J. Finance* (DM/$ announcements) | Why A2 exists |
| Jumps and continuous variation can be separated (bipower variation); jumps forecast differently | Barndorff-Nielsen & Shephard (2004), *J. Financial Econometrics*; Andersen, Bollerslev & Diebold (2007), HAR-CJ | B4 split; HAR-CJ already validated on gold |
| Realised quarticity changes how much to trust an RV reading (HARQ) | Bollerslev, Patton & Quaedvlieg (2016), *J. Econometrics* | A3/A5: speed readings are noisier when RV is measured badly |
| Vol-managed portfolios earn from sizing, not from calling direction | Moreira & Muir (2017), *J. Finance* | Supports M1 and the "A yes, B no → sizing layer" branch |
| Whether returns trend or revert depends on the horizon and has weakened over time | Lo & MacKinlay (1988), *RFS* (variance ratios) | B2 efficiency/variance-ratio labels; expect direction to be hard |
| Triple-barrier labels, meta-labelling, purged walk-forward | López de Prado (2018), *Advances in Financial Machine Learning* | B2 labels, C splits |

---

## 4. Data and rules

- **Instruments:** core set EURUSD, GBPUSD, GOLD, NQ (FX majors, a metal, an index: different session structures).
  Mirror set after the core: USDJPY, SPX500, then the 13-market panel used by `regime-picks-rule`.
- **Bars:** M1 mid for vol; bid/ask M1 (`data/m1_bidask`, 2016-10 →) for any costed trade in Track C.
- **Window:** 2016-10 → **2026-08-21**. Later sessions are the lockbox (`forge/LOCKBOX_PROTOCOL.md`), touched once at
  the very end. Discovery / validation split by date inside the window, fixed in each prereg.
- **Sessions:** London calendar date, `london22` (data-rules item 1). σ for daily scaling from NY-close bars
  (item 2).
- **Point-in-time everything:** seasonal profiles, percentiles and thresholds from trailing data only (item 4). A
  full-sample percentile is lookahead.
- **Overlap:** intraday features and forward windows overlap heavily, so bars are not independent observations.
  Use session-block / date-clustered bootstrap, and purge plus embargo (at least the longest label horizon) between
  walk-forward folds. Report effective n (independent sessions or events) next to raw n.
- **Lockbox check:** before the final step, confirm in `forge/LOCKBOX_PROTOCOL.md` (and its access log, if any) which
  instruments' post-2026-08-21 sessions are still untouched. A lockbox someone has already looked at is not a lockbox.
- **Calendar:** `calendar_events.csv` (→ 2026-07-02) + `calendar_events_nasdaq.csv` (2026-07-03 →), via
  `load_calendar()`. Note the open RE-RUN row `ff-calendar-2023-date-shift`: don't use FF tags for 2023+ until it's
  fixed.
- **Implied vol (NQ/SPX only):** CBOE VIX9D/VIX/VXN in `analysis/surfaces/cboe/`, so A5 can ask whether realised adds
  beyond implied.
- **Data access blocker (2026-11-29):** this cloud session has no M1 cache and the saved OANDA keys return 401. Options
  are to fix the OANDA token, add R2 read keys, or run the scripts on the laptop. Needs owner.

---

## 5. Track A: forecasting (do this first)

### A1. Build the realised vol surface

- Horizons (registered family): **5m, 30m, 2h, 1 session, 1 week (5 sessions), 4 weeks (20 sessions)**, matching
  "1-5 min all the way to 1-4 weeks".
- Estimator: sum of squared 1-minute log returns over the window, then √. Bipower variation alongside (for B4).
  Skip weekend and closed-market minutes. For index CFDs, mark the 22:00-23:00 London closed hour.
- Two clocks: rolling (every minute, trailing window) for the intraday horizons; session-close stamps for 1d/1w/4w.
- **Check before going on:** coverage per instrument per year, the share of minutes missing, and a spot check that
  session √(sum r²) tracks the Parkinson high-low estimator at a stable ratio over time. No outcomes are looked at
  here.

### A2. Remove seasonality (the trap the review flagged)

Short-horizon vol at 08:00 London or 14:30 London is high every day. Without this step the model learns the clock.

- Diurnal profile per instrument × minute-of-day: trailing median of |r| (or r²) over the last N sessions (N family
  20/60/120), keyed on the **clock that matters for the instrument**: London for European opens, New York for US
  opens and data. The 2-3 weeks a year when US and UK DST differ are where a single-clock profile goes wrong; check
  them separately.
- Multiplicative factors for **weekday**, **session** (Asia / London / NY / overlap) and **scheduled event windows**
  (event type × minutes from release, from the calendar; tags after coverage are `unknown` and excluded).
- Deseasonalised return: r̃ = r / profile(minute, weekday, event). All A3+ variables use r̃.
- **Validation:** after adjustment, mean r̃² by minute-of-day should be flat (report the max/min ratio before and
  after), and the A3 slope variable's autocorrelation at lag 1 day should show no daily cycle. If the adjustment
  doesn't flatten it, stop and fix it before A3.

### A3. State variables and the noise threshold

For each horizon h, from deseasonalised RV:

| Variable | Definition | Reads as |
|---|---|---|
| Level `L_h` | percentile of log RV_h in its own trailing 1-year history | "volatility is x" |
| Slope `S_{a,b}` | log RV_a − log RV_b for short a, long b (registered pairs: 5m/2h, 30m/1d, 2h/1w, 1d/4w) | short-term vol against the baseline (M6) |
| Speed `V_h` | EMA-smoothed Δ log RV_h over lag ℓ | rate of change (M3) |
| Acceleration `A_h` | Δ of `V_h` over the same lag, smoothed | how fast the rate of change is changing (M4) |
| Slope speed / acceleration `V^S`, `A^S` | the same two operations applied to the slope `S_{a,b}` rather than to one horizon's level | how fast short vol is pulling away from (or back to) its baseline |

Always state which series is differentiated. `V_h` (speed of one horizon's vol) and `V^S` (speed of the short/long
gap) are different variables and are logged as separate members of the family.

- Smoothing span and lag are a **family to sweep** (e.g. ℓ ∈ {h/2, h, 2h}, EMA span ∈ {3, 5, 10} steps). Each choice is
  logged in the prereg and counted in the multiplicity correction.
- **Noise threshold** (C.OG's method): for each variable, the absolute value below which the forward outcome
  distribution can't be told apart from the unconditional one. Estimate it on discovery data by comparing the forward
  RV distribution above and below the cutoff, against a shuffled-in-time placebo. Below the threshold the variable is
  set to "neutral".
- **Collinearity check:** report how correlated `S`, `V`, `A` are with each other and with `L`. If acceleration is
  95% explained by speed and level, it isn't a separate variable. This is the first place the hypothesis can die
  cheaply.

### A4. Regime map and transitions (M5)

- Readable first cut (short horizon vs long horizon, each high/low against its own percentile history):

| Short | Long | Name |
|---|---|---|
| low | low | compression |
| high | low | ignition / local shock |
| high | high | established expansion |
| low | high | cooling / post-event |

  Each cell then gets a speed tag (rising / falling / flat beyond the noise threshold) and an acceleration tag.
- Finer version: level tercile × slope sign (above/below its own noise threshold) × speed sign gives 18 cells,
  or fewer if A3 shows that some variables are redundant.
- Per instrument and pooled: a **transition matrix** at each horizon step, plus how long each state lasts (dwell
  time) and the typical paths (e.g. calm/flat → calm/rising → high/rising → high/falling).
- This chapter describes, not tests: it is "what tends to lead to what". A finding here becomes an A5 or B hypothesis.
  No outcome other than the next state is looked at.

### A5. Does it forecast? (the first kill gate)

Targets, each at the matching forward horizon:
1. Forward deseasonalised RV at 30m, 2h, 1 session, 1 week (QLIKE and MSE on log RV).
2. **Vol onset:** P(next-window range in the top 20% for that time slot over its trailing 20 sessions), Brier skill.
   This reuses the `vmc-nq-vol-transition` target.

Models, nested:
- B0 persistence; B0b GARCH(1,1) (the live layer's own model family); **B1 HAR-RV** on the same six horizons (deseasonalised); B2 the production / runbook forecaster for
  the daily cell (HAR-CJ+GVZ for gold); B3 for NQ, B1 + VIX9D/VIX.
- M1 = benchmark + slope terms (nonlinear: decile dummies or a spline, since linear slope is already inside HAR);
  M2 = M1 + speed; M3 = M2 + acceleration.

Also score the P50/P75/P90 range quantiles: pinball loss, plus calibration (does a p75 get passed about 25% of the
time, *by state cell*?). The known failure of the export ladder is regime-conditional miss (`plans/VOL_EXHAUSTION_RUNBOOK.md`),
and a state variable that fixes calibration by regime is useful even if average loss barely moves.

**Gate (to fix exactly in the prereg):** M1 or M2 beats its benchmark out of sample by a pre-set skill margin (e.g.
≥1% QLIKE or ≥1% Brier skill) in **both** halves, on at least 3 of 4 core instruments, after Holm across the family.
Acceleration (M3 vs M2) is judged separately. It's possible for slope and speed to pass while acceleration fails, as
it did in `vix-second-derivative`.

- Pass → Track B opens, and C1-C2 are open.
- Fail → bank NULL / UNDERPOWERED with the component breakdown (which of L/S/V/A and which horizon came closest).
  ~~Stop the programme.~~ Amended 2026-11-29 (§12, amendment 4): Track B runs either way; only C1 sizing closes.

---

## 6. Track B: resolution (where the fade-or-continuation question lives)

~~Opens only if A5 passes.~~ Amended 2026-11-29 (§12, amendment 4): opens after A4 and the A5 verdict whatever that
verdict is, with its own pre-registration and gate (B5). Still needs the owner's go, like every run.

### B1. Ignition events

- Ignition = the slope `S_{a,b}` (deseasonalised) crosses above threshold k, from below its noise threshold. Registered
  family: k ∈ {1.5, 2, 2.5, 3} × the pairs from A3.
- **Refractory period:** no new ignition on the same instrument for H bars after one (stops overlapping events from
  inflating n).
- Ignition direction d = sign of the return over the ignition window (a bars).
- Anchor P₀ = price at the start of the ignition window; session VWAP from 00:00 London as a second anchor.
- **Entry reference** = open of the bar *after* the trigger bar (data-rules item 4: nothing decided in bar j uses bar
  j's close).
- Placebo ignitions: same instrument, same minute-of-day, same level tercile, slope below threshold, drawn at random
  from other sessions.

### B2. Outcome labels (fixed before any outcome is looked at)

Units: σ_H = expected (deseasonalised) vol over the holding horizon H, from A1 at entry. Barrier width m, horizon H and
tolerance ε are registered families (e.g. m ∈ {0.5, 1, 1.5} σ_H; H ∈ {30m, 2h, rest of session}; ε = 0.1 σ_H).

Labels are checked **in this order**; the first one that matches wins:

| Label | Definition | Notes |
|---|---|---|
| **Continuation** | +m·σ_H in direction d is reached before −m·σ_H, within H | the breakout |
| **Reversal** | −m·σ_H against d is reached first **and** price closes beyond P₀ in the −d direction at some point before H | a move through the start of the ignition and on; not the same as reversion |
| **Reversion to anchor** | price comes back within ε of P₀ before either barrier, and neither barrier is hit by H | the ignition is undone, no follow-through either way |
| **Reversion to VWAP** | same, using session VWAP instead of P₀ (scored as a separate label, not merged) | the review's point: VWAP and the ignition anchor are different things |
| **Fizzle** | no barrier and no reversion within H, \|net move\| < 0.25 σ_H | split by forward RV: *fizzle-quiet* (RV falls back under baseline) vs *chop* (RV stays high, no displacement) |

Continuous measures recorded alongside the labels:
- **Time to exhaustion:** bars until `S_{a,b}` falls back below 1 (or below k/2).
- Efficiency ratio over H: |net| / Σ|r|.
- Variance ratio VR(q) over H.
- MFE and MAE in σ_H from the real M1 path.

If both barriers fall in the same M1 bar, the event is labelled **ambiguous** and counted, not forced into a class.
Report the ambiguous share. For trade scoring in Track C, the worst-case order (adverse first) is the headline and the
optimistic order is a sensitivity.

### B3. Conditional distributions: "what tends to lead to what"

- For each ignition, the state just before it (from A3): level, slope at other horizon pairs, speed and acceleration
  of the ignition slope, and the longer-horizon trend (1d/1w return in σ).
- Read the **distribution** of labels and continuous measures by state cell, with counts and intervals, against:
  1. the unconditional ignition mix;
  2. placebo ignitions (same hour, same level);
  3. a **price-only baseline**: the same labels predicted from the ignition-window return and pace alone. An ignition
     is a move that has already happened, so the vol state has to add something beyond the move itself.
- Model order: frequency tables → multinomial logit → GAM if the relationships look non-linear. Fit on discovery data,
  score on validation data with log loss, Brier and reliability by probability bucket. Flexible models (boosting) only
  once labels and features are frozen.
- Candidate separators, to register ahead of time (none of them proven):
  - acceleration sign at ignition (accelerating vs already decelerating);
  - level when the ignition starts (an ignition from calm vs from already-high vol);
  - agreement across horizons (short slope with the 1d/4w slope also rising, vs short alone);
  - ignition direction vs the 1-week trend;
  - pace into the ignition (`level-context-engine` H5 pointer).

### B4. Why it resolves that way: jumps, events and external factors

- **Jump vs diffusive** ignition: the bipower share of RV in the ignition window. One jump (news) vs a steady build.
- **Scheduled event or not:** event-window ignitions are their own block and never pooled silently.
- **External factor at the same time** (C.OG's "external factor with an economic link"): a move in US 2y yields,
  credit spreads (HYG), DXY or VIX inside the ignition window. Ask whether the ignition is confirmed cross-asset or is
  isolated to one instrument. The source has to be point-in-time intraday for this to count; daily-close data can only
  set the regime.
- **Add context groups one at a time** and measure each increment over the vol-only model:
  1. session;
  2. price structure (VWAP distance and slope, prior-session high/low, sweeps);
  3. jump/event;
  4. cross-asset/macro;
  5. positioning (COT, OI: slow, regime only).
  A group that doesn't add is dropped. Never credit the vol idea with a combined model's skill.

### B5. Gate

Resolution mix in at least one pre-registered state cell differs from the placebo mix **and** beats the price-only
baseline out of sample (e.g. continuation share
±8pp, or a chi-square at Holm-adjusted p) in both halves and on at least 2 of 4 core instruments.

- Pass → C3 opens for those cells only.
- Fail → bank it decomposed. The programme is then a sizing/filter layer only.

---

## 7. Track C: application

All net of real bid/ask from `data/m1_bidask`, with MAE from the M1 path and dropped trades counted. Every backtest is
reported with optimistic and worst-case intrabar order, and the honest one is the headline.

| Chapter | Question | Benchmark | Opens after |
|---|---|---|---|
| **C1 Sizing** | Does sizing by the A5 forecast (vol targeting) cut drawdown / raise risk-adjusted return of existing systems? | equal sizing; sizing by the production σ | A5 |
| **C2 Stops and filter** | Does the vol state at entry improve stop width, or tell existing signals (gold line system, level-context engine, bias day trade) when to stand aside? | fixed σ stops; a random same-fraction stand-aside (the `meta-labelling` placebo) | A5 |
| **C3 Direction** | In the B5 cells, does a fade or follow at the entry reference pay? | random entries in the same state and hour; always-fade / always-follow | B5 |
| **C4 Interaction with levels** | Where ignitions start near a line (export ladder, VWAP σ bands, OI walls), does the resolution mix change? | ignitions away from any line | B5 |

C1/C2 are the most likely useful outcome even if direction is never predictable: "a model that knows when conditions
are changing, adjusts risk, and tells the existing signals when continuation or reversion is more likely".

---

## 8. Plan and timeline

Gated: a later phase doesn't start until the gate before it is decided.

| Weeks | Work | Ends with |
|---|---|---|
| 1-2 | Data access; A1 surface; A2 seasonality with its validation; A3 variables, collinearity, noise thresholds; A4 transition map (all descriptive, exploratory register row) | written descriptive report, and the A5 prereg |
| 3-4 | A5 forecast race, pre-registered | **Gate A** banked |
| 5-6 | B1-B4 on ignitions, pre-registered | **Gate B** banked |
| 7-8 | C1-C2 (and C3-C4 if B passed); mirror set | results banked; lockbox run once if anything validates |

Then 4-6 weeks of shadow implementation (behind a service flag, forward record) if the findings justify it. Live
calculations are untouched until the owner signs off.

Register rows: one `EXPLORATORY` row for A1-A4 (`vol-term-structure-surface`), then a registered row each for
`vol-term-structure-a5`, `-b`, `-c1`, `-c2`, `-c3`.

---

## 9. Questions to put to C.OG

Answers narrow the search families, which cuts the multiplicity penalty.

1. Is the "longer term baseline" a long realised window, or your forecaster's expected vol?
2. Do you take the derivatives in clock time or per bar, and how do you smooth them? (Second differences are very
   noisy.)
3. Do you adjust short-term vol for time of day before comparing it to the baseline?
4. When you say "characteristics … point to mean reversion vs continuation", which kind are they: the vol path itself
   (accelerating vs decelerating), cross-asset confirmation, where price sits against your lines, or all of these?
5. What holding horizon do you judge "breakout" or "mean reversion" over?
6. How do you estimate vol at each horizon (realised variance, a range estimator, ATR, HAR), and do you put the
   horizons on one scale before comparing them?
7. Do you differentiate the vol level itself, or the short/long ratio?
8. What does the layer output: a distribution, a regime label, or a lean?
9. Is it mainly for forecasting, filtering trades, sizing, or all three?

**Answered from our own results (2026-12-05; owner: "why are we asking cog what his work is, can we not see what we should be doing from the direction of the analysis").** Not sent. Each answer comes from what the data showed:

1. his forecaster. Expected change built from the forecaster explains 30-72% of vol change intraday vs mostly under 20% from raw realised change (L1); implied vol adds most at 1-2 weeks (IV1).
2. clock time on 5-minute marks; speed is stable from 30 min up, acceleration depends on the lag at every setting tried (A3, M4b), so we stop at speed.
3. yes. Without it the 5-minute horizon is pure clock (A2); the forecaster's time-of-day shape is most of the 1-4 h skill (L1).
4. none of them sorts direction. Vol path, horizon agreement, trend, jumps and releases sort whether a move resolves (reaches ±1σ) or fizzles, not which way (B1, U1, C2-C3b).
5. tried 1 h and 4 h (B1, U1, C3b); direction is ~0 at both, size holds at both. The horizon doesn't change the answer.
6. realised variance from 1-minute returns, each horizon as a percentile of its own history (A1, A1b), on the daily QLIKE base.
7. both. The level and the short/long gap each add to size odds (C1-C3b); the gap jump is the event that matters most for big-move odds.
8. a distribution (size odds: big move, range per regime, resolve vs fizzle). There is no reliable lean to output.
9. sizing and filtering (stand aside on fizzle-prone states, size up where big moves are likelier). Not direction forecasting.

---

## 10. Log

| Date | Entry |
|---|---|
| 2026-11-29 | Book started from the owner's DM with C.OG, Claude's `/cog` answer and a second AI's review. §2 checked against the Evidence Book. Data access blocked in this cloud session (no M1 cache, OANDA 401). Nothing run. |
| 2026-11-29 | Folded in the useful parts of a ChatGPT version of the plan (§0.3 item 3): Gates 0-1, the 2×2 state map, quantile calibration, GARCH benchmark, ambiguous label, price-only baseline, stepwise context groups, purge/embargo, lockbox check, extra C.OG questions. |
| 2026-11-29 | Phase 1 started on the laptop (register row `vol-term-structure-surface`, EXPLORATORY). **A1 done**: surface at 5m-4w plus bipower and Parkinson for EURUSD, GBPUSD, GOLD, NQ, 2016-10-03 to 2026-08-20 (the 2026-08-21 session is a 1-hour stub in the local cache, dropped). Gate 0 passes; the rules that failed as written are explained (missing minutes in quiet years = no-tick minutes; short Fridays in US/UK clock-mismatch weeks). **A2 built, validation FAILED**: the 5-minute max/min fell from 32-54x to 1.75 / 1.75 / 1.69 / 3.02 against a 1.5 rule, and the leftover is the 13:30 tails, Moderate releases pooled across clock times, calendar gaps and NQ open/close smoothing. Stopped before A3 as instructed; A3/A4 not started. Page: [vol-term-structure.html](../vol-term-structure.html). Report: `analysis/output/vol-term-structure-surface/REPORT.md`. Needs owner: how to fix A2 (questions box on the page). Note: the §4 data-access blocker applies to cloud sessions only; the laptop cache has all four instruments. |
| 2026-11-29 | **Data checks D1-D6 and A2 run 3 (owner go).** Prices match an independent download (`data/m1_bidask`, read only to 2026-08-20) on 100% of shared minutes (NQ 99.9999%); no impossible bars, no crossed quotes; calendar clock right wherever releases move price (45/47, 56/59, 33/40, 27/42 clear-reaction type-years; misses explained: NQ peaks at the 14:30 cash open, the FOMC group includes the press conference, 2020 CPI timestamps hand-checked correct). Fixed: five NQ US full-closure days removed. A2 run 3 FAILED the pre-written rule (top-1%-trimmed 5-min max/min <= 1.5 and daily-cycle bump < 0.05): EURUSD 1.41/0.053, GBPUSD 1.35/0.055, GOLD 1.54/0.098, NQ 3.91/0.151. As briefed: the 5-minute horizon is dropped and recorded as a limit of the method; A3 starts from 30 minutes. A3 brief written (section 11), waiting for go. |
| 2026-11-29 | **C.OG coverage review (owner request: "make sure we are testing all his ideas").** Every line of §0.1 checked against the plan (§12). Four gaps fixed as amendments: (1) his "1-5 min" short end is restored as a same-time-slot version of 5-minute vol (A2's whole-day flattening is not needed for it); (2) "pre positioning" gets a build-up variable (the short/long gap's speed rising while the gap is still small), since the B1 ignition fires only after the jump; (3) the baseline is tested two ways, longer-window realised vol and our forecaster's expected vol; (4) the A5 kill gate no longer stops Track B. Also: a 2-week horizon, and A1's distribution at each horizon is now described (`a1_distribution.py`). New briefs: A1b (how the timeframes relate) and A3 revised, both waiting for go. |
| 2026-11-29 | **A1b run (owner go).** Same-slot 5m passes its pre-written rule on all four (bump 0.029/0.030/0.037/0.037, hours 0.73-1.37), so 5m returns to A3 as slot-relative. Neighbouring timeframes correlate 0.6-0.8 and the shared-minutes arithmetic explains little; in high-4w regimes short vol is higher and wider; the ignition shape occurs on 0.5-1.6% of snapshots (5% if unrelated). B1's k family to be stated in vol-ratio units (1.5x ≈ top 5%, 2x ≈ top 1-1.7% at 30m+). |
| 2026-11-29 | **A3 run (owner go).** Live test passes exactly on all four (r~ rebuilt at each cut-off). Clock check at 30m: FX pass, gold 0.341 / NQ 0.313 fail → their intraday readings 'partly clock'. Stability: smoothing changes harmless (≥ 0.84), lag changes not: kept = speed at 1d-4w and the 1d/4w gap speed (all four), plus 30m and short-gap speed on gold/NQ; every acceleration fails (0.25-0.63) → dropped from A4, though it is NOT redundant (R² 0.49-0.94 < 0.95). Build-up fails stability (phi 0.27-0.66). Forecast baseline exists for all four, out of sample from 2020-08-24. |

---

## 11. Run briefs (owner rule, 2026-11-29)

C.OG on this kind of build: "You'll be in a really strong position with those new additions. It will take quite a
while to calibrate and set everything up though." Calibration is a long series of runs, so **before each run** we
write a short brief here (and on `vol-term-structure.html`) and wait for the owner's go. Each brief says, in plain
English: what we are testing, why it matters, what changed since the last run and why, the pass rule (fixed before
the run), what each outcome leads to, one idea worth learning from it, and the cost.

### Runs so far (written after the fact; from here on, briefs come first)

| Run | What we tested | Why | Outcome |
|---|---|---|---|
| A1 | Is the 1-minute data clean enough to build vol at six horizons? | Garbage in, garbage out: one clock error or duplicate feed moves every later number | Passed, with explained exceptions (quiet-minute gaps, short Fridays in clock-mismatch weeks) |
| A2 run 1 | Can a trailing time-of-day + weekday + Major-release adjustment make every minute look equally busy on average? | Without it, short-horizon vol mostly tells the time, and an "ignition" signal would just mean "it's 13:30" | Failed (EURUSD 1.63 vs <= 1.5); leftover bumps at release times |
| A2 run 2 | Same, with 8 release types and Moderate releases | Run 1's bumps were releases lumped together | Failed (1.69-3.02); leftover = surprise-size tails, Moderate releases pooled across clock times, calendar gaps, NQ open/close blur |

### Run 3 brief: A2, final fix round (PROPOSED, waiting for the owner's go)

**What we are testing.** Whether the daily rhythm can be taken out of 1-minute moves well enough that what is left
is *unusual* movement, for EURUSD, GBPUSD, gold and NQ, using past data only.

**Why it matters.** Everything after this is built on these adjusted moves: level, slope, speed, acceleration,
the four vol states. If the clock leaks through, the "vol is igniting" readings in A3-A4 would fire at 13:30
because it is 13:30, not because something unusual is happening. That would look like a finding and be nothing.

**What changes from run 2, and why:**

1. **Release factor by type *and* clock time.** Weekly jobless claims at 13:30 and oil inventories at 15:30 are
   both "Moderate US" but move markets very differently, and run 2 averaged them, so 13:30 was under-adjusted. These
   releases carried 41-84% of the leftover bump.
2. **Load lower-impact ("Standard") releases at the US data minutes.** 13-49% of the leftover was on days with no
   listed release at 13:30. Other releases sit at that minute but weren't loaded.
3. **No smoothing across known step changes** (NQ's 14:30 cash open and 21:00 close, the 08:00 London open). Run 2
   averaged each minute with its neighbours, which blurs a cliff edge into a slope and leaves a fake dip just before
   the open.
4. **Judge flatness two ways:** the plain average (as before) *and* a trimmed average that ignores the top 1% of
   days. Without the top 1% of days, EURUSD's worst slot was already 1.09.

**Pass rule (fixed now, before the run):**
- Main: trimmed (top 1% of days removed) busiest-to-quietest 5-minute ratio <= 1.5 on all four instruments, and the
  daily-cycle bump of the 5m/2h slope < 0.05 on all four.
- Also reported, not gating: the plain-average ratio (it will stay above 1.5 on surprise days, which is fine:
  a surprise *should* show up as unusual vol).
- This is the last fix round. Three rounds on the same data is already some tuning to the answer, so a fourth would
  not be believed.

**What each outcome leads to:**
- Pass on all four -> A3 starts (speed, acceleration and how much they overlap).
- Pass on FX and gold, fail on NQ -> A3 runs on the three that pass; NQ waits for a cash-session-only version.
- Fail broadly -> drop the 5-minute horizon and start A3 from 30 minutes (one release does far less to a 30-minute
  window than to a 5-minute one). Recorded as a limit of the method, not hidden.

**One idea worth learning: why the trimmed average.** A seasonal adjustment answers "how busy is 13:30 *usually*?"
It can never know that today's CPI will be a shock. Those shock days are exactly what the programme wants to catch,
so they should stay in the data as "unusual". Judging flatness on a plain average lets five shock days in ten years
fail the test; the trimmed average asks whether the *usual* day is flat, which is the adjustment's actual job. The
risk, and why it's written down before the run: you could keep trimming until anything passes. So 1% is fixed now and
won't change after the result.

**Cost.** About 30-45 minutes on the laptop (A2 for four instruments plus the checks); the page and report are
updated afterwards. Nothing is scored against future prices.

**Owner go, 2026-11-29:** "Do my A2 again and check the data is perfect." Run 3 goes ahead exactly as briefed above,
after the data checks below.

### Run 3 data checks brief (added at the owner's request, written before running)

**What we are testing.** Whether the prices and the release calendar that A2 relies on are right, using checks A1
did not do. A1 checked the price file against itself; these check it against a second, independently downloaded copy
and check the calendar against the market's own reaction.

| Check | What it asks | Why | Pass rule (fixed now) |
|---|---|---|---|
| D1 second source | Does every minute's mid close in the research file match the separate bid/ask download (`data/m1_bidask`, read only up to 2026-08-20)? | Two independent downloads agreeing is the strongest evidence that a price is real | ≥ 99% of minutes present in both files; of those, ≥ 99.9% match within 1e-6 (relative) |
| D2 bar sanity | Is every bar possible (prices > 0, high ≥ open/close ≥ low)? | An impossible bar is a corrupt row | zero violations |
| D3 frozen feed | Are there runs of ≥ 30 minutes with an unchanged price in 07:00-17:00 London? | A frozen feed looks like calm, and would read as low vol | on ≤ 0.2% of sessions (holidays excepted) |
| D4 bid/ask | Is ask ≥ bid on every minute? | A crossed quote is a bad tick | zero crossed minutes |
| D5 calendar clock | For each release type and year, is the busiest minute within ±90 minutes of the listed time at the listed minute (offset 0 or +1)? | If the calendar's clock is off by an hour in some years (as the ForexFactory file was), the release factor fixes the wrong minutes | every type × year with ≥ 5 releases peaks at 0 or +1 |
| D6 calendar coverage | How many releases per year per currency and impact level? | A year with half the usual releases means missing rows, which would leave 13:30 under-adjusted | no year below 50% of that series' median (2026 pro rata) |

**What each outcome leads to.** All pass → A2 run 3's result can be trusted. Any fail → it's reported first and fixed if
it can be, before A2 run 3 is judged.

**One idea worth learning.** "Perfect data" is never provable. What we can do is have the data fail in specific,
named ways and see whether it does. Cross-checking against an independent copy, and against how the market actually
reacted, catches errors that checking a file against itself never will.

### Run 3 outcome (2026-11-29)

| | Top 1% of days set aside: max/min (<= 1.5) | Daily-cycle bump (< 0.05) | Pass |
|---|---|---|---|
| EURUSD | 1.41 | 0.053 | no (bump by a hair) |
| GBPUSD | 1.35 | 0.055 | no (bump by a hair) |
| GOLD | 1.54 | 0.098 | no |
| NQ | 3.91 | 0.151 | no |

Broad fail, so the pre-written consequence applies: **the 5-minute horizon is dropped** (too clock-driven after three
rounds) and A3 starts from 30 minutes. Gold's plain average got worse in run 3 (1.69 -> 2.13, worst slot 15:15 London):
splitting releases by time of day leaves some slots with too few past releases. NQ's leftovers are the 13:30 data
minute and the hour after the cash close. Data checks D1-D6: see the section 10 log line and
`analysis/output/vol-term-structure-surface/tables/a0_data_checks_all.json`.

### A3 brief: level, slope, speed and acceleration from 30 minutes up (PROPOSED, waiting for the owner's go)

**What we are testing.** Whether level, slope, speed and acceleration of vol can be measured reliably, live, at
30m, 2h, 1d, 1w and 4w for EURUSD, GBPUSD, gold and NQ, and whether they really are four different things.
No forward outcome is scored. This only checks that the measuring tools work.

**Why it matters.** This is the cheapest place C.OG's idea can fail. If acceleration is just speed and level in
disguise, the second derivative adds nothing. A variable that changes its story when the smoothing changes slightly,
or that would have read differently live than in hindsight, can't support anything built on it.

**What we'll do, in order:**
1. **Is 30 minutes clean of the clock?** Run the same daily-cycle check that failed at 5 minutes on the 30m/1d slope,
   using the run-3 adjusted moves.
2. **Build the variables** from the run-3 adjusted moves: level (percentile in its own trailing year), slope
   (30m/1d, 2h/1w, 1d/4w), speed and acceleration of each horizon, and speed and acceleration of each slope, over the
   family lag {h/2, h, 2h} x EMA span {3, 5, 10} x h.
3. **Live test:** recompute everything on data cut off at three past dates (2019-06-28, 2022-03-31, 2025-01-31) and
   compare the values at each cut with the full-history values.
4. **Stability:** correlation between neighbouring smoothing settings (span 3 vs 5, 5 vs 10; lag h/2 vs h, h vs 2h).
5. **Overlap:** R^2 of acceleration on (level, speed), and on (level, speed, speed one lag earlier); correlations of
   all variables with each other.

**Pass rules (fixed now):**
- Clock check at 30 minutes: daily-cycle bump < 0.05 per instrument. A failing instrument is flagged and its intraday
  readings are labelled "partly clock". Its daily-and-up readings are unaffected.
- Live: every value at every cut-off matches the full-history value within 1e-9. Any mismatch means lookahead, and the
  run stops until it's fixed.
- Stable: a variable is kept only if it correlates >= 0.8 with each neighbouring setting.
- Separate: if (level, speed, speed one lag earlier) explain >= 95% of acceleration (R^2), acceleration is not a
  separate variable and is dropped from A4.

**What each outcome leads to.** All survive -> A4 uses all of them. Acceleration redundant or unstable -> dropped,
and A4 uses level, slope and speed (recorded as "C.OG's second derivative not separately measurable here"). Live test
fails -> stop and fix before anything else.

**One idea worth learning.** Each difference (vol -> speed -> acceleration) roughly doubles the noise relative to the
signal, because it subtracts two noisy readings. Smoothing fights the noise but adds delay: a heavily smoothed
acceleration may only turn after vol has already peaked, which defeats its purpose. That trade-off is why
acceleration is usually the first casualty, and why the neighbouring-settings test matters.

**Cost.** About 1-2 hours on the laptop.

---

## 12. C.OG coverage review (2026-11-29, owner request)

The owner asked to check C.OG's message (§0.1) line by line and make sure every idea in it is tested.

| His words | Where it is tested | Status |
|---|---|---|
| "a single layer within a several layer structure … an information layer" | Track C; decision tree (§1) | covered |
| "rather than just the vol zones, I create an actual vol distribution" | A1 (built), A1 description below, A1b | **was thin**: the shape at each horizon was never shown. Now described |
| "from 1-5 min" | A1 5m; dropped after A2 | **gap**: lost after A2. Amendment 1 |
| "all the way to 1-4 weeks" | 1w, 4w | small gap: no 2w. Amendment 5 |
| "first derivatives … the rate of change of volatility" | A3 speed | covered |
| "second derivative … how fast the rate of change … is changing" | A3 acceleration | covered |
| "the change between volatility regimes offers big opportunities" | A4 transitions | covered |
| "significant increase in short term volatility relative to the longer term baseline" | A3 slope, B1 ignition | covered for a realised baseline only. Amendment 3 |
| "an indication of a developing vol event … pre positioning before large breakouts or large mean reversion" | B1 ignition | **gap**: B1 fires after the jump, which is reacting, not pre-positioning. Amendment 2 |
| "solve historically for what tends to lead to what" | A4, B3 | covered |
| "characteristics … point to a mean reversion opportunity vs continuation" | B2-B4 | covered, but **at risk**: B could only open if A5 passed. Amendment 4 |

**Amendments (owner go, 2026-11-29):**

1. **Slot-relative short end.** 5-minute vol divided by its trailing 60-session median for the *same time slot*
   (hybrid clock key, point-in-time). This asks "is this 13:30 busier than a normal 13:30?", which needs no flat day
   profile, so A2's failure doesn't block it. 30m and 2h get the same version alongside the run-3 adjusted one. Tested
   in A1b; if it passes, 5m comes back into A3 in this form only.
2. **Build-up (pre-ignition) variable.** The short/long gap's speed is in its own trailing top 20% while the gap
   itself is still below its own trailing 80th percentile. Defined and checked (live, stable, how often) in A3. Whether
   it comes before large moves is a forward question for A5 (onset target) and a B1 event family, each pre-registered.
3. **Second baseline.** "Longer term baseline" is tested two ways: longer-window realised vol (as now) and our
   forecaster's expected vol for the day (hot vs forecast). A3 only checks that a point-in-time forecast history exists
   for all four instruments back to 2016, or that it can be rebuilt point-in-time from M1. It is used from A5 on.
4. **Track B no longer waits on A5.** HAR already uses several horizons, so failing to beat it at forecasting vol
   says little about C.OG's actual claim (regime changes say what kind of move is coming). §1 and §5-§6 are amended:
   B runs whatever A5 shows, with its own gate. C1 sizing still needs A5.
5. **2-week horizon** added (10 sessions).

### A1 description: the vol distribution at each horizon (2026-11-29)

`scripts/vol-term-structure/a1_distribution.py` → `tables/a1_distribution_<INSTR>.json`. Raw vol (not adjusted for
time of day) of every non-overlapping window, 2016-10-03 → 2026-08-20. No forward outcome, nothing fitted.

Width of the distribution, busy window ÷ quiet window (p90/p10):

| | 5m | 30m | 2h | 1d | 1w | 2w | 4w |
|---|---|---|---|---|---|---|---|
| EURUSD | 5.85 | 4.27 | 3.88 | 2.37 | 2.10 | 2.04 | 1.99 |
| GBPUSD | 6.01 | 4.36 | 3.92 | 2.20 | 2.00 | 1.93 | 1.84 |
| GOLD | 5.72 | 4.22 | 3.80 | 2.47 | 2.30 | 2.26 | 2.16 |
| NQ | 9.02 | 7.06 | 6.47 | 3.57 | 3.24 | 3.05 | 2.91 |

Tail, worst 1% ÷ median (p99/p50):

| | 5m | 30m | 2h | 1d | 1w | 2w | 4w |
|---|---|---|---|---|---|---|---|
| EURUSD | 4.9 | 4.2 | 3.8 | 2.5 | 2.1 | 2.1 | 2.1 |
| GBPUSD | 5.0 | 4.2 | 3.9 | 2.8 | 2.8 | 3.0 | 2.6 |
| GOLD | 5.8 | 5.0 | 4.4 | 3.4 | 3.3 | 3.1 | 3.1 |
| NQ | 7.7 | 6.5 | 5.6 | 3.7 | 3.4 | 3.4 | 2.7 |

Clustering, correlation of log vol with the next window:

| | 5m | 30m | 2h | 1d | 1w | 2w | 4w |
|---|---|---|---|---|---|---|---|
| EURUSD | 0.63 | 0.80 | 0.69 | 0.70 | 0.81 | 0.77 | 0.72 |
| GBPUSD | 0.61 | 0.80 | 0.70 | 0.71 | 0.79 | 0.73 | 0.65 |
| GOLD | 0.62 | 0.79 | 0.68 | 0.78 | 0.81 | 0.77 | 0.73 |
| NQ | 0.75 | 0.85 | 0.76 | 0.80 | 0.78 | 0.73 | 0.67 |

Read: short windows are much more spread out and fat-tailed (largely the clock at 5m-2h); vol clusters at every
horizon. Correction to the first chat read: the *median* scaled to a per-day figure rises with horizon (EURUSD 0.29 at
5m → 0.43 at 4w), but the *average* scaled per day is identical at every horizon (EURUSD 0.47), as it must be. The
rising median is only skew (a median sits below the average when there are big outliers), not a term-structure effect.

### A1b brief: how the timeframes relate to each other (PROPOSED, waiting for the owner's go)

**What we are testing.** Owner: "we need the vol distribution across multiple times to analyse the impact against each".
At the same moment, how does vol at each horizon relate to vol at every other horizon? And does the 5-minute short end
come back if each window is compared only with the same time slot on past days?

**Why it matters.** C.OG's signal is the gap between short and long vol. If two horizons move almost together (say
1w and 4w at 0.95), the gap between them is mostly noise and can't carry much. If they are only loosely tied (say 30m
and 4w at 0.4), there is room for the gap he describes. How often and how far short vol runs away from long vol also
gives realistic ignition thresholds *before* any outcome is looked at, so the later tests don't tune k to the answer.

**What we'll do, in order** (sessions 2016-10-03 → 2026-08-20; percentiles from trailing data only):
1. **Snapshot every 30 minutes** (07:00-21:30 London, and at the session end for 1d and up): vol at every horizon.
   Raw and run-3 adjusted for 30m and 2h; slot-relative for 5m, 30m and 2h.
2. **Correlation matrix** of log vol between every pair of horizons, per instrument.
3. **Short given long:** the 30m and 1d distributions (median, p90/p10, p99) split by the 4w level's trailing-year
   quintile. Does short-term vol just scale up in a high-vol regime, or does its shape change too?
4. **How often they disagree:** the share of snapshots where the short horizon is in its own top 10% while the long one
   is in its bottom half (the raw "ignition" shape), and the reverse (the "cooling" shape), for each pair from A3.
5. **Slot-relative 5m check:** the same daily-cycle check that failed in A2, on slot-relative 5m vol ÷ 2h vol, and the
   share of its top-10% readings falling in each hour of the day.

**Pass rules (fixed now).** Steps 1-4 are description only, nothing to pass. Step 5: slot-relative 5m returns to A3 if
the daily-cycle bump is < 0.05 **and** every London hour from 01:00 to 21:00 holds between 0.5× and 2× its even share of
the top-10% readings, on each instrument. Fail → 5m stays out for that instrument.

**What we won't do.** Nothing is scored against what happens *next* ("does high 4w vol lead to a busy tomorrow?").
That is the forecast test (A5) and waits for your go.

**One idea worth learning.** Two horizons that overlap in time are correlated just by construction: the last 30
minutes are part of the last day. So a high 30m-to-1d correlation is partly arithmetic. The gap C.OG watches is only
interesting where the short horizon moves *more* than that overlap explains.

**Cost.** About 30-45 minutes on the laptop.

### A1b outcome (2026-11-29, owner go)

Script `scripts/vol-term-structure/a1b_cross_horizon.py` → `tables/a1b_cross_horizon_<INSTR>.json`. Same-moment
description only. Snapshots every 30 minutes 07:00-21:30 London (about 75,000 per instrument) and at each day's end.

**Step 5, slot-relative 5 minutes: PASSES on all four**, so 5m returns to A3 in this form (slope pair 5m-slot/2h-slot).

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| daily-cycle bump, slot-relative 5m/2h (< 0.05) | 0.029 | 0.030 | 0.037 | 0.037 |
| same statistic on raw vol | 0.092 | 0.082 | 0.450 | 0.607 |
| hour share of top-10% readings, min-max (0.5-2) | 0.77-1.29 | 0.73-1.37 | 0.80-1.34 | 0.73-1.18 |
| **pass** | **yes** | **yes** | **yes** | **yes** |

**Steps 1-2, how tightly the timeframes move together** (log vol, run-3 adjusted; "without shared minutes" correlates
the short window with the rest of the long window only):

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 5m/2h: together / without shared minutes | 0.61 / 0.57 | 0.60 / 0.56 | 0.66 / 0.63 | 0.74 / 0.71 |
| 30m/1d: together / without shared minutes | 0.70 / 0.68 | 0.68 / 0.66 | 0.70 / 0.68 | 0.80 / 0.78 |
| 2h/1w: together / without shared minutes | 0.73 / 0.72 | 0.71 / 0.69 | 0.69 / 0.67 | 0.77 / 0.75 |
| 1d/4w: together / without shared minutes | 0.78 / 0.74 | 0.74 / 0.70 | 0.73 / 0.69 | 0.72 / 0.67 |
| 1d/2w: together / without shared minutes | 0.83 / 0.77 | 0.80 / 0.75 | 0.78 / 0.72 | 0.79 / 0.74 |
| 1w/4w: together / without shared minutes | 0.90 / 0.79 | 0.88 / 0.77 | 0.89 / 0.76 | 0.84 / 0.68 |

Neighbouring timeframes correlate 0.6-0.8, and removing the shared minutes lowers that only slightly (except 1w/4w,
0.84-0.90 → 0.68-0.79). So the overlap arithmetic is small, and about half of a short timeframe's variation is not
explained by the next longer one. There is room for the gap C.OG describes. The same-slot 5m reading correlates much
less with the long timeframes than adjusted 5m does:

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| slot-relative 5m with adjusted 1d | 0.24 | 0.23 | 0.30 | 0.42 |
| adjusted 5m with adjusted 1d | 0.52 | 0.49 | 0.55 | 0.66 |

That's expected: its reference is the last 60 sessions at that time slot, so it already measures "short vs a
~3-month baseline" and has the regime level largely taken out. In A3 it is used only inside its slope pair, never as
a level.

**Step 3, short given long** (4w quintile from its trailing year, read at the previous session's end):

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 30m (adjusted) median, top ÷ bottom 4w quintile | 1.68 | 1.50 | 1.65 | 1.98 |
| 30m width p90/p10, bottom → top quintile | 2.39 → 2.84 | 2.30 → 3.23 | 2.64 → 4.22 | 3.37 → 4.43 |
| 1d median, top ÷ bottom quintile | 1.61 | 1.48 | 1.51 | 1.79 |
| 1d width p90/p10, bottom → top quintile | 1.98 → 2.24 | 1.89 → 2.63 | 1.98 → 3.07 | 2.53 → 3.25 |

In a high-vol regime short vol is higher, and its distribution is also **wider** (most clearly on gold and GBPUSD).
It doesn't just scale up. A fixed multiple of "normal" means different things in calm and busy regimes, which A3's
level percentile and A4's level × slope cells have to respect.

**Step 4, how often short and long disagree:**

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 5m/2h: ignition shape / cooling shape (5% if unrelated) | 3.0% / 2.5% | 2.9% / 2.4% | 1.8% / 2.3% | 1.4% / 1.2% |
| 30m/1d: ignition shape / cooling shape (5% if unrelated) | 1.1% / 0.9% | 0.9% / 1.2% | 1.2% / 1.2% | 0.5% / 0.5% |
| 2h/1w: ignition shape / cooling shape (5% if unrelated) | 1.1% / 0.7% | 0.9% / 0.9% | 1.0% / 1.1% | 0.5% / 0.6% |
| 1d/4w: ignition shape / cooling shape (5% if unrelated) | 1.1% / 0.2% | 1.0% / 0.8% | 1.6% / 0.9% | 0.7% / 0.5% |
| 5m/2h: short/long vol ratio p95; share >= 2x | 1.94; 4.4% | 1.99; 4.9% | 1.99; 4.9% | 1.98; 4.8% |
| 30m/1d: short/long vol ratio p95; share >= 2x | 1.50; 1.2% | 1.49; 1.1% | 1.56; 1.4% | 1.60; 1.7% |
| 2h/1w: short/long vol ratio p95; share >= 2x | 1.43; 0.8% | 1.42; 0.9% | 1.49; 1.1% | 1.60; 1.6% |
| 1d/4w: short/long vol ratio p95; share >= 2x | 1.38; 0.5% | 1.37; 0.9% | 1.42; 1.1% | 1.62; 1.6% |

The ignition shape (short in its own top 10% while long is in its bottom half) occurs on 0.5-1.6% of snapshots for
30m and up, and 1.4-3% for same-slot 5m, against 5% if the timeframes were unrelated. Genuine short-vs-long divergences
are rare, which is what makes them candidates. **Input for the B1 prereg (from the distribution, not from outcomes):**
a short/long vol ratio of 1.5x is about the top 5% for 30m and up, 2x is about the top 1-1.7%, and 2.5x-3x are rarer
still. At same-slot 5m, 2x is about the top 5%. The registered k family {1.5, 2, 2.5, 3} should be stated in these
vol-ratio units, and 2.5-3 will have few events at 30m and up.

Limit: the same-slot reference doesn't know about releases, so a payrolls 13:30 reads hot against ordinary 13:30s.
That is wanted for detecting a vol event; B4 keeps scheduled-event ignitions as their own block anyway.

### A3 brief, revised for the coverage review (replaces the A3 brief in §11; PROPOSED, waiting for go)

Same aims, pass rules and order as the §11 A3 brief, with these changes:
- Horizons: 30m, 2h, 1d, 1w, **2w**, 4w, plus slot-relative 5m if A1b step 5 passed (slope pair 5m-slot/2h).
- **Build-up variable** (amendment 2) is built for each slope pair and has to pass the same live test (match within
  1e-9 at the three cut-offs) and stability test (≥ 0.8 with neighbouring settings). Also reported: how often it is on,
  and how often a build-up is followed within the next window by the gap crossing its 80th percentile. That last
  figure is a property of the variable itself (does a build-up become a gap?), not a price outcome.
- **Forecast-baseline availability check** (amendment 3): list, per instrument, whether a point-in-time expected-vol
  history exists from 2016, and if not, whether `VolRangeForecaster` can rebuild it point-in-time from M1. No forecast
  is scored.
- The book's A3 noise threshold needs forward vol, so it moves to the A5 pre-registration.

**Notes added before running A3 (2026-11-29, nothing computed yet):**
- *The "separate" rule is partly mechanical.* Acceleration is defined as the smoothed change in speed, so speed now
  plus speed one lag earlier will explain most of it almost by construction. The written rule (R^2 of A on level,
  speed and lagged speed >= 0.95 → drop) is applied as written and reported as the verdict. Alongside it we report
  the book's original §5 A3 version (R^2 of A on level and speed only, no lag), which asks whether acceleration adds
  anything beyond where vol is and how fast it is moving *now*. The owner decides which reading to carry into A4; the
  verdict word is not changed after seeing the numbers.
- *Implementation choices fixed now:* everything is sampled on a 5-minute grid (window ending at each 5-minute mark);
  lags and spans are in grid time, rounded to whole 5-minute steps with a minimum of one step (so for the 5m-slot pair
  the h/2 and h lags coincide, and that neighbour check is trivially 1); a slope's lag and span use its short
  horizon; stability is judged on the Pearson correlation (Spearman reported); level and build-up percentiles use the
  previous 252 sessions sampled every 30 minutes; statistics cover sessions 2017-10-02 → 2026-08-20 (one year of
  warm-up) with at least 50% of grid minutes; the live test rebuilds the run-3 adjusted moves from the cut-off data
  too, not only the A3 variables.
Cost: about 2 hours.

### A3 outcome (2026-11-29, owner go)

Script `scripts/vol-term-structure/a3_state_vars.py` → `tables/a3_state_<INSTR>.json`; canonical variables for A4 in
`data/a3_canon_<INSTR>.npz` (gitignored). Statistics on sessions 2017-10-02 → 2026-08-20, 5-minute grid. No forward
price outcome.

**Live test: PASS on all four.** Every variable, at every cut-off, matches the full-history value exactly, with the
run-3 adjusted moves rebuilt from the cut-off data as well. Nothing in the chain looks ahead.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| largest difference at any cut-off (≤ 1e-9) | 0e+00 | 0e+00 | 0e+00 | 0e+00 |
| values that were missing in one run only | 0 | 0 | 0 | 0 |
| **live pass** | yes | yes | yes | yes |

**Clock check at 30 minutes: FX passes, gold and NQ fail.** Their 30m/1d gap still carries the daily rhythm, so their
30-minute and 2-hour readings are labelled **"partly clock"** (daily and up unaffected). This is A2's failure on gold
and NQ showing up again at 30 minutes. The same-slot 5m pair is much cleaner on both (0.066, 0.105).

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| daily-cycle bump, 30m/1d (< 0.05) | 0.001 | 0.000 | 0.341 | 0.313 |
| same, 5m-slot/2h · 2h/1w · 1d/4w | 0.033 · 0.001 · -0.085 | 0.039 · 0.002 · -0.078 | 0.066 · 0.086 · -0.057 | 0.105 · 0.144 · -0.043 |
| **pass** | yes | yes | **no** | **no** |

**Stability (≥ 0.8 with every neighbouring setting).** Shown as the worst neighbour, with the worst *smoothing-only*
neighbour in brackets; ✗ = fails the written rule:

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| speed 30m | 0.79 (0.97) ✗ | 0.79 (0.97) ✗ | 0.86 (0.96) | 0.87 (0.95) |
| speed 2h | 0.68 (0.98) ✗ | 0.68 (0.98) ✗ | 0.72 (0.98) ✗ | 0.74 (0.98) ✗ |
| speed 1d | 0.82 (0.96) | 0.83 (0.96) | 0.81 (0.96) | 0.87 (0.95) |
| speed 1w | 0.88 (0.95) | 0.88 (0.96) | 0.87 (0.95) | 0.87 (0.95) |
| speed 2w | 0.87 (0.95) | 0.86 (0.96) | 0.87 (0.96) | 0.87 (0.96) |
| speed 4w | 0.88 (0.95) | 0.84 (0.95) | 0.85 (0.96) | 0.85 (0.97) |
| gap speed 5m/2h | 0.70 (0.97) ✗ | 0.69 (0.98) ✗ | 0.84 (0.95) | 0.83 (0.95) |
| gap speed 30m/1d | 0.78 (0.97) ✗ | 0.79 (0.97) ✗ | 0.86 (0.96) | 0.87 (0.95) |
| gap speed 2h/1w | 0.68 (0.98) ✗ | 0.68 (0.98) ✗ | 0.72 (0.98) ✗ | 0.74 (0.98) ✗ |
| gap speed 1d/4w | 0.83 (0.96) | 0.83 (0.95) | 0.82 (0.96) | 0.87 (0.95) |
| acceleration 30m | 0.46 (0.90) ✗ | 0.46 (0.90) ✗ | 0.60 (0.86) ✗ | 0.61 (0.85) ✗ |
| acceleration 2h | 0.32 (0.93) ✗ | 0.32 (0.93) ✗ | 0.36 (0.93) ✗ | 0.39 (0.92) ✗ |
| acceleration 1d | 0.49 (0.88) ✗ | 0.52 (0.87) ✗ | 0.45 (0.89) ✗ | 0.58 (0.86) ✗ |
| acceleration 1w | 0.62 (0.86) ✗ | 0.63 (0.86) ✗ | 0.60 (0.86) ✗ | 0.59 (0.86) ✗ |
| acceleration 2w | 0.57 (0.86) ✗ | 0.54 (0.88) ✗ | 0.60 (0.87) ✗ | 0.59 (0.87) ✗ |
| acceleration 4w | 0.60 (0.84) ✗ | 0.53 (0.86) ✗ | 0.55 (0.89) ✗ | 0.56 (0.89) ✗ |
| gap acceleration 5m/2h | 0.27 (0.94) ✗ | 0.25 (0.94) ✗ | 0.46 (0.87) ✗ | 0.44 (0.88) ✗ |
| gap acceleration 30m/1d | 0.46 (0.90) ✗ | 0.46 (0.90) ✗ | 0.60 (0.86) ✗ | 0.61 (0.85) ✗ |
| gap acceleration 2h/1w | 0.32 (0.93) ✗ | 0.32 (0.93) ✗ | 0.36 (0.93) ✗ | 0.39 (0.92) ✗ |
| gap acceleration 1d/4w | 0.50 (0.87) ✗ | 0.52 (0.87) ✗ | 0.47 (0.88) ✗ | 0.59 (0.85) ✗ |

- **Changing the smoothing barely matters** (0.84-0.98 for everything). **Changing the lag does:** speed measured over
  h against 2h, and acceleration over any lag change, fall below 0.8. Under the written rule:
  - **kept on all four:** speed at 1d, 1w, 2w, 4w and the 1d/4w gap's speed;
  - **also kept on gold and NQ:** speed at 30m and the 30m/1d and 5m-slot/2h gaps' speed (labelled "partly clock");
  - **not kept:** 2h speed everywhere, 30m speed and the short gaps' speed on FX, and **every acceleration** (worst
    neighbour 0.25-0.63).
- Reading: a lag change asks a different question (how fast vol changed over the last hour vs the last two), so the
  rule is strict on purpose. Acceleration fails it badly, which is the noise-doubling problem from the brief: what
  acceleration says depends heavily on which lag you pick.

**Separate (written rule R² ≥ 0.95 → drop): acceleration is NOT redundant.** Contrary to the pre-run worry, the extra
smoothing breaks the identity, and level plus speed (with or without lagged speed) explain only 0.49-0.94 of it:

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| acceleration 30m: R² on (L, V, V lagged) / on (L, V) | 0.76 / 0.72 | 0.76 / 0.72 | 0.70 / 0.70 | 0.66 / 0.66 |
| acceleration 2h: R² on (L, V, V lagged) / on (L, V) | 0.64 / 0.49 | 0.64 / 0.49 | 0.73 / 0.59 | 0.75 / 0.63 |
| acceleration 1d: R² on (L, V, V lagged) / on (L, V) | 0.68 / 0.64 | 0.67 / 0.63 | 0.72 / 0.67 | 0.68 / 0.67 |
| acceleration 1w: R² on (L, V, V lagged) / on (L, V) | 0.74 / 0.73 | 0.76 / 0.75 | 0.72 / 0.71 | 0.76 / 0.75 |
| acceleration 2w: R² on (L, V, V lagged) / on (L, V) | 0.82 / 0.80 | 0.84 / 0.81 | 0.77 / 0.75 | 0.80 / 0.78 |
| acceleration 4w: R² on (L, V, V lagged) / on (L, V) | 0.78 / 0.73 | 0.79 / 0.72 | 0.81 / 0.78 | 0.84 / 0.80 |
| acceleration 5m/2h: R² on (L, V, V lagged) / on (L, V) | 0.94 / 0.85 | 0.94 / 0.87 | 0.84 / 0.63 | 0.84 / 0.63 |
| acceleration 30m/1d: R² on (L, V, V lagged) / on (L, V) | 0.76 / 0.72 | 0.76 / 0.72 | 0.70 / 0.70 | 0.66 / 0.66 |
| acceleration 2h/1w: R² on (L, V, V lagged) / on (L, V) | 0.64 / 0.49 | 0.64 / 0.49 | 0.73 / 0.59 | 0.75 / 0.63 |
| acceleration 1d/4w: R² on (L, V, V lagged) / on (L, V) | 0.74 / 0.69 | 0.72 / 0.68 | 0.76 / 0.71 | 0.74 / 0.72 |

**Verdict on acceleration:** it is a separate quantity, but not a stable one. Under the written rules it is
**dropped from A4** and recorded as "C.OG's second derivative is not separately measurable here at a fixed choice
of lag". Smoothing alone would not have dropped it.

**Build-up (fix 2): fails stability.** On 6.5-10% of the time. Flags agree only 0.27-0.66 (phi) across neighbouring
settings, so it is not kept as a variable. As a property of the reading (not a price outcome): for 30m and up, a
build-up is followed by the gap actually opening up within the next lag 18-26% of the time, against 14-20% when it's
off. A small lift, and none for the same-slot 5m pair.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 5m/2h: on / phi (≥ 0.8) / gap opens next if on vs off | 6.5% / 0.31 / 18% vs 18% | 6.6% / 0.34 / 18% vs 18% | 6.5% / 0.27 / 16% vs 17% | 6.5% / 0.27 / 15% vs 18% |
| 30m/1d: on / phi (≥ 0.8) / gap opens next if on vs off | 8.7% / 0.51 / 24% vs 20% | 8.8% / 0.51 / 24% vs 20% | 9.5% / 0.60 / 23% vs 18% | 9.4% / 0.62 / 21% vs 16% |
| 2h/1w: on / phi (≥ 0.8) / gap opens next if on vs off | 8.7% / 0.52 / 25% vs 19% | 8.7% / 0.52 / 25% vs 20% | 9.6% / 0.63 / 23% vs 18% | 10.0% / 0.66 / 19% vs 15% |
| 1d/4w: on / phi (≥ 0.8) / gap opens next if on vs off | 9.1% / 0.56 / 26% vs 19% | 9.1% / 0.53 / 21% vs 19% | 8.9% / 0.53 / 21% vs 17% | 8.9% / 0.58 / 21% vs 14% |

**Forecast baseline (fix 3): available.** `analysis/output/forecast_history/<INSTR>.csv` has a causality-checked,
point-in-time σ for all four, with no missing values. Rows before 2020-08-24 come from the first walk-forward fold
(fitted in-sample), so the forecast baseline is cleanly out of sample only from 2020-08-24.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| point-in-time σ history | 2016-03-28 → 2026-08-20 | 2016-03-28 → 2026-08-20 | 2016-03-29 → 2026-08-20 | 2016-03-29 → 2026-08-20 |
| out-of-sample from | 2020-08-24 | 2020-08-24 | 2020-08-24 | 2020-08-24 |

**What A4 would use under the written rules:** level and slope at every horizon; speed at 1d/1w/2w/4w and the 1d/4w
gap's speed (all four), plus 30m speed and the short gaps' speed on gold and NQ ("partly clock"). No acceleration, no
build-up. Open for the owner (book §12 questions): judge stability on smoothing only once a single lag is chosen
(C.OG question 2, "how do you take the derivatives")? That would keep speed and acceleration everywhere, but it is a
rule change made after seeing results and would be labelled so.

---

## 13. Alignment check against C.OG's expected output (owner rule, 2026-11-30)

Owner: "review the analysis against the message from Cog and always validate the analysis will aim towards the output
we expect." From here on every brief carries a line "how this moves us toward the output", and every result says
whether it is a **tool check** or a **market finding**.

**The output his message promises** (§0.1): an information layer that (1) shows where vol sits on every timeframe,
(2) flags a developing vol event (short vol pulling away from the longer baseline, and how fast) *before* the large
breakout or large mean reversion, and (3) from history, gives the odds that a given state resolves as continuation
or mean reversion.

| Step | Tool check or market finding? | Serves output part | Verdict |
|---|---|---|---|
| A1 surface + data checks | tool check | 1 | needed; done |
| A2 time-of-day removal (3 rounds) | tool check | 1, 2 (otherwise every 13:30 is an "event") | needed, but over-spent; done |
| A1 distribution | description | 1 | done |
| A1b timeframes against each other | description | 2 (sets what "significant increase vs baseline" means) | done; thresholds fixed before outcomes |
| A3 level/slope/speed/acceleration | tool check | 1, 2 | done; tells us which readings are steady, **not** whether they matter |
| A4 state map + transitions | description (vol only) | 2 | next |
| Outcome look: what follows each state | **market finding** | 2, 3 | not started; needs owner go (first forward outcome) |

**Nothing so far is a market finding.** The next step has to move to the outcome.

**Acceleration (decided without an owner choice, because it doesn't change the path):** the A3 verdict stands as
written: acceleration is not stable across lags and is not used to define A4 states. It is **carried into the outcome
step as a separate add-on at all three lags**, counted as three tries in the multiple-testing correction. Whether it
helps is then decided by what follows in the market, not by a stability rule. C.OG's answer on his lag (§9 q2), if it
comes, narrows it to one. Same treatment for the EURUSD/GBPUSD short-timeframe speeds.

**Owner point taken into the next brief:** speed is to be read against its own timeframe's distribution (a
percentile, like level), so "fast" means unusual *for that timeframe*. Layering = level percentile + speed percentile
on each timeframe, stacked across timeframes into the state.


**Added to the analysis (owner, 2026-11-30): the London-midnight open as a line.** C.OG anchors every line to the
midnight open and trades retouches of it (tight stop just beyond the open, far target); his framing is "pinning vs
acceleration". It enters the outcome step two ways:

1. **Position variable:** where price sits against the midnight open, in units of the current vol (distance from the
   open ÷ the short-horizon vol at that moment, and ÷ the day's forecast range). This sits alongside level, slope and
   speed in the state, so a state reads e.g. "short vol high and rising, price 1.2 vol-units above the open".
2. **Named event, the retouch:** price first moves away from the open (at least halfway to that side's median line,
   O-H / O-L p50), then a LATER bar trades back to the open (a retouch bar can't also start a new move away). At each
   retouch record the vol state and the forecast range used; score whether the open holds or breaks, whether a stop
   just beyond the open survives, and whether the 75th/90th lines are reached, against forecast alone. Fills: no
   decision on the trigger bar's close; both fill bounds reported.

Market finding, aimed at C.OG's part 3 (continuation vs reversion) at the place he trades. Goes into the A4 brief;
needs the owner's go. (A display tick box on vol-forecast-v3 was built by mistake and taken back out.)

---

## 14. Calibration phase (owner decision, 2026-11-30)

**Why the change.** C.OG: "It will take quite a while to calibrate and set everything up." A1-A3 validated the
readings (tool checks); they did not calibrate anything, and their pre-outcome stability rules dropped acceleration
before the market had a say. From here the programme calibrates against outcomes, run after run, with honesty kept by
walking forward in time rather than by pass/fail rules on each reading.

**Decision (owner, 2026-11-30): history back to 2017, calibration on a shorter, rolling window.**
- Data: sessions 2017-10-02 → 2026-08-21 (nothing after: lockbox).
- Calibrate on a trailing **3-year** window; score on the **next 6 months**, which the calibration never saw; roll
  forward 6 months and repeat. First test block 2020-10 → 2021-03; last 2026-03 → 2026-08-21 (11 blocks).
- Everything chosen (thresholds, pairings, lags, model) is chosen inside the calibration window only.
- Reported block by block, so drift is visible; **2025-26 blocks reported on their own** (closest to now).
- A relationship that changes between calm and busy years is a finding, not a failure: the 4-week vol level is in the
  state to capture it.
- A/B dropped items come back: acceleration (3 lags) and build-up are calibration inputs; the outcomes decide.

### Brief C1: state map + first outcomes (owner go 2026-11-30; run 2026-12-01)

**Tool check or market finding:** market finding, the first one. **How it moves toward C.OG's output:** it produces
the first version of "from all of the above you can solve historically for what tends to lead to what": for each vol
state, the odds of continuation, reversion or a big move, and whether that beats the forecast alone.

**What we test.** At each checkpoint (every 30 minutes, 07:00-20:00 London) and at each **midnight-open retouch**:
- *State* (all point-in-time, from A3's live-exact readings): per timeframe (5m same-slot, 30m, 2h, 1d, 1w, 4w)
  level percentile and speed percentile (speed against its own timeframe's distribution); the short-vs-long gap and
  its speed; acceleration at lags ½, 1, 2 × h; position against the midnight open (distance ÷ short vol, and ÷ the
  day's forecast range); time of day.
- *Outcomes* (from the next bar's open; nothing uses the checkpoint bar's close):
  1. **Continue / revert / neither:** barriers ±0.5 × the day's median-line distance around the current price,
     oriented by the side of the open price is on; further-from-open first = continuation, back-toward-open first =
     reversion, neither by 20:00 = neither.
  2. **Vol expansion:** the next 2 hours' realised vol vs what the forecast implies for that slot.
  3. **Day vs forecast:** does the day's H-L finish beyond the forecast p50 / p75 / p90.
  4. **Retouch only:** open holds or breaks (stop just beyond the open vs the 75th line first), and 75th / 90th reached.
- *Method, inside each calibration window:* frequency tables (state cells → outcome odds) first, then a simple
  logistic model; sweep "significant increase" thresholds (vol-ratio units), timeframe pairs and lags, choosing only
  on the calibration window.
- *Baseline:* forecast alone plus time of day. *Score on each test block:* log-loss / Brier improvement over the
  baseline and calibration (do 60% calls happen 60% of the time).

**What counts as worth pursuing (fixed now).** Improvement over the baseline in most test blocks, including the 2025-26
blocks, on at least one outcome. Not a final verdict: a final confirmation is a separate, pre-registered step.
Both fill bounds reported on the retouch outcome.

**What each outcome leads to.** Improvement that holds → C2 refines that state family (finer thresholds, which
timeframes carry it) and starts the "position early" question. Improvement only in early or only in recent blocks →
the 4-week regime split becomes the next run. No improvement anywhere → we check the outcome definitions against C.OG's
wording before concluding, then look at the external factor he named for pinning vs acceleration (open interest).

**One idea worth learning: walk-forward.** Calibrate on the past, score on a future the calibration never saw, step
forward and repeat. It is how you'd use the map live, and it shows whether the relationship drifts.

**Cost.** Local CPU only, no paid data, nothing written to R2 or live stores. The sweep needs readings beyond A3's
saved canonical set, so it recomputes per instrument, two at a time for memory; several hours in total.
Gold and NQ 30m/2h readings carry the "partly clock" label.

### C1 outcome (2026-12-01, owner go 2026-11-30)

**Market finding.** Script `scripts/vol-term-structure/c1_calibration.py` → `tables/c1_calibration_<INSTR>.json`.
Walk-forward: 12 test blocks of 6 months (2020-10 → 2026-08-20), each scored by a model calibrated only on the
3 years before it (the first blocks have ~2 years, because the percentiles need a year of history from 2017-10).
~41,000 checkpoint rows and ~1,000 first retouches per instrument in the test period. Score = how much better the
predicted odds are than the forecast alone (log-loss improvement, %), with a 95% session-bootstrap interval, the
number of blocks where it was positive, and the 2025-26 blocks on their own.

Changes from the brief, made before any result was read: (1) "neither" in O1 is judged within 4 hours (cut at 22:00)
so late checkpoints have a fair window; (2) the threshold sweep is replaced by a regularised model on the continuous
percentiles, so no threshold is tuned; the strength of regularisation is chosen inside each calibration window;
(3) an extra retouch outcome, "the open still holding 2 hours later", because the 75th-line target is rarely reached.
One fix after the first run, before any result was used: the regularisation was also shrinking the forecast's own
inputs, which made every layer look worse than it is. Forecast inputs are now almost unpenalised, so each layer is
judged only on what it adds. The first run's numbers are discarded.

**Lift over the forecast alone** (pooled % [95%] · blocks positive · 2025-26):

| Outcome | Layer | EURUSD | GBPUSD | Gold | NQ |
|---|---|---|---|---|---|
| Continue vs revert (next 4 h) | vol distribution | +1.0% [+0.7, +1.3] · 11/12 · 25-26 +1.1% | +1.1% [+0.7, +1.4] · 11/12 · 25-26 +1.4% | +1.0% [+0.7, +1.3] · 12/12 · 25-26 +0.7% | +1.6% [+1.2, +2.0] · 11/12 · 25-26 +2.6% |
|  | + speed | +1.0% [+0.7, +1.4] · 12/12 · 25-26 +1.0% | +1.0% [+0.6, +1.3] · 11/12 · 25-26 +1.3% | +0.7% [+0.4, +1.1] · 11/12 · 25-26 +0.6% | +1.7% [+1.3, +2.1] · 11/12 · 25-26 +2.8% |
|  | + acceleration | +0.7% [+0.3, +1.0] · 9/12 · 25-26 +0.7% | +0.9% [+0.5, +1.3] · 10/12 · 25-26 +1.2% | +0.4% [+0.1, +0.8] · 9/12 · 25-26 +0.3% | +1.7% [+1.3, +2.1] · 12/12 · 25-26 +2.7% |
|  | + open position | +0.7% [+0.3, +1.0] · 9/12 · 25-26 +0.6% | +0.9% [+0.5, +1.3] · 10/12 · 25-26 +1.1% | +0.5% [+0.1, +0.8] · 9/12 · 25-26 +0.3% | +1.7% [+1.3, +2.2] · 12/12 · 25-26 +2.7% |
| Vol expansion (next 2 h ≥ 1.5× forecast) | vol distribution | +4.8% [+3.8, +6.0] · 12/12 · 25-26 +5.7% | +5.0% [+3.7, +6.3] · 10/12 · 25-26 +6.6% | +3.9% [+2.9, +4.8] · 11/12 · 25-26 +3.2% | +9.7% [+8.0, +11.4] · 12/12 · 25-26 +11.9% |
|  | + speed | +5.9% [+4.7, +7.0] · 12/12 · 25-26 +6.0% | +4.7% [+3.4, +6.0] · 10/12 · 25-26 +5.9% | +4.0% [+3.0, +4.9] · 9/12 · 25-26 +4.7% | +10.5% [+8.6, +12.3] · 11/12 · 25-26 +13.0% |
|  | + acceleration | +5.1% [+4.0, +6.3] · 12/12 · 25-26 +5.7% | +4.6% [+3.2, +5.9] · 10/12 · 25-26 +5.3% | +2.9% [+1.8, +3.9] · 9/12 · 25-26 +3.7% | +9.9% [+7.9, +11.8] · 11/12 · 25-26 +13.2% |
|  | + open position | +5.1% [+3.9, +6.3] · 12/12 · 25-26 +5.6% | +4.7% [+3.2, +6.0] · 10/12 · 25-26 +5.4% | +2.9% [+1.8, +3.9] · 9/12 · 25-26 +3.7% | +9.9% [+7.9, +11.8] · 11/12 · 25-26 +13.2% |
| Where the day's range finishes vs the forecast lines | vol distribution | -1.1% [-1.9, -0.4] · 3/12 · 25-26 +0.0% | -0.7% [-1.3, -0.2] · 4/12 · 25-26 -0.7% | -0.9% [-1.4, -0.4] · 1/12 · 25-26 -1.0% | -0.3% [-0.9, +0.4] · 6/12 · 25-26 -0.0% |
|  | + speed | -2.0% [-2.9, -1.1] · 2/12 · 25-26 -0.4% | -1.3% [-2.2, -0.4] · 3/12 · 25-26 -0.8% | -1.8% [-2.6, -0.9] · 0/12 · 25-26 -2.9% | -1.1% [-2.0, -0.1] · 3/12 · 25-26 +0.3% |
|  | + acceleration | -3.0% [-4.2, -1.9] · 2/12 · 25-26 -2.0% | -1.9% [-3.0, -0.9] · 2/12 · 25-26 -1.5% | -3.1% [-4.1, -2.2] · 0/12 · 25-26 -4.1% | -1.9% [-3.1, -0.9] · 3/12 · 25-26 -0.3% |
|  | + open position | -3.0% [-4.2, -1.9] · 2/12 · 25-26 -2.0% | -1.9% [-3.1, -0.9] · 2/12 · 25-26 -1.5% | -3.1% [-4.1, -2.2] · 0/12 · 25-26 -4.1% | -1.9% [-3.1, -0.9] · 3/12 · 25-26 -0.3% |
| Open retouch: 75th line before the stop (strict fill) | vol distribution | -4.4% [-9.5, +0.5] · 4/12 · 25-26 +0.3% | -3.1% [-8.9, +0.8] · 5/12 · 25-26 -19.2% | +3.7% [-0.2, +8.5] · 7/12 · 25-26 +1.1% | +7.9% [+0.2, +15.7] · 5/12 · 25-26 -7.2% |
|  | + speed | -1.8% [-4.7, +1.2] · 7/12 · 25-26 +0.4% | -1.0% [-4.0, +1.4] · 6/12 · 25-26 -8.4% | +4.0% [-0.3, +9.1] · 7/12 · 25-26 +1.8% | +2.9% [-6.2, +11.7] · 4/12 · 25-26 -2.9% |
|  | + acceleration | -0.7% [-3.8, +2.5] · 7/12 · 25-26 +1.3% | +0.3% [-0.9, +1.8] · 5/12 · 25-26 -1.2% | +3.5% [-0.9, +8.8] · 7/12 · 25-26 +0.2% | +8.2% [+0.6, +15.8] · 4/12 · 25-26 -1.5% |
|  | + open position | -0.7% [-3.8, +2.4] · 7/12 · 25-26 +1.2% | +0.4% [-0.9, +1.8] · 5/12 · 25-26 -1.3% | +3.5% [-0.9, +8.8] · 7/12 · 25-26 +0.3% | +8.2% [+0.6, +15.8] · 4/12 · 25-26 -1.5% |
| Open retouch: open still holding 2 h later (strict fill) | vol distribution | -2.0% [-4.3, -0.3] · 6/12 · 25-26 +1.0% | +0.5% [-0.8, +2.5] · 5/12 · 25-26 -0.9% | -1.4% [-2.6, -0.2] · 8/12 · 25-26 -3.0% | +2.2% [-1.2, +5.8] · 6/12 · 25-26 +2.1% |
|  | + speed | +0.1% [-0.5, +0.8] · 6/12 · 25-26 +1.3% | +0.5% [-1.1, +2.9] · 3/12 · 25-26 +1.0% | -0.5% [-1.4, +0.4] · 6/12 · 25-26 -1.5% | +3.2% [-0.9, +7.7] · 7/12 · 25-26 +3.6% |
|  | + acceleration | -0.1% [-0.9, +0.9] · 5/12 · 25-26 +1.1% | +0.5% [-1.2, +2.8] · 4/12 · 25-26 +0.7% | -0.3% [-1.1, +0.5] · 5/12 · 25-26 -0.5% | +2.7% [-1.2, +7.2] · 6/12 · 25-26 +3.3% |
|  | + open position | -0.1% [-0.9, +0.9] · 5/12 · 25-26 +1.2% | +0.5% [-1.2, +2.8] · 4/12 · 25-26 +0.7% | -0.4% [-1.2, +0.5] · 5/12 · 25-26 -0.6% | +3.6% [-0.4, +8.0] · 6/12 · 25-26 +3.3% |

**What each layer adds on top of the previous one** (the "layer up" question):

| Outcome | What each layer ADDS on the one before | EURUSD | GBPUSD | Gold | NQ |
|---|---|---|---|---|---|
| Continue vs revert (next 4 h) | + speed | -0.00 [-0.16, +0.15] | -0.06 [-0.24, +0.11] | -0.30 [-0.49, -0.11] | +0.11 [-0.07, +0.29] |
|  | + acceleration | -0.35 [-0.45, -0.24] | -0.06 [-0.19, +0.07] | -0.28 [-0.41, -0.15] | -0.04 [-0.18, +0.09] |
|  | + open position | +0.00 [-0.01, +0.01] | -0.01 [-0.02, -0.00] | +0.01 [-0.01, +0.03] | +0.04 [+0.01, +0.07] |
| Vol expansion (next 2 h ≥ 1.5× forecast) | + speed | +1.11 [+0.50, +1.69] | -0.34 [-0.91, +0.22] | +0.09 [-0.61, +0.79] | +0.82 [+0.05, +1.59] |
|  | + acceleration | -0.76 [-1.19, -0.32] | -0.07 [-0.58, +0.44] | -1.13 [-1.65, -0.62] | -0.63 [-1.14, -0.17] |
|  | + open position | -0.03 [-0.15, +0.08] | +0.02 [-0.04, +0.08] | +0.00 [-0.02, +0.02] | +0.02 [-0.01, +0.05] |

**The map in plain numbers** (test period; % continue / revert / neither in the next 4 h, and % of next-2h vol
expansions). "Gap" = 30-minute vol vs daily vol, as a percentile of its own last year; "speed" = how fast that gap
is changing, as a percentile of its own last year (≥ 0.8 widening fast, ≤ 0.2 narrowing fast):

| Short gap (30m vs 1d) | Gap speed | EURUSD cont / rev / neither · expansion | GBPUSD cont / rev / neither · expansion | Gold cont / rev / neither · expansion | NQ cont / rev / neither · expansion |
|---|---|---|---|---|---|
| gap low | narrowing fast | 31 / 34 / 35 · 11% (n 4045) | 35 / 32 / 33 · 13% (n 4028) | 33 / 32 / 35 · 12% (n 3824) | 34 / 31 / 35 · 10% (n 3671) |
| gap low | steady | 33 / 34 / 33 · 11% (n 3330) | 34 / 34 / 32 · 12% (n 3495) | 32 / 32 / 36 · 11% (n 3429) | 33 / 32 / 34 · 10% (n 3461) |
| gap low | widening fast | 32 / 30 / 38 · 16% (n 231) | 30 / 36 / 34 · 14% (n 199) | 32 / 34 / 34 · 12% (n 160) | 23 / 30 / 47 · 9% (n 165) |
| gap normal | narrowing fast | 37 / 36 / 27 · 14% (n 3810) | 38 / 37 / 25 · 16% (n 3847) | 36 / 36 / 28 · 15% (n 3807) | 38 / 40 / 22 · 17% (n 3725) |
| gap normal | steady | 36 / 37 / 26 · 12% (n 18404) | 37 / 37 / 25 · 14% (n 18344) | 36 / 35 / 30 · 12% (n 19060) | 37 / 37 / 26 · 15% (n 18904) |
| gap normal | widening fast | 36 / 37 / 27 · 12% (n 3007) | 37 / 37 / 26 · 15% (n 3019) | 33 / 35 / 32 · 14% (n 2626) | 34 / 35 / 31 · 16% (n 2723) |
| gap high | narrowing fast | 46 / 37 / 17 · 35% (n 142) | 37 / 43 / 20 · 36% (n 138) | 45 / 37 / 18 · 33% (n 129) | 48 / 41 / 11 · 44% (n 154) |
| gap high | steady | 39 / 38 / 23 · 19% (n 3702) | 40 / 39 / 21 · 23% (n 3734) | 40 / 37 / 23 · 24% (n 3874) | 41 / 41 / 18 · 28% (n 4012) |
| gap high | widening fast | 40 / 39 / 21 · 24% (n 4482) | 40 / 41 / 19 · 26% (n 4361) | 41 / 36 / 23 · 26% (n 4104) | 42 / 40 / 18 · 28% (n 4136) |
| **all** | | 36 / 37 / 27 · 14% | 37 / 37 / 26 · 16% | 36 / 35 / 29 · 15% | 37 / 37 / 26 · 17% |

**The midnight-open retouch** (first retouch per session; entry at the open, stop 0.1 forecast-σ beyond, target the
75th line, after cost):

| Retouch (test period 2020-10 → 2026-08) | EURUSD | GBPUSD | Gold | NQ |
|---|---|---|---|---|
| first retouches | 1083 | 1101 | 1092 | 1032 |
| 75th line before stop, generous fill | 5.6% | 6.6% | 6.6% | 5.9% |
| same, strict fill | 5.4% | 6.6% | 6.2% | 5.7% |
| mean R after cost, generous | -0.15R | -0.13R | -0.11R | -0.13R |
| mean R after cost, strict | -0.20R | -0.14R | -0.18R | -0.15R |
| open still holding 2 h later (strict) | 26.9% | 24.9% | 29.3% | 27.1% |
| 75th line reached at all | 18.7% | 19.3% | 19.0% | 20.8% |

**What it says, against C.OG's message**

1. **"A significant increase in short-term vol relative to the longer-term baseline… an indication of a developing
   vol event": supported on all four.** When the short gap is high, the next 2 hours are a vol expansion about 19-28% of
   the time against about 9-14% when it is low, and the state predicts expansions 4-10% better than the forecast in
   almost every block (NQ strongest, 12/12 blocks, stronger in 2025-26). This is the clearest market finding so far.
2. **"Pre-positioning before large breakouts or large mean reversion": the state says a move is coming, not yet
   which way.** Continue-vs-revert odds improve about 1-1.6% on all four, positive in 11-12 of 12 blocks and holding in
   2025-26 (gold weakest). Most of that is "neither" falling (from about a third when the gap is low to about a fifth or
   less when it is high): price resolves one way or the other. The tilt between continuation and reversion is small (a few points,
   continuation slightly ahead for gold, EURUSD and NQ when the gap is high).
3. **The layers:** the vol distribution (level and gap per timeframe) carries almost all of it. Speed adds a little
   on vol expansion for EURUSD and NQ (+0.8-1.1%). **Acceleration adds nothing and often subtracts** on every outcome.
   The open position adds nothing at checkpoints.
4. **Where the day's range finishes:** the state adds nothing to the forecast plus the range so far (slightly worse
   on all four). The forecast already has this.
5. **The retouch:** as traded here (tiny stop, far target) it reaches the 75th line first only 5-7% of the time,
   mean -0.11 to -0.20R after cost, and the open still holds 2 hours later 25-30% of the time. ~1,000 events per
   instrument is too few for the vol state to show a steady improvement (block results swing widely); NQ leans
   positive on "open holds 2 h" (+2 to +3.6%, interval crosses zero). Not resolved.

**Next (needs go):** C2 = direction. The state reliably says "a move is coming"; C.OG's claim is that its
characteristics say which way. C2 keeps the vol distribution layer and asks which way, adding the price side: the
move so far (from the open and over the last 1-2 h) against each timeframe's vol, the gap's position when price is
already extended, and the 4-week regime split. The retouch gets a separate look with wider stops (stop size in vol
units is itself a vol question).

### Review of C1 against C.OG's message (2026-12-01, owner asked "are you happy with the output vs C.OG's intentions")

Parts 1 (where vol sits on every timeframe) and 2 (short vol pulling away from the baseline flags a vol event) are
met by C1. Part 3 (what leads to continuation vs reversion) is not. Three design gaps against his words:
1. C1 read the state every 30 minutes. The owner's question to him was fade vs continuation **at an entry zone**, and
   he talks about the **change between** vol regimes. The state should be read at those moments.
2. "Large breakouts or large mean reversion" needs an outcome measured in **move size** (reaching the next line), not
   only "vol went up".
3. He uses the forecaster as one layer of several, so the vol layer alone is not expected to carry all of direction.
C1 stands as the answer to its own question; the fixes go into C2, not a C1 rerun.

### Brief C2: at the moment it matters, which way and how big? (owner go 2026-12-01)

**What.** Read the vol state only at two kinds of moment, 07:00-20:00 London, from data up to the minute before:
- **LINE:** the first touch in the session of a forecast line (O-H / O-L p50 and p75, each side its own line).
  Outcome from the minute after the touch (the touch minute is used by neither side): **breakout** = the next line out
  first (p50 to p75, p75 to p90); **reversion** = back to the line inside first (p50 to the open, p75 to p50);
  **neither** within 4 hours (cut 22:00; a minute hitting both = neither).
- **GAP:** the first 5-minute mark where the 30m-vs-1d gap percentile jumps to 0.8 or above from below. Direction =
  the last 30 minutes' move. Barriers ±0.5 × that side's forecast median line: breakout / reversion / neither, 4 h.
- Both kinds also score **vol expansion** (as C1's O2), to see if the vol finding is stronger at these moments.

**Inputs.** Base (forecast σ, range so far, line side, p50/p75, hour) → +vol distribution → +speed → +price side
(move from the open and over the last 1 h and 2 h, in forecast-σ units, raw and oriented by side). Acceleration and
the open position are dropped (they added nothing in C1). Splits: p50 vs p75 lines, 4-week vol regime (L|4w above or
below its median), 2025-26.

**How.** Same walk-forward and scoring as C1 (3-year calibration, 6-month test blocks, 2020-10 to 2026-08-20; log-loss
lift over base; session bootstrap; blocks positive). Plus a "when the model leans" table: in the top fifth of predicted
breakout (and of reversion), what actually happened.

**Why / how it moves toward the output.** Matches his words: entry zone, change between regimes, large breakout or
large mean reversion. Aimed at part 3. **Market finding.**

**What could come back.** (a) A clear tilt at lines or gap jumps → the start of "what leads to what". (b) The vol
finding stronger at these moments but no tilt → the vol layer is confirmed as his information layer and direction
needs his other layers (what he describes, not a failure). (c) Both weaker → the 30-minute picture was the real one;
revisit the moment definitions. Risk: fewer events (about 1.3 line touches and 0.9 gap jumps per session); sample sizes
reported, lines pooled with a p50/p75 marker.

Script: `scripts/vol-term-structure/c2_which_way.py`; output `tables/c2_which_way_<I>.json`.

### C2 outcome (2026-12-01). Market finding, exploratory walk-forward (12 six-month test blocks, 2020-10 to 2026-08-20)

Run time about 5 minutes per instrument (events are far fewer than C1's checkpoints). Test-period events per
instrument: about 1,700-2,100 first line touches and 1,420-1,470 gap jumps. Lift = log-loss improvement over the base
model (forecast + time + line/side), pooled, 95% session-bootstrap interval, blocks positive out of 12.

**1. What happens at a first line touch (plain shares, test period, no model).** These come from the forecast lines
alone, and they lean in opposite directions:

| | p50 line → p75 first (breakout) | → back to the open first | neither in 4 h | p75 line → p90 first | → back to p50 first | neither |
|---|---|---|---|---|---|---|
| EURUSD | 35% | 20% | 45% | 28% | 35% | 37% |
| GBPUSD | 35% | 21% | 44% | 30% | 37% | 33% |
| GOLD | 33% | 21% | 47% | 30% | 35% | 36% |
| NQ | 35% | 26% | 40% | 30% | 36% | 34% |

At the median line, carrying on to the 75th line beats a full return to the open. At the 75th line, falling back to the
median beats reaching the 90th. (The distances differ: p50→p75 is shorter than p50→open, so this is a
description, not an edge.) In a high 4-week vol regime gold and NQ break out from p50 less often (29-30% vs 36-38%).

**2. Which way at the line: the vol state adds almost nothing.** Full-model lift: EURUSD −0.45 [−1.26, +0.32],
GBPUSD −0.05, GOLD −0.06, NQ +0.68 [−0.43, +1.70] (10/12 blocks; NQ speed layer +1.04 [+0.25, +1.81]). No regime or
line split changes that.

**3. Which way after a gap jump: small and real on three of four.** Lift from the vol distribution layer: EURUSD
+0.70 [+0.34, +1.10] (11/12), GOLD +0.72 [+0.12, +1.56] (9/12), NQ +1.13 to +2.09 with speed/price (10/12; 2025-26
+3.5 to +4.4), GBPUSD −0.48 (no). Price side adds nothing on top. When the full model leans hardest to breakout it is
overconfident (predicts ~55%, gets 45-49%), so the tilt is real but small.

**4. Vol expansion after a line touch: the biggest result so far.** Will vol keep expanding over the next 2 hours after
price reaches a line? Full-model lift EURUSD +11.8 [+8.2, +15.4] (12/12), GBPUSD +12.2 [+9.1, +15.1] (12/12), NQ
+12.4 [+8.5, +16.5] (11/12; p75 line +18.0; high 4w regime +19.2), GOLD +3.5 [−0.2, +6.8] (8/12). Most of it comes
from the **price side**: how far price moved in the last 1-2 hours measured in forecast-σ units, i.e. how hard it
arrived at the line relative to what the forecast expected. It holds in 2025-26 (EURUSD +13.8, GBPUSD +19.7, NQ
+19.3). Vol expansion after a gap jump: NQ +10.4 [+5.6, +15.0], EURUSD +4.5, GBPUSD +3.8, GOLD +1.1 (not clear).

**What it says, against C.OG's message.** Outcome (b) of the brief: the vol finding is stronger at the moments his
words point to (arriving at a line, a regime jump), and direction is weak. At the line the state tells you **how big
the next stretch is likely to be**, mainly from how fast price got there against the forecast's vol, not which way it
goes. After a gap jump there is a small directional lean on EURUSD, gold and NQ. That is consistent with "pre
positioning before large breakouts or large mean reversion": the layer says *large*, the other layers have to say
*which*. Gold is the weakest on the vol side throughout.

**Caveat.** Exploratory calibration with layer choices made in-sample per block; not a confirmed result. A confirmation
needs its own pre-registered step on untouched data (the lockbox stays untouched until then).

### C.OG's "calibrate" step, and the owner's design rule for it (2026-12-01)

C.OG: "It will take quite a while to calibrate and set everything up." Our reading (inference, not his words): tuning
how vol and its derivatives are measured, what counts as a state, what each state leads to, how the layers combine,
then running it forward. C1 and C2 were single passes at settings we chose.

**Owner rule:** run the analysis first, produce all of the output, then review it independently, instead of the code
choosing what to keep or discard as noise. Kept, with one guard against luck: the review only sees the review blocks;
the last three test blocks are sealed until the picks are written down.

### Brief C3: calibration sweep, full grid, independent review (owner go 2026-12-01)

**What.** Every combination below, on all four instruments, same walk-forward and scoring as C2. Nothing filtered.
- **Sweep A (state and outcome),** speed fixed as in C2: event sets = first touch of the HL-side p50 / p75 lines and
  the Close± p50 / p75 lines (Jordan's Close lines), and first gap jumps for the 4 pairs (5m-2h, 30m-1d, 2h-1w, 1d-4w)
  at thresholds 0.7 / 0.8 / 0.9; outcomes = which way (breakout / reversion / neither) and vol expansion, each over
  1 / 2 / 4 hours. 16 event sets × 2 outcomes × 3 windows = 96 rows per instrument.
- **Sweep B (how vol is measured):** smoothing span 3 / 5 / 10 × derivative lag 0.25 / 0.5 / 1 / 2 / 4 (each × the
  timeframe), with acceleration back in as its own layer, on four cells: HL p50 and p75 vol expansion 2 h, gap 30m-1d
  at 0.8 which way 4 h, HL p50 which way 4 h. 15 × 4 = 60 rows per instrument.

**Sealing.** Review blocks = test blocks starting before 2025-04-01 (9 blocks, 2020-10 to 2025-03). Sealed = the
last 3 blocks (2025-04 to 2026-08-20), written to separate `c3_SEALED_<I>.json` files that nobody opens until the
picks are recorded in this book. (The brief said "to 2024-12"; moved to 2025-03 to fall on a block edge.) **Caveat:**
C2's exact settings (HL lines pooled, gap 30m-1d at 0.8, span 5) already had their 2025-26 numbers reported, so for
those cells the sealed slice is not fresh; for every other row it is.

**Review.** A fresh reviewer (the owner, and an independent agent given only the review tables and C.OG's message,
not our conclusions) reads the whole grid and records picks with a reason (fits C.OG's description, steady across
blocks, size of effect), not just "highest number". Then the sealed slice is opened once, for the picks only.

**Type:** market finding (calibration, done in the open). Script `scripts/vol-term-structure/c3_sweep.py`; output
`tables/c3_sweep_<I>.json` (review) and `tables/c3_SEALED_<I>.json`.

### Brief C3b: every line touch, by touch number, time of day and vol distribution (owner go 2026-12-01)

Owner: "need to see if more touches or a line change the analysis and probability with time of day and vol distribution
across timings". C2/C3 used only the first touch of each line per day (our choice, to avoid counting chop as many
events). That misses retests, which are often the real entry zone.

**What.** Every touch of each line (HL p50 / p75, Close± p50 / p75, each side), 02:00-20:00 London. After a touch the
line counts as used until price moves back inside by at least k × forecast σ (k = 0.05 / 0.1 / 0.2); the next trade at
the line is a new touch. Each touch carries its number (1st, 2nd, 3rd, 4th+), the minutes since the previous one, the
pullback depth in between (σ units), and the session (Asia 02-07, London 07-12, NY 12-17, late 17-20).
Outcomes as C3 (breakout to next line / reversion to the line inside / neither; vol expansion), 1 / 2 / 4 hours.

**Layers.** Base (forecast + hour + side) → +touch (number, time since, pullback) → +vol distribution → +speed → +price.
Model lift reported overall and split by touch number and by session.

**Plain tables (no model).** Outcome shares by touch number × session, × 30m-1d gap tercile, × 30-minute vol level
tercile, × daily vol level tercile, × 4-week regime; session × gap tercile; touch number × window.

**Scoring.** Same walk-forward; intervals resampled by day (repeated touches on one day are not independent). Same
split as C3: review blocks (test start before 2025-04-01) in `c3b_touches_<I>.json`; sealed blocks and sealed plain
tables in `c3b_SEALED_<I>.json`, opened once for the recorded picks only. All output kept.

**Type:** market finding. Runs after C3. Script `scripts/vol-term-structure/c3b_touches.py`.

### C3 and C3b outcome, review blocks only (2026-12-01). Market finding, exploratory; picks not yet made

Read by the analyst; the independent review and the sealed check (2025-04 onward) are still to come. Full grids in
`tables/c3_grid_review.json` and `tables/c3b_touches_<I>.json`.

**C3 (first touches and gap jumps, C.OG layers only).** Big move: strongest after gap jumps over the next hour: NQ
30m-1d top 20% +10.8 [+7.0, +15.0] 8/9, EURUSD 5m-2h top 20% +9.9 [+5.7, +14.0] 9/9; combinations with interval
above zero: NQ 26/39, EURUSD 18/39, GBPUSD 8/39, GOLD 4/39. Which way: NQ at the 75th line +4.2 [+1.6, +7.1] 9/9 (2 h);
EURUSD after the biggest 30m-1d jumps +3.2 (1 h, 7/9); GBPUSD and gold at chance level. Measurement sweep: no smoothing
or lag (3/5/10 × 0.25-4) makes acceleration or speed add more than about ±1 anywhere.

**C3b (every touch, k = 0.1).** Layers in order base → touch → C.OG (distribution, speed) → ours (price).
- **Big move next hour:** the touch layer alone (touch number, time since the last touch, pullback depth) gives
  +3 to +11. **C.OG's distribution adds on top:** NQ +4.7 to +8.2 on all four lines (intervals above zero); EURUSD
  +2.1 / +2.8 and gold +1.4 / +0.2 at the p50 lines; GBPUSD and the FX p75 lines nothing. Speed adds nothing.
- **Which way:** C.OG layers add about 0 at every line on all four (largest +1.6, NQ Close± p75 1 h); over 4 h
  slightly negative.
- **Touch number (plain shares):** at the p50 lines breakout odds stay about 31-38% whatever the touch number. On NQ
  reversion grows with retests (p50: 25% first touch → 33% at 4th+; Close± p75 36% → 41-43%). At FX/gold p75 lines
  later touches end "neither" more often.
- **Time of day:** first touches in Asia and after 17:00 end "neither" 50-74% of the time; NY resolves most (neither
  24-40%). NQ London p50 first touches: 66% neither.
- **Vol gap at the touch:** big-move odds rise from about 23-27% (gap low) to 39-41% (gap high) at p50 lines and to
  46-59% at p75 lines; breakout/reversion shares barely move with the gap.

**Against C.OG's message:** the vol distribution says "a large move is coming" and does it best on NQ; which way is
not in the vol layer at the lines. Retest count and pullback depth carry real size information of their own (an
owner-requested addition, not C.OG's words).

## 15. Re-review of C.OG's guidance against what we found (owner request, 2026-12-01)

Sources (his words only; no earlier repo test results used): the DM (§0.1); the Market Movers thread 28/09
(`education/cog_inbox/2026-09-28-market-movers-vol-forecaster-as-a-layer.md`); snippets 5 and 10
(`education/cog-snippets.md`); his Volatility Intelligence lessons ("Why Volatility Is Predictable", "Weekly Regimes",
"Session Structure", "Position Sizing with Volatility", `education/bank-verbatim/`).

**What he says, beyond the DM**
- 28/09: "it's not quite possible to match what I'm doing by using purely a vol forecaster… a vol forecaster as a
  single layer in a multi layer system"; "something like 6 layers"; "Have you ever looked into meta labelling?";
  "the way to really develop this is by having conditional views and then other layers supporting it"; the vol
  forecaster "can drive… position sizing, regime states, but you can also use its errors as a feedback loop".
  Vol as a **shared state variable**: current conditional volatility; expected change in volatility; volatility
  relative to its long-run level; probability of being in different volatility regimes; forecast error. Plus jump
  intensity / jump diffusion. Example of a layer: "splitting correlation from variance".
- Snippets 5 / 10: map your system's own trade distribution (MFE/MAE) first and engineer to it; don't try to remove
  the losses.
- Lessons: "Returns are nearly impossible to forecast. Volatility is surprisingly predictable" → sizing, stops,
  targets. Regime = today's vol percentile against the last 6-12 months (low < 25th, normal 25-75th, high > 75th).
  Regime sets the strategy type: low → "mean reversion works, range-bound conditions favor fading"; normal → "trend
  following shines"; high → "momentum, breakouts", "reversals come fast". Transitions: low → high is sudden (cut
  size, widen stops); normal → low "consider mean reversion setups, prepare for eventual breakout". Asia range sets
  the day's expansion; "context, not a signal".

**Expectation vs finding**

| His expectation | What we found (this programme) | Match? |
|---|---|---|
| Vol (size) is predictable and the layer's main job | Big-move odds clearly better than the forecast alone (C1-C3b), best on NQ and EURUSD | yes |
| Short vol jumping above the long baseline = developing vol event | Gap jumps: next-hour big-move odds +10% (NQ, EURUSD) | yes |
| Regime percentiles against recent history | Built (each timeframe vs its own past year) | yes |
| First / second derivatives | Speed adds little, acceleration nothing at any of 15 settings | gap: see G1 |
| "Which way" from the characteristics | Vol state alone adds ~0 to breakout vs reversion at the lines | expected per his own lessons ("returns nearly impossible to forecast"); our target was set wrong, see G5 |
| Asia quiet, London/NY expand | Asia and late touches end "neither" 50-74%; NY resolves most | yes |
| Forecast error as an input | Not built explicitly; our "price side" (move in forecast-σ units, range so far vs forecast) is close to it and was strong | partly, see G3 |

**Gaps (what his guidance has that our build does not)**
- **G1, derivatives.** His state list says "expected change in volatility", which is a forecast of the change, not the
  raw derivative of realised vol we measured. Untested.
- **G2, regime probabilities and his three regimes.** "Probability of being in different volatility regimes" was never
  built, and his low/normal/high (25/75 on 6-12 months) was never used to decide the strategy type.
- **G3, forecast error.** Realised so far vs the forecast, as its own named state variable.
- **G4, jumps.** Jump intensity not built.
- **G5, meta-labelling (the biggest).** His method takes a primary system's trades and uses the layers to decide which
  to take and how big. We asked the vol layer to predict the market's direction by itself. The test that matches him:
  a primary rule at the lines (fade in low vol, follow in high vol, per his lessons) → label each trade → does the vol
  state (his five variables) predict which trades win, and size them?
- **G6, other layers.** Correlation vs variance and the other ~5 layers are outside this programme so far.

## 16. C.OG's reply to the results (DM, 2026-12-01 21:00-21:01, owner screenshot)

The owner sent C.OG a short summary (built / found / next options; the meta-labelling option was dropped before
sending, so "option one" = build expected change in vol from the forecaster). The owner also asked whether the forecast
levels the analysis is built on might be "off". Verbatim:

> **C.OG (21:00):** This is all very very good
>
> **C.OG (21:01):** I think option one here / Is the best first route to take / Expected change in vol is still very
> valuable / Because you don't even need to price an expected direction at all / And can still have very positive
> returns without it

**Reading (ours).** (1) Next step = "expected change in volatility" from his 28/09 state list, built from the
forecaster, not the raw realised derivative. (2) The returns are meant to come **without a direction view**: the layer's
job is size and timing, which matches C1-C3b (size yes, direction ~0). (3) He did not say the forecast levels are off.

## 17. E1: expected change in vol, and trades without a direction view (owner go 2026-12-01)

**Brief.** C.OG's pick (§16). Part 1, tool check: at every 5-minute mark 07:00-20:00, the expected change in vol over
the next 1 h and 4 h = a walk-forward model's expected log realised variance (inputs: realised vol over the last 5m to
5 sessions, and the forecaster's daily σ shaped by its trailing time-of-day share) minus the realised vol of the last
matching window. Compared with "no change", the raw rate of change (what C1-C3 used) and the forecaster alone.
Part 2, market finding, no direction view, at the first touch of each HL p50 / p75 line: **bracket** (buy stop line
+0.1σ, sell stop line −0.1σ, the other trigger is the stop, target 2R, time exit 4 h) and **fade** (enter at the
line, target the line inside, stop the next line out). Rule: expected change in the calibration window's top third →
bracket, bottom third → fade, else stand aside; against always-bracket, always-fade and the rule with the signal
shuffled. Costs on, pessimistic fills headline. Review blocks only; sealed blocks in `tables/e1_SEALED_<I>.json`,
unopened. Script `scripts/vol-term-structure/e1_expected_vol.py`.

**Outcome (review blocks 2020-10 to 2025-03; exploratory, one fixed design).**

1. *Tool check.* Share of the actual next-hour vol change explained, out of sample:
   raw rate of change **0.2-1.8%**; forecaster alone 37-41%; **expected change 42-44%**, every block 35-52%. Over
   4 hours: raw 2-42%, expected change 69-74%. Most of it is the forecaster's time-of-day shape (London and NY opens
   are known in advance); recent realised vol adds a further 3-4 points. As C.OG said, the expected change is far
   more useful than the raw derivative. It is somewhat smoother too (5-minute step 0.25-0.28 of its spread vs
   0.31-0.33), but the change of the change is not smoother at a 30-minute spacing.
2. *Fade at the lines loses on all four* (−0.055 to −0.080R per trade, intervals below zero), including when
   expected vol is falling.
3. *Bracket at the lines:* R rises with expected change. Top fifth vs bottom fifth: EURUSD +0.13 vs −0.07,
   GBPUSD +0.05 vs −0.04, GOLD +0.10 vs −0.05, **NQ +0.29 [+0.13, +0.45] vs +0.08**. Only NQ's interval clears zero.
4. *NQ:* always-bracket +0.13R [+0.06, +0.21]; bracket only when expected vol is in the top third **+0.27R
   [+0.15, +0.39]**, 558 trades; the rule +0.13 against +0.04 with the signal shuffled. Fill bound hardly matters
   (optimistic about the same).

**Against C.OG's words.** "You don't even need to price an expected direction at all and can still have very
positive returns without it": a direction-free bracket that is switched on by expected vol rising makes money on NQ
in this first design and leans the right way on the other three. The fade side (calm expected → fade) does not work at
the lines. Next: decide the confirm (picks recorded, then the sealed blocks once) and whether to tune the bracket
(distance, target, time exit) in its own counted sweep first.

## 18. E2: bracket tuning sweep, GOLD / EURUSD / NQ (owner go 2026-12-01: "tune first")

**Brief.** E1's bracket at the first touch of each HL p50 / p75 line, full grid kept: distance b = 0.05 / 0.10 / 0.15 /
0.20σ; target 1R / 2R / 3R / the next forecast line in the fill's direction; time exit 1 / 2 / 4 h; gate always / EC
top third / EC top fifth (EC at 1 h or 4 h, thresholds from each block's calibration window). 48 designs × 5 gates ×
(both lines, p50, p75). Picks by plateau (neighbouring settings also good), not the best cell; tries counted.
Script `scripts/vol-term-structure/e2_bracket_sweep.py`; review grid `tables/e2_bracket_<I>.json`; sealed
`tables/e2_SEALED_<I>.json`, unopened.

**Outcome (review blocks; pessimistic fills, costs on; mean R per trade [95% low], blocks positive of 9).**
- **The gate is what makes it work.** Always-on: NQ positive (b 0.1, 3R: +0.16 [+0.08] 8/9), EURUSD ~0, GOLD
  negative everywhere. With expected vol in its top fifth, positive in almost every cell on all three.
- **Tighter is better on all three**, with a plateau over the targets at b = 0.05σ:
  NQ (EC 1 h top fifth) 2R +0.27 [+0.13] 9/9, 3R +0.38 [+0.19] 9/9, line +0.66 [+0.40] 9/9; at b 0.1σ still
  +0.27 / +0.34 / +0.29, all lows above 0. **NQ is a broad plateau.**
  EURUSD (EC 4 h top fifth) b 0.05: 3R +0.25 [+0.05], line +0.36 [+0.11], 6/9; b 0.1: 3R +0.23 [+0.05], line +0.18
  [+0.03]. **Moderate.**
  GOLD (EC 1 h top fifth) b 0.05: 2R +0.29 [+0.14] 8/9, 3R +0.31 [+0.09], line +0.40 [+0.11]; at b ≥ 0.1 the lows
  cross 0. **Narrow: only the tightest bracket.**
- Time exit hardly matters (1, 2 and 4 h within a few hundredths): the move comes fast or not at all.
- Gated, the p75 line beats p50 on all three (b 0.1, line target: EUR +0.21 vs +0.08, GOLD +0.24 vs +0.06, NQ +0.42
  vs +0.24).
- Optimistic fills add only +0.06 to +0.08R. Win rate at b 0.05 / line ≈ 27-31%: few winners, large ones.

**Caution before any confirm.** The best cells use a 0.1σ total risk on 1-minute bars. Fills at that size depend on
the spread and slippage at the moment vol jumps (often news), which the fixed per-trade cost does not model. A
bid/ask fill check (`data/m1_bidask`) comes before opening the sealed blocks. 720 rows per instrument were looked at;
the plateau, the 9/9 blocks on NQ and the same direction on all three are what make it more than a best-of-720.

### Brief E3: fill check with real bid/ask (written 2026-12-01, waiting for the owner's go)

**What.** Re-run E2's leading designs with fills from real quotes (`data/m1_bidask/{eurusd,gold,nq}_m1.parquet`,
bid and ask OHLC per minute, read only, to 2025-03-31): a buy stop fills when the **ask** reaches the trigger, at the
trigger or the ask open if price gapped through; a sell stop on the **bid**; the protective stop and the time exit
leave on the bid (longs) / ask (shorts); targets need the bid (long) / ask (short) to reach them. On top, extra
slippage of 0 / 0.5 / 1 × the median spread of that minute's instrument, applied to entries and stop exits.
Designs: b 0.05σ and 0.10σ × target 2R / 3R / next line × gate EC top fifth (EC 1 h; EURUSD also EC 4 h), exit 4 h.
Same first touches, same walk-forward gates, review blocks only.

**Why.** The best E2 cells risk 0.1σ in total on 1-minute bars; the fixed per-trade cost does not model the spread at
the moment vol jumps (often news). If the edge survives real quotes and a spread of slippage, the tight stops are real.

**What it reports.** Mean R per trade [95%], blocks positive, against E2's mid-price number for the same design;
the spread at fill vs the median spread; how often entries or stops fill worse than the trigger by more than one
spread; separately for touches within 5 minutes of a scheduled release.

**Outcomes.** (a) The edge survives at 1× extra slippage → record picks, then open the sealed blocks once. (b) It
survives only at b 0.10σ → picks move to the wider bracket. (c) It disappears → the tight-stop result was a fill
artefact; record that and look at wider brackets with a different target.
**Type:** tool check on fills, then market finding. Cost: about 30-60 minutes.

### E3 outcome: bid/ask fill check (2026-12-01, owner go). Tool check on fills, review blocks only

Script `scripts/vol-term-structure/e3_fill_check.py`, file `tables/e3_fill_check_<I>.json`. Bid/ask read only before
2025-04-01 UTC. The mid-price column reproduces E2 exactly (same trades). Quotes are OANDA CFD quotes (median spread
EURUSD 1.4 pips, gold $0.29, NQ 1.7 points). Mean R per trade [95% low], expected vol top fifth, 4 h exit.

| | mid (E2) | bid/ask, no slip | +0.5 spread | +1 spread | risk in spreads |
|---|---|---|---|---|---|
| EURUSD b0.05 line (EC 4 h) | +0.36 [+0.10] | −0.32 | −0.60 | −0.88 | 3 |
| EURUSD b0.10 3R (EC 4 h) | +0.23 [+0.06] | −0.08 | −0.21 | −0.34 | 6 |
| GOLD b0.05 line (EC 1 h) | +0.40 [+0.12] | −0.22 | −0.39 | −0.56 | 5 |
| GOLD b0.05 2R (EC 1 h) | +0.29 [+0.13] | −0.34 | −0.49 | −0.64 | 5 |
| NQ b0.05 line (EC 1 h) | +0.66 [+0.40] | +0.18 [−0.06] | +0.09 | +0.01 | 10 |
| **NQ b0.10 3R (EC 1 h)** | +0.34 [+0.15] | **+0.23 [+0.06]** | **+0.19 [+0.02]** | +0.15 [−0.03] | 21 |
| NQ b0.10 2R (EC 1 h) | +0.27 [+0.13] | +0.16 [+0.02] | +0.12 | +0.08 | 21 |

- **The tight-bracket edge was mostly a fill artefact.** With real quotes a stop order triggers on the ask (buys) or the
  bid (sells), so the bracket is effectively one spread narrower and the stop one spread closer: at 3-10 spreads of risk
  that eats the edge. EURUSD and gold turn negative in every design; it is not spread blow-outs (spread at fill is
  1.0-1.2× normal; 90th percentile 1.3-1.9×) but the risk being only a few spreads wide.
- **NQ at b 0.10σ survives** (risk ≈ 21 spreads): +0.23R with no extra slippage, +0.19 at half a spread, +0.15 (low
  −0.03) at a full spread. Touches within 5 minutes of a release are worse everywhere.
- Outcome (b)/(c) of the brief: EURUSD / gold → artefact at these sizes; NQ → survives only at the wider bracket and
  modest slippage.
- These are CFD spreads. Futures spreads are several times tighter (NQ 0.25 points vs 1.7; GC $0.10 vs $0.29), so the
  same check on futures with tick costs is a fair next test, as is a bid/ask sweep of wider brackets (0.15-0.5σ).

## 19. Course correction (2026-12-02, owner)

The owner pointed out that E2 (bracket tuning) and E3 (bid/ask fill check) drifted into building a trading system. This programme builds **information layers**: C.OG's expected change in vol and the vol distribution, kept direction-free. Entries, exits and costs belong to the later configuration stage, after the layers are built and grouped.

- E2/E3 are **parked**, not deleted. Their lesson (stop-entry brackets need risk ≥ ~15-20 spreads) goes to the configuration stage.
- Results that stand as information: EC explains 42-44% of next-hour vol change (raw rate of change 0.2-1.8%); a short-vs-long vol jump gives ~10% better big-move odds; touch / retest / session carry size, not direction.
- Layer work still to do (each needs a run brief and owner go):
  1. EC at every horizon, 5 min to 1-4 weeks
  2. EC calibration by instrument, session and regime
  3. EC vs implied vol (our reading of "no direction needed": not C.OG's words)
  4. EC combined with his other state variables (sigma vs long-run, regime, forecast error), incremental and overlap
  5. EC profile at line touches and sessions, descriptive only

## 20. L1 run brief: expected change in vol at every horizon (written 2026-12-02, waiting for owner go)

**What.** C.OG's state variable "expected change in volatility" across his whole range, "from 1-5 min all the way to
1-4 weeks". E1 built it at 1 h and 4 h only. Information layer only: no entries, exits or costs.

**Why.** The layer is meant to say, at any moment, how much vol is expected to change over each horizon and how sure
that is. We need to know at which horizons it carries real information, where it is no better than "no change", and
whether its stated spread of outcomes is honest.

**How (rule fixed before the run).**
- Instruments: EURUSD, GBPUSD, GOLD, NQ. Walk-forward as before (3-year calibration, 6-month test blocks), review
  blocks only (test start < 2025-04-01); a sample whose target window crosses 2025-04-01 is dropped. Sealed blocks go to
  `tables/l1_SEALED_<I>.json`, unopened. Lockbox untouched.
- Intraday horizons H = 5, 15, 30, 60, 120, 240 min: every 5-minute mark 07:00-20:00, the E1 inputs (realised vol
  last 5m to 5 sessions, forecaster's time-of-day-shaped expectation for the next H and the last H).
- Multi-day horizons 1 day, 1 week, 2 weeks, 4 weeks (1 / 5 / 10 / 20 sessions): one reading per session at 22:00
  London; inputs realised vol over the last 1 / 5 / 10 / 20 sessions plus the forecaster's daily σ² × N.
- Same four models at every horizon: M0 no change, M1 raw rate of change, M2 forecaster only, M3 expected change.
- Spread of outcomes: from each calibration window's residuals, a 10th-90th percentile band around M3's expected
  change.

**What we report (tool check, all of it, nothing dropped).**
1. Share of the actual vol change explained, per horizon and model, pooled and per block (the "term structure of
   skill").
2. Calibration: actual change by fifth of expected change, per horizon.
3. Band honesty: how often the actual change lands inside the 10-90 band (should be ~80%), by horizon, session and
   vol regime.
4. Smoothness: how much each signal jumps between readings, against its spread.

**Possible outcomes.**
- Skill high at short horizons, fading out by 1-4 weeks: the layer is mostly a time-of-day and session tool.
- Skill holds at days/weeks: a regime-level layer too (sets up L3, expected change vs implied vol).
- Band coverage well off 80% in some sessions or regimes: the stated distribution needs a regime adjustment before
  it can be grouped with other layers.

Script `scripts/vol-term-structure/l1_horizons.py`; output `tables/l1_horizons_<I>.json`; then a panel on
`vol-term-structure.html`.

**Outcome (run 2026-12-02; review blocks 2020-10 to 2025-03; tool check, exploratory).** Script
`scripts/vol-term-structure/l1_horizons.py`, tables `tables/l1_horizons_<I>.json` (sealed `l1_SEALED_<I>.json` unopened).
Reading taken at 22:00 London = the session end on this grid, as briefed.

Share of the actual change in vol explained out of sample (expected change M3 / raw rate of change M1), blocks where M3
beats "no change":

| Horizon | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 5 min | 41 / 21, 9/9 | 42 / 22, 9/9 | 39 / 21, 9/9 | 39 / 20, 9/9 |
| 15 min | 34 / 16, 9/9 | 35 / 17, 9/9 | 31 / 15, 9/9 | 35 / 13, 9/9 |
| 30 min | 33 / 8, 9/9 | 33 / 9, 9/9 | 32 / 7, 9/9 | 37 / 8, 9/9 |
| 1 h | 44 / 0, 9/9 | 42 / 1, 9/9 | 44 / 0, 9/9 | 43 / 2, 9/9 |
| 2 h | 62 / 1, 9/9 | 61 / 1, 9/9 | 63 / 0, 9/9 | 61 / 6, 9/9 |
| 4 h | 70 / 6, 9/9 | 70 / 2, 9/9 | 74 / 23, 9/9 | 73 / 42, 9/9 |
| 1 day | 32 / 18, 9/9 | 27 / 14, 9/9 | 28 / 17, 9/9 | 21 / 11, 9/9 |
| 1 week | 11 / 4, 7/9 | 10 / 2, 6/9 | 13 / 6, 7/9 | 15 / 1, 8/9 |
| 2 weeks | 11 / 4, 7/9 | 1 / 3, 4/9 | 13 / 3, 9/9 | 20 / 5, 8/9 |
| 4 weeks | −8 / 8, 3/9 | −13 / 1, 3/9 | 9 / 3, 5/9 | 8 / 5, 6/9 |

1. **Term structure of skill.** Strong and steady from 5 min to 4 h on all four, every block, and it beats the
   forecaster alone in nearly every block. Most of the 1-4 h skill is the forecaster's time-of-day shape; recent realised
   vol adds most at the shortest horizons (5 min: +9 to +14 points over the forecaster). At 1 day it still works. From
   1 week it fades; NQ and gold keep 13-20% to 2 weeks, EURUSD/GBPUSD little. At 4 weeks it is no better than "no change"
   on the FX pairs. Multi-day samples overlap (one per session, 5-20 day targets), so the 1-4 week numbers rest on far
   fewer independent periods than n suggests.
2. **Calibration.** Intraday and 1 day: by fifth of expected change, the actual change matches within a few hundredths
   (e.g. EURUSD 1 h: expected −0.67 / actual −0.64 bottom fifth, +0.70 / +0.68 top). At 1-4 weeks it overstates its
   extremes (top fifth at 4 weeks: expected +0.26 to +0.37, actual +0.08 to +0.25).
3. **The 80% range.** Overall honest intraday (78-82%). By session it is not: too wide in London (86-87% at 1-2 h), too
   narrow in NY (73-79%) and late (76-78%). By vol regime, intraday is even; at 1 day to 4 weeks the centre leans:
   after calm periods vol rises more than expected, after stressed ones it falls more (NQ 4 weeks +0.16 / −0.15, gold
   +0.11 / −0.18), so coverage in high-vol periods drops to 71-83%.
4. **Smoothness.** Expected change is smoother than the raw rate of change at every intraday horizon (4 h: step 0.07 vs
   0.14-0.17 of its spread). At multi-day horizons it moves more from day to day than the raw change does.

**Against C.OG's words.** "Expected change in volatility" across "1-5 min all the way to 1-4 weeks": the layer carries
real information from minutes to about 1-2 weeks, most from 5 min to 4 h; at 1-4 weeks it needs a regime correction
(the calm/stress lean) before it is useful. Next layer (§19 item 2): fix the range by session and regime.

## 21. S1 brief: the shared vol state, layers 1-6 (owner go 2026-12-02: "layer in 1-6 if they are complementary ... run up to present day")

**Source.** C.OG 28/09 (screenshot re-shared 2026-12-02): make volatility a shared state variable with current
conditional vol, expected change in vol, vol relative to its long-run level, probability of each vol regime, forecast
error; use its errors as a feedback loop; research jump intensity and jump diffusion. His 2026-12-01 reply picked
expected change first (L1); this run adds the other four plus jumps and tests whether each is complementary.

**Span.** All data, 2020-10 to 2026-08-20 (the end of the local M1 data; owner 2026-12-02: analysis shows everything,
nothing sealed). Sessions after 2026-08-21 are the repo lockbox and are not on this machine; extending to today needs the
owner to release the lockbox and new data fetched (asked separately).

**Variables (all from data before the reading).**
- current conditional vol: forecaster sigma^2 and recent realised vol (already in L1's expected change, M3)
- long-run: log(sigma^2 / mean daily variance of the last 252 sessions)
- regime probabilities: 3-state hidden Markov model on log daily realised variance, fitted on each calibration window,
  filtered forward only (probability of calm / stressed for today given data to yesterday's close)
- forecast error: yesterday's and the last 5 days' log(realised / forecast); today so far, log(realised so far /
  forecaster's expected so far)
- jumps: a minute is a jump if |return| > 5x the forecaster's expected per-minute sigma at that time; intensity = jumps per
  session over the last 20; jump share of variance over the last 5; jumps so far today; a jump in the last 30 minutes

**Tests (tool check).**
1. Range fix: the 10-90 band from calibration residuals per session x regime cell instead of one band; coverage before /
   after by cell.
2. Complementarity: out-of-sample R^2 of the next-H vol change (H = 1 h, 4 h every 5 min 07:00-20:00; 1 day, 1 week at
   the session end) for L1's expected change alone, plus each new group, all together, and all minus each (overlap).
   Gain in points and test blocks with a gain, of 12. Also on line-touch minutes only (first touch of HL p50 / p75).
3. How the variables overlap: correlation matrix.

Script `scripts/vol-term-structure/s1_shared_state.py`; tables `tables/s1_shared_state_<I>.json`.

**Outcome (run 2026-12-02; all 12 blocks 2020-10 to 2026-08-20; tool check).** Tables `tables/s1_shared_state_<I>.json`.

Extra share of the vol change explained on top of L1's expected change (points of R^2; blocks with a gain of 12):

| Added | 1 hour | 4 hours | 1 day | 1 week |
|---|---|---|---|---|
| Long-run level | ~0 | 0 to +0.2 | ~0 FX; +0.8 to +1.2 gold/NQ | −1.7 to −0.3 FX; +3.6 to +3.9 gold/NQ |
| Regime odds | ~0 | ~0 | 0 to +0.8 | mixed; +3.5 NQ |
| Forecast error | **+0.7 to +1.0, 12/12 all four** | ~0 | 0 to +0.6 | 0 to +1.5 |
| Jumps | +0.3 to +0.5 (gold, NQ 12/12) | 0 to +0.35 | **+1.3 to +3.5, 10-11/12** | **+3.2 to +7.6, 9-10/12** |
| All together | +0.6 to +1.2, 12/12 | 0 to +0.3 | +1.0 to +2.8 | −0.9 to +4.8 (overfits) |

1. **Complementary, by horizon.** Intraday, *today's forecast error so far* is the one that adds (realised vol so far
   today against what the forecaster expected by now); dropping it from the full set loses most of the gain, so it is
   not covered by the others. Day to week, *jumps* add the most (how often price has jumped lately, and how much of the
   variance came from jumps), and the long-run level and regime odds add on gold and NQ but not on the FX pairs.
   Long-run level and regime odds mostly overlap with current vol (correlation 0.7-0.85 with the forecaster's sigma).
2. **Since 2025-04** (3 blocks): same picture at 1 h (forecast error +1.1 to +1.7, all 3 blocks).
3. **At line-touch minutes** the extra variables do not help (all together −1.8 to +0.5 at 1 h): fitted on all minutes,
   they don't carry over to the touch moment. Expected change alone explains 32-43% there.
4. **Range fix works.** One band: London 84-88% inside, NY 72-80%, late 75-80%. Band per session x regime cell: 77-83%
   in every cell, all four. London's band narrows ~10%, NY's widens ~10-20%.
5. **Regimes:** the HMM finds three states per instrument, calm and normal very sticky (stay 93-97% a day), stressed
   shorter on the FX pairs. Jumps: about 3 per session, ~7-9% of daily variance.

**Against C.OG's words.** The shared state is complementary in a clear pattern: forecast error is the intraday add-on,
jumps the day-to-week add-on, long-run level and regime odds matter for gold and NQ over days, and all of it sits on
top of expected change. "Use its errors as a feedback loop": forecast error so far today is the most reliable
intraday addition. Next: the uses (conditional views, sizing, regime playbook), and a touch-specific fit for item 3.

## 22. Everything rerun to 1 Dec 2026 (owner, 2026-12-02: "Unlock August to now for everything!")

**Decision (owner).** The lockbox (data after 2026-08-21) is opened for this programme. It is analysis, so every
day is shown; a held-back confirm comes back only if the owner asks for one before trading. 2026-12-02 is a part
session, so the data ends at **2026-12-01**, the last complete session.

**Data extension (tool check).**
- M1 for EURUSD, GBPUSD, GOLD, NQ from 2026-08-20 to 2026-12-02 ~19:30 UTC, downloaded read-only from OANDA
  (`fetch_m1_forward`, `--no-upload`; nothing written to R2 or any production store) and appended to the worktree
  cache. Seam check: the overlap day 2026-08-20 matches the existing cache exactly.
- Forecast history rebuilt to 2026-12-01 (`scripts/forecast_history/build.mjs`): 73 new sessions per instrument; every
  older row identical (max difference 0.0).
- One end date in `common.py` (`DATA_END`, env `VTS_END`, default 2026-12-01) used by every script; the C3/L1/E1 seal is
  off (`VTS_SEAL` unset = 2099). Walk-forward now has **13 blocks**, the last 2026-10-01 to 2026-12-01 (2 months).
- Known limit: release-event tags after 2026-07-02 come from the older calendar copy (proxy), as before.

**Rerun:** A1 surface, A1 distribution, A1b, A2 (base and run 3) + release diagnostic, A3, C1, C2, C3 sweep and
flatten, C3b, the replay (C4) and its index, E1, L1, S1. Everything ran without errors.

**Results to 2026-12-01: the picture is unchanged.** The numbers move by tenths.
- C1 vol expansion over the forecast: EURUSD +4.6, GBPUSD +4.8, gold +3.9, NQ +9.4 (13 blocks); continue/revert
  +0.9 to +1.6. Acceleration still adds nothing.
- C2: vol keeps expanding after a line touch +11.7 EURUSD, +12.2 GBPUSD, +3.3 gold, +11.6 NQ (12-13/13 for the FX
  pairs and NQ); which way at the line still ~0; slight lean after gap jumps on EURUSD (+0.8, 12/13).
- L1: expected change explains 30-72% of vol change from 5 min to 4 h, every block, all four; 19-30% at 1 day; 12-15%
  at 1 week; at 4 weeks only gold and NQ (9-14%). Its single range is still too wide in London (85-86%) and too narrow in NY
  (73-79%).
- S1: forecast error +0.7 to +1.0 points at 1 h, 13/13 on all four; jumps the day-week add-on (EURUSD +3.4 at 1 d,
  +7.4 at 1 w); long-run level and regime odds help gold and NQ at 1 d-1 w. Gold at 1 w is unsteady: each helps alone
  but all together overfit (−3.2). Range per session x regime: 77-82% in every cell.
- Replay page (`vol-line-odds.html`) now runs to 1 Dec 2026.

## 23. Completeness review against C.OG's words (owner request, 2026-12-03: "have we completed it all, to a high enough level, or a fast just-enough level")

Sources re-read: the DM (§0.1), the 28/09 thread (`education/cog_inbox/2026-09-28-...`), snippets 5, 7, 10, 11 and 14,
and his Volatility Intelligence lessons as summarised in §15. Every plan item in §5-§7 and §19 checked against what ran.

**Done to a good standard** (walk-forward, 13 blocks, session bootstrap, four instruments, live-exact check):
vol distribution 5m-4w (A1, A1 distribution, A1b); short-vs-long gap as a vol event (C1-C3b); first derivative,
raw (A3, C1, C3 sweep B) and as a forecast (expected change, E1/L1); his shared state, five variables plus jumps (S1);
range calibration by session and regime (S1); "size, not direction" at lines and gap jumps (C2-C3b).

**Done, but only to a just-enough level:**
- Second derivative: tested on realised vol at 15 settings, on 4 outcome cells only; never on expected change.
- Regime probabilities: one 3-state HMM, one setting, used only as an add-on predictor; his own 25/75 regimes on
  6-12 months, and his playbook (low: fade, normal: trend, high: breakouts), were never tested.
- Jumps: a single fixed 5σ rule; no jump-diffusion split (diffusive vol vs jump size and intensity).
- Forecast error: shown to predict next-hour vol change, not used as the "feedback loop" (does updating the day's
  lines with the error so far make them better calibrated?).
- Second baseline (hot vs forecast) as an event trigger: used as a predictor in S1, never as an event definition in C2/C3.
- No family-wise correction over the C3/C3b grids (the book promised Holm); 4 core instruments only, mirror set not run.

**Not done:**
1. **A4 regime map and transitions** (his "the change between volatility regimes offers big opportunities"): no
   transition matrix, dwell times or typical paths (compression, ignition, expansion, cooling). The page card still
   says "not started".
2. **Track B as designed** ("what tends to lead to what"; "characteristics point to reversion vs continuation"):
   σ-barrier labels with reversal vs reversion to the anchor vs VWAP vs fizzle, placebo ignitions, time to exhaustion,
   efficiency ratio, MFE/MAE, the jump-vs-diffusive and release-vs-not splits, cross-asset confirmation.
3. **Pre-positioning lead time**: whether the vol signals fire before the big move and by how much. The build-up
   variable was never brought into an outcome run.
4. **A5 forecast race** against HAR-RV and GARCH (QLIKE), and line-quantile calibration by state cell.
5. **Expected change vs implied vol** (§19 item 3) and the descriptive EC profile at touches and sessions (§19 item 5);
   the touch-specific fit S1 called for.
6. **His external factor for pinning vs acceleration** (snippet 7: open interest) as a layer in this programme.
7. Filing the source DM in `education/cog-snippets.md` (to-do from §0.1).

**Consequence of opening the lockbox (2026-12-02).** Every day to 2026-12-01 is now in sample. Any later confirm can
only use days from 2026-12-02 on (forward record).

**Verdict.** The size side of his message ("how big, how soon") is done well. The parts he puts most weight on for
opportunities, regime *changes* and "what leads to what", were run as simpler, faster versions (C1-C3b) rather than the A4 and
Track B designs in §5-§6. Proposed order (each with a brief and the owner's go): A4 transitions → Track B labels at
ignitions and touches → lead time → his regime playbook → forecast error as a line update → jump diffusion → EC vs
implied (NQ, gold) → A5 race.

## 24. A4 brief: vol regimes and how they change (written 2026-12-03, waiting for owner go)

**Source.** C.OG, DM (§0.1): "the change between volatility regimes offers big opportunities … if there's a
significant increase in short term volatility relative to the longer term baseline then you have an indication of a
developing vol event … solve historically for what tends to lead to what". His lessons (§15): regime = vol percentile
against the last 6-12 months, low < 25th, normal 25-75th, high > 75th; low → high is sudden; normal → low "prepare for
eventual breakout". First gap in the §23 review.

**Type.** Part 1 description (no outcome looked at). Part 2 market finding (exploratory, all data 2020-10 to 2026-12-01,
same walk-forward as C1-S1, nothing sealed). Information layer only: no entries, exits or costs.

**How it moves us toward his output.** It builds the "change between regimes" object his message is about, which C1-C3b
never did (they read the state, not where it came from), and asks whether the change itself says more than the state.

**Part 1, the map (description).**
- *States.* Short vol = 30m level percentile; long vol = 1d level percentile (intraday clock, every 5 minutes 07:00-20:00
  London); each against its own trailing year, banded his way: low < 25, normal 25-75, high > 75. 3 × 3 = 9 states,
  named on the 2×2 corners: compression (low/low), ignition (high short / low or normal long), expansion (high/high),
  cooling (low or normal short / high long). Each gets a speed tag (the gap's speed percentile: rising > 80, falling
  < 20, flat). Second clock, daily: his single regime (1d vol percentile on the last 252 sessions; also 126 to cover
  "6-12 months") at the session end, plus the 1w-vs-4w pair.
- *What we report.* How much time each state takes; transition matrix at 5 min, 30 min, 1 h and (daily clock) 1
  session; dwell time (median and 90th percentile) per state; the most common 3- and 4-step paths, and how often the
  textbook loop compression → ignition → expansion → cooling → compression actually occurs vs other loops; where
  ignitions start from (compression vs normal vs cooling) and at what time of day; whether the map is the same in calm
  and busy years (by 4-week regime) and in 2025-26.

**Part 2, does the change matter? (market finding).** At each **entry** into a state (the first 5-minute mark in the
new state after at least 15 minutes in another), score the next 1 h, 2 h and 4 h:
1. big move: realised vol ≥ 1.5 × the forecast for those slots (as C1);
2. range: does price reach the next forecast line out (p50 → p75 → p90) from where it is;
3. which way: breakout / reversion / neither, ±0.5 × the median forecast line, oriented by the last 30 minutes (as C2's gap events).
Compare **the same state reached from different places** (e.g. ignition from compression vs ignition from expansion)
and against **sitting in that state without a change** (marks inside the state for ≥ 30 minutes). Model lift: base
(forecast + time + current state) → + where it came from → + how fast it changed (minutes since the last state, gap speed);
log-loss lift, session bootstrap, blocks positive of 13, per instrument. Daily clock: after each change of his regime
(low ↔ normal ↔ high), next 1 and 5 sessions' range vs the forecast's p50 / p75 lines.

**What counts as worth carrying forward (fixed now).** "Where it came from" adds over the current state with the
interval above zero and positive in at least 9 of 13 blocks, on at least 2 of the 4 instruments, for any of the three
outcomes. Otherwise: the state is what matters, not the change, recorded as such (and it is still the map for Track B).

**What each outcome leads to.** Change adds → those transitions become the event set for Track B (proper outcome labels
and placebo ignitions) and for the lead-time question. Change adds nothing → Track B uses state entries as events
anyway; the opportunity in his words is then "being in the right state", and the regime playbook (fade in low, trend in
normal, breakouts in high) is the next run.

**One idea worth learning: a transition matrix.** A table with "state now" down the side, "state 30 minutes later"
across the top, and each row adding up to 100%. The diagonal is how sticky a state is; the off-diagonal cells are
the doors between states. A sticky state with one wide door (compression mostly leading to ignition) is exactly the
"what tends to lead to what" he means.

**Limits.** Gold and NQ 30m readings are "partly clock" (A3); 5m stays out of the state (slot-relative 5m is used only
inside its own pair). Event tags after 2026-07-02 come from the older calendar copy.

**Cost.** Local CPU, about 1-2 hours for all four; nothing written to R2 or live stores. Script
`scripts/vol-term-structure/a4_transitions.py`, tables `tables/a4_transitions_<I>.json`, page card A4.

### A4 outcome (run 2026-12-03, owner go). Part 1 description; part 2 market finding, exploratory, 13 blocks to 2026-12-01

Script `scripts/vol-term-structure/a4_transitions.py`; tables `tables/a4_transitions_<I>.json` (base = forecast + time +
9-state) and `tables/a4_transitions_<I>_vsdist.json` (robustness: base also has the continuous vol distribution, C1's
dist layer). ~54,000 rows per instrument (15,000-21,000 entries, 33,000-39,000 stays). Regularisation picked per block on
the +from layer and reused (speed); C1 picked per layer.

**Part 1, the map (test period 2020-10 to 2026-12-01).**
- Time in each group: middle 45-50%, compression 13-22%, expansion 15-17%, ignition 8-11%, cooling 8-11%.
- 30-minute transitions, average of the four (rows = now, columns = 30 min later, %):

| now \ later | compression | middle | ignition | expansion | cooling |
|---|---|---|---|---|---|
| compression | 70 | 28 | 2 | 0 | 0 |
| middle | 12 | 78 | 10 | 0 | 0 |
| ignition | 2 | 55 | 41 | 2 | 0 |
| expansion | 0 | 0 | 0 | 79 | 20 |
| cooling | 0 | 2 | 0 | 34 | 63 |

- Dwell (median / 90th percentile, minutes): ignition 20-25 / 50-65; compression 20-25 / 100-155; expansion 30-35 /
  145-220; cooling 15-20 / 80-110.
- **Two loops, not one.** A calm loop (compression <-> middle <-> ignition, daily vol low or normal) and a busy loop
  (expansion <-> cooling, daily vol high). The textbook path compression -> ignition -> expansion -> cooling occurred
  0-1 times in ~9,000 four-step paths per instrument. Expansion is entered from cooling 12-25x more often than from
  ignition. Most common 3-step paths: middle > compression > middle, middle > ignition > middle, expansion > cooling >
  expansion.
- **Ignitions start from middle**, rarely from compression: one hour before an ignition the market was in compression
  3-9% of the time, middle 70-80%. Spread through the day (13:30 hour busiest on EURUSD, GBPUSD, NQ).
- In a high 4-week regime the busy loop dominates (expansion 29-43% of the time, compression 2-6%); in a low one the calm
  loop (compression 21-34%, expansion 2-4%). Since 2025 the same shape.
- **Daily clock, his single regime** (daily RV percentile on 252 sessions; 126 in the file): very short-lived on one
  day's RV (median 1-2 days). After a step up (low to normal), the next day's range passed the forecast median more often
  than in the steady state (FX and NQ 53-61% vs 48-55%); after a step down (high to normal, normal to low) less often on NQ
  (36-37% vs 50-55%). Gold mixed. About 100-180 changes per type, so roughly +-4-5 points of noise per share.

**Part 2, does the change matter?**
- Against the brief's base (forecast + time + the 9 banded states), "where it came from" passes the fixed rule on all four:
  big move next 1 h +0.27 to +1.07 (9-12/13 blocks); NQ also which way 1-4 h (+0.13 to +0.25, 11-12/13), EURUSD 1 h.
  Range to the next line: nothing anywhere.
- Plain shares show what it is: **vol memory and staying power, not a fresh-breakout effect.** A fresh ignition has
  *lower* big-move odds (23-28% next hour) than one held 30+ minutes (32-42%); middle just after an ignition 18-22% vs
  ordinary middle 10-13%; expansion re-entered from cooling 16-23% vs held expansion 28-40%; expansion straight out of
  ignition ~50% but only 66-101 cases per instrument.
- **Robustness (decisive):** with the continuous vol distribution in the base, "where it came from" adds nothing: big
  move −0.15 to +0.15, which way −0.05 to −0.01; only 1 of 36 cells passes (gold big move 4 h, +0.15, 9/13), about what
  chance gives. The first pass was the banding throwing away detail that the previous state put back.

**Verdict (tool check + market finding, exploratory).** The map is real and useful as a description: states are
short, ignitions mostly fade back within the hour, and the market lives in two separate loops. But the *change* between
states carries no information beyond where vol sits now on each timeframe. Outcome (b) of the brief: the state matters,
not the change. Against C.OG's "the change between volatility regimes offers big opportunities": in this build the
opportunity is being in the right state (and its persistence), not the moment of switching. Next per the brief: his
regime playbook (fade in low, trend in normal, breakouts in high); Track B keeps state entries as an event set.

## 25. P1 brief: his regime playbook, tested claim by claim (owner go 2026-12-03: "go for it, as long as this is in line with cog")

**Source, his words** (Volatility Intelligence, Lesson 03 "Weekly Regimes & Multi-Day Structure",
`education/bank-verbatim/Weekly-Regimes-Multi-Day-Structure/PAGE_TEXT.md`):
- Regime = "where today's ATR sits relative to the last 6-12 months", "10 or 14-day ATR"; "Below 25th = Low Vol.
  25th-75th = Normal. Above 75th = High Vol."; "Check regime weekly. Daily fluctuations are noise."
- Low: "Daily Range 0.5-0.7x normal", "Typical Duration weeks to months", "Strategy Type: Mean reversion works —
  range-bound conditions favor fading", "Stop distance tighter — 0.75x ATR, less noise to filter out".
- Normal: "Daily Range near average", "Strategy Type: Trend following shines — trends develop and follow through",
  "Stop 1x ATR".
- High: "Daily Range 1.5-3x normal", "Typical Duration days to weeks", "Strategy Type: Momentum, breakouts — big moves,
  continuation patterns", "Reversals come fast", "Stop wider — 1.5-2x ATR, more noise, avoid whipsaws".
- "Low volatility regimes tend to be longer and more stable. High volatility regimes are shorter but more intense. The
  transition from low to high is often sudden, while the transition from high to low is usually gradual."
- "Weekly range is typically 2-3x daily range, not 5x."

**Note on A4.** A4's daily clock used one day's realised vol, not his 14-day ATR, which is why it flipped every 1-2 days.
This run uses his definition.

**Type.** Market finding, descriptive (information layer: no entries, exits or costs). All data 2017-10 to 2026-12-01
(the first 6-12 months build the history), four instruments.

**Regime.** ATR(14) of London-session daily bars (true range with the previous session's close), percentile against the
previous 252 sessions (main) and 126 (6 months), bands 25 / 75. Known at the previous session's close (no lookahead).
Two clocks: daily, and his "check weekly" (Monday's regime held all week).

**Each claim, the check:**
1. *Range by regime:* today's range ÷ the median daily range of the last 252 sessions; does low sit at 0.5-0.7x and
   high at 1.5-3x? Also against our forecast's median line (does the regime still matter once the forecast is known?).
2. *Duration and asymmetry:* length of regime runs (days, weekly clock in weeks); low longer than high? Days from the
   low band to the high band vs from high back to low (sudden vs gradual).
3. *Weekly vs daily:* weekly range ÷ the average daily range that week (2-3x?).
4. *Strategy type at the lines* (the same first touches of the forecast HL p50/p75 lines as C2): reversion share
   ("fading"), breakout share, by regime. Claim: reversion highest in low, breakout highest in high.
5. *Trend follow-through:* the day's move from the open to 12:00 London, does it carry on to the close (same sign,
   and by how much in ATR)? And does yesterday's direction carry into today? Claim: strongest in normal.
6. *Continuation after vol jumps* (C2's gap events): share that carries on vs reverses, by regime. Claim: carries on in
   high.
7. *Noise and stops:* share of days that trade both open + k×ATR and open − k×ATR (whipsaw), k = 0.75 / 1 / 1.5 / 2, by
   regime. Claim: in high vol a 1x ATR band gets whipsawed more and needs 1.5-2x; in low 0.75x is enough.

Each share with a 95% session-bootstrap interval, and the difference against "normal". Splits: 2017-22 vs 2023-26.

**What it leads to.** Claims that hold become the regime layer's description (what each regime is for). Claims that
fail are recorded against his words. If 4-6 show no regime difference beyond chance, the regime is a size/stop layer
(claims 1, 2, 7), not a strategy-type switch, consistent with the vol layer saying "how big", not "which way".

**Cost.** Local, about 15 minutes. Script `scripts/vol-term-structure/p1_regime_playbook.py`, tables
`tables/p1_regime_playbook_<I>.json`.

### P1 outcome (run 2026-12-03, owner go). Market finding, descriptive, 2018-10 to 2026-12-01, four instruments

Regime known at the previous close (his 14-day ATR, percentile against the last 252 sessions, bands 25/75). Shares of
days: low 18-40%, normal 35-48%, high 25-35%. The 126-session history and his "check weekly" clock give the same picture
on every claim below (all in `tables/p1_regime_playbook_<I>.json`). Numbers are daily252, low / normal / high, 95%
session-bootstrap intervals about ±0.03 on shares.

| # | His claim | What we found | Verdict |
|---|---|---|---|
| 1 | Low range 0.5-0.7x normal, high 1.5-3x | Range ÷ 252-day median: low 0.86-0.94, normal 1.04-1.17, high 1.46-1.79 | **Direction holds, size smaller.** Low days are only 6-14% below normal, not 30-50%; high sits at the bottom of his band. Against our forecast's p50 line: low 1.13-1.24, high 1.06-1.08, so the forecast already carries most of it and **under-reads low-regime days by 13-24%**. That is a useful correction for the forecast. |
| 2 | Low lasts longer; low→high sudden, high→low gradual | Daily clock median runs are short (3-12 days) and low is NOT longer (EUR 3.5 vs high 7; NQ 9 vs 11). Low→high median 6-13.5 days, high→low 8-20.5: slower on all four | **Asymmetry holds; "low lasts longer" does not.** Weekly clock: runs about 1.5-4 weeks either way, high→low slower on 3 of 4 (GBP the exception). |
| 3 | Weekly range 2-3x daily, not 5x | 2.16-2.22x median (quartiles 1.85-2.66) | **Holds.** |
| 4 | Fade in low, breakouts in high | Reversion at the HL p50/p75 lines ~26% in every regime for FX; gold 29/28/**21** (less reversion in high), NQ **33**/27/29. Breakout is **higher in low**: EUR 35/31/31, GBP 35/32/32, gold 38/31/28, NQ 35/35/27 | **Fade-in-low: only NQ, weakly. Breakouts-in-high: reversed**, breakouts through the lines are most common in low regimes (the lines are set from a forecast that under-reads low days, claim 1, which likely explains it). Same in 2017-22 and 2023-26. |
| 5 | Trend follows through in normal | Open-to-noon move carries to the close 49-53% in every regime; extra move ~0 ATR (gold low +0.07, the one exception). Yesterday's direction repeats 46-54% | **Not supported.** No regime has trend follow-through. |
| 6 | Continuation in high vol (momentum) | Vol jumps carry on: EUR 44/41/45, GBP 44/44/42, gold 41/40/40, NQ 34/34/35 | **Not supported.** No regime difference. |
| 7 | High needs 1.5-2x ATR stops, low 0.75x | Adverse move from the open before the day's direction: low 0.26-0.29 ATR, normal 0.23-0.25, high 0.23-0.24. A stop from the open at 0.75 ATR is hit on 2-5% of right-way days, about 0 at 1 ATR or more | **Not supported in ATR units**; noise is if anything slightly larger in low. Tool limit: this measures from the London open only, not from a mid-move entry, so it tests his stop rule only partly. |

**Reading.** His regime is real as a **size** layer: range scales with it (smaller than he says), weekly ≈ 2.2 days, and
busy spells take longer to calm down than calm spells take to ignite. The **strategy-type switch** (fade in calm, trend
in normal, breakouts and momentum in busy) does not show up at the lines, in noon follow-through, after jumps, or in stop
noise. This matches every earlier result: vol tells you how big, not which way. Measured in ATR, his stop sizes already
scale with the regime; no extra multiplier is needed.

**What it changes.** (a) Regime goes in the description as a size layer (range ratio by regime and the asymmetric decay).
(b) The forecast's under-read on low-regime days (13-24%) is worth a small correction brief: the level forecast should
lean wider when the 14-day ATR is in its bottom quartile. (c) Nothing for direction.

## 26. Two briefs: the open as its own line (O1), and the touch odds on the QLIKE per-line lines (Q1) (written 2026-12-03, waiting for owner go)

**Owner, 2026-12-03:** "Didn't we include a retouch of daily open?" ... "the qlike forecast lines ... all the lines would
have the probability scored?" ... "can we do both without losing the data or lines we have?"

**Where we are.** Every touch of a Forecast line (HL p50/p75 each side, Close± p50/p75 each side) already gets its own
odds: breakout / reversion / neither over 4 h and big move next hour, walk-forward, 13 blocks. The open is used only as
the reversion target of a p50 touch; it has no odds of its own. The lines are the Forecast export lines
(`forecast_history`, one σ per day × fixed widths), not the QLIKE per-line lines (each line its own σ model).

**Nothing is replaced.** Both runs write new files beside the old ones. The Forecast lines, `forecast_history`, the C2/C3/
C3b/C4 outputs and the replay files stay as they are. The page gets switches; the default view is unchanged.

### O1: the open as a line (tool + market finding, exploratory)
- *Touch:* price trades back at the day's open after having been at least k × σ away (k = 0.1, the same re-arm rule as
  the other lines), 02:00-20:00 London. Touch number 1, 2, 3, 4+; side = the side it came back from.
- *Outcome* over 1 / 2 / 4 h from the minute after the touch: **rejects** (back out to the p50 line on the side it came
  from first), **crosses** (on to the p50 line on the other side first), neither. Big move next hour as before.
- *Layers:* base (forecast + hour + side) → touch (number, time since, pullback) → vol distribution → speed. Same
  walk-forward, 13 blocks to 2026-12-01, bootstrap intervals, calibration table.
- *Page:* the open's touches appear as "O" markers with their % on the chart and in the event list; the calibration
  table gets "Open: rejects / crosses" rows. Written to new files `replay/open_<I>_<Y>.json`.
- *Cost:* local, about 30 minutes.

### Q1: the same touch odds on the QLIKE per-line lines (tool check first, then market finding)
- *Build the QLIKE lines day by day, point in time,* for EURUSD, GBPUSD, GOLD, NQ (CFD track): each line (OH, OL,
  Close+, Close−) uses the σ model with the best QLIKE on the years before (walk-forward picks from the
  ladder-qlike-per-line-cfd race, site-computable models only), widths p50/p75/p90 fitted on the years before as well.
  Written to `qlike_lines/<I>.csv`.
- *Tool check:* with today's picks, the last session's lines must equal the live "QLIKE per-line · CFD" export. If they
  don't, stop and report.
- *Data end:* the QLIKE build stops at 2026-08-20 (the main minute cache). Extending it to 2026-12-01 uses the same
  read-only OANDA minutes this programme already downloaded; if that can't be done cleanly, Q1 runs to 2026-08-20 and
  says so.
- *Then rerun* the touch odds (C3b layers) and the replay on the QLIKE lines, written with a `_qlike` suffix.
- *Compare, side by side:* hit rates per line, how far apart the two line sets sit, and whether the odds are better
  calibrated on one set than the other (same calibration table, both sets).
- *Page:* a "Lines: Forecast / QLIKE" switch on the replay; both sets drawn if wanted.
- *Cost:* local, about 1-2 hours (most of it the σ models per session).

**Order.** O1 first (quick), then Q1. Each result gets its outcome written here.

### Data unblocked to today (2026-12-03, owner: "push through to today ... I hate the fact all analysis ends in August")

The blocker was the laptop minute caches (`VolRangeForecaster/data/m1`, `portfolioBacktest/cache`), last filled
2026-08-21, plus a hard-coded 2026-08-21 cap in `scripts/ladder-v2/ladder.py` (the QLIKE build).
- All 34 OANDA CFDs downloaded 2026-08-20 → 2026-12-03 ~20:00 (`railway run python scripts/fetch_m1_forward.py --refetch`;
  the key stays in Railway). Overlap day 2026-08-20 identical to the cache on every instrument (max diff 0.0).
- `scripts/extend_m1_cache.py` (new) appends them to both caches: originals copied once to
  `C:\Users\relli\m1_cache_backup_2026-08-20`, temp-file swap, seam check, log in `<cache>/_extended.json`. Laptop
  only: no R2, no Railway. Rerun both steps any day to bring the caches to that day.
- `ladder.py` LOCK now defaults to the last complete London session (`LADDER_LOCK=2026-08-21` reproduces old runs). **Reverted 2026-12-12 (audit G4):** the default is the lockbox 2026-08-21 again; a run to today needs `LADDER_LOCK=today` (or a date) set on purpose, and warns.
- `analysis/output/forecast_history` (the Forecast lines, main repo) rebuilt from the extended caches: every instrument to 2026-12-02 except DOW (its own older file; US30 is extended).

### Q1 outcome (run 2026-12-03). Tool check, then market finding (exploratory), 2018-01 → 2026-12-02

**Tool check.** Full-period QLIKE pick per line on sessions ≤ 2026-08-21 vs the live `QLIKE per-line · CFD` params:
GOLD 6/6, NQ 6/6, GBPUSD 6/6, EURUSD 5/6. EURUSD Close− is a tie (banked board HARCJ 1.31135 vs R15 1.31147); with
the last partial August sessions now complete it flips to R15. Opens equal the Forecast history's (max 6e-8).
Walk-forward picks each year from the years before only; 2018-19 (calibration only, never scored) use the 2020 pick.

**The lines.** QLIKE and Forecast lines sit within a few % of each other (median ratio 0.92-1.09, most 0.97-1.05).
Both hit their targets (p50 ~50%, p75 ~25%, p90 ~10%). Notable: EURUSD QLIKE Close+ is ~8% tight (exceeded
54/29/12%); NQ QLIKE Close+ p90 is 10% tighter (11.5% vs Forecast 7.4%, target 10: QLIKE closer), Close− p75/p90 wider.

**The touch odds on each set** (out-of-sample replay, `tables/q1_compare_<I>.json`): touch counts and breakout /
reversion shares are close; the vol layers improve the big-move odds by 3-13% on both sets; neither set gives a
reliable which-way edge (lifts −3 to +0.5, ranges cross 0). The QLIKE lines do not change the picture: the vol layer
is a size layer at either set of lines. Replay switch: "lines: QLIKE per-line" (`replay_qlike/`).

### O1 outcome (run 2026-12-03). Market finding, exploratory, 13 blocks to 2026-12-01

About 12,000-13,500 returns to the open per instrument (8,000-9,200 with odds from 2020-10).
- **Within 4 h, most returns go nowhere:** neither p50 line reached 58-64%. Crosses and rejects are a coin flip:
  EUR 19/18, GBP 19/19, GOLD 18/18, NQ 22/21%.
- **Later returns move more:** the 1st return reaches neither 72-76%; the 4th+ 48-57% (NQ most).
- **Session:** Asia returns are dead (79-91% neither); NY returns move most (41-54% neither).
- **Which way:** the vol layers add nothing on FX or gold. NQ only: touch pattern +0.37% [0.12, 0.61] 12/13 blocks,
  speed +1.06% [0.17, 2.02] 11/13: small.
- **Big move next hour:** the vol state sharpens it 4-7% (gold 4.4-4.7, NQ 7.1-7.4, FX 6-7), 11-13 of 13 blocks.

**Reading.** The open behaves like the other lines: the vol layer tells you how much is coming, not which way it
goes. A return to the open in a quiet session mostly stalls; in NY it is a coin flip with a real move behind it.

## 27. The reset C.OG describes: ledger, layer structure, and four briefs (written 2026-12-03, waiting for owner go)

**Source.** C.OG DM 2026-12-03 22:03-22:11 (`education/cog-snippets.md` §15): always leave holdouts; compare
forecasts vs actual and check the residuals sit around 0, recalibrate only where they don't; control variables and
benchmarks; then reset: "what do I have statistical evidence to support above a control variable / what am I
missing to translate this into a form of system"; use the research papers to connect the pieces.
Owner, 2026-12-03: "we need layers we can add / remove, so the analysis needs to be separate."

### The ledger (from results already run; nothing new computed)

**Control** in every result below = the Forecast lines + time of day ("normal" odds). Walk-forward: each 6-month
block scored by a model fitted on the 3 years before it, 13 blocks to 2026-12-01.

| What | Beats the control? | Evidence |
|---|---|---|
| Big move next hour at a line touch / gap jump / return to the open (vol distribution 5m-4w + speed) | **Yes, strong** | log-loss 5-13% better, 11-13 of 13 blocks, all four instruments (C1-C3b, O1, Q1) |
| Range scales with C.OG's regime (14-day ATR percentile) | **Yes** | high days 1.46-1.79x the 1-year median, low 0.86-0.94x; high→low slower than low→high (P1) |
| Week ≈ 2.2 days | **Yes** | 2.16-2.22x (P1) |
| Range per session and regime | **Yes** | 77-82% inside in every cell (S1) |
| Forecast error intraday; jumps over days-week | **Yes, as add-ons** | S1 |
| Our forecast on calm-regime days | **Fails its own target** | days run 13-24% bigger than the p50 says (P1): the first residual to fix |
| Which way after a touch, a jump, a return to the open, by regime, by regime change | **No** | C2, C3b, A4, P1, O1, Q1; NQ ~1% only |
| QLIKE per-line lines instead of Forecast lines | **Same picture** | Q1 |

**Missing for a system:** (1) a direction source (none from vol); or (2) a way to earn from size without direction:
stops/targets scaled to the expected move, position size scaled by the vol forecast (Moreira-Muir, library), stand
aside on quiet states; (3) costs and fills on whichever is chosen; (4) a forward holdout (from 2026-12-04: no session
after 2026-12-03 has been looked at).

### The layer structure (applies to everything below)

- **Base** = the Forecast lines (`analysis/output/forecast_history/<I>.csv`). Never edited.
- **Each layer is its own script and its own files:** `scripts/vol-term-structure/layer_<name>.py` writes
  `analysis/output/vol-term-structure-surface/layers/<name>/<I>.csv` (date + what it changes: a multiplier per line,
  or a probability) and `layers/<name>/meta.json` (what it is, parameters, how it was fitted, verdict word, default
  on/off). A layer reads the base and its own inputs only, never another layer's output.
- **One combiner** (`layers.py`): base + any chosen set (`VTS_LAYERS=calm,gex`), and a with/without table: each layer
  alone on the base, and each layer removed from the full stack. A layer that adds nothing when removed from the
  stack is marked redundant, not deleted.
- **Every layer gets:** walk-forward fitting (3 years, 6-month blocks), a placebo (the layer's values shuffled across
  days: its gain must vanish), the session bootstrap, and a forward-holdout check from 2026-12-04 before it is used.
- **Page:** a switch per layer on the replay and the cards, default off until its verdict is in.

### R1 brief: C.OG's residual check (tool check + market finding; a diagnostic, not a layer)

- Residual per day and line = log(actual ÷ forecast p50) for HL, O-H, O-L and |O-C| (Close±), 2018-01 → 2026-12-02,
  the Forecast lines, and the QLIKE lines beside them as a benchmark. Around 0 = good.
- Cuts: C.OG regime (low / normal / high), weekday, month, year, vol state at the open (1-day and 4-week percentile),
  event days (major releases) vs not, Monday after a weekend gap. Intraday: the share of the day's range made in Asia /
  London / NY vs the share the forecast expected.
- Shown: the scatter (forecast vs actual), the residual by cut with 95% bootstrap ranges; a cut is "off" only if its
  range excludes 0 and it holds in 2018-22 and 2023-26.
- All four instruments first; then the same table for all 34 (the forecast history now covers them, cheap).
- Cost: local, about 15 minutes. Output `tables/r1_residuals_<I>.json`, a page card.

### R2 brief: targeted recalibration, one layer per cut R1 flags (layer `calm` expected first)

- For each cut R1 flags (calm regime expected): a multiplier on the lines for that cut, fitted walk-forward on the 3
  years before each block. Nothing else changes.
- Scored against the base: p50/p75/p90 hit rates closer to 50/25/10, QLIKE better, residual nearer 0; placebo with
  shuffled regime labels; then the touch odds re-run with the layer on (does the big-move edge survive or grow?).
- Cost: local, about 30 minutes per layer.

### G1 brief: dealer gamma as a calm-regime range layer for NQ (library: "Dealer Gamma Exposure and Overnight Gap Risk")

- The paper: gamma adds range information only in calm regimes, where the standard forecast is miscalibrated, the
  same place our P1 residual sits. The repo's own record rates GEX → next-day NQ range as real.
- First a data check: GEX history coverage, point-in-time (known before the London open), 2018 → now. If it cannot be
  made point in time, stop and report.
- Then layer `gex`: multiplier on NQ lines in the calm regime only, walk-forward, placebo, with/without vs `calm`.
- Cost: data check 15 minutes; layer about 30 minutes.

### I1 brief: intraday momentum as a separate direction layer (library: Gao et al. 2014, Baltussen et al. 2021)

- Their finding: the move from the previous close to 30 minutes before the close predicts the last 30 minutes
  (60+ futures, 1974-2020, Sharpe 0.87-1.73 per asset class before costs), stronger when vol is high; explained by
  hedgers who must trade with the day's move into the close.
- Test at each market's real close: NQ cash 21:00 London (window 20:30-21:00), gold COMEX settlement 18:30 (18:00-
  18:30), EURUSD / GBPUSD CME settlement 20:00 (19:30-20:00). Rest of day = previous close → window start.
- Layers: base (sign and size of the rest-of-day move) → + our vol state (1-day level, 30m-1d gap) → + C.OG regime.
- Outcome: share of last-30-minute moves in the rest-of-day direction, mean move in points/pips, then **net of the
  spread** (`data/m1_bidask`) and a fill at the window start (no use of the trigger bar's close). The 3-day reversal
  they report checked too.
- Placebo: the same rule on a random 30-minute window earlier in the day; the effect should vanish.
- Walk-forward, bootstrap, 2018-22 vs 2023-26; confirm only on the forward holdout.
- Cost: local, about 30 minutes.

**Order proposed:** R1 → R2 (the layer R1 points to) → G1 → I1. Each waits for the owner's go.

### §27 outcomes (run 2026-12-03, owner go "Start them all"). R1 tool check + market finding; R2, G1, I1 market findings, exploratory

**R1, the residual check** (`r1_residuals.py`, `tables/r1_residuals_<I>.json`, `r1_residuals_summary.json`; Forecast
lines 2018-01 → 2026-12-02, QLIKE lines beside them for the four). Measure: how often the day beat the p50 line, minus
50 (in points), with a 95% session-bootstrap range; a cut is "off" only if the range excludes 0 and both halves
(2018-22, 2023-26) agree.
- **Calm regime = the lines are too narrow.** HL beyond p50 on low-regime days: gold +12.9 (both halves +12 / +15), NQ
  +9.6, GBPUSD +5.6, EURUSD +1.8 (not off). All 34: median +5.6, positive in 28/34, off in 20/34.
- **High regime = slightly too wide:** gold −3.8, NQ −3.7; all 34 median −4.3, positive in 2/34, off in 18/34.
- Mondays after a small weekend gap too wide (−8 to −9 on HL in all four); NFP / CPI days too narrow (+10 to +19 on
  HL for NQ and gold); Thursdays a little narrow.
- **The QLIKE lines mostly don't have the regime bias** (EURUSD, GBPUSD and gold low-regime within ±2; NQ still +7):
  per-line sigma models already absorb most of it.
- Flags: 45-73 of 344 levels per instrument, far above chance (about 4). Intraday shares: on calm days NY makes
  +2 to +3 points more of the range than usual, Asia less.

**R2, the cut layers** (`layers.py` combiner, `layer_cuts.py` → `layers/calm|weekday|event/`). Walk-forward
multiplier per line, quantile and label (3 years before each of 13 blocks), placebo with shuffled labels, scored by
pinball loss (the proper score for a quantile line) over HL, O-H, O-L, |O-C| × p50/p75/p90.
- `calm`: fixes what R1 saw on the line it saw it on: on calm test days HL beyond p50 goes gold 64.5% → 54.7%, NQ
  59.7% → 54.0%; HL p50 pinball −1.5% (gold), −1.0% (NQ). But over all 12 lines it is **no clear change** on all four
  (+0.06 to +0.33%, ranges cover 0): the tails and the O-L / |O-C| lines get worse. v1 (one median multiplier for all
  quantiles) and v2 (one per quantile) give the same picture.
- `weekday`, `event`: no clear change (gold `event` hurts, +0.5%).
- Placebos are worse than the real layers each time (+0.4 to +1.0%), so the cuts hold some information, not enough to
  beat the base out of sample. With/without (`layers/combined_<I>.json`): the stack of all three is worse than any one
  alone (+0.5 to +1.1%); every layer marked redundant.
- **Reading:** the calm-day bias is real and broad, but a walk-forward multiplier on the Forecast lines is too noisy
  to fix it (calm days cluster by year: gold had 3-9 a year in 2020, 2024, 2025). The QLIKE per-line lines already
  fix most of it. Candidate for the forward holdout only: `calm` on HL p50, gold and NQ.

**G1, dealer gamma for NQ** (`layer_gex.py`, `layers/gex/data_check.json`). Data check: **point in time** (OI of
CME trade date D used from the London session D + 2 business days; no future date found), but **thin**: 2020-09-04 →
2026-08-20, about 130 dates a year, 877 London sessions with GEX, only 211 calm, 38 calm and short gamma. Layer `gex`
(calm only) acts on 113 test days and is **worse** there (+1.9%, range +0.1 to +3.9); the all-regime reference
`gexall` is worse too (+1.0%). With/without vs `calm`: redundant. **Verdict: underpowered.** More data needs a paid
Databento pull (not done, ask first).

**I1, intraday momentum** (`i1_intraday_momentum.py`, `tables/i1_momentum_<I>.json`, direction layer `layers/i1/`).
Windows in New York time (follow DST), signal from the bar before the window, entry at the window's first bid/ask
open, net of spread. Data 2017-03 → 2026-12-02, bid/ask seam with the forward download exact (0 difference).
- **FX: the effect is there but smaller than the spread.** Last 30 minutes in the rest-of-day direction 52% (EURUSD,
  GBPUSD), +0.4 / +0.7 bp gross (ranges above 0); placebo window 48-49%, gross ≈ 0 (vanishes, as it should). Spread
  1.3 bp → net −0.8 / −1.0 bp.
- **Gold: nothing** (51%, gross +0.1 bp; spread 1.7 bp).
- **NQ: only in the high regime** (as Baltussen et al.): 54% in direction, +3.8 bp gross on high-regime days, nothing
  in low / normal; spread 0.43 bp. Walk-forward L3 (size + vol state + regime): 699 test days, **+1.9 bp net per
  trade (range −0.4 to +4.3), 8/13 blocks positive, both halves positive (+4.4 / +0.2)**. Placebo flat. Exploratory,
  range covers 0: **candidate for the forward holdout**, not a result.
- 3-day reversal: NQ after a large rest-of-day move −13.8 bp over the next 3 days (range covers 0); FX / gold nothing.

**Forward holdout (from 2026-12-04), pre-registered here:** (1) `calm` on HL p50 for gold and NQ: beyond-p50 nearer
50% than the base on calm days; (2) I1 NQ L3 (`layers/i1/NQ.csv` `trade_L3`): mean net > 0 over the first 120 traded
days. Nothing else is promoted. All layers default off.

## 28. Forward scorer and the size-only trade (briefs, owner go 2026-12-04 "Yes")

### F1 brief: the forward scorer (tool)
- What: one command that brings the data to the last complete session and scores the two candidates pre-registered in
  §27 on days from 2026-12-04 only, with the fits frozen as they stood on 2026-12-03 (nothing refitted).
- Steps: `railway run python scripts/fetch_m1_forward.py --refetch` (OANDA, free) → `python scripts/extend_m1_cache.py`
  → `node scripts/forecast_history/build.mjs` → `python scripts/vol-term-structure/f1_forward.py`.
- Candidate 1 (`calm`, HL p50, gold and NQ): on calm-regime days, share beyond p50 with the layer vs the base; pass if
  nearer 50% than the base once at least 30 calm days are in. Candidate 2 (I1 NQ `trade_L3`): mean net bp per trade,
  pass if above 0 after 120 trades. Running tally in `forward/f1_tally.json` and a page card; no verdict before the counts.
- Outcomes: either passes → the layer becomes a candidate to switch on (owner decides); fails → stays off, kept.

### S1 brief: earning from size alone on calm days (market finding, exploratory)
- Why: R1 says on calm days the day's range beats the HL p50 line 60%+ of the time on gold and NQ (the lines are too
  narrow there). A trade that needs only "the range gets bigger", not a direction, could use it.
- Rule ("range completion"): from the London-midnight open, a buy stop at open + b·σ and a sell stop at open − b·σ
  (σ = the forecast's daily sigma), live 00:05-16:00 London. First fill wins. Target: the price that makes the day's
  range equal the HL p50 line (long: day's low so far + HL p50; short: day's high so far − HL p50), fixed at the fill.
  Stop: the other trigger, or 0.5σ / 1σ from entry. Out at 20:00 London at the last quote.
- Grid: b 0.1 / 0.25 / 0.5 σ × stop (other trigger / 0.5σ / 1σ) = 9 designs, all kept.
- Fills: real bid/ask (buy at the ask, sell at the bid, gaps fill at the open); pessimistic (both triggers in one
  minute = filled and stopped; stop before target inside a minute) is the headline, optimistic shown beside it.
- Cuts: calm vs normal vs high regime (regime known at yesterday's close) = the control; walk-forward choice of the
  design on calm days (3 years before each 6-month block); bootstrap; halves 2018-22 / 2023-26.
- Instruments: gold and NQ (where R1 is strongest), EURUSD and GBPUSD beside them.
- Outcomes: positive net on calm days only, both halves, walk-forward > 0 → candidate for the forward holdout;
  positive on all regimes alike → it is not the calm-day bias; negative → size alone at these lines does not pay.
- Cost: local, about 20 minutes.

### F1 outcome (built 2026-12-04). Tool
- `f1_forward.py --freeze` stored the fits as they stood on 2026-12-03 (data to 2026-12-02) in
  `forward/frozen_2026-12-03.json`; `f1_forward.py` scores days from 2026-12-04 with them and writes
  `forward/f1_tally.json` (page card reads it). Nothing is refitted.
- **Gold drops out of candidate 1:** gold had fewer than 60 calm-regime days in the 3 years to 2026-12-03, so its frozen
  `calm` layer has no calm multiplier (it equals the base there). Candidate 1 runs on NQ only (HL p50 × 1.112 on calm days).
- Smoke test on 2026-01 → 2026-12 (tool check only, those days are not forward): the scorer produces counts (NQ 19 calm
  days, 40 I1 trades) and the frozen L3 prediction agrees in sign with the stored block prediction on 92% of days
  (expected: the stored one comes from the 2026 block's own fit).
- Run it after bringing the data up: fetch_m1_forward (railway run) → extend_m1_cache → forecast_history/build.mjs →
  f1_forward.py. Status today: waiting (0 forward days).

### S1 outcome (run 2026-12-04). Market finding, exploratory: **size alone does not pay with this bracket**
`s1_calm_range.py`, `tables/s1_calm_range_<I>.json`; 2016-10 → 2026-12-03, real bid/ask, pessimistic fills headline
(optimistic within 0.02R everywhere).
- **Calm days are the worst days for it, not the best.** Gold b0.1 / other-trigger stop: −0.24R on calm days (range
  −0.40 to −0.06) vs −0.04R on high-vol days; EURUSD and GBPUSD calm days negative in 8-9 of 9 designs. Walk-forward
  design choice on calm days: gold −0.10R, NQ −0.02R, EURUSD −0.09R, GBPUSD −0.06R per trade; 3-5 blocks of 8-13 positive.
- Reading (ours): on calm days the range does end bigger than the line, but the first break from the open is often the
  wrong one; the range then completes the other way after the stop. Matches P1's whipsaw-on-calm-days result.
- **NQ on high-vol days** is the one positive corner (b0.1 other stop +0.12R, b0.25 1σ stop +0.05R, range −0.00 to
  +0.09): the same place as the I1 momentum lead. Not tested as a rule; noted for the next brief.
- Outcome against the brief: "negative → size alone at these lines does not pay." Kept on file; no layer.

### R1 scatter (added 2026-12-04, owner: "a track of all COG's questions ... scatterplot")
C.OG's own test (snippet 15) is now drawn: `r1_scatter.py` → `tables/r1_scatter_<I>.json`, card `#r1scatter` on
vol-term-structure.html (forecast HL p50 across, log actual ÷ forecast up, coloured by regime, regime medians dashed,
Forecast / QLIKE switch). Gold: Forecast lines beaten on 62.9% of calm days (median 1.13×), QLIKE lines 51.7% (1.03×).
Every question and check he set is tracked on research-board.html ("C.OG's questions and checks").

### Q2: are the QLIKE lines right? (2026-12-04, owner: "worried the qlike calculations are not correct ... you are using them like they are nothing"). Tool check, then market finding
`q2_live_check.py`, `tables/q2_live_check_<I>.json`. The LIVE QLIKE per-line CFD lines replayed day by day from the
site's own params (arm per line, sigma spec, widths) with `build_params.spec_sigma` (the function the site's parity test
checks), inputs to 2026-12-02.
- **Tool check:** replayed sigma vs the site fixture (2026-08-21): gold HARCJ 1.33515 vs 1.33325, R15 1.31919 vs
  1.31788; NQ SHAR 1.16006 vs 1.15858, HARCJ 1.12494 vs 1.12390 (0.10-0.15%, from the refetched minute data; the site
  test's tolerance is 0.1%). EURUSD / GBPUSD have no fixture entry. **The calculation is right.**
- **Our point-in-time QLIKE lines (Q1) are a slightly worse copy:** widths refitted yearly on earlier years only; gold
  3-8% narrower than live (O-H 0.91-0.95×), NQ Close± 5-9% wider. Mean miss from target over 15 line-quantiles, 2020 →
  2026-08-20: live 0.35-0.89 points, ours 0.91-2.01, Forecast 0.51-1.92 (live widths fitted on these days).
- **The live QLIKE lines carry no regime bias:** HL p50 beyond on calm days gold 51.8% (Forecast 64.9%), NQ 55.9%
  (59.9%), EURUSD 49.8% (51.9%), GBPUSD 51.1% (55.0%); normal and high all 48.8-53.3%. This is C.OG's "residuals around
  0" for the regimes.
- Unseen by all three (2026-08-21 → 12-02, 74 sessions): mean miss 4.4-7.3 points for each; no winner at this n.
- **Consequence:** the base for this programme should be the live QLIKE lines (C.OG's test passes on them; the `calm`
  layer becomes unnecessary). Report history with the live params as headline and the point-in-time copy as the honest
  bound (the live widths saw 2020-2026.08).

### Q3 brief: the QLIKE lines rebuilt every day, both tracks, as the base (owner go 2026-12-04: "make sure the walk forward re-calculates the qlike lines each day for that day ... futures and CFD ... take that calc and run it properly each day then stack that ... update all pages which use the qlike ... and the scatter graph")
- **What:** for every session from 2018, the QLIKE per-line lines rebuilt from scratch using only the days before it:
  each regression sigma model (R5, R15, SHAR, HAR-CJ) refitted that day; the model per line picked that day by the
  lowest QLIKE of each model's own earlier daily forecasts (site-computable models only); the p50 / p75 / p90 widths
  fitted that day on every earlier session. GARCH models keep their yearly refit (each year's fit uses earlier data
  only; a daily GARCH refit costs hours). Two tracks, as on the Vol forecast v3 page: **CFD** (OANDA: EURUSD, GBPUSD,
  GOLD, NQ; sigma and lines on the CFD) and **futures** (NQ, GC, 6E, 6J: the same CFD-bar sigma models, the race and
  widths on the futures' own London-session ranges).
- **Then:** these lines become the base. Rerun on them: the regime check (scatter + hit rates, vs the live params and
  the Forecast lines), the touch-odds replay (vol-line-odds "QLIKE" set), the cut layers stacked on the new base, S1
  with the QLIKE HL target, and the forward scorer (QLIKE calibration on new days). Pages updated: vol-term-structure
  (scatter, cards), vol-line-odds, research board. The live Vol forecast v3 ladder is not changed (owner rule: live
  calcs side by side only); the daily-rebuilt lines are offered beside it.
- **Tool checks:** a day's line uses no session on or after it (asserted in code); the daily picks on 2026-08-21
  compared with the live params; the live-param replay (Q2) beside it.
- Cost: local, about an hour of compute in all.

### Q3 outcome (run 2026-12-04). Tool check, then market finding (exploratory)

**Tool.** `q3_qlike_daily.py`. For each session D from 2018, using only sessions before D: regression arms (R5, R15, SHAR, HARCJ) refitted by OLS on feature rows whose target day closed before D (asserted); GARCH arms use the fit for D's year; per-line QLIKE race over each arm's own earlier daily forecasts (from 2017, starting once every arm has a scored forecast); widths p50 / p75 / p90 = quantiles of realised / sigma over all earlier sessions (min 250). Lines HL, O-H, O-L, |O-C|, Close+, Close-. Tracks: CFD (EURUSD, GBPUSD, GOLD, NQ) and futures (NQ, GOLD, EURUSD, USDJPY; CFD-bar sigma as the site computes it, race and widths on the NT8 futures' London sessions). Output `qlike_daily/{cfd,fut}/<I>.csv`, `tables/q3_qlike_daily_<track>_<I>.json`.
Tool check: on 2026-08-21 (the live params' end) the daily picks equal the live export's arm on 35 of 48 lines (CFD 16/24, futures 19/24); where they differ the two arms are close runners (SHAR vs R15 / HARCJ). A first run picked E_har_rv_log everywhere because the race counted regression warm-up days as missing; fixed (race starts on the first day every arm has a scored forecast).

**Q4 compare** (`q4_qlike_compare.py`, `tables/q4_qlike_compare_<track>_<I>.json`). Share of days beyond the HL p50 line on calm-regime days, 2020-01 -> 2026-08-20 (target 50):

| | daily QLIKE | live params (in sample) | Forecast |
|---|---|---|---|
| GOLD CFD | 54.6 | 50.9 | 64.6 |
| NQ CFD | 57.8 | 55.1 | 59.4 |
| EURUSD CFD | 49.8 | 50.0 | 52.4 |
| GBPUSD CFD | 51.6 | 51.9 | 55.2 |
| GOLD fut | 55.3 | - | 69.5 |
| NQ fut | 57.6 | - | 59.9 |
| EURUSD fut | 50.2 | - | 53.7 |
| USDJPY fut | 52.6 | - | 48.0 |

Mean miss from target over all lines and quantiles, all days: daily 0.8-1.9 points, Forecast 0.5-3.6, live 0.4-0.9 (in sample, flatters itself). On the 74 days from 2026-08-21 (unseen by all three) they are level (5-7 points each; small sample).

**Layers on the QLIKE base** (`VTS_BASE=qlike`; `layers_qlike/`, `tables_qlike/`; the Forecast-base layers untouched). Pinball change vs base, out of sample: calm hurts on EURUSD +0.43% [0.12, 0.73], GOLD +0.45% [0.15, 0.76], NQ +0.37% [0.16, 0.59] (GBPUSD no clear change); weekday and event no clear change (weekday hurts NQ); gex / gexall no clear change / hurt; stacking calm+weekday+event worse on all four. Reading: the daily QLIKE lines already do what the calm layer did. Calm layer retired; forward candidate 1 kept for the record only.

**S1 on the QLIKE target** (`tables_qlike/s1_calm_range_<I>.json`): same verdict. Walk-forward calm days: gold -0.12R (0/8 blocks positive), NQ -0.04R, EURUSD -0.10R, GBPUSD -0.05R. NQ high-vol b0.25 stop 1.0: +0.042R [-0.007, +0.093], 802 trades, unchanged corner.

**Switched to the daily QLIKE lines:** R1 scatter (default; futures option scored on the futures' own HL), replay page "lines: QLIKE per-line" (C4 rerun into `replay_qlike/`), forward scorer block 3 (daily QLIKE vs Forecast beyond rates by regime, read at 60 forward days; no freezing needed since each day is fitted only on earlier days). Vol Forecast v3 live ladder and exports unchanged (side-by-side rule); switching the live export to a daily refit is the owner's call.

**Q3 extended to all 34 (2026-12-04, owner "yes build").** CFD track for all 34 (DOW built as US30); futures track for all 13 with NT8 data (6A AUDUSD, 6B GBPUSD, 6C USDCAD, 6E, 6J, 6N NZDUSD, 6S USDCHF, ES SPX500, NQ, RTY US2000, YM DOW, FDAX DE30, GC). The owner spotted that only 4 futures had been built: the 9 others were missed because the first futures QLIKE study covered 4. Most NT8 files end 2026-11-19 (NQ, GC, 6E to 2026-12-03). Tool check: daily pick = live export on 155/204 CFD lines, 53/78 futures lines.
Calm-day HL p50 beyond (2020 -> 2026-08-20), median of 34 CFD: daily 50.6, live (in sample) 50.3, Forecast 54.9; daily nearer 50 than Forecast on 26/34 CFD and 11/13 futures. Residual misses: US indices too narrow on calm days (US2000 63.5, NQ / SPX500 / DOW 57.7-57.8), quiet crosses too wide (AUDNZD 41.3, EURGBP 42.5, GBPCHF 43.5). Unseen days (since 2026-08-21): daily miss below Forecast on 22/34 CFD, 5/13 futures (small samples).
Why the futures lines sit on the CFD lines: the futures track (site and here) takes sigma from the CFD bars; only widths and the race use futures ranges; futures vs CFD daily HL correlate 0.998, so EURUSD / NQ come out within 1% (gold 4%). A futures-own sigma would be a separate calc (offered as a track). Forward scorer block 3 covers all 47 tracks; scatter covers all 34.

### Q5 (2026-12-04, owner: "futures track against the futures qlike calc ... on the export of the vol forecast v3 page"). Tool check, then market finding
`q5_futures_compare.py`; Q3 track FO (futures-own sigma: ladder.build(sym, "F"), race and widths on futures ranges, `qlike_daily/fut_own/`). 13 contracts scored on the futures' own London sessions. Tool check: replayed export sigma vs js/ladderV2Qlike.fixture.json within 0.2% (EURUSD HARCJ 0.30893 vs 0.30829; input data revised since).
Pinball over HL/OH/OL/Close+/Close- p50/p75/p90 vs the export, 2020 -> 2026-08-20 (export in sample): daily CFD-sigma +0.3 to +1.2% (NQ -0.15, tie), daily own-sigma +0.2 to +1.4%, Forecast +1.5 to +10.2%. Own vs CFD sigma: own lower on AUDUSD, DOW, EURUSD, GBPUSD, NZDUSD, USDCAD, USDCHF; CFD lower on DE30, GOLD, NQ, SPX500, US2000, USDJPY; differences under ~1%. Unseen (2026-08-21 -> data end, 62-73 days): all three QLIKE versions level, intervals cross 0. Verdict: sigma source does not matter; the export's calc stands; no change to the live export.

### U1: every level is a level, the QLIKE system levels (2026-12-04, owner: "surely all levels are just levels with the right distribution, probabilities etc rated on them"; "in the qlike system we only care about the high low which are a dynamic level per day and then the close + and -, median, 75th and 90th")
Found while preparing it: the replay's "HL p50/p75" touches were the O-H / O-L lines from the open, not the dynamic HL projection. `u1_levels.py`: levels Open; Proj H / Proj L p50/75/90 = session low so far + HL width / high so far - HL width (as vol-forecast-v3.html, low/high strictly before the touch minute; a projected level on the wrong side of the open is skipped); Close+ / Close- p50/75/90. Daily-rebuilt QLIKE CFD lines (Q3). Touch and re-arm as C3b (k = 0.1 sigma). One rule: through = next level out first (beyond p90 = p90 + (p90 - p75)), rejected = level behind first (p50's = the open; the open's = the opposite Close p50), neither, within 4 h; dynamic targets frozen at the touch minute. One model for all levels (level family + quantile in base), layers base -> touch -> dist -> speed, walk-forward as C4. Output `replay_levels/` (replay default view), `tables/u1_levels_<I>.json`.
Out of sample 2020-10 -> 2026-12-01, log-loss lift of vol layers vs normal [95% day bootstrap]:
big move next hour: open GOLD 7.1 [5.1, 9.1], NQ 15.1, EURUSD 9.3, GBPUSD 8.1; Close+- 10.8 / 17.1 / 11.4 / 9.6; Proj H/L 13.2 [10.9, 15.4] / 23.8 [19.8, 27.7] / 15.0 / 11.5 (all clear 0).
which way: open 0.17 / -0.43 / 0.36 / -0.32; Close+- 0.12 / 0.33 / 0.32 / 0.19; Proj H/L 1.06 [0.22, 1.80] / 0.25 / 1.57 [0.58, 2.61] / 0.41. 2 of 12 clear 0 (no multiplicity correction; lead only).
Base rates: Proj H/L through 32-38%, rejected 20-26%, neither 36-47%; Close+- through 29-32%, rejected 23-29%; open 17-20% each way, neither 61-65%.
Reading: size, not direction, again, now at the owner's level set; the vol layer matters most once the day has filled its expected range. Next: futures (NQ, GC, 6E) through the same engine; Proj H/L which-way as a pre-registered forward candidate if the owner wants.

### U1 on futures (run 2026-12-05). Market finding, exploratory, walk-forward 2020-10 → 2026-12-03

NT8 continuous NQ, GC, 6E (`NQ_F`, `GOLD_F`, `EURUSD_F`), lines from `qlike_daily/fut` (CFD-bar sigma, futures widths), surface rebuilt
on the futures' own bars (a2 run 3, a3; a3 reads the CFD twin's forecast_history for its availability note only). Lift vs normal odds (day bootstrap):

| | Close± | Open | Proj H/L |
|---|---|---|---|
| Big move, NQ / GOLD / EURUSD fut | 16.8 / 11.0 / 10.9% | 14.6 / 8.1 / 8.4% | 22.9 / 14.0 / 14.4% |
| Which way, NQ / GOLD / EURUSD fut | 0.3 / 0.4 / 0.4 | **−1.07 [−1.77, −0.40]** / 0.7 / 0.3 | 0.6 / **1.08 [0.27, 1.92]** / **1.17 [0.16, 2.18]** |

Same picture as the CFDs: size yes everywhere, Proj H/L strongest; which way only gold and EURUSD at Proj H/L. Futures and CFD prices
move almost together, so this is a repeat on near-identical data, not independent confirmation; the forward check (F1 block 4) stays the test.

### Drift check (2026-12-05, owner: "are we pulling away from cog's analysis by adding in lots of noise analysis?")

Yes, partly. G1 (dealer gamma, a library paper), I1 (momentum, a direction signal), the US-index calm fix and the size-only trade brief were
not from C.OG. Parked (I1 is still scored forward but gets no more work). The queue goes back to his open items from §23: L1 (expected change in vol at every horizon,
his own pick on 2026-12-01), Track B (what leads to what: reversion vs continuation), pre-positioning lead time. The daily QLIKE base and U1
levels stay: they are the owner's pipeline that his analysis runs on.

## 29. Two briefs: B1 "what leads to what" and B2 pre-positioning lead time (written 2026-12-05, waiting for owner go)

Owner, 2026-12-05: "let's continue to answer C.OG's questions first and direct these." Order set from the C.OG question
list on the research board: M8 (partly), M7 (open), then the smaller open items (below). Correction logged: on 2026-12-05 I
said L1 had never run; it ran on 2026-12-02 and again to 1 Dec (§20 outcome, §22). It is not a gap.

### B1: what leads to what (C.OG M8, "certain characteristics … will point to a mean reversion opportunity vs continuation")

**What we test.** When a vol event starts, or price reaches one of the QLIKE system levels, does the state just before it
tell us *how it will play out*? Not only "through or rejected" (U1 asked that and got ~0), but the full set of endings
the book designed in §6: continuation, reversal through the start, reversion back to the start, reversion to VWAP,
fizzle-quiet, chop.

**Why it matters.** It is the one part of his message we have only run in simple form. U1 says "which way" is a coin flip at
the levels. A richer ending can still carry information when the plain up/down split does not. For example, "this one
fizzles" vs "this one runs" is a size and timing answer, which fits his "no direction needed".

**What is new since C2/C3b/U1.**
1. The full ending labels from §6 B2, fixed now, before any outcome is looked at.
2. **Placebo events:** same instrument, same minute of day, same vol level, no event. Real events must end differently from these.
3. **Price-only baseline:** the same endings predicted from the move into the event alone. The vol state has to add something beyond the move itself.
4. **His characteristics as the registered separators:** acceleration sign (covers M4, the second derivative, at the moment it matters), vol level when it starts (from calm or from already high), agreement across horizons (short gap alone vs short and 1d/4w rising together), direction vs the 1-week trend, jump vs steady build (bipower share), scheduled release or not.

**Rule (fixed before the run).**
- **Events:** (a) vol events = short/long gap crosses above its noise threshold (the C1 definition), refractory 60 min; (b) every U1 level touch (Open, Proj H/L, Close±).
- **Prices and instruments:** daily QLIKE base; EURUSD, GBPUSD, GOLD, NQ CFDs, with NQ/GC/6E futures as a repeat.
- **Timing:** entry reference = open of the bar after the trigger (no trigger-bar close).
- **Barriers and horizons:** m ∈ {0.5, 1} σ_H; H ∈ {1 h, 4 h}; ε = 0.1 σ_H. If both barriers fall in one minute the event is "ambiguous": counted and reported, not forced into a class.
- **Also recorded:** time to exhaustion, efficiency ratio, MFE/MAE.
- **Walk-forward:** 6-month blocks, 3-year calibration, 2020-10 to the latest complete session. Every day is shown; forward days from 2026-12-04.
- **Pass (the §6 B5 gate):** the ending mix in at least one registered separator cell differs from placebo **and** beats the price-only baseline out of sample (log-loss, Holm-adjusted over the registered cells), in both halves, on at least 2 of the 4 instruments.

**Possible outcomes.**
- **Pass:** those cells become the first "what leads to what" layer, removable and with its own switch. The configuration stage can then use it (fade vs follow, or stand aside on fizzles).
- **Fail:** banked by separator, and M8 is answered: vol characteristics tell size and timing, not how it ends. The programme stays a sizing/filter layer, which is what C.OG's 1 Dec reply already allows.

**One concept to learn.** *Placebo control:* if "events" picked at random times end the same way, the event itself carried nothing.

### B2: pre-positioning lead time (C.OG M7, "potentially pre positioning before large breakouts or large mean reversion")

**What we test.** Turn it round: start from the big moves, and look back for whether the vol signals fired first, and how
early.

**Rule (fixed before the run).**
- **Big move:** a 1-hour move ≥ the 90th percentile of time-of-day-adjusted 1-hour moves, measured on earlier days only.
- **Signals:**
  - the vol event (as B1);
  - the build-up variable from A3;
  - expected change in vol from L1 crossing its top fifth.
- **Measured per signal:**
  - share of big moves preceded by it within 15 / 30 / 60 / 120 min (recall);
  - share of its firings followed by a big move within 60 min (precision), against placebo times at the same minute and vol level;
  - median lead in minutes.
- **Pass:** precision above placebo with the interval clear of 0, in both halves, on at least 2 of the 4 instruments, **and** a median lead ≥ 15 min. Under 15 minutes is too late to pre-position.

**Possible outcomes.**
- **Pass:** a usable early warning, and its lead time sets how early the configuration stage can act.
- **Fail on lead:** the signals only confirm a move already under way. It is still a size layer, not a pre-positioning one.

**Cost.** Two scripts (`b1_resolution.py`, `b2_lead.py`), about 1-2 h CPU at below-normal priority. Tables in
`tables/b1_*.json` / `b2_*.json`, a card on vol-term-structure.html, board cards vts-trackb / vts-lead.

### After B1/B2 (C.OG items still open, in order)
1. Index calm-day recalibration (his residual rule; scatter shows US indices +6-10% on calm days).
2. Forecast error as a live update to the day's lines (his feedback loop).
3. Second derivative on expected change (the rest of M4).
4. Jump diffusion split.
5. Expected change vs implied vol (NQ, gold).
6. The 9 questions only he can answer (§9): the owner sends them.

### B1 and B2 outcome (run 2026-12-05, owner go). Market finding, exploratory, 2020-10 → end of data, daily QLIKE base

Scripts `b1_resolution.py`, `b2_lead.py`; tables `tables/b1_resolution_<I>.json`, `tables/b2_lead_<I>.json` (4 CFDs + NQ_F,
GOLD_F, EURUSD_F). Ambiguous endings (both barriers in one minute): 0.0% everywhere.

**B1. The written gate passes on 5 cells** (same cell on ≥2 of 4 CFDs, Holm over 104 cells per instrument, both halves):
touch 1σ/60m level=high (EURUSD, NQ); touch 1σ/240m accel=decel, trend=with, release=none (EURUSD, NQ); touch 1σ/60m
trend=with (GBPUSD, NQ). The NQ futures repeat all five; EURUSD futures repeat level=high. Lift over the move-only model is small: family-wide
+0.1 to +0.6% log-loss (largest NQ touch 1σ/240m +0.56 [0.27, 0.82]); 0.5σ barriers mostly ~0.

**What the lift is made of.** Real events vs dummy moments (touch, 1σ, 4 h; EURUSD/GBPUSD/GOLD/NQ): carry on 31-32% vs 24-25%,
reverse 29-31% vs 23-25%, back to start ~17% vs 15-18%, fizzle 5-6% vs 8-11%. Both directions rise together: size, again.
By separator, the share reaching ±1σ moves a lot (timeframes agreeing 71-79% vs alone 55-60%; high vol level 63-72% vs calm
56-62%; release in the 30 min before 66-73%), while carry-on minus reversal stays within about ±3 points and does not line up
across instruments. **Answer to M8 (ours):** his characteristics sort *whether* a move resolves (reaches a barrier or fizzles / comes
back), not *which way*. That is consistent with every earlier which-way result and with his 1 Dec "no direction needed".

**B2. Fails the gate.** Precision lift vs dummy times (pp), gap / build / expected change top fifth:
EURUSD −0.8 / −0.3 / −5.4; GBPUSD +0.3 / −0.1 / −3.0; GOLD −0.9 / −1.6 / −0.9; NQ **+1.4 [0.19, 2.72]** / −1.7 / −0.7. NQ's vol event
passes on its own (both halves, median 40 min from the last firing; NQ futures +1.49 [0.18, 2.82]), so it is one instrument, not the gate.
Recall within 60 min ≈ dummy everywhere (e.g. EURUSD 34.6% vs 35.3%). A high expected change on FX is followed by fewer big
hours than its dummies (it fires when vol is low against the forecaster's time-of-day rise, which often doesn't come). **Answer to M7 (ours):**
the vol signals say a move is under way and how big it may get; they do not give advance warning, except a faint NQ lead to
watch forward.

**Next (C.OG queue):** index calm-day recalibration (his residual rule) → forecast error as a live line update → second
derivative on expected change → jump split → expected change vs implied.

## 30. Five briefs: the rest of C.OG's open items (written 2026-12-05; owner go the same day: "Ok do all 5")

Rules fixed here before any of them runs. All use the daily QLIKE base, walk-forward (3-year calibration, 6-month blocks,
2020-10 → end of data, every day shown), below-normal priority. "Core 4" = EURUSD, GBPUSD, GOLD, NQ.

### R3: calm-day recalibration (his residual rule, snippet 15: "if not, then we can do targeted recalibration")
**What.** The scatter shows US indices' day ranges running 6-10% above the HL p50 on calm days (his ATR regime < 25th pct).
**Layer.** On a calm day, multiply the HL p50/p75/p90 widths by exp(median log(actual/p50)) over the previous calm days
(expanding, all earlier calm days, at least 60). It applies only when that trailing median is beyond ±3% (targeted: no change where the
residuals already sit at 0). The base lines are never changed: this is a removable layer.
**Score.** Calm days from 2020-10, all 34 CFDs: pinball loss at p50/75/90 (layer vs base, day bootstrap) and the beyond rates
(target 50 / 25 / 10%).
**Pass.** Pinball better with the interval clear of 0 on at least 3 of the 4 US indices (DOW, SPX500, US2000, NQ), and no instrument
worse by more than 1% (the guard against a layer that helps some and hurts others).

### FE1: forecast error as a live update to the day's lines (his "feedback loop")
**What.** At 10:00, 12:00, 14:00 and 16:00 London, the error so far = realised variance since 00:00 ÷ the forecaster's
expected variance for that part of the day (the trailing time-of-day share). Updated HL p50 = max(range so far, p50 × ratio^β).
β is fitted walk-forward per checkpoint: the slope of log(final HL / p50) on log(ratio) over the calibration window.
**Benchmarks.** (a) The static p50. (b) The naive dynamic line max(range so far, p50), which is what Proj H/L already uses.
**Score.** Mean squared log error of the final day's HL, and the p50 beyond rate (target 50%).
**Pass.** Beats (b) with the day-bootstrap interval clear of 0, in both halves (split 2023-10-01), on at least 3 of the core 4.

### M4b: second derivative of expected change
**What.** L1's expected change in vol over the next hour (M3) at every 5-minute mark. Its first difference (speed) and second
difference (acceleration) over k ∈ {15, 30, 60} min.
**Test.** Does adding them to M3 improve the share of next-hour vol change explained? Out of sample, M3 vs M3 + speed vs
M3 + speed + acceleration. Within each block, stage 1 is fitted on the calibration window only.
**Pass.** Acceleration adds R² > 0 in at least 80% of blocks on at least 3 of the core 4, at all three k. A2/A3 dropped acceleration
for giving different answers at different lags, so stability across k is part of the rule.

### J1: jump split (diffusive vol vs jumps)
**What.** Split each recent window's realised variance into a steady part (bipower) and a jump part (max(RV − BV, 0)), for the
last 60 min, 240 min and the previous session.
**Test.** Added to L1's M3 at the 1-hour and 4-hour horizons: does the split explain more of the next vol change than total
variance alone?
**Pass.** R² gain > 0 in at least 80% of blocks on at least 3 of the core 4, at both horizons.

### IV1: expected change vs implied vol (NQ via VXN, GOLD via GVZ, EURUSD via CME iv30)
**What.** At the 22:00 London reading, the implied variance for the next 30 days (IV²/12, from that day's Cboe close at 21:15
London, so no lookahead) next to L1's daily model.
**Test.** Does IV (and IV² minus the forecaster's variance, the variance risk premium) add to expected change in vol at 1 day,
1 week and 2 weeks? Out of sample.
**Pass.** R² gain > 0 in at least 70% of blocks at 1 week and 2 weeks, on at least 2 of the 3. The data ends 2026-10-20 (Cboe)
and 2026-09-04 (CME), so the last block is short.

### What each outcome leads to
- **R3 pass:** the index calm layer goes on the base, with a switch.
- **FE1 pass:** a live "update the lines with today's error" layer, a candidate for the v3 page later. This is research only; the live export is unchanged.
- **M4b / J1 / IV1 pass:** extra inputs to the expected-change layer.
- **Any fail:** banked, and that C.OG item is closed with the reason.

### §30 outcomes (run 2026-12-05). Market findings, exploratory

**R3 calm-day recalibration: fail.** `r3_calm_recal.py`, `tables/r3_calm_recal.json`. The layer moves the indices' calm-day
p50 beyond rate toward 50% (DOW 57.2→50.7, SPX500 56.2→48.3, US2000 61.5→53.1, NQ 57.9→55.3, GOLD 54.4→49.7), but total pinball
(p50/75/90) gains are small and not clear of 0 (SPX500 +1.06 [−1.29, 3.20], US2000 +0.87, DOW +0.23, NQ −0.29), and EURCAD −1.47 / EURUSD
−1.05 get worse. 0 of 4 indices; no layer. Reading: the tilt is real at p50 but too small and too noisy to fix without hurting the wider quantiles.

**FE1 forecast error as a live update: pass at 14:00 and 16:00 (4 of 4), not earlier.** `fe1_live_update.py`,
`tables/fe1_live_update.json`. Squared log error of the final day range vs the naive dynamic line (max(range so far, p50)):

| | 10:00 | 12:00 | 14:00 | 16:00 |
|---|---|---|---|---|
| EURUSD | +1.9 [−0.8, 4.7] | +2.0 | **+12.2 [7.3, 16.9]** | **+21.2 [15.4, 26.7]** |
| GBPUSD | +2.5 | +2.7 [0.0, 5.7] | **+10.2** | **+16.9** |
| GOLD | +1.6 | +1.9 | **+9.3** | **+24.7** |
| NQ | +2.6 [0.7, 4.5] (one half <0) | +2.8 | **+6.9** | **+17.7** |

β (how much of the error carries into the rest of the day) 0.16-0.42, rising through the day. Beyond rates late in the day
are not informative (the line sits on the range so far). Reading: from midday on, today's vol error is the single most useful update to the
day's HL expectation; earlier, it barely beats the dynamic line already on the site. Candidate layer for Vol Forecast v3
(research only; live export unchanged).

**M4b second derivative of expected change: fail.** `l2_augment.py`, `tables/l2_augment_<I>.json`. Acceleration adds R² in
≥80% of blocks only at k = 30 min and only on EURUSD (92%) and GBPUSD (100%); GOLD and NQ 77%. At k = 15 and 60 it is near zero.
Gains are tiny (+0.2-0.3 pp R²). Same as A3: the second derivative depends on the lag chosen. Closed.

**J1 jump split: fail on the gate, strong on NQ.** Blocks with gain at 60m / 240m: EURUSD 77 / 85%, GBPUSD 69 / 77%,
GOLD 62 / 46%, NQ **100 / 92%** (NQ +1.56 pp R² at 1 h). On NQ, steady vol and jumps carry different information about the next
hour (US data opens); elsewhere the split adds little. NQ-only input to the expected-change layer.

**IV1 implied vol: pass.** `iv1_implied.py`, `tables/iv1_implied.json`. R² gain over L1's daily model (share of blocks positive):

| | 1 day | 1 week | 2 weeks |
|---|---|---|---|
| NQ (VXN) | +4.6 pp (92%) | **+10.6 (83%)** | **+15.1 (75%)** |
| GOLD (GVZ) | +7.6 (92%) | **+17.3 (92%)** | **+15.3 (92%)** |
| EURUSD (CME iv30) | +5.8 (90%) | **+13.1 (90%)** | **+12.7 (80%)** |

The options market's vol and its premium over our forecaster roughly double what we can explain of vol change at 1-2 weeks,
which is exactly where L1 faded. Implied vol becomes an input to the expected-change layer at multi-day horizons. Data ends 2026-10-20
(Cboe) / 2026-09-04 (CME): a feed to keep current.

**C.OG list after §29-§30.** Answered: M1-M8 and his whole 3 Dec checklist. Open only: the 9 questions to him (§9) and
"positive returns without a direction" (configuration stage).

## 31. Brief: second round on pre-positioning (P2) and the second derivative (D2) (written 2026-12-06; owner go 2026-12-06: "document what we did first and the new tests in the page and then run it all")

Owner, 2026-12-06: "How can we do more tests to try the pre positioning and the 2nd derivative." A null is not dead (house rule):
each test below goes after a specific reason the first round may have missed.

### Why the first round may have missed

**Pre-positioning (B2).**
1. The target was a big **net** 1-hour move. C.OG says "large breakouts **or** large mean reversion": a vol expansion,
   which can have a big range and little net move.
2. The signals were one-off firings scored by hit rate. Pre-positioning is a **state**: "the chance of an expansion is raised".
   That is better scored as a probability (a hazard model) against time of day.
3. We only looked for vol already **widening** (gap, build-up). The classic setup before a breakout is the opposite:
   **compression** (short vol unusually low against long, ranges narrowing, a long time since the last expansion).
4. Only 1 hour ahead. Implied vol worked at 1-2 weeks (IV1). The market may price an expansion days ahead: a high implied
   premium over realised is the market pre-positioning.
5. Each market was tested on its own. A vol event in one market may lead another (US indices or USDJPY before FX, VIX/VXN
   before NQ).

**Second derivative (A3, M4b).**
1. It was taken as a double difference of a noisy series, which amplifies noise. That is the usual reason the answer flips with the lag.
2. It was tested as a straight-line input. It may matter only at extremes (sharp acceleration or sharp deceleration).
3. It was asked to predict price or the next hour's vol level. C.OG's wording ("how fast the rate of change is changing") fits
   **turning points**: is the expansion about to peak?
4. Only realised vol was used. Implied vol (VXN / GVZ / VIX daily since 2009) is far smoother, so its curvature is cleaner.

### P2: pre-positioning, four tests (core 4 + NQ/GC/6E futures, walk-forward, every day shown)
- **P2a, the vol-expansion target.**
  - Target: an expansion hour, where the next 60 min's realised variance is at least the 90th percentile of its time-of-day-adjusted history (earlier days only).
  - Re-score the B2 signals on this target.
- **P2b, a hazard model.**
  - Question: the chance of an expansion starting within 30 / 60 / 120 min.
  - Base: time of day + calendar (scheduled release ahead) + forecast size.
  - Added: the vol state, compression measures (short/long gap in its bottom fifth, narrowing 30-min ranges, minutes since the last expansion), build-up, and expected change.
  - Score: log-loss lift, day bootstrap, both halves.
- **P2c, days ahead.**
  - Question: the chance of a top-decile range day in the next 1 / 3 / 5 sessions.
  - Inputs: compression at 1d-4w, the implied premium (IV² over our forecaster's variance; NQ, GOLD, EURUSD), and his ATR regime.
- **P2d, cross-market lead.**
  - Signal: a vol event in a leader market (SPX500, NQ, USDJPY, GOLD; VXN for NQ).
  - Question: is it followed within 60 min by an expansion in the others, more than at the same minute on other days?
- **Pass (each test):** lift interval clear of 0, in both halves, on at least 2 of the core 4. For P2b/P2c, the lift must also hold at least 15 minutes (P2b) or 1 session (P2c) ahead of the target window, so it is a real lead and not the move itself.

### D2: second derivative, four tests
- **D2a, a smooth estimator.**
  - Estimate level, speed and curvature of log vol together, with a local-trend Kalman filter and a Savitzky-Golay fit, instead of double differences.
  - Re-run the M4b test (does it add to expected change) at k = 15 / 30 / 60.
  - Stability across k is part of the pass.
- **D2b, extremes only.**
  - Acceleration in its top and bottom tenth (sharp speeding up / slowing down) as flags, not a straight line.
  - Same test.
- **D2c, turning points.**
  - Target: does vol peak within the next 30 / 60 min (realised vol 30 min later is lower than now, after a rise)?
  - Inputs: speed, then speed + curvature.
  - Also: the curvature sign at B1 vol events against time to exhaustion.
- **D2d, implied-vol curvature, daily.**
  - Speed and curvature of VXN / GVZ / VIX (smooth daily series, 2009 →) against next 1-5 session realised vol change and regime changes.
  - Benchmark: L1 + IV level (IV1).
- **Pass:** gain clear of 0 in at least 80% of blocks (D2a/b/c) or 70% (D2d), on at least 3 of the core 4 (D2d: 2 of NQ / GOLD / EURUSD), and the same sign at all three k.

### Outcomes
- **Any P2 pass:** the first real pre-positioning layer, with its lead time, goes to the forward check.
- **All fail:** M7 closed with every angle tried.
- **D2 pass:** curvature joins the expected-change layer, or a "vol peaking" flag for exits and stand-asides.
- **D2 all fail:** M4 closed for good.

**Cost:** four scripts (`p2_hazard.py`, `p2_cross.py`, `d2_curvature.py`, `d2_implied.py`), about 2-3 h CPU at below-normal priority.

### §31 outcome (run 2026-12-06, owner go). Market findings, exploratory, 2020-10 → end of data

Scripts `p2_hazard.py`, `p2_cross.py`, `d2_curvature.py`, `d2_implied.py`; tables `tables/p2_hazard_<I>.json`, `p2_cross.json`,
`d2_curvature_<I>.json`, `d2_implied.json`. Burst onsets per instrument 1,425-1,590 in the test period.

| Test | Verdict | Numbers (EURUSD / GBPUSD / GOLD / NQ) |
|---|---|---|
| P2a B2 signals on the burst target | fail | precision lift ≤ ~0 everywhere (15-60 m: −0.1 / −0.1 / −0.3 / +0.05 pp for the gap) |
| P2b hazard +15..+60 m | **pass, 4 of 4** | log-loss lift +1.9 [1.2, 2.5] / +2.7 [2.0, 3.6] / +2.0 [1.3, 2.6] / +4.5 [3.5, 5.6] %, both halves; +15..+30 m and +15..+120 m the same |
| P2c top-tenth day in 1/3/5 sessions | fail | lifts −1.7 to +0.5%, none clear in both halves |
| P2d cross-market | **pass: SPX500** | SPX500 → EURUSD +2.33 pp [0.79, 3.91] (7.7% vs 5.4%), → NQ +3.07 [0.89, 5.31]; NQ → EURUSD +2.22 [0.59, 3.90] (one follower); USDJPY, GOLD: none |
| D2a SG curvature in expected change | fail | ≥80% blocks only at k = 30 (EURUSD 92%, GBPUSD 100%); k15/k60 ~0 |
| D2b curvature extremes | fail | NQ k15/k30 only |
| D2c vol peaks within 30 min | **pass, 4 of 4, all k** | 100% of blocks everywhere; gain +0.44 to +1.18% log-loss, after controlling for the last 5/15 min and the window's leaving part. 60-min peaks: k30/k60 pass, k15 ~0 |
| D2d implied-vol curvature (daily) | fail | sign flips with k on NQ, GOLD, EURUSD |

**Reading (ours).** M7: pre-positioning is real as a raised probability. The vol state shifts the chance of a burst 15-120 min
ahead beyond time of day, scheduled releases and forecast size, on every core market. US equity vol bursts lead EURUSD by
15-60 min. One-off triggers (B2, P2a) and day-scale setups (P2c) don't work. M4: the second derivative is not a forecaster of the vol
level (lag-dependent again, also for implied vol), but it does tell a rising burst is about to peak, at every window. That is an
exit / stand-aside input, consistent with "how fast the rate of change is changing". Next: which inputs drive P2b (ablation), then
P2b, P2d (SPX500 → EURUSD) and D2c to the forward scorer.

## §32 Brief: what drives the burst hazard (P2b ablation) and does SPX500 add to it (owner go 2026-12-06)

**What.** P2b passed: the vol state raises the chance of a burst 15-60 min ahead. Before it goes to the forward scorer we need
to know *which* part of the vol state carries it, so the live layer uses the fewest inputs. Same rows, target (+15..+60 min),
walk-forward, base (hour + forecast size + scheduled release) and lift statistic as P2b. Groups:
level (L|5m, L|30m, L|2h, L|1d, L|1w), gaps (G|5m-2h, G|30m-1d, G|2h-1w, G|1d-4w), compression (nr, since, comp, build-up),
forecaster (eca, ecb), and new: **SPX500** (its last-30-min variance vs its same-slot mean, log, and whether it crossed its
trailing p90 in the last 30 min; minutes < m only; not used for NQ's twin question as NQ ≈ SPX).
**Tests.** (1) Each group alone on the base. (2) Drop-one: full minus the group vs full (what only that group adds).
(3) SPX500 on top of the full P2b model.
**Rule.** A group *carries* the hazard if alone it passes (interval clear of 0, both halves > 0) on ≥ 3 of 4. It is
*needed* if drop-one passes on ≥ 2 of 4. SPX500 earns its own forward-scorer slot if (3) passes on ≥ 2 of EURUSD / GBPUSD / GOLD.
**Outcomes.** One or two groups carry it → the live layer is just those. Everything is shared → keep the full model.
SPX500 fails (3) → its P2d lead is the same information as the local vol state; drop it from the scorer.

### §32 outcome (run 2026-12-06). Exploratory; target +15..+60 min; log-loss lift %

| Group | alone (EURUSD / GBPUSD / GOLD / NQ) | drop-one (what only it adds) |
|---|---|---|
| level L|5m-1w | +0.84 / +1.21 / +1.11 / +3.22, all pass | ~0 everywhere |
| gaps G|… | +1.15 / +0.71 / +0.94 / +2.92, all pass | ~0 everywhere |
| compression (nr, since, comp, build-up) | +0.23 / +0.20 / +0.07 / +0.41 (3 pass, tiny) | ~0 everywhere |
| **forecaster (eca, ecb)** | **+1.58 / +2.38 / +1.35 / +3.82, all pass** | **+0.73 / +1.44 / +0.38 / +1.34, all pass** |
| SPX500 on top of full | +0.02 / −0.19 / +0.08 (none pass; GBPUSD worse) | n/a |

**Reading (ours).** The forecaster's expected change over the next hour, and its gap to the last hour, carry most of the
hazard and are the only group nothing else replaces (passes drop-one on 4 of 4). Level and gaps hold the same
information as each other: each works alone and neither adds once the other is present. Compression
("quiet before the storm") adds almost nothing on its own and nothing unique. The SPX500 lead (P2d) is the same information as
each market's own vol state: it adds nothing to the full model, so it is dropped from the forward scorer.
Live layer: forecaster inputs + the level group (the simpler of the two equivalent groups).

## §33 Brief: are the round 2 passes big enough to use, and do they hold on markets we never looked at? (written 2026-12-06; owner go 2026-12-06)

**Why.** P2b (burst chance, forecaster inputs + level) and D2c (vol peaks within 30 min) passed on the core 4, but (a) a
2-5% log-loss gain says nothing about whether the odds move enough to act on, and (b) we picked them after looking at the
core 4's whole history; D2c used every date to 1 Dec, so no unseen period is left for it. Other markets are the honest holdout.

**Part A: in trading terms (core 4, the same walk-forward re-run with predictions saved).**
- P2b (forecaster + level, the §32 layer): burst rate within +15..+60 min by decile of the predicted chance, vs the base
  rate (~6%), and vs the base model's deciles. Also P2b's gain with only the §32 inputs (does the slim layer keep the full gain?).
- D2c (k = 30): share of rising-vol moments that peak within 30 min, by decile of the predicted chance, vs ~63% base.
- Holm across round 2's 8 tests (bootstrap p from the same day-bootstrap).
- Read: "usable" if the top tenth is >= 2x the base rate for P2b (>= 12%), and >= +10 pp above base for D2c. Reported
  whatever the answer; below that the layer stays as context only.

**Part B: replication on 8 markets never used in any selection.** USDJPY, AUDUSD, USDCAD, EURGBP, GBPJPY (FX),
SPX500, DE30, UK100 (indices). Each needs the A1-A3 build (grid, time-of-day adjustment run 3, state variables), the same
code as the core 4 and futures, with releases from each market's own currencies (DE30 EUR, UK100 GBP, SPX500 USD).
Same specs, refitted walk-forward per market (the spec is frozen, not the coefficients); nothing tuned.
- P2b slim layer: pass per market = lift interval clear of 0 and both halves > 0.
- D2c k = 15 / 30 / 60: pass per market = gain > 0 in >= 80% of blocks at all three k.
- **Replication confirmed if each passes on >= 6 of 8.** 4-5 of 8 = partial (name which fail); <= 3 = the core-4 result was
  selection, and the layer is withdrawn from the forward plan.

**Cost.** A few hours, below-normal priority, local data only (no paid APIs). No live calcs or exports touched.

### §33 outcome (run 2026-12-06, owner go "Go on §33 as written"). Exploratory; walk-forward 2020-10 → 2026-12-01

Script `scripts/vol-term-structure/r33_replicate.py`; tables `tables/r33_partA_<I>.json`, `r33_partB_<I>.json`, `r33_holm.json`.
Core-4 inputs are the §31 caches (to 2026-12-01; the stale cut-at-August copies are kept in `data/pre_unlock_2026-08-20/`).
Check: the full P2b model reproduces §31 (EURUSD +1.885 vs +1.89; NQ +4.52 vs +4.5), and D2c k30 is identical (EURUSD +0.792).

**Part A: in trading terms (core 4).** "Top tenth" = the honest one: the threshold is the 90th percentile of the model's own
calibration-window predictions, so it is known before the test block.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| P2b slim layer lift (full model) | +1.78 (+1.89) | +2.66 (+2.74) | +1.75 (+2.00) | +4.46 (+4.52) |
| slim keeps % of full | 92 | 107 | 90 | 106 |
| burst base rate | 6.25% | 6.19% | 5.84% | 5.33% |
| top tenth: base model → slim layer | 10.6 → **11.5%** (1.83×) | 9.3 → **12.6%** (2.03×) | 10.6 → **11.0%** (1.88×) | 8.4 → **11.7%** (2.20×) |
| bottom tenth: base model → slim layer | 4.3 → **1.7%** | 3.7 → **2.3%** | 2.7 → **1.6%** | 3.2 → **1.1%** |
| D2c peak rate, base (rising-vol moments) | 63.2% | 64.3% | 63.7% | 62.1% |
| D2c top tenth (with curvature) | **93.3%** (+30 pp) | **93.7%** (+29) | **90.1%** (+26) | **88.8%** (+27) |
| top decile: speed only → + curvature | 92.9 → 93.2 | 92.8 → 93.3 | 89.2 → 89.8 | 88.7 → 89.0 |

**Holm across round 2's 8 tests** (α 0.05; per-test p = the k-th smallest market p, k = markets the rule needs):
P2b p < 0.0001 (threshold 0.0063) **survives**; D2c p < 0.0001 (0.0071) **survives**; P2d p = 0.003 (0.0083) survives on a
normal approximation that favours it (it is already dropped as redundant, §32); P2a 0.28, P2c 0.23, D2a 0.29, D2b 0.71, D2d 0.83 do not.

**Part B: replication on 8 markets never used in any selection** (A1-A3 built for each with the same code; nothing tuned).

| Market | P2b slim lift [95%], halves | top tenth (× base) | D2c share of blocks > 0, k15 / k30 / k60 | D2c top tenth vs base |
|---|---|---|---|---|
| USDJPY | +1.02 [0.16, 1.88], 0.3 / 1.8 **pass** | 10.6% (2.02×) | 100 / 100 / 92 **pass** | 92.5 vs 65.9 |
| AUDUSD | +2.33 [1.63, 3.04] **pass** | 12.9% (2.10×) | 100 / 100 / 92 **pass** | 92.7 vs 64.8 |
| USDCAD | +1.86 [1.20, 2.50] **pass** | 12.4% (2.02×) | 100 / 100 / 92 **pass** | 92.1 vs 61.1 |
| EURGBP | +3.12 [2.22, 4.01] **pass** | 13.1% (1.96×) | 100 / 100 / 100 **pass** | 94.1 vs 64.0 |
| GBPJPY | +3.14 [2.12, 4.17] **pass** | 10.7% (2.10×) | 100 / 100 / 100 **pass** | 92.1 vs 65.4 |
| SPX500 | +4.19 [3.25, 5.13] **pass** | 11.1% (2.25×) | 100 / 100 / 100 **pass** | 87.3 vs 61.2 |
| DE30 | +3.49 [2.54, 4.42] **pass** | 10.5% (2.11×) | 100 / 100 / **77** fail | 91.5 vs 65.9 |
| UK100 | +4.88 [3.78, 5.96] **pass** | 11.3% (2.24×) | 100 / 100 / 92 **pass** | 92.7 vs 65.0 |

**Verdict: replication confirmed for both.** P2b slim 8 of 8; D2c 7 of 8 (DE30 fails only at k = 60, 10 of 13 blocks).

**Reading (ours).**
1. The burst-chance layer is real and general: it holds on every unseen market, FX and indices, with the same 4+2 inputs.
   It is **stronger as a "nothing coming" read than as a "something coming" read.** At the top it moves the burst rate from
   the base model's 7-11% to 10.5-13% (≈2× the raw base rate; 2× met on 9 of 12 markets, missed narrowly on EURUSD 1.83,
   GOLD 1.88, EURGBP 1.96). At the bottom it cuts the rate to 0.6-2.3%, against 1.9-4.4% for the base model: quiet windows are
   called with about half the false alarms. Use: stand aside / widen patience in the bottom tenth; treat the top tenth as
   "watch", not a trigger.
2. The peak model is usable on its own terms: in rising-vol moments the top tenth peaks within 30 min 87-94% of the time
   against 61-66% base (+23 to +30 pp, all 12 markets). But almost all of that comes from speed and the recent activity
   profile; **curvature itself moves the top decile by only +0.0 to +0.7 pp**. C.OG's second derivative is a consistent,
   small refinement of the "vol is peaking" flag, not the source of it.
3. The slim P2b layer (level + forecaster) matches or beats the full model (90-107% of its gain), so the live layer stays slim.

**Data notes.** `calendar_events.csv` holds USD / EUR / GBP only, so JPY, AUD and CAD releases are absent for USDJPY,
AUDUSD, USDCAD and GBPJPY (their A2 adjustment is less flat: AUDUSD 1.69, USDCAD 1.70 trimmed max/min vs EURUSD 1.41). A
missing release weakens the base, so on those four part of the layer's gain could be release timing that the forecaster's
time-of-day profile already carries; the four markets with full calendar cover (EURGBP, SPX500, DE30, UK100) pass as strongly,
so this does not carry the result. SPX500
uses the NQ US-closure list in A2 (`a2_seasonal.py`). DE30 and UK100 A2 flatness reads "inf" because those CFDs do not trade
00:00-01:00 London (zero buckets), outside the 07:00-20:00 scoring window. SPX500 was a P2d leader in §31-32 (as an input,
never as a target); the owner kept it in the replication set.

**Next.** §34 below (feed refresh), then the Jul-Dec 2026 time holdout for P2b.

## §34 Brief: refresh the stale feeds the vol layer needs (written 2026-12-06, awaiting go)

**Why.** The time holdout (Jul-Dec 2026) and any live use need inputs past their current ends. Nothing is scored here; this is
data plumbing, so the check is "same numbers on the overlap", not a pass rule.

| Feed | Now ends | Used by | Refresh |
|---|---|---|---|
| Release calendar | `calendar_events.csv` 2026-07-02 | P2b base (release in window), A2 release factor, B1 | Join the Nasdaq continuation `calendar_events_nasdaq.csv` (2026-07-03 → 2026-12-14, refreshed twice a week by CI). It uses other event names and keyword impact, so build a mapping to the A2 classes (fomc, nfp, us_cpi, cb_local, major, moderate) and check it on an overlap: fetch Nasdaq for Jan-Jun 2026 and compare minute-by-minute with the old file. Pass: ≥ 95% of old Major/Moderate USD/EUR/GBP release minutes found, class agreement ≥ 90%. |
| Cboe VXN / GVZ / VIX | 2026-10-20 | IV1, D2d | `python scripts/data/fetch_cboe_vol_indices.py` (free, no key, never shrinks a file) |
| CME iv30 (EURUSD etc.) | `iv_daily_*.parquet` 2026-09-04 | IV1 (EURUSD) | Rebuild from R2 `OI Data/*.csv` with `oi_research_book/scripts/01_build_daily_dataset.py` (read-only R2 fetch); if the R2 capture also stops in Sep, bridge with the QuikStrike `iv_term_daily.csv` archive (to 2026-12-03) and check the two agree on their overlap (Jul 30 → Sep 4) before splicing. |
| NT8 futures M1 | 2026-11-19 | futures level work | Owner export from NinjaTrader (cannot be done from here) |
| Weekly refresh tool | not built | all | One script `scripts/vol-term-structure/refresh_feeds.py` running the three above plus the M1 top-up (`extend_m1_cache.py`), writing a dated freshness table. |

**Outcomes.** All overlaps agree → calendar extended to 2026-12-01 for research, and §35 (the P2b time holdout on
Jul-Dec 2026, frozen spec and coefficients from data ≤ 2026-07-02) can run. Overlap check fails → keep the old calendar and run
the holdout with the release input dropped from base and layer alike (both sides lose it equally).

**Cost.** About 1 h, below-normal priority, free sources only; nothing written to R2 or production stores.

### §34 outcome (run 2026-12-07, owner go). Tool check: feeds refreshed; calendar overlap FAILS the pre-set rule

| Feed | Was | Now | Check |
|---|---|---|---|
| Cboe VIX / VXN / GVZ | 2026-10-20 | 2026-12-04 | free CDN fetch, file only grows |
| EURUSD iv30 | 2026-09-04 | 2026-12-04 | R2 `OI Data/` also stops 2026-09-04 (listed read-only), so bridged with QuikStrike ATM iv30 (total-variance interpolation to 30 days). Overlap 17 days (Jul 30 → Sep 4): mean gap -0.001 vol pts, sd 0.08, level corr 0.90, daily-change corr 0.93; no offset needed. `feeds/iv30_eur_usd_bridged.parquet` |
| NT8 NQ / GC / 6E M1 | 2026-11-19 | 2026-12-07 | pulled through the bridge (backfill + gapfill + stitch). **Hole: Thu 3 Dec 18:11 UTC → Sun 6 Dec 23:00 UTC**, NT8 returns no bars for Friday 4 Dec; owner to reload in NT8, then re-pull |
| Release calendar | 2026-07-02 | Nasdaq mapped to A2 classes to 2026-12-11 (`feeds/events_extended.parquet`) | overlap check below: **fail** |
| Weekly tool | none | `scripts/vol-term-structure/refresh_feeds.py` (m1, cboe, calendar, iv, nt8 steps; writes `feeds/freshness.json`) | |

**Calendar overlap (Jan 1 → Jul 2 2026, USD/EUR/GBP Major+Moderate release minutes, `r34_calendar.py check`).**
First pass found 35%: every Nasdaq stamp from the US clock change (8 Mar) is **1 h early**. Nasdaq's time field is fixed
EST (UTC-5) all year, and `scripts/calendar/fetch_nasdaq_calendar.py` converts it as New York local time. Corrected in the
§34 mapping only (NFP, CPI, FOMC: 100% matched afterwards; they were 1 h off from March before). The fetcher itself, and every
reader of `calendar_events_nasdaq.csv`, still carry the shift: owner call (not changed here).

| Old class | n | found | class agrees |
|---|---|---|---|
| fomc | 8 | 100% | 100% |
| nfp | 13 | 100% | 100% |
| us_cpi | 6 | 100% | 100% |
| cb_local | 20 | 85% | 100% |
| us_major | 62 | 100% | 53% |
| local_major | 38 | 97% | 84% |
| us_moderate | 349 | 63% | 84% |
| local_moderate | 162 | 70% | 75% |
| **all** | 658 | **72%** (rule ≥ 95%) | **79%** (rule ≥ 90%) |

Misses are the old vendor's Moderate tier that Nasdaq tiers Standard or lacks: API crude stocks, MBA mortgage rate, Fed/ECB
speeches, NAHB, TIC flows, Dallas Fed, Case-Shiller, factory orders, budget statement. The P2b base input (`rel60`) is "any
Major/Moderate release in +15..+60 min", so those misses count.

**Verdict (pre-set rule): fail.** Per the brief, §35 runs with the release input dropped from base and layer alike. The
mapped calendar (correct for every high-impact class) is kept for a labelled side-by-side arm only, never the headline.

## §35 Brief: P2b time holdout on Jul-Dec 2026 (written and frozen 2026-12-07 before any holdout number; owner go 2026-12-07)

**Question.** Does the slim burst-chance layer (§32: level L|5m..L|1w + forecaster eca, ecb) still beat the base on months
no P2b fit or choice has seen (2026-07-03 → 2026-12-01)?

**Frozen spec.** Rows, target (burst onset +15..+60 min), features and C grid as §33 (`p2_hazard` / `p2_ablation.frame`).
One fit per market on the 3 years to 2026-07-02 (C chosen on its last 6 months, then refit on all 3 years, as every walk
block); coefficients frozen; scored once on 2026-07-03 → 2026-12-01. Per §34 the release input is dropped from base and
layer alike: base = forecast size + hour of day; layer = base + slim. All 12 markets (core 4 + §33's 8).

**Pass (per market).** Log-loss lift of layer over base > 0 with the day-bootstrap 95% interval clear of 0, and lift > 0 in
both halves (Jul-Sep, Oct-Nov). **Verdict:** confirmed if ≥ 9 of 12 pass; 7-8 partial; ≤ 6 not confirmed out of time
(layer stays research only). Also reported: honest top tenth (threshold = 90th pct of the fit-window predictions) vs base
rate, bottom tenth, and the §33 in-sample lift for comparison.

**Side arm (labelled, not the verdict).** Same, with the release input back in, from the §34 Nasdaq-mapped calendar after
2026-07-02 (DST-corrected; Moderate tier incomplete).

**Data notes.** Features are point-in-time (A2 trailing deseasonalisation, A3 cut-off rebuild checks, QLIKE lines refitted
daily on earlier days). The release input's absence weakens the base, so lifts here are not comparable one-for-one with §33.

### §35 outcome (run 2026-12-07). Market finding: **not confirmed out of time (5 of 12 pass; rule ≥ 9)**

Holdout 2026-07-03 → 2026-12-01 (107-108 days per market), fit frozen on the 3 years to 2026-07-02, release input dropped
(`r35_holdout.py`, tables `r35_holdout_<I>.json`, `r35_summary.json`). Lift = log-loss gain of base + slim layer over base (%).

| Market | burst base rate | lift | 95% interval | halves (Jul-Sep / Oct-Nov) | pass | §33 lift (in sample) | top decile layer / base | bottom decile layer |
|---|---|---|---|---|---|---|---|---|
| EURUSD | 5.6% | +1.76 | -0.94, 4.30 | +2.95 / -0.26 | no | +1.78 | 12.5 / 9.3% | 0.7% |
| GBPUSD | 4.7% | +1.05 | -1.81, 3.98 | +2.64 / -1.25 | no | +2.66 | 12.7 / 11.6% | 0.0% |
| GOLD | 5.0% | -1.07 | -2.89, 1.12 | -1.27 / -0.85 | no | +1.75 | 13.0 / 12.2% | 2.1% |
| NQ | 5.6% | +4.19 | 1.64, 6.64 | +4.42 / +3.79 | **yes** | +4.46 | 11.1 / 9.2% | 0.5% |
| USDJPY | 6.4% | +1.22 | -1.86, 4.00 | +1.28 / +1.15 | no | +1.02 | 13.5 / 8.9% | 1.8% |
| AUDUSD | 5.3% | +4.27 | 1.63, 7.22 | +3.90 / +4.86 | **yes** | +2.33 | 14.9 / 10.1% | 1.2% |
| USDCAD | 3.9% | +0.76 | -2.38, 3.89 | +2.07 / -1.26 | no | +1.86 | 9.5 / 9.5% | 0.7% |
| EURGBP | 7.4% | +6.08 | 2.78, 9.76 | +10.53 / +0.32 | **yes** | +3.12 | 16.2 / 14.8% | 1.6% |
| GBPJPY | 4.3% | +1.87 | -1.28, 4.91 | +2.80 / +0.90 | no | +3.14 | 10.5 / 5.8% | 0.7% |
| SPX500 | 6.1% | +4.01 | 0.83, 7.17 | +3.95 / +4.09 | **yes** | +4.19 | 10.9 / 12.0% | 1.2% |
| DE30 | 6.8% | +2.04 | -0.51, 4.64 | +1.55 / +2.85 | no | +3.49 | 9.7 / 9.8% | 1.1% |
| UK100 | 6.7% | +4.06 | 1.79, 6.39 | +1.88 / +8.15 | **yes** | +4.89 | 10.9 / 11.4% | 0.0% |

**Verdict (pre-set rule): not confirmed out of time** (5 of 12; ≤ 6 = layer stays research only).

**Reading.** The sign held: 11 of 12 lifts are positive, mean +2.5% against +2.9% in sample, and the indices (NQ, SPX500,
UK100) pass cleanly. What failed is precision: ~108 days per market give intervals about ±3%, wider than most FX lifts.
Gold is the one real miss: its frozen fit predicts too low for H2 2026 (mean predicted ~3.5% vs 5.0% actual, both models), so
no holdout row reached the fit window's top-tenth threshold, and log-loss falls although the layer's ranking still holds (top
decile 13.0% vs bottom 2.1%). The quiet end keeps working out of time: the layer's bottom decile bursts 0-2.1% (≤ 1.2% on
11 of 12) vs a 3.9-7.4% base rate. Release input: the side arm (Nasdaq-mapped releases back in) gives the same picture
(the same 5 of 12 pass, lifts within about 0.2 of the headline), so dropping it did not cause the miss.

**What this changes.** P2b slim stays a research layer, not live. The "stand aside when quiet" reading (bottom decile) is the
part that has now held in sample, on 8 unseen markets and out of time. Re-run this holdout with the same frozen fit once
another 6 months exist (to 2027-06): twice the days narrow the intervals by about 30%; that rerun is the pre-set next check, not a re-pick.

## §36 C.OG's own lines as a line set, and the audit of 2026-12-08 (owner 2026-12-08)

**The audit (read-only, three independent code reviews).** No lookahead that changes a verdict. Fine: causal Savitzky-Golay,
trailing percentiles and thresholds, scaler on calibration only, identical rows for control and layer, day bootstrap, halves
rule enforced, daily QLIKE rebuild on prior days only, M1 join exact; a shuffled-feature placebo on P2b gives -0.05%.
Found, to fix before the configuration stage: (1) the control holds no recent realised vol, so the C1/U1 big-move lifts may be
mostly vol clustering (P2b slim still adds +1.6% over 15-min marks); (2) P2b's `since` input and its no-burst row filter read
up to 55 min ahead (full model only; slim, §33 B and §35 unaffected); (3) "big move next hour" includes the touch minute (about
6% of the hour's variance); (4) after 2026-07-02 the level inputs carry raw release spikes while the §35 fit had them removed;
(5) which-way outcomes are driven by the spacing of the two targets, which neither model is given (base rates and replay odds
miscalibrated at Proj H/L; the vol-vs-normal comparison stays fair); (6) B1/B2 dummies not matched on 30-min vol / start
point; (7) Holm over 8 of about 115 verdicts; futures runs repeat the CFDs (0.998) and are not confirmation; (8) the A3 page
row "fail" was a skipped check (fixed). Data: forward check not running (manual chain, no day scored), release calendar ends
2026-07-02 with no JPY/AUD/CAD, forecaster in sample before 2020-08-24, CME iv30 / VXN / NT8 partly stale.

**His real lines.** 88 days in KV (`vol_reference_<date>`, 2026-06-11 to 11-30, GOLD/EURUSD/NQ; the index cap of 120 removed).
His terminal's day is 00:00-24:00 GMT (5 Nov gold OHLC matched to ~0.2), ours 00:00-22:00 London; this moves the hit rates
1-4 points only. Each line = his vol / sqrt(252) x a fixed multiplier (gold 1.61/1.94/0.78/1.27, EURUSD 1.52/1.86/0.68/1.14,
NQ 1.57/1.95/0.73/1.28 for HL50/HL75/OC50/OC75: his published constants). His vol is copied best, one estimator x one scale
scored on the unseen half, by GVZ x 1.03 (gold, 5.9% error), 10-day Parkinson x 1.10 (EURUSD, 8.8%, corr 0.84: so his vol
*can* be rebuilt from price on EURUSD, against the 2026-07 note) and VXN x 0.82 (NQ, 13.1%, corr 0.84).
Width vs our daily QLIKE lines: HL50 gold 1.45x, NQ 1.18x, EURUSD 1.14x. His lines are wide, not medians of real days:
2018-06 to 2026-12 the day goes beyond his HL50 on 21% (gold), 36% (EURUSD), 39% (NQ) of days (ours 53 / 49 / 54), every year.

**The replica** (`cog1_lines.py` -> `qlike_daily/cog/<I>.csv`, fit in `tables/cog1_lines.json`): line = k x estimator x his
multiplier from 2018; p90 ours from theory (HL x 1.208, OC x 1.430). Against his 88 real days the median line error is 4-5%
(gold), 7-8% (EURUSD), 9-10% (NQ); 1 day in 10 is 12-25% off. One recipe for every day (his real days are not pasted in).

**U1 on his lines** (VTS_U1_LINES=cog; same code, same walk-forward, the audit's touch-minute issue applies to both sets alike):

| | touches Close± / Proj H/L (ours) | Proj H/L through / rejected / neither | big move next hour, Close± / Open / Proj | which way, Proj |
|---|---|---|---|---|
| GOLD | 4,225 / 1,515 (8,894 / 4,255) | 39 / 16 / 46 (ours 32 / 20 / 47) | +11.4 / +6.7 / +13.0 (ours +10.8 / +7.1 / +13.2) | +0.6 [-1.5, 2.7] (ours +1.1) |
| EURUSD | 6,867 / 2,987 (8,311 / 3,846) | 44 / 22 / 34 (ours 38 / 21 / 40) | +10.7 / +8.6 / +16.8 (ours +11.4 / +9.2 / +15.0) | +1.1 [0.0, 2.1] (ours +1.6) |
| NQ | 5,755 / 2,712 (7,520 / 3,514) | 46 / 24 / 30 (ours 38 / 26 / 36) | +20.8 / +11.3 / +26.1 (ours +17.1 / +15.1 / +23.8) | +0.6 [-0.8, 1.9] (ours +0.2) |

**What it says.** The vol layer reads the same on his lines as on ours: how big yes (same size of lift), which way no. His
wider lines are touched less, and when one of his Proj H/L lines is touched the day carries on more often (through 39-46%):
a day that has already filled his wider expected range tends to extend. The faint gold Proj H/L which-way lead from U1 is
not there on his lines (EURUSD's stays at the edge, +1.1 [0.0, 2.1]). On the replay page as the line set "C.OG's own lines".
Studies that do not use line positions (A1-A4, L1, S1 shared state, P2, D2, IV1) are unchanged by the line set.

**B1 on his lines** (how touches end; gap events do not use lines and are the same as before). Touches at the 1σ barrier
over 4 h: carry on / reverse / fizzle gold 31/28/6, EURUSD 32/29/6, NQ 31/31/6 against dummies 24-25 / 23-25 / 9-11, the same
as on our lines; log-loss lift over the move-only model gold +0.18 [0.02, 0.35], EURUSD +0.17 [0.05, 0.28], NQ +0.50 [0.21, 0.81]
(ours +0.16 / +0.27 / +0.56). Touch cells passing on at least 2 of these 3 markets: 1 on his lines (no release in the 30 min
before, 4 h), 4 on ours. Same reading: his characteristics say whether a touch resolves, not which way. The audit's dummy
mismatch (finding 6) applies to both.

## 37. Scoring C.OG's lines like ours: QLIKE, hit rate, pinball; his multipliers vs random-walk ones (2026-12-09)

Owner: "If we score his lines for QLIKE how does it score? Better or worse with the random walk line value included".
`cog2_score.py` -> `tables/cog2_score.json`. 2018-06 to 2026-08, about 2,300 days per market, on our day (London 00-22)
and his (GMT 00-24); the two give the same reading, London shown. His sigma = replica vol / sqrt(252); ours = the daily
QLIKE pick (`sig_<line>`). Random-walk multipliers: HL 1.513 / 1.853, OC 0.674 / 1.150 (Brownian range, half-normal).
Bootstrap 95% CI on his minus ours (positive = his worse).

| HL line | QLIKE raw (level counts) his / ours | QLIKE calibrated (timing only) his / ours | beyond p50: his / rw / ours | pinball p50: his / rw / ours |
|---|---|---|---|---|
| GOLD | 0.400 / 0.348 [+0.03, +0.07] | 0.342 / 0.345 [-0.015, +0.008] tie | 21 / 25 / 53% | 0.317 / 0.288 / 0.233 |
| EURUSD | 0.326 / 0.294 [+0.02, +0.04] | 0.322 / 0.293 [+0.02, +0.04] | 36 / 36 / 50% | 0.109 / 0.108 / 0.096 |
| NQ | 0.378 / 0.340 [+0.01, +0.06] | 0.375 / 0.335 [+0.02, +0.06] | 40 / 43 / 54% | 0.330 / 0.326 / 0.298 |

OC (|open-close|): calibrated QLIKE his better on gold (1.501 vs 1.537, [-0.065, -0.008]), worse on EURUSD and NQ.
Mean realised HL^2 / random-walk forecast (1.0 = level right): his gold 0.75, EURUSD 0.82, NQ 1.18; ours 1.09 / 0.92 / 0.99.

**What it says.** As a vol forecast his sigma scores worse than ours on all three for the range, mostly from level. Take
the level out and gold's GVZ times the day as well as our pick (and the open-close better): implied vol carries real
timing on gold. EURUSD (10-day Parkinson) and NQ (VXN x 0.82) are worse on timing too. Swapping his multipliers for pure
random-walk ones helps only a little (gold beyond-p50 21 -> 25%, pinball 0.317 -> 0.288) and stays far from ours. So the
width is not the multipliers. Two causes: gold, a vol level about 13% too high (sqrt 0.75: the implied-vol premium);
NQ, the level is if anything low on mean square (1.18) yet the lines are still wide, because real days are fat-tailed:
the median day range is a smaller multiple of sigma than random-walk theory says. Our lines take the widths from the
real ratio of range to sigma, which is why they land at 50/25%.

## 38. Audit fixes + strong control: how much of the vol layer is C.OG's and how much is plain vol clustering (2026-12-09)

Owner go 2026-12-09 ("fix and run"; on both line sets, "to see if cog's lines react better"). Brief: board vts-fix-strongctrl.
**Fixes:** big move next hour starts the minute after the touch (U1, `VTS_U1_EOFF=1`); P2b's no-burst filter reads only burst
windows finished by the decision minute and 'since' is dropped (`VTS_P2_FIX=1`). **Strong control** (`strong_ctrl.py`): the old
base (forecast size, range so far, side, level type) + realised vol of the last 30 min, last 2 h and the day so far (each vs
what that clock window usually carries), 30m-vs-2h, release in the 30 min before / 60 min after, 15-min clock. Then each C.OG
family alone on top: vol level 5m-4w, gaps (short vs long), speed (1st derivative), curvature (2nd derivative). Same
walk-forward, same rows for every model (rows end 2026-07-02 with the calendar), day bootstrap, halves at 2023-10-01; an add
counts if its 95% range clears 0 and it is > 0 in both halves. Scripts `u2_strong.py`, `c1_strong.py`, `p2_hazard.py`
(VTS_P2_FIX); tables `u2_strong_<lines>_<I>.json`, `c1_strong_<I>.json`, `p2_hazard_fix_<I>.json`.

**U2: big move in the next hour after a line touch** (% log-loss lift; * = passes):

| | old layers over old control | strong control over old control | + gaps | + level | + speed | + curvature |
|---|---|---|---|---|---|---|
| GOLD ours / his | 9.9* / 9.0* | 22.4* / 24.3* | 0.49* / 0.51* | 0.13 / -0.20 | -0.17 / -0.20 | 0.14 / 0.04 |
| EURUSD ours / his | 11.7* / 11.4* | 24.4* / 23.1* | 0.27 / 0.44* | -0.24 / 0.22 | 0.23 / 0.30 | -0.11 / -0.06 |
| NQ ours / his | 17.9* / 18.2* | 28.2* / 27.9* | 0.78* / 0.99* | 0.53* / 0.98* | 0.77* / 1.17* | 0.28 / 0.53 |
| GBPUSD ours | 8.9* | 24.1* | 0.72* | 0.21 | -0.02 | 0.11 |

Touch pattern (number of touches, time since, pullback) on top of the strong control: +0.6 to +1.5* on FX and gold, ~0 on NQ.
**Which way (4 h) on top of the strong control: every C.OG family is negative or 0 on every market and both line sets** (all
families together -0.3 to -1.4%).

**C1-strong: vol expansion in the next 2 h at 30-min checkpoints:** strong control over old control +12 to +16* on all 4; on
top of it gaps +0.37 to +0.99* on 4 of 4; speed passes NQ and GBPUSD; level passes NQ; curvature 0 of 4.

**P2b fixed: burst onset 15-30 / 15-60 / 15-120 min ahead** (core 4; GBPUSD the same: strong control +3.1 to +3.4*, every family on top within ±0.3, none passes): with the leak fixed the old
model still passes over the old control (+1.1 to +4.1*), so the leak did not make the result. But the strong control alone
beats the old one by more (+2.0 to +4.5*), and on top of it **no family adds anything** (level, gaps, compression, build-up,
expected change: all within about ±0.2, none passes).

**What it says.**
1. **Most of the vol layer was plain vol clustering.** Knowing how busy the last 30 min / 2 h / day have been is worth
   22-28% on big-move odds at the lines and 12-16% on 2-hour expansion, two to three times what the C.OG layers showed over
   the weak control. Recent realised vol is the size signal.
2. **C.OG's short-vs-long gap is the one family that survives**: a small, steady add (+0.3 to +1.0%) on top of recent vol,
   on gold, GBPUSD and NQ at the lines (EURUSD just short on our lines, passes on his) and on 4 of 4 at checkpoints. Speed
   and level add only on NQ. **The second derivative (curvature) adds nothing anywhere** once recent vol is known.
3. **His lines do not react better.** The same picture on both line sets; his lines give slightly larger family adds on NQ
   and EURUSD (within the intervals of ours). Line choice does not change what the vol layer knows.
4. **Burst timing (P2b, "pre-positioning") is recent vol, not term structure.** The "nothing coming" read stands, but it
   comes from plain recent vol.
5. Direction: no, still.
D2c (burst peaking) was not rerun: its control already held the recent activity profile (last 5 / 15 min, the window's
leaving part), and curvature there added only +0.0 to +0.7 pp at the top decile (§35).

**For the engine and the options idea.** A live size engine should be built on recent realised vol + forecast + clock, with
the gap as the one C.OG add-on. For "vol event coming → straddle / bracket" the question is now sharper: options already
price recent vol, so the gap's small add is what would have to beat implied vol. Next (owner briefs): vol event vs implied
(daily, NQ / GOLD), and break-vs-fade payoff shapes at the lines by vol state, after costs.

## 39. The base vol engine (BE1): slim, calibrated, frozen, forward-scored (2026-12-10)

Owner go 2026-12-10 ("get the base analysis sorted, then the options structure"). `be1_base_engine.py` (ablate / final),
`be1_forward.py`, releases via `strong_ctrl.py` rel="major". Tables `be1_ablate_*.json`, `be1_final_*.json`; frozen engines
`engine/be1_<cp|touch_qlike|touch_cog>_<I>.json` (engine + frozen old control as its forward benchmark).

**1. Calendar.** The Nasdaq continuation finds 97-100% of the old major release minutes but only 63-70% of the moderate ones,
and its local classes include other countries (EURUSD's local count jumps 18 -> ~42 a month at the join). The engine uses
**US majors only** (FOMC, NFP, CPI, other US Major) on both sides of the join: 11-17 a month throughout. On the months the old
calendar covers, the full calendar (major + moderate, all currencies) scores **worse** than US majors only (-1.3 to -3.0%, all
11 row sets). Rows now run to 2026-12-01.

**2. What the control needs** (lift of the full strong control over it without each piece; * = 95% range clear of 0 and
both halves > 0):

| piece | line touches (7 sets) | 30-min checkpoints (4) | kept |
|---|---|---|---|
| realised vol last 30 min | 7 of 7* (+0.4 to +0.6) | 2 of 4* | yes |
| realised vol last 2 h | 0 (one negative) | 0 | no |
| realised vol day so far | 7 of 7* (+1.1 to +2.1) | 4 of 4* (+1.0 to +1.6) | yes |
| 30 min vs 2 h | 0 | 0 | no |
| US major release before / after | 7 of 7* (+1.5 to +3.9) | 4 of 4* (+1.9 to +3.7) | yes |
| 15-min clock (vs hour) | 1 of 7 | 4 of 4* (+0.1 to +0.2) | checkpoints only |

**3. C.OG's gap on top of the slim control** (rule: in the engine only if it passes on >= 3 of 4 markets):
checkpoints (2-h vol expansion) **4 of 4** (+0.27 to +0.75%) -> **in**; line touches (next-hour big move) 2 of 4 on ours
(GBPUSD, NQ; gold and EURUSD just short) and 2 of 3 on his -> **out**. After the July join the gap is positive on 6 of 11
but clears 0 on none (5 months, too few rows to tell).

**4. The engines** (out of sample, over the old control):

| | line touches, ours (his) | checkpoints |
|---|---|---|
| GOLD | +23.6 (+24.9) | +14.0 |
| EURUSD | +25.8 (+25.0) | +14.3 |
| NQ | +28.5 (+28.4) | +17.4 |
| GBPUSD | +25.4 | +15.6 |
| after the July join (5 months) | +17 to +23 (gold his lines +10, range crosses 0) | +7 to +12 (gold +6.7, crosses 0) |

All pass in both halves. **Calibration** (forecast vs what happened, by tenth): mean gap 0.8-2.0 pp over the whole test;
3.4-5.7 pp on the months after July, where the top tenth over-forecasts (says 90-95%, happens 83-90%) and the bottom tenth
under-forecasts: a little too sure at the extremes on new data. Watch it forward; no recalibration until the forward tally
has 500 rows a market.

**5. Frozen and forward.** Each engine is fitted on every row to 2026-12-01 and saved with the old control fitted the same
way. `be1_forward.py` scores both on sessions after that date (F1 item 5); it needs the forward data chain in the F1 header
(OANDA refetch, cache, forecast history, QLIKE lines, a1/a2/a3), which is still run by hand: not yet a scheduled task.

**What it says.** The base "how big is the next move" engine is: forecast + range so far + realised vol over the last 30 min
and the day so far + US major releases + clock; C.OG's short-vs-long gap goes in for the 2-hour checkpoint engine only. It
beats the old control by 23-29% at line touches and 14-17% at checkpoints, is well calibrated in the test period and a little
too sure on the newest months. The same engine works on his lines and ours. This is the base the options / bracket work sits on.

## 40. The live line engine (BE2): BE1's touch engine on the server, forward-logged (2026-12-10)

Owner 2026-12-10: "before the options stuff - should we build the live engine which sits and monitors moves as price closes
into a line?" ... "do it". Tool build; no new market claim.

**What runs.** `js/volLineEngine.js` (pure) is a port of the BE1 touch engine (u1_levels build + strong_ctrl, frozen weights
in `js/volLineEngineParams.json` from engine/be1_touch_qlike_<I>.json). `js/volLineEngineRoutes.js` runs it every 60 s on the
server (service `volLineEngine`, core engine `vol-line-engine`, layer 3) for GOLD, EURUSD, GBPUSD and NQ (OANDA CFDs, the
same bars the research grid is built from): new M1 bars since 00:00 London; the stored QLIKE CFD board (the lines the chart
draws); the Vol Forecast daily sigma for the session; US major releases from the week calendar; the time-of-day profile
(variance shares of the last 252 sessions, built from OANDA by the server and rolled each session, R2 vol-line-engine/). Every
touch is logged with the engine's odds and the old control's odds when the touch bar closes; the outcome fills in an hour
later (R2 vol-line-engine/log/<session>.json, GET /api/vol-line-engine?date=D). Panel: top of vol-line-odds.html. No Telegram.

**Checks before it went live** (all three pre-set; any failure = not shipped):
1. *Live lines vs research lines* (`be2_live_lines.py`). BE1 was fitted on touches of the daily-rebuilt Q3 lines; the server
   draws the live-param QLIKE lines (median width ratio vs Q3: HL ~1.00, Close+/- 0.95-1.09). The frozen engine scored on
   touches of each set (in sample for both fits: an input comparison, not an edge claim). Pass = lift within 3 points and
   calibration within 1.5 pp on every market, all rows and 2026-08-21 on.

   | | lift Q3 lines | lift live lines | calib gap Q3 / live (pp) | from 2026-08-21: lift Q3 / live |
   |---|---|---|---|---|
   | EURUSD | 24.5 | 23.5 | 0.95 / 0.71 | 20.2 / 21.1 |
   | NQ | 29.0 | 29.5 | 1.07 / 1.33 | 22.0 / 21.5 |
   | GBPUSD | 24.2 | 23.9 | 1.09 / 1.05 | 20.3 / 22.3 |
   | GOLD | 22.2 | 21.6 | 0.89 / 1.19 | 24.5 / 25.1 |

   Pass on 4 of 4: the live engine reads the live lines.
2. *Parity* (`be2_fixture.py` -> `js/volLineEngine.test.mjs`): the JS rebuilds every research touch row of the fixture
   sessions from raw minutes: 164 rows on 12 sessions (3 per market: 2025-03-12, 2026-06-17, 2026-12-01), the same touches, every
   feature to 1e-5 and both probabilities to 1e-6. (A first run failed at the 4th decimal only because the fixture had
   rounded the minute returns to 6 decimals; exported at full precision it matches.)
3. *Profile* (OANDA M1 rebuilt as the server does vs the research profile for the session after 2026-12-01): same 252
   sessions; total absolute share difference 0.03%; worst 60-min window 0.03%, worst 30-min window 0.05% (GOLD, GBPUSD);
   EURUSD identical. NQ: 251 of 252 sessions shared: the research chain drops Good Friday 2026-04-03 (not in its a2/a3
   session list) while the server keeps it (65% of minutes, no afternoon); worst 60-min window 4% off, i.e. rv30 / rvday
   shifted by about 0.04 in log terms around those hours until that session leaves the window (April 2027). Left as is, stated.

**Known differences from the research, stated.** Releases: the server's calendar is ForexFactory (USD high impact + FOMC /
NFP / CPI); the research used Nasdaq's Major class. The log keeps the release minutes used, so the two can be compared
forward. The profile starts empty on the server and fills a few sessions per tick (about 45 minutes); no odds until it holds
120 sessions.

**Forward test.** `be1_forward.py live` reads the server's logs (no data chain) and writes forward/be1_tally_live.json:
engine vs old control log-loss lift and calibration by fifth; read once each market has >= 500 touches with outcomes
(roughly 2-3 months). Not in this build: the 2-hour checkpoint engine (it needs C.OG's gap ported to the server).

**Live chart page (owner 2026-12-10, same day: "show the analysis along with a candle chart ... track each touch").**
`vol-line-live.html`: 1/5-min candles of the session (any stored session by date), the day's lines drawn (Open, Close+/-
flat; Proj H/L stepping with the day's low/high), every touch marked with its odds and coloured by outcome. A touch shows
the usual next-hour move (1 sd: day sigma x that hour's share of the day, price units), the big-hour bar (sqrt 1.5 x),
and what the hour did (realised movement, high / low / end vs the touch bar's close), drawn on the chart for the hour after
the touch. "Right or wrong" is scored honestly for a probability: was the engine's number nearer the outcome than the
benchmark's (forecast + clock alone); the scorecard (GET /api/vol-line-engine?summary=1) adds up live touches only:
log-loss lift, nearer share, and said-vs-happened by odds band. Touches whose odds came after the touch (profile warming,
restart) are kept, starred, and never scored.

**Which way at the touch, as base rates (owner 2026-12-10 "Yes" to adding breakout / reversion live).** `be2_whichway.py`
freezes the replay's "normal" which-way odds (U1 base layer: forecast, range so far, side, level family, quantile, hour;
4 h from the next minute: through / rejected / neither) for each market (js/volLineEngineParams.json "which"). Out of
sample (C1 blocks): outcome shares through 25-28%, rejected 20-24%, neither 48-54%; calibration by fifth within 1-3 pp on
every outcome; log-loss 5.1-7.1% better than a per-line lookup table of outcome shares (3.4-5.4% after the July join).
Parity: the JS rebuilds the 4 h outcome, both target lines and the three odds for all 164 fixture rows (1e-6). Labelled base
rates, not an edge: section 38 found C.OG's vol layers add nothing to which way over the strong control. The live page
draws the through (green) / rejected (red) lines for 4 h on a selected touch and tallies said vs happened and how often
the most likely outcome came true.

## 41. The vol distribution live (BE3): C.OG's vol strip on the server (2026-12-10)

**What (owner "Yes" to step 2: the vol distribution live).** `js/volDistribution.js` is a pure port of the research chain
behind sections 11-14 and the vol layers: A2 run 3 deseasonalised returns, A3 levels y_h and their percentile L|h against the
previous 252 valid sessions (5m slot-relative, 30m, 2h, 1d, 1w, 2w, 4w), the four gaps G|pair, and the C1 speed terms
(EMA of the change over 0.5/1/2 x h). Tool, not a study: it describes where vol sits, not which way.

**Checks.** `js/volDistribution.test.mjs` rolls the JS state from the research seed through 409 sessions per market and
matches every value at every 5-minute mark of 2026-09-16 and 2026-12-01 on GOLD, EURUSD, NQ, GBPUSD: percentiles 5808/5808
exact, speed percentiles 14256/14256 exact, y_h within 1e-9. A running-session reader gives the same numbers as the closed
session. OANDA M1 returns built on the server equal the research grid on 1320/1320 minutes (2026-11-25 and 2026-12-01, all
four markets). Store round trip (dump -> JSON -> load) is bit-exact.

**Server.** `be3_seed_state.mjs --upload` wrote the rolled state through 2026-12-01 to R2 `vol-line-engine/dist/<SYM>.json`
(6.5 MB each; about 8 MB in memory per market with the sorted pools). The live line engine rolls one finished session at a
time from OANDA (sessions with >= 50% of minutes; others are skipped and named), logs every finished session's 264 marks in
`vol-line-engine/dist-log/<date>.json`, and computes today's marks each 5 minutes. Before July 2026 sessions carry the
research release masks in the seed; after the research calendar ends (2026-07-02) no release factor is applied, same as the
research.

**Live page.** Vol Line Live shows the strip now (levels, gaps, speed as percentiles), a heatmap of the day, and the strip at
each touch when a touch is selected. Known edge: holiday sessions (Christmas, New Year) follow the same 50% rule as the
research; a holiday the research would have counted differently cannot be checked until the research grid is extended.

**Next.** The BE1 2-hour checkpoint engine live (its gap term is now fed by this state). The Proj H/L which-way lead is not
built: it was faint in U1 (gold +1.1, EURUSD +1.6) and on top of the strong control every C.OG family is negative or 0 for
which way on every market (section 38), so there is nothing to freeze.

## 42. Touch rules: scoring from midnight, and the fit window (BE4, 2026-12-10)

**Why (owner).** "Run from midnight London as that's the anchor"; "is it wise going all the way back?". The 02:05 start was
a C3b choice never tested; the frozen engine was fitted on every row since 2016 while the walk-forward used 3-year windows.
Brief in chat, pass rules in `be4_touch_rules.py`; comparison `be4_summary.py`; table `tables/be4_touch_rules.json`.

**1. Touches from 00:01 (hours 0 and 1 their own buckets, same 0.1 sigma re-arm). Verdict NULL on the pre-registered rule
(0 of 4 pass), adopt: no.** New 00:01-02:04 touches out of sample: GOLD 1,691, EURUSD 1,206, NQ 895, GBPUSD 1,073.

| | big next hour | engine over old control, new touches | calibration max gap (fifths) | 02:05+ lift A / B | which-way max gap |
|---|---|---|---|---|---|
| GOLD | 37.6% | +19.0 [12.5, 25.6] | 7.1 pp | 23.5 / 23.4 | 14.8 pp |
| EURUSD | 30.7% | +24.6 [17.8, 31.4] | 3.2 pp | 25.8 / 25.8 | 9.2 pp |
| NQ | 41.3% | +26.1 [18.8, 33.2] | 6.6 pp | 28.5 / 28.5 | 6.1 pp |
| GBPUSD | 31.8% | +17.0 [9.5, 24.1] | 6.5 pp | 25.4 / 25.4 | 7.0 pp |

**What it says.** The early touches carry real size information (the engine beats the old control by 17-26% on them, CI
clear of 0 on all 4), and adding them changes nothing for the 02:05+ touches (lift within 0.1). But the odds there are too
sure of themselves on every market: in the lowest fifth more big hours happen than said (3 vs 5-10%), in the top fifth
fewer. That fits the mechanism: the recent-vol inputs (last 30 min, the day so far) rest on a few minutes after 00:00. The
which-way mix is different too (neither 69-92% of early touches against about half later; lines are far apart early), and
its odds miss by up to 15 pp. Noise check: about 180-340 touches a fifth (SE 1.5-2.5 pp at those rates), the misses run the
same way on all 4 markets, so they are not noise. Audit: the 02:05+ rows are identical under both rules (the control), the
features read only bars before the touch minute. Live: touches before 02:05 are drawn grey, "not scored". A recalibrated
early-touch model would be its own brief.

**2. Fit window: all rows since 2016 vs the last 3 years, blocks 2025-04 to 2026-12. All data wins on 4 of 4; keep it.**
3 years is worse on log-loss for the big-move odds by 2.8 [1.4, 4.1] GOLD, 1.4 [0.3, 2.5] EURUSD, 2.1 [1.1, 3.1] NQ,
1.0 [0.1, 2.0] GBPUSD (%), and worse calibrated (decile error 1.7-3.6 vs 1.3-2.3 pp); which way: all data better on 3,
tie on GBPUSD. Same with touches from midnight. The inputs are scaled to their own regime (forecast, range / forecast,
realised vs the clock's usual), so older years still teach the model; more rows beat recency here. The frozen engine
(all rows) stays as it is.

## 43. BE5: a calibration layer for touches 00:01-02:04 (2026-12-11). NULL, 0 of 4

Owner go 2026-12-11 ("can we run that study without upsetting its analysis"). A separate layer for early touches only;
the 02:05 engine and its live odds untouched. Script `be5_early_calibration.py` (rules in its header), table
`tables/be5_early_calibration.json`. Rows: BE4 rule-B walk-forward rows, m < 125.

Layer: big move = logistic on [logit p_eng, m/125, product]; which way = multinomial on [log w0..w2, m/125]. Walk-forward by
year: fit on early touches before year Y, grade on Y, 2021-2026. Pass per market: corrected big-move odds within 3 pp per
fifth, beat the old control (CI > 0), which-way within 3 pp per fifth; VALIDATED on 3-4 markets.

| | graded | big-move max gap raw -> corrected | corrected over old control | corrected over raw | which-way max gaps corrected |
|---|---|---|---|---|---|
| GOLD | 1,624 | 7.6 -> 6.0 pp | +19.4 [13.4, 24.9] | +0.5 [-2.1, 3.3] | 5.6 / 9.6 / 10.6 |
| EURUSD | 1,129 | 3.3 -> 7.2 pp | +22.9 [16.4, 29.2] | -3.1 [-7.2, 0.7] | 5.5 / 2.6 / 5.9 |
| NQ | 865 | 6.3 -> 22.7 pp | -56.5 [-90.2, -27.1] | -110 | 3.5 / 5.1 / 6.1 |
| GBPUSD | 1,018 | 7.9 -> 6.6 pp | +14.6 [8.3, 21.2] | -2.1 [-5.6, 1.6] | 5.4 / 2.9 / 6.3 |

**Audit.** NQ broke because the 2021 fold learned from only 30 early touches with no shrinkage. Robustness run (not the
pre-registered one, labelled as such): shrinkage C=1 on both models, grading 2022-2026. Still 0 of 4: big-move gaps
GOLD 8.4, EURUSD 6.7, NQ 7.8, GBPUSD 5.0 pp; corrected over raw -2.1 to +0.9, all CIs across 0; which-way no better. So the
NULL is not the NQ blow-up.

**Why it fails (decomposition).** The miss is not a fixed bias the past can teach: by year, said vs happened for early touches
swings both ways (GOLD 2022 said 27.8 / happened 22.8, 2024 31.4 / 42.4, 2026 38.1 / 44.9; GBPUSD 2023 15.0 / 9.5, 2022
34.4 / 44.6). A correction learned from earlier years points the wrong way about as often as the right way. The engine's
early odds still beat the old control by 15-25% on 3 of 4; they are just not calibrated to 3 pp, and this layer cannot make
them so. Live: early touches stay grey, "not scored". Not reopened without a new input that explains the year-to-year drift.

## 44. BE6 stage 1: does the live arrow say which way price goes? (2026-12-11). NULL, 0 of 4; no stage 2

Owner 2026-12-11: could a Jordan-style system trade in the arrow's direction, and flip on a 2nd touch whose arrow turns?
Stage 1 is descriptive (no trades), READ-ONLY on the BE4 rows (live rule set, walk-forward which-way odds, 4 h outcome);
writes only `engine/be6/` and `tables/be6_arrow_direction.json`. Script `be6_arrow_direction.py` (rules in header).
Arrow = through if w0 >= w1 (as the live page); margin = |w0 - w1|. Benchmarks on the same rows: always-rejected,
always-through, the line's own history (key x side, earlier years). Pass per market: hit rate rises with margin (top
fifth - bottom fifth, CI > 0) AND top fifth beats the best simple rule by >= 5 pp (CI > 0); stage 2 only on >= 3/4.

| 2021-2026 | rows | arrow hit, bottom -> top margin fifth | top fifth: best simple rule, arrow minus it | top fifth, decided touches, arrow right |
|---|---|---|---|---|
| GOLD | 20,356 | 19.9 -> 37.4% (+17.5 [14.6, 20.4]) | always through, -0.2 [-1.4, 1.1] | 63.7% |
| EURUSD | 20,073 | 18.0 -> 40.8% (+22.8 [19.8, 26.1]) | always through, +0.1 [-0.4, 0.7] | 66.2% |
| NQ | 19,169 | 17.6 -> 40.6% (+23.0 [19.9, 26.4]) | line history, -0.1 [-1.1, 1.0] | 62.2% |
| GBPUSD | 20,558 | 18.0 -> 40.7% (+22.7 [19.6, 25.8]) | always through, +0.2 [-1.1, 1.4] | 66.6% |

**What it says.** The arrow gets more right as its margin grows, but only because a big margin is the engine saying
"breakout likely" (73-98% of top-fifth arrows are through), and "always call breakout" on those same rows does exactly as
well. The arrow adds no direction information beyond line, side and time of day. Every split (line family, side, hour,
1st-4th touch) gives arrow minus best simple rule between -5.5 and +1.5 pp; nothing clears noise. Neither is 35-65% of
touches (over 70% before 09:00 and after 17:00). **Flip idea:** 2nd touches whose arrow points the other price direction
(2,700-4,200 a market) go nowhere about 60% of the time; of the decided ones the new arrow is right 49-52% vs the old view
48-51% (new minus old -0.5, +1.3 [0.2, 2.5], +0.3, -0.1 pp): a coin toss, so "exit and reverse" has nothing to follow.
**Caution on the 62-67%:** through outcomes are frequent partly because the next line in the through direction is often the
nearer one (§38 fault 5, target spacing); hit rate is not payoff. Audit: odds are walk-forward, line history walk-forward,
direction convention as the live page (side > 0 + through = up), NaN rows dropped, control rules behave as expected. The
NULL stands. The arrow stays on the page as what it is: odds of breakout vs rejection, not a trade direction.

## 45. The 2-hour checkpoint engine live (BE7, 2026-12-11)

The frozen BE1 checkpoint engine (§39: every 30 min 07:00-20:00 London, chance the next 2 h carry >= 1.5 x the clock-implied
variance; slim control + C.OG's four gaps with side terms; +14 to +17% over the old control out of sample) now runs on the
server beside the touch engine, unchanged. Port: `cpRows` in js/volLineEngine.js; reference `be7_cp_fixture.py`
(js/volLineEngine.cpFixture.json); params `volLineEngineParams.json` instruments[I].cp (added; touch params untouched).

**Parity.** 323 checkpoint rows on 12 sessions (4 markets x 3) rebuilt from raw minutes, Vol Forecast widths and the gap
marks: every feature to 1e-5, engine and old-control odds to 1e-6, outcome exact. Touch parity unchanged (164/164).

**Inputs live.** Sigma = the Vol Forecast's sigma_daily (as the touch engine). Widths oh/ol/hl p50 from the live ladder,
rescaled by sigma_daily / sigma_used: in the research history used = daily, so the multipliers (OH ~0.6, HL ~1.41) mean
the same; live today they differ (gold 2.01 vs 1.88), and without the rescale dist_line and rng would shift. Gaps: today's
vol-distribution marks at full precision (mark b = (m-5)/5, available when bar m-1 closes). Releases: the week calendar's US
majors. Odds known when bar m-1 closes; odds that come later (distribution not ready, restart) are kept, flagged late,
never scored.

**Logged and scored.** Same session file (`cp: [...]`), outcome filled 2 h later with the usual and the realised 2-hour
move; the scorecard (?summary=1) carries `checkpoints` per market (lift over the benchmark, nearer share, bands); read at
500 a market. Page: vol-line-live "2-hour checkpoints" table and scorecard rows. Size only, never direction.

## 46. Peer review of the programme (2026-12-13) and the options brief (written 2026-12-13, waiting for owner go)

**Review.** Owner asked for a peer review of the programme against C.OG's messages (snippets §14-§17). Published as a Claude
page (link in chat, 2026-12-13). Findings that change the record: (1) the "Where we are" block on vol-term-structure.html and
steps 2 and 5 of vol-layer-day.html still carried the 6 Dec wording (second derivative as peak cue, pre-positioning holds)
under the §38 box that withdrew it; corrected 13 Dec. (2) Audit finding 6 (B1 dummies not matched on 30-min vol) was never
re-run, so B1's resolve-vs-fizzle pass is unconfirmed. (3) Nothing from C1 to §38 is in the register, the Evidence Book or
the cog-knowledge verdicts ledger: every result is exploratory; the only frozen test is BE1's forward log. (4) The 7 Dec
report to C.OG and the 9 Dec summary he replied to carried the pre-§38 claims; he has not been sent the corrected read.
(5) Framing: the §38 "strong control" (realised vol 30 min / 2 h / day vs the clock) is the short end of his vol
distribution, so "most of the layer was plain clustering, not C.OG's" should read "the short horizons carry the size
information; the percentile normalisation, long horizons and both derivatives add little beyond them; the gap adds a bit".
(6) Live: after two sessions 51 touches scored and 62 flagged late (checkpoints 12 / 92); the weekend idle path does not
build the profile, so each restart costs forward rows.

### O1 brief: does the vol-event signal beat what the option price already charges? (C.OG 9 Dec, snippet §17)

**His claim.** "Identifying vol event coming … you can have options structures where direction doesn't matter at all /
Purely the volatility / And you can profit from that directly." A long straddle or strangle, or a variance swap, pays when
the move that comes is larger than the move the option price allowed for. So the bar is not "realised beats our forecast"
(what every test so far scored) but "realised beats implied".

**Why the prior is weak (stated before the run).** §38 found the size engine is recent realised vol + releases + clock, and
implied vol is itself a function of recent realised vol. The repo has one direct precedent: implied vol absorbed 64-73% of
the GEX range effect (`gex-range-iv`, UNDERPOWERED). The one input with a chance is the short-vs-long gap, the only family
that survived the strong control. Expected outcome written down now: level inputs NULL; gap UNDERPOWERED or small.

**Data we hold.** Daily Cboe closes: VXN (NQ), GVZ (gold), VIX, VIX9D, VIX3M, VVIX (`fetch_cboe_vol_indices.py`, to 2026-12-04);
CME iv30 for EURUSD, bridged to QuikStrike to 2026-12-04 (stale after); 1-minute VIX and VXN captures (Yahoo, R2). No options
chains, no short-dated NQ implied vol, no 0DTE prices. Stage 1 and 2 are therefore synthetic (variance-swap and
Brenner-Subrahmanyam straddle proxies), labelled as such; stage 3 needs paid options data (CME DataMine NQ options settlements
or OPRA QQQ) and is the owner's call.

**Stage 1: realised vs implied, daily, NQ and GOLD (EURUSD if the iv30 feed is refreshed).**
- At each day's 22:00 London reading: implied variance for the next h sessions = IV²/252 × h, with IV = VXN or GVZ (30-day
  tenor; the term-structure mismatch at h = 1 and 5 is stated, and VIX9D/VIX is used as a tenor-shape check on NQ).
- Target: log(RV_h / IV_h), the variance-swap payoff per unit notional, for h = 1, 5, 10 sessions. Its unconditional mean is
  negative (the variance risk premium); the question is whether the signal's extremes move it.
- Signal state at the reading: the BE1 base engine inputs (realised vol last 30 min, 2 h, day vs the clock), the four gaps,
  C.OG's ATR regime, expected change from the forecaster; each family alone, then together.
- Control: IV alone (the market's own forecast) and HAR-RV on log RV, both walk-forward (3-year fits, 6-month blocks from
  2020-10, both halves at 2023-10-01, day bootstrap). Pass per market = top-decile mean log(RV/IV) above the unconditional
  with the 95% range clear of 0 in both halves, and R² add over IV + HAR clear of 0. VALIDATED on 2 of 2 (NQ, GOLD);
  1 of 2 UNDERPOWERED; 0 of 2 NULL.
- Release days are shown separately (FOMC, CPI, NFP): options are known to price them, so a pass that lives only there is
  a calendar effect, not his signal.

**Stage 2 (only on a stage 1 pass): the direction-free payoff shape, synthetic.** ATM straddle premium at entry
≈ 0.8 × S × IV × sqrt(h/252) (Brenner-Subrahmanyam), held h sessions, P&L = |S_h − S_0| − premium, unhedged (his
"direction doesn't matter"). Costs: a spread of 2%, 5% and 10% of premium swept and stated. Rule: enter on the top decile
of the stage 1 signal, against always-long-straddle and a signal-shuffled placebo. Pass = net mean P&L > 0 with the range
clear of 0 in both halves, and above both benchmarks. Also the mirror: the bottom decile as a short-vol read (the quiet-end
result from §35), reported, not traded.

**Stage 3 (owner decision, cost):** real NQ options settlements for the straddle legs and a short tenor (weekly, 0DTE) where
his "vol event coming" would actually be traded intraday. Without it, stage 1 and 2 stay "proxy" and are never called a
strategy result.

**Not in scope:** direction, dealer gamma (not from C.OG), and any change to the live engine.

**Cost.** One script `o1_realised_vs_implied.py` on data already local; about an hour at below-normal priority. Tables
`tables/o1_rv_iv_<I>.json`; a card on vol-term-structure.html; register row `vts-options-rv-iv`; board card vts-options.

## 47. D3 brief: the second derivative as a phase-plane state, and convexity across horizons (written 2026-12-13; owner: "assume which test is right")

**The assumption, made because C.OG is not around to ask §9 questions 2 and 7.** His words are "rather than saying volatility
is x … the rate of change of volatility … and then second derivative". Vol is a level, so his first derivative is our speed and
his second is our acceleration. That is what A3, M4b, D2a-d and §38 tested, as a number, at 15 settings, with double
differences, Savitzky-Golay and Kalman fits, on realised vol, expected change and daily implied vol: lag-dependent, and
nothing beyond recent vol. The relabelling idea (his base object is integrated variance, so his second derivative is our
speed) is dropped as the less likely reading of "volatility is x". No further estimator sweep: the two retests change the
question, not the estimator.

**(a) Phase plane.** Speed sign × acceleration sign at the checkpoint: RA rising and speeding up; RD rising and slowing
(his "about to peak"); FB falling and slowing (bottoming: compression ending, the one state with a mechanism nothing has
tested); FA falling and speeding up. A state is read only when the signs agree at all three lags (0.5 / 1 / 2 × h); otherwise
"mixed". The lag problem that killed the continuous acceleration cannot flip an agreeing sign. Series: realised log vol at
30m, 2h, 1d and the gaps 5m-2h, 30m-1d (A3 construction, EMA span 5).

**(b) Convexity across horizons.** The gaps are the slope of the vol term structure; its second difference across horizons was
never built: X_short = G|5m-2h − G|2h-1w, X_mid = G|30m-1d − G|1d-4w (gap percentiles, centred near 0).

**Rows, outcome, walk-forward:** exactly c1_strong.py (§38): C1 30-min checkpoints 07:00-20:00, O2 = next 2 h realised
variance ≥ 1.5 × the clock-implied variance, strong control, 3-year fits, 6-month blocks 2020-10 → 2026-12-01, day bootstrap,
halves at 2023-10-01. Models: strong over weak (reproduction check against c1_strong); strong + speed (continuous);
**test (a): phase over strong + speed**; phase over strong (read); strong + gaps; **test (b): convexity over strong + gaps**.
Descriptive read, no pass rule: O2 observed vs the strong control's own walk-forward prediction per 30m-1d state, with a
day-bootstrap range on the difference.

**Pass (fixed now), per test:** add's 95% range clears 0 and both halves > 0 on ≥ 3 of 4 → input found (exploratory; a confirm
needs its own prereg on new data). 1-2 of 4 → UNDERPOWERED, name which. 0 of 4 → NULL, and M4 is closed as a state as well as
a number. **Expected:** (a) RD reproduces continuous speed; FB the only state with a chance; the family most likely NULL on O2.
(b) within about ±0.3%, like the gaps' own add.

**Not in scope:** direction (closed); the live engine; A4 regime-transition targets (own brief if (a) passes); volume-time
derivatives (needs the NT8 export refreshed, stopped 7 Dec) and intraday implied-vol derivatives (VXN 1-min captures): both
listed in the 13 Dec review as later retests.

### §47 outcome (run 2026-12-13 on the laptop, all four markets, 13 blocks 2020-10 → 2026-12-01). Both tests closed.

Reproduction check passes exactly: strong control over weak control 13.08 / 12.22 / 15.88 / 14.14 (GOLD / EURUSD / NQ / GBPUSD),
continuous speed −0.18 / +0.33 / +0.99* / +0.79*, gaps +0.50* / +0.37* / +0.99* / +0.94*, all equal to §38's c1_strong tables to
two decimals. So the rows and the control are the same ones.

**(a) Phase-plane states: NULL, 0 of 4.** The lag-agreement rule is strict: on the 30m-1d gap the four states cover 42-45% of
checkpoints (RA 18-19%, FA 22%, RD 0.7-3.4%, FB 0.5-0.8%) and "mixed" the rest.

| | phase over strong + speed (TEST a) | phase over strong alone | FB (bottoming) O2 observed − control said, pp [95%], n |
|---|---|---|---|
| GOLD | −0.12 [−0.29, 0.04] | −0.05 [−0.22, 0.13] | +3.0 [−2.2, 8.6], 207 |
| EURUSD | −0.10 [−0.20, 0.00] | +0.10 [−0.08, 0.29] | +4.2 [−0.4, 9.6], 195 |
| NQ | −0.07 [−0.31, 0.17] | +0.24 [−0.12, 0.58] | −1.0 [−4.8, 2.9], 307 |
| GBPUSD | −0.14 [−0.29, −0.00] | +0.16 [−0.13, 0.54] | −0.4 [−5.1, 4.6], 160 |

The states carry a little of what continuous speed already carries (phase alone +0.1 to +0.24 on three markets, none clear
of 0) and nothing on top of it (TEST a within ±0.15 everywhere, GBPUSD's range just below 0). RD ("about to peak") reads
+2.2 / −1.7 / +1.5 / −3.7 pp against the control, signs disagree across markets. FB, the one state with an untested
mechanism, leans positive on gold and EURUSD and negative on NQ and GBPUSD, every range across 0; at 160-307 rows a market it
is UNDERPOWERED on its own and would need a looser agreement rule (2 of 3 lags) to get rows, which would be a new brief.
**M4 is now closed as a state as well as a number.** Expectation written in the brief held.

**(b) Convexity across horizons: INVALID as designed, not a null.** The add is exactly 0.00 on all four with a range of
[−0.00, 0.00]. X_short and X_mid are linear combinations of the four gap percentiles that are already in the model, so a
logistic regression cannot gain from them: the test could not have found anything and says nothing about convexity. A
version that could (convexity at its extremes as flags, or as an interaction with the level) is a different brief; given the
gaps' own add is +0.4 to +1.0%, the expectation for it is small. Not run.

**What this changes.** Nothing in the engine or on the pages beyond one line in the §38 box. The second derivative stays out
of the base engine. The two retests left from the 13 Dec review (derivatives in volume time on NT8 futures; intraday
implied-vol speed and curvature from the 1-minute VXN captures) remain the only untried readings of M4, each its own brief.
Tables `tables/d3_phase_<I>.json`; log `data/d3_phase_GOLD_EURUSD_NQ_GBPUSD.log`.

**Script and cost.** `scripts/vol-term-structure/d3_phase_convexity.py` (rules in its header; pure helpers unit-tested on
synthetic series: a concave rising series reads RD on 100% of marks). Needs the local a3/a1 caches and the forecast history,
so it runs on the laptop: `VTS_LINES=qlike python scripts/vol-term-structure/d3_phase_convexity.py`, below-normal priority
(set in the script), about the cost of c1_strong (tens of minutes per market). `C1_SMOKE=1` for a two-block wiring check first.
Tables `tables/d3_phase_<I>.json`; register row `vts-phase-convexity`. Results go here as §47 outcome and on the page.

## 48. BE8: does the frozen base engine hold on 10 markets it never saw? (brief 2026-12-11, owner go "Go" the same day)

**Why.** The touch engine and the 2-hour checkpoint engine (section 39) were built and judged on GOLD, EURUSD, GBPUSD and NQ
only. Before any other market goes live, the honest check is markets never used in any choice. Section 33 did this for
the burst layer (8 of 8); it has not been done for the engine itself.

**Markets (10).** The section 33 eight (USDJPY, AUDUSD, USDCAD, EURGBP, GBPJPY, SPX500, DE30, UK100), whose A1-A3 builds
already exist, plus DOW (OANDA US30 M1) and US2000 (Russell), built now with the same A1, A2 run 3 and A3 code (US closure
days as SPX500).

**Spec, frozen (nothing tuned).** Exactly section 39's engines, refitted walk-forward per market (spec frozen, not the
coefficients): touch = forecast + range + side + line family/quantile + realised vol last 30 min + day so far + US major
releases + hour, no gap; checkpoint = the same pieces with the 15-min clock and C.OG's gap in. Releases are **US majors for
every market** (the engine's definition), so DE30, UK100, EURGBP and GBPJPY get the US calendar, not their own. Lines =
our QLIKE CFD lines; touches from 02:05 (the live rule, section 42). Same walk-forward (3-year calibration, 6-month blocks
from 2020-10), same day bootstrap. Benchmark = the old control (forecast size + range so far + side + hour), the one the
live page shows.

**Pass rule (written before any number).** A row set passes when the engine beats the old control out of sample with the
95% range clear of 0 and both halves above 0 (section 39's rule). A market passes when both its touch and its checkpoint
sets pass. **Confirmed: >= 7 of 10 markets. Partial: 5-6 (name the failures). <= 4: the engine does not generalise, no
rollout, and the core-4 numbers are read as partly fitted.** Also reported, not part of the rule: size of the lift against
the core 4 (touch +23.6 to +28.5, checkpoints +14.0 to +17.4), the months after the July join, and calibration (mean gap
by tenth; > 3 pp is flagged).

**If it passes.** The markets the owner trades go live (S&P, Dow, Russell, FTSE, plus any FX named); the rest stay tested.

**Cost.** Local data, below-normal priority, a few hours. Writes only `tables/be8_*.json`; no engine file, no live change.

## 49. Verification queue + D4: the second derivative on its own (2026-12-13, owner "yes do them all")

Owner, after the D3 null: "should we not approach the 2nd derivative separately, not as an extension of the 1st derivative?"
Every test so far added acceleration to a model that already held level and speed, with the estimator (Savitzky-Golay) shared
with speed. D4 gives it its own estimator, its own outcome, its own conditioning and its own benchmark, in C.OG's register.

**Verification queue (written before the runs; results below as they land).**
1. Forward score of the frozen BE1 checkpoint engines on sessions after 2026-12-01 (`be1_forward.py cp qlike`, chain rebuilt to
   2026-12-11 with `VTS_END`), and the live touch engine from the server logs (`be1_forward.py live`).
2. Placebo on the §38 checkpoint result: gap and speed percentiles shuffled across sessions within each slot (`c1_verify.py`).
   Expected: within ±0.2 of 0, no pass.
3. Holm across the four C.OG families per market on the §38 tables (checkpoints and touches), p from the bootstrap range.
4. Outcome sweep: the §38 adds on next 2 h ≥ 1.25× / 2×, next 1 h ≥ 1.5× / 2× (`c1_verify.py`). Expected: gap keeps its sign.
5. Breadth: §48 (another session) covers it.
6. B1 with placebos matched on the last 30 min's realised variance as well (`VTS_B1_VMATCH=1 b1_resolution.py`, audit finding 6).
   Expected: resolve-vs-fizzle lift shrinks; passes that survive are the ones to keep.
7. O1 stage 1 (§46): realised vs implied, daily, NQ / GOLD / EURUSD (`o1_realised_vs_implied.py`).

**D4 brief.** Variable: three-point curvature of log realised variance at horizon h, K_h(t) = y_h(t) − 2·y_h(t−h) + y_h(t−2h),
h = 30 min, 2 h, 1 day, at the C1 checkpoints (07:00–20:00 every 30 min), inputs to the minute before. Speed for comparison
s_h(t) = y_h(t) − y_h(t−h). Both de-clocked (minus the trailing-252-session mean at that slot) and percentiled against the
previous year (A3's trailing percentile). Outcome: the next change in vol at the same horizon, f_h = y_h(t+h) − y_h(t),
de-clocked the same way (excess change), plus the turn: vol rising now and falling next, or the reverse.
Reads: (A) alone: mean excess change in the top vs bottom decile of K, and the turn rate by K decile within rising and within
falling vol, against the unconditional at the same clock. (B) beyond speed: the same top-minus-bottom read inside each speed
tercile. (C) walk-forward OLS (C1 blocks): excess change on level + speed, with and without K; SSE lift, and a within-slot
shuffled-K placebo. Day bootstrap 1000, halves at 2023-10-01, 2020-10 to 2026-12-01.
Pass, fixed before the run: (A) top-minus-bottom range clear of 0 in both halves with one sign on ≥3 of 4 markets; (B) the same
sign inside all three speed terciles on those markets; (C) SSE lift range clear of 0 on ≥3 of 4. All three → the second
derivative stands on its own and D4 becomes a layer brief. (A) only → it is speed and level in another coat (the §38 read).
None → NULL. Expectation: (A) passes with a negative sign (a vol jump fades: mean reversion), (B) and (C) do not, as A3 found
acceleration 70–84% explained by level, speed and lagged speed.
Script `d4_second_derivative.py`, tables `tables/d4_second_derivative_<I>.json`, on the frozen 2026-12-01 chain.

### §49 D4 outcome (run 2026-12-13, frozen 2026-12-01 chain, 2020-10 to 2026-12-01, ~43,000 checkpoints per market)

| | (A) alone: top − bottom K decile, excess change at 1 d | (B) same inside speed terciles (falling / flat / rising) | (C) SSE lift of K over level + speed, 1 d | K alone over clock, 1 d | speed alone over clock, 1 d |
|---|---|---|---|---|---|
| GOLD | −0.25 [−0.34, −0.16] halves −0.37 / −0.18 | +0.02 / **+0.42*** / +0.43 | +1.08 [−0.57, 2.72] | +1.64* | +8.3* |
| EURUSD | −0.32 [−0.40, −0.23] halves −0.25 / −0.38 | +0.24 / −0.04 / +0.03 | +0.77 [−0.21, 1.87] | +3.85* | +10.6* |
| NQ | −0.26 [−0.37, −0.15] halves −0.32 / −0.21 | +0.05 / +0.19 / −0.00 | +0.17 [−0.30, 0.61] | +1.19* | +5.4* |
| GBPUSD | −0.27 [−0.34, −0.19] halves −0.22 / −0.31 | +0.09 / +0.11 / +0.19 | +0.57 [−0.36, 1.52] | +1.98* | +7.9* |

(A) passes at 1 day on 4 of 4 (and at 30 min and 2 h on EURUSD and GBPUSD; gold and NQ are too noisy at those horizons: a few
near-empty 30-minute windows swing the log variance by many units, so their short-horizon ranges span ±2). (B) fails on every
market: the top K decile is almost entirely rising-vol rows and the bottom decile falling-vol rows (3,500 vs 30 at 1 d), and
inside a speed tercile the difference is near 0 or **positive**, the opposite sign to (A). (C) fails: 0 of 4 clear at 1 day
(all positive, all ranges across 0); the one clear cell is NQ at 2 h, +0.38 [0.14, 0.64]. Shuffled-K placebo −0.01 to +0.00
everywhere. Turn rates by K decile are U-shaped (both extremes raise the odds that rising vol falls next), which is a jump
reverting, not a direction read.

**Verdict by the pre-registered rules: (A) only → the second derivative on its own is speed and level in another coat.**
A negative three-point curvature today says vol just jumped and will fade, which speed already says more strongly (speed alone
+5 to +11% SSE lift at 1 d; K alone +1 to +4%). Exploratory, not pre-registered: K × speed sign over level + speed at 1 d is
clear on EURUSD +1.99 [0.66, 3.33] and GBPUSD +1.45 [0.22, 2.74], not on gold or NQ. If anything of the second derivative is
still worth a brief, it is that one reading (acceleration while rising vs decelerating while rising, daily, FX), with a small
expectation. M4 is now closed as a number (C1, §38), as a state (D3) and standalone (D4).

### §49 verification results (2026-12-13; items 4 and 6 fill in as they land)

**1. Forward score.** Chain rebuilt to 2026-12-11 (`VTS_END`), frozen BE1 checkpoint engines scored on sessions 2026-12-02 to 12-10
(`forward/be1_tally_cp_qlike.json`): 189 rows and 7 days per market; log-loss lift over the frozen old control GOLD +9.6%,
EURUSD +18.3%, NQ +27.1%, GBPUSD +20.3%; top fifth forecast vs happened 29/29, 43/50, 70/74, 53/53. Not readable yet (rule:
500 rows per market, about 20 sessions); the sign and size match the test period. Live touch engine (`be1_tally_live.json`):
two logged sessions only (10 and 11 Dec), 25-31 touches per market, lifts +6 to +43%, not readable. Both tallies are now
produced by a script that runs; before today neither had been.
**2. Placebo (`c1_verify.py`).** The registered outcome recomputed matches c1_strong's o2 column row for row (0 mismatches of
60,500-60,900). Gap percentiles shuffled across sessions within each slot: GOLD −0.02 [−0.06, 0.01], EURUSD −0.05 [−0.09,
−0.01], NQ −0.05 [−0.10, 0.01], GBPUSD −0.02 [−0.09, 0.09]; speed shuffled −0.06 to −0.11. The real adds reproduce §38 to two
decimals (gaps +0.50 / +0.37 / +0.99 / +0.94). As expected: the pipeline does not leak.
**3. Holm.** p from each bootstrap range (normal), Holm within market across the four families, and across all 16 cells.
Checkpoints: the gap survives both on all four (GOLD, NQ, GBPUSD p < 0.001; EURUSD p = 0.004, Holm-16 0.041). NQ level and
speed survive both; GBPUSD speed survives within market (0.024), not across 16 (0.081). Curvature nowhere. Line touches (U2,
our lines): gap survives within market on GOLD (0.019), NQ and GBPUSD (< 0.001), not EURUSD (0.39); across all 16 only NQ and
GBPUSD. On his lines the same, plus NQ level and speed. My pre-run expectation (gold and EURUSD borderline at checkpoints)
was wrong for gold; EURUSD is the borderline one.
**4. Outcome sweep (`c1_verify.py`, tables `c1_verify_<I>.json`; 54,000 rows per market).** Family add over the strong control,
% log-loss lift, * = range clear of 0 and both halves > 0 (GOLD / EURUSD / NQ / GBPUSD):

| outcome | share yes | gaps | speed | curvature |
|---|---|---|---|---|
| next 2 h ≥ 1.25× | 22-24% | +0.37* / +0.31* / +0.94* / +0.78* | −0.06 / +0.32 / +1.02* / +0.67* | +0.27 / −0.04 / +0.17 / +0.23 |
| next 2 h ≥ 1.5× (§38, registered) | 16-18% | +0.50* / +0.37* / +0.99* / +0.94* | −0.18 / +0.33 / +0.99* / +0.79* | +0.14 / −0.28 / +0.20 / +0.27 |
| next 2 h ≥ 2× | 8-10% | +0.64* / +0.44* / +1.00* / +0.82* | −0.15 / +0.25 / +0.79* / +0.60* | −0.03 / −0.25 / +0.22 / +0.17 |
| next 1 h ≥ 1.5× | 14-17% | +0.80* / +0.38* / +0.84* / +0.73* | +0.35* / +0.58* / +0.74* / +0.96* | **+0.49* / +0.12 / +0.41* / +0.53*** |
| next 1 h ≥ 2× | 8-10% | +1.03* / +0.28* / +0.89* / +0.86* | +0.09 / +0.44* / +0.47* / +1.11* | +0.29 / −0.11 / +0.25 / +0.55 |

The gap passes all 16 cells (13 survive Holm across the 48 sweep cells): it is not shaped to the 1.5× / 2 h threshold. Speed
passes every 1-hour cell at 1.5× and is strongest at the shorter horizon. **Curvature at the 1-hour outcome is the one new
thing in the sweep**: +0.49 / +0.41 / +0.53 on gold, NQ and GBPUSD at 1.5× (both halves positive on each), not EURUSD, and not
at 2×. It is a sweep find, not a pre-registered cell: 1 of 4 outcomes, gold alone survives Holm across the 48 cells (NQ
0.52, GBPUSD 0.80 adjusted). Read: the second derivative at its short lags (15 / 30 / 60 min on the 30-minute series) carries
something about the next hour that the 30-min and 2-hour realised-vol levels do not, and nothing about the next two hours. It
is a hypothesis for a confirm, not a result: pre-register "curvature adds at the 1-hour expansion over the strong control"
and test it on the §48 ten markets the core fits never saw, and on the forward log.
**6. B1 vol-matched placebos (`VTS_B1_VMATCH=1 b1_resolution.py`, tables `b1_resolution_vm_<I>.json`, run 2026-12-13/14).** The dummy
moments now also match the real event's tercile of last-30-min realised variance over sigma². The lift column is untouched (it
compares the full and move-only models, not the placebo). The ending mix moves about half-way toward the dummies: real 1σ touches
carry on 30-33% and fizzle 5-6% against dummies that were 23-25% / 9-12% and are now 27-29% / 6-8% (all four markets, 60 m and 240 m).
Cells whose mix still clears Holm fall from 89-100 of 104 per market to 46-60. Of the five banked §29 cells (same cell on ≥2 of 4):
accel=decel 240 m (EURUSD, NQ), release=none 240 m (EURUSD, NQ) and trend=with 60 m (GBPUSD, NQ) hold; **level=high 60 m** falls to
EURUSD alone (NQ's mix is no longer distinct from vol-matched dummies, Holm 0.12), which is the expected mechanical outcome since
that cell *is* a vol level; trend=with 240 m falls to NQ alone on a bootstrap-resolution margin (EURUSD lift unchanged at +0.30
[0.12, 0.48], Holm p 0.095 from a raw p of 0.001 vs 0.000 before). No which-way signal appears anywhere (carry-on minus reversal
still within ±3 points). **Read:** about half of "real events resolve more often than dummy moments" was recent realised vol;
the other half survives the match. The §29 answer to M8 stands at reduced strength: his characteristics sort whether a move
resolves, not which way, and the level=high reading should no longer be quoted as a separate finding. Audit finding 6 closed.
**7. O1 stage 1 (`o1_realised_vs_implied.py`, tables `o1_realised_vs_implied_<I>.json`).** 1,416-1,438 test rows per market
(2020-10 to 2026-10/12), unconditional log(RV/IV) −0.44 to −0.62 (the variance premium plus the 22:00-24:00 gap). Context: IV +
HAR beats IV alone by 28% SSE at one day, so a 30-day implied is a weak one-day benchmark, as the brief said.
At **h = 1 session**: the strong family (recent realised vol at 22:00 vs the clock, release flags) passes on all three: SSE
+12.1% / +4.9% / +11.1% (NQ / GOLD / EURUSD), top decile +0.39 / +0.10 / +0.21 above the unconditional, both halves, and on
no-release rows +0.57 / +0.55 / not clear. The gap family passes on NQ only (+3.5%, top decile +0.28, no-release +0.31
[0.18, 0.45]); gold −0.3%, EURUSD +1.4% (not clear). Regime nowhere. The NQ tenor check (VXN × VIX9D/VIX) gives the same picture
(strong +8.6%, gaps +1.8% [0.01, 3.45]). At **h = 5 and 10 sessions**, where a 30-day implied is a fair benchmark, nothing
passes on any market; the many-variable models lose to the base (−7 to −31% SSE).
**Reading.** By the §46 rule the strong family is "VALIDATED on 2 of 2" at one day and the gap family 1 of 2 → UNDERPOWERED.
The honest version: at one day the vol layer beats a 30-day implied because the tenor is wrong and because recent realised vol
is information the daily HAR lacks; that is §38's vol-clustering finding, not C.OG's. His gap adds on NQ only. Where implied
is a fair benchmark (one to two weeks) realised does not beat it. Stage 2 (synthetic straddle) is only worth running at one
day, and stage 3 (real short-dated options data) is the only test that can call this an edge. Verdict: CONTEXT at one day
(proxy), NULL at one to two weeks.

## 50. Curvature at the next hour: confirm on the ten §48 markets (brief 2026-12-14, owner go "run the curvature confirm on the 10 markets")

**Why.** The §49 outcome sweep found one thing not pre-registered: the curvature family (three-point second derivative of
log realised variance, the `accel` columns) added to the strong control at the next-1-hour >= 1.5x outcome on GOLD +0.49,
NQ +0.41, GBPUSD +0.53 (both halves positive), not EURUSD, and nothing at the registered next-2-hour outcome. One cell of four
in a sweep; gold alone survived Holm across 48. A confirm on markets no fit has seen decides whether it is real.

**Markets.** USDJPY, AUDUSD, USDCAD, EURGBP, GBPJPY, SPX500, DE30, UK100, DOW, US2000 (the §48 set). US2000's A3 state is built
now with the same code (it was missing when BE8 stopped).

**Spec, frozen (copied from `c1_verify.py`, nothing tuned).** c1_strong checkpoint rows (30-minute checkpoints 07:00-20:00
London), the §38 strong control (recent realised vol 30m / 2h / day vs the clock, 30m vs 2h, the market's own major releases
before and after, 15-minute clock; `strong_ctrl` as for the core 4), the curvature family plus its side terms, walk-forward
3-year fits, 6-month blocks from 2020-10, day bootstrap 1000, halves at 2023-10-01, data to 2026-12-01.
**Primary outcome:** next 60 min realised variance >= 1.5 x clock-implied. **Check outcome:** next 120 min >= 1.5x (the §38
registered one), where §49 found curvature ~0.

**Pass rule (written before any number).** A market passes when the curvature add at the primary outcome has its 95% range
clear of 0 and both halves above 0. **VALIDATED: >= 6 of 10. UNDERPOWERED: 3-5. NULL: <= 2, and the §49 sweep find is
dropped.** Reported, not part of the rule: the 2-hour check (expected within +-0.3 of 0 on most markets), lift sizes against
the core 4's +0.4 to +0.5.

**Expectation (a guess, labelled).** Sweep finds that survive one market in Holm usually shrink on new markets; I expect
UNDERPOWERED, positive but mostly not clear.

**Cost.** One script, `c1_curv_confirm.py`, below-normal priority, about 10-20 min a market. Writes `tables/c1_curv_confirm_<I>.json`.
Run alongside the resumed BE8 (§48), which stopped on 2026-12-11 after the GOLD control and four touch sets.

## 51. Batch 2: the other 20 FX on the board (brief 2026-12-14, owner: "them all ... we have 40 assets, why only 10?")

**Why.** The live board carries 40 markets. The core 4 built the engine; §48 tested it on 10 more. The remaining 26 are 20 FX
pairs and 6 commodities (SILVER, COPPER, WTI, BRENT, PLATINUM, PALLADIUM). The 20 FX have M1 caches and forecast history, so
they can be built and tested now. The commodities have no local M1 and no export fold specs, so their forecast history cannot
be built with the current code: they are batch 3, after an M1 fetch and a forecast-history adapter for the QLIKE CFD lines.

**Markets.** AUDCAD AUDCHF AUDJPY AUDNZD CADCHF CADJPY CHFJPY EURAUD EURCAD EURCHF EURJPY EURNZD GBPAUD GBPCAD GBPCHF GBPNZD
NZDCAD NZDJPY NZDUSD USDCHF. Built with the same A1, A2 run 3, A3 code, data to 2026-12-01.

**Spec and pass rule: §48 unchanged** (`be8_replicate.py`, frozen BE1 spec, walk-forward refit, beats the old control with the
95% range clear of 0 and both halves > 0, a market passes when touch and checkpoint both pass). **Confirmed: >= 14 of 20 (the
§48 70%). Partial 10-13. <= 9: the engine does not generalise to the crosses.** A market that passes is eligible for the live
page; a market that fails is not, whatever the batch verdict.
**Curvature (§50 spec), reported as an extension, not part of the §50 verdict:** same pass rule per market.

**Expectation (a guess).** The touch engine passed 10 of 10 in §48 at the core-4 size, so I expect most crosses to pass on
touch; the checkpoint half is the open part.

### §48 outcome: BE8 CONFIRMED, 10 of 10 (finished 2026-12-15; tables `be8_<touch|cp>_<I>.json`, `be8_summary.json`)

The 2026-12-11 run stopped after the GOLD control and four touch sets: `c1_calibration.build_rows` looked up a trading cost
for the core 4 only and raised on every other market. Fix (2026-12-14): markets without a cost on file get a NaN trade R, a
column neither BE8 nor §50 reads; the outcome rows and the core 4 are unchanged. The GOLD control reproduced (+23.58).
Frozen engine over the old control, out of sample (% log-loss lift [95% range], halves):

| market | touch | checkpoints (2 h) |
|---|---|---|
| USDJPY | +25.0 [22.5, 27.3] 25.2 / 24.7 | +12.8 [11.2, 14.5] 12.8 / 12.9 |
| AUDUSD | +26.0 [24.0, 27.9] 26.9 / 25.1 | +15.5 [14.1, 16.8] 16.7 / 14.5 |
| USDCAD | +25.6 [23.6, 27.6] 25.3 / 26.0 | +15.9 [14.4, 17.5] 14.9 / 16.8 |
| EURGBP | +21.2 [19.5, 22.9] 19.8 / 22.4 | +15.2 [13.7, 16.7] 13.3 / 16.7 |
| GBPJPY | +27.9 [25.4, 30.4] 26.5 / 29.2 | +17.0 [15.1, 18.9] 17.2 / 16.8 |
| SPX500 | +31.0 [28.8, 33.5] 33.4 / 28.7 | +18.4 [16.7, 20.1] 20.7 / 16.1 |
| DE30 | +26.6 [24.7, 28.7] 29.0 / 24.1 | +18.0 [16.4, 19.6] 20.1 / 15.9 |
| UK100 | +26.5 [24.4, 28.5] 29.8 / 23.5 | +18.8 [17.1, 20.5] 21.0 / 16.7 |
| DOW | +28.3 [26.1, 30.6] 34.3 / 22.4 | +16.7 [14.9, 18.4] 20.1 / 13.5 |
| US2000 | +26.7 [24.2, 29.2] 29.0 / 24.5 | +17.3 [15.7, 19.1] 19.8 / 14.9 |

Every market passes both sets; calibration within 2 pp everywhere (touch 0.8-1.9, checkpoints 0.5-1.9). Sizes match the core 4
(touch +23.6 to +28.5, checkpoints +14.0 to +17.4). Reported, not in the rule: on the months after the July join (about 2,900
checkpoint rows each) the checkpoint lift is smaller, +5 to +19, and USDJPY's range crosses 0 (+5.0 [-2.8, 12.2]); the second
half is lower than the first on the indices. **Verdict: the engine generalises. Per §48, the markets go live.**

### §50 outcome: curvature at the next hour UNDERPOWERED, 3 of 10 (2026-12-15; tables `c1_curv_confirm_<I>.json`, summary)

Curvature add over the strong control, % log-loss lift [95% range], halves; 52,000-54,500 rows per market:

| market | next 1 h >= 1.5x (primary) | next 2 h >= 1.5x (check) |
|---|---|---|
| USDJPY | +0.46 [0.05, 0.84] -0.27 / 1.36 | +0.22 [-0.20, 0.69] |
| AUDUSD | +0.21 [-0.09, 0.51] 0.39 / 0.02 | +0.26 [-0.15, 0.68] |
| USDCAD | **+0.31 [0.05, 0.59] 0.29 / 0.34** | +0.17 [-0.28, 0.65] |
| EURGBP | -0.13 [-0.44, 0.20] | -0.29 [-0.78, 0.19] |
| GBPJPY | +0.23 [-0.22, 0.71] | +0.15 [-0.54, 0.78] |
| SPX500 | +0.34 [0.02, 0.68] 0.72 / -0.05 | +0.30 [-0.17, 0.74] |
| DE30 | -0.16 [-0.48, 0.17] | -0.43 [-0.91, 0.07] |
| UK100 | **+0.34 [0.07, 0.61] 0.42 / 0.25** | +0.51 [0.12, 0.91] |
| DOW | +0.07 [-0.29, 0.42] | -0.02 [-0.45, 0.40] |
| US2000 | **+0.56 [0.21, 0.89] 0.50 / 0.61** | +0.53 [0.10, 0.98] |

Three pass (USDCAD, UK100, US2000); USDJPY and SPX500 are clear of 0 but have one half below 0. Eight of ten point estimates
are positive, mean about +0.22, half the core 4's +0.4 to +0.5. The 2-hour check is not ~0 as §49 found on the core 4: it is
clear on UK100 and US2000. **Verdict: UNDERPOWERED, as guessed.** Read: curvature carries a small, inconsistent extra about
the next hour or two on some markets, about half the sweep size; it is not a dependable add. It stays off the engine. The
§49 sweep find is neither confirmed nor dropped; batch 2 (§51, 20 FX) reports it as an extension.

### §51 outcome: CONFIRMED 20 of 20 (2026-12-15; tables `be8_<touch|cp>_<I>.json`, `be8_fx20_summary.json`, `c1_curv_confirm_<I>.json`)

Frozen engine over the old control, % log-loss lift [95% range]; checkpoints after the July join; calibration gap (pp, touch / cp);
curvature add at the next 1 h (the §50 extension):

| market | touch | checkpoints | cp after July | calib | curvature 1 h |
|---|---|---|---|---|---|
| AUDCAD | +22.2 [20.4, 23.9] | +14.3 [12.8, 15.8] | +11.5 [5.4, 17.7] | 1.12 / 1.16 | +0.3 [0.0, 0.6] pass |
| AUDCHF | +25.8 [23.8, 27.5] | +20.2 [18.5, 22.0] | +28.7 [22.2, 35.4] | 1.63 / 1.93 | +0.3 [0.0, 0.7] |
| AUDJPY | +26.9 [24.7, 29.1] | +19.6 [17.8, 21.5] | +15.1 [6.9, 22.3] | 1.26 / 1.14 | +0.4 [0.0, 0.8] pass |
| AUDNZD | +23.0 [20.6, 25.4] | +16.9 [15.1, 18.6] | +18.0 [9.9, 26.2] | 2.25 / 2.6 | +0.8 [0.2, 1.3] pass |
| CADCHF | +23.2 [21.2, 25.0] | +15.8 [14.1, 17.5] | +16.1 [10.4, 21.9] | 1.51 / 1.08 | +0.1 [-0.4, 0.8] |
| CADJPY | +30.1 [26.7, 33.2] | +17.2 [15.3, 19.5] | +13.1 [5.5, 20.6] | 0.93 / 1.01 | +0.3 [-0.3, 0.9] |
| CHFJPY | +28.5 [25.7, 31.6] | +16.1 [14.2, 18.1] | +8.2 [1.1, 14.8] | 0.49 / 0.79 | +0.4 [-0.2, 1.1] |
| EURAUD | +23.9 [22.1, 25.7] | +18.3 [16.6, 20.0] | +27.8 [20.0, 35.4] | 1.41 / 2.0 | +0.3 [-0.0, 0.7] |
| EURCAD | +25.5 [23.3, 27.9] | +17.1 [15.4, 19.0] | +15.8 [9.7, 22.6] | 1.22 / 1.16 | -0.4 [-0.8, -0.0] |
| EURCHF | +21.2 [19.3, 23.1] | +14.3 [12.7, 15.8] | +17.7 [11.8, 23.8] | 0.63 / 1.03 | +0.1 [-0.1, 0.4] |
| EURJPY | +25.6 [22.7, 28.4] | +16.1 [14.2, 17.8] | +6.5 [-0.7, 13.8] | 1.17 / 1.18 | +0.4 [0.0, 0.7] pass |
| EURNZD | +26.7 [24.8, 28.6] | +20.6 [18.8, 22.5] | +20.4 [14.2, 26.5] | 1.42 / 1.61 | +0.1 [-0.2, 0.3] |
| GBPAUD | +36.5 [33.7, 39.6] | +25.6 [23.0, 28.2] | +24.5 [16.5, 32.6] | 1.32 / 0.51 | -1.1 [-1.7, -0.5] |
| GBPCAD | +36.6 [31.4, 42.2] | +20.4 [18.6, 22.1] | +12.4 [8.6, 16.5] | 2.34 / 2.06 | -0.3 [-0.7, -0.0] |
| GBPCHF | +25.2 [23.3, 27.2] | +18.9 [17.3, 20.6] | +30.5 [23.9, 37.0] | 1.6 / 2.07 | +0.4 [0.0, 1.0] pass |
| GBPNZD | +29.2 [27.4, 30.9] | +22.1 [20.3, 23.6] | +15.6 [9.2, 22.2] | 1.26 / 1.73 | -0.1 [-0.4, 0.2] |
| NZDCAD | +22.8 [20.6, 24.9] | +13.9 [12.3, 15.5] | +9.7 [2.8, 16.1] | 1.77 / 1.31 | +0.6 [0.2, 1.0] pass |
| NZDJPY | +28.0 [25.8, 30.4] | +18.9 [17.1, 20.9] | +13.9 [5.4, 21.9] | 0.93 / 1.32 | +0.5 [0.2, 0.8] pass |
| NZDUSD | +25.7 [23.5, 27.8] | +14.9 [13.5, 16.2] | +6.0 [-2.4, 13.8] | 1.47 / 1.14 | +0.2 [-0.1, 0.5] |
| USDCHF | +23.6 [21.7, 25.6] | +14.6 [13.1, 15.8] | +9.4 [3.1, 15.8] | 0.93 / 0.59 | -0.0 [-0.3, 0.3] |

All 20 pass both sets with both halves positive (touch +21 to +37, checkpoints +14 to +26). (Correction 2026-12-15: GBPCAD's touch
lift is inflated by one block with a stuck forecast; +24.5 [22.1, 26.8] without it, still a pass. See the section 53 outcome.) Calibration exceeds 2 pp on AUDNZD
(2.3 / 2.6), GBPCAD (2.3 / 2.1) and EURAUD, GBPCHF (cp 2.0-2.1); none passes the 3 pp flag. **Verdict: the engine generalises
to the crosses; per §51 all 20 are eligible for the live page.**
Curvature extension: 7 of 20 pass (AUDCAD, AUDJPY, AUDNZD, EURJPY, GBPCHF, NZDCAD, NZDJPY), 3 are clearly negative (EURCAD,
GBPAUD, GBPCAD). Across all 30 non-core markets 10 pass: the same small, inconsistent add as §50. It stays off the engine.

## 52. Batch 3: the six commodities (brief 2026-12-15, owner 2026-12-14: "silver, copper, oils etc. We have 40 assets")

**Why.** The last 6 of the board's 40: SILVER, COPPER, WTI, BRENT, PLATINUM, PALLADIUM. They had no local M1 and no
walk-forward fold specs, so no forecast history (the engine's "forecast size" input and the old control). Written before any
commodity number exists.

**Data.** OANDA M1 (XAG_USD, XCU_USD, WTICO_USD, BCO_USD, XPT_USD, XPD_USD), bid/ask/mid, 11 years, local only (no R2
upload), fetched 2026-12-15 with `scripts/fetch_m1_oanda.py`. Data to 2026-12-01 as every other market.

**Forecast history (the adapter).** Not a new method: the same walk-forward that made the other 34 markets' fold specs
(`forge.run_vol`, 6 annual folds, 10 years, end 2026-08-21, the estimator grid as it was before HAR-RV joined it on
2026-09-15), then `scripts/forecast_history/build.mjs` unchanged. Reproduction check on AUDCAD (2026-12-15): same six fold
dates and the same estimator in each fold as the stored `vol_report.json`; width multipliers within 0.2% and train counts within
1.5%, not byte-identical (the M1 cache was refetched with bid/ask since). Commodity fold specs go in a separate file
(`forge/out_vol_lon/vol_report_commodities.json`); the stored report is not touched. Releases: US majors (the BE8 spec).

**Spec and pass rule: §48 unchanged.** Frozen BE1 spec, walk-forward refit, the engine beats the old control with the 95% range
clear of 0 and both halves > 0; a market passes when touch and checkpoint both pass. **Confirmed: >= 4 of 6 (the §48 70%,
rounded down). Partial 2-3. <= 1: the engine does not carry to the commodities.** Only a market that passes goes live, whatever
the batch verdict. Curvature (§50 spec) reported as an extension only.

**Known risks, named before running.** Thin overnight trading (COPPER, PLATINUM, PALLADIUM) can leave sessions under the 50%
coverage floor and cut the sample; WTI and BRENT have the April 2020 negative-price episode (WTI CFD) in the training window.
Either can make a market fail for data reasons, and will be reported as such, not refitted.

**Expectation (a guess).** 30 of 30 passed in §48 and §51, so I expect SILVER and the oils to pass; the thin metals are the open
part.

### §52 outcome: CONFIRMED 6 of 6 (2026-12-15; tables `be8_<touch|cp>_<I>.json`, `be8_cmd6_summary.json`, `c1_curv_confirm_<I>.json`)

Frozen engine over the old control, out of sample (% log-loss lift [95% range], halves); checkpoints after the July join; calibration
gap (pp, touch / cp); curvature add at the next 1 h:

| market | touch | checkpoints | cp after July | calib | curvature 1 h |
|---|---|---|---|---|---|
| SILVER | +22.9 [21.1, 24.8] 20.5 / 25.2 | +15.5 [14.3, 16.8] 16.6 / 14.3 | +9.4 [3.5, 15.3] | 1.41 / 0.62 | -0.2 [-0.5, 0.1] |
| COPPER | +18.4 [16.7, 20.1] 17.6 / 19.3 | +13.5 [12.2, 14.9] 13.6 / 13.4 | +12.8 [7.0, 19.1] | 1.04 / 0.86 | +0.0 [-0.3, 0.3] |
| WTI | +17.5 [15.7, 19.4] 16.4 / 18.6 | +10.2 [8.8, 11.5] 10.8 / 9.6 | +5.0 [-2.6, 13.2] | 1.88 / 1.47 | +0.0 [-0.2, 0.3] |
| BRENT | +20.5 [18.6, 22.5] 21.2 / 19.8 | +11.0 [9.6, 12.4] 11.8 / 10.1 | +3.2 [-3.1, 10.1] | 1.98 / 1.34 | +0.1 [-0.2, 0.3] |
| PLATINUM | +23.7 [21.7, 25.7] 23.7 / 23.7 | +16.4 [14.8, 17.9] 16.7 / 16.0 | +8.7 [2.8, 14.3] | 4.0 / 2.74 | -0.2 [-0.5, 0.0] |
| PALLADIUM | +13.1 [11.8, 14.3] 9.1 / 16.8 | +7.8 [6.9, 8.7] 5.4 / 10.3 | +12.3 [6.9, 18.1] | 3.53 / 2.55 | -0.4 [-0.6, -0.2] |

All six pass both sets with both halves positive. **Verdict: the engine carries to the commodities; all six are eligible for the
live page, which makes 40 of 40.** The lifts are smaller than on FX, PALLADIUM least.
**Flagged (> 3 pp): PLATINUM touch 4.0 and PALLADIUM touch 3.5** (checkpoints 2.7 and 2.6). The middle of the range runs too high:
PLATINUM touches said 20.7 / 27.0 / 34.8 happened 15.1 / 21.6 / 27.5; PALLADIUM said 24.1 / 30.4 / 43.2 happened 19.2 / 25.1 / 37.3.
The ranking holds, the level overstates by about 4-7 points there. The live page says so on both markets.
WTI and BRENT checkpoints after the July join are not distinguishable from no gain yet (ranges include 0; ~2,900 checkpoints).
Curvature: 0 of 6, PALLADIUM clearly negative. It stays off the engine.

**Corrections to the §52 brief and run.** (1) "They had no local M1" was wrong: the ladder-v2 commodity store
(`analysis/output/ladder-v2-data/m1_commod`) held all six from 2015-12-30 to 2026-11-20. The new download matches it bar for bar (0
difference on 3.0m+ bars a market); the store was topped up to 2026-12-15 and PALLADIUM is that store plus a short fetch (the
11-year pull kept dropping). (2) A first full run (five markets) had touch lines ending 2026-08-21: `ladder.py` LOCK defaults to the
lockbox since the 2026-12-12 audit, and a rebuild with LADDER_LOCK=2026-12-03 reused the cached `qlike_build` rows. Seen, not
banked: it passed 5 of 5 with touch +17.9 to +23.9, so the rerun was for the registered window, not for a better number. The
table above is the registered window (to 2026-12-01), lines rebuilt from scratch. No spec change.

## 53. BE9: return touches, price coming back to a line from outside (brief given and approved 2026-12-15)

**Why.** Owner, 2026-12-15, on gold's Close+ p50 at 13:30: "surly it tests in both directions?" It does not. The Open is scored from
both sides; Close and Proj lines only when price arrives from the open's side (`c3b_touches.py`, `u1_levels.py`). Gold fell back
through Close+ p50 and dropped about 28 dollars in half an hour with no odds shown. No study of return touches was found in the book,
register or scripts. Written before any outcome on a return touch was looked at; only counts and the touch rule were checked
(inside rows identical with the switch off; the Close-line rule recounted minute by minute on GOLD and EURCHF, 0 days differ).

**Return touch.** Close+/- and Proj H/L, p50 / p75 / p90. Price first trades beyond the line by 0.1 x the day's sigma (the same
distance as the inside re-arm), then, in a later minute, trades back to the line from outside. It counts again only after going
beyond by that distance again. Scored 02:05 to 20:00 London. `side` = the line's own side, as the live engine would feed it. Inputs use
minutes before the touch only; the outcome is unchanged (next 60 minutes from the minute after the touch >= 1.5 x the variance
this clock usually carries). `u1_levels.build(ret=True)`, default off.

**Tests, per market, 40 markets, all data to 2026-12-01, the section 48 blocks, C search and day bootstrap.** Benchmark for both: the
old control (forecast size, range so far, line type, hour) refitted on the return touches themselves.
- **A: today's engine as it is**, fitted walk-forward on inside touches only, scored on return touches.
- **B: the same columns refitted on return touches.** No new inputs, no search.

**Pass, per market.** 95% range clear of 0, both halves > 0, at least 500 out-of-sample return touches (fewer = UNDERPOWERED there).
A must also have a calibration gap of 3 pp or less, because it claims that odds made for other touches are honest here. B over 3 pp
is flagged on the page, as in section 52.

**Which goes live.** One choice for the whole board: A if it passes on >= 28 of 40, otherwise B. **Batch: VALIDATED >= 28 of 40,
partial 20-27, NULL below 20.** Only markets that pass with the chosen version show odds.

**Controls.** The inside lift must reproduce the published touch lift on every market (same rows, within 0.05). A market that
does not is fixed before its return result is read.

**What it can and cannot say.** How big the next hour is likely to be. Not direction, and not that the line caused it: the engine also
works at plain clock times (checkpoints), so a pass means honest odds at the moment price is back at the line, nothing more.

**Expectation (a guess).** B passes widely, since the inputs are recent vol and clock. A ranks well but its level may be off, because
price that has just been beyond a line comes from a busier part of the day.

### §53 outcome: VALIDATED, 40 of 40 with version B (2026-12-15; tables `be9_return_<I>.json`, `be9_summary.json`)

**A, today's engine as it is: 20 of 40.** It ranks return touches well everywhere (the lift passes on all 40), but its odds miss by more
than 3 pp on the other 20, so it is not honest enough to switch on. **B, the same inputs refitted on return touches: 40 of 40**, so B goes
live on every market. 343,372 out-of-sample return touches; lift over the benchmark +18 to +36%, median +28%. The inside
control reproduced the published touch result on all 40 (same rows, same lift).

Big hour % = share of return touches followed by a big hour (inside touches in brackets). Lift = % log-loss over the old control refitted on
return touches [95% range] first / second half.

| market | touches | big hour % | A lift | A gap pp | B lift | B gap pp |
|---|---|---|---|---|---|---|
| GOLD | 9,222 | 40.9 (35.7) | +27.7 [24.9, 30.6] 22.7 / 31.9 | 4.81 | +29.2 [26.2, 32.0] 25.6 / 32.2 | 2.09 |
| EURUSD | 8,367 | 38.1 (33.0) | +29.3 [26.0, 32.2] 30.3 / 28.4 | 3.86 | +29.8 [27.2, 33.0] 30.7 / 28.9 | 2.09 |
| GBPUSD | 8,519 | 38.9 (32.2) | +27.3 [24.4, 30.4] 27.6 / 27.1 | 3.38 | +27.9 [24.7, 30.9] 27.7 / 28.0 | 1.23 |
| NQ | 7,456 | 46.5 (36.1) | +28.8 [24.9, 32.0] 33.6 / 24.5 | 3.26 | +28.7 [25.1, 32.1] 33.7 / 24.3 | 1.48 |
| USDJPY | 8,273 | 40.5 (34.3) | +27.6 [24.6, 30.6] 25.4 / 29.8 | 3.55 | +28.7 [25.5, 31.6] 25.8 / 31.4 | 1.75 |
| AUDUSD | 8,408 | 38.9 (32.1) | +30.6 [27.6, 33.5] 30.8 / 30.4 | 2.9 | +30.3 [27.3, 33.3] 30.8 / 29.8 | 1.6 |
| USDCAD | 7,756 | 38.2 (31.6) | +26.7 [23.4, 29.8] 28.4 / 24.9 | 3.1 | +26.5 [23.4, 29.8] 27.9 / 25.2 | 2.47 |
| EURGBP | 8,960 | 47.6 (37.8) | +25.7 [23.3, 28.2] 24.9 / 26.5 | 2.96 | +25.5 [22.9, 27.9] 23.8 / 27.1 | 2.33 |
| GBPJPY | 8,466 | 41.1 (32.9) | +31.1 [27.4, 34.4] 28.9 / 33.2 | 1.86 | +30.9 [27.3, 34.5] 28.3 / 33.5 | 1.39 |
| SPX500 | 7,203 | 53.3 (40.3) | +30.6 [26.9, 34.1] 34.3 / 27.2 | 2.69 | +31.6 [27.9, 35.2] 35.8 / 27.7 | 1.06 |
| DOW | 7,764 | 47.0 (37.8) | +30.7 [27.7, 34.0] 36.6 / 24.8 | 2.32 | +30.7 [27.2, 34.0] 37.5 / 24.1 | 1.6 |
| US2000 | 8,247 | 46.5 (37.4) | +27.3 [23.3, 30.8] 32.1 / 22.7 | 2.05 | +27.6 [24.1, 31.2] 32.3 / 23.2 | 1.77 |
| DE30 | 8,519 | 45.3 (33.4) | +30.3 [28.0, 32.9] 32.9 / 27.6 | 2.4 | +30.1 [27.3, 32.9] 32.5 / 27.7 | 1.33 |
| UK100 | 8,060 | 41.3 (31.6) | +29.2 [25.5, 32.7] 33.9 / 24.8 | 2.1 | +29.1 [25.4, 32.5] 33.4 / 25.2 | 1.2 |
| AUDCAD | 9,041 | 38.9 (32.1) | +26.1 [23.4, 28.8] 25.5 / 26.7 | 2.92 | +25.8 [23.1, 28.4] 25.1 / 26.5 | 1.07 |
| AUDCHF | 9,114 | 45.3 (39.9) | +29.8 [27.2, 32.5] 26.1 / 33.5 | 3.08 | +29.9 [27.1, 32.6] 26.4 / 33.4 | 1.65 |
| AUDJPY | 8,818 | 45.3 (38.2) | +30.2 [27.4, 33.1] 28.6 / 31.8 | 2.16 | +30.5 [27.5, 33.4] 29.0 / 31.9 | 1.19 |
| AUDNZD | 8,870 | 33.3 (30.8) | +26.3 [22.8, 29.6] 21.6 / 31.4 | 4.24 | +26.0 [22.7, 29.3] 21.1 / 31.4 | 3.33 |
| CADCHF | 8,245 | 38.6 (33.1) | +25.4 [21.9, 29.1] 22.4 / 28.2 | 4.22 | +25.6 [22.2, 28.7] 21.9 / 29.0 | 1.87 |
| CADJPY | 8,043 | 40.7 (32.0) | +33.6 [29.2, 37.3] 27.9 / 38.4 | 2.26 | +33.9 [29.9, 37.6] 27.7 / 39.0 | 1.14 |
| CHFJPY | 9,679 | 41.8 (34.0) | +30.5 [27.3, 33.7] 27.3 / 33.4 | 1.66 | +30.1 [26.6, 33.6] 26.5 / 33.2 | 1.08 |
| EURAUD | 9,032 | 39.7 (35.9) | +27.1 [24.7, 29.7] 23.9 / 30.0 | 3.51 | +27.2 [24.7, 29.9] 24.9 / 29.4 | 1.02 |
| EURCAD | 8,470 | 37.9 (34.1) | +26.9 [23.4, 30.4] 27.9 / 25.9 | 3.23 | +26.6 [23.6, 29.8] 27.4 / 25.8 | 2.36 |
| EURCHF | 9,987 | 48.0 (41.0) | +24.9 [22.1, 27.7] 21.1 / 28.1 | 3.41 | +24.9 [22.1, 28.0] 21.0 / 28.4 | 1.57 |
| EURJPY | 8,637 | 41.1 (34.1) | +28.1 [24.7, 30.9] 27.9 / 28.3 | 2.56 | +28.1 [25.1, 31.2] 27.8 / 28.4 | 1.19 |
| EURNZD | 9,130 | 40.2 (35.0) | +29.0 [26.2, 31.5] 27.0 / 31.2 | 2.63 | +28.6 [26.1, 31.3] 26.5 / 30.8 | 1.57 |
| GBPAUD | 7,647 | 31.3 (27.7) | +37.9 [34.0, 42.0] 43.3 / 32.8 | 2.27 | +35.9 [31.6, 40.1] 43.1 / 29.1 | 2.24 |
| GBPCAD | 8,538 | 38.1 (31.4) | +44.0 [35.4, 51.7] 55.6 / 27.2 | 4.72 | +29.7 [26.3, 32.7] 31.3 / 27.4 | 4.6 |
| GBPCHF | 8,733 | 45.6 (37.3) | +28.2 [25.2, 31.3] 28.0 / 28.4 | 2.49 | +27.9 [25.0, 30.7] 27.5 / 28.3 | 1.42 |
| GBPNZD | 9,187 | 44.2 (39.0) | +29.7 [26.9, 32.5] 32.0 / 27.4 | 1.85 | +29.4 [26.9, 32.0] 31.9 / 27.0 | 1.46 |
| NZDCAD | 8,365 | 31.7 (27.6) | +24.9 [22.1, 27.8] 23.3 / 26.6 | 4.02 | +25.6 [22.6, 28.5] 23.7 / 27.5 | 1.96 |
| NZDJPY | 8,804 | 39.5 (33.3) | +31.3 [28.0, 34.5] 30.2 / 32.4 | 2.03 | +31.4 [28.5, 34.5] 30.5 / 32.5 | 1.51 |
| NZDUSD | 8,182 | 33.8 (28.7) | +29.1 [26.0, 32.1] 27.0 / 31.4 | 2.66 | +29.4 [26.5, 32.2] 27.5 / 31.5 | 1.73 |
| USDCHF | 8,614 | 39.2 (32.9) | +26.6 [24.0, 29.2] 27.3 / 26.0 | 2.32 | +26.1 [23.3, 28.8] 26.2 / 25.9 | 2.2 |
| SILVER | 9,649 | 42.7 (37.2) | +25.2 [22.6, 28.1] 23.7 / 26.7 | 4.44 | +25.9 [23.3, 28.6] 25.0 / 26.6 | 1.1 |
| COPPER | 8,787 | 35.1 (31.0) | +21.6 [18.8, 24.4] 20.5 / 22.8 | 4.66 | +22.6 [19.6, 25.9] 21.3 / 24.0 | 0.96 |
| WTI | 7,865 | 34.9 (28.6) | +18.8 [16.0, 21.7] 17.2 / 20.5 | 3.88 | +18.4 [15.8, 21.3] 15.9 / 20.9 | 1.91 |
| BRENT | 8,091 | 37.7 (31.0) | +22.3 [19.0, 25.5] 22.6 / 22.0 | 4.18 | +22.0 [18.7, 25.2] 21.8 / 22.2 | 2.07 |
| PLATINUM | 9,406 | 32.2 (31.5) | +26.9 [24.2, 29.6] 27.2 / 26.6 | 4.77 | +28.1 [25.3, 30.8] 27.7 / 28.6 | 3.06 |
| PALLADIUM | 9,218 | 43.8 (40.8) | +16.1 [14.2, 17.8] 12.1 / 19.6 | 7.22 | +18.9 [16.8, 21.1] 14.3 / 23.0 | 2.67 |

**What B buys is honesty, not sharper ranking.** B beats A on log-loss with a clear range on 7 markets and loses clearly on 2 (GBPAUD, GBPCAD, see
below); elsewhere they are level. Its gain is the calibration gap.

**Flagged on the page (> 3 pp, odds run high):** AUDNZD 3.3 (42% meant about 37%), GBPCAD 4.6 (50% meant about 43%), PLATINUM 3.1 (31% meant
about 22%). After the July join SPX500, DOW, US2000 and BRENT are not distinguishable from no gain yet (about 500 touches each).

**Audit of the odd one (after the numbers, so a check, not a new result).** GBPCAD's first half showed +55% for A and B lost to A by 26%. Cause:
its stored daily forecast (`forecast_history`, `pit_sig_daily`) barely moved (138 sessions in a row at exactly 0.66) in the three years before April
2021, then dropped in September 2021. A fit that had never seen the forecast move extrapolated 45 standard deviations and gave odds of
almost 0 that were wrong; the benchmark, with fewer inputs, broke worst and flattered the lift. Without that one block: A +25.8 [22.0, 29.3], B
+26.1 [22.6, 29.5], B's gap 3.0. GBPAUD has the same stuck forecast (59% of days since 2017 in runs of 60+ sessions); without its two affected blocks B is
+39.3 [35.0, 44.0]. GBPNZD has one such run (195 sessions, 2022-23), not rescored. All three still pass; on GBPAUD the benchmark is weak for years, so read
its lift as generous. The other 37 have no run longer than 13 sessions. The last 250 sessions move normally on all 40, so the live odds do
not sit on a stuck input.

**Correction to §51.** The same block inflated GBPCAD's published inside touch lift: +36.6 [31.4, 42.2] becomes **+24.5 [22.1, 26.8]** without it
(halves 23.0 / 25.6, still a pass). GBPAUD's +36.5 becomes +35.8.

**What it does not say.** Size only. No direction, and no evidence that the line matters: no comparison with ordinary minutes was run here.
Which-way odds are not shown on return touches because they were not tested.

**Live.** `touchRows(..., {ret: true})` in `js/volLineEngine.js`, params `instruments[I].ret`, own log and own scorecard (`summary.returns`), so the
forward test of the inside touches is unchanged. Judged forward at 500 live return touches a market.

**The owner's example (gold, 15 Dec, 13:30, Close+ p50 at 3700.41), replayed with the live code:** odds 6% (benchmark 11%), and the hour was
normal by this measure: 16.1 dollars of realised movement against a bar of 28.0, although price fell 27.8 at its low. A steady one-way slide adds
little minute variance. The measure is how busy, not how far; the page now says so. (Clock profile from the 1 Dec seed, so the live number may
differ slightly.)

**Checks.** Live code against research: the fixture plus 2,375 return touches on NQ, DOW, PLATINUM and GBPCAD (last ~120 sessions), 0 mismatches.


## 54. BE10: one through / reject read for every touch, and C.OG's lines against ours (owner 2026-12-15, written before any outcome)

**Why.** Owner: "Can't the process be simple": whichever side price comes from, say whether it is likely to go through or be rejected,
and separately whether a big move is likely. And: "do cog's wider lines or the qlike lines have a better reaction, and is the probability more
correct on one or the other?" Live, return touches (section 53) carry size odds only. For C.OG's lines sections 36-39 compared size odds (level)
and the vol layers; a direct reaction test and the which-way odds' accuracy on his lines were never run.

**Names, by the way price is travelling.** Through = carries on; rejected = turns back. Inside touch: as live. Return touch: through = the level
behind (back inside) first; rejected = the next line out first. Within 4 h from the minute after the touch; neither otherwise.

**Part 1, return touches, 40 markets, our lines** (`be10_which_return.py`). Section 48 blocks, all data to 2026-12-01. N = the live which-way columns.
S = N + the distance to each target in day sigmas (section 36 audit fault 5: the odds were never told the spacing). Benchmark = that line's own
past shares in the calibration window. **S is used if it beats N (95% range clear of 0, both halves > 0) on >= 28 of 40, else N.** A market passes
if the chosen version beats the benchmark by the same rule on >= 500 touches. **VALIDATED >= 28 of 40, partial 20-27, NULL < 20**; only passing markets
show the odds; a calibration gap over 3 pp on any of the three outcomes is flagged. S on inside touches is reported only; the live inside odds and
their forward test stay as they are. A pass means honest base rates, not a trading edge (section 44).

**Part 2, accuracy on his lines against ours, GOLD, EURUSD, NQ** (his replica exists only there). Lift of the through / reject odds over each set's own
line shares, and of the big-move odds over the old control, his minus ours on the same resampled days. **One set is "more correct" if the 95% range of the
difference clears 0 the same way on >= 2 of 3 markets, inside touches; otherwise level.** Return touches and calibration gaps beside it.

**Part 3, reaction, the same 3 markets, 2018 on** (`be10_reaction.py`). From the minute after a touch: 0.1 day sigma back the way it came (bounce) or 0.1
beyond the line first? Equal distances, so the width of a line set cannot help it. Against 20 sets of fake lines (the day's set scaled by a random 7-33%).
Excess = real minus fake bounce share. **Lines react if the excess clears 0 on >= 2 of 3 (inside touches, 0.1). His react better if his excess minus ours
clears 0 on >= 2 of 3.** 0.2, 0.3 and return touches are reported beside it, not used to rescue a fail.

**Expectation (a guess).** Part 1 passes but mostly on time of day; S helps. Parts 2 and 3: level, little or no reaction beyond fake lines.

### 54 outcome (2026-12-16): part 1 VALIDATED 40 of 40, parts 2 and 3 LEVEL / NULL

**Part 1, through / rejected on return touches: VALIDATED, 40 of 40, live.** Adding the distance to each target (S) beat the plain version on 40 of 40, so S
is the live version. Lift over the line's own past shares +2.8% to +10.9%, median +6.6%. Shares (median market): through 23%, rejected 30%, neither 47%.
On touches that ended through or rejected, the more likely of the two was right 60.3% of the time; always calling that market's commoner one was right 56.6%
(the commoner one is picked with hindsight). **Base rates, not an edge** (section 44 stands).
**Calibration flag: 30 of 40 markets are more than 3 pp off on at least one outcome** (mostly "rejected"; worst PLATINUM 5.9, AUDNZD 5.0, SPX500 4.4). The touch
panel shows each market's figure. Inside touches: S also beat the live version on 40 of 40 (reported only, as registered; live inside odds unchanged).
A candidate for a registered upgrade.

**Part 2, odds accuracy, C.OG's lines against ours: LEVEL.** Inside touches, his lift minus ours:

| market | through / rejected (S) | big move |
|---|---|---|
| GOLD | -0.6 [-2.5, 1.1] | +1.3 [-0.6, 3.1] |
| EURUSD | -0.2 [-1.1, 0.7] | -0.8 [-1.9, 0.5] |
| NQ | -0.1 [-1.3, 1.0] | -0.1 [-1.6, 1.4] |

None clears 0. Return touches beside it: which way leans ours (GOLD -3.8 clear, NQ -2.0 not, EURUSD +0.7 not), big move leans his (GOLD +4.5 clear, NQ +3.2
just short, EURUSD -1.1 not): one market each, so level there too. His gold lines end neither way on 76% of inside touches against our 54%, because his are further apart.

**Part 3, reaction: NULL for both sets.** Excess bounce over fake lines, inside touches, 0.1 day sigma:

| market | his | ours | his minus ours |
|---|---|---|---|
| GOLD | -0.1 [-1.1, 1.0] | +0.1 [-0.7, 0.9] | -0.2 [-1.5, 1.1] |
| EURUSD | +0.8 [-0.0, 1.7] | -0.4 [-1.1, 0.5] | +1.2 [0.1, 2.4] |
| NQ | +0.8 [-0.0, 1.7] | +0.5 [-0.4, 1.3] | +0.3 [-0.9, 1.5] |

Price bounces at real lines about 49-50% of the time, and at fake lines nearby about 49%. His "reacts better" clears 0 on 1 of 3 (EURUSD, +1.2 points), and goes at 0.2.
His lines are our replica, not his own posted prices.

**Checks.** The site's JavaScript engine, written separately, reproduces the research rows, outcomes and odds (`js/volLineEngine.test.mjs`). Shuffled-outcome
control on GOLD: lift -0.62% [-0.87, -0.35], nothing left, as it should be. Features use minutes before the touch only; the outcome starts the minute after.

**Live.** `be10_freeze.py` -> `params.ret.which`; every touch now shows through / rejected by the way price is travelling, with an arrow, and the big-move odds.
Return touches keep their own log and scorecard (`summary.returns.which`); judge at 500 live touches a market.

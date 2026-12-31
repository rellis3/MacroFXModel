# Mechanics audit of every VALIDATED Evidence Book entry (December 2026)

Owner 2026-12-13 ("in your hands", after the question "anything else you can think of to improve"). Checklist fixed here
before any entry is read. Read-only: nothing is demoted or changed on the site by this audit; each finding is reported and the
owner decides what to re-run.

## Why
On 2026-12-12 the river-stops study found that the v2 swing-book replay built its FX daily bars with high = low = open, so FX stops
were only ever checked at midnight prices: the replay showed 5.3% stop-outs where M1 shows 15.4%, and +0.042R per trade where M1
shows +0.013R. Two banked studies (swing-book-replay, swing-book-net-bench) inherited it. Nobody had asked the one-line question
"how were the bars built". This audit asks that question, and six like it, of every VALIDATED entry (214 on 2026-12-13).

## The checklist (every entry gets every line; the answer is quoted from the code or doc, with file and line, or "cannot tell")
1. **Bars.** Where do the prices come from (M1, OANDA D1, Yahoo, FRED, a KV store)? How are high and low built? Any bar whose
   high or low is a copy of the open or close is a **fault** if a stop, touch, reach or range in the study depends on it.
2. **Session and clock.** Which time zone and session boundary; is the London date derived once and used everywhere; is DST handled.
3. **Decision bar.** Does any decision (entry, exit, fill, skip, signal) use the close, high or low of the bar in which it is
   taken? Using the trigger bar's close or its intrabar order is a **fault** (the three-times rule: Fib Atlas prevOutcomeSameDay,
   gold calc, gold line arming minute).
4. **Fit lookahead.** For any fitted model (QLIKE, HAR, GARCH, regression, kernel): is every parameter used on day t fitted on
   data strictly before t (or a declared walk-forward fold)? Full-sample fits reported as out of sample are a **fault**.
5. **Units and scale.** σ in % vs log vs decimal, annualised vs daily, pips, points; does the realised measure match the forecast
   measure (same session, same high-low definition)? A mismatch that changes the conclusion is a **fault**; one that does not is a **note**.
6. **Costs and fills.** Spread or commission applied? Fill at the stop or at the bar's open when gapped through? Mid vs bid/ask?
   A no-cost result banked as "works" is a **fault**; costs applied but optimistic is a **note**.
7. **Control.** Was a placebo, shuffle, random-entry or clock benchmark run and did it behave? Missing control is a **note**
   (the protocol only required it from 2026-11).

## Grades (fixed)
- **CLEAN**: every line answered from the code or doc, no fault.
- **NOTE**: no fault; one or more notes.
- **FAULT**: at least one fault. Say which line, quote the code, and say whether the banked number is likely too high, too low or
  unknown. Do not re-run inside the audit.
- **CANNOT TELL**: the code or data that would answer a line cannot be found. Name what is missing.
- **NOT A SIM**: a descriptive or calibration entry with no fill, stop, touch or fitted forecast (lines 1, 2, 5 still answered).

## Procedure
- The 214 entries are split into batches by source document. Each batch is read by one reader with this file as its only brief;
  readers do not see each other's grades. Each returns one JSON row per entry: {id, grade, lines: {1..7: {answer, ref}}, fault_lines,
  likely_direction, missing}.
- A second reader re-grades every FAULT and a 10% random sample of CLEAN rows (seed 20261213) without seeing the first grade.
  Disagreements are resolved by reading the code together; the stricter grade stands if it cannot be resolved.
- Output: `analysis/output/mechanics-audit/audit.json` (every row) and `RESULTS.md` (the faults, the cannot-tells, the counts).
- No entry is re-verdicted by this audit. A FAULT becomes a re-run under the entry's own prereg as an amendment, one row each,
  in the order the owner sets.

## What a clean audit would mean
The 2026-12-12 finding was a one-off. What a dirty one would mean: the Evidence Book has a systematic blind spot and the trial
ledger's 214 is not 214. Either answer is worth the reading time; neither is predicted here.

## RESULTS (opened 2026-12-13)
**Status: not complete.** Five readers were started on the five batches; all five were stopped by the account's 5-hour usage
limit within minutes, before any wrote a row. No batch output exists and no reader transcript survived, so **this audit has
found nothing yet**. The readers resume when the limit clears.

### Partial, read by hand meanwhile: the ladder-v2 code path (111 of the 214 validated entries)
`scripts/ladder-v2/ladder.py` (809 lines; about 120 read: loaders, session builder, feature/fit blocks, regime binning).
Provisional, not a grade:
- **Line 1 bars: sound.** London sessions are built from M1 with `h = group['high'].max()`, `l = group['low'].min()`
  (`ladder.py:222`) — real highs and lows, the opposite of the swing-book replay's flat FX bars. Inverted pairs swap high and
  low correctly (`ladder.py:213`).
- **Line 2 session: sound.** UTC index, explicit `tz_convert('Europe/London')` then `normalize()` for the session date
  (`ladder.py:205, 217-220`); DST is handled by the conversion, not by a fixed offset. Sessions are cut at `LOCK`
  (`ladder.py:211, 224`) and `LOCK` defaults to the lockbox date with a stderr warning if it is pushed past it (`ladder.py:48-58`).
- **Line 4 fits: sound where read.** GARCH arms are fitted per walk-forward year on data before 1 January of that year
  (`ladder.py:270`); regressions are refit each walk-forward year (`ladder.py:169`); the target is the *next* session
  (`y.shift(-1)`, `ladder.py:331`), so features at t predict t+1; regime denominators are trailing medians with an explicit
  `.shift(1)` (`ladder.py:365, 728, 782`).
- **NOTE (line 4, selection):** the volatility-regime quintile edges are taken on the whole scored sample
  (`np.quantile(T['rel'], [.2,.4,.6,.8])`, `ladder.py:433`). The bins only group results, but the winning arm is chosen partly
  on its behaviour across those bins, so the *selection* saw the full-sample volatility distribution. Not a forecast leak;
  it means "best in each quintile" is slightly optimistic about a future whose quintile boundaries are unknown. Size unknown.
- **NOTE (line 1, sample):** sessions with under 600 M1 bars are dropped (`ladder.py:224`). That removes holidays and
  half-sessions, which are also the thinnest and sometimes widest days. Declared in the prereg; noted, not a fault.
- Lines 3, 6 and 7 not reached in this partial read, and line 6 is mostly "NOT A SIM" for this family (ladder-v2 scores a
  forecast's hit rate, it does not trade); the futures QLIKE trades entry is in batch A2 and does trade.

Nothing here is a verdict. The point of the full audit is the lines not yet read.

### Batch D returned (7 entries: GEX range ES, 3 hedge books, 3 Multiverse) — 0 FAULT, 7 NOTE, 0 CANNOT TELL
Rows in `analysis/output/mechanics-audit/out_D.json`. The reader found and read the producing code for all seven. Nothing
graded CLEAN because every entry carries at least one note. The two notes that touch banked numbers were re-checked by hand
by the commissioning session against the code before being recorded here:

- **Flat slots in the Multiverse library (verified).** `scripts/multiverse-engine/common.py:119-120` gives any 15-minute slot
  with no M1 bar `high = low =` the carried close (`h = np.where(np.isnan(h), c, h)`). This is the *same fault class* as the
  swing-book replay's flat FX bars, which is what started this audit. Measured share of flat slots: EURUSD 0.08%, AUDNZD 0.09%,
  GOLD 0.78%, NQ 1.51% (median 0 to 1 slots a session), against the replay's 100% of FX sessions. It applies identically to the
  scored day and to every library day, so it cannot favour the cloud over the clock. Recorded as a note, not a fault; the
  honest statement is that the Q4 remaining-range outcome depends on highs and lows and about 1% of NQ slots do not have real ones.
- **Log vs arithmetic percent in river-vs-calc (verified).** The river's range quantiles are a *log* range in percent
  (`common.py:124` builds `log(h/o)`, `river-vs-calc/run.py:50-57` scales by `sigma x 100`), while `pit_hl_*` and the realised
  `r_hl` are *arithmetic* percent of the open. They are not the same quantity. The prereg's own STOP check measured the gap at
  a 0.1% to 0.5% median against a 2% tolerance, so it is small next to the +4.2% skill, and a log range is the smaller number,
  which penalises the river. Direction therefore probably against the river (+4.2% if anything understated), magnitude not
  separately measured. **To fix properly the comparison should be redone in one unit** — a new row, not a re-verdict.
- **The clock control for Q4 (note).** The clock keeps the cloud's 4-year recency decay, so the +6.4% mixes state conditioning
  with recency weighting. Amendment A2's clock4-vs-clock8 run bounds the recency part at about +0.03%, but a no-decay clock
  against clock4 was never run. Noted.
- **generator-v2 realism (note, conservative).** The AUC uses shuffled 5-fold CV over 20-session windows, not a time-ordered
  split. Shuffling raises AUC, and the gate passes on *low* AUC, so this makes the VALIDATED harder to get, not easier.
- **gex-range-es: publication timing is handled** (`27_gex_range_es.py:105-115` asserts the target session opens only after
  OI(D) is public, with a perturbation check), but **CME ES/NQ futures-option strikes are scored against OANDA CFD spot**, with
  only a 0.5x-2x bracket guard; the exposed quantity is the net-GEX sign near zero gamma. Owner-visible note.
- **Hedge books: `hedge-finder-book-es` does charge costs** (half the measured round-trip spread per unit turnover, plus a
  2x-cost arm); carry/swap is the declared omission. `hedge-method-comparison` and `hedge-today-pick` charge nothing but measure
  variance removed rather than P&L, and the winning arm turns over slightly *less* than the benchmark it beats (0.0216 vs
  0.0221 a day), so costs cannot reverse that comparison. `hedge-method-comparison` passed its 1.0pp bar by 0.095pp, and its
  blend arm was ruled UNDERPOWERED for missing by 0.03pp: the rule was applied as written, but the margin is thin.
- **Full-sample quantile strata** appear again in `gex-range-es` and `hedge-finder-book-es` (matching/binning, not forecasting),
  the same note as the ladder-v2 read.

### Batch A1 returned (129 entries: 56 ladder-v2, 59 exhaustion-v2, 2 NQ pilot, 12 forecast/calc) — 1 FAULT, 128 NOTE
Rows in `analysis/output/mechanics-audit/out_A1.json`. Line 6 is "NOT A SIM" on all 129: nothing in this batch fills, stops or
pays a cost. The reader confirmed the commissioning session's partial read of `ladder.py` at every cited line, corrected one
citation (the walk-forward refit is at `:393-401`, not `:169`), and **disputed the batch description**: the 111 "rollout"
entries are not one code path but three (56 `ladder-v2/ladder.py`, 59 `exhaustion-v2/{touches,score}.py` — a different study
with a touch and an outcome window — and 2 on the ancestral `ladder-v2-nq/`, verified mechanically identical).

**THE FAULT — `range-ladder-placebo-confirm`, line 3 (verified by hand).** `js/rangeLineAnalyser.js:236-245`: the triple-barrier
walk is `for (let k = touchIdx; k < n; k++)` and inside every bar tests the favourable barrier before the adverse one
(`if (bar.low <= inner) reverted; if (bar.high >= outer) continued;`). So the trigger bar's own low can decide the outcome, and
any bar spanning both barriers is scored **reverted** — the direction of the hypothesis. The same file's `walkChandelierExit`
documents the opposite convention eight lines earlier ("Adverse-first within a bar (conservative)", `:135-137`): the convention
existed and was not used here. **Likely direction: the 45.31% absolute revert rate is too high.** The headline +2.92pp is partly
protected because the eight placebo ladders run the identical code, so the bias largely differences out — but not exactly, since
wide straddling bars cluster at real range extremes. Magnitude bounded (barriers sit 0.5x range apart, so one M1 bar must span a
full range) but not measured.
**Live impact, checked by the commissioning session: none directly.** `js/gradeLevelV2.js` is a "live mirror" only of the
conditioners: it grades at `touchIdx = bars.length - 1` ("now") and contains no forward barrier walk at all (no `outcome`, no
loop). The live path therefore cannot look ahead — but it applies expectancy and hit-rate numbers that were measured with the
biased labelling, so live "revert" expectancies inherit the overstatement.

**The substantive finding (line 7): the noise floor is computed everywhere, gated nowhere.**
`chosen_calibrated_to_noise` is reported but is not part of `validated`, which needs only the chosen-minus-live CI and the
left-out checks below 0. It is **FALSE for 13 banked ladder tracks** (EURGBP C, GBPAUD C, GBPUSD F, NATGAS C, NZDUSD F,
PALLADIUM C, PLATINUM C, SPX500 C and F, US30 C and F, USDCAD F, CORN F, plus NQ F disclosed as "0.18pp above"). The ladder
entries **do disclose it** — 57 of 62 validated ladder result strings carry the figure, e.g. `ladder-v2-spx500`: "Noise floor p90
1.63pp (outside)" against a chosen miss of 1.69pp — while the claim sentence still reads "keeps the ladder on target in every
sigma fifth". The precise position: the *difference* claim (chosen beats the live arm, CI below 0, winner re-selected per
bootstrap draw, BH q=0.10 across 67 tracks) survives; the *absolute* "on target" wording is not supported on those 13.
**For exhaustion the disclosure is absent**: `chosen_calibrated_to_noise` is false on 68 of 70 scored tracks, and only 2 of 66
validated exhaustion result strings mention a floor at all (checked directly against `js/deskEvidence.js`). Its borrowed-line
placebo did separate (47-55% borrowed vs 44-48% real on every track) but is reported only as a mean pair, never re-scored on
PRIMARY, so it cannot say whether the edge over the baseline survives on meaningless levels.

Other notes from this batch:
- **Line 4 is wider than the partial read said**: the GUARD eligibility filter is full-sample (`ladder.py:517-518`) and the
  winning arm is chosen by minimising the primary over all test years at once — but better handled than feared, because the
  headline CI re-selects the winner inside every bootstrap draw (`:492-494`) and VALIDATED requires that upper bound below 0.
- **Line 3 (ladder): clean.** `merge_asof(..., allow_exact_matches=False)`; the NY-close day labelled X ends 21:00-22:00 London
  on X and never crosses midnight, so the newest usable bar is wholly before the 00:00 open, in DST weeks too.
- **Line 3 (exhaustion): note, measured.** Conditioners exclude the touch bar, but the outcome `further = max(high[t:]) - level`
  includes the touch bar's own high. Measured on spx500: among touches in the last 19 minutes, 0/32 reached the next rung and
  1/44 reached 0.25 sigma, so the contribution is near zero in practice. Nothing is entered or filled.
- **Line 5: note, both families.** Sigma is measured on NY-close 24-hour bars; the realised ladder is the 22-hour London session
  as percent-of-open. Pure scale, absorbed by the per-year fitted width multiplier, identical for every arm.
- **`exhaustion-v2-lockbox`**: holdout touches come from **5-minute** bars while X0/X7 were fitted on **1-minute** research
  touches — five times the intrabar travel feeding "further travel". Both arms share the coarser outcome so the relative claim
  stands; the absolute holdout hit rate is biased high. Its verdict is also two bare point comparisons with no interval or floor
  on ~1,560 touches, and the research floor p90 for those symbols (~2.9pp) sits above the reported 2.4pp.
- **Positive control 1** (bars against the JS daily builder) runs only on the C track and only where a reference file exists
  (`:296-304`), so no futures and no commodity CFD track has an independent bar check. The futures roll itself is clean
  (`nt8_stitch.py` switches at 18:00 ET, outside the scored session).
- **Decision-rule weaknesses, not mechanics**: `iv-ladder` / `iv-ladder-gold` pass on a fold/pair count with no interval and no
  correction across 7 pairs, and use 30-day IV / sqrt(252) as a one-day sigma; `ladder-calibration` has no interval on its
  headline difference; `forecast-pick` selects among five candidates with no re-selection inside the bootstrap.
- **The good news, stated as plainly as the faults.** No instance of the 2026-12-12 flat-bar fault anywhere in this batch: every
  builder was checked individually and takes real M1 (or 5-minute) extremes. Two earlier faults were caught in-house and
  disclosed in the banked text (`ladder-calibration`'s Sunday-stub bars, claim narrowed from "fixes" to "reduces"; and
  `gold-calc-upgrades`'s pre-open floor lookahead, with the withdrawn numbers kept in the result). `gold-calc-upgrades` runs a
  real seeded-noise placebo that returned +0.02% [-0.04, +0.07]. The `forecast-miss-*` entries are the best-controlled in the
  book: a rolled-label placebo as a verdict gate, BH over 34 discovery cells and a pre-registered confirmation window.

### Batch B returned (30 entries: vol-layer confirms, exhaustion v2, lines, noise area, VMC) — 1 FAULT, 28 NOTE, 1 NOT A SIM
Rows in `analysis/output/mechanics-audit/out_B.json`. Producing code found and read for all 30.

**THE FAULT, and it is the one that matters most: `gold-line-system-base-mae`, line 3. Every element verified by hand.**
- The code: `scripts/gold-line-system-base/run.py:108-110` — when a line arms and fills in the same minute, the fill test is
  that minute's **own close** (`hit_f = (C[j] <= lv) if same else (Lo[j] <= lv)`). The engine therefore keeps same-minute
  retouch fills that already moved its way and skips the ones that went against it: a selection no M1 bar can make. The
  same-bar cancel test reads that bar's high and close too.
- **This is the third-time bias, already diagnosed in-house.** `analysis/output/evidence-live-audit/LIVE_AUDIT.csv:10` carries this
  exact id as **FRAGILE / REOPENED, severity high, dated 2026-11-28**, with the measurement written out: the same-minute fills
  carry +210R of the 8-line version's +226R, and "same-minute ignored: +0.032R". The tick-data replication
  (`gold-line-tick-check`, Dukascopy, real order inside each minute) took OOS **+0.302R to +0.076R [-0.074, +0.195]** and the
  total without the top 1% from +104R to **-71R**.
- **And `js/deskEvidence.js` still carries it as `verdict: 'validated'`, OOS +0.106R [+0.032, +0.160], +224R** (confirmed by
  reading the live module, 2026-12-13). The repo's own audit reopened it two weeks ago and the Evidence Book was never updated.
  **This is an owner decision, not an audit action: no verdict was changed here.** The tick-check numbers would put it at NULL or
  UNDERPOWERED, not validated.
- The rest of that engine is careful: pessimistic same-bar exits (the stop can trigger on the fill bar but the target cannot),
  gap fills at the bar's open, costs on, 100 fake-line permutations. It fails one line, not on craft.

**The trigger-bar question across the rest of the batch: clean.** Fifteen of the 30 are fill or touch simulations and, apart from
the gold line system, none uses the trigger bar's close or intrabar order to decide a fill, skip or stop. The best-built are
`vol-layer-stops-confirm` and `vol-layer-jumps-confirm-touch`: adverse excursions measured strictly after the entry bar, long
enters at the **ask** close and stops on a later **bid** low (so the full round-trip spread is inside the hit definition), fill at
`min(stop, bid_open)` with the gap recorded. `level-p2-reach` labels a same-bar double touch `amb` rather than resolving it.
- One live-adjacent note: exhaustion's futures-only candidate **X8 reads the touch bar's own full-minute volume** — a genuine
  trigger-bar input — but X8 lost on calibration in all three futures cells, so it is in no banked number.

**Pattern (a), flat bars on missing data: found again, harmless where found.** `scripts/noise-area-momentum/engine.py:105-112,178-186`
carries the close with `H = L = C` and volume 0. Neither noise-area study has a stop, touch or reach, and highs/lows enter only
the VWAP typical price on zero-volume bars, so they contribute nothing; the one range-dependent use (the NR4 day filter) was not
selected in 13 of 17 walk-forward years. Noted on both rows: **if a stop is ever added to that engine it becomes a fault.** The
correct construction is in `line-touch-reach` (`np.fmax.accumulate` over `-inf`-filled gaps, leaving the running extreme
unchanged on an empty hour). Softer relatives: the vol-layer-feedback hourly RV grid `fillna(0.0)`s an empty hour; features-confirm
forward-fills the 1-minute mid up to 30 minutes.

**Pattern (b), log vs arithmetic: present everywhere, reconciled everywhere, no fault.** Studies mixing `rv5` (log) with sigma and
OH/OL lines (arithmetic percent) divide by a past-only expanding calibration ratio that absorbs the level and cancels in the
scored ratio. `us-extras-confirm` reconciles with a train-fitted width multiplier.

Other notes: full-window binning of the conditioning variable recurs here too (state-confirm sigma fifths, features-confirm
activity deciles, exhaustion scoring quintiles; cell A1 reports a past-only variant, **cell C does not**).
`vol-layer-sizing-confirm` normalises each arm by its SD of z **over the scored window** (declared, identical for every arm, and a
frozen-SD path exists but is unused). `vol-layer-stops-confirm-steady` differences the fixed-width arm against a random walk
scaled by the day's sigma rather than by the stop width, so its direction is near-built-in — that is the registered statistic, not
a hidden choice. **Three entries have no placebo and two have no interval at all**: `line-touch-reach` (count of cells within
±5pp, pooled, no bootstrap), `us-extras-confirm` (median ratio over 4 instruments, no interval), `level-p2-reach` (bootstrap and
two baselines, but no random-level placebo). `level-p2-reach` also treats Asia as before 07:00 London, against the owner's
2026-12-04 ruling of 00:00-06:00.
Best controlled in the batch: `vol-layer-rv5-increment`, which ships deliberate leak / weak / shuffle modes through the identical
pipeline. `exhaustion-v2-gold` shows a control being fixed before the run (60 substeps a minute after 8 was found to bias a
candidate by +0.9 to +1.5pp).

### Batch A2 returned (20 entries: futures vol, QLIKE trades, cross-pair/combined/intraday range, Cboe vol indices, cross IV, IV forecast, vol target, vol curve front, break IV/RV, horizon reversion) — 0 FAULT, 20 NOTE
Rows in `analysis/output/mechanics-audit/out_A2.json`. Producing code read for all 20. Four came close to a fault:
- **`fqt-p90-follow` (line 6).** The stop **entry** is always filled at `p90 + 1 tick` with no check of the trigger bar's open,
  while the stop **exit** correctly fills at `min(stop, open)`; a p90 break bar is by construction a fast bar. Modelled friction
  is 0.038R a trade against a banked CI lower bound of **+0.007R**, so one more unit of the same friction puts the lower bound
  below zero. It also has **no null control** (only a planted positive), and part B was not a pre-registered primary
  (`score.py` hard-codes `okB = False`; RESULTS heads it "post-hoc describe").
- **`break-ivrv` (line 6).** One round-trip spread is charged and **the repo already knows the margin is one spread wide**: its
  own stress gives +0.118R to +0.005R at two spreads and -0.109R at three. `DEFAULT_SLIP_PCT`, documented as "extra on FOLLOW
  (stop) entries", is not charged even though a BREAK is a follow entry.
- **`vol-target` (claim text).** The Evidence Book claim reads "...and the choice of sigma matters", but the code's second
  primary printed **FAIL** and the prereg's own results record "PRIMARY 2 - the sigma choice matters: FAIL". **Half the banked
  claim sentence failed its own gate.** Costs are zero throughout (declared; the primary is risk stability), yet the trial
  ledger's basis for this entry is a **gross** Sharpe on a book that opens and closes 28 positions a session.
- **`crosspair-range-book-bigday` / `-iv` (line 7).** The bootstrap groups rows by `pair|date`, so pooling six correlated
  instruments treats same-date rows as independent; the `-iv` claim is banked pooled, so its interval is too narrow by an
  unknown amount.
Also: no flat-bar pattern anywhere in this batch (every builder read individually); `forge/run_futures_vol.py:47-50` omits the
NT8 end-stamp minus-one-minute correction every other futures reader applies, so its sessions sit one minute off the repo's
others (immaterial for a daily range, recorded); `vol-curve-front` scores a London 00:00-24:00 day against widths fitted on
london22, which puts its absolute exceedance shares 1-3pp high while the DEAR-vs-CALM contrast it banks is unaffected (its four
trade hypotheses all FAILED and the entry says so). **Repo-wide pattern worth naming:** `break-ivrv`, `crosspair-*`,
`vol-curve-front` and `band-reach-from-here` all draw lines from `js/forecastLadderParams.js`, frozen from the *last*
walk-forward fold, applied back to 2016-17. Strongest controls in the book: `scripts/cboe-vol-indices-range/score.py` (gated
planted-lookahead **and** pure-noise controls that must both pass before any cell scores, 20 date-shift placebos a cell with a
19-of-20 gate, Holm within family, replication track, MDE check).

### Batch C returned (28 entries: older test books, events, macro, positioning) — 1 FAULT, 14 NOTE, 12 NOT A SIM, 1 CANNOT TELL
Rows in `analysis/output/mechanics-audit/out_C.json`.
- **FAULT `execution-gate` (line 3).** `archive/vmcResearch/ext/feasibility.py:84-105`: the signal is computed from bar i's own close
  and the entry price **is that same close**. The outcome walk is clean (starts at i+1, both-barrier bars mark to close). This is
  the zero-latency variety, not future information; the checklist names the trigger bar's close, so it is recorded as a fault,
  and a re-grader may reasonably call it the conventional signal-close fill. Direction: gross slightly too high, which makes the
  gate's conclusion (nothing survives above spread/ATR 0.15) **conservative**. Two extras: the 80-cell grid's **driver script is
  missing from the repo**, so the published numbers' bar build and clock cannot be verified; and the gate's x-axis is spread per
  **per-bar ATR**, not spread per the day's range as the memory note implies.
- **CANNOT TELL `reversal-hour`.** No code in the repo produces the banked table ("+10.1pp at 21:00" EURUSD). The label builder
  exists and is sound, and passes `hour` as one of 82 features, but nothing tabulates by hour; a site audit reached the same
  conclusion on 2026-12-11 and reopened it. The data survives, so it is re-computable. Two mechanics pinned anyway: the hour is
  **UTC, not DST-aware NY local**, for a claim explicitly about the New York close; and unresolved races are **dropped**, so the
  figure is P(reversal | resolved within 2h) and the resolution rate itself varies by hour.
- **Event alignment: strong, in places exemplary.** No entry scores a release on a bar that already contains it. `post-fomc`
  starts 30 minutes after the statement and measures the announcement separately; `pre-release-ranging` measures the running
  extreme through the minute strictly before; `surprise-size-pooled` reconstructs the release clock from a broken archive
  (Tehran-midnight placeholders re-imputed in the issuer timezone, Iran's 2022 DST abolition, ECB/BoE hour-late stamps).
  `build_event_response_book.mjs` lets the market arbitrate the clock with a 2x-and-1.5x gate; **caveat**, for archive families
  the chosen shift maximises the statistic then reported, but only **2 of 76** families were shifted and 18 candidates were
  dropped rather than shifted.
- **COT lag handled conservatively in both entries** (`usable = report_date + 6 days`, three days later than required; shutdown
  reports excised so none is used early).
- **Point-in-time findings:** `event-impact-map` standardises surprises by the **whole series'** median and MAD (feeds only the
  conditional grid, which is itself reported as noise, not the size claim); the two `basis-yearend` entries use the
  `basis_realised` variant the builder labels "only known after delivery - never a live input" (correct for a historical cost
  claim, must never be read as a signal); `macro-input-horizon-map-confirm-F5-h3`'s inputs are not in the repo, which matters
  because the GBP 2y slot held the **5-year** par yield mislabelled as 2y until 2026-12-03 and three of twelve screened pairs
  carry a GBP leg.
- **The weakest entry in the book, on power:** `swing-engine-gap-test-VIX20-h40`. The OOS cell has 103 distinct active days and
  the bootstrap uses 40-day blocks, so the interval comes from **3 blocks**. The prereg's power section assumed ~23 blocks (that
  figure was for a different cell). The code's own MDE for this cell is **0.212, larger than the measured net of 0.177**, but MDE
  is only consulted when a gate fails, so it never reached the verdict. The rule's direction was also selected in-sample, and
  there is **no financing** on a 40-session carry-shaped basket.
- Others that change how an entry reads: `approach-book-eurusd-info`'s benchmark is denied the race geometry the model gets, so
  its +0.0458 Brier skill mixes approach information with geometry; `iep-time-extension-all` replaced the registered logistic with
  a binned linear probability model (undisclosed deviation) with bin edges cut on the test rows, passing by 0.11pp;
  `rule-a-portfolio-second-book`'s correlation sets rule A to exactly 0.0 on every non-trading day, which mechanically pulls it
  toward zero (the script shows the size of this elsewhere: 0.22 unconditional vs 0.38 on days both halves trade), and the
  claim's second half is a non-rejection (p = 0.19) presented as a demonstration; `first-hour-fraction` measures the
  07:00-08:00 hour's **own excursion** as a share of the session range, not "fraction of the eventual range already travelled" as
  worded and as the shipped tooltip reads; `band-reach-from-here` applies frozen last-fold ladder widths back to 2017 and
  hard-codes `eventTag = 'none'`, whose multiplier is deliberately sub-1.0, so release-day bands are drawn narrower than live;
  `commodity-rules-heldout` uses unadjusted continuous futures whose rolls inject signed untradeable steps over a 20-session hold
  (its own RESULTS already says t is about 2.4-2.6, below the bar for anything live).
- **Two notes where the error runs against the claim** (so the banked number is conservative): `post-fomc-usd-drift`'s baseline
  admits windows that contain an FOMC (~16% of baseline days), raising the bar; `fast-start-rest-of-day`'s ATR matching includes
  the setup session's own range, pushing the measured difference toward zero.
- **The best craft in the audit, and it predates this audit.** `bias-fast-lag`'s authors found that the prereg's own scoring
  statistic carried lookahead **in its weights** (a call weighs 1/(calls that session), and the count depends on later slots).
  It turned a +0.019 call-level edge into **-0.131**. They disclosed it, switched statistic under a rule that a post-hoc change
  may only demote, and reported both. Its script also exits non-zero without scoring if the planted-effect control fails to
  recover. `rule-a-portfolio-second-book` found and fixed a ranking-tie artefact between runs; the approach/range-book builders
  run future-scramble self-checks that abort the build if a feature changes when the future is replaced.

## Totals across all five batches (214 entries)
| Grade | n |
|---|---|
| FAULT | **3** (`gold-line-system-base-mae`, `range-ladder-placebo-confirm`, `execution-gate`) |
| NOTE | 197 |
| NOT A SIM | 13 |
| CANNOT TELL | **1** (`reversal-hour`) |
| CLEAN | 0 |

No reader awarded CLEAN to anything: every entry carries at least one substantiated note. The single most common blemish, in
every batch, is **control or binning strata cut on full-sample quantiles while the underlying features are point in time** —
not a forecast leak, but the stratification saw a distribution a live user would not have known.

**Answering the question this audit was opened with:** the 2026-12-12 flat-bar fault is **not** a house style. Every bar builder
in 214 entries was read individually; the pattern recurs in only two places, both harmless where found (Multiverse library slots
with no M1 bar, 0.08% to 1.51%; the noise-area engine, which has no stop, touch or reach), and the correct construction appears
repeatedly elsewhere. Three studies found this exact class of fault in their own work and disclosed it before this audit existed.
The Evidence Book's weakness is not fabricated bars: it is **gates that are computed and not enforced**, and **claim sentences
that outrun the gate that was enforced**.

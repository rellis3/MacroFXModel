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

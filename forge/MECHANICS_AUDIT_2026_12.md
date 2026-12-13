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

## RESULTS
(empty until the batches return)

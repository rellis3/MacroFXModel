# funding-stress-rerun — does real Standing Repo Facility take-up, or SOFR over the floor away from month-end, precede a wider week once the audit's faults are fixed?

**Pre-registered 2026-12-27, before any outcome was computed.** Seen before registering: the banked `funding-stress`
result (run 2026-10-02), the audit's description of the fault, and counts of facility draws by size (setup counts only;
no price outcome). Not seen: any outcome of the definitions below.

| | |
|---|---|
| ID / ledger id | `funding-stress-rerun` (register row). Re-banks the existing ledger id `funding-stress` |
| Branch | `main (laptop)` |
| Register row | `plans/RESEARCH_REGISTER.md` → `funding-stress-rerun` |
| Data | New York Fed SOFR (headline rate) 2018-04-03 → 2026-08-21; FRED IOER / IORB (the floor); FRED `RPONTTLD` from 2021-07-28 (the day the Standing Repo Facility opened) → 2026-08-21; OANDA NY-close D1 (`fetchD1`) for SPX500, EUR/USD, USD/JPY. Everything cut at the lockbox, 2026-08-21 |
| Seed | `20261227` |
| Uncertainty | as registered in `MD files/FUNDING_STRESS_PREREG.md`: i.i.d. bootstrap over the de-clustered setup-minus-matched-control differences, B = 2000 (was 1000) |
| Scripts / outputs | `scripts/funding-stress-rerun/` → `analysis/output/funding-stress-rerun/` |
| Harness | own script: a copy of the registered `analysis/funding_stress_study.mjs`, changed only where §3 says |

## 1. The claim

Unchanged from `MD files/FUNDING_STRESS_PREREG.md`: genuine funding stress precedes a wider next five sessions on
SPX500, EUR/USD and USD/JPY. Two setups, scored separately. S1: headline SOFR 3bp or more over the Fed floor away from
month-end. S2: the Standing Repo Facility actually being drawn.

## 2. Why it is not already settled

`funding-stress` was banked NULL on 2026-10-02. The 2026-10-31 code audit graded it BUG and reopened it
(`analysis/output/repo-review-2026-10-31/VERDICT_AUDIT.csv`, row `funding-stress`). Three faults:

1. **Wrong series for S2.** `RPONTSYD` counts every overnight repo against Treasuries in the Fed's temporary
   operations. Its 667 positive days are mostly $1-2 million operational tests since 2021, and its 2018-2020 positives
   are from before the facility existed. "Drawn on 31% of sessions" misread the series.
2. **Episodes merged.** `episodes()` moved its `last` marker on every qualifying day, so a run of near-daily
   qualifying days became one episode dated at its first day, and nothing after it could start a new one.
3. **The real draws were never events** (for example 2025-06-30, 2025-10-31, 2025-12-31), because of 1 and 2.

Nearest entries: `repo-stress-range` (context: SOFR 99th percentile, month-end plumbing), `quarter-end-funding`,
`nbfi-rates-vol`. None tests facility take-up of real size. This is the same question as the banked entry with its
faults fixed, not a new cut of a null.

## 3. Definitions, fixed in advance

Everything is as registered on 2026-10-02 except the four numbered changes.

- **S1**: headline SOFR minus the floor ≥ 3bp, not in the month-end window (last 3 or first 2 business days of a
  month, on the SOFR calendar). Floor = IORB, IOER before 2021-07-29. Unchanged.
- **S2 (change 1 and 2)**: `RPONTTLD` (total overnight repo taken at the Fed's temporary operations, in $ billions),
  on dates from **2021-07-28**, with a take-up of **$1.0 billion or more**. The threshold is the one the audit named
  and was fixed before any outcome was computed. It is not tuned: no other threshold is scored.
- **Mirror**: S1's rule ON month-end days. Unchanged.
- **De-clustering (change 3)**: an episode starts on a qualifying day when more than 10 sessions have passed since the
  **start** of the previous episode. Applied to S1, S2 and the mirror alike.
- **Sample end (change 4)**: 2026-08-21 (the banked run went to 2026-09).
- **Knowable when**: a setup dated D is acted on from D+1. Outcome windows are bars D+1..D+5. Unchanged.
- **Outcomes**: O1 range = (highest high − lowest low of D+1..D+5) ÷ ATR14 at D. O2 direction = close(D+5) ÷ close(D) − 1.
- **Control**: one random non-setup day in the same ATR-percentile quintile, more than 10 sessions from any setup.
- **Bars**: OANDA daily bars closing 17:00 New York, built by `fetchD1`. Highs and lows are the broker's own for the
  bar; nothing is filled or carried.
- **MIN_EVENTS**: 20 per cell.

## 4. Hypotheses, expectation first

| # | Question | Expectation |
|---|---|---|
| a | S1 → wider next week? | No expectation stated. The fixed de-clustering changes the episode list, so the banked 15 episodes are not a guide |
| b | S2 → wider next week? | **Below the floor.** Counted before registering (setup dates only): 35 sessions with $1bn or more, 11 episodes, all from 2024-09-30 on. 11 is under MIN_EVENTS 20, so S2 cannot be judged and will be reported as a description |
| c | Direction (O2)? | Reported; no claim |

**THE GATE** (per setup, as registered): at least one instrument's range difference is ≥ +0.10 ATR with a 95% interval
above zero; every clearing cell has the same sign in both halves of its sample; and the month-end mirror's mean
difference is smaller than the clearing cells' mean.

**Verdict rule, per setup:**
- fewer than 20 episodes on every instrument → **UNDERPOWERED**;
- gate passes → **VALIDATED**;
- gate fails and, on all three instruments, the upper end of the 95% interval is below +0.10 ATR → **NULL**;
- anything else → **UNDERPOWERED**.

**Entry verdict for `funding-stress`:** VALIDATED if either setup is; NULL only if both setups are NULL; otherwise
UNDERPOWERED. A negative S2 difference whose interval excludes zero is reported as measured and is not a pass.

**Checks that can fail the result, all printed with pass or fail:** the episode counts against MIN_EVENTS; the
both-halves condition; the month-end mirror; and a **date-alignment control**: each S2 episode date must be a bar date
in every instrument (or the count that is not is printed and those episodes use the last bar on or before it, as
registered).

## 5. Power

From the banked run's control sample and intervals, no new outcome computed.

| Cell | Planned n | Interval half-width in the banked run | MDE (≈ 1.43 × half-width) | Pass bar | Verdict |
|---|---|---|---|---|---|
| S2, SPX500 range | 11 | 0.40 at n = 21 → about 0.55 at n = 11 | about 0.8 ATR | 0.10 | UNDERPOWERED by design |
| S2, EUR/USD and USD/JPY range | 11 | 0.5 to 0.6 at n = 21 → about 0.75 | about 1.1 ATR | 0.10 | UNDERPOWERED by design |
| S1, each instrument | unknown until the de-clustering is run | — | — | 0.10 | decided by MIN_EVENTS and the interval |

S2 is run as a description. It is registered anyway because the banked entry made a claim about it that the audit
showed was about test operations, and the record has to say so with the right series.

## 6. Multiplicity

Two setups × three instruments = 6 range cells, plus 3 mirror cells and 9 direction cells that are descriptive. The
gate needs a cell to clear +0.10 with an interval above zero; with 6 cells, a single clearing cell is also required
to pass Holm at 0.05 across the 6 (p from the bootstrap, two-sided) before the entry is called VALIDATED.

## 7. What this does NOT test

- Whether the backstop works, or whether stress matters when no facility caps it. The sample has no pre-2018 crisis.
- Any threshold other than $1bn, any horizon other than five sessions, any instrument beyond the three.
- Take-up split by Treasury against agency or MBS collateral.
- It keeps the registered single matched control and i.i.d. bootstrap. A stronger control design would be a new study.

## 8. What each verdict changes

- **VALIDATED**: the entry's `use` says which setup and how much wider; lessons that quote the entry are rewritten.
- **NULL**: the entry stays null, with the right series and counts; "drawn on 31% of sessions" is removed everywhere.
- **UNDERPOWERED**: the entry is demoted from null. Lessons stop saying a drawn facility is followed by a calmer tape
  and stop quoting 667 of 2,123; they say how many real draws there have been and that it is too few to tell.

In every case the lessons, slide decks and classes that quote `funding-stress` are rewritten to the new entry.

## Amendments

### A1 — 2026-12-27 — POST-HOC (results seen)

The as-registered run came back UNDERPOWERED (kept in `analysis/output/funding-stress-rerun/results_as_registered.json`).
The bug audit then found three faults in the mechanics, none of which changed the verdict on any of 80 seeds:

1. `fetchD1` returns weekend-dated stub bars (361 on EUR/USD, 370 on USD/JPY, 45 on SPX500, mostly 2009-13) and the
   script did not drop them. Fix: bars dated Saturday or Sunday are dropped.
2. About a third of the control pool was pre-2014, the stub era. A placebo of random SOFR-era days read −0.118 ATR on
   EUR/USD against that pool, the size of the pass bar. Fix: control days come from 2018-04-02 on.
3. Each cell used one random control day, so point values moved with the seed (sd 0.16 to 0.27 across seeds). Fix:
   the control for a setup is the mean of every matched day.

The verdict rule, pass bar, floor, threshold, de-clustering and sample are unchanged. Being post-hoc, the corrected
run can describe or demote only: it cannot turn the result into VALIDATED or NULL.

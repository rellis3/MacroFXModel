# LINE_SYSTEM_DYNAMIC_VWAP: pre-registration

| | |
|---|---|
| Slug | `line-system-dynamic-vwap` |
| Date | 2026-11-30 |
| Seed | 20261130 |
| Owner go | 2026-11-30 ("go", after the run brief) |
| Scripts | `scripts/line-system-dynamic-vwap/` (reuses `scripts/line-system-tick-3mkt/run.py`) |
| Outputs | `analysis/output/line-system-dynamic-vwap/` |
| Verdict ceiling | UNDERPOWERED |

## Question

Does a moving VWAP target (Ken #555's "Moving VWAP" exits) beat the frozen one on Jordan's 8-line system with honest
tick fills, on GC, NQ and 6E?

## A fault found while writing this (recorded before any run)

The session VWAP array read at minute j includes minute j's own bar (its high/low/close and volume). The frozen target
is set at the fill from VWAP[j], so it uses a little of the fill minute's future. Every target in this family so far
(gold-line-system-base/-jordan, gold-line-tick-check, gold-line-poke-size, line-system-tick-3mkt) has it. Expected
effect: small (one minute out of hours of volume). This study measures it.

## Arms (per instrument)

- **base (fixed frozen):** the line-system-tick-3mkt base system, except VWAP at minute j = the VWAP of the completed
  minutes before j. Target VWAP ± 0.5σ_v set at the fill and frozen.
- **dyn (moving):** same, but every tick the target is the current completed-minute VWAP ± 0.5σ_v. It is live only
  while it sits on the profit side of the entry; otherwise there is no target that moment (the stop and the 22:00 exit
  still apply).
- GC also shows the 3-month-stop version of base (descriptive).
- Comparison (no new run): line-system-tick-3mkt base = the old frozen target with the fault. The gap base − old is the
  size of the fault.

Everything else is frozen as line-system-tick-3mkt: lines, entry, tick paths, stops (GC 2m, NQ 2m, 6E 1m), costs,
session, IS 2021–22, OOS 2023 → 2026-08-21, lockbox untouched, coverage loop, 20 fake-line runs.

## Gates (per cell, 6 cells)

G1 OOS mean > 0 with 90% day-block CI lower bound > 0; G2 OOS total without the best 1% > 0; G3 OOS mean above the
fake-line p95; G4 IS mean ≥ 0. dyn also needs G5: OOS dyn − base CI lower bound > 0. All pass → UNDERPOWERED; any fail
→ NULL; fewer than 100 OOS trades → UNDERPOWERED.

## Amendments

- **A1 (PRE-RESULTS, 2026-11-30): the "fill-minute fault" does not exist; no extra lag.** Checked before the run
  started: `sessions()` in `scripts/gold-line-target-stop/run.py` already builds `vb = np.r_[np.nan, run_[:-1]]`, so
  VB[j] is the VWAP of the completed minutes before j. The extra one-minute lag in the first script would have used
  VWAP through j−2. Removed. Consequences: base here is the line-system-tick-3mkt base exactly, so it must reproduce
  those numbers (a check, not a result); the "fault size" comparison is dropped. dyn vs base and the gates are unchanged.
- **A2 (PRE-RESULTS, 2026-12-01): two more arms, owner's request ("track vwap as a tp and shift the tp to match vwap as
  the day progresses").** vwap_fix = target VWAP itself, set at the fill and frozen; vwap_dyn = target the current
  VWAP every tick, live only on the profit side (as dyn). Read: vwap_dyn vs vwap_fix (day-block CI of the difference)
  and each against base. Same gates per cell; 12 cells now (4 arms × 3 markets). No result had been seen for any
  arm when this was added (gold and NQ runs start after this push; EUR/USD after its tick download).

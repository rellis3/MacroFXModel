# LINE_FILL_PATH: pre-registration

| | |
|---|---|
| Slug | `line-fill-path` |
| Date | 2026-12-01 |
| Seed | 20261201 (bootstrap); engine seed 20261130 as line-system-tick-3mkt (same fake-line shuffles) |
| Owner go | 2026-12-01 ("yes try that then", after the brief: after a fill, does price head toward VWAP more at real lines than fake ones, and how far before the stop) |
| Scripts | `scripts/line-fill-path/run.py` (trades), `scripts/line-fill-path/analyze.py` (paths, gates) |
| Outputs | `analysis/output/line-fill-path/` |
| Verdict ceiling | VALIDATED |

## Question

Jordan's system (his 8 lines on our shadow calc, his entry, his rolling-MAE stop, **his target: the VWAP line**) is
about flat after costs on tick fills. Is that because the lines give no turning signal, or because a real signal is
lost between entry and target? After each fill: does price head toward VWAP more often at the real lines than at
fake lines, and how far does it get before the stop?

## Design

- Trades: the line-system-tick-3mkt engine with tick fills, target = VWAP (completed minutes) frozen at the fill, each
  market's own stop window (GC 2m, NQ 2m, 6E 1m), costs as before; GC / NQ / 6E; IS 2021–22, OOS 2023 → 2026-08-21.
  20 same-year shuffled-line runs (fake lines), every trade kept.
- Path after the fill from the futures minute bars, starting the minute after the fill (nothing inside the fill
  minute assumed): progress = furthest move toward the target before the exit ÷ entry-to-target distance;
  reach 25 / 50 / 75 / 100%; target %, stop %, VWAP touched by 22:00 ignoring the stop; median MFE and MAE in R.

## Gates (per market)

G1 OOS share reaching 50% of the way to VWAP above the fake-line p95; G2 OOS target-hit % above the fake p95;
G3 OOS median MFE (R) above the fake p95; G4 IS: real above the fake mean on both reach-50% and target %.
All four → that market passes. VALIDATED (the real lines carry a turning signal toward VWAP beyond the entry
mechanism): ≥ 2 of 3 markets pass; 1 → CONTEXT; 0 → NULL. Day-block (63) 90% CIs reported.

## What a result changes

Pass → the signal exists and the losses come after the fill (stop or target management, costs): work there next.
Fail → the lines don't tell a turn from a run-through at the moment of entry; a turning filter is needed first.
The results go on line-system-backtest.html ("After the fill").

## Amendments

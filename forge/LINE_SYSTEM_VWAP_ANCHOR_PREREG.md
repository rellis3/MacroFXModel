# LINE_SYSTEM_VWAP_ANCHOR: pre-registration

| | |
|---|---|
| Slug | `line-system-vwap-anchor` |
| Date | 2026-12-01 |
| Seed | 20261130 (same engine and seed as line-system-dynamic-vwap, so trades pair day by day) |
| Owner go | 2026-12-01 ("ok do that", after the VWAP reset explanation) |
| Scripts | `scripts/line-system-vwap-anchor/run.py` (reuses line-system-dynamic-vwap and line-system-tick-3mkt) |
| Outputs | `analysis/output/line-system-vwap-anchor/<anchor>/` |
| Verdict ceiling | UNDERPOWERED |

## Question

Does resetting the session VWAP at the CME Globex open (18:00 New York, normally 23:00 London; the NinjaTrader /
TradingView futures default) instead of 00:00 London change Jordan's 8-line system with tick fills, on GC, NQ and 6E?
Jordan did not give an anchor; this is the most likely futures default.

## Arms (per instrument), all with the Globex-reset VWAP

- base: target VWAP ± 0.5σ_v frozen at the fill; vwap_fix: VWAP frozen at the fill; vwap_dyn: current VWAP each
  tick (profit side only). σ_v = median of the previous 20 sessions' RMS(hlc3 − VWAP), with the same VWAP.
- VWAP at a minute = completed minutes only, since the reset. Session, lines, entry, stops, costs, tick paths, IS
  2021–22 / OOS 2023 → 2026-08-21, coverage loop, 20 fake-line runs: all as line-system-dynamic-vwap.
- Comparison: the same arm with the 00:00 London reset = line-system-dynamic-vwap results (same seed and days).

## Checks before the run (done, data only, no outcomes)

- Positive control: the script's 'london' mode reproduces the existing VWAP and σ_v exactly (max diff 0) on all 3.
- Size of the change: |Globex − London VWAP| in σ_v, median 0.03 (GC) / 0.04 (NQ) / 0.02 (6E), p90 0.11–0.18.
  Small: the 23:00–00:00 hour carries little volume.

## Gates (per cell, 9 cells)

G1 OOS mean CI lower > 0; G2 OOS without the best 1% > 0; G3 above the fake-line p95; G4 IS ≥ 0. Anchor effect:
day-block (63) bootstrap CI of OOS (globex − london) per arm, reported; an anchor is preferred only if that CI is
above 0 on at least 2 of 3 markets. All gates pass → UNDERPOWERED; any fail → NULL; < 100 OOS trades → UNDERPOWERED.

## Amendments

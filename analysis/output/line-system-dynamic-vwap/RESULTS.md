# line-system-dynamic-vwap: results

Prereg: `forge/LINE_SYSTEM_DYNAMIC_VWAP_PREREG.md` (amendments A1 and A2). Seed 20261130. Script
`scripts/line-system-dynamic-vwap/run.py`. Per-market output `results_<SYM>.json`, `trades_<SYM>_<arm>.parquet`. Same
system and tick fills as line-system-tick-3mkt; only the target changes. VWAP resets at 00:00 London and uses completed
minutes only.

**Verdict: NULL on all 12 cells.** No target turns the system positive. Jordan's plain VWAP line, fixed or moving,
does no better than the ± 0.5σ band.

## OOS avg R per trade (90% day-block CI); difference vs base

| Target | Gold | Nasdaq | EUR/USD |
|---|---|---|---|
| base: VWAP ± 0.5σ, fixed at the fill | +0.140 [−0.003, +0.255] | +0.033 [−0.16, +0.22] | −0.239 [−0.34, −0.11] |
| dyn: VWAP ± 0.5σ, moving | +0.090; vs base [−0.082, −0.009] | +0.031 | −0.215 |
| vwap_fix: VWAP line, fixed at the fill (Jordan) | +0.121 [−0.04, +0.24]; vs base [−0.061, +0.017] | +0.050 [−0.18, +0.24] | −0.237 [−0.35, −0.11] |
| vwap_dyn: VWAP line, moving | +0.139 [−0.03, +0.27]; vs base [−0.039, +0.021] | +0.026 [−0.19, +0.20] | −0.256 [−0.37, −0.12] |

OOS n: gold 819, Nasdaq about 739, EUR/USD about 745. In sample, gold is between +0.003 and +0.051 and Nasdaq and
EUR/USD are negative on every arm. G1 (CI lower > 0) and G2 (without the best 1% > 0) fail in every cell.

Gold's moving ± 0.5σ band is significantly worse than the fixed one (−0.08 to −0.01R): letting the target drift
gives back trades that were nearly there. With the plain VWAP line, moving vs fixed makes no difference.

## What this changes

Nothing in the system. Jordan's own target (the VWAP line) is shown on the page next to the ± 0.5σ variant.

# line-system-tick-3mkt: results

Prereg: `forge/LINE_SYSTEM_TICK_3MKT_PREREG.md`. Seed 20261130. Scripts `scripts/line-system-tick-3mkt/`. Per-market
output `results_<SYM>.json`, `log_<SYM>.txt`. Jordan's 8 lines, his entry, rolling-MAE stop, target VWAP ± 0.5σ (base),
fills on the tick path. 2021–22 in sample (IS), 2023 → 2026-08-21 out of sample (OOS). Lockbox untouched.

**Verdict: NULL on the 9 cells with ≥ 100 OOS trades. UNDERPOWERED on EUR/USD +B and +B+P (25 OOS trades each).**

## Avg R per trade, net of costs

| Market / arm | IS | OOS (90% day-block CI) | OOS n | OOS total w/o best 1% | Fake-line p95 | vs base (CI) |
|---|---|---|---|---|---|---|
| Gold base | +0.008 | +0.140 [−0.003, +0.255] | 819 | −49R | −0.25 | |
| Gold +B (bias) | +0.510 | +0.005 [−0.19, +0.29] | 199 | −21R | −0.09 | [−0.28, +0.12] |
| Gold +P (POC target) | +0.018 | +0.119 [−0.06, +0.25] | 817 | −103R | −0.27 | [−0.10, +0.04] |
| Gold +B+P | +0.595 | +0.010 [−0.24, +0.42] | 199 | −34R | −0.09 | [−0.34, +0.24] |
| Gold base, 3-month stop (descriptive) | −0.150 | +0.082 [−0.07, +0.19] | 815 | −66R | | |
| Nasdaq base | −0.282 | +0.033 [−0.16, +0.22] | 739 | −105R | −0.38 | |
| Nasdaq +B | −0.146 | +0.062 [−0.30, +0.35] | 176 | −14R | −0.23 | [−0.27, +0.27] |
| Nasdaq +P | −0.221 | +0.013 [−0.25, +0.24] | 733 | −156R | −0.28 | [−0.13, +0.08] |
| Nasdaq +B+P | −0.028 | +0.002 [−0.35, +0.29] | 175 | −30R | −0.16 | [−0.34, +0.24] |
| EUR/USD base | −0.145 | −0.239 [−0.34, −0.11] | 747 | −262R | −0.31 | |
| EUR/USD +B | +0.116 | −0.548 [−1.14, +0.24] | 25 | −20R | −0.49 | UNDERPOWERED |
| EUR/USD +P | −0.151 | −0.233 [−0.35, −0.07] | 741 | −282R | −0.32 | [−0.07, +0.09] |
| EUR/USD +B+P | −0.011 | −0.564 [−1.03, +0.10] | 25 | −19R | −0.25 | UNDERPOWERED |

Every cell fails G1 (CI lower > 0) and G2 (total without the best 1% > 0). The real lines beat the fake-line p95 on gold
and Nasdaq (G3), but G1 and G2 still fail.

## Why it is flat

- Gross edge before costs: gold +0.26R, Nasdaq +0.08R, EUR/USD +0.02R a trade. Costs take about half of gold's edge,
  most of Nasdaq's and all of EUR/USD's.
- What profit is left sits in a few trades: without the best 1%, every cell is negative.
- Nasdaq longs +0.19R, shorts −0.13R. Gold longs +0.19R, shorts +0.09R.

## What this changes

The system is not ready to trade on any of the three markets. The backtest page shows all three with their own stop
window. Follow-ups: target variants (line-system-dynamic-vwap), VWAP reset (line-system-vwap-anchor) and the path after
the fill (line-fill-path).

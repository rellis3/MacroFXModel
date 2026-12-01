# line-system-vwap-anchor: results

Prereg: `forge/LINE_SYSTEM_VWAP_ANCHOR_PREREG.md`. Seed 20261130. Script `scripts/line-system-vwap-anchor/run.py`.
Outputs: `globex/results_<SYM>.json`, `globex/trades_<SYM>_<arm>.parquet`, `anchor_diff.json`. GC / NQ / 6E futures
with tick fills, 2021–22 in sample (IS), 2023 → 2026-08-21 out of sample (OOS). Holdout untouched.

**Verdict: NULL on all 9 cells. Resetting VWAP at the futures open makes no difference.**

## OOS avg R per trade (90% day-block CI), Globex reset vs midnight London reset

| Target | Gold midnight | Gold Globex | Nasdaq midnight | Nasdaq Globex | EUR/USD midnight | EUR/USD Globex |
|---|---|---|---|---|---|---|
| VWAP ± 0.5σ, fixed | +0.140 | +0.133 [−0.01, +0.24] | +0.033 | +0.023 [−0.17, +0.21] | −0.239 | −0.240 [−0.34, −0.12] |
| VWAP line, fixed at fill | +0.121 | +0.111 [−0.05, +0.23] | +0.050 | +0.038 [−0.19, +0.21] | −0.237 | −0.240 [−0.34, −0.12] |
| VWAP line, moving | +0.139 | +0.148 [−0.02, +0.27] | +0.026 | +0.017 [−0.20, +0.18] | −0.256 | −0.254 [−0.37, −0.12] |

In sample, gold is +0.01 to +0.05, Nasdaq −0.26 to −0.32 and EUR/USD −0.15 to −0.18. G1 (OOS CI above 0) fails in every
cell, so every cell is NULL.

## Anchor effect: Globex minus London, OOS avg R (paired days, 90% CI)

| Target | Gold | Nasdaq | EUR/USD |
|---|---|---|---|
| VWAP ± 0.5σ, fixed | −0.007 [−0.045, +0.024] | −0.010 [−0.018, +0.002] | −0.002 [−0.016, +0.007] |
| VWAP line, fixed | −0.010 [−0.029, +0.007] | −0.013 [−0.026, +0.004] | −0.003 [−0.010, +0.009] |
| VWAP line, moving | +0.009 [+0.001, +0.016] | −0.009 [−0.016, +0.004] | +0.002 [−0.010, +0.009] |

Only gold with the moving VWAP is above 0, by 0.009R. The prereg prefers an anchor only if it is above 0 on 2 of 3
markets, so neither anchor is preferred. That fits the check before the run: the two VWAPs are a median 0.02–0.04 σ
apart, because the 23:00–00:00 hour has little volume.

## What this changes

Nothing. The page and every other study keep the 00:00 London reset. The reset hour is not why the system is flat.

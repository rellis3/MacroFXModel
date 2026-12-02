# line-system-target-stop-pick: results

Prereg: `forge/LINE_SYSTEM_TARGET_STOP_PICK_PREREG.md` (amendment A1, pre-results). Seed 20261201, fake-line seed
20261131. Script `scripts/line-system-target-stop-pick/run.py`. Per-market output `results_<SYM>.json`, `log_<SYM>.txt`.
The system and tick fills are the same as in line-system-tick-3mkt. Only the target and the stop change. Each market
picks one of 10 target/stop pairs using 2021–22 only, and that pair is then scored on 2023 → 2026-08-21.

**Verdict: NULL on all 3 markets.** Letting each market choose its own target and stop does not rescue the system.

## The pick, per market (OOS avg R per trade, 90% day-block CI)

| | Gold | Nasdaq | EUR/USD |
|---|---|---|---|
| Pair picked on 2021–22 | R-T1 (Jordan's own) | R-T5 (halfway to VWAP) | X-T4 (σ stop, rolling-MFE target) |
| 2021–22 avg R of the pick | +0.050 | −0.118 | −0.037 |
| 2023–26 avg R | +0.121 [−0.039, +0.241] | +0.039 [−0.121, +0.204] | −0.135 [−0.209, −0.047] |
| OOS trades | 819 | 764 | 781 |
| Without the best 1% | −76R | −79R | −118R |
| Halves 2023–24 / 2025–26 | +0.068 / +0.181 | −0.116 / +0.299 | −0.192 / −0.047 |
| Fake-line picks: mean / p95 | −0.261 / −0.198 | −0.410 / −0.270 | −0.281 / −0.190 |
| Jordan's R-T1, same run | +0.121 | +0.014 | −0.266 |
| Pick − R-T1 (CI) | same pair | [−0.079, +0.174] | [+0.019, +0.259] |
| Gates G1 / G2 / G3 / G4 / G5 | ✗ / ✗ / ✓ / ✓ / – | ✗ / ✗ / ✓ / ✗ / ✗ | ✗ / ✗ / ✓ / ✗ / ✓ |

G1 is CI lower bound > 0. G2 is the total without the best 1% > 0. G3 is beating the fake-line picks' p95. G4 is both
halves > 0. G5 is beating Jordan's setup (CI lower bound > 0).

Every market passes G3: the picked pair on the real lines beats the same pick made on fake lines. No market passes G1
or G2.

On EUR/USD, the σ-scaled stop with the rolling-MFE target is significantly better than Jordan's setup: it loses
0.13R a trade less (G5 passes). It still loses money in both halves, because costs remain larger than the gross edge
(+0.02R).

## Walk-forward pick (descriptive)

Each year uses the pair that was best on all earlier years.

- **Gold:** R-T1 in 2023, then R-T2. OOS +0.121.
- **Nasdaq:** R-T5 every year. OOS +0.039.
- **EUR/USD:** X-T4, except R-T4 in 2024. OOS −0.176.

## All 10 pairs (2021–22 avg R | 2023–26 avg R, gross before costs)

R is the rolling-MAE stop per line. X is the σ-scaled stop.

The targets are:
- T1: VWAP line
- T2: VWAP ± 0.5σ
- T3: previous-day POC
- T4: rolling MFE
- T5: halfway to VWAP

| Pair | Gold | Nasdaq | EUR/USD |
|---|---|---|---|
| R-T1 | +0.050 \| +0.121 (+0.240) | −0.307 \| +0.014 (+0.065) | −0.177 \| −0.266 (−0.005) |
| R-T2 | +0.008 \| +0.140 (+0.258) | −0.309 \| −0.003 (+0.049) | −0.171 \| −0.267 (−0.009) |
| R-T3 | +0.018 \| +0.119 (+0.239) | −0.250 \| −0.022 (+0.029) | −0.178 \| −0.262 (+0.002) |
| R-T4 | −0.083 \| −0.074 (+0.037) | −0.118 \| −0.035 (+0.013) | −0.079 \| −0.211 (+0.036) |
| R-T5 | −0.004 \| +0.019 (+0.133) | −0.118 \| +0.039 (+0.089) | −0.092 \| −0.222 (+0.027) |
| X-T1 | −0.234 \| −0.012 (+0.066) | −0.311 \| −0.157 (−0.115) | −0.138 \| −0.198 (−0.029) |
| X-T2 | −0.270 \| +0.022 (+0.098) | −0.286 \| −0.179 (−0.137) | −0.140 \| −0.184 (−0.018) |
| X-T3 | −0.173 \| −0.019 (+0.059) | −0.228 \| −0.165 (−0.122) | −0.143 \| −0.203 (−0.031) |
| X-T4 | −0.156 \| −0.060 (+0.012) | −0.124 \| −0.067 (−0.028) | −0.037 \| −0.135 (+0.020) |
| X-T5 | −0.186 \| −0.004 (+0.070) | −0.161 \| −0.119 (−0.078) | −0.099 \| −0.125 (+0.034) |

Closer targets (T4, T5) raise the share of trades that hit the target from about 10% to about 30–38%. The share that
stop out falls from about 70–80% to about 56–65%. But the wins get smaller by about as much, so avg R barely moves. On
gold, every closer target is worse than the VWAP line. The σ-scaled stop is worse than the rolling-MAE stop on gold and
Nasdaq and better on EUR/USD.

## Notes

- **Positive control.** Gold R-T1 and R-T2 reproduce line-system-dynamic-vwap trade for trade (n 819). This run
  downloaded more tick hours for the σ-scaled arm, which moved about 20 fills on Nasdaq and EUR/USD. As a result,
  Nasdaq R-T1 is +0.014 here against +0.050 before, and EUR/USD is −0.266 against −0.237. Both are well inside the CI.
- **Tick coverage.** Gold and EUR/USD have about 100% of trade minutes on ticks. Nasdaq has 82–93%, depending on the
  pair, and the rest of its minutes use the futures-minute path.
- **Costs** are as in line-system-tick-3mkt: GC 0.1/0.1/0.12 pts, NQ 0.25 pts, 6E 0.00005.

## What this changes

Nothing in the system. On gold, Jordan's own setup is still the pick. Changing the target or the stop does not fix
Nasdaq or EUR/USD. On EUR/USD, a wider σ stop with a closer target cuts the loss by about half, but costs still take
all of the gross edge. The target and the stop are not what holds the system back on these two markets.

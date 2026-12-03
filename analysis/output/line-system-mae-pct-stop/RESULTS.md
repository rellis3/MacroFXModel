# line-system-mae-pct-stop: results

Prereg: `forge/LINE_SYSTEM_MAE_PCT_STOP_PREREG.md`. Script: `scripts/line-system-mae-pct-stop/run.py`. Seed 20261202
(bootstrap), fake-line shuffles 20261131. Run 2026-12-02/03. OOS = 2023 → 2026-08-21, IS = 2021–22 (not a gate).
All numbers in R; net = after costs (as line-system-target-stop-pick), gross = before costs.

## Verdict: NULL on all 3 markets (P75 and P90)

A wider stop (rolling 75th or 90th percentile of each line's MAE, instead of the median) does not make Jordan's system
pay on GC, NQ or 6E. On GC and NQ it does worse than the median stop. On 6E it loses less than the median stop (G5
passes), but it still loses.

| Market | Arm | Stop (ticks, median) | Stopped out | OOS net R [90% CI] | OOS gross R | n | Fake mean / p95 | vs P50 [CI] | Gates G1–G5 | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| GC | P50 (control) | 36 | 71% | **+0.121** [−0.033, +0.236] | +0.240 | 819 | −0.329 / −0.257 | – | – | – |
| GC | P75 | 59 | 62% | +0.076 [−0.058, +0.206] | +0.151 | 786 | −0.221 / −0.154 | [−0.14, +0.07] | ✗ ✗ ✓ ✓ ✗ | NULL |
| GC | P90 | 83 | 54% | +0.058 [−0.066, +0.184] | +0.113 | 751 | −0.178 / −0.114 | [−0.16, +0.06] | ✗ ✗ ✓ ✓ ✗ | NULL |
| GC | JF 75t (descriptive) | 75 | 60% | −0.083 [−0.217, +0.002] | −0.042 | 763 | −0.208 / −0.128 | [−0.34, −0.07] | – | – |
| NQ | P50 (control) | 75 | 79% | −0.000 [−0.218, +0.179] | +0.051 | 770 | −0.400 / −0.254 | – | – | – |
| NQ | P75 | 127 | 72% | −0.134 [−0.286, +0.012] | −0.104 | 747 | −0.239 / −0.168 | [−0.21, −0.03] | ✗ ✗ ✓ ✗ ✗ | NULL |
| NQ | P90 | 190 | 63% | −0.113 [−0.221, +0.011] | −0.092 | 719 | −0.178 / −0.130 | [−0.22, +0.03] | ✗ ✗ ✓ ✗ ✗ | NULL |
| NQ | JF 150t (descriptive) | 150 | 67% | −0.047 [−0.199, +0.078] | −0.028 | 762 | −0.217 / −0.172 | [−0.14, +0.06] | – | – |
| 6E | P50 (control) | 13 | 73% | −0.275 [−0.383, −0.154] | −0.014 | 768 | −0.372 / −0.313 | – | – | – |
| 6E | P75 | 19 | 65% | −0.171 [−0.262, −0.059] | +0.027 | 759 | −0.266 / −0.194 | [+0.03, +0.18] | ✗ ✗ ✓ ✗ ✓ | NULL |
| 6E | P90 | 23 | 60% | −0.130 [−0.231, −0.031] | +0.042 | 735 | −0.211 / −0.128 | [+0.04, +0.22] | ✗ ✗ ✗ ✗ ✓ | NULL |
| 6E | JF 24t (descriptive) | 24 | 58% | −0.115 [−0.184, −0.055] | +0.003 | 748 | −0.166 / −0.112 | [+0.05, +0.25] | – | – |

Gates: G1 CI lower > 0; G2 OOS total without the best 1% > 0; G3 above fake p95 (same arm); G4 both OOS halves > 0;
G5 paired diff vs P50, CI lower > 0. No G1 passes, so BH over the 6 G1 p-values changes nothing.

6E with commission at 0.4 tick instead of 1 tick (descriptive): P50 −0.223, P75 −0.131, P90 −0.096, JF −0.091. Still
negative on every arm.

OOS halves (2023–24 / 2025–26): GC P75 +0.088/+0.062, P90 +0.068/+0.046; NQ P75 −0.221/+0.011, P90 −0.191/+0.013;
6E P75 −0.141/−0.216, P90 −0.060/−0.235.

## What it means

- **Stop size is not the gap between our build and Jordan's.** On gold and Nasdaq the median stop is the best of the
  four. A wider stop cuts fewer trades, but each R gets bigger, so average R falls, before costs as well as after.
  Jordan's own fixed stops (GC 75, NQ 150 ticks) do no better than the median stop on our build.
- **On 6E a wider stop helps**, because the fixed cost is a smaller share of a wider stop (0.26R → ~0.13R). Gross R
  stays at about 0, so there is no edge left for the wider stop to keep.
- **The lines themselves are not the problem on GC and NQ.** Real lines beat every fake-line run's p95 on every arm (G3),
  by 0.3–0.45R on the median stop. On 6E the margin is small (P50 −0.275 vs fake p95 −0.313) and P90 fails G3. EUR/USD
  is the market where the forecast lines carry least.
- What is left: costs (GC net is half its gross), dependence on a few big winners (G2 fails everywhere), and the parts
  of Jordan's finished system we haven't seen, with his before-costs yardstick.

## Notes

- Control: the q = 0.5 builder equals `rolling_stops` on every session and line; P50 reproduced line-system-target-stop-pick
  R-T1 trade for trade before the extra tick fetches. NQ P50 OOS moves from +0.014 (R-T1) to −0.000 because the wider
  arms fetched more NQ tick hours (NQ tick coverage 85%; the rest falls back to M1). GC and 6E coverage ≥ 99.5%.
- Verdict ceiling UNDERPOWERED; nothing reached it.

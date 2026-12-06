# macro-input-horizon-map — results

Prereg: `forge/MACRO_INPUT_HORIZON_MAP_PREREG.md` (committed in `c8371601`, 2026-12-06). Run 2026-12-06, seed 20261206, B = 2000, 500 placebo draws.
Branch `ccr-3797e99a-x2xnyh`. Ledger ids: `macro-input-horizon-map` (grid), `macro-input-horizon-map-F5` (the one CONTEXT cell).

## Verdict: UNDERPOWERED (grid), with one CONTEXT cell

- **No cell passes Holm.** 30 cells: 5 inputs × 6 horizons, thresholds fitted on 2016-22 and scored once on 2023-01 → 2026-08-21.
- 27 cells are UNDERPOWERED, meaning they could not have shown a 0.05 edge.
- 2 cells are NULL: the slow side (S63) and the carry level (L), both at 1 day.
- **One cell passes all five registered gates but fails Holm:** the 5-day 2y yield-gap change, at its extremes (|z| >= 1.5), held 3 days. It earns +0.131 per trade net [+0.016, +0.247]. Its p is 0.011, against a Holm threshold of 0.0017. So it is CONTEXT.

## Scored cells (OOS, net per trade in sigma*sqrt(h))
| Cell | Calls | Net | 95% CI | MDE | Bar | p | IS net | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| F1 h1 (q 1.5) | 1357 | -0.010 | [-0.088, +0.065] | 0.109 | 0.05 | 0.600 | +0.015 | 2/5 | UNDERPOWERED |
| F1 h2 (q 1.0) | 3298 | +0.009 | [-0.047, +0.068] | 0.082 | 0.05 | 0.400 | -0.000 | 1/5 | UNDERPOWERED |
| F1 h3 (q 1.0) | 3295 | +0.022 | [-0.033, +0.074] | 0.077 | 0.05 | 0.221 | -0.003 | 2/5 | UNDERPOWERED |
| F1 h5 (q 1.5) | 1357 | +0.021 | [-0.051, +0.092] | 0.102 | 0.05 | 0.287 | +0.017 | 2/5 | UNDERPOWERED |
| F1 h10 (q 1.5) | 1354 | +0.004 | [-0.063, +0.075] | 0.099 | 0.05 | 0.464 | +0.013 | 2/5 | UNDERPOWERED |
| F1 h20 (q 1.5) | 1321 | -0.036 | [-0.133, +0.072] | 0.147 | 0.05 | 0.772 | +0.019 | 2/5 | UNDERPOWERED |
| F5 h1 (q 1.5) | 1350 | +0.058 | [-0.039, +0.151] | 0.136 | 0.05 | 0.120 | -0.012 | 3/5 | UNDERPOWERED |
| F5 h2 (q 1.5) | 1350 | +0.107 | [-0.008, +0.219] | 0.162 | 0.05 | 0.032 | +0.020 | 4/5 | UNDERPOWERED |
| F5 h3 (q 1.5) | 1348 | +0.131 | [+0.016, +0.247] | 0.165 | 0.05 | 0.011 | +0.016 | 5/5 | CONTEXT |
| F5 h5 (q 1.5) | 1346 | +0.096 | [-0.021, +0.209] | 0.164 | 0.05 | 0.044 | +0.062 | 4/5 | UNDERPOWERED |
| F5 h10 (q 1.5) | 1329 | -0.013 | [-0.105, +0.078] | 0.131 | 0.05 | 0.597 | +0.018 | 2/5 | UNDERPOWERED |
| F5 h20 (q 1.5) | 1305 | -0.036 | [-0.146, +0.069] | 0.154 | 0.05 | 0.749 | +0.021 | 2/5 | UNDERPOWERED |
| S63 h1 (q 0.5) | 9127 | -0.028 | [-0.060, +0.003] | 0.045 | 0.05 | 0.958 | -0.018 | 1/5 | NULL |
| S63 h2 (q 0.5) | 9120 | -0.018 | [-0.056, +0.021] | 0.055 | 0.05 | 0.817 | -0.012 | 1/5 | UNDERPOWERED |
| S63 h3 (q 0.5) | 9113 | -0.020 | [-0.068, +0.027] | 0.068 | 0.05 | 0.798 | -0.010 | 1/5 | UNDERPOWERED |
| S63 h5 (q 1.5) | 2511 | -0.039 | [-0.140, +0.064] | 0.146 | 0.05 | 0.775 | -0.001 | 1/5 | UNDERPOWERED |
| S63 h10 (q 1.5) | 2505 | -0.040 | [-0.175, +0.100] | 0.196 | 0.05 | 0.720 | +0.007 | 2/5 | UNDERPOWERED |
| S63 h20 (q 1.5) | 2478 | -0.047 | [-0.196, +0.106] | 0.216 | 0.05 | 0.718 | +0.021 | 2/5 | UNDERPOWERED |
| L h1 (q 0.5) | 13397 | -0.010 | [-0.042, +0.019] | 0.044 | 0.05 | 0.735 | -0.024 | 2/5 | NULL |
| L h2 (q 0.5) | 13382 | +0.006 | [-0.036, +0.047] | 0.059 | 0.05 | 0.357 | -0.013 | 2/5 | UNDERPOWERED |
| L h3 (q 1.0) | 12473 | +0.018 | [-0.036, +0.068] | 0.074 | 0.05 | 0.259 | -0.006 | 2/5 | UNDERPOWERED |
| L h5 (q 0.5) | 13337 | +0.028 | [-0.041, +0.089] | 0.093 | 0.05 | 0.190 | +0.002 | 3/5 | UNDERPOWERED |
| L h10 (q 1.0) | 12382 | +0.048 | [-0.046, +0.142] | 0.134 | 0.05 | 0.158 | +0.015 | 3/5 | UNDERPOWERED |
| L h20 (q 1.0) | 12265 | +0.072 | [-0.069, +0.197] | 0.190 | 0.05 | 0.141 | +0.032 | 4/5 | UNDERPOWERED |
| U h1 (q 1.5) | 1159 | +0.014 | [-0.079, +0.101] | 0.129 | 0.05 | 0.381 | +0.048 | 2/5 | UNDERPOWERED |
| U h2 (q 1.5) | 1159 | +0.015 | [-0.104, +0.120] | 0.160 | 0.05 | 0.388 | +0.047 | 2/5 | UNDERPOWERED |
| U h3 (q 1.5) | 1159 | +0.073 | [-0.027, +0.170] | 0.140 | 0.05 | 0.081 | +0.011 | 4/5 | UNDERPOWERED |
| U h5 (q 1.5) | 1159 | +0.023 | [-0.065, +0.121] | 0.132 | 0.05 | 0.325 | +0.064 | 2/5 | UNDERPOWERED |
| U h10 (q 1.5) | 1159 | -0.027 | [-0.107, +0.051] | 0.113 | 0.05 | 0.716 | +0.066 | 2/5 | UNDERPOWERED |
| U h20 (q 1.5) | 1159 | +0.004 | [-0.087, +0.095] | 0.130 | 0.05 | 0.493 | +0.046 | 2/5 | UNDERPOWERED |

Price momentum (benchmark, net OOS/IS) lost at every horizon: h1 −0.051/−0.029, h5 −0.068/−0.024, h20 −0.075/−0.034. So 2016-26 FX was mean-reverting over 1-20 days, and gate 4 (beat momentum) was easy to pass.

## Controls
- **Placebo:** the random-sign means sit near 0 in every cell, so the design is not biased.
- **F5 extremes concentration (descriptive):**
  - **h3:** net +0.131, and +0.117 without the top 1% of days. By year: 2023 +0.27, 2024 +0.03, 2025 +0.14, 2026 +0.09.
  - **By pair:** USD and JPY pairs carry it (USDJPY +0.24, USDCAD +0.19, EURUSD +0.16). CAD crosses lose (EURCAD and GBPCAD −0.26).
  - **h2 and h5:** 2024 was about 0 or negative.
- **Hit rate:** about 50% even in the best cell. The edge comes from bigger winners, not more frequent ones.

## Deviations from the prereg
- **Verdict mapping:** CONTEXT was given to a cell with IS > 0, OOS > 0 and a CI above 0 that fails Holm or the bar. That reads §8's "below the bar" literally. No gate was changed.
- **The shared panel** (`run.mjs`) gained the F5, L and sigma fields. The backfill's results.json is unchanged.

## Descriptive (not part of the verdict)
- **Carry level (L):** improves steadily with horizon, from −0.010 at 1 day to +0.072 at 20 days. The hit rate rises from 52% to 57%. It is still underpowered at 10-20 days.
- **The slow side (S63):** negative at every horizon from 2023 to 2026.
- **Surprises (U), extremes only:** IS +0.05 to +0.065, but OOS about 0 except h3 (+0.073, CI includes 0).

## What this changes
- **Nothing goes live.**
- **The bias engine's slow-side weight (S63 proxy):** has no support at any horizon.
- **The 5-day yield-gap shock (F5 extremes, held 2-5 days):** a candidate for a forward shadow record and its own prereg on bid/ask M1.
- **Carry (L):** a candidate at 10-20 days that needs more data (the laptop's M1 and 2y history back to 2005 would roughly double n).
- **What reopens it:** forward data, or the M1 + longer-history re-run.

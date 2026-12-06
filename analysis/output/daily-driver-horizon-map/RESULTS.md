# daily-driver-horizon-map — RESULTS (run 2026-12-06)

Prereg: `forge/DAILY_DRIVER_HORIZON_MAP_PREREG.md` (committed 74e116e7 before scoring). Seed 20261206. Script:
`scripts/daily-driver-horizon-map/map.py`. Fit 2020-01 → 2022-12; scored once 2023-01-01 → 2026-08-21. Costs in.

## Answer

- **0 of 60 cells pass Holm** (bar p ≤ 0.00083). 59 UNDERPOWERED, 1 CONTEXT, 0 VALIDATED.
- **CONTEXT: VIX 5-day rise (|z| ≥ 1), go with risk-off (long JPY/USD, short AUD/CAD/GBP), hold 5 days.**
  OOS net +0.129 [+0.019, +0.252], p 0.005, all 5 gates, fails Holm. Every OOS year positive (2023 +0.07, 2024 +0.18,
  2025 +0.13, 2026 +0.10); 11 of 14 pairs positive (JPY crosses carry it; EURUSD −0.12). Active on 200 days (21% of
  pair-days). The opposite side −0.156; momentum −0.068. Same cell at 3 days +0.076 (p 0.07).
- **Risk drivers worked in 2020-22 and stopped.** HY, SPX, VIX at 1 day had IS nets +0.11 to +0.18 (COVID/2022), and
  OOS 1-day nets −0.015 to +0.049. A 1-day "credit/equities moved, follow it" trigger is not supported in 2023-26.
- **USD drivers (DXY, real yields, breakevens, net liquidity, SOFR-bill):** nothing. 5 pairs only, so wide CIs. The
  5-day breakeven and net-liquidity cells ran the wrong way OOS (e.g. BE 5d h5 −0.276 [−0.510, −0.008]): IS-picked
  sides flipped.
- **Momentum** lost at every horizon (OOS −0.05 to −0.07), as in the earlier map.
- **Design check:** placebo means all within ±0.006 (mirror OK).

## Data notes

- Credit = HYG/LQD prices (FRED ICE OAS only from 2023-12 here). CL=F −37.6 print of 2020-04-20 is NaN in log and
  drops out. FRED series lagged 2 days, Yahoo closes 1 day, H.4.1 from the Friday after its Wednesday.

## All 60 cells (OOS net per trade in sigma·√h units, after cost)

| Driver | Δ | h | q | side | IS net | OOS net [95% CI] | p | hit | pairs | gates | verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|
| HY | 1d | 1 | 1.5 | cont | +0.109 | +0.049 [-0.029, +0.127] | 0.113 | 0.524 | 14 | 3/5 | UNDERPOWERED |
| HY | 1d | 3 | 1.5 | cont | +0.055 | -0.041 [-0.117, +0.031] | 0.845 | 0.502 | 14 | 2/5 | UNDERPOWERED |
| HY | 1d | 5 | 1.5 | cont | +0.098 | -0.037 [-0.132, +0.091] | 0.742 | 0.490 | 14 | 2/5 | UNDERPOWERED |
| HY | 5d | 1 | 1.5 | cont | +0.140 | -0.005 [-0.106, +0.089] | 0.545 | 0.484 | 14 | 2/5 | UNDERPOWERED |
| HY | 5d | 3 | 1.5 | cont | +0.195 | +0.041 [-0.083, +0.184] | 0.300 | 0.523 | 14 | 2/5 | UNDERPOWERED |
| HY | 5d | 5 | 1.5 | cont | +0.163 | +0.033 [-0.128, +0.229] | 0.395 | 0.535 | 14 | 2/5 | UNDERPOWERED |
| IG | 1d | 1 | 1.5 | cont | +0.045 | -0.088 [-0.279, +0.076] | 0.815 | 0.492 | 14 | 1/5 | UNDERPOWERED |
| IG | 1d | 3 | 1.5 | cont | +0.073 | -0.051 [-0.216, +0.143] | 0.701 | 0.468 | 14 | 2/5 | UNDERPOWERED |
| IG | 1d | 5 | 1.5 | cont | +0.085 | -0.088 [-0.209, +0.050] | 0.885 | 0.460 | 14 | 1/5 | UNDERPOWERED |
| IG | 5d | 1 | 1.5 | cont | +0.020 | -0.080 [-0.184, +0.050] | 0.892 | 0.485 | 14 | 1/5 | UNDERPOWERED |
| IG | 5d | 3 | 1.0 | rev | +0.018 | -0.010 [-0.116, +0.098] | 0.566 | 0.479 | 14 | 2/5 | UNDERPOWERED |
| IG | 5d | 5 | 1.0 | rev | +0.035 | -0.062 [-0.159, +0.032] | 0.895 | 0.455 | 14 | 2/5 | UNDERPOWERED |
| VIX | 1d | 1 | 1.0 | cont | +0.178 | -0.015 [-0.097, +0.058] | 0.636 | 0.499 | 14 | 2/5 | UNDERPOWERED |
| VIX | 1d | 3 | 1.0 | cont | +0.129 | -0.010 [-0.070, +0.054] | 0.641 | 0.498 | 14 | 2/5 | UNDERPOWERED |
| VIX | 1d | 5 | 1.0 | cont | +0.160 | +0.029 [-0.023, +0.089] | 0.141 | 0.511 | 14 | 3/5 | UNDERPOWERED |
| VIX | 5d | 1 | 1.0 | cont | +0.118 | -0.003 [-0.073, +0.063] | 0.513 | 0.505 | 14 | 2/5 | UNDERPOWERED |
| VIX | 5d | 3 | 1.0 | cont | +0.114 | +0.076 [-0.020, +0.185] | 0.067 | 0.515 | 14 | 4/5 | UNDERPOWERED |
| VIX | 5d | 5 | 1.0 | cont | +0.149 | +0.129 [+0.019, +0.252] | 0.005 | 0.540 | 14 | 5/5 | CONTEXT |
| SPX | 1d | 1 | 1.5 | cont | +0.129 | +0.033 [-0.053, +0.112] | 0.230 | 0.521 | 14 | 2/5 | UNDERPOWERED |
| SPX | 1d | 3 | 1.5 | cont | +0.088 | +0.005 [-0.074, +0.076] | 0.452 | 0.513 | 14 | 2/5 | UNDERPOWERED |
| SPX | 1d | 5 | 1.5 | cont | +0.125 | -0.011 [-0.112, +0.079] | 0.596 | 0.489 | 14 | 2/5 | UNDERPOWERED |
| SPX | 5d | 1 | 1.5 | cont | +0.091 | +0.038 [-0.028, +0.106] | 0.129 | 0.502 | 14 | 3/5 | UNDERPOWERED |
| SPX | 5d | 3 | 1.5 | cont | +0.164 | +0.034 [-0.055, +0.131] | 0.244 | 0.503 | 14 | 3/5 | UNDERPOWERED |
| SPX | 5d | 5 | 1.5 | cont | +0.174 | +0.041 [-0.104, +0.181] | 0.290 | 0.513 | 14 | 3/5 | UNDERPOWERED |
| OIL | 1d | 1 | 1.0 | cont | +0.066 | +0.011 [-0.069, +0.095] | 0.397 | 0.506 | 9 | 2/5 | UNDERPOWERED |
| OIL | 1d | 3 | 0.0 | cont | +0.005 | +0.017 [-0.028, +0.059] | 0.214 | 0.517 | 9 | 3/5 | UNDERPOWERED |
| OIL | 1d | 5 | 0.0 | cont | +0.018 | +0.005 [-0.035, +0.045] | 0.404 | 0.513 | 9 | 2/5 | UNDERPOWERED |
| OIL | 5d | 1 | 1.0 | cont | +0.002 | -0.019 [-0.107, +0.062] | 0.660 | 0.498 | 9 | 2/5 | UNDERPOWERED |
| OIL | 5d | 3 | 1.5 | rev | +0.046 | +0.031 [-0.080, +0.132] | 0.287 | 0.500 | 9 | 3/5 | UNDERPOWERED |
| OIL | 5d | 5 | 1.0 | cont | +0.035 | -0.033 [-0.148, +0.087] | 0.714 | 0.492 | 9 | 2/5 | UNDERPOWERED |
| DXY | 1d | 1 | 1.5 | cont | +0.006 | +0.016 [-0.173, +0.216] | 0.422 | 0.503 | 5 | 2/5 | UNDERPOWERED |
| DXY | 1d | 3 | 1.0 | rev | -0.001 | -0.005 [-0.117, +0.096] | 0.538 | 0.519 | 5 | 1/5 | UNDERPOWERED |
| DXY | 1d | 5 | 0.0 | cont | -0.001 | -0.025 [-0.066, +0.017] | 0.879 | 0.499 | 5 | 1/5 | UNDERPOWERED |
| DXY | 5d | 1 | 1.5 | cont | +0.044 | -0.018 [-0.169, +0.131] | 0.590 | 0.513 | 5 | 2/5 | UNDERPOWERED |
| DXY | 5d | 3 | 1.5 | cont | +0.007 | -0.029 [-0.206, +0.172] | 0.637 | 0.494 | 5 | 2/5 | UNDERPOWERED |
| DXY | 5d | 5 | 1.5 | rev | +0.027 | +0.024 [-0.183, +0.221] | 0.417 | 0.473 | 5 | 2/5 | UNDERPOWERED |
| REAL | 1d | 1 | 1.5 | rev | +0.016 | +0.133 [-0.023, +0.273] | 0.046 | 0.533 | 5 | 4/5 | UNDERPOWERED |
| REAL | 1d | 3 | 1.5 | cont | +0.036 | -0.019 [-0.206, +0.193] | 0.584 | 0.476 | 5 | 2/5 | UNDERPOWERED |
| REAL | 1d | 5 | 1.0 | cont | +0.031 | -0.067 [-0.216, +0.078] | 0.814 | 0.490 | 5 | 2/5 | UNDERPOWERED |
| REAL | 5d | 1 | 1.0 | cont | +0.024 | -0.040 [-0.136, +0.054] | 0.781 | 0.475 | 5 | 2/5 | UNDERPOWERED |
| REAL | 5d | 3 | 1.5 | rev | +0.095 | -0.134 [-0.274, +0.009] | 0.966 | 0.488 | 5 | 1/5 | UNDERPOWERED |
| REAL | 5d | 5 | 0.0 | cont | +0.085 | +0.008 [-0.097, +0.103] | 0.442 | 0.527 | 5 | 2/5 | UNDERPOWERED |
| BE | 1d | 1 | 1.5 | rev | +0.128 | +0.092 [-0.029, +0.209] | 0.062 | 0.555 | 5 | 4/5 | UNDERPOWERED |
| BE | 1d | 3 | 1.5 | rev | +0.170 | +0.040 [-0.171, +0.219] | 0.336 | 0.530 | 5 | 2/5 | UNDERPOWERED |
| BE | 1d | 5 | 1.5 | rev | +0.218 | +0.040 [-0.172, +0.295] | 0.398 | 0.484 | 5 | 2/5 | UNDERPOWERED |
| BE | 5d | 1 | 0.0 | rev | +0.005 | -0.061 [-0.118, -0.003] | 0.980 | 0.485 | 5 | 1/5 | UNDERPOWERED |
| BE | 5d | 3 | 1.5 | rev | +0.055 | -0.236 [-0.461, -0.000] | 0.975 | 0.440 | 5 | 1/5 | UNDERPOWERED |
| BE | 5d | 5 | 1.5 | rev | +0.107 | -0.276 [-0.510, -0.008] | 0.977 | 0.413 | 5 | 1/5 | UNDERPOWERED |
| NETLIQ | 1d | 1 | 1.0 | rev | +0.061 | -0.096 [-0.222, +0.041] | 0.912 | 0.473 | 5 | 1/5 | UNDERPOWERED |
| NETLIQ | 1d | 3 | 1.0 | rev | +0.036 | -0.053 [-0.190, +0.093] | 0.769 | 0.470 | 5 | 2/5 | UNDERPOWERED |
| NETLIQ | 1d | 5 | 1.0 | rev | +0.025 | -0.035 [-0.180, +0.113] | 0.671 | 0.472 | 5 | 2/5 | UNDERPOWERED |
| NETLIQ | 5d | 1 | 1.0 | rev | -0.007 | -0.138 [-0.257, -0.023] | 0.992 | 0.450 | 5 | 0/5 | UNDERPOWERED |
| NETLIQ | 5d | 3 | 1.0 | rev | +0.049 | -0.119 [-0.276, +0.051] | 0.914 | 0.464 | 5 | 1/5 | UNDERPOWERED |
| NETLIQ | 5d | 5 | 1.0 | rev | +0.043 | -0.071 [-0.277, +0.173] | 0.767 | 0.474 | 5 | 1/5 | UNDERPOWERED |
| FUND | 1d | 1 | 1.0 | cont | +0.065 | -0.066 [-0.195, +0.059] | 0.842 | 0.508 | 5 | 1/5 | UNDERPOWERED |
| FUND | 1d | 3 | 1.0 | cont | +0.011 | -0.005 [-0.114, +0.107] | 0.518 | 0.489 | 5 | 2/5 | UNDERPOWERED |
| FUND | 1d | 5 | 1.0 | rev | +0.020 | -0.024 [-0.143, +0.079] | 0.652 | 0.490 | 5 | 2/5 | UNDERPOWERED |
| FUND | 5d | 1 | 1.0 | rev | +0.039 | -0.030 [-0.128, +0.065] | 0.735 | 0.478 | 5 | 2/5 | UNDERPOWERED |
| FUND | 5d | 3 | 1.5 | rev | +0.066 | +0.043 [-0.071, +0.155] | 0.218 | 0.525 | 5 | 2/5 | UNDERPOWERED |
| FUND | 5d | 5 | 1.0 | rev | +0.069 | -0.062 [-0.199, +0.076] | 0.814 | 0.496 | 5 | 2/5 | UNDERPOWERED |

## What it changes

- No daily driver becomes a live trigger.
- VIX 5-day rise → risk-off, 5-day hold is a CONTEXT note: a candidate for a longer-history confirm (2005-19) under its own
  prereg, like F5-h3 was. If it confirms, it is a shadow entry filter on the swing bias (risk-off weeks: favour JPY long,
  AUD short).

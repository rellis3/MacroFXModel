# swing-engine-gap-test — RESULTS (run 2026-12-06)

Prereg: `forge/SWING_ENGINE_GAP_TEST_PREREG.md` (committed 35aae5b2 before scoring). Seed 20261206. Script
`scripts/swing-engine-gap-test/map.py`. Fit 2020-01 → 2022-12, scored once 2023-01 → outcome end 2026-08-22. Costs in.
Gaps chosen from `plans/SWING_ENGINE_EVIDENCE_MAP.md`.

## Answer

- **1 VALIDATED, 2 CONTEXT, 46 UNDERPOWERED** of 49 cells.
- **VALIDATED (by the prereg's rules, and only just): VIX up a lot over 20 days (|z| >= 1.5) → take the risk-ON side
  (long AUD/CAD/GBP, short JPY/USD), hold 40 sessions.** OOS net +0.177 [+0.038, +0.335], p 0.0010 against a Holm bar
  of 0.00102; all 5 gates; hit 61%; opposite side −0.186. Placebo mean −0.0001.
  - **Fragile:** active on 103 OOS days (1,442 pair-calls) held 40 days, so only a handful of separate VIX episodes;
    2023 −0.14, 2024 +0.33, 2025 +0.10, 2026 +0.43. USD pairs carry it (USDCAD +0.55, AUDUSD +0.45); USDJPY −0.23.
    p sits at the bootstrap's resolution edge. Per the prereg it gets a 2005-19 confirm before the engine uses it.
- **CONTEXT, same story:** S&P down over 20 days → risk-on side, hold 40 (+0.219 [+0.037, +0.439], p 0.009) and
  hold 10 (+0.139 [+0.006, +0.313], p 0.022). Credit (HY20) and VIX level at 40d point the same way (+0.10, +0.09;
  CIs touch 0).
- **Coherent read:** a risk-off month is followed by risk-on FX over the next 2-8 weeks (reversal). Short-term the
  opposite: the 1-5 day map had VIX 5-day rise → risk-off continuing ~5 days (CONTEXT). VIX 20-day rise traded as
  continuation at 5-10 days lost badly OOS (−0.19, −0.24): the IS picked the wrong side there.
- **Momentum (Engine 2):** 12-month and 12-1 trend: about 0 at every horizon (TSMOM is dead in these pairs since 2016,
  as the trend-system note said). 1-month momentum runs as REVERSAL (+0.04 to +0.13, underpowered). The 20-day
  momentum benchmark lost at every horizon (−0.07).
- **Carry at 40d:** +0.123 [−0.070, +0.295], underpowered.
- **DXY 20-day trend continuation on USD pairs:** +0.13 to +0.24 at 10-40d, CIs cross 0 (5 pairs only).
- **Oil 20-day → CAD:** wrong way OOS (−0.14, −0.19).

## All 49 cells (OOS net per trade, sigma·√h units, after cost)

| Input | h | q | side | IS net | OOS net [95% CI] | p | hit | opposite | gates | verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| MOM21 | 5 | 0.0 | rev | +0.016 | +0.042 [-0.005, +0.089] | 0.0350 | 0.527 | -0.069 | 3/5 | UNDERPOWERED |
| MOM21 | 10 | 0.0 | rev | +0.014 | +0.052 [-0.010, +0.121] | 0.0555 | 0.529 | -0.071 | 4/5 | UNDERPOWERED |
| MOM21 | 20 | 1.0 | rev | +0.026 | +0.109 [-0.062, +0.336] | 0.1275 | 0.551 | -0.122 | 4/5 | UNDERPOWERED |
| MOM21 | 40 | 1.0 | rev | +0.034 | +0.125 [-0.079, +0.364] | 0.1205 | 0.546 | -0.135 | 4/5 | UNDERPOWERED |
| MOM63 | 5 | 1.0 | rev | -0.005 | -0.015 [-0.110, +0.087] | 0.6080 | 0.506 | -0.012 | 1/5 | UNDERPOWERED |
| MOM63 | 10 | 1.0 | rev | +0.009 | -0.010 [-0.159, +0.131] | 0.5680 | 0.516 | -0.009 | 2/5 | UNDERPOWERED |
| MOM63 | 20 | 1.5 | rev | +0.031 | +0.052 [-0.172, +0.348] | 0.3850 | 0.544 | -0.066 | 4/5 | UNDERPOWERED |
| MOM63 | 40 | 1.5 | rev | +0.136 | +0.092 [-0.163, +0.451] | 0.2960 | 0.531 | -0.101 | 4/5 | UNDERPOWERED |
| MOM252 | 5 | 0.0 | cont | +0.008 | -0.027 [-0.087, +0.029] | 0.8225 | 0.502 | +0.000 | 2/5 | UNDERPOWERED |
| MOM252 | 10 | 0.0 | cont | +0.026 | -0.033 [-0.114, +0.036] | 0.8065 | 0.500 | +0.014 | 2/5 | UNDERPOWERED |
| MOM252 | 20 | 1.0 | cont | +0.042 | -0.002 [-0.175, +0.137] | 0.4890 | 0.521 | -0.011 | 2/5 | UNDERPOWERED |
| MOM252 | 40 | 0.0 | cont | +0.046 | -0.035 [-0.147, +0.058] | 0.7445 | 0.502 | +0.025 | 2/5 | UNDERPOWERED |
| MOM12_1 | 5 | 1.5 | cont | +0.050 | +0.013 [-0.085, +0.105] | 0.3865 | 0.533 | -0.040 | 3/5 | UNDERPOWERED |
| MOM12_1 | 10 | 1.5 | cont | +0.066 | +0.003 [-0.134, +0.123] | 0.4750 | 0.524 | -0.022 | 2/5 | UNDERPOWERED |
| MOM12_1 | 20 | 1.0 | cont | +0.048 | -0.007 [-0.181, +0.146] | 0.5045 | 0.531 | -0.006 | 2/5 | UNDERPOWERED |
| MOM12_1 | 40 | 1.0 | cont | +0.036 | -0.024 [-0.242, +0.147] | 0.5895 | 0.529 | +0.014 | 2/5 | UNDERPOWERED |
| HY20 | 5 | 1.5 | cont | +0.049 | -0.050 [-0.169, +0.067] | 0.7985 | 0.490 | +0.024 | 2/5 | UNDERPOWERED |
| HY20 | 10 | 1.0 | rev | +0.036 | -0.002 [-0.138, +0.141] | 0.5150 | 0.492 | -0.017 | 2/5 | UNDERPOWERED |
| HY20 | 20 | 1.5 | rev | +0.128 | +0.070 [-0.060, +0.202] | 0.1420 | 0.517 | -0.084 | 4/5 | UNDERPOWERED |
| HY20 | 40 | 1.5 | rev | +0.326 | +0.100 [-0.009, +0.193] | 0.0360 | 0.552 | -0.109 | 4/5 | UNDERPOWERED |
| VIXL | 5 | 1.0 | rev | +0.093 | -0.033 [-0.115, +0.049] | 0.7665 | 0.507 | +0.006 | 2/5 | UNDERPOWERED |
| VIXL | 10 | 1.0 | rev | +0.136 | +0.024 [-0.086, +0.124] | 0.3085 | 0.520 | -0.043 | 3/5 | UNDERPOWERED |
| VIXL | 20 | 1.5 | rev | +0.356 | +0.059 [-0.110, +0.214] | 0.2460 | 0.553 | -0.072 | 4/5 | UNDERPOWERED |
| VIXL | 40 | 1.5 | rev | +0.438 | +0.094 [-0.003, +0.183] | 0.0300 | 0.561 | -0.103 | 4/5 | UNDERPOWERED |
| VIX20 | 5 | 1.5 | cont | +0.114 | -0.195 [-0.343, -0.049] | 0.9985 | 0.403 | +0.168 | 1/5 | UNDERPOWERED |
| VIX20 | 10 | 1.5 | cont | +0.131 | -0.237 [-0.385, -0.106] | 1.0000 | 0.387 | +0.218 | 1/5 | UNDERPOWERED |
| VIX20 | 20 | 1.0 | rev | +0.202 | +0.070 [-0.044, +0.176] | 0.1130 | 0.543 | -0.083 | 4/5 | UNDERPOWERED |
| VIX20 | 40 | 1.5 | rev | +0.147 | +0.177 [+0.038, +0.335] | 0.0010 | 0.607 | -0.186 | 5/5 | VALIDATED |
| SPX20 | 5 | 1.0 | rev | +0.071 | +0.067 [-0.046, +0.192] | 0.1300 | 0.522 | -0.094 | 4/5 | UNDERPOWERED |
| SPX20 | 10 | 1.0 | rev | +0.097 | +0.139 [+0.006, +0.312] | 0.0220 | 0.542 | -0.158 | 5/5 | CONTEXT |
| SPX20 | 20 | 1.5 | rev | +0.209 | +0.110 [-0.084, +0.297] | 0.1290 | 0.538 | -0.124 | 4/5 | UNDERPOWERED |
| SPX20 | 40 | 1.0 | rev | +0.280 | +0.219 [+0.037, +0.439] | 0.0095 | 0.570 | -0.228 | 5/5 | CONTEXT |
| OIL20 | 5 | 0.0 | cont | +0.142 | -0.033 [-0.095, +0.033] | 0.8335 | 0.492 | +0.006 | 2/5 | UNDERPOWERED |
| OIL20 | 10 | 0.0 | cont | +0.192 | -0.031 [-0.119, +0.045] | 0.7650 | 0.486 | +0.012 | 2/5 | UNDERPOWERED |
| OIL20 | 20 | 1.0 | cont | +0.206 | -0.140 [-0.367, +0.035] | 0.9295 | 0.473 | +0.126 | 1/5 | UNDERPOWERED |
| OIL20 | 40 | 1.5 | cont | +0.242 | -0.194 [-0.435, -0.012] | 0.9915 | 0.464 | +0.184 | 1/5 | UNDERPOWERED |
| DXY20 | 5 | 1.0 | cont | +0.042 | +0.032 [-0.102, +0.149] | 0.3085 | 0.511 | -0.059 | 3/5 | UNDERPOWERED |
| DXY20 | 10 | 1.0 | cont | +0.083 | +0.127 [-0.033, +0.284] | 0.0540 | 0.544 | -0.146 | 4/5 | UNDERPOWERED |
| DXY20 | 20 | 1.0 | cont | +0.235 | +0.194 [-0.040, +0.439] | 0.0565 | 0.565 | -0.207 | 4/5 | UNDERPOWERED |
| DXY20 | 40 | 1.5 | cont | +0.354 | +0.236 [-0.110, +0.555] | 0.0975 | 0.625 | -0.245 | 4/5 | UNDERPOWERED |
| REAL20 | 5 | 1.5 | cont | +0.124 | -0.067 [-0.236, +0.113] | 0.7525 | 0.519 | +0.040 | 2/5 | UNDERPOWERED |
| REAL20 | 10 | 1.5 | cont | +0.119 | +0.013 [-0.233, +0.285] | 0.4735 | 0.514 | -0.032 | 2/5 | UNDERPOWERED |
| REAL20 | 20 | 0.0 | rev | +0.043 | +0.049 [-0.105, +0.191] | 0.2660 | 0.539 | -0.062 | 3/5 | UNDERPOWERED |
| REAL20 | 40 | 0.0 | rev | +0.145 | +0.045 [-0.130, +0.210] | 0.2960 | 0.533 | -0.054 | 3/5 | UNDERPOWERED |
| NETLIQ20 | 5 | 1.5 | rev | +0.096 | +0.024 [-0.145, +0.205] | 0.3860 | 0.511 | -0.051 | 2/5 | UNDERPOWERED |
| NETLIQ20 | 10 | 1.5 | rev | +0.108 | -0.059 [-0.247, +0.115] | 0.7370 | 0.493 | +0.040 | 2/5 | UNDERPOWERED |
| NETLIQ20 | 20 | 1.5 | cont | +0.113 | +0.164 [-0.129, +0.489] | 0.1580 | 0.552 | -0.178 | 4/5 | UNDERPOWERED |
| NETLIQ20 | 40 | 1.5 | cont | +0.341 | +0.085 [-0.146, +0.295] | 0.2350 | 0.520 | -0.095 | 4/5 | UNDERPOWERED |
| L | 40 | 1.5 | cont | +0.152 | +0.123 [-0.070, +0.295] | 0.1060 | 0.594 | -0.132 | 4/5 | UNDERPOWERED |

## What it changes

- Engine 5/6 at Clock A horizons has one usable piece: **after a risk-off month, lean risk-on for 2-8 weeks.** It goes
  to a 2005-19 confirm (own prereg) next, together with the 1-5 day VIX continuation cell, then into Test 2.
- Engine 2 momentum is not a swing input on these pairs in these years. Carry stays context.

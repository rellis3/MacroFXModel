# pa-bias-model: results

Pre-registered: `forge/PA_BIAS_MODEL_PREREG.md` (+ A1, pre-results). Seed 20261208. Test years 2019-2026, walk-forward refit each 1 January. Paired = (model side - drift side) x 5-session forward return in sigma, per call; CI = date-block bootstrap (block 20, 2,000). MDE (from the prereg): FX 0.08, gold 0.18, indices 0.16 sigma.

## H1: per call, against the drift side

| cell | n | paired | 95% CI | Holm p | P(edge > 0) | 2019-22 | 2023-26 | years + | side z | drift z | barrier hit | long share | mirror (perm 95% range; real pctile) | verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A:fx | 55,647 | -0.042 | [-0.085, -0.000] | 0.200 | 0.03 | -0.014 | -0.072 | 1/8 | -0.033 | +0.010 | 48.1% | 53% | random sides (no fit) | **NULL** |
| B:fx | 55,647 | -0.007 | [-0.056, +0.038] | 1.000 | 0.41 | +0.001 | -0.014 | 3/8 | +0.003 | +0.010 | 50.0% | 52% | pending | **NULL** |
| A:metal | 2,052 | -0.099 | [-0.214, -0.003] | 0.200 | 0.02 | -0.106 | -0.091 | 1/8 | +0.055 | +0.153 | 54.8% | 57% | random sides (no fit) | **NULL** |
| B:metal | 1,532 | +0.007 | [-0.115, +0.097] | 1.000 | 0.51 | +0.102 | -0.042 | 3/6 | +0.130 | +0.123 | 55.8% | 76% | [-0.187, +0.010]; 97% | **NULL** |
| A:index | 12,202 | -0.078 | [-0.185, +0.057] | 0.636 | 0.11 | -0.014 | -0.146 | 2/8 | -0.035 | +0.043 | 46.6% | 51% | random sides (no fit) | **NULL** |
| B:index | 12,202 | +0.036 | [+0.006, +0.073] | 0.144 | 0.99 | +0.041 | +0.029 | 6/8 | +0.080 | +0.043 | 50.2% | 87% | [-0.025, +0.013]; 100% | **UNDERPOWERED** |

B:metal has 6 test years, not 8: gold alone has under 1,000 training rows before 2021, the code's minimum training size, so 2019-2020 were not fitted.

## H2: as a book (vol-scaled, equal risk, 1 bp per unit turnover, daily London midnight to midnight)

| book | Sharpe | drift book | difference 95% CI | Holm p | P(Sharpe > 0) | P(beats drift) | verdict |
|---|---|---|---|---|---|---|---|
| B:fx | +0.02 | +0.21 | [-1.14, +0.78] | 1.000 | 0.52 | 0.35 | UNDERPOWERED |
| A:fx | -0.54 | +0.21 | [-1.59, +0.10] | nan | 0.06 | 0.04 | descriptive |
| B:metal | +0.75 | +0.82 | [-0.95, +0.60] | 1.000 | 0.97 | 0.33 | UNDERPOWERED |
| A:metal | +0.27 | +0.95 | [-1.50, +0.08] | nan | 0.77 | 0.04 | descriptive |
| B:index | +0.54 | +0.27 | [-0.07, +0.72] | 0.360 | 0.91 | 0.94 | UNDERPOWERED |
| A:index | -0.27 | +0.27 | [-1.78, +0.76] | nan | 0.21 | 0.20 | descriptive |

Book MDE is about 1.0 Sharpe (prereg §5): a difference of the size seen here can't pass on 8 years.

## H3: each family alone against drift (BH q = 0.10)

| family:class | paired | 95% CI | q | 2019-22 | 2023-26 | candidate |
|---|---|---|---|---|---|---|
| T:fx | -0.029 | [-0.072, +0.012] | 0.333 | -0.000 | -0.058 | no |
| Q:fx | -0.043 | [-0.086, -0.003] | 0.142 | -0.016 | -0.072 | no |
| S:fx | -0.032 | [-0.076, +0.014] | 0.333 | +0.006 | -0.071 | no |
| R:fx | -0.003 | [-0.057, +0.044] | 0.885 | +0.009 | -0.015 | no |
| I:fx | -0.016 | [-0.058, +0.021] | 0.427 | -0.001 | -0.032 | no |
| X:fx | -0.029 | [-0.098, +0.027] | 0.333 | +0.013 | -0.082 | no |
| C:fx | -0.011 | [-0.092, +0.055] | 0.665 | -0.008 | -0.025 | no |
| T:metal | -0.066 | [-0.179, +0.025] | 0.333 | -0.096 | -0.036 | no |
| Q:metal | -0.135 | [-0.256, -0.031] | 0.076 | -0.145 | -0.125 | no |
| S:metal | -0.093 | [-0.199, -0.004] | 0.142 | -0.086 | -0.100 | no |
| R:metal | -0.157 | [-0.305, -0.026] | 0.076 | -0.085 | -0.230 | no |
| I:metal | -0.162 | [-0.270, -0.068] | 0.000 | -0.132 | -0.192 | no |
| C:metal | -0.175 | [-0.308, -0.048] | 0.076 | -0.080 | -0.275 | no |
| T:index | -0.080 | [-0.185, +0.051] | 0.333 | -0.013 | -0.153 | no |
| Q:index | -0.073 | [-0.186, +0.050] | 0.333 | -0.005 | -0.147 | no |
| S:index | -0.064 | [-0.160, +0.051] | 0.333 | -0.015 | -0.118 | no |
| R:index | -0.044 | [-0.118, +0.030] | 0.333 | +0.002 | -0.094 | no |
| I:index | -0.050 | [-0.136, +0.045] | 0.333 | +0.000 | -0.101 | no |
| C:index | -0.096 | [-0.222, +0.060] | 0.333 | -0.036 | -0.163 | no |

## Long-history leg (FRED FX + Treasuries, families T and R, scorecard, no fitting): book Sharpe (t)

| period | A (T+R) | T trend | R reversal | always long |
|---|---|---|---|---|
| 1973-1985 | -0.31 (-1.1) | +2.11 (+7.6) | -2.53 (-9.1) | +0.24 (+0.9) |
| 1986-1995 | -0.47 (-1.5) | +1.21 (+3.8) | -2.15 (-6.8) | +1.68 (+5.3) |
| 1996-2005 | -0.85 (-2.7) | +0.23 (+0.7) | -1.01 (-3.2) | +0.80 (+2.5) |
| 2006-2015 | -0.62 (-2.0) | -0.12 (-0.4) | -0.44 (-1.4) | +0.28 (+0.9) |
| 2016-2026 | -0.69 (-2.3) | -0.11 (-0.4) | -0.59 (-1.9) | +0.05 (+0.2) |
| 1973-2015 | -0.53 (-3.5) | +0.99 (+6.5) | -1.64 (-10.8) | +0.66 (+4.3) |
| 1973-2026 | -0.56 (-4.1) | +0.77 (+5.6) | -1.42 (-10.4) | +0.52 (+3.8) |

## Descriptive: other horizons (paired vs that horizon's drift side)

| cell | paired | 95% CI |
|---|---|---|
| A:fx:fz1 | -0.013 | [-0.035, +0.007] |
| A:fx:fz20 | -0.070 | [-0.141, +0.009] |
| B:fx:fz1 | +0.002 | [-0.021, +0.027] |
| B:fx:fz20 | -0.004 | [-0.077, +0.065] |
| A:metal:fz1 | -0.046 | [-0.100, +0.006] |
| A:metal:fz20 | -0.188 | [-0.394, -0.033] |
| B:metal:fz1 | -0.005 | [-0.070, +0.047] |
| B:metal:fz20 | -0.029 | [-0.209, +0.092] |
| A:index:fz1 | -0.039 | [-0.097, +0.025] |
| A:index:fz20 | -0.120 | [-0.317, +0.097] |
| B:index:fz1 | +0.009 | [-0.006, +0.030] |
| B:index:fz20 | +0.059 | [+0.006, +0.120] |

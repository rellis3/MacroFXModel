# cross-asset-swing-test — RESULTS (run 2026-12-06)

Prereg `forge/CROSS_ASSET_SWING_TEST_PREREG.md` (committed 7c48fd9e before scoring). Seed 20261206. Script
`scripts/cross-asset-swing-test/run.py`. Walk-forward (rolling 5-year fit, refit each January), entries 2008-01 →
outcome end 2026-08-22, from the 23:00 London futures open, drift removed per instrument, costs in.
Classes: IDX = ES, NQ, YM, RTY, Nikkei; METAL = GC, SI; COMM = CL, HG. DAX/FTSE not tested (no futures history).

## Answer

- **Test 1 (each input alone): 0 VALIDATED in any class.** IDX {'UNDERPOWERED': 80}; METAL {'UNDERPOWERED': 77, 'CONTEXT': 3};
  COMM {'UNDERPOWERED': 78, 'CONTEXT': 2}.
- **Indices: nothing.** Best: Fed net liquidity 20-day change at 20-40 sessions (+0.12, CIs cross 0; 2023-26 negative).
  Momentum +0.05 to +0.07 at 10-20 sessions, CIs cross 0.
- **5 CONTEXT cells (CI above 0, both halves positive, fail Holm over 80):**

| Cell | Net [95% CI] | p | 2008-16 / 2017-26 | 2023-26 | Side picked by year |
|---|---|---|---|---|---|
| METAL DXY20 h20 | +0.145 [+0.005, +0.284] | 0.0240 (Holm 0.00063) | +0.077 / +0.198 | +0.068 | 4× with / 15× against |
| METAL VIX20 h40 | +0.149 [+0.026, +0.278] | 0.0075 (Holm 0.00063) | +0.139 / +0.176 | +0.345 | 10× with / 9× against |
| METAL HY20 h40 | +0.165 [+0.001, +0.321] | 0.0240 (Holm 0.00064) | +0.062 / +0.211 | +0.356 | 8× with / 10× against |
| COMM US2Y_63 h20 | +0.162 [+0.033, +0.290] | 0.0070 (Holm 0.00063) | +0.198 / +0.121 | +0.120 | 4× with / 15× against |
| COMM BE_d5 h20 | +0.138 [+0.006, +0.289] | 0.0210 (Holm 0.00063) | +0.206 / +0.085 | -0.051 | 18× with / 1× against |

  The economically clean ones: **dollar up over 20 days → metals down over the next 20** (mostly picked against the
  dollar, 15 of 19 years), **breakevens rising → oil and copper up over 20 sessions** (18 of 19 years with), and
  **2y yields up over 3 months → oil and copper down over 20 sessions** (15 of 19 against). The VIX and credit cells
  for metals flip side between years: not a stable rule.
- **Test 2 (blend): fails in every class and horizon.** Even shrunk halfway to 50%, Brier skill is negative
  (−0.6% to −5.0%); trading net is −0.16 to +0.03; it does not beat equal weight or momentum alone (CIs straddle 0,
  except metals 20-40d where it beats a worse equal-weight).

| Class | h | ENS-S Brier skill [CI] | Trade net [CI] | Halves | EQ / MOM Brier skill | Verdict |
|---|---|---|---|---|---|---|
| IDX | 5 | -0.86% [-1.88, +0.20] | -0.053 [-0.135, +0.023] | -0.023 / -0.085 | -0.82% / -0.61% | UNDERPOWERED |
| IDX | 10 | -1.41% [-3.38, +0.37] | +0.003 [-0.088, +0.097] | +0.028 / -0.022 | -1.50% / -1.19% | UNDERPOWERED |
| IDX | 20 | -2.48% [-5.40, +0.36] | -0.044 [-0.155, +0.065] | -0.039 / -0.049 | -2.84% / -2.24% | UNDERPOWERED |
| IDX | 40 | -4.58% [-9.11, -0.41] | -0.024 [-0.164, +0.121] | -0.061 / +0.016 | -5.66% / -5.08% | UNDERPOWERED |
| METAL | 5 | -2.26% [-3.44, -1.11] | -0.113 [-0.196, -0.029] | -0.157 / -0.069 | -2.32% / -0.93% | UNDERPOWERED |
| METAL | 10 | -2.80% [-4.86, -0.93] | -0.051 [-0.151, +0.042] | -0.088 / -0.014 | -3.51% / -2.30% | UNDERPOWERED |
| METAL | 20 | -3.62% [-6.09, -1.30] | -0.062 [-0.166, +0.043] | -0.051 / -0.073 | -6.63% / -3.19% | UNDERPOWERED |
| METAL | 40 | -2.83% [-6.94, +1.29] | +0.030 [-0.116, +0.178] | +0.090 / -0.033 | -8.36% / -4.01% | UNDERPOWERED |
| COMM | 5 | -0.61% [-1.41, +0.25] | -0.016 [-0.093, +0.068] | +0.024 / -0.085 | -1.04% / -1.09% | UNDERPOWERED |
| COMM | 10 | -1.09% [-2.54, +0.36] | +0.020 [-0.073, +0.110] | +0.091 / -0.075 | -1.91% / -1.53% | UNDERPOWERED |
| COMM | 20 | -1.88% [-4.21, +0.32] | -0.035 [-0.136, +0.062] | +0.002 / -0.077 | -2.36% / -1.82% | UNDERPOWERED |
| COMM | 40 | -4.97% [-9.15, -1.16] | -0.159 [-0.290, -0.037] | -0.148 / -0.169 | -4.75% / -4.30% | UNDERPOWERED |

## What it changes

- No class gets a blended Clock A. Indices have no swing input from these engines.
- Three CONTEXT notes for metals and commodities (dollar → metals; breakevens → oil/copper; 3-month rate rise →
  oil/copper) are candidates for a confirm on held-out data (other metals/energy: platinum, Brent, natgas) under
  their own prereg.

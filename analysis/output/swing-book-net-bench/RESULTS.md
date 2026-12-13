# swing-book-net-bench: results (2026-12-11)

Prereg `forge/SWING_BOOK_NET_BENCH_PREREG.md` (committed before the run). Engine `core-swingbook-3` replayed on the laptop at below-normal priority,
same data and windows as `swing-book-replay`. Cost 0.03σ a trade. CIs: 20-session entry-date block bootstrap, B 2000, seed 20261211.

**Verdict: UNDERPOWERED in every class.** No class beats holding the asset long after costs in 2023-26, and none is ruled out either.

## 2023-26 (headline)

| Class | n | net σ / trade [95% CI] | hit | long hold, same dates | trade − long [CI] | random side p | verdict |
|---|---|---|---|---|---|---|---|
| FX | 845 | +0.059 [−0.109, +0.284] | 48% | +0.065 | −0.006 [−0.243, +0.301] | 0.09 | UNDERPOWERED |
| Metals | 125 | +0.127 [−0.406, +0.659] | 50% | +0.326 | −0.199 [−0.905, +0.595] | 0.26 | UNDERPOWERED |
| Energy | 115 | −0.178 [−0.694, +0.386] | 37% | −0.201 | +0.023 [−0.437, +0.831] | 0.71 | UNDERPOWERED |
| Indices (watch-only) | 252 | −0.151 [−0.597, +0.374] | 49% | +0.623 | −0.774 [−1.524, +0.083] | 0.83 | not judged |

At 0.06σ cost: FX +0.029, metals +0.097, energy −0.208. Book (grouped risk, before costs): +3.6% a year, worst drawdown −11.3%.

## 2010-19 (overlaps the rules' confirm samples: shown, not judged)

| Class | n | net σ / trade [CI] | long hold | trade − long [CI] | random side p |
|---|---|---|---|---|---|
| FX | 2,780 | +0.092 [−0.002, +0.181] | −0.061 | +0.153 [+0.034, +0.270] | 0.0005 |
| Metals | 389 | +0.323 [+0.041, +0.648] | +0.075 | +0.247 [−0.191, +0.749] | 0.017 |
| Energy | 497 | +0.455 [−0.084, +0.976] | −0.042 | +0.497 [−0.456, +1.459] | 0.001 |
| Indices (watch) | 432 | −0.014 | +0.231 | −0.245 | 0.44 |

## Reading

- **2010-19 looks like an edge; 2023-26 does not show one.** In the earlier years FX beat its long hold (CI above 0) and every class beat a coin-flip
  side. In 2023-26 nothing does: FX equals its long hold, metals earned less than just holding metals long (they rallied), energy lost.
- **FX by confidence, 2023-26 (before costs, exploratory):** HIGH (the validated 2y-gap shock alone) +0.027 (n 660), about −0.003 after costs;
  MEDIUM +0.26 (n 127) and LOW +0.43 (n 58), where small votes disagree with the shock. Small n, not tested; not a finding.
- **Power is the wall.** FX's 2023-26 CI is ±0.2σ on 845 overlapping trades (15 pairs share the dollar). To separate a +0.05σ edge from zero
  would need roughly 16× the data, decades. A forward record will not settle FX quickly either.
- **Bug audit:** long hold uses the same entry price and the close on the trade's exit date (the hold exit price), same σ; random side is applied
  to the same moves; trade counts match the replay. Nothing found.

Files: `results.json`, `replay_2010_2019.json`, `replay_2023_2026.json` (per-trade lists kept on the laptop only, 8 MB).

## A1 (2026-12-12): with CFD financing as well as spreads

Financing markup floor (1.09 pp a year, no rate-gap credit or debit), per trade: FX 0.022-0.028σ, metals 0.021-0.030σ, energy
0.017-0.028σ. Net σ a trade, spread + financing:

| Class | 2010-19 net [CI] | 2023-26 net [CI] | 2023-26 vs long hold | verdict |
|---|---|---|---|---|
| FX | +0.070 [−0.023, +0.158] | **+0.032 [−0.137, +0.256]** | −0.006 | UNDERPOWERED |
| Metals | +0.293 [+0.015, +0.614] | +0.105 [−0.433, +0.644] | −0.199 | UNDERPOWERED |
| Energy | +0.426 [−0.111, +0.947] | −0.195 [−0.703, +0.366] | +0.023 | UNDERPOWERED |
| Indices (watch) | −0.034 | −0.168 | −0.774 | not judged |

FX 2023-26: gross +0.089σ, costs now about 0.058σ (two thirds of the gross). No verdict changes. The numbers to quote from here are these.

## A2 (2026-12-13): FX stops on real highs and lows (fault fix) + spread + financing. These are the numbers to quote.

The replay's FX bars had high = low = open, so FX stops almost never fired (fault found by the multiverse-engine session). Re-run on
OANDA daily bars: stops closed 294 of 1,359 trades in 2023-26 (was 194 of 1,337) and 842 of 4,157 in 2010-19 (was 555).

| Class | 2010-19 net [CI] | 2023-26 net [CI] | 2023-26 vs long hold [CI] | verdict (2023-26) |
|---|---|---|---|---|
| FX | +0.032 [−0.065, +0.121] | **−0.059 [−0.247, +0.181]** | −0.055 [−0.339, +0.348] | UNDERPOWERED |
| Metals | +0.424 [+0.157, +0.731] | +0.013 [−0.641, +0.615] | −0.317 | UNDERPOWERED |
| Energy | +0.408 [−0.113, +0.933] | −0.195 [−0.703, +0.366] | +0.023 | UNDERPOWERED |
| Indices (watch) | −0.052 | −0.136 | −0.737 [−1.484, −0.050] | (not judged; would be NULL vs long hold) |

Book (grouped risk, before costs): 2023-26 +1.1% a year, max drawdown −13.5% (was +3.6%, −11.3%); 2010-19 +8.1% a year, −19.6%.

**Reading:** with honest stops and costs the FX part of the swing book does not earn in 2023-26 (−0.06σ a trade) and only barely in
2010-19 (+0.03σ, CI spanning 0). FX is about two thirds of the book's trades. Metals in 2010-19 (+0.42σ, CI above 0) is the only cell
with an interval clear of zero, and it is in the years that overlap the rule's confirm sample. The swing book stays a bias reference.

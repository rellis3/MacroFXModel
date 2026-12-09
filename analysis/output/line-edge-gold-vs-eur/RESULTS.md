# line-edge-gold-vs-eur: results (run 2026-12-08/09)

**Question:** why does Jordan's 8-line system (arm-retest entry, VWAP ± 0.5σ_v target, rolling median-MAE stop, tick
fills) lean positive on gold and lose on EUR/USD? Prereg: `forge/LINE_EDGE_GOLD_VS_EUR_PREREG.md`.
Script: `scripts/line-edge-gold-vs-eur/run.py`. Seed 20261208.

**Setup**
- Engine: `line-system-tick-3mkt` arm `base`, unchanged.
- Data: corrected NT8 minutes, build `LS_EXT_TO=2026-12-02`.
- Periods: IS 2021–22, OOS 2023 → 2026-12-02.
- Two line sets:
  - **Q** = our walk-forward QLIKE lines.
  - **J** = Jordan's recipe: 3-day true-range σ × textbook constants. These come out 7–11% wider than Q on EUR/USD.
- Each set has its own rolling stops and 20 same-year shuffles.
- Uncertainty: 63-session block bootstrap, B 2000, 90% CIs.

**Run note:** the first launch crashed before any trade was computed (a Windows console encoding error on a `──`
print). The print was made ASCII and the run restarted. Nothing else changed.

## A. Does the line calculation explain it? (confirmatory: OOS gross R, J − Q)

| Market | Gross Q [90% CI] | Gross J [90% CI] | J − Q [90% CI] | p | BH q 0.10 | Verdict |
|---|---|---|---|---|---|---|
| EUR/USD | −0.007 [−0.119, +0.102] | **+0.177** [+0.075, +0.361] | **+0.184** [+0.041, +0.417] | 0.022 | pass | **UNDERPOWERED** (ceiling: seen data) |
| Gold | **+0.192** [+0.059, +0.357] | −0.023 [−0.098, +0.129] | −0.216 [−0.403, +0.032] | 0.92 | fail | NULL |
| Nasdaq | +0.019 [−0.176, +0.214] | +0.030 [−0.109, +0.174] | +0.011 [−0.112, +0.145] | 0.42 | fail | NULL |

**A2: both line sets beat their own shuffled copies on all three markets.** For example, EUR/USD J +0.177 vs fake p95 −0.023,
and gold Q +0.192 vs fake p95 −0.087.

**Reading A**
- Swapping the calculation moves gross R by about ±0.2R, but in opposite directions:
  - it helps EUR/USD (+0.18);
  - it hurts gold (−0.22);
  - it does nothing on Nasdaq.
- So the calculation is not one shared reason for the gold/EUR gap. It is a market-specific placement effect of about the
  same size as the gap itself.
- EUR/USD's J gain is lumpy by year:
  - 2021 −0.33, 2022 +0.09, 2023 +0.18, 2024 +0.11, 2025 +0.44, 2026 −0.02;
  - 2025 carries much of it.
- It was found on data every line-system study has used, so the ceiling is UNDERPOWERED. It is a lead, not a switch.

## C. Costs (OOS, R per trade)

| Market / set | Gross | Cost | Net [90% CI] |
|---|---|---|---|
| EUR/USD Q | −0.007 | 0.260 | −0.267 [−0.381, −0.168] |
| EUR/USD J | +0.177 | 0.339 | −0.162 [−0.280, +0.038] |
| Gold Q | +0.192 | 0.114 | +0.079 [−0.044, +0.220] |
| Gold J | −0.023 | 0.133 | −0.157 [−0.240, −0.001] |
| Nasdaq Q | +0.019 | 0.050 | −0.031 [−0.229, +0.148] |
| Nasdaq J | +0.030 | 0.039 | −0.009 [−0.145, +0.134] |

**Reading C**
- On our lines, EUR/USD has no edge before costs: −0.007, CI ±0.11.
- EUR/USD costs about a quarter to a third of the risk on every trade, because the stops are a few pips. That is 2–3× gold's
  share and 6–8× Nasdaq's.
- Even the better J lines can't pay EUR/USD's costs: net −0.16.

## B. Where gold's lean sits (descriptive)

| Gold Q, OOS | n | Gross | Net | Share of gross | Fake gross |
|---|---|---|---|---|---|
| Asia 00–07 | 73 | +0.132 | +0.064 | 6% | −0.211 |
| London 07–13 | 149 | +0.341 | +0.253 | 30% | −0.217 |
| New York 13–22 | 668 | +0.166 | +0.041 | 65% | −0.169 |

Gold Q gross by year:

| 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|
| +0.55 | −0.20 | +0.39 | +0.08 | +0.26 | +0.06 |

**Reading B**
- **The Asia hypothesis fails for the template trades.**
  - Only 6% of gold's gross comes from Asia fills.
  - The 65-touch Asia lead came from the plain fade (`line-reaction-decomp`), not from this system.
  - Real gold lines beat fakes in every session.
- **It is not just the 2023–26 bull market.** 2021 was the best year. 2022, the rate-hike year, is the one negative year.
- The EUR/USD and Nasdaq session and year tables are in `results_<SYM>.json`. Almost all EUR/USD fills are in London and
  New York (Asia n 18).

## What this changes

1. **The gold/EUR gap is mostly two things.**
   - EUR/USD has about zero edge before costs on our lines.
   - Its costs are 2–3× heavier in R.
   - The line calculation shifts each market by about ±0.2R, but not consistently in one direction.
2. **EUR/USD on this system stays off.** No more stop or cost tuning. Its best version, J lines, still nets −0.16.
3. **Lead (UNDERPOWERED, own prereg needed):** Jordan's recipe lines place EUR/USD fade lines better before costs. If it is
   ever used, it is a removable layer, scored forward only. The base QLIKE lines are never overwritten.
4. **Gold Asia-only forward record: drop it for the template system.** It may still apply to the plain fade.

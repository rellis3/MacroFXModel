# line-fill-path: results

Prereg: `forge/LINE_FILL_PATH_PREREG.md`. Seed 20261201. Scripts `scripts/line-fill-path/run.py` (trades) and
`analyze.py` (paths, gates). Outputs `summary_<SYM>.json`, `report_<SYM>.txt`, `paths_<SYM>_{real,fake}.parquet`.
Jordan's system: his 8 lines, his entry, rolling-MAE stop, and his target, the VWAP line fixed at the fill. Tick fills.
20 fake-line runs (each year's lines shuffled between days). 2021–22 in sample (IS), 2023 → 2026-08-21 out of sample
(OOS).

**Verdict: NULL (0 of 3 markets pass all four gates).** The real lines start a better turn than fake lines: more fills
get halfway to VWAP, the best move is bigger and fewer fills are stopped. But they don't hit VWAP any more often.

## OOS: real lines vs fake lines (fake mean / fake p95)

| | Gold (n 819) | Nasdaq (n 751) | EUR/USD (n 744) |
|---|---|---|---|
| 25% of the way to VWAP | 39.1% (38.1 / 40.0) | 33.3% (30.0 / 32.0) | 42.3% (41.1 / 42.8) |
| **50% of the way (G1)** | **26.1% (23.0 / 25.1) ✓** | **19.4% (17.3 / 18.8) ✓** | **28.09% (26.5 / 28.08) ✓ (by 0.01)** |
| 75% of the way | 17.7% (15.5 / 17.0) | 12.8% (12.0 / 13.0) | 17.9% (17.5 / 19.1) |
| **hit VWAP (target, G2)** | 11.5% (10.5 / 11.7) ✗ | 8.8% (8.9 / 9.9) ✗ | 12.0% (12.1 / 13.4) ✗ |
| stopped | 71.2% (77.3) | 78.6% (83.1) | 71.8% (73.9) |
| VWAP touched by 22:00, ignoring the stop | 20.5% (25.5) | 20.9% (32.0) | 21.8% (27.1) |
| **median best move, R (G3)** | **0.93 (0.83 / 0.88) ✓** | **1.03 (0.74 / 0.81) ✓** | **0.96 (0.83 / 0.91) ✓** |
| median worst move, R | 1.06 (1.09) | 1.10 (1.12) | 1.07 (1.07) |
| avg result, R | +0.12 (−0.35) | +0.03 (−0.45) | −0.24 (−0.41) |
| G4: IS above the fake mean on 50% and target | ✓ | ✗ (target 7.6% vs 9.9%) | ✓ |
| Gates | G1 G3 G4 ✓, G2 ✗ | G1 G3 ✓, G2 G4 ✗ | G1 G3 G4 ✓, G2 ✗ |

OOS 90% day-block CIs: reach 50%: gold [24.3, 27.7], Nasdaq [16.8, 21.4], EUR/USD [24.8, 29.9]. Best move: gold
[0.85, 1.07], Nasdaq [0.97, 1.21], EUR/USD [0.78, 1.05]. Stopped trades got a median 9–10% of the way to VWAP.

## What it says

1. **The lines carry something at the turn.** On all three markets the real lines beat 95% of the fake runs on getting
   halfway to VWAP and on the best move. They are also stopped 2–6 points less often. Fake lines go through the same
   entry and stop, so this is the lines, not the entry rule.
2. **VWAP is further away from a real line.** Before the stop, real fills hit VWAP no more often than fake fills. Ignoring
   the stop, they touch VWAP by 22:00 less often (about 21% vs 25–32%). Real lines sit at the day's stretch, so VWAP is
   a longer trip: the better turn is spent covering the extra distance.
3. So the loss is not "no signal at the line". The turn is real but too small to reach VWAP before a rolling-MAE stop.
   Most stopped trades die early (median 9–10% of the way).

## Components (decomposition rule; descriptive, not a result)

- Reach 50% beats the fake p95 OOS on 3 of 3 markets. In sample it does on gold and EUR/USD but not Nasdaq.
- Best move beats the fake p95 OOS on 3 of 3. In sample it does on Nasdaq and EUR/USD but not gold (0.91 vs 0.94).
- Neither holds in both samples on all three markets, so neither is a reusable candidate yet. Both lean the same way.

## What this changes

Nothing in the system. Questions for the next prereg (not tested here): a target short of VWAP, e.g. 50% of the way,
where real beats fake on all three markets; and whether the stop is too tight for the trip to VWAP. Both need their
own prereg, judged on fresh data or the holdout.

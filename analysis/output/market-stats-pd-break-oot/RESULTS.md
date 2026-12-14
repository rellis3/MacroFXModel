# market-stats-pd-break-oot: RESULTS (run 2026-12-14, data 2005-01-03 to 2015-12-31, never read before)

Prereg `forge/MARKET_STATS_PD_BREAK_OOT_PREREG.md` (on main as 493ec9c4a before the fetch finished). Script
`scripts/market-stats/oot_2005_15.py`; numbers `results.json` (the pre-registered window) and `results_repro.json`
(bug-audit 3). Data: OANDA CFD M1 (practice host, bid/ask/mid), the long fetch in `VolRangeForecaster/data/m1_long/`
(NQ 6.61M bars, DE30 5.33M, US2000 6.02M, 2004-12-01 to 2026-12-14). Seed 20261213.

## Verdict: UNDERPOWERED (pre-registered rule). Decomposed: DE30 cash-day holds out of time, NQ does not.

The pooled primary (four cells) came out positive but its interval touches zero, and NQ's own mean is below zero, so
H1 fails on both parts; the upper bound (+0.064 R) is far above the NULL bar (+0.01 R). By the rule that is
UNDERPOWERED. The two markets, however, give different answers and the prereg asked for them separately:

| 2005-2015, honest fill, Dec-2026 cost | n | Net R / trade | 95% CI (months) | At cost x1.5 |
|---|---|---|---|---|
| **Pooled primary (4 cells)** | 6,020 | **+0.029** | -0.004 to +0.064 | +0.023 [-0.010, +0.056] |
| DE30 (2 cash-day cells) | 2,962 | **+0.062** | **+0.009 to +0.116** | +0.052 [-0.003, +0.107] |
| NQ (2 prior-RTH cells) | 3,058 | **-0.002** | -0.040 to +0.035 | -0.006 [-0.045, +0.034] |
| Secondary (US2000 x2, DE30 PD) | 5,022 | +0.022 | -0.010 to +0.052 | +0.010 [-0.021, +0.043] |

Per cell:

| Cell | n | Net R | CI | Cost x1.5 | Next-bar entry | Real minus fake level | CI | Shuffled control |
|---|---|---|---|---|---|---|---|---|
| DE30 prior cash day, break, t0.5 s0.25 | 1,481 | +0.069 | -0.002 to +0.148 | +0.057 | +0.028 | +0.044 | -0.061 to +0.143 | -0.031 |
| DE30 prior cash day, break, t0.5 s0.5 | 1,481 | **+0.054** | **+0.012 to +0.095** | **+0.048 [+0.008, +0.090]** | +0.025 | +0.032 | -0.023 to +0.089 | +0.002 |
| NQ prior RTH, break, t1 s0.5 | 1,529 | -0.001 | -0.051 to +0.051 | -0.007 | -0.013 | **-0.056** | -0.121 to +0.011 | -0.051 |
| NQ prior RTH, break, t1 s1 | 1,529 | -0.003 | -0.034 to +0.029 | -0.006 | -0.007 | -0.020 | -0.063 to +0.022 | -0.029 |
| US2000 prior RTH, break, t0.5 s0.25 (secondary) | 1,574 | +0.017 | -0.038 to +0.074 | -0.002 | +0.006 | +0.001 | | -0.018 |
| US2000 prior RTH, break, t0.5 s0.5 (secondary) | 1,574 | +0.010 | -0.027 to +0.047 | +0.001 | +0.001 | +0.012 | | -0.013 |
| DE30 prior London day, break, t0.5 s0.5 (secondary) | 1,874 | +0.035 | -0.003 to +0.071 | +0.029 | +0.002 | +0.003 | | -0.013 |

### What this says

- **DE30 prior cash day, go with the break.** Positive on the unseen decade: +0.062 R pooled with the interval above zero,
  about 60% of its 2016-2026 size (+0.087). The tighter-stop cell (s0.25) is +0.069 with its interval just touching zero;
  the s0.5 cell is +0.054 and survives cost x1.5 with its interval above zero. The fake-level difference is positive
  (+0.03 to +0.04) but its interval spans zero here, where in 2016-2026 it was clearly above: on this decade the
  level-specific reading is **unclear**, not confirmed.
- **NQ prior RTH, go with the break.** Nothing: -0.001 and -0.003 R, intervals of about +-0.05 R around zero, and the
  **fake level did better than the real one** (-0.056 and -0.020). The 2016-2026 NQ gain (+0.04 to +0.06) does not
  appear in 2005-2015. The parent already said the NQ gain looked like momentum after any break rather than the line;
  out of time there is no gain to attribute.
- **Next-bar entry** cuts the pooled result to +0.008 R: most of what is there lives in the break-bar fill, as in the parent.
- **By year (pooled primary):** 10 of 11 years positive, but 2008 alone is +0.152 R on 556 trades; the other ten average
  about +0.017 R. The crisis year carries a third of the total.
- **Costs are kinder than the past deserves.** The file carries OANDA bid/ask from 2012 (before that ask equals bid: no
  spread history). In 2012-2015 the median spread as % of price was 1.5 to 3.7 percentage points of the Dec-2026
  estimate the headline uses: NQ 0.015-0.038% against 0.0068%, DE30 0.0135-0.021% against 0.007%, US2000 0.018-0.028%
  against 0.013%. Read at the 2012-15 spread (descriptive, not pre-registered; cost R scaled linearly from the x1.5
  figure): DE30 pooled about +0.033 R, each DE30 cell +0.03; NQ pooled about -0.026 R. Before 2012 the true spread is
  unknown and was not lower.

## Bug audit (prereg section 8)

1. **Sessions by year:** 252-261 on every market every year (US frame 390 bars = the full RTH on US2000 from 2005; NQ 373
   bars in 2005, 388 in 2006, 390 from 2007; DE30 cash 495 in 2005, 506 in 2006, 510 from 2007). No year excluded.
2. **Bars per session:** at or within 5% of the full count from 2006 on; 2005 is 4% thin on NQ and 3% on DE30.
3. **Reproduce (2016-01-04 to 2026-12-11 from the new files):** DE30 cells identical to the parent to four decimals
   (+0.1056, +0.0693, +0.0404; n 1,364 / 1,994); NQ +0.0623 / +0.0414 against +0.0612 / +0.0409 (n 1,327 vs 1,325, the
   new download has two more sessions); US2000 +0.0705 / +0.0441 against +0.0713 / +0.0454 (n 1,466 vs 1,465). Loader
   and data path confirmed.
4. **Shuffled-path control** on the four primary cells 2005-2015: pooled -0.027 R [-0.055, +0.001], n 5,740, about minus
   the cost. No positive control; mechanics clean.
5. **Lookahead:** entry on the break bar at the break level, stop counted on that bar, target from the next bar; the
   next-bar-entry column is the honest-fill stress and is reported above.

## Power

6,020 pooled primary trades (the prereg expected about 5,000); pooled CI half-width 0.034 R, close to the 0.03 R
the prereg named as the UNDERPOWERED boundary. Per market: 2,962 / 3,058 trades, half-widths 0.054 (DE30) and
0.038 (NQ). An NQ effect of +0.04 R, the 2016-2026 size, would have shown; it did not.

## What changes

- Forward prereg `forge/MARKET_STATS_PD_BREAK_FORWARD_PREREG.md`: amendment A2 (pre-results for that study: its first
  session is 2026-12-14) records this result; the primary pool is **not** changed (changing it on a result would be
  re-picking); the per-market read already separates NQ from DE30.
- `market-stats.html` Playbook tab, edge-candidates table: the prereg-check column now carries the 2005-2015 read
  (`web/oot.json`).
- Nothing goes near a bot, the desk run or the day card. DE30 cash-day break stays a forward-test candidate with one
  out-of-time decade in its favour; NQ prior-RTH break stays in the forward pool with one decade against it.

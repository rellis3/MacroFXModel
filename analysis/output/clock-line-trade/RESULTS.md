# clock-line-trade — results

Prereg: `forge/CLOCK_LINE_TRADE_PREREG.md` (committed in `0fb8c009`, 2026-12-20; amendment A1 pre-results in `84ae7860`).
Run 2026-12-20, seed 20261220, B = 2000. Branch `claude/gracious-franklin-rtg5ib`.
Ledger ids: `clock-line-trade-cog`, `clock-line-trade-pick`.

## Verdict: NULL (Q1, C.OG's rule) and UNDERPOWERED (Q2, one picked rule a market)

**Q1 NULL.** C.OG's terminal example (15:00 London, beyond the Close+/Close- p50 line, fade, stop 0.5 x the p50 distance,
target 1.5R, flat 20:55) on EURUSD, GBPUSD, GOLD and NQ, 2020-10-01 to 2026-08-21: **net -0.063R a trade [-0.119, -0.005]**,
2,352 trades, gross -0.002R. It fails all five outcome gates. The test could see +0.08R (MDE), below the +0.10R pass bar,
so this is a powered null. The benchmark is a coin-flip direction on the same days with the same bracket: net -0.038R.
The rule is no better than the coin.

**Q2 UNDERPOWERED.** One rule a market chosen on 2020-10 to 2022-12 over 44 clock x line x direction cells, scored once on
2023-01 to 2026-08-21: **net -0.081R [-0.168, +0.003]**, 716 trades, gross -0.019R. It fails every outcome gate. The MDE
is 0.12R, above the 0.10R bar, so by the registered rule the word is UNDERPOWERED, not NULL. Read it plainly: the point
estimate is negative, three of four markets are negative, and the range reaches zero only at its edge.

Bug audit (`bug-audit` agent, briefed with code and data only): **clean on all seven checks**; every scored number
reproduced to four decimals by an independent script.

## Scored cells

| Cell | n | Net R | 95% CI | MDE | Pass bar | Holm p | Cell verdict |
|---|---|---|---|---|---|---|---|
| `clock-line-trade-cog` (pooled, whole window) | 2,352 | -0.063 | [-0.119, -0.005] | 0.081 | +0.10 | 1.00 | NULL |
| `clock-line-trade-pick` (pooled, confirm) | 716 | -0.081 | [-0.168, +0.003] | 0.120 | +0.10 | 1.00 | UNDERPOWERED |

Gates (all must hold for VALIDATED):

| Gate | Q1 | Q2 |
|---|---|---|
| G1 net > 0, Holm p < 0.05 | fail (-0.063, p 1.00) | fail (-0.081, p 1.00) |
| G2 both halves > 0 | fail (-0.067 / -0.059) | fail (-0.066 / -0.096) |
| G3 above the coin-flip placebo's 95th percentile | fail (-0.063 vs -0.001) | fail (-0.081 vs +0.025; selection-aware placebo p95 +0.019) |
| G4 net > 0 at doubled cost | fail (-0.123) | fail (-0.144) |
| G5 net > 0 in at least 3 of 4 markets | fail (0 of 4) | fail (1 of 4) |
| G6 planted control seen | pass (+0.070 vs placebo p95 -0.001) | pass (+0.055 vs +0.025) |

Per market (disaggregation; BH q = 0.10: 0 of 8 survive):

| Market | Q1: 15:00 p50 fade | Q2 pick (discovery net, n) | Q2 confirm |
|---|---|---|---|
| EURUSD | -0.043 [-0.140, +0.054], n 628, win 32% | 15:00 p75 follow (+0.118, 89) | -0.025 [-0.223, +0.204], n 150 |
| GBPUSD | -0.051 [-0.141, +0.037], n 620, win 32% | 15:00 p75 follow (+0.115, 90) | -0.254 [-0.411, -0.091], n 155 |
| GOLD | -0.067 [-0.155, +0.019], n 644, win 34% | 11:00 p50 follow (+0.106, 145) | -0.097 [-0.241, +0.055], n 277 |
| NQ | -0.099 [-0.204, +0.004], n 460, win 34% | 16:00 p75 follow (+0.239, 87) | +0.087 [-0.094, +0.275], n 134 |

A 1.5R target breaks even at 40% wins before costs. Q1 won 32.9% of trades; the coin flip won 33.8%.

## Controls

- **Coin-flip placebo** (same days, clock, bracket, cost; 2,000 draws): Q1 gross +0.023R, net -0.038R. The gross is not
  exactly zero; the audit traced it to the data (it falls to +0.001 when the bars are sign-flipped, and `bracket()` gives
  +0.002 on a simulated driftless walk), so prices ran on slightly after 15:00 on beyond-line days. That makes G3
  slightly harder to pass, not easier.
- **Mirror** (follow instead of fade, Q1 cell): net -0.013R [-0.064, +0.040]. Going with the move does not pay either.
- **Shifted lines** (x0.6 / x1.4, Q1): EURUSD -0.047 / -0.021, GBPUSD -0.090 / -0.068, GOLD -0.078 / -0.092, NQ -0.073 /
  -0.152. The true line is no different from a fake one.
- **Planted positive control**: seen in both cells, so the pipeline can detect direction information.
- **Selection-aware placebo** (Q2, 500 runs of pick-then-confirm on coin flips): mean -0.055, p95 +0.019. The real picks
  (-0.081) sit inside it.
- **Fills**: the headline counts a bar holding both stop and target as a stop (1 such bar in Q1, 0 in Q2; target-first
  gives -0.062). Entry is at the 15:00 close that makes the decision; filling one bar later gives Q1 -0.042 (audit's
  figure, same sign, no gate changes). Stops fill at the stop price.
- **Bars**: highs and lows are real 5-minute extremes from minute bars (`u1_levels.py`); bars with high = low are 0.04% or
  fewer. Mid prices; cost is the `PAIR_COST_PCT` table (EURUSD 0.008%, GBPUSD 0.010%, GOLD 0.020%, NQ 0.008% round trip),
  about 0.06R a trade.
- **By year, Q1**: no market is positive in more than 4 of 7 years; EURUSD 2021-23 were -0.15 to -0.18, 2024-26 +0.02 to +0.14.

## Deviations from the prereg

A1 (pre-results): planted control applied to coin-flip directions. A2 (post-hoc, descriptive): the next-bar fill figure
from the audit is reported. No other deviation.

## Descriptive (not part of the verdict)

**Clock map** (44 cells a market, both windows; `results.json` `clockMap`): 0 of 158 discovery cells and 0 of 166 confirm
cells survive BH at q = 0.10. 44 and 41 cells have a positive net; 19 and 32 have a range entirely below zero. A cell's
discovery net barely predicts its confirm net (correlation +0.18). Pooled over markets, fade at p50 is negative at every
hour 08:00 to 18:00 (-0.02 to -0.16R net); follow at p50 is between 0.00 and -0.08R.

**Drift without a bracket** (move from T to 20:55 in OC50 distances): at 15:00, no state in any market moves reliably
either way (largest |t| 1.7). Across 191 market-hour-state cells, 7 reach |t| 2.5.

**One candidate, not a result: Nasdaq, afternoon, follow the up move.** With NQ above the Close+ p75 line at 16:00, 17:00
or 18:00, price kept rising into 20:55 (+0.31, +0.18, +0.16 OC50 distances; t 3.9, 3.0, 3.6; n 97 to 145). The eight NQ
follow cells from 15:00 to 18:00 are positive net in the confirm window (+0.02 to +0.11R) but every range spans zero. In
the picked NQ rule the long side made +0.35R (61 trades) and the short side -0.13R (73), and below-line states show no
downward drift, so this is the index's upward drift on strong days, not a two-sided line effect. It matches the earlier
single-cell pointer in `trade-at-lines` (NQ follow p75 +0.13R). It is chosen after looking at 191 cells: it needs its own
prereg with a drift benchmark (long from the same clock on all days) before it means anything.

## What this changes

- C.OG's fixed-clock example joins the touch trades as not paying after costs on these four markets. His own label,
  "thesis before costs", stands: gross is zero, and the cost is the loss.
- Tuning clock, line and direction per market on 2020-22 did not carry into 2023-26.
- Not tested: the other 36 markets (bars not in the repo; no R2 or OANDA access in this session). `node
  scripts/clock-line-trade/run.mjs <MARKETS>` runs them unchanged where the slim store exists. That is what would make
  Q2 testable: more markets shrink the MDE.
- Reopen with: a different exit family, C.OG's published rules if they differ, or the NQ long-only afternoon candidate
  under its own prereg.

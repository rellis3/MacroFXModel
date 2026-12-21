# clock-line-trade-eurusd-2y: results (EXPLORATORY, not pre-registered)

Owner 2026-12-21: does the EUR/USD New York Open rule from the forecast-terminal screenshot make money for an EV/prop
system over the past two years? The rule was banked NULL on 2020-10 to 2026-08 across four markets the day before
(`clock-line-trade-cog`, `analysis/output/clock-line-trade/RESULTS.md`). This is a slice of that test: one market and a
window chosen by the owner. It is exploratory and it cannot change that verdict. Seed 20261221.

**Rule:** 15:00 London, price above the Close+ p50 line (OC50 high) -> sell, below the Close- p50 line (OC50 low) -> buy,
at the 15:00 close; stop 0.5 x that day's OC50 distance; target 1.5R; flat 20:55; one trade a day; 0.5% risk.
**Lines:** our QLIKE lines (`replay_levels`, lineset qlike_levels), not C.OG's own.
**Bars:** 5-minute c/h/l from minute bars (`u1_levels.py`), real highs and lows; a bar holding stop and target is a stop.
**Cost:** 0.008% round trip (the banked study's EURUSD cost, about 0.9 pip), 0.066R a trade on average.
**Control:** the code reproduces the banked EURUSD cell exactly (628 trades, net -0.043R on 2020-10-01 to 2026-08-21).

## Last two years (2024-12-02 to 2026-12-01)

| | Trades | Net R a trade | 95% range | Win (target) | Notes |
|---|---|---|---|---|---|
| Last two years | 204 | **+0.077** | [-0.071, +0.226] | 36% | gross +0.142; doubled cost +0.011 |
| Year 1 (2024-12 to 2025-11) | 101 | +0.029 | [-0.162, +0.226] | 36% | |
| Year 2 (2025-12 to 2026-12) | 103 | +0.124 | [-0.107, +0.345] | 37% | |
| After the banked study's cut (2026-08-24 on) | 30 | +0.116 | [-0.314, +0.416] | 37% | unseen days, far too few |
| Sells only | 111 | +0.211 | | | all the profit is here |
| Buys only | 93 | -0.084 | | | |
| Mirror (follow instead of fade) | 204 | -0.129 | | | |
| Whole history 2020-10 to 2026-12 | 658 | -0.035 | [-0.126, +0.061] | 32% | |

- Coin flip (random side, same days and bracket, 2,000 draws): median -0.028R, p95 +0.096R. The rule ranks at the 92nd
  percentile, inside the coin's range.
- The smallest edge two years can detect is about 0.22R a trade; +0.077 is a third of that.
- Account at 0.5% risk: last two years **+7.8%**, worst drawdown -8.9%, longest losing run 8. Whole history: -11.9%,
  worst drawdown -27.5%.
- By calendar year: 2021 -0.18, 2022 -0.18, 2023 -0.15, 2024 +0.14, 2025 +0.02, 2026 +0.11 (R a trade).

## Is the last two years typical?

51 rolling two-year windows (monthly steps, 2020-10 to 2024-12 starts): 49% positive, range -0.22 to +0.08R. The last
two years is in the top 6%. When a two-year window was positive, the next year averaged +0.08R (21 windows, but they
overlap heavily: in effect one run of good years, 2024-26, so this is not independent evidence).

## FTMO 2-step at 0.5% risk (propsim.py, 20-day blocks, 5,000 paths)

| Sample the simulator draws from | Funded | EV (share of account) | Median days to funded |
|---|---|---|---|
| Last two years, rule | 42% | +1.7% | 465 |
| Last two years, coin-flip twin | 2% | -0.5% | |
| Last two years, zero-edge twin | 9% | -0.2% | |
| Whole history, rule | 6% | -0.4% | 460 |
| Whole history, coin-flip twin | 6% | -0.4% | |

The last-two-years row assumes the future looks like the best two years on record. At 0.5% risk and about 100 trades a
year, even that edge takes over a year to reach the 10% phase-1 target: 44% of phase-1 paths are still running at 500
days.

## Reading

- Built and run: yes. Works over the last two years in this backtest: +7.8% at 0.5% risk, after cost.
- Edge: not shown. The two-year range spans zero, the result sits inside the coin flip, the profit is all on the sell
  side, and the four years before lost (-0.15 to -0.18R a year), so over six years the rule loses.
- What would change this: the post-cut days keep accruing. A forward record frozen from today (prereg first) is the only
  clean test; at about 100 trades a year it needs several years to separate +0.08R from zero.

Files: `scripts/clock-line-trade-eurusd-2y/trades.mjs` (trades), `analyse.py` (numbers), `results.json`, the trade CSVs.

# oi-line-close-entry: results (2026-12-05)

**Exploratory, not pre-registered.** Rules were written down before the run: `scripts/oi-line-close-entry/README.md`.
Results are in R (1R = the entry-to-stop distance). Account money is left out: the repo is public.

**Question (owner, 2026-12-05):** using our own nightly OI scrapes, does entering long / short when a 1-minute candle
closes above / below an OI line make money? And does waiting for a retest of the line after that close do better?

## Verdict: NULL

Both entries lose after costs. The real OI lines do no better than the same lines moved a quarter or half of a day's
move away, on the same days, under the same rules.

| Rule | Real lines: trades | Win % | Avg R | Shifted lines: trades | Win % | Avg R | Real minus shifted | 95% CI |
|---|---|---|---|---|---|---|---|---|
| A. Close-through, follow | 1,233 | 41.4 | **−0.080** | 3,257 | 40.8 | −0.104 | +0.024 | [−0.057, +0.103] |
| B. Retest after the close | 1,041 | 42.1 | **−0.068** | 2,765 | 40.4 | −0.110 | +0.042 | [−0.044, +0.130] |

- 83 trading days (2026-07-31 to 2026-12-03), 11 instruments. Line types: call walls, put walls, zero gamma, GEX flip,
  max pain. Each day's lines were rebuilt with the indicator's own code, and they match the earlier Level Lab replay
  exactly on the 550 instrument-days the two share.
- Interval: bootstrap resampling whole dates, B = 2000, seed 20261205.
- **Fill honesty:** entries at the next bar's open. Only 2 to 4 trades per set had stop and target in the same minute,
  so the optimistic count is the same within 0.005R (A +0.024 [−0.055, +0.108] optimistic).
- **What it rules out:** a real-line advantage much above +0.1R a trade. Smaller than that we cannot see in 83 days.

## Mechanics checks (done before reading the verdict)

- **Before costs, both sets are at zero:** gross R real +0.007 (A) / +0.027 (B), shifted +0.009 / +0.010. Random lines
  should give zero gross, and they do, so the simulator is not leaking.
- **Costs are the loss:** about 0.11R a trade. The stop is 0.15 of a day's move behind the line, so the risk is small
  and the spread is a large share of it. Costs are the same for real and shifted lines, so they don't move the
  comparison.
- The paper spread table (`pylego.costs.default_spread`) charges 2.0 points on SPX500 and US2000, above OANDA's usual
  spread there, so those two instruments' net R is too low. The comparison is not affected.
- Long and short trades come out the same. No records were dropped. Two placebo retests were skipped for a too-small
  risk.

## Splits (description only: about 30 cuts, so one or two will look good by chance)

| Cut | Rule A real minus shifted | Rule B |
|---|---|---|
| Call walls | +0.049 [−0.09, +0.18] | +0.066 [−0.07, +0.21] |
| Put walls | +0.051 [−0.07, +0.18] | +0.061 [−0.07, +0.19] |
| Zero gamma | +0.003 [−0.19, +0.19] | −0.013 [−0.22, +0.20] |
| GEX flip | −0.049 [−0.30, +0.19] | +0.017 [−0.28, +0.32] |
| Max pain | +0.069 [−0.14, +0.31] | +0.112 [−0.15, +0.36] |
| FX | +0.001 | +0.032 |
| Gold | −0.148 [−0.43, +0.12] | −0.013 |
| Indices | +0.090 [−0.04, +0.22] | +0.071 [−0.09, +0.22] |
| Short-gamma days (BREAKOUT) | +0.092 [−0.02, +0.21] | +0.067 [−0.05, +0.20] |
| Long-gamma days (PIN) | −0.066 [−0.18, +0.05] | +0.006 [−0.12, +0.13] |

Every interval crosses zero. The leans are in the direction the theory would want: the walls a little ahead of their
shifted copies, and breaks a little better on short-gamma days than on long-gamma days. They are leans, not findings.
The other line types (vanna and charm flips, expected-move edges, gamma nodes, volume) were run on real lines only;
all are negative except long-gamma nodes (+0.02R on 97 trades, +0.12R on 78), which is noise at that size.

## What this means for the OI bot

- Following a 1-minute close through an OI line, or buying the retest, is a coin flip that pays the spread. That
  matches the bot's live record (−0.08R over 946 trades) and the earlier wall placebo (walls react like neighbouring
  strikes).
- Nothing here says to trade these entries. If anything is worth a proper pre-registered test, it is the one lean that
  fits the dealer-gamma theory: breaks through walls on short-gamma days, indices only. That needs far more than 83
  days, and the archive grows by one day per weekday.

## Files

- `scripts/oi-line-close-entry/README.md` (rules), `spots.py` (capture-time spots and M1 slices), `backtest.py`
  (the test). The lines come from `scripts/oi-level-map/replay_levels.mjs`, run with `OI_LEVELS_OUT` / `OI_LEVELS_LAST`.
- `analysis/output/oi-line-close-entry/results.json` (all numbers), `spots.json`. `levels.json`, `trades.parquet`
  and `_cache/` are rebuilt locally and not committed.

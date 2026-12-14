# Market stats: the prior-day break rules, forward (NQ, US2000, DE30)

| | |
|---|---|
| Slug | `market-stats-pd-break-forward` |
| Registered | 2026-12-12, before any forward trade exists (the recorder starts on 2026-12-14) |
| Owner go | 2026-12-12 ("Yes": the forward recorder for the yesterday's-range break rules) |
| Seed | 20261212 (bootstrap of the forward record) |
| Parent | `forge/MARKET_STATS_PREREG.md` A3 (ledger `market-stats`, CONTEXT): 9 of 1,460 templates passed as edge candidates; 7 are this family |
| Verdict words | VALIDATED, NULL, UNDERPOWERED, CONTEXT |

## Question
The A3 playbook found that on three index CFDs, trading in the direction of the first break of yesterday's range made
money after costs over 2016-26. The candidates were picked as the best of 1,460 templates, so part of their edge is
selection luck (winner's curse). Do they still make money after costs on sessions nobody has seen?

## The rules (frozen exactly as the backtest ran them: `scripts/market-stats/playbook.py` range_obs, BREAK branch)
- **Range:** yesterday's session high and low over the window, from the previous trading session in the bars.
  - NQ, US2000: `RTH_PD`, 09:30-16:00 New York. The trading window is today's 09:30-16:00 New York.
  - DE30: `CASH_PD`, 08:00-16:30 London (window today 08:00-16:30); and `PD`, 00:00-22:00 London (window today 00:00-22:00).
- **Only days that open inside** yesterday's range (the window's first 1-minute open strictly between the low and the high).
- **Entry:** the first 1-minute bar that touches either side, if the two sides are not first touched on the same bar. The trade goes
  in the direction of the break, at the broken level or the bar's open if it gapped through (`max(level, open)` up, `min` down).
- **Target:** `t` x range beyond the broken level. **Stop:** `s` x range back inside. **Exit:** target, stop, or the window's last close.
- **Fills:** honest (a stop touched on the entry bar counts, the target only from the next bar, a bar with both is a loss) is the
  headline; optimistic is reported beside it.
- **Cost:** the backtest's round trip in % of price (estimates: NQ 0.0068%, US2000 0.013%, DE30 0.007%), in R = cost / (risk % of entry).
  The live OANDA spread at entry is recorded beside it, so the estimate can be checked.
- **Bars:** OANDA M1 mid, the same feed as the study.

| Template | Market | Backtest net R [95% CI] | n 2016-26 | Role |
|---|---|---|---|---|
| RTH_PD BREAK t1 s0.5 | NQ | +0.064 [+0.011, +0.111] | 1,321 | **primary** |
| RTH_PD BREAK t0.5 s0.25 | US2000 | +0.071 [+0.004, +0.132] | 1,461 | **primary** |
| CASH_PD BREAK t0.5 s0.25 | DE30 | +0.107 [+0.032, +0.169] | 1,361 | **primary** |
| RTH_PD BREAK t1 s1 | NQ | +0.043 [+0.011, +0.071] | 1,321 | secondary |
| RTH_PD BREAK t0.5 s0.5 | US2000 | +0.046 [+0.004, +0.082] | 1,461 | secondary |
| CASH_PD BREAK t0.5 s0.5 | DE30 | +0.069 [+0.022, +0.108] | 1,361 | secondary |
| PD BREAK t0.5 s0.5 | DE30 | +0.042 [+0.000, +0.080] | 1,990 | secondary |

The primary per market is its tightest-stop candidate (highest backtest net R); chosen here, before any forward trade.

## Power (stated before running, and it is the main thing to know)
From the backtest win, loss and payoff, one trade's R has a standard deviation of about 0.6 to 1.3. To show the backtest effect
with 80% power at a one-sided 5% test, each template needs about 940 to 2,750 trades: **8 to 16 years** of forward sessions
(about 120 to 180 a year each). Pooling the three primaries (about 380 trades a year, mean about +0.08R, SD about 1.2) needs
about 1,400 trades: **about 4 years**. The true effect is probably smaller than the backtest's (selection), so longer still.

A forward record cannot give a quick verdict on edges this size. What it can do quickly is catch harm (a rule that loses
clearly) and check the costs. A faster route to a powered verdict is an out-of-time backtest on years the study did not use
(2010-2015 OANDA M1), which needs its own prereg.

## Criteria
- **Primary:** the pooled three primary templates, mean net R per trade (honest fill, costs in), with a date-block bootstrap
  (20-session blocks, 2,000 draws, seed above).
  - **VALIDATED:** at 1,400 pooled trades or more, the 95% CI lower bound is above 0, and each of the three markets' own
    mean is above 0.
  - **NULL:** at 1,400 pooled trades the CI includes 0 or is below it. **Early NULL (harm):** at any yearly look
    (each 14 December) with 250 or more pooled trades, the 95% CI upper bound below 0.
  - **UNDERPOWERED:** fewer than 1,400 pooled trades and no early NULL. This is the expected state for years.
- **Secondary templates:** described only (mean, CI, n), no verdict.
- **Benchmarks shown beside every number:** 0 net R; the backtest's net R; the backtest's random-walk R (about 0).
- **Cost check (description):** median live spread at entry in % of price vs the estimate, per market, once 50 trades exist.

## Bug audit (before any yearly look)
- The recorder's trade rule reproduces the backtest: run on the study's own M1 bars for 2026-11, its trades must match the
  playbook's trades for those sessions (entry, exit, R).
  Done 2026-12-12 before any forward trade: 340 of 340 trades identical (honest R, optimistic R, cost R) on the study M1 for 2026-08 to 2026-12.
- Alignment: the window and yesterday's range in the right time zone (New York for NQ and US2000, London for DE30), daylight
  changes included.
- Lookahead: a session is recorded only after its window has closed; the entry uses no bar after itself.
- NaN and missing-session counts; a session with too few bars (New York cash under 300 bars, London day under 600) is skipped,
  as in the backtest.

## Record
- Recorder: `js/core/marketStats.js` (forwardSession, the same core dataset), run by the server each weekday at 22:30 London,
  from 2026-12-14. Store R2 `market-stats/forward_v1.json` (permanent). Route `GET /api/core/market-stats/forward`.
- Results file at each yearly look: `analysis/output/market-stats-pd-break-forward/RESULTS.md`.

## Amendments
- **A1 - 2026-12-13 - PRE-RESULTS (no forward trade exists; the recorder starts 2026-12-14).** Another session's backward check on the same
  nine candidates (`forge/MARKET_STATS_PRIOR_BREAK_PREREG.md`, results `analysis/output/market-stats/prior-break/RESULTS.md`, 2026-12-12)
  kept four and demoted five on a 50%-worse cost: both US2000 rules, DE30 whole-day, UK100 and EURJPY. It also found the NQ gain is
  about the same at a fake level (momentum after any break), while DE30 cash-day is specific to the level. Changes, all demote-only:
  - **Primary pool = the four kept cells:** NQ RTH_PD t1 s0.5 and t1 s1, DE30 CASH_PD t0.5 s0.25 and t0.5 s0.5. US2000 RTH_PD t0.5 s0.25
    moves to secondary (recorded and described, no verdict). The pooled count for a verdict stays 1,400 trades; the pool now runs at about
    490 trades a year, so about 3 years.
  - The yearly look moves to 13 December, the same date as that study's forward judge (its own rule: 250 trades or 2027-12-13), so the two
    records are read together. That study's forward read comes from re-running its script on the extended M1 cache; this record is the daily
    instrument. Neither validates anything on its own.
  - Markets are judged as two, NQ and DE30: each market's own mean above 0 for VALIDATED.

- **A2, 2026-12-14, PRE-RESULTS (the recorder's first session is 2026-12-14 22:30 London; no forward trade exists).**
  `market-stats-pd-break-oot` scored the four primary cells on 2005-2015 (unseen by every earlier study): UNDERPOWERED pooled
  (+0.029R [-0.004, +0.064]); DE30 cash-day +0.062R [+0.009, +0.116]; NQ prior-RTH -0.002R [-0.040, +0.035] with the fake
  level ahead of the real one. **No change to the primary pool** (changing it on a result would be re-picking); the per-market
  read in section 4 already judges NQ and DE30 separately, and the forward NQ read now carries a prior of "one decade
  against". Noted for the 13 December reads: OANDA's own 2012-2015 spreads were 1.5-3.7x the cost this prereg uses, so the
  recorder's live spread column (`spreadPctAtEntry`, `liveCostR`) is the cost figure to trust, not the estimate.

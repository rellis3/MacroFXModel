# ema9-vwap-cross-3m — results

Prereg: `forge/EMA9_VWAP_CROSS_3M_PREREG.md` (committed in `42471f49`, 2026-12-16, before the scoring scripts ran).
Run 2026-12-16, seed 20261216, B = 2,000 date-clustered resamples, 500 placebo draws.
Branch `claude/exciting-ritchie-rgofvf`. Ledger id: `ema9-vwap-cross-3m`.
Scripts: `scripts/ema9-vwap-cross-3m/{engine,core,score,decompose,audit}.py`.

## Verdict: UNDERPOWERED — and the claim's size is ruled out

The registered gate (§4c) needed six things and got **none of them**. Pooled over NQ, SPX500, DOW and RUT, 1,055
trades on 95 complete RTH sessions (2026-07-27 → 2026-12-09), the rule earned **−0.85 bp per trade net**
[−2.15, +0.58], and **−0.18 bp per trade gross**, i.e. nothing at all before costs. The real value sits at the
**43rd percentile of the shuffled-bar null** (C4: the same rule run on sessions whose 3-minute bars have been
permuted, mean −0.75 bp), so the rule does the same thing on a path with the intraday structure destroyed as it does
on the real one. The bug audit (`AUDIT.json`) is clean on all eleven checks, so the numbers stand.

**Why UNDERPOWERED and not NULL** (Amendment A1): the registered pass bar is "net > 0", and the interval still
contains it (top +0.58 bp/trade), so by this repo's rule the honest word is `UNDERPOWERED` — an edge of up to about
half a basis point per trade is not excluded by 95 sessions. What **is** excluded is everything at or above
**+0.58 bp per trade**, and that covers the entire size the source claim needs: 2.8 trades a session at +0.58 bp is
~1.6 bp a session before leverage, nowhere near "$255,000 in October". Read it as: *this rule has no usable edge on
the underlying, and any edge that survives is too small to matter and too small for this sample to see.*

The clip's own month, October 2026, is **−0.58 bp per trade net** (236 trades, +0.10 gross): the window the
"$255,000" claim came from is the same coin flip as the rest.

## Scored cells

| Cell | n | Estimate (net bp/trade) | 95% CI | MDE | Pass bar | Cell verdict |
|---|---|---|---|---|---|---|
| Pooled, honest fill, base arms, cost ×1 | 1,055 | **−0.853** | [−2.148, +0.581] | 2.24 | > 0, CI above 0 | **UNDERPOWERED** (gate 0/6; ≥ +0.58 bp/trade excluded) |

Gate, as registered: (1) CI above zero **FAIL** · (2) above the C4 shuffled-bar p95 (+0.24) **FAIL** · (3) above the C3
shifted-anchor p95 (−0.51) **FAIL** · (4) both halves positive **FAIL** (−0.84 / −0.87) · (5) ≥ 3 of 4 instruments
positive **FAIL** (0 of 4) · (6) positive at 1.5× cost **FAIL** (−1.19). Conjunctive gate, so no Holm correction.

## Controls

| Control | Result | Reads as |
|---|---|---|
| C1 mirror (every signal reversed) | gross **+0.17** bp, net −0.51 | exactly −gross of the real rule: the accounting is symmetric and the loss is the spread, not a sign error |
| C2 random side, same entry bars and holds (500 draws) | mean **−0.70** bp, sd 0.51; real at the 38th pctile | a random side pays precisely the 0.68 bp spread — the plumbing is right, and the rule is indistinguishable from it |
| C3 shifted VWAP anchor, random bar in the first hour (500 draws) | mean −0.92, p95 −0.51; real at the **56th** pctile | the 09:30 session anchor is not special; any cumulative mean gives the same result |
| C4 within-session shuffled bars (500 draws) | mean −0.75, sd 0.60, p95 +0.24; real at the **43rd** pctile | **the geometry null.** The rule earns the same on a path with no intraday structure as on the real one |
| C5 always-long benchmark (09:33 → 16:00) | **−10.44 bp per session** [−28.7, +6.3] | the honest benchmark in this window is also negative: US indices fell from late July to December 2026 |
| C6 perfect foresight on the same entries/exits | +9.86 bp net, 96% win rate | the engine prints money when money is there; the empty result is not a dead harness |

**Concentration.** 11 trades (the top 1%) account for more than the entire gross sum. Without them the rule is
**−1.89 bp per trade** [−2.93, −0.78], a CI entirely below zero. Win rate 33.2%, median trade −3.92 bp: many small
losses against a few large wins that do not cover them.

**One honest positive, stated plainly:** per session the rule lost less than buy-and-hold did (−2.37 bp vs −10.44 bp).
That is not edge — it is being flat most of the day in a falling market. The side split is near even (long 50.4%), so
it is not a short bias either.

## Bug audit (`AUDIT.json`, all clean)

1. **Clock.** 09:30 New York appears at both 13:00 UTC (EDT, 70 sessions) and 14:00 UTC (EST, 29) — DST is handled.
   Every scored session has all 130 three-minute bars; 12,349 of 12,350 bars are built from exactly 3 M1 bars.
2. **Bars.** A 3-minute high/low is the max/min of its three M1 highs/lows (owner's 2026-12-13 rule); `high ≥ low` and
   `high ≥ max(open, close)` hold on every bar. The wick-exit arm is the only one that reads a high or low.
3. **Indicators.** EMA9 matches `pandas.ewm(alpha=0.2, adjust=False)` to 1e-9; the VWAP matches an independent
   cumulative mean of OHLC4 to 1e-9.
4. **Lookahead.** Every honest entry is the open of the bar *after* the signal bar (0 exceptions in 298 NQ trades).
   Honest and optimistic fills differ by 0.019 bp per trade, so no part of the result lives inside the signal bar.
5. **Indexing.** The fast numpy core and the readable engine agree trade-for-trade on NQ (298 trades, 1e-8).
6. **NaN / dtypes.** No NaN or inf in 1,055 trades; every exit is after its entry; no entry before the 9-bar warm-up.
7. **Costs.** Gross − net = 0.680 bp exactly, once per round trip.
8. **Placebos behave** as §3 required (C1, C2, C6 above).

## Decomposition (`decomposition.json`, owner's rule: a null or underpowered result gets decomposed)

| Part | Number | Reading |
|---|---|---|
| **P1 direction call**, gross, from the cross: 5 / 10 / 20 / 40 bars | +0.48 [−0.50, +1.57] · +0.22 [−1.28, +1.68] · +1.00 [−0.58, +2.79] · +0.24 [−1.82, +2.63] | hit rates 49.8–51.9%. Every CI includes zero. 20 bars sits above all 20 shuffled passes (mean −0.20, sd 0.45) but still cannot exclude zero, so it is **not** a reusable component by the family rule |
| to the 16:00 close | −0.80 [−3.24, +2.45] | holding the cross's direction to the close is the worst of the lot |
| **P2 the exit** (same entries, net): rule / 5 / 10 / 20 / 40 bars / to close | −0.86 · −0.20 · −0.46 · **+0.32** · −0.44 · −1.48 | the "candle closes back through the EMA9" exit is the **worst** rule tested except holding to the close. It cuts at a median of 5 bars (15 min) and its win rate is 33% against 48–50% for every time exit. The exit is the part doing the damage, not the entry |
| **P3 cost drag** | gross −0.18, cost 0.68, net −0.85 | there is no gross edge for the spread to eat: this does not become a winner at zero cost |

**No reusable component.** Nothing beat both the shuffled-bar null and zero, in both halves, so by the misc-family rule
(`plans/MISC_STUDIES.md`) there is nothing to carry forward as an input to a later prereg.

## Descriptive (not part of the verdict)

- Per-instrument net bp/trade: NQ −1.39 (298), SPX500 −1.05 (294), DOW −0.14 (235), RUT −0.64 (228). Gross: −0.71,
  −0.37, **+0.54**, +0.04. DOW's positive gross is well inside the shuffled distribution's spread (sd 0.60).
- Per month net: Jul +2.45 (34 trades, part month), Aug −1.16, Sep −0.93, Oct −0.58, Nov −0.15, Dec −4.00 (65).
- Variants, all pre-listed, none scored: optimistic fill −0.86, range-weighted VWAP −0.69, **wick exit −2.20**
  [−2.95, −1.40], EMA carried across sessions −0.48, 1.5× cost −1.19, zero cost −0.17.
- 2.8 trades per session per instrument, mean hold 6.9 bars (≈ 21 min), 95th percentile 15 bars.

## Deviations from the prereg

Amendment A1 (2026-12-16, post-hoc, demotion only): the verdict word is UNDERPOWERED, not NULL, because the
registered pass bar is "net > 0" and the CI still contains it. Otherwise none. All six variants and six controls ran as registered, at the registered draw counts, with the registered seed.
One disclosure: `engine.py` existed before the prereg was pushed and was sanity-checked on NQ for bar counts, hold
lengths and signal counts (the §5 power table needs them). No signed or signal-conditional return was printed or read
before `42471f49` was pushed.

## Limits of this run (registered in §7 and §7b)

- **No volume.** The cloud session has no M1 volume column, so the base VWAP is an equal-weighted cumulative OHLC4
  (a session TWAP). The range-weighted arm (V2) moved the answer by 0.17 bp. A true volume VWAP would sit between
  them, nowhere near the 2.24 bp bar.
- **95 sessions, all after the 2026-08-21 lockbox cut** (QA exemption registered; this study touches no lockbox layer).
  Ten years of M1 exist on the laptop clone — a confirmation there is cheap and is the obvious next step if anyone
  wants the window widened.
- **Index CFDs, not SPY/QQQ options.** The underlying direction is the generous upper bound: an options expression of
  the same signal pays premium spread and theta on top, so it cannot be better than −0.85 bp per trade.

## What this changes

- The desk line: **the 3-minute EMA9 × session-VWAP cross is a description of a move that has already happened, not a
  prediction of the next one.** The EMA crossing the VWAP *is* price having moved; the rule enters after the move and
  its own exit cuts the position at 15 minutes with a 33% win rate. There is no gross edge, so no options overlay,
  position size or daily loss limit can create one.
- Fourth retail video playbook in the misc family, fourth without a usable edge (`daily-open-fib-retest`,
  `value-migration-nq`, `gold-night-range-breakout` were all NULL; this one is UNDERPOWERED with the claim-sized
  effect excluded).
- **What would reopen it:** the same rule on pre-2026-08-21 M1 with real volume (a different, longer window), or a
  structurally different use of the same two lines — e.g. the 20-bar direction cell, which was the only part that beat
  the shuffled null, under its own prereg with a CI that excludes zero. Not a swept stop/target on these 95 sessions.

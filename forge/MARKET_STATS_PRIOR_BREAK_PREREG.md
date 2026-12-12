# market-stats-prior-break: do the A3 template edge candidates (mostly indices going with a prior-day range break) survive a placebo level, worse costs, a later entry and a shuffled-path control, and do they hold forward?

**Pre-registered 2026-12-12, before any of the tests below was run.** The 9 candidates were seen in `market-stats` A3
(`analysis/output/market-stats/PLAYBOOK.md`); nothing in this file had been computed.

| | |
|---|---|
| ID / ledger id | `market-stats-prior-break` |
| Parent | `market-stats` (prereg `forge/MARKET_STATS_PREREG.md`, A3 playbook layer) |
| Branch | `main` (laptop) |
| Data | the A3 data, unchanged: OANDA CFD M1 mid, NQ, SPX500, US30, US2000, DE30, UK100, EURJPY; 2016-01-04 to the last complete session in the cache. Frames, sessions, prior-range windows and costs are the A3 code (`scripts/market-stats/playbook.py`) imported unchanged. |
| Seed | `20261212` (placebo offsets and null shuffles: `[seed, market, 7]`) |
| Uncertainty | cluster bootstrap by calendar month (resample months with replacement, B = 2000); this keeps same-day links across markets and month-scale runs |
| Script / outputs | `scripts/market-stats/prior_break.py` -> `analysis/output/market-stats/prior-break/` |

## 1. The claim

In A3, 9 of 1,460 trade templates had honest-fill net R above 0 (95% CI above 0, both halves above 0, BH q 0.10 within
the market). 7 come from one family: **an index breaks its prior day's range (prior RTH for US indices, prior cash day or
prior London day for DE30) and we go with the break, target 0.5x or 1x the range beyond, stop back inside.** The other
two are UK100 PD fade-to-other-side (stop 1x) and EURJPY PD break (t1, s1).

The candidates were picked from 1,460 tests on the same data, so on this data **these tests can only demote.**
A candidate that survives every backward test stays a candidate. Only the forward window (section 4, H6) can make one
VALIDATED.

## 2. Definitions, fixed in advance

- **Cells.** Family F = the 4 BREAK templates (t0.5/s0.25, t0.5/s0.5, t1/s0.5, t1/s1) on every prior-range spec of the
  6 index CFDs: PD (London frame) on all 6, RTH_PD (US frame) on NQ/SPX500/US30/US2000, CASH_PD on DE30/UK100.
  6 x PD + 4 x RTH_PD + 2 x CASH_PD = 12 specs x 4 = **48 cells**. The 9 candidates are scored on their own as well
  (UK100 PD|FADE_other_s1 and EURJPY PD|BREAK_t1_s1 sit outside F).
- **Trade.** Exactly A3: the day opens inside the prior range, the first touch of either edge is the break, entry at the
  break level (or the bar's open if it gapped through), stop and target from the break level in range units, held to
  the window end at most. Honest fill (stop counts on the entry bar, target from the next bar, a bar with both is a loss)
  is the headline. Cost = A3's round-trip cost in % of price, divided by the stop distance.
- **Net R** = honest R minus cost R, one trade per cell per day.

## 3. What is computed (all on every cell)

1. **Base** net R (must reproduce A3 for the 9 candidates within 0.005 R; if not, stop and find why).
2. **Cost x1.5**: cost R multiplied by 1.5 (index CFD costs are estimates, not measured).
3. **Next-bar entry**: entry at the open of the bar after the break bar, same stop and target levels; skipped if that
   open is already at or past the stop or the target.
4. **Placebo level**: the same day, the same template, with the prior range replaced by a fake range of the same width
   shifted by s x W, s drawn uniform from +-[0.25, 0.75] (sign random); the day must open inside the fake range.
   Two placebo draws per day. Statistic = real net R minus placebo net R.
5. **Shuffled-path control**: the A2 1-minute vol-clock shuffle of each day (one shuffle per day) run through the same
   48 cells with the real prior range, and the A3 candidate rule applied (CI above 0, both halves above 0, BH q 0.10
   over the 48). Expected about 0 candidates.

## 4. Hypotheses and pass rules (per candidate unless stated)

- **H1 reproduce.** Base net R matches A3 (gate, not a test).
- **H2 cost.** Net R at cost x1.5 has CI above 0. Fail -> "cost-fragile".
- **H3 entry.** Next-bar entry net R above 0 (point estimate). Fail -> "fill-fragile" (the edge lives in the
  break-bar fill).
- **H4 level.** Real minus placebo: CI above 0 -> "level-specific"; point above 0, CI spans 0 -> "unclear";
  point at or below 0 -> "not the level" (it's general intraday momentum, not the prior-day line).
- **H5 family.** Pooled net R over all 48 cells (every trade in F, month-cluster bootstrap). CI above 0 -> the family
  claim stands; CI spans 0 -> only some cells, consistent with selection; CI below 0 -> the family loses money and the
  candidates are its lucky cells. The shuffled-path control (5) must give 0 to 2 candidates of 48, or the selection rule
  is broken and every A3 candidate is withdrawn.
- **Backward verdict per candidate**: KEPT (H2, H3 pass and H4 not "not the level") or DEMOTED (any of those fails).
  On this data a KEPT candidate is **UNDERPOWERED** (no clean sample left); DEMOTED is NULL for that candidate.
- **H6 forward (the only route to VALIDATED).** Every KEPT candidate is scored on sessions after 2026-12-12, by re-running
  this script after the M1 caches are extended (`extend_m1_cache.py`), no change to the code or the rules. Judged when
  each kept cell has 250 forward trades or on 2027-12-13, whichever comes first: VALIDATED if forward net R at cost x1.5
  is above 0 with a one-sided 90% month-cluster CI above 0 and the family pooled forward net R is above 0; NULL if
  forward net R is at or below 0; UNDERPOWERED otherwise. An interim look each month is descriptive only.

## 5. Power

A3's candidates sit at +0.04 to +0.11 R with per-trade SD about 1 R on 1,300 to 2,200 trades. 250 forward trades give a
standard error of about 0.06 R, so one cell's forward window can confirm only the larger effects (about +0.10 R); the
family pool (up to 7 kept cells, correlated) is the realistic forward test. Stated now so a forward UNDERPOWERED is not
read as a null.

## 6. What this does NOT test

Order-book or futures fills (CFD M1 mid plus a spread estimate only); sizing; combining cells into a portfolio; any
other A3 template. NQ/ES futures (NT8 1m in R2) are a later data check, not part of this verdict.

## 7. What each result changes

KEPT: the cell goes on the research board as a forward-watch candidate and the market-stats page labels it "candidate,
forward test running". DEMOTED: the page label drops to "description". Nothing is wired into a bot, the desk run or the
day card from this prereg; that needs H6 VALIDATED and the owner's yes.

## Amendments

(none)

# Market Stats research book

A statistical trader's reference sheet for our 34 markets, and the method for keeping it honest. Started 2026-12-12
(owner: "build a statistical analysis approach and research book and run it across all assets").

- Prereg: `forge/MARKET_STATS_PREREG.md` (A1: the null). Register row `market-stats`.
- Engine: `scripts/market-stats/run.py` (per market) → `scripts/market-stats/summarise.py` (pooled + page data).
- Outputs: `analysis/output/market-stats/<INST>.json`, `results.json`, `RESULTS.md`; page data `market-stats.json`.
- Page: `market-stats.html` (Command Hub → Market Stats).
- Refresh: monthly, on the laptop, after the M1 caches are extended (`project_m1_cache_extended` memory):
  `python scripts/market-stats/run.py && python scripts/market-stats/summarise.py`, then commit `market-stats.json`.

## 1. The approach in one paragraph

A trader who says "the IB gets taken out 98% of the time" is quoting a base rate. Base rates are useful (they set
targets, they say when a level is "open" and likely to be filled), but most of them are mostly *geometry*: any
price path that opens inside a narrow range will leave it at some point. So every statistic here is computed twice,
on the real day and on the same day's 1-minute bars put in random order (keeping the normal size of moves at each
time of day). The real rate is the number to use; the **gap to the random walk** is what tells you whether the
market is doing something a random walk would not.

## 2. Method

1. **Sessions.** London day 00:00–22:00 London for every market (frame L). US indices also get the US day,
   18:00 NY → 16:00 NY (frame U), so the Globex/RTH stats match how a futures trader quotes them. DE30/UK100 use the
   cash session 08:00–16:30 London inside frame L. Asia = 00:00–06:00 London (owner ruling 2026-12-04).
2. **Reference ranges.** Asia, London IB (08–09), NY IB (08–09 NY), London opening ranges (5/15/30 min), prior day;
   US: Globex, RTH IB (09:30–10:30), cash opening ranges, prior RTH day, gaps; EU indices: pre-cash, cash IB, cash
   opening ranges, prior cash day. Full table in the prereg §3.
3. **Statistics per range.** Touch high / low / either / both; split by where the session opens (inside, above,
   below; inside yesterday's same range); "the other side after one side goes"; extensions to 1.5×/2×/3× the range;
   share already touched by each clock checkpoint; for prior day, the touch of the prior close and the gap-back rates.
4. **Asia by size.** Asia width ranked against the previous 250 sessions (point in time), in thirds. Per third:
   both sides taken, Asia extreme holds as the day's extreme, midpoint revisited after the first break, day range
   reaching the forecast range lines.
5. **Forecast lines (C.OG-style ladder).** Point-in-time line widths from `analysis/output/forecast_history`
   (the live ladder recipe replayed day by day): touch odds of OH/OL p50/p75/p90, next rung once a rung is touched,
   the opposite p50 after one side, the 22:00 close back inside, all split by the hour of the touch and by an Asia
   touch.
6. **Day so far.** At 08:00, 10:00, 14:30, 16:00 London: range used so far ÷ the p50 range line, in four buckets,
   then the odds of a new day high or low later and of reaching the p75/p90 range line.
7. **The null.** Each bar's return and high/low offsets are divided by the average bar size for its 30-minute clock
   slot, the bars are shuffled across the day and rescaled to their new slot. Same day's shocks, same vol clock, no
   order. Two shuffles per day. Prior-day levels and forecast lines are kept fixed.
8. **Uncertainty and labels.** Day-block bootstrap (20-session blocks, B = 1000) on the gap. Labels:
   *geometry* (within 3 pts of the null), *structure* (5+ pts, CI excludes 0, both halves the same sign and 3+ pts,
   BH q ≤ 0.10 within the market), *unclear* (the rest), *small n* (< 100 days).
9. **Point in time.** ADR, vol regime and Asia-size thresholds use only earlier sessions. The full-sample rate is
   still a full-sample average: the page is a reference, not a forecast.

## 3. How to use a number

- **Geometry rows** (most of them): use the real rate as a base rate for targets ("an open IB gets filled"), not as a
  reason to trade. The random walk would give you the same.
- **Structure rows**: the market is doing something a random walk does not. These are candidates for a strategy
  prereg with costs and an entry rule. They are not a strategy yet.
- **Read the halves and the vol columns.** A rate that moved between the halves, or that depends heavily on vol, is
  one to quote with its conditions.
- **Watch the "random-walk range ÷ real range" ratio** in the page header. Above 1 means real days travel less than a
  shuffled walk of the same bars (minute-level back-and-forth in mid prices); every touch rate then sits a little
  below the null for that reason alone, so a small negative gap on a touch rate is not a finding.

## 4. Findings

First run 2026-12-12, full tables in `analysis/output/market-stats/RESULTS.md`.

1. **The trader's headline numbers are geometry.** NQ IB taken 96.2% (random walk 97.8%), other side after the
   first IB break 22.9% (27.2%); Globex high or low 95.8% (96.1%). Good target rules, not evidence of an edge.
   "Opening inside yesterday's IB makes it more likely" does not hold here (94.9%). "Overnight high taken, then
   the low about 2%" does not hold (NQ 26.7%, and that one sits 6 pts *above* random).
2. **Asia is compressed.** Real Asia ranges are 11-23% narrower than a random walk of the same bars. After the
   first Asia break the run reaches 2x Asia on 44% of FX days vs 33% random (21/27 pairs), 3x 17% vs 8%. A small
   Asia still delivers a normal day (gold reaches the p50 range line 50% vs 36%).
3. **Day shape persists.** Quiet by 16:00 London, a quiet close is more likely than random (new high/low 56% vs 65%,
   20/27 FX). Quiet at 08:00-10:00 can still become a big day more often than random (news bursts).
4. **Touched lines tend to stay broken** into the close (US indices: back inside the p75 high line 42% vs 50%);
   late low-line touches on indices extend to the next line 34% vs 21%.
5. **Opening ranges:** the first break holds more than random (London IB other side 58% vs 63%; US 15-minute range
   both sides 52% vs 59%), after fixing a null fault that had overstated it.
6. **Everything else is geometry**, including all plain "touches the high or low" rates and prior-close revisits.

### 4b. Playbook layer (prereg A3, 2026-12-12; full tables `analysis/output/market-stats/PLAYBOOK.md`)

What a statistical trader trades from, per range and market: adverse move before each touch (stop room), touch
times, what ran past the break before the turn, a clock table every 30 minutes (state so far -> odds still to come),
weekday / US event-day / last-250 splits, and 10 fixed trade templates at the first break in R after costs.

- **Templates are cost-bound, not edge-bound.** Gross R ~0 everywhere and the random walk ~0 (the mechanics are
  clean); spread is ~0.26R on a 0.25x-range stop, so 1,247 of 1,460 cells are reliably negative after costs.
- **9 edge candidates, 7 one family: indices breaking the prior day's range and going with it** (NQ and US2000 prior
  RTH, DE30 prior cash day and prior London day; +0.04 to +0.11R, both halves positive). Inputs for a prereg with a
  forward test; at 1,460 tests some will be luck even after BH.
- **US event days change the path.** On CPI / NFP / FOMC days the other side after the first break comes ~20 points
  more often (gold Asia low-first then high 71% vs 45%; AUDUSD 55% vs 31%). 388 rows 10+ points apart.
- **Recent drift.** Gold's Asia both-sides rate fell from 45% to 26% in the last 250 sessions; 48 rows moved 10+ points.
- **The "~2%" claim.** No reading of "overnight high taken -> low" is near 2% over 2016-26 (NQ 12-31%, random walk
  9-23%). Nearest: high taken and held 30 minutes, last 250 sessions NQ 4.7%, low mirror 1.8%: a recent-regime number.
- **Live tab.** `market-stats.html` Live reads `/api/desk-bars` (OANDA 5-minute) and looks today's state up in the
  clock tables. Not on the core yet: wiring into the day card / desk run waits for the owner's yes.

## 5. Next questions (candidates, not results)

Each needs an entry rule, costs, a placebo and a holdout before it is anything more.

- **Asia 2x target (family A).** Asia fades already lost (`range-edge-limit-fade`, NULL). Untested: after the first
  Asia break, *follow* with the target at 2x Asia, stop back inside, net of costs, vs a random-time entry.
- **Late quiet-day trail (family B).** On days with < 0.8 of the p50 range used by 16:00, does tightening targets /
  exits at 16:00 improve existing line trades (exit-on-fixed-entries style)?
- **Late low-line extension (family C).** Indices and gold: low line p50 touched after 16:00 London → p75 34% vs 21%.
  A follow trade to p75 needs costs and the vol-line engine's own late-touch rules (book §42) checked first.
- **C.OG's real lines.** 88 days in KV; repeat Group C on them when the history is long enough (~250 days).
- **Prior-day break with indices (A3 candidates).** Prereg: NQ/US2000/DE30 go-with the prior-day range break,
  0.5-1x range target, forward test from the prereg date, honest fills, costs.
- **Event-day path.** Use the event-day split as a day-card context line once on the core.
- **Futures check.** NT8 1m in R2 for NQ/ES/GC: confirm the US-cash rows on futures (CFD gaps differ slightly).

## 6. Log

- 2026-12-12: prereg + A1 (null changed before any outcome), engine, page; first run on 34 markets to 2026-12-03.
- 2026-12-12: bug audit found the 30-minute vol clock missed the open spike (A2, post-hoc, demote-only); re-run on
  1-minute slots; control clean on both; RESULTS written; CONTEXT banked (`market-stats`).
- 2026-12-12: A3 playbook layer (MAE, timing, clock tables, splits, templates); 34 markets; live tab; banked in the same entry.
- 2026-12-12: on the core (owner yes): `js/core/marketStats.js`, `/api/core/market-stats` (?inst= today's state + odds from here; `/base` the
  full table; layer 3, shadow). Page Live tab switched (966/966 renders identical to the old browser calc on production bars); day-card live
  shows up to 4 odds lines per market, each with its random walk. Systems read here, never the study files.
- 2026-12-12: prior-day break prereg (`forge/MARKET_STATS_PRIOR_BREAK_PREREG.md`) run backward: all 9 reproduce, shuffled control
  0/48; KEPT DE30 CASH_PD BREAK t0.5 s0.25 / s0.5 and NQ RTH_PD BREAK t1 s0.5 / s1; DEMOTED 5 on cost x1.5; family -0.002R.
  Page edge-candidates table shows the check (`web/prior-break.json`). Results `analysis/output/market-stats/prior-break/RESULTS.md`.
- 2026-12-12: Ask agent `session_odds`; prereg `forge/MARKET_STATS_PD_BREAK_FORWARD_PREREG.md` (pooled primary, power about 4 years) and the
  forward recorder on the core from 2026-12-14. Stop-room numbers do not fit swing-book stops (intraday, per range touch); not tested there.
- 2026-12-13: calibration record of the live odds (prereg `forge/MARKET_STATS_LIVE_ODDS_CALIBRATION_PREREG.md`, recorder from 12-15, first
  look at 60 sessions). Tool check on 9 markets x 3 days: no fault; the gap swings by day type (+27 trend day, -16 quiet day), which is the
  statistical point of the whole page: the clock odds are averages over day types. Forward tab on market-stats.html shows both records.
  Forward recorder bug fixed before its first run: one OANDA call caps at 5,000 M1 bars (3.5 days); now paged from 5 days back.
- 2026-12-13: forward prereg amended pre-results (A1): primary = the four cells `market-stats-prior-break` kept; US2000 secondary; the two
  forward reads are judged together each 13 December. Two sessions reached the same candidates from two directions in one day: the
  backward check (cost x1.5, fake level, next-bar entry) and the daily recorder; neither validates anything alone.
- 2026-12-14: out-of-time test `market-stats-pd-break-oot` (prereg `forge/MARKET_STATS_PD_BREAK_OOT_PREREG.md`): OANDA M1 reaches back to
  2004-12 on NQ, DE30, US2000 (long fetch, 18M bars, `VolRangeForecaster/data/m1_long/`, resumable wrapper after SSL drops killed the
  plain fetch). 2005-2015 never read before. UNDERPOWERED pooled (+0.029R [-0.004, +0.064], n 6,020); DE30 prior cash day break holds
  (+0.062R [+0.009, +0.116]); NQ prior RTH break does not (-0.002R, fake level better). 2008 is a third of the total. OANDA's 2012-15
  spreads were 1.5-3.7x the Dec-2026 cost estimate: the forward recorder's live spread column is the cost to trust. Page: edge-candidates
  table shows the 2005-15 read under each prereg check (`web/oot.json`). Forward prereg A2 (pre-results): pool unchanged, NQ/DE30 read apart.

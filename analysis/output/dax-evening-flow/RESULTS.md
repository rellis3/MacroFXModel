# dax-evening-flow — results

Prereg: `forge/DAX_EVENING_FLOW_PREREG.md` (committed in `21673958`, 2026-12-31; A2 in `d9cf3671`, A1 in `ef90a1a1`,
both before the run; A3 post-hoc). Run 2026-12-31, seed 20261231, B = 2000, placebo draws 2000.
Branch `claude/epic-knuth-ubvgu5`. Ledger ids: `dax-evening-flow-net`, `dax-evening-flow-filter`.

What was tested: the open-source ForexLAB "DAX Evening Flow" EA, preset C01, ported to Python and run on OANDA DE30
one-minute bid/ask, 2016-10-24 to 2026-08-21 (first trade 2017-03-01 after the filters' warm-up). Long only, entry at
the ask on the first minute of the 18:00 to 21:00 server-clock hours, exit at the bid on a 1.5 ATR target, a 4 ATR
stop or 22:55.

## Verdict: UNDERPOWERED

Both scored cells. Amendment A1 fixed this before the run: the sample can detect an edge of about 4.4 bp a trade
(cell a) or 5.2 bp (cell b), above the 3 bp pass bar, so the run could return neither VALIDATED nor NULL. The rule
made +1.45 bp a trade net of spread on 711 trades, 95% range −0.83 to +3.66. Against the same trade on evenings the
filters rejected it was +1.12 bp better, range −1.49 to +3.63. Neither range excludes zero. An edge of 4.4 bp a trade
or more is ruled out by the upper ends; a smaller one is not.

This is "built and run", not "has edge".

## Scored cells

| Cell | n | Estimate (bp a trade, net) | 95% CI | MDE | Pass bar | Holm p | Cell verdict |
|---|---|---|---|---|---|---|---|
| `dax-evening-flow-net` (rule > 0) | 711 | +1.45 | −0.83 to +3.66 | 4.4 | 3 | 0.41 | UNDERPOWERED |
| `dax-evening-flow-filter` (rule − rejected evenings, hour-matched) | 711 vs 7,755 slots | +1.12 | −1.49 to +3.63 | 5.2 | 3 | 0.41 | UNDERPOWERED |

Gate, line by line:

| # | Line | Result |
|---|---|---|
| 1 | Cell a interval above zero, Holm | **fail** |
| 2 | Cell b interval above zero, Holm | **fail** |
| 3 | Rule at or above the placebo's 95th percentile | **fail** (74.9th percentile; placebo mean +0.50 bp, p95 +2.73 bp) |
| 4 | Segment P (before 2020, never fitted by the authors): rule and difference both positive | pass (+0.87 bp on 199 trades; difference +0.96 bp) |
| 5 | Segment F (2020 on): both positive | pass (+1.68 bp on 512 trades; difference +1.16 bp) |
| 6 | Positive control recovered | pass (planted +5 bp came back as +3.6 bp on the rule, +3.4 bp on cell b) |
| 7 | MDE at or below the 3 bp bar | **fail** (4.4 and 5.2 bp) |

Lines 4 and 5 pass on sign only; neither segment's number is distinguishable from zero.

## Controls

- **Benchmarks.** Same trade on every rejected evening slot, weighted to the rule's entry hours: +0.33 bp. Always long
  one position at a time: +1.05 bp a trade on 2,641 trades. DE30 buy and hold over the window: +144%, mid to mid with
  no financing charged (flatters buy and hold); the rule's trades sum to +10.3% unlevered.
- **Placebo.** 2,000 draws of random eligible evenings matched by year and entry hour: the rule beats 74.9% of them.
- **The caution on cell b (bug audit).** The rule can only take a passing slot when it is flat. All 1,871 slots that
  pass the filters, each traded on its own, average **−0.68 bp**, which is −0.76 bp against the rejected slots. The
  1,160 passing slots the rule skipped average −1.99 bp. So the sign of the filters' "added value" depends on whether
  you count the trades taken (+1.12) or every evening the filters approve (−0.76). Both sit well inside the ±2.6 bp
  interval. Read it as: no filter effect is visible.
- **Mirror (short side).** 365 trades, −4.86 bp a trade, −1.64 bp against its own control. The flow measure does not
  work in reverse; the long side's small positive is consistent with the index rising.
- **Costs.** OANDA's own spread at each minute, about 1.1 bp at entry and 1.4 bp a round trip. Doubling costs takes
  the rule to about +0.1 bp a trade. No financing: every trade is flat by 15:55 New York.
- **Fill order.** The pessimistic and optimistic passes are identical: no minute held both the stop and the target.
- **Concentration.** Without the best 1% of trades: +0.66 bp. Best trade +96.8 bp, worst −201.5 bp. By year: 2017
  +1.1, 2018 +0.3, 2019 +1.2, 2020 +4.1, 2021 −5.8, 2022 −7.8, 2023 +3.7, 2024 +5.8, 2025 +8.2, 2026 +3.4. The last
  three years (232 trades) average +5.5 bp and carry the total.
- **Bug audit (2026-12-31, `bug-audit` agent, code and data only).** All 711 trades, all 9,626 slots' filter values,
  the server clock and the bootstrap were rebuilt with separate code and match. One fault: the placebo's overlap check
  (fixed, A3; no line changes). Lockbox: 105,442 rows after 2026-08-21 dropped at load.

## Deviations from the prereg

- **A2 (pre-results):** cell b's control became the rejected slots matched by entry hour; placebo matched by year and
  hour; positive control planted over 60 minutes after taken entries; hour-of-day table on a fixed hold.
- **A1 (pre-results):** power from the control sample; both cells underpowered by design.
- **A3 (post-hoc):** placebo overlap fix, early-feed-stop counts, the all-passing-slots figure, and four stated gaps
  (decomposition has no placebo column; warm-up slots in neither arm; hour-of-day hold cut short for hours 20 to 22;
  per-filter rows measured against that filter's own rejects).

## Descriptive (not part of the verdict)

Decomposition, one position at a time, net bp a trade. "Against own rejects" compares with the slots that row's
filter rejects, hour-matched; where a filter rejects few slots this is a small and unusual set.

| Rule | n | Mean | Against own rejects |
|---|---|---|---|
| Not stretched only | 2,475 | +0.72 | −4.62 (rejects: 789 slots that averaged +5.3; against all slots −0.02) |
| Quiet only | 1,917 | +1.29 | +1.02 |
| Flow only | 1,141 | +2.06 | +2.35 |
| Not stretched + quiet | 1,791 | +0.96 | −0.08 |
| Not stretched + flow | 972 | +1.05 | +0.80 |
| Quiet + flow | 844 | +2.27 | +2.21 |
| All three, hold to 22:55 with no stop or target | 671 | +1.97 | +1.34 |

No row was tested against a placebo, so none is a candidate; "flow only" is the one a later prereg could name.

Exit legs of the rule: target 13.8% of trades (+42.5 bp), stop 0.7% (−139.6 bp), time exit 85.5% (−4.0 bp). Win rate
53.3%, profit factor 1.13 (the EA's own report for this preset on its broker: 1.61 from 2020).

By entry hour: 18:00 +2.5 bp (445), 19:00 −0.4 (129), 20:00 +3.2 (76), 21:00 −4.6 (61). Standalone always long by
hour: 18:00 +0.9, 19:00 −0.0, 20:00 −0.5, 21:00 −0.5.

Always long from each hour of the day, same stop and target, 3 h 55 min hold: the evening hours (17:00 to 22:00) run
+0.6 to −0.9 bp; no hour of the day exceeds +0.6 bp; the early-morning hours (02:00 to 05:00) run −2 to −5 bp, where
the spread is widest.

Data: 37 days where the feed stops before 22:55 (17 trades, 15 of them closing one minute early; one, 2022-05-04,
closed at −46.6 bp on a single late print). 1.2% of minutes are single-print.

## What this changes

Nothing on the desk. The EA is not carried forward: its published profit factor does not transfer to our feed and
costs, the filters show no effect, and what return there is sits inside one spread. It would be reopened by a
different feed with real traded volume (FDAX futures), where the tick-count filters mean something else, or by a
prereg on the flow measure alone.

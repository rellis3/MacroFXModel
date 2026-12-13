# market-stats-pd-break-oot: do the four kept index prior-day break rules make money on 2005 to 2015, years no test has seen?

**Pre-registered 2026-12-13, before any outcome on the 2005-2015 data was computed.** At the time of writing the
long OANDA fetch (`VolRangeForecaster/data/m1_long/`) was still downloading; no script had read it.

| | |
|---|---|
| ID / ledger id | `market-stats-pd-break-oot` |
| Parent | `market-stats` -> `market-stats-prior-break` (backward checks, 2016-2026) and `market-stats-pd-break-forward` (recorder from 2026-12-14). This study is the out-of-time slice the forward prereg named as "the faster route". |
| Branch | `main` (laptop) |
| Data | OANDA CFD M1 (practice account, mid + bid/ask), NAS100_USD, DE30_EUR, US2000_USD, fetched 2026-12-13 into `VolRangeForecaster/data/m1_long/` (git-ignored). **Scoring window: sessions dated 2005-01-03 to 2015-12-31.** Every earlier study used 2016-01-04 onward, so no session here was seen by A3, the prior-break checks or the forward test. History depth checked 2026-12-13: earliest M1 bar 2004-12-01 on all three. |
| Seed | `20261213` (placebo offsets `[seed, market, 7]`, as prior_break.py) |
| Uncertainty | cluster bootstrap by calendar month, B = 2000, 95% interval, as `market-stats-prior-break` |
| Script / outputs | `scripts/market-stats/oot_2005_15.py` (imports `prior_break.py`, `playbook.py`, `run.py` unchanged; only the data paths and the date window differ) -> `analysis/output/market-stats-pd-break-oot/` |
| Method lessons applied | DON'T re-pick on the test data: the cells are fixed from the parent's results. DO report the honest fill as the headline and both cost levels. DO keep the placebo (fake level) so "the level" and "momentum after any break" stay separable. |

## 1. The claim

`market-stats-prior-break` (RESULTS 2026-12-12) kept four cells of the "index goes with a prior-day range break"
family on 2016-2026 data:

| Market | Cell | 2016-26 net R (honest, costs in) | CI |
|---|---|---|---|
| NQ | prior RTH range, go with break, target 1x W, stop 0.5x W | +0.061 | +0.009 to +0.114 |
| NQ | prior RTH range, go with break, target 1x W, stop 1x W | +0.041 | +0.012 to +0.071 |
| DE30 | prior cash day, go with break, target 0.5x W, stop 0.25x W | +0.106 | +0.037 to +0.176 |
| DE30 | prior cash day, go with break, target 0.5x W, stop 0.5x W | +0.069 | +0.026 to +0.111 |

The claim under test: **these four cells, traded exactly as defined, had positive net R per trade (honest fill,
costs in) over 2005-2015 too.** If they did, the 2016-2026 pick was not a selection artefact of that decade. If they
did not, the kept cells are a feature of 2016-2026 and the forward test carries the whole burden.

Secondary (reported, not part of the verdict): the two US2000 RTH_PD cells (t0.5/s0.25, t0.5/s0.5) and DE30 PD
t0.5/s0.5, demoted on cost x1.5 in the parent.

## 2. Why it is not already settled

The candidates were picked on 2016-2026 data from 1,460 templates, so every backward test on that data can only
demote (parent prereg §1). The forward recorder needs about 3 years for a verdict. 2005-2015 is the only unseen data
of any size. Nearest ledger entries: `market-stats` (CONTEXT), `market-stats-prior-break` (UNDERPOWERED, 4 kept),
`market-stats-pd-break-forward` (registered). None has read a bar before 2016.

## 3. Definitions, fixed in advance

- **Trade:** exactly the parent's (`prior_break.py` `cells`): the session opens inside the prior range, the first touch
  of either edge is the break, entry at the break level (the bar's open if it gapped through), stop and target from the
  break level in units of the prior range width W, held to the window end at most. **Honest fill** (stop counts on the
  entry bar, target from the next bar, a bar hitting both is a loss) is the headline. Also reported: next-bar-open entry.
- **Frames:** US frame for NQ and US2000 (RTH 09:30-16:00 NY, prior range = previous RTH), London frame for DE30
  (cash 08:00-16:30 London, prior range = previous cash day), as in `run.py`. Daylight saving via tz-aware conversion.
- **Cost:** `playbook.cost_pct_of`, round-trip cost in % of price (spread profile measured Dec 2026), divided by the stop
  distance. Costs 20 years ago were higher on CFDs, not lower, so the headline uses the Dec-2026 cost and the
  **cost x1.5 figure is the conservative reading.** Both are reported; the verdict uses the headline.
- **Net R** = honest R minus cost R, one trade per cell per session.
- **Fake level:** the parent's placebo, same width shifted by s x W, s uniform in +-[0.25, 0.75], two draws per
  session; statistic = real minus fake net R. Reported per market to keep "the level" and "momentum" separate.
- **Pooled primary** = every trade of the four primary cells. Cells inside a market share sessions, so the bootstrap
  resamples months, never trades.

## 4. Hypotheses and pass rules

- **H1 (primary, the verdict).** Pooled primary net R per trade over 2005-2015, honest fill, Dec-2026 cost:
  month-cluster 95% CI above 0, **and** each primary market's pooled net R (NQ two cells, DE30 two cells) above 0 as a
  point estimate.
- **H2 (reported).** The same at cost x1.5.
- **H3 (reported).** Real minus fake level per market: CI above 0 -> level-specific; point above 0 -> unclear;
  point at or below 0 -> not the level.
- **H4 (reported).** Net R by calendar year for the pooled primary: how many of the 11 years are above 0.
- **H5 (secondary cells).** US2000 x2 and DE30 PD t0.5/s0.5: pooled net R with CI, no verdict.

## 5. Power

The parent's per-cell trade count is about 1,325 (NQ) and 1,364 (DE30) over 11 years (2016-2026), so 2005-2015
should give a similar count per cell, about 5,000 pooled primary trades, roughly 2,600 effective after the
within-market overlap. The parent's trade-level SD of net R is near 1.0 R. A month-cluster CI half-width of about
0.04 R is expected. The 2016-2026 effect sizes were +0.04 to +0.11 R, so a true effect of that size would be
detected; an effect under about +0.03 R would come out UNDERPOWERED rather than NULL.

## 6. Multiplicity

One primary test (H1). H2-H5 are descriptive and carry no verdict. No cell is chosen on this data.

## 7. Verdicts

- **VALIDATED (out of time):** H1 passes. Wording in the ledger: "positive on 2005-2015 unseen data"; the forward
  recorder still runs to its own verdict (a validated backtest is not a live result).
- **NULL:** pooled CI upper bound below +0.01 R (the rules lost or made nothing, with precision).
- **UNDERPOWERED:** anything else (CI spans 0 with half-width above 0.03 R, or fewer than 2,000 pooled trades, for
  example if the early-years data is thin).
- **CONTEXT** is not available to this study.

## 8. Bug audit before reading the result

1. Session counts by year (a year with under 200 sessions on a market means missing data; report and exclude it if
   under 100, and say so).
2. Bars per session by year (a 1-minute feed thinner than 300 bars in RTH is not a 1-minute feed; report).
3. Reproduce check: run the same script on 2016-2026 from the **new** long files and match the parent's four cells
   within 0.01 R (data path and loader check; the long fetch is a different download of the same feed).
4. Shuffled-path control (the parent's A2 vol-clock shuffle of each session, real prior range) on the four cells:
   expected about 0 net R minus cost; a positive control means a mechanics fault.
5. Lookahead: entry is the break level on the break bar, stop counted on that bar, target from the next bar
   (`feedback_intrabar_lookahead`); next-bar entry reported alongside.

## 9. What changes on each outcome

- VALIDATED: the forward prereg's pre-results note is updated (A2) to record the out-of-time support; still no desk
  or bot wiring without the owner's yes; the Playbook tab shows the out-of-time row.
- NULL: the four cells are recorded as a 2016-2026 feature; the forward test continues as the only live claim; the
  market-stats page's edge-candidate table carries the out-of-time result next to the backward one.
- UNDERPOWERED: reported as such; the forward test stays the judge.

## Amendments

- **A1, 2026-12-13, PRE-RESULTS (fetch still running, no bar read).** Added a reported-only item, **H6: the file's own
  bid/ask spread** (OANDA stores bid and ask candles back to 2004) at session hours, median per year as % of price,
  next to the Dec-2026 cost estimate the headline uses. Descriptive: it says whether the headline cost is too kind to
  the early years. No verdict depends on it. Also fixed the bug-audit 3 command:
  `python scripts/market-stats/oot_2005_15.py --window 2016-01-04 2026-12-11 --tag repro`.

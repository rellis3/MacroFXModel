# bull-steepener-fx: results

**Verdict: UNDERPOWERED.** Pre-registered in `forge/BULL_STEEPENER_FX_PREREG.md` (commit 35e85a1b, pushed before any
setup outcome was computed). Run 2026-12-07. Seed 20261207, B = 5,000. Script: `scripts/bull-steepener-fx/run.py`.
Numbers: `results.json`. Ledger: `bull-steepener-fx`.

## The question

After a large 5-day bull steepening of a country's 2y/10y curve (the market pricing cuts faster than the long end
falls), does its currency weaken against the USD over the next 5 days? This is the one cell that held in both halves
of the exploratory look `yield-trigonometry-explore` (US 1990-2026: −0.12 to −0.17σ√5). Here it is scored on data
that exploration didn't use: the US 1976-1989, and the curves of DE, GB, JP, CA and AU.

## Primary cell (the gate)

| | value |
|---|---|
| Setups (de-clustered, 6 markets) | 579 |
| Pooled effect vs own drift, σ√5 | **−0.047** |
| 95% CI (date-block bootstrap) | [−0.167, +0.065] |
| t (bootstrap SE) | −0.81 |
| Halves (split 2007-11-21) | −0.011 / −0.082 |
| Markets negative | 3 of 6 (gate needs 4) |
| **Gate** | **fails** |

The CI includes effects as large as −0.167, so by the prereg's §5 rule this is `UNDERPOWERED`, not `NULL`. The point
estimate is about a third of the exploration's: the usual shrinkage of an effect picked out of a search.

## Per market (descriptive)

| market | n | effect vs drift | raw mean | after 2y control | BH q 0.10 |
|---|---|---|---|---|---|
| US 1976-89 (USD vs JPY/GBP/CAD) | 76 | −0.064 | −0.078 | +0.088 | no |
| DE (EURUSD) | 120 | +0.042 | +0.060 | +0.053 | no |
| GB (GBPUSD, 5y/10y) | 147 | −0.108 | −0.098 | −0.042 | no |
| JP (JPY) | 99 | +0.059 | +0.046 | +0.016 | no |
| CA (CAD) | 106 | −0.216 | −0.196 | −0.204 | no (p 0.11) |
| AU (AUDUSD, 2013-) | 31 | +0.182 | +0.129 | +0.039 | no |

## Descriptive cells

- **After the 2y change alone** (does the angle add anything beyond the front-end move?): pooled −0.021
  [−0.131, +0.092]. Nothing is left.
- **Mirror, bear flattener** (expected: currency stronger): pooled −0.041 [−0.140, +0.060]. The sign is wrong, and
  the markets are mixed.

## Checks before believing it

- **Signs:** the 5-day correlation of each market's 2y change with its currency's strength is positive for US, DE,
  GB, CA and AU (+0.04 to +0.38). It is −0.04 for JP, where the 2y barely moved under zero rates and yield-curve
  control. The outcome conventions are right.
- **No lookahead:** yields dated t, entry at the next noon New York fix, σ from the 60 days before entry, thresholds
  from the trailing 252 rows.
- **No search:** one scored cell, run once.

## What this means

The one surviving "trigonometry on yields" cell, the bull-steepener angle, does not replicate across six markets
and an unseen US window. Curve shape stays description only and is not a week-ahead FX cue. If the question is
reopened, the route is more markets (CH, SE, NO, NZ) or the lockbox after its evaluation. Re-cutting these won't do it.

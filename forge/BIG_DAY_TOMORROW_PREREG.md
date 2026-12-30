# big-day-tomorrow — after a day far bigger than forecast, is the next day bigger than ITS forecast?

**Pre-registered 2026-12-30, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `big-day-tomorrow` |
| Branch | `main` (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md` -> `big-day-tomorrow` |
| Data | 34 instruments, London sessions 00:00-22:00 from M1 (`analysis/output/forecast_history`), walk-forward chosen forecast rebuilt by `scripts/forecast_history/forecast_pick.py --livetype`, out-of-sample folds 0-5 (2020-08 to 2026-08-20) |
| Seed | `20261230` |
| Uncertainty | stationary bootstrap by date (all instruments of a date drawn together), mean block 20 sessions, B 2000 |
| Scripts / outputs | `scripts/big-day-tomorrow/` -> `analysis/output/big-day-tomorrow/` |
| Harness | own script: it reuses the forecast's own walk-forward code, which the JS harness does not hold |

## 1. The claim

Owner, 2026-12-29: "Is 155% of normal day right? Wouldn't that be able to tell us something about tomorrow? From clustering of volatility?"
Claim: after a session whose range is at least 1.5 times its own forecast median, the next session's range is larger than the forecast made for it that morning, by enough to matter.

## 2. Why it is not already settled

`vol-layer-feedback-confirm-persist` (VALIDATED) says a miss in REALISED VOL carries over by 0.217 of its size, as one straight line over all days. It does not say what happens to the RANGE after the big days alone, in the units a trader uses (how much bigger, how often the 3-in-4 line is passed). `stop-risk-map`, `remaining-travel` are within the day. The chosen forecast already holds yesterday's miss (`res1`) as an input. So the question is what is left over, at the big end, where a straight line could be wrong either way.

## 3. Definitions, fixed in advance

- **Forecast**: the chosen one: persistence + implied vol where it exists that day, else persistence. Walk-forward, widths refit per fold.
- **Big day t**: r_hl(t) / forecast median(t) >= 1.5. Known at 22:00 London on day t.
- **Outcome**: y = log(r_hl(t+1) / forecast median(t+1)), the next session of the same instrument, at most 4 calendar days on. Forecast(t+1) uses data to the evening of t.
- **Effect**: mean y after big days minus mean y after all other days, each y first centred on its instrument's mean. Printed as a percent: exp(effect) - 1.
- **Positive control**: the same number for the plain export (no knowledge of yesterday's miss). It must be above zero with an interval that excludes zero, or the test cannot see carry-over at all and the study is void.
- **Placebo**: the big-day flags moved by a random 30-500 sessions within each instrument (same move for all instruments), 500 times.

## 4. Hypotheses, expectation first

| ID | Hypothesis | Expectation |
|---|---|---|
| H1 | effect > 0 after big days | yes, small (a straight-line carry of 0.2 on a 1.5x day would be about 5 to 9%) |
| **THE GATE** | effect interval above zero; point >= 5%; same sign in 2020-08..2023-07 and 2023-08..2026-08; above the 97.5th percentile of the placebo | |
| **THE MIRROR** | quiet days (range <= 0.6 of the median): next day smaller than forecast? Reported, BH with the slices | |

## 5. Power

Control-day sd of y about 0.35; 34 instruments a day are about 2 independent ones; about 8% of 1,500 dates' rows are expected to be big days and they cluster. Rough SE 0.013, MDE (80%, two-sided 5%) about 0.036 = 3.7%, below the 5% bar: POWERED. Recomputed from the bootstrap SE in the results; if the MDE is above 5% and the gate fails, the word is UNDERPOWERED.

## 6. Multiplicity

One scored cell. Slices, BH q 0.10, description only: >= 2.0; four classes; big Friday to Monday; release day (event tag high) against not; the quiet mirror; how often the next day's 3-in-4 line is passed.

Verdict words: gate met = VALIDATED. Interval above zero but under 5% = CONTEXT ("real, too small to act on"). Interval includes zero and MDE <= 5% = NULL.

## 7. What this does NOT test

Direction. Nothing here says which way the next day goes. No trade is tested and there are no costs in it.

## 7b. QA exemptions

None.

## 8. What each verdict changes

- VALIDATED: the morning sheet says, after a big day, "days after a day like yesterday ran about X% over their forecast", with its count. The lines are not changed (that is `vol-layer` work with its own shadow record).
- CONTEXT / NULL: the sheet says "already in today's forecast" and nothing more.
- UNDERPOWERED: nothing changes.

## Amendments

### A1 — 2026-12-30 — POST-HOC (results seen)
The independent bug audit found that `forecast_pick.py --livetype` applies the live forecast's settings (estimator and event multiplier, fitted to 2025-08-19) to every session from 2020-08. The builder now uses the point-in-time settings of each session. Primary 1.6% -> see RESULTS.md; the gate still fails. Banked as UNDERPOWERED, not NULL: the interval reaches the 5% bar. The slice "event tag high" leaves NFP, CPI and FOMC on the other side, so days with no event at all are reported beside it, description only.

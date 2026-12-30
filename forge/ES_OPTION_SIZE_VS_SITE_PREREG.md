# es-option-size-vs-site: does the price of same-day S&P options beat the site's own range forecasts for the rest of the day?

**Pre-registered 2026-12-30, before any option forecast was scored against a site forecast.** Read beforehand: `es-option-move-size` (same days; the option price beat a chart model
by about 7%), and how noisy the site's forecasts are against each other (`score.py --count`).

| | |
|---|---|
| ID / ledger ids | `es-option-size-vs-site`; banked as `es-option-size-vs-cloud` (V1), `es-option-size-vs-line` (V2), `es-option-size-adds-cloud` (V3) |
| Branch | main (laptop), first pushed on `research/es-option-size-vs-site` so the live site is not restarted for a rules file |
| Register row | `plans/RESEARCH_REGISTER.md`, `es-option-size-vs-site` |
| Data | 124 days, 29 Jun to 23 Dec 2026, the rows of `es-option-move-size`; site forecasts rebuilt by `build.py` |
| Seed | `20261230` |
| Uncertainty | whole-day bootstrap, B = 5000 |
| Scripts / outputs | `scripts/es-option-size-vs-site/`, `analysis/output/es-option-size-vs-site/` |
| Harness | own script: option trades are outside the shared harness |

## 1. The claim
Owner, 2026-12-30: "test if it beats the range forecasts on the site". The option price is what traders pay for the move still to come, so it may know something past prices do not.

## 2. Why it is not already settled
`es-option-move-size` judged the option price against a plain chart model, not the site's forecasts. `multiverse-cloud-range` (validated) beat only a plain clock.
`same-day-iv-range-forward` (running) uses the previous evening's settlement for the whole day, not intraday trades. No study scores an intraday option price against the cloud.

## 3. Definitions
- **Outcome and checkpoints:** as `es-option-move-size`: log of the high-low range of minute closes from the checkpoint (10:30, 11:30, 12:30, 13:30, 14:30 New York) to 15:59.
- **Option:** its expected remaining move from trades in the 10 minutes before the checkpoint. Nothing else.
- **Cloud:** the Multiverse cloud's median remaining range, from its own code and past days only, re-aimed from 22:00 London to the 16:00 New York close (a kindness to it).
- **Chosen line:** the site's chosen daily high-low line, rebuilt with its own js from bars and the VIX close before that morning, plus the range already used that day.
  The rebuild gives the live site's number for 30 Dec exactly (0.94%) and its input is within 2% of the archive on 66 of 87 days (worst 12%).
- **Fair fight:** every forecaster gets the same treatment: one level per checkpoint and one slope per input, fitted on earlier days only, from day 31. 94 test days.
- **Score:** average absolute log error; the result is the percent cut in that error, by day.

## 4. Hypotheses and THE GATE
- **V1** option alone against the cloud alone. **V2** option alone against the chosen line. **V3** cloud and option together against the cloud alone.
- A pass needs ALL THREE: 1. the 98.33% interval (0.05 over three tests) above zero; 2. both halves above zero; 3. above zero without its three best days.

**The mirror**, the site's forecast winning, is read from the same interval and said plainly.

## 5. Power (the site's forecasts against each other)
| Cell | Test days | SE | MDE | Bar | |
|---|---|---|---|---|---|
| V1 | 94 | 0.035 (cloud against chosen) | 0.114 | 0.10 | UNDERPOWERED by design |
| V2 | 94 | 0.035 | 0.114 | 0.10 | UNDERPOWERED by design |
| V3 | 94 | not known without the option | - | 0.10 | decided by its own error |

V1 and V2 can show a clear win; an empty result there will most likely be **UNDERPOWERED**. **NULL** only when the run's own MDE is within the bar and the 95% interval ends below +0.10.

## 6. Multiplicity
Three scored cells, Bonferroni. Described only: against the older daily line, the cloud exactly as served, a plain clock; adding the option to the chosen line and to both together.

## 7. What this does NOT test
Direction; making money; other markets; the spread around the forecast (p75, p90); a whole-day forecast made before the open; the live display itself.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12): option trades were never fitted on any date and the lockbox guards other layers

## 8. What each verdict changes
- **Pass:** "validated in sample" only, then a forward record on the free one-minute capture before any screen changes. The owner decides on any display.
- **Null:** the option price is not added to the site's range forecasts.
- **Underpowered:** said with the size that could still be hiding. No purchase is proposed.

An independent bug audit runs before any verdict is reported.

## Amendments

### A1 - 2026-12-30 - POST-HOC (results seen)
The owner made the QLIKE lines the Desk Terminal's size of day on 2026-12-30, so the chosen line in V2 is no longer the one the terminal shows. The option price is also compared with the QLIKE line
(`qlike.py`, `qlike.json`), as description only. The verdicts are unchanged.

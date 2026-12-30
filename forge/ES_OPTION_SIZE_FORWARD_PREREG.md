# es-option-size-forward: does the price of same-day S&P options keep beating the site's range forecasts on days nobody has seen?

**Pre-registered 2026-12-30, before the first forward session (31 Dec 2026).**

| | |
|---|---|
| ID / ledger ids | `es-option-size-forward`; confirms: es-option-size-implied |
| Branch | main (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md`, `es-option-size-forward` |
| Data | the free one-minute capture (`scripts/ibkr-fop-capture/minute.py`), sessions from 31 Dec 2026. Price: OANDA SPX500 M1 mid closes |
| Seed | `20261230` |
| Uncertainty | whole-day bootstrap, B = 5000 |
| Scripts / outputs | `scripts/es-option-size-forward/record.py`, `analysis/output/es-option-size-forward/`; daily ledger on the laptop, outside the repo |
| Harness | own script: live option quotes are outside the shared harness |

## 1. The claim
Owner, 2026-12-30: "set up the free capture to confirm it". On 94 past days the option price cut the error of the site's own rest-of-day range forecasts by 12% to 13%, just short of its
pass mark (`es-option-size-vs-site`, UNDERPOWERED). Does it hold on new days?

## 2. Why it is not already settled
That study was one stretch of 2026, and its audit found that two Fed days made up 43% to 48% of the lead: without Fed days it was 6% to 8%. `same-day-iv-range-forward` uses the previous evening's settlement.

## 3. Definitions, frozen
- **Outcome and checkpoints:** as `es-option-move-size`: log high-low range of minute closes from 10:30, 11:30, 12:30, 13:30 and 14:30 New York to 15:59.
- **Option:** the median implied vol of the last prices, within 0.3% of the future, in contracts that traded in each of the 10 minutes before the checkpoint, as an expected remaining move. The feed runs
  late; the delay is measured each day by matching the future to the index (10 minutes on 29 and 30 Dec). On 18 December days, one price a minute gave the same reading as every trade (log correlation
  0.9996, median ratio 0.999).
- **QLIKE line:** the Desk Terminal's size of day since 30 Dec 2026, the site's own route, from closes before the day, plus the range used so far.
- **Cloud:** the Multiverse cloud's median remaining range, its own code, re-aimed at the New York close.
- **Fair fight:** one level per checkpoint and one slope per input, fitted on every earlier day, starting with the 124 days already studied. Only forward days are scored.
- **A day counts** when all five checkpoints have at least 7 minutes and 10 prices. Holidays and early closes are left out. A missed day is listed with its reason, never filled.

## 4. Hypotheses and THE GATE
Judged in order, each only if the one before passes: **F1** option against the QLIKE line; **F2** option against the cloud; **F3** QLIKE line plus option against the QLIKE line.
A pass needs ALL THREE: 1. the 95% interval of the cut in error is above zero; 2. above zero without its three best days; 3. **above zero on ordinary days, with Fed decision days left out**.

**Two looks, no others:** at 130 days (about 9 July 2027) and, if F1 has not passed, at 250 days (about 30 December 2027). Each uses 2.5% on the winning side, 5% in all. The script refuses to score
early; `--status` shows only how many days are in. **The mirror**, the site's forecast winning, is read from the same interval.

## 5. Power
| Look | Days | SE (from the 94 days, scaled) | MDE | Chance of passing gate 1 if the true lead is 12% | if it is 6% |
|---|---|---|---|---|---|
| 1 | 130 | 0.048 | 0.134 | about 70% | about 25% |
| 2 | 250 | 0.034 | 0.096 | about 94% | about 40% |

So a lead the size seen on ordinary days may well stay unproven. If a gate fails: **NULL** when the interval ends below +0.10, otherwise **UNDERPOWERED**.

## 6. Multiplicity
Three cells in a fixed order; two looks, split evenly. Everything else is description.

## 7. What this does NOT test
Direction; making money; other markets; the spread around the forecast; a forecast made before the open; the live delay a user would face.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - forward record: every scored day is after the lockbox cut on purpose

## 8. What each verdict changes
- **Pass:** offered to the owner as an input to the site's rest-of-day range. No screen changes without a yes.
- **Null / Underpowered:** no screen uses it, and the capture's cost in quote lines is put to the owner.

## Amendments

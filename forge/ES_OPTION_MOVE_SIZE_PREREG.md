# es-option-move-size: does S&P option trading say how big the rest of the day's move will be?

**Pre-registered 2026-12-30, before any outcome was computed.** Only the sample size and the noise from shuffled days had been read (`score.py --count`).

| | |
|---|---|
| ID / ledger ids | `es-option-move-size`; banked as `es-option-size-implied` (H1), `-volume` (H2), `-putcall` (H3), `-net` (H4), `-pin` (H5) |
| Branch | main (laptop), first pushed on `research/es-option-move-size` so the live site is not restarted for a rules file |
| Register row | `plans/RESEARCH_REGISTER.md`, `es-option-move-size` |
| Data | Databento ES option trades owned already, expiring the same day, 29 Jun to 23 Dec 2026, 124 days. Price: OANDA SPX500 M1 mid closes |
| Seed | `20261230` |
| Uncertainty | whole-day bootstrap, B = 2000; every outcome ends the same day |
| Scripts / outputs | `scripts/es-option-move-size/`, `analysis/output/es-option-move-size/` |
| Harness | own script: option trades are outside the shared harness |

## 1. The claim
Owner, 2026-12-30: "test if it says how big the day's move will be". The mechanism behind it: when customers buy options, dealers who sold them must chase price, which makes
moves bigger; when customers sell, dealers lean against price and moves shrink. The video sent with it (ASND, 29 Dec) says puts holding at double the gamma of calls came before a fall.

## 2. Why it is not already settled
No banked study uses option TRADES to forecast size. `gex-range-es` (validated) and `gex-range-iv` (underpowered) used open interest and the next session, and implied vol took
64% of the effect, so implied vol is a control here. `near-atm-oi-range` (null) is open interest too. The five es-option/es-strike studies on these days scored direction only.

## 3. Definitions
- **Checkpoints:** 10:30, 11:30, 12:30, 13:30, 14:30 New York. Every measure uses only trades before the checkpoint, including the gap between option strikes and the index.
- **Outcome:** log of (highest less lowest minute close, from one minute after the checkpoint to 15:59) over price.
- **What the chart already knows (controls):** the checkpoint, the last 1, 5 and 20 sessions' realised vol, realised vol since the open, over the last hour, range so far, Fed days.
- **H1 implied:** the at-the-money same-day option price as an expected remaining move (median implied vol of trades in the last 10 minutes within 0.3% of price).
- **H2 volume:** contracts so far against the last 20 sessions at the same time (10 to start).
- **H3 putcall:** log2 of put gamma over call gamma, from volume so far. The video's measure.
- **H4 net:** buyer-led less seller-led gamma, over all gamma. The dealer-hedging claim.
- **H5 pin:** share of the day's contracts at strikes within half an expected move of price. The concentration claim.
- H2 to H5 have the chart controls AND the option price as controls: they must add something the price of the option does not already say.
- **Effect:** percent change in the remaining range for a one-standard-deviation surprise in the measure.
- **Control:** the measure moved to other days, whole days shuffled, 2,000 times.

## 4. Hypotheses and THE GATE
Two-sided. Each judged alone; a pass needs ALL FIVE: 1. shuffle p at most 0.01 (0.05 over five tests); 2. 95% interval clear of zero; 3. both halves the same way; 4. same way
without the three days that help it most; 5. forecasting each day from earlier days only (from day 50), the error is smaller with the measure than without.

Theory's signs: H1 up, H4 up, H5 down. H2 and H3 have none. **The mirror** is the other sign, and it is in the test.

## 5. Power (shuffled days only)
| Cell | Days | Shuffle sd | MDE | Bar | |
|---|---|---|---|---|---|
| H1 | 124 | 0.023 | 0.078 | 0.10 | POWERED |
| H2 | 114 | 0.027 | 0.092 | 0.10 | POWERED |
| H3 | 124 | 0.021 | 0.071 | 0.10 | POWERED |
| H4 | 124 | 0.022 | 0.074 | 0.10 | POWERED |
| H5 | 124 | 0.021 | 0.072 | 0.10 | POWERED |

The run restates the MDE with the larger of the shuffle and bootstrap errors. If a gate fails: **NULL** when that MDE is within the bar and the whole interval lies inside plus or
minus 0.10, otherwise **UNDERPOWERED**.

## 6. Multiplicity
Five scored cells, Bonferroni. Described only: H2 to H5 without the option price as a control; each checkpoint alone; and the video's rule (puts at least double calls at this
checkpoint and the one before): the range that followed, and how often price fell.

## 7. What this does NOT test
Direction; whether buying or selling the option makes money; next-day range; later expiries; SPX or SPY options; the desk's own range forecasts.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12): option trades were never fitted on any date and the lockbox guards other layers

## 8. What each verdict changes
- **Pass:** "validated in sample" only, then a forward record on the free one-minute capture. No desk change.
- **Null:** the desk does not use that measure to size a day. No more data is bought for it.
- **Underpowered:** said with the size that could still be hiding. No purchase is proposed.

An independent bug audit runs before any verdict is reported.

## Amendments

### A1 - 2026-12-30 - POST-HOC (results seen)
Demotion. H1 passed all five gates above, but its interval [0.078, 0.173] starts below the 0.10 bar, and the repo's QA gate does not let such a cell be banked as validated. H1 is banked as **CONTEXT**.
Cells that are only described no longer carry a verdict word.

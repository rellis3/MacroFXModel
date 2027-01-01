# EA Forex LAB: ADX with +DI / -DI as a signal filter (12 s reel)

- **Source:** EA Forex LAB (Facebook reel, posted 2026-12-30), https://www.facebook.com/share/r/1e599g25dt/
- **Lane:** informational. Same publisher as the open-source "DAX Evening Flow" EA tested in `dax-evening-flow`.
- **Processed:** 2027-01-01. Audio is a music track with no speech; the content is the caption only. On-screen text was not read.

## Lesson
A trade signal can be filtered by trend strength (ADX) and trend direction (+DI against -DI) so an algorithm skips weak signals in sideways markets, and the thresholds should come from backtesting, not convention.

## Approach
None shown: no rule, threshold, market, timeframe or result.

## Claims
| # | Claim (EA Forex LAB, caption) | Status |
|---|---|---|
| 1 | "Combining ADX with +DI and −DI allows algorithmic trading systems to evaluate both trend strength and direction, potentially filtering out weak signals during sideways market conditions." | **PARTLY ON FILE.** ADX itself is untested here. The same question with other trend-strength gauges is on file: `snr-state-rules` (null, powered: a trend rule earns no more after a clean state than a noisy one, day / week / month, 14 markets), `snr-state-path` (null: a clean 63-session reading does not carry to the next day or week), `ema-regime-line-filter` (null: EMA stack as a filter on line trades). ADX is a smoothed version of the same thing the signal-to-noise state measures. |
| 2 | "The key is to validate these filters through robust backtesting rather than relying on conventional thresholds alone." | Method point, ALREADY DO (prereg, placebo filter, parameter neighbourhood in `validation-checklist`). Fitting the threshold on the backtest is the risk it does not name. |

## What we could learn
Nothing new about markets. A filter has no edge of its own: it needs a primary signal that already pays, and the test is the filter against a random filter that keeps the same share of trades.

## Research ideas
Not carded. No primary signal is named, so there is nothing to attach the filter to. If one of our own systems with a positive record is ever short of a chop filter, ADX/DI could be one arm of that study, with the signal-to-noise state and a random filter beside it.

## Routes
Nothing new (trend-strength filters on file under `snr-state-*` and `ema-regime-line-filter`).

## Quotes
"Not every trading signal deserves a trade."

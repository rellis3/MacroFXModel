# oi-line-close-entry: rules fixed before the run (2026-12-05)

**Exploratory, not pre-registered.** Owner's question, 2026-12-05: with the data from our own OI scrapes, can we test
entering long / short when a 1-minute candle closes above / below an OI line, or on a retest of the line?

## Data

- **Lines:** every nightly QuikStrike capture in `oi_recon/out/<date>/quikstrike` (2026-07-31 to the last capture with
  M1 cover), replayed through `scripts/oi-level-map/replay_levels.mjs` (the same `buildOIEntry` -> `buildOiProfile` code
  the indicator uses), so each day's lines are the ones the chart drew that morning.
- **Line types scored:** `call_wall`, `put_wall` (all ranks), `zero_gamma`, `gex_flip`, `max_pain`. Other types are run
  and reported, not scored.
- **Price:** OANDA M1 mid, `VolRangeForecaster/data/m1` (extended to 2026-12-03). 11 instruments: EUR/USD, GBP/USD,
  USD/JPY, AUD/USD, USD/CAD, USD/CHF, gold, NAS100, SPX500, US30, US2000.
- **Day move `m`:** the replay's `dayMove` (ATM IV x spot / sqrt 252), fallback `rm`. Known before the window opens.

## Window

From the first M1 bar after the capture time to 21:00 UTC of the trading day the capture serves (a morning capture:
the same UTC date; a capture at or after 12:00 UTC: the next weekday). Open trades close at the window's last bar close.

## Rules (one trade per line per rule per day)

- **Side at start:** the line's side relative to the window's first bar open.
- **A. Close-through (follow):** the first M1 close on the other side of the line from the start side. Enter at the
  NEXT bar's open, in the direction of the close (closed above -> long, below -> short).
- **B. Retest:** after A's trigger, the first later bar whose wick comes back to the line (long: low <= line; short:
  high >= line), then the first bar from that one on that closes back on the break side. Enter at the next bar's open.
  Cancelled if any bar closes beyond the stop before the entry.
- **Stop:** line -/+ 0.15 m (on the far side of the line). **Target:** 1.5 x the entry-to-stop risk. Skipped (and
  counted) if the entry is not at least 0.05 m on the right side of the stop.
- **Fill honesty:** nothing is decided on the bar it is triggered by; entries at the next open. In a bar that touches
  both stop and target, the honest result is the stop; the optimistic one (target) is reported beside it. **Headline =
  honest.**
- **Costs:** one `pylego.costs.default_spread` per round trip, charged in R.

## Placebo

The same lines shifted +0.25 m, -0.25 m, +0.5 m, -0.5 m, same rules, same days. A placebo line within 0.1 m of any
real scored line that day is dropped.

## Answer

Average R per trade, real minus placebo, per rule, with a 95% interval from a bootstrap that resamples whole dates
(B = 2000, seed 20261205). Split by line type and instrument class (FX / gold / indices) as description.

Reading it: a rule that wins on the real lines and on the shifted ones has nothing to do with OI. Only real minus
placebo above zero, with the interval clear of zero, says the OI line matters.

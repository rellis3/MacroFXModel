# River stops: does the Multiverse river's width set better swing-book stops than a fixed 2.5 sigma?

Owner go 2026-12-12 ("Yes"). This builds on the Multiverse Q4 result (VALIDATED 2026-12-12): the river forecasts the rest of today's range better than a plain clock. Here we test whether that width helps where width matters: the stop.

## Trades
- **Source:** the v2 swing-book replay (`js/core/swingBook.js`, reproduced 2026-12-12; `analysis/output/multiverse-engine/swingbook-stress/`).
  - Primary: closed risk trades (not watch-only) entered 2023-01-02 to 2026-08-21.
  - Secondary: 2016-11-07 to 2019-12-31, where M1 exists. This window is in-sample for the engine's rules and is reported only.
- **Markets:** those with an M1 file and a Multiverse library: the 15 FX pairs the replay holds and gold (XAUUSD = GOLD).
  - Silver, platinum, energy and copper are left out (no library).
- Each trade keeps its side, entry date, risk % and tested hold:
  - FX HIGH/MEDIUM: 3 sessions;
  - LOW: 5 sessions;
  - metals: 20 sessions.

## Simulation (both arms identical except the stop)
- **Prices:** M1 mid bars from `data/m1_bidask`.
- **Entry:** the first M1 open at or after London 00:00 on the entry date.
- **Exit:** the first M1 bar whose low (long) or high (short) reaches the stop. The fill is the stop price, or the bar's open if it opened through the stop. Otherwise the exit is the open at London 00:00 after the hold.
- **R per trade:** side x (exit / entry - 1) x 100 / stopPct - cost.
  - The cost is 0.03 sigma per trade (the RESULTS.md estimate), in R: 0.03 x sigmaPct / stopPct.
  - Risk per trade is the trade's riskPct in both arms. A wider stop means a smaller position.
- **Base arm:** the trade's own stop, 2.5 x 20-day sigma (stopPct from the replay).
- **River arm:** base stop x ratio.
  - ratio = the river's median remaining range at London 00:00 of the entry day divided by the clock's median, clamped to [0.5, 2].
  - River: Multiverse weights, k = 0, library days strictly before the entry date.
  - Clock: equal weights, same days.
  - So the stop widens on days the river expects to travel further than usual and tightens on quiet ones. No parameter is fitted.
- A trade whose entry date has no library session (holiday, missing data) is dropped from both arms.

## Criteria (primary window), fixed before running
1. **Fewer stop-outs:** river stop-out rate below base. Paired, with a date-block bootstrap 95% CI of the difference below 0.
2. **R not worse:** mean R per trade, river minus base. The bootstrap 95% CI lower bound is above -0.02 R.
3. **Drawdown not worse:** equity in % (riskPct x R, booked on the exit date) through the stress tool (`scripts/multiverse-engine/stress_book.py`, 10,000 ten-year universes, seed 20261212). The river's median max drawdown is at or below base's.

**Verdict:**
- **VALIDATED:** all three hold.
- **NULL:** any one fails.
- **UNDERPOWERED:** fewer than 300 trades in the primary window, or fewer than 40 base stop-outs.

Description either way: the clamp's hit rate, R by ratio tercile, and the secondary window.

## Bug audit before any verdict
- **Alignment:** entry = the replay's entry date at London 00:00.
- **Lookahead:** the river uses library days before the entry date only, at k = 0.
- **The base arm reproduces the replay:** stop-out rate and mean R are within sampling noise of the replay's own trades.
- **Control:** ratio forced to 1 must give the base arm exactly.
- **NaN count.**
- **Costs on.**

## RESULTS
(pending)

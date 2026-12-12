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

## RESULTS (run 2026-12-12, `analysis/output/river-stops/results.json`)
**NULL.** Criterion 1 fails; 2 and 3 hold. Not underpowered (891 trades, 144 base stop-outs).

| Primary 2023-01 to 2026-08 (891 trades, 15 FX + gold) | Base 2.5σ | River stop | Difference [95% CI] |
|---|---|---|---|
| Stop-out rate | 16.2% | 16.0% | −0.1 pt [−1.0, +0.6] (needs CI < 0: **fails**) |
| Mean R after cost | +0.013 | +0.013 | +0.000 [−0.004, +0.006] (needs lower > −0.02: holds) |
| Median 10-year max drawdown (10,000 universes) | 14.3% | 14.1% | no worse (holds) |

- Secondary 2016-11 to 2019 (in-sample for the engine's rules, reported only): stop-outs 14.5% → 13.7%, −0.8 pt
  [−1.4, −0.2]; mean R +0.002 [−0.001, +0.006].
- **Why it is null (decomposition).** The river hardly moves the stop: river/clock ratio median 1.006, 10th-90th
  percentile 0.95 to 1.06, never clamped. At London 00:00 nothing of today has traded, and the river's kernel (volume momentum,
  calendar, weekday) adds little to σ, which is already in the 2.5σ. It also forecasts one session, while these
  holds run 3 to 20. The ratio still ranks stop risk: base stop-outs by ratio tercile were 12.8% (narrow), 17.2% (middle)
  and 18.5% (wide). That is an observation, not a test. A stronger scaling would be a new prereg, not a retune of this one.
- **Bug audit:** the ratio-1 control reproduces the base arm on every trade (asserted); no NaN. Dropped: 187 trades with no M1 or
  library (silver, platinum, energy, copper, as registered), 4 with under 60 library days. Base vs replay exit reason agrees on 90%.
- **Finding from the audit (affects other work):** the v2 replay's FX bars are built from midnight prices only
  (`h = l = open`, `swingbook-stress/scripts/replay_trades.mjs` line 17), so the replay never saw intraday FX stop touches. On
  the same trades M1 stops FX out 15.4% of the time vs the replay's 5.3%; metals agree (30% vs 32%). Mean R per trade is
  +0.013 on M1 vs +0.042 in the replay. The swing-book stress (CONTEXT, banked earlier today) used replay P&L and so flatters
  FX; its README now says so. The 70 extra FX stops not explained by the entry day are spread across the day (no 22:00
  rollover cluster), so they are real touches, not spread spikes.
- Runs: the first launch was stopped after an hour (pandas per-row date formatting) and relaunched with a vectorised London
  date (checked identical to the old method on three bars and the BST boundary); a reporting-column clash was fixed after the
  simulation. No numbers were seen before the final run.

# gold-line-tick-check: results (exploratory, not pre-registered)

Scripts `scripts/gold-line-tick-check/` (`hours.py` → `fetch.py` → `tick_sim.py`), `results.json`, `log.txt`,
`trades_tick*.parquet`. Ticks: Dukascopy XAUUSD spot, free; 2,641 UTC hours cached outside the repo
(`%LOCALAPPDATA%\MacroFXModel\dukascopy`).

## Method

The tested system's own engine (`entry_rules.sim2`, unchanged) runs on a tick path instead of M1 bars:
- inside each GC minute, the spot mid-tick path is mapped linearly onto that minute's GC low–high, with the GC open
  first and the GC close last;
- so every M1 high and low (every poke) is kept, and only the order inside the minute comes from ticks;
- a fill needs a tick back at the line after the poke, so there's no intrabar lookahead;
- lines, stops, the VWAP target and costs are as tested;
- 97% of trades have ticks at the arm, fill and exit minutes.

**Validation:** where a minute closed within its range agrees between spot ticks and GC with a correlation of 0.89.
Spot is a proxy for GC ticks.

## Result

| | IS R a trade (n) | OOS R a trade [90% CI] (n) | OOS total, w/o top 1% | PF |
|---|---|---|---|---|
| M1 as tested (arming-minute close, lookahead) | −0.085 (333) | +0.302 (749) | +226R, +104R | |
| **Tick path** | **−0.173 (354)** | **+0.076 [−0.074, +0.195] (814)** | +62R, −71R | 1.09 |
| **Tick path + VWAP 2σ filter** | −0.113 (316) | +0.127 [−0.061, +0.274] (689) | +87R, −22R | 1.15 |

By year:
- tick path: 2021 −0.03, 2022 −0.35, 2023 +0.10, 2024 −0.08, 2025 +0.19, 2026 +0.13;
- with the VWAP filter: 2021 +0.07, 2022 −0.33, 2023 +0.15, 2024 −0.06, 2025 +0.26, 2026 +0.22.

With ticks, same-minute fills earn +0.07 OOS (532 trades), the same as later fills (+0.08). Under M1 they showed +0.64.

## Reading

- **The M1 edge was the lookahead.** With the order inside each minute taken from ticks, the system falls from +0.30
  to +0.08R a trade OOS. That's inside the fair-fill bounds (−0.03 to +0.10) and close to the close-confirm entry
  (+0.09).
- **Not a system:**
  - IS loses;
  - the OOS 90% CI includes zero;
  - the total without the best 1% is negative;
  - 2022 and 2024 lose.
- The VWAP filter lifts every version by about +0.05R, but nothing reliable is left to lift.
- The spot proxy could differ from GC ticks in detail. Databento GC trades for just these minutes would settle it for
  a small cost (quote first). The result agrees with three independent honest versions, so a reversal is unlikely.

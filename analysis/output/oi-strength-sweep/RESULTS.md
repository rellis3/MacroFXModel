# oi-strength-sweep — results (EXPLORATORY, not pre-registered)

Owner question, 2026-12-28: do option levels above a strength cut-off react when price first touches them?
Run 2026-12-28. Seed 20261228, B = 2000, 500 random-level draws, 20 other-day price paths. No verdict word: an exploratory sweep cannot be banked.
Scripts: `scripts/oi-strength-sweep/` (`prep.py`, `sweep.py`, `checks.py`); touches and outcomes are `scripts/oi-strike-cross-section/build.py`, unchanged.
The cut-offs were committed (`fea02475f`) before any outcome was computed. 17 cut-offs x 3 outcomes x 2 scopes = 102 cells, 90 with 40+ flagged touches.

Data: own nightly captures, 11 markets, 88 dates, 2026-08-21 to 2026-12-23, 838 market-days, 2,051 first touches. Weeklies and same-day expiries included.
Both known capture faults handled: days to expiry from the settlement term table (DATA_SPEC #30), roll-week market-days left out (#31, 94 records).
Highs and lows: OANDA M1 mid bars as stored, no filled bars.

## What it shows

1. **Hold or break: no cut-off separates.** Every cut-off leans the same way (strong levels held 2 to 8 points more often) and none is distinguishable from zero.
   Closest: the session's largest level held 55.7% against 48.4% for the rest, +7.2 points [-0.8, +15.0], 183 touches.
2. **Bounce: nothing.** Where price closed 60 minutes after the touch, relative to the level, is zero at every cut-off (all intervals straddle zero, largest estimate 0.03 sigma).
3. **Size of the next hour's move: larger after a dominant level, in either direction.** This is the only place the sweep found anything. 5 of 90 cells survive Benjamini-Hochberg at 10%, all on this outcome.

| Scope | Cut-off | Flagged touches | Next-hour range vs other levels | 95% CI | Random level, same session | Percentile vs random | Halves | Without best 3 dates |
|---|---|---|---|---|---|---|---|---|
| all | gamma share 20%+ | 259 | +10% | [+2, +18] | +4% | 97 | +4 / +13 | +7% |
| all | gamma share 40%+ | 65 | +15% | [+4, +25] | +8% | 90 | +7 / +21 | +11% |
| all | OI share 20%+ | 274 | +11% | [+3, +19] | +5% | 98 | +4 / +15 | +6% |
| all | OI share 30%+ | 135 | +15% | [+4, +25] | +8% | 95 | +7 / +20 | +8% |
| indices | gamma share 20%+ | 58 | +21% | [+6, +35] | +7% | 100 | +11 / +28 | +16% |
| indices | OI share 20%+ | 71 | +18% | [+6, +31] | +7% | 99 | +10 / +25 | +14% |

(Log effects shown as rough percentages. "all gamma share 20%+" did not itself survive the correction, p 0.018; it is shown for the dose pattern.)

## How far to trust point 3

- About half of it is the kind of day, not the level: handing the flag to a random other level of the same session gives +4% to +8%.
  The real figure beats that control clearly on indices (99th to 100th percentile) and only loosely on the widest cut-offs (90th to 95th).
- It is not round numbers or the time of day: controlling either moves the estimates by under 0.02.
- It is not one market: leaving any one out keeps the sign and most of the size. It shrinks by a third to a half without the three best dates (16 Sep, 5 Nov, 25 Nov).
- **It is not Nasdaq, S&P or gold.** A level holding 20% of the day's gamma almost never exists there: 2, 3 and 2 flagged touches. The flagged touches are the currencies, the Russell and the Dow,
  where the futures-option book is thin and one strike can dominate.
- On the 2020 to 2026 history the same idea (30%+ of gamma) gave +5.5% against +5.3% for a random level, i.e. nothing beyond the day. That history has no weeklies. This run has, on 88 dates.
- 102 cells were looked at. Five survivors at a 10% false-discovery rate is a lead for a pre-registered forward test, not a finding.

## Not checked

- The full US index and ETF option book (the walls a TradingView indicator draws). CME futures options only.
- Any trade on it: a larger range with no direction and no hold is a width statement. No costed rule was tested.
- An independent code audit of this run. The touch and outcome code is the parent study's, which was audited (300 touches recomputed, 0 mismatches); `sweep.py` and `checks.py` are new and unaudited.

Full table: `results.json` (every cell, including those with too few touches). Stress checks: `checks.json`.

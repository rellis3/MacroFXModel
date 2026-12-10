# oi-wall-building-forward: RESULTS (2026-12-10)

**Verdict: NULL.** The pointer did not survive unseen data. Walls whose open interest was being built did not hold a first touch
more often than placebo levels. They held slightly less often.

Pre-registration: `forge/OI_WALL_BUILDING_FORWARD_PREREG.md` (2026-10-31; amendment A1 on 2026-12-10, written before any forward
outcome was computed, records the price tail only). Scripts: `scripts/oi-level-map/` with env overrides (defaults unchanged).
Seed 20261031, date-clustered bootstrap, 10,000 reps.

## Sample

Nightly QuikStrike captures from 2026-10-19 to 2026-12-09: **31 London dates**, 11 instruments, 339 instrument-sessions with a fresh
capture (66 dropped as stale: the book's as-of date was not the previous trading day, mostly Mondays). Prices: OANDA M1 mid
(`data/m1_bidask` to 2026-10-19/20, then `data/m1_forward`, seam check max relative difference 0.0 on the overlap day).

## The gate (one cell)

| | resolved touches | held (bounce) | rate |
|---|---|---|---|
| Building walls (OI +3% or more) | 193 (200 touched, 7 unresolved) | 99 | **51.3%** |
| Placebo levels (same days) | 2,910 (3,054 touched) | 1,694 | **58.2%** |

**Difference −6.9pp, 95% interval [−13.8, +0.0].** Required: lower bound above 0 and at least +3pp, with 150 or more building
touches. The touch count is met (200), so this is a powered result. Both halves are negative (−7.2pp before 2026-11-12, −7.0pp after).
The pointer was +7.6pp [+1.7, +13.2] on 191 touches from July to mid October.

## The mirror

Flat walls (OI change within ±3%): 58.5% vs 58.2%, **+0.3pp [−10.4, +10.3]**, below the +3pp ceiling. Flat walls are ordinary
prices, as `wall-placebo` found.

## Reported, not gated

- Unwinding walls: 7 touches, too few to read.
- By regime (all walls): BREAKOUT −6.3pp [−16.5, +3.3] (183), PIN −1.0pp [−10.9, +9.2] (136).
- By strength (all walls): weak −14.7pp [−26.9, −2.2] (73), mid +1.1pp (60), strong −1.7pp [−10.4, +6.6] (186). The weak-wall
  cell was not predicted and is one of many descriptive cells: a hint only.
- Net R after costs was not computed: with no bounce edge there is nothing to trade.

## Bug audit (before calling the null)

- Same replay and scoring code that produced the pointer; only the date filter, output folder, seed and reps changed (env overrides).
- Levels come from the indicator's own build (`buildOIEntry` then `buildOiProfile`), with day-over-day OI chained from July so
  `chgPct` is what the chart showed live.
- Spot at the capture = the M1 mid at the capture time; event window starts one minute after the capture (no lookahead).
- Stale books dropped by the as-of check; no session lacked sigma or prices.
- Control: the placebo arm is scored by the same code on the same days; the flat-wall mirror sits on the placebo rate, so the machinery
  does not create a wall effect by itself.

The audit is clean, so the null stands.

## What it changes

Per the prereg (§8): the pointer is a chance cell and is retired. The OI Profile does not mark building walls as stronger. With
`wall-placebo`, `oi-profile-lines` and `oi-profile-gold-history`, the OI walls are places price may reach, not reaction levels.

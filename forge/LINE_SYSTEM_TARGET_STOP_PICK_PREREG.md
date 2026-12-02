# LINE_SYSTEM_TARGET_STOP_PICK: pre-registration

| | |
|---|---|
| Slug | `line-system-target-stop-pick` |
| Date | 2026-12-01 |
| Seed | 20261201 |
| Owner go | 2026-12-01 ("if vwap isnt good for eurusd then a dynamic tp based on an asset's strongest analysis"; plan approved "Yes") |
| Scripts | `scripts/line-system-target-stop-pick/run.py` (reuses `scripts/line-system-tick-3mkt/run.py` and `gold-rolling-mae-window`) |
| Outputs | `analysis/output/line-system-target-stop-pick/` |
| Verdict ceiling | UNDERPOWERED (the 2023–26 years have been seen many times for this system; ticks are a spot/CFD proxy) |

## Question

Jordan's 8-line system loses on EUR/USD and is flat on Nasdaq with his VWAP target and the rolling-MAE stop. The
line-fill-path study found that the real lines beat fake lines on getting halfway to VWAP and on the best move, but not
on reaching VWAP, and that EUR/USD's 13-tick median stop makes costs 0.26R a trade. If each market picks its own
target and stop from a fixed menu, **using 2021–22 only**, does the picked pair make money in 2023 → 2026-08-21, beat
the same pick made on fake lines, and beat Jordan's own setup on that market?

## Menu (per market, 10 pairs, all fixed before any result)

Stops:
- **R (current):** rolling median MAE per line, the market's window (GC 2m, NQ 2m, 6E 1m), as line-system-tick-3mkt.
- **Σ (σ-scaled):** pooled median MAE/σ ratio over the window that scored best σ-scaled in gold-rolling-mae-window A3
  (GC 12m, NQ 1m, 6E 12m), times that session's σ forecast. Floor 5 ticks, as now.

Targets:
- **T1 VWAP line, fixed at the fill** (Jordan's target; tmode 2).
- **T2 VWAP ± 0.5σ_v, fixed at the fill** (tmode 1).
- **T3 previous-day POC** if on the profit side, else T2 (tmode 4).
- **T4 rolling MFE per line:** entry ± the rolling median favourable excursion of that line's past first touches.
  Excursion from the touch to the earlier of 22:00 London or price trading through the next line out (the same cap
  the MAE uses). Same window and pooling rule as the stop it is paired with (per line for R, pooled MFE/σ × today's σ
  for Σ). Values known before the session.
- **T5 halfway to VWAP:** entry + 0.5 × (VWAP at the fill − entry), fixed at the fill. If VWAP is not on the profit
  side, the T2 rule applies, as for T1.

Everything else is frozen as in line-system-tick-3mkt: Jordan's 8 lines, his poke-retest entry and chase rule, BE off,
tick fills (Dukascopy path inside each futures minute), costs, session 00:00–22:00 London, 20 same-year shuffled-line
runs (stops and MFE rebuilt from the shuffled lines).

## The pick (primary)

For each market: the pair with the highest 2021–22 avg R per trade among pairs with ≥ 100 trades in 2021–22. Ties go
to the earlier pair in the order R-T1, R-T2 … Σ-T5. Only that pair is scored on 2023 → 2026-08-21. The same rule is
applied inside each fake-line run (pick on its 2021–22, score its 2023–26), giving the placebo distribution of a
*picked* pair.

Secondary (descriptive, no verdict): a walk-forward pick (each year 2023–26 uses the pair best on all earlier years
from 2021), and the full 10-pair table for both periods.

## Gates (per market)

- G1: OOS avg R > 0 with the 90% day-block CI lower bound > 0 (63-session blocks, B 2000).
- G2: OOS total R without the best 1% of trades > 0.
- G3: OOS avg R above the 95th percentile of the 20 fake runs' picked pairs.
- G4: both OOS halves (2023–24, 2025–26) > 0.
- G5: if the pick is not Jordan's setup (R-T1), the paired OOS difference picked − R-T1 has its CI lower bound > 0.

All gates pass → UNDERPOWERED (the ceiling). Any fail → NULL. A pick with < 100 OOS trades → UNDERPOWERED. Three
markets: BH q = 0.10 over the G1 p-values.

## What each answer would mean

- Pass on EUR/USD or Nasdaq: a market-specific target/stop rescues the turn the lines carry. Next would be the
  holdout (after 2026-08-21), once, with the owner's go.
- Gold keeps R-T1 and passes nothing new: Jordan's setup stays the gold system.
- All NULL: the target and stop are not what holds the system back on these markets.

## Checks before the run (data only, no outcomes)

- Positive control: R-T1 and R-T2 reproduce line-system-dynamic-vwap vwap_fix and base exactly on all 3.
- T4 and Σ values are built from sessions before the one they apply to; checked by recomputing one session by hand.

## Amendments

- **A1 (PRE-RESULTS, 2026-12-01, before any R was seen): wording and seeds.**
  (1) When the VWAP-based target is on the loss side at the fill, the engine sets no target for T1 (exit at the stop or
  22:00), as in every earlier run; it does not fall back to T2 as the Menu text said. T5 uses its formula, so it
  behaves the same way. (2) The 20 fake-line shuffles use the same seed as line-system-tick-3mkt (20261131), so the
  fake runs match the earlier ones; the study seed 20261201 drives the bootstrap. (3) Checks done before the run:
  R-T1 and R-T2 reproduce line-system-dynamic-vwap vwap_fix and base trade for trade on gold (1,163 each); the T4
  value for hlH75 at one session equals the hand-computed median of earlier touches' MFE. Only trade counts,
  target-exit shares and tick coverage were printed; no R.

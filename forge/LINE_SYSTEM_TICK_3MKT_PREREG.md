# LINE_SYSTEM_TICK_3MKT: pre-registration

| | |
|---|---|
| Slug | `line-system-tick-3mkt` |
| Date | 2026-11-30 |
| Seed | 20261130 |
| Owner go | 2026-11-30 ("yeah lets try it then", after the run brief and the Ken #555 comparison) |
| Scripts | `scripts/line-system-tick-3mkt/` |
| Outputs | `analysis/output/line-system-tick-3mkt/` |
| Verdict ceiling | UNDERPOWERED |

## Question

Jordan's order: compare gold, Nasdaq and EUR with the same system. Does Jordan's 8-line system, with honest tick fills,
make money on GC, NQ and 6E? And do two of Ken's #555 ideas help it when added as separate, removable layers?

- **Layer B (daily bias):** our bias engine (the dashboard macro score, which includes COT as its positioning driver),
  replayed point-in-time with the issue at 00:00 London, the session open (the `bias-day-trade` rebuild of
  `scripts/bias-engine-backtest`, label `dir_adj`). Bullish day: longs only (lower lines). Bearish day: shorts only.
  Neutral day: no trades. The daily labels used are saved in `analysis/output/line-system-tick-3mkt/bias_daily.csv`.
- **Layer P (previous-day POC target):** the target is the previous London session's volume-profile point of control
  if it lies on the profit side of the fill; otherwise the base target. POC: each minute's futures volume spread evenly
  over the tick grid from its low to its high; the tick price with the most volume; ties go to the price nearest that
  session's close.

## System (frozen; nothing tuned here)

- Lines: Jordan's 8 (HL projection up/down, Close+, Close−, at P75/P90) from `gold-rolling-mae-window/widths/F_<sym>`.
- Entry: poke = 10% of the stop beyond the line arms a stop order at the line; fill only on a later tick back at the
  line; cancel at 1.2 × stop beyond; chase to a further line. Engine: `entry_rules.sim2`, unchanged except the added
  POC target mode.
- Fills: futures M1 (GC, NQ, 6E) with the Dukascopy tick path inside each minute (XAUUSD, USATECHIDXUSD, EURUSD mid
  ticks mapped linearly onto the futures minute's low–high, futures open first and close last), as
  `gold-line-tick-check`. Minutes without ticks use the O-L-H-C / O-H-L-C fallback. Hours touched by real trades are
  fetched until none are missing (max 5 passes); coverage is reported.
- Target: VWAP ± 0.5σ_v (base). Stop: rolling median MAE per line, window per instrument from `gold-rolling-mae-window`
  (GC 2 months, NQ 2 months, 6E 1 month), floor 5 ticks. Break-even off. Gold at 3 months (the earlier tested system)
  is shown as a descriptive row.
- Costs: GC 1 tick in, 1 tick out on non-target exits, $0.12 commission; NQ and 6E 1 tick each.
- Session 00:00–22:00 London. IS 2021–22, OOS 2023-01-01 → 2026-08-21. Lockbox (after 2026-08-21) untouched.

## Cells (12) and gates

Arms per instrument: base, +B, +P, +B+P. Each cell is judged on its own:

- G1: OOS mean net R > 0 with the 90% day-block bootstrap CI lower bound > 0 (63-session blocks, B 2000).
- G2: OOS total R without the best 1% of trades > 0.
- G3: OOS mean above the 95th percentile of 20 fake-line runs (each session gets another same-year session's lines,
  stops rebuilt from the shuffled lines), same arm. Fake runs use the cached ticks and the fallback elsewhere; the
  fallback favours fills at the line, so this is conservative for the real system. Fake tick coverage is reported.
- G4: IS mean ≥ 0.
- G5 (layer cells only): OOS difference vs the same instrument's base, bootstrap CI lower bound > 0.

All gates pass → UNDERPOWERED (OOS years seen many times for this system; ticks are a spot/CFD proxy). Any fail →
NULL. A cell with fewer than 100 OOS trades → UNDERPOWERED (cannot reach the bar). 12 cells: about 0.6 false passes
are expected by luck, so a single pass is a lead for the forward record and the lockbox, not a result.

## What it can and can't say

- It can say whether the 8-line system survives honest fills on each market, and whether bias/POC add to it.
- It can't say whether Ken's own #555 cell is right: different lines, entry, fills and costs.

## Amendments

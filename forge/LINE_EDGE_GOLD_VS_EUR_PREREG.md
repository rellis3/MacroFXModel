# line-edge-gold-vs-eur — why does Jordan's 8-line system lean positive on gold and lose on EUR/USD?

**Pre-registered 2026-12-08, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `line-edge-gold-vs-eur` (three parts, A/B/C, one ledger entry) |
| Branch | `ccr-2e7ffad7-k3ixh5` |
| Register row | `plans/RESEARCH_REGISTER.md` → `line-edge-gold-vs-eur` |
| Owner go | 2026-12-08 ("yes run all three as one study", on the proposal: swap the line calc, split gold by session and year, run EUR/USD with zero costs) |
| Data | GC, NQ, 6E NT8 continuous futures M1 (corrected GC file, NT8 fix 2026-12-07), Dukascopy tick paths inside each minute (as `line-system-tick-3mkt`). Sessions 00:00–22:00 London. IS 2021–22, OOS 2023-01-01 → 2026-12-02 (the `LS_EXT_TO=2026-12-02` build that `line-system-nt8fix-rerun` used). The data past 2026-08-21 has already been looked at by `line-reaction-decomp`, so it is not a lockbox here. |
| Seed | `20261208` (bootstrap and the 20 same-year fake-line shuffles) |
| Uncertainty | 63-session block bootstrap of the trade-weighted mean, B = 2000, 90% intervals (as the line-system family) |
| Scripts / outputs | `scripts/line-edge-gold-vs-eur/run.py` → `analysis/output/line-edge-gold-vs-eur/` |
| Harness | own script: a wrapper around `scripts/line-system-tick-3mkt/run.py` (same engine, same tick fills, same costs), so the numbers are comparable with the banked line-system studies |
| Verdict ceiling | UNDERPOWERED for any "this explains it" claim (every year here has been seen by earlier line-system studies) |

## Run brief (plain English)

**What we test.** Three reasons that could explain why Jordan's line system (his 8 lines, poke-and-retest entry, VWAP
target, rolling median-MAE stop) leans positive on gold but loses on EUR/USD:

- **A. The line calculation.** Run the same system twice on every market: once on our QLIKE lines, once on Jordan's own
  recipe (3-day true-range ATR × textbook constants, as in `ladder-jordan-recipe`), both against 20 shuffled-line copies.
  If the recipe lines do no better than ours (and neither beats shuffled lines on EUR/USD), the calculation is not
  the reason.
- **B. Where gold's lean comes from.** Split each market's trades by the London time of the fill (Asia / London / New York)
  and by year. If gold's lean sits only in Asia and in 2023–26, it is a market-and-regime effect, not the lines.
- **C. Costs.** Report every result before costs as well as after, with a confidence interval. If EUR/USD is still about
  zero before costs, costs are not the whole story and there's no point tuning stops further.

**One concept.** *Gross R*: the trade result in units of risk before spread and commission. Net R = gross R − costs.

**Cost / time.** About 1–3 h a market (two line sets × 21 runs on tick paths), at below-normal priority, on the laptop
(the NT8 files and the tick cache are there). No paid data.

## 1. The claim (required)

Primary (A): on EUR/USD, the system's OOS gross R on Jordan's recipe lines is higher than on our QLIKE lines
(paired difference, 90% CI above 0). Mirror on gold and Nasdaq. Expectation: **no**: our lines were already 13% more
accurate than the recipe on all four markets (`ladder-exhaustion-accuracy`), and price did not return to VWAP from real
lines more often than from shuffled ones (`line-reaction-decomp`).

Secondary (B, C) are descriptive diagnostics of where the gold/EUR gap sits. They can't validate a system.

## 2. Why it is not already settled (required)

- `ladder-jordan-recipe` / `ladder-exhaustion-accuracy` scored the recipe as a **forecast** (QLIKE, distance to the actual
  range), not as the line set the trade runs on.
- `jordan-system-race` picked our calcs by trailing trade R on the HL projections (follow/fade rules, not Jordan's
  template); hindsight-best didn't carry forward. It did not run Jordan's template on Jordan's own recipe lines.
- `line-system-tick-3mkt` gives gross and net per market but no session split and no CI on gross.
- `line-reaction-decomp` found the gold Asia lead (65 touches, +1.04R) on the plain fade, after seeing results. B
  checks whether the same place carries the **template** trades. It is not a confirmation of the Asia lead (same data).

## 3. Definitions, fixed in advance (required)

- **System**: `line-system-tick-3mkt` arm `base` exactly: Jordan's 8 lines (Close+/Close−, HL projection up/down at P75/P90),
  arm-then-retest entry (`fill_any`), target VWAP ± 0.5 σ_v (tmode 1), stop S2 = rolling median MAE per line over the
  market's own window (GC 2m, NQ 2m, 6E 1m), floor 5 ticks, flat 22:00 London, costs GC (0.10, 0.10, 0.12) USD, NQ/6E
  one tick in, one tick out on non-target exits, one tick commission. The B (bias), P (POC) and GC base_3m arms are off.
- **Line set Q (ours)**: the walk-forward QLIKE widths in `ext_build_2026-12-02/widths/F_<SYM>.parquet`.
- **Line set J (Jordan's recipe)**: σ_J = mean of the last 3 NY-close daily true ranges ÷ previous close (days before
  the session only), ÷ 1.596, in % of the open. Widths: Close± P50/P75/P90 = 0.6745 / 1.1503 / 1.645 × σ_J; HL
  P50/P75/P90 = 1.572 / 2.049 / 2.50 × σ_J. OH/OL are kept from Q (not traded; only the 8 lines trade). The session's σ
  (`sig`) is σ_J. Daily bars: 17:00 New York roll, built from the same NT8 M1. The stops are refitted on the J lines'
  own touches (as the system does).
- **Shuffled lines**: 20 same-year permutations of each line set's width rows (as `line-system-tick-3mkt`), stops refitted
  on the shuffled touches.
- **Session of a trade**: London clock time of the fill minute. Asia 00:00–06:59, London 07:00–12:59, New York 13:00–21:59.
- **Gross R** = `gR` from the engine (exit − entry over the stop, no costs). **Net R** = `R`.

## 4. Hypotheses, expectation first (required)

| # | Question | Expectation | THE GATE (pass) | THE MIRROR |
|---|---|---|---|---|
| A1 | EUR/USD: gross R (J) − gross R (Q), OOS | ≈ 0 | 90% CI of the paired daily difference above 0, and J above its own fake p95 | same on GC and NQ |
| A2 | Does either line set on EUR/USD beat its shuffled copies (gross)? | no | OOS gross mean above the fake p95 | GC, NQ |
| B1 | Share of gold's OOS gross R from Asia fills | > 50% | descriptive; gross mean and CI per session, real minus fake per session | 6E, NQ split the same way |
| B2 | Gold by year, gross and net | 2021–22 ≤ 0, 2023–26 > 0 | descriptive | 6E, NQ |
| C1 | EUR/USD OOS gross R (line set Q) | ≈ 0 | 90% CI above 0 ⇒ "costs are the problem"; CI containing 0 with point < mean cost ⇒ "no edge before costs" | GC, NQ gross CI; mean cost per trade in R per market |

## 5. Power — what this design can and cannot find (required)

From `line-system-tick-3mkt`: about 750–820 OOS trades a market over 2023 → 2026-08 (more to 2026-12-02), per-trade R sd ≈ 1.1.
A trade-level SE is ≈ 0.04R; the block bootstrap is wider (the banked CIs are ±0.13R on gold). The paired A1 difference
shares days and most fills, so its CI should be narrower, roughly ±0.08R. **MDE for A1 ≈ 0.10–0.15R gross.** A
calculation effect smaller than that can't be told apart from noise; a null on A1 means "no effect as big as the
gold/EUR gross gap (0.24R)". Session cells in B hold 100–400 trades each, so their CIs are ±0.2–0.3R: B is descriptive.

## 6. Multiplicity — how many cells, and the corrected bar (required)

Confirmatory cells: A1 × 3 markets = 3, BH q = 0.10. A2, B and C are descriptive and carry no pass/fail. Verdict ceiling
UNDERPOWERED for A1 (seen data), so a passing A1 reads "the calc matters, confirm forward", not VALIDATED.

## 7. What this does NOT test (required)

- Other calcs (our upgraded gold calc, IV arms). Only Jordan's published recipe vs our export.
- Jordan's live execution (his poke size, timing, broker costs). His answers on costs and live results are still owed.
- Any new entry, target or stop. The system is frozen as banked.
- A forward record. Nothing here goes live.

## 8. What each verdict changes (required)

- **A1 NULL on all three (expected):** the line calculation is ruled out as the reason. EUR/USD work on this system stops;
  the lines stay as forecast/context only.
- **A1 passes on EUR/USD:** the recipe's lines sit where EUR/USD reacts and ours don't. Next: a forward record of the
  recipe lines on 6E, and a check on why a less accurate forecast places better fade lines.
- **B: gold's lean mostly Asia and 2023–26:** recorded as a market/regime effect; only a forward Asia-only record
  (already proposed) can test it.
- **C1: EUR/USD gross CI includes 0:** no more stop/cost tuning on EUR/USD for this family.

## Amendments

### A1 — 2026-12-08 — PRE-RESULTS
The first launch crashed on a Windows console encoding error (a `──` print) before any trade was computed; the print was made ASCII and the run restarted. No outcome had been computed.

## RESULTS — run 2026-12-08/09

Full write-up: `analysis/output/line-edge-gold-vs-eur/RESULTS.md`.

- A1 6E: J−Q gross +0.184 [+0.041, +0.417], p 0.022, BH pass, J above fake p95 → **UNDERPOWERED** (ceiling). Gold −0.216 → NULL. NQ +0.011 → NULL.
- C: 6E gross on our lines −0.007 (CI ±0.11), cost 0.26R; with J lines gross +0.177 but cost 0.34R, net −0.162.
- B: gold's lean is not Asia (6% of gross), and 2021 (+0.55) is its best year; 2022 negative.

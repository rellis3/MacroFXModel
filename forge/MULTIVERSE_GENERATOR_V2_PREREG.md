# Multiverse generator v2: does matching vol at block joins make the universes pass Q1?

Owner go 2026-12-12 ("Yes and then other things you suggest too"). Registered before any code for the new generator.

## Why
The Multiverse engine's universes (`forge/MULTIVERSE_ENGINE_PREREG.md`, generator = stationary date-block bootstrap, mean block
10, whole dates mirrored) **failed Q1 realism**: a classifier told synthetic 20-session windows from real ones (AUC ≥ 0.60) on
29% of markets (gate needs < 0.60 on ≥ 80%). The audit (`analysis/output/multiverse-engine/q1_audit.json`) found the tell is
the **within-window spread of log RV**: a block from a calm year joined to a block from a wild year makes a vol step that real
history rarely has. Mirroring adds a second, smaller tell on indices (real index sessions are not sign-symmetric).

The day-level results (Q3 coverage, Q4 range skill) do not use the universes and stand. The universes matter for the oracle
(Q2) and the book stress test, so a generator that passes Q1 lets those be used for verdicts.

## The arms (fixed now)
All arms draw the same common date index for every market and mirror whole dates at random (A1 stays: zero-edge universes must
have zero edge).

| Arm | Rule at a block join | Mean block |
|---|---|---|
| **V (primary)** | Next block starts at a date drawn uniformly from the 50 dates whose **state** is nearest the state at the end of the current block | 10 |
| B40 | Uniform random start (as now) | 40 |
| V20 | As V | 20 |

- **State** = the cross-market mean of log(10-session trailing mean RV / that market's full-history median RV), computed on real
  history, point in time (trailing only). Nearest = absolute difference. A date where the state is missing is never a start.
- One draw serves every market, as now. Seed 20261212.

## Gates (same features, classifier and seeds as Q1)
- **G1 realism:** CV AUC < 0.60 on ≥ 80% of markets **and** |r| ACF lags 1-5 inside the real 95% band on ≥ 80% of markets.
  Same code path as `scripts/multiverse-engine/realism.py`, with the generator swapped.
- **G2 no new leak:** the Q2 oracle on the new generator: clean false-positive rate ≤ 0.07 over 500 zero-edge universes and the
  leaky demo flagged in ≥ 95%. (Matching on trailing vol must not let a signal see the future.)
- **G3 variety:** median share of distinct source dates per universe ≥ 80% of the same share under the old generator
  (V must not collapse onto a few calm stretches). *Amended 2026-12-12 before any v2 run: the first wording (≥ 60% of the
  history) was near the old generator's own level (a bootstrap draws about 63% distinct), so it did not test collapse.*
- **Matching detail:** "state at the end of the block" = the state on the last drawn date; a candidate start s is scored by
  the state on the date before s (the vol leading into the new block), so the join is vol-continuous.

## Verdicts
- Primary arm V: **VALIDATED** if G1, G2 and G3 all pass; then V replaces the generator for universes (stress, oracle) under
  an amendment to the engine prereg. **NULL** if G1 fails (the vol seam is not the whole tell; report which features still
  separate). If G1 passes but G2 or G3 fails: NULL for use, with the reason.
- B40 and V20 are reported as secondary arms (3 arms looked at; a secondary arm passing alone is CONTEXT, not a switch,
  because it was not the registered primary).
- Also reported, not gated: AUC with mirroring off (to size the index sign tell), and the cross-market correlation gap.

## Bug audit before any null
State is trailing-only (assert on a shifted copy); matched starts never point past the end; ACF and AUC code is the Q1 code
(re-run the old generator in the same script and reproduce the banked Q1 numbers exactly as the control).

## Files
`scripts/multiverse-engine/generator_v2.py` → `analysis/output/multiverse-engine/generator_v2.json`, results appended here.

## RESULTS (run 2026-12-12, `analysis/output/multiverse-engine/generator_v2.json`)
**VALIDATED** (primary arm V: G1, G2, G3 all pass).

| Arm | AUC < 0.60 on | Median AUC | Still separable | ACF inside | Distinct dates | Vol step at joins |
|---|---|---|---|---|---|---|
| OLD (control) | 71% | 0.577 | 10 markets | 100% | 0.632 | 0.356 |
| **V (primary)** | **88%** | 0.534 | GOLD 0.600, NQ 0.643, UK100 0.623, US30 0.615 | 100% | 0.629 | 0.034 |
| B40 (secondary) | 94% | 0.486 | SPX500 0.632, US30 0.680 | 100% | 0.624 | 0.320 |
| V20 (secondary) | 100% | 0.484 | none | 100% | 0.626 | 0.035 |

- **Control:** the OLD arm reproduces the banked Q1 AUCs exactly (max difference 0.0000).
- **G2:** clean false-positive rate 0.042 (500 zero-edge universes); the leaky demo flagged in 100 of 100. Matching on trailing
  vol does not leak.
- **G3:** distinct-date share 0.629 vs 0.632 for OLD (no collapse).
- **Not gated:** V with mirroring off passes on every market (max AUC 0.599, UK100). So the tell left under V is the mirror:
  index and gold sessions are not sign-symmetric (down days differ from up days), and flipping them shows.
- **Bug audit:** the first launch stopped on the trailing-only assert, because the state's scale used each market's
  full-history median RV; fixed to an expanding median before any arm was scored.
- Secondary arms (CONTEXT): longer blocks also fix the seam (B40), and V20 is cleanest. Not switched to, because V was
  the registered primary.

**What it means.** The universes now look like real history to a classifier on 30 of 34 markets. That makes the oracle and the
stress test usable for verdicts (engine prereg A6). The four left are the sign-asymmetric markets; any study on them should
also run unmirrored as a check.

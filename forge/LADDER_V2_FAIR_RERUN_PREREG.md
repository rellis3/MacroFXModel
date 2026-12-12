# ladder-v2-fair-rerun — does the chosen sigma still beat the live sigma when no arm defines the regime groups?

**Pre-registered 2026-12-12, before any cell was re-scored under the new grouping.** The audit (below) had already
re-grouped the committed pilot test rows read-only. Those numbers are known, so they are a pilot, not evidence for this
study.

| | |
|---|---|
| ID / ledger ids | `ladder-v2-fair-rerun` (the study). Per cell, the result updates the existing `ladder-v2-<sym>`, `-fut` and `ladder-v2-eurusd-iv` entries. The `-cvf` entries (C vs F, context) are not touched |
| Branch | `worktree-agent-a67f7e9da65810113` (merged via the session branch `claude/serene-cerf-d4ay7a`) |
| Register row | `plans/RESEARCH_REGISTER.md` → `ladder-v2-fair-rerun` |
| Why | Audit 2026-12-12 (`analysis/output/evidence-live-audit/RESULTS.md`, batch live-audit-3 G4): every ladder-v2 sigma-race cell is REOPENED (DESIGN). The PRIMARY regime miss groups days into quintiles of the **live arm's own** sigma over its trailing 250-session median. The live arm alone is therefore scored inside groups cut on its own estimation noise (regression to the mean), so any independent estimator wins. Owner approved the re-run (2026-12-12) |
| Data | Unchanged from the registered races: OANDA M1 (C) and NT8 continuous futures (F), windows 2016 (or the track's start) → **2026-08-21**. `LADDER_LOCK=2026-08-21` is set explicitly, and it is also the harness default from this commit on. No session after 2026-08-21 is read or scored |
| Seed | `20261118` (the race seed, unchanged). The new reports use their own generator, also seeded `20261118`, so the registered bootstrap stream is untouched |
| Uncertainty | 63-session moving blocks, B = 2000, 90% percentile CIs (unchanged) |
| Scripts / outputs | `scripts/ladder-v2/ladder.py` with `LADDER_REGIME=neutral`; runner `scripts/ladder-v2-fair-rerun/run_all.ps1`; summary `scripts/ladder-v2-fair-rerun/summarise.py` → `analysis/output/ladder-v2-fair-rerun/<sym>/` and `analysis/output/ladder-v2-fair-rerun/RESULTS.md`, `results.json`. The banked folders `analysis/output/ladder-v2-<sym>/` are not overwritten |
| Harness | Own scripts (the registered ladder-v2 harness plus the grouping option). Unit tests: `python scripts/ladder-v2/test_regime_grouping.py` |

## 1. The claim

The banked claim per instrument and track: "sigma X keeps the daily reach ladder (HL/OH/OL p75 and p90) closer to its
target hit rates in every sigma regime than the live sigma does" (`forge/LADDER_V2_NQ_PREREG.md`, `_GOLD_`, `_EURUSD_`,
`_ROLLOUT_`). This study re-tests that claim with regime groups that no arm defines.

## 2. Why it is not already settled

The 70 banked sigma-race verdicts (52 + 6 pilots VALIDATED, the rest UNDERPOWERED, 0 NULL) rest on the PRIMARY. The
audit showed the PRIMARY penalises whichever arm is live:
- non-live ewma_094 beats live yz_10, and non-live yz_10 beats live ewma_094, both by about 1pp;
- winners whose pinball is no better than the live arm's still validate;
- the read-only neutral re-grouping of the pilot test rows closes or reverses the gap on NQ (C 1.68 vs 1.64, F 1.66 vs
  1.88). On gold and EURUSD it roughly halves it (gold C 2.46 vs 1.42, EURUSD C 2.10 vs 1.52).

The synthetic test added with this study (`scripts/ladder-v2/test_regime_grouping.py`) reproduces the defect. In a world
where every arm is equally noisy, the live grouping makes the live arm the worst arm in 11 of 12 worlds, by +4.3pp on
average. The neutral and own groupings do not (−0.45pp and +0.11pp; the live arm is worst in 1 of 12 worlds, about the
20% expected by chance). This is a fixed defect, so the question is materially different (`MD files/CLAUDE.md`,
"Reopening an old null"). It is not a re-run of a banked null.

## 3. Definitions, fixed in advance

Everything is as registered, except the regime groups and the added gates:
- arms
- the walk-forward (yearly refits, widths fitted on earlier years)
- the 30-cell PRIMARY (HL/OH/OL × p75/p90 × 5 groups, mean |hit − target|)
- GUARD (12-rung unconditional miss ≤ A0 + 1pp)
- the winner re-selected per bootstrap draw, the tie rule, the halves (pooled edges)
- the four episodes plus the four highest-range quarters left out in turn
- fault days out

**Regime ratios** are computed inside each walk-forward year Y. Each arm's sigma is formed by the year-Y model (the
coefficients and GARCH parameters fitted before 1 Jan Y) over the whole history:
- `rel_neutral(t)` = g(t) / median(g(t−250 … t−1)), where g = the geometric mean of **every arm's** sigma at t. It is
  NaN unless every arm is positive. The median needs at least 60 sessions.
- `rel_<arm>(t)` = that arm's sigma / its own trailing 250-session median, shifted the same way. `rel_A0` is the banked
  live `rel`, exactly.

Each value is formed from sessions before t only. A unit test checks that changing later sessions leaves earlier ratios
unchanged.

**Groupings:**
- **neutral (decides the verdict):** quintiles of `rel_neutral` on the test rows.
- **own (a gate):** each arm's hit rates grouped by quintiles of its own `rel_<arm>`.
- **live:** reported only, to tie back to the banked numbers.

**Rows:** test rows that have every arm, the live `rel`, `rel_neutral` and every `rel_<arm>`. The row count is
reported next to the banked count.

**Paired loss CIs (new), chosen arm vs A0, same 63-session blocks for both:**
- pinball = ratio of mean loss summed over HL/OH/OL × p50/p75/p90 (as the banked `pinball_vs_A0`);
- QLIKE vs the squared NY-day return = difference of mean losses (as the banked reported-only `qlike_mz`).
QLIKE is reported only, not gated: its target is a different day window from the London ladder.

## 4. Hypotheses and the gate

| # | Question | Expectation (a guess, labelled as one) |
|---|---|---|
| a | Under neutral groups, does the chosen arm still beat A0 on the PRIMARY? | Mixed. From the pilots: NQ about a tie. Gold and EURUSD HAR-family keep about half the gap |
| b | Do the 52 rollout VALIDATED cells hold? | Fewer. Cells where a plain estimator (yz/ewma) beat another plain live estimator are expected to fall back |
| **GATE (VALIDATED, per cell)** | **all of:** (1) the registered rule on **neutral** groups: the re-selected winner − A0 90% CI upper < 0, pooled **and** in every registered check (both halves, each episode out, each top-range quarter out, fault days out); (2) on **own** groups, chosen − A0 90% CI upper < 0 (pooled); (3) pinball chosen / A0 90% CI upper < 1.00; (4) the chosen arm is not A0; (5) the cell survives BH q = 0.10 (§6); (6) not on the inventory-fail list (rollout A2) | |
| NULL | Not VALIDATED, and the neutral pooled re-selected CI lower bound > −0.3pp (the registered NULL rule) | |
| UNDERPOWERED | Everything else | |
| **MIRROR** | The registered regime-free placebo is kept unchanged (A0 only, so live and neutral groups coincide there) and reported | |

Verdict words are VALIDATED, NULL and UNDERPOWERED only. A cell VALIDATED before and not now is reported as "was
VALIDATED (live groups), now X".

## 5. Power

From the banked races (control quantities, no new outcome): the median width of the 67 banked 90% CIs of re-selected
winner − A0 is 1.41pp (10th–90th percentile 1.16–1.68). That gives SE ≈ 0.43pp. The MDE at 80% power, one-sided 5%, is
(1.645 + 0.84) × 0.43 ≈ **1.1pp** of PRIMARY. The pilot neutral gaps were 0 to 1.0pp. **Most cells are expected to be
UNDERPOWERED rather than NULL or VALIDATED; this is by design, stated before the run.** The NULL bar (CI lower > −0.3pp)
needs a point estimate near or above 0. Neither more data nor a design change is available inside the lockbox window.

## 6. Multiplicity

- **Scored cells:** every sigma-race cell banked under the ladder-v2 preregs:
  - the pilots NQ / GOLD / EURUSD × C, F;
  - EURUSD iv race (C, 2021+);
  - the 63 rollout tracks: SUGAR C stays unscored, and NATGAS, SOYBEAN, WHEAT and CORN C are scored but held at
    UNDERPOWERED (rollout A2).
  - About 70 cells in all.
- **Within a cell:** conjunctive gate (every registered check must pass), no further correction.
- **Across cells:** Benjamini–Hochberg at q = 0.10 over the one-sided bootstrap p-values of the **neutral** pooled
  re-selected CI. Same normal-approximation `p_approx` as `scripts/ladder-v2/bank_rollout.py`. A cell must survive it to
  be VALIDATED (gate 5). Before, BH was reported only; this study makes it a gate.
- The summary also reports how many VALIDATED cells ~70 tries would give by chance under the 90% CI rule.

## 7. What this does NOT test

- Whether the shadow export lines make money, or anything about direction.
- The exhaustion races. Their audit status is STANDS, because X0 and the candidates share the same lines.
- The ladder-v2 lockbox run (`forge/LADDER_V2_LOCKBOX_PREREG.md`, scored 2026-11-20 on 2026-08-24 → 2026-11-18). Its L1
  groups are also cut on a sigma; that is out of scope here and noted for a separate audit. **No holdout session is
  touched by this study.**
- Any new arm, horizon or estimator. The arm list is the registered one.

## 8. What each verdict changes

- **VALIDATED (fair):** the cell's ledger entry keeps `validated` and gets the fair numbers. If the chosen arm differs
  from the banked one, the shadow params (`js/ladderV2Params.json`) are **not** changed by this study. A switch needs the
  owner's sign-off and its own step through the core (`plans/CORE_BRAIN_ARCHITECTURE.md`).
- **NULL / UNDERPOWERED:** the ledger entry is demoted to that word, with the audit reference. The site's ladder-v2
  shadow lines for that instrument and track are labelled "not validated against the live sigma" until the owner
  decides.
- The register row and `js/evidenceAudit.js` (REOPENED → re-tested) are updated in the banking change.

## Amendments

### A1 — 2026-12-12 — PRE-RESULTS (no cell of this study scored; the sandbox pilot check in §RESULTS is on the committed pilot rows only)
§6 said NATGAS, SOYBEAN, WHEAT and CORN C would be "scored but held". The harness's `tracks_for` leaves the
inventory-fail CFD tracks (`INVENTORY_FAIL`: NATGAS, SOYBEAN, WHEAT, CORN, SUGAR C) out, so they are **not re-scored**.
They keep their banked UNDERPOWERED (rollout A2) and enter the BH family with p = 1. Their futures are re-scored.
About 65 cells are re-scored. `summarise.py` implements this.

## RESULTS

(not run)

# move-leads-vix — RESULTS

Prereg: `forge/MOVE_LEADS_VIX_PREREG.md` (committed `20371401`, 2026-12-17; amendments A1 PRE-RESULTS,
A2 and A3 POST-HOC). Run 2026-12-18, seed 20261217, B = 2,000, stationary block bootstrap, block 21.
Branch `claude/move-leads-vix`. Ledger id: `move-leads-vix`.

## Verdict: NULL

The registered gate was **signed**: H1 required an IC of **+0.03 or better**, H2 a lift of **+5pp or better**,
each with a CI excluding zero, holding in both halves, surviving BH q = 0.10, beating a 60-session placebo,
surviving the removal of March 2023, and **beating its own mirror by 0.03** — because a real lead is
asymmetric. **0 of 12 cells passed.** Bond volatility does not lead equity volatility at a daily horizon
beyond VIX's own persistence. The two move **together**: lag-0 Spearman **+0.241** over the whole sample
(+0.135 first half, **+0.340** second). Sample n = 5,873 (spec A, h=1) down to 5,607 (spec B, h=20), scored
2002-11-19 → 2026-08-20, ending at the lockbox cut.

This is the third result of this shape on this desk, after `credit-leads-equities` (null) and `rates-pivot`
(same-bar coupling): the cross-asset "X leads Y" stories keep resolving to "X and Y move at once".

## Scored cells

Bar: +0.030 (direction), +5.0 pp (spike). Gates: (a) signed bar + CI, (b) both halves, (c) BH q = 0.10,
(d) beats placebo, (e) survives dropping March 2023, (f) asymmetry vs mirror.

| Cell | n | Estimate | 95% CI | MDE | Pass bar | Mirror | Placebo | no Mar-23 | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| A_change h1 direction | 5,873 | −0.012 | [−0.038, +0.012] | 0.026 | +0.030 | +0.084 | −0.006 | −0.011 | null |
| A_change h1 spike | 5,873 | +1.299 | [+0.028, +2.505] | 5.0 | +5.0 | +0.301 | −0.019 | +1.309 | null |
| A_change h5 direction | 5,869 | +0.006 | [−0.020, **+0.033**] | 0.057 | +0.030 | +0.079 | −0.002 | +0.005 | **underpowered** |
| A_change h5 spike | 5,869 | +0.196 | [−2.506, +3.140] | 5.0 | +5.0 | +2.527 | +0.688 | +0.007 | null |
| A_change h20 direction | 5,854 | −0.002 | [−0.026, +0.021] | 0.115 | +0.030 | +0.039 | +0.002 | −0.002 | null |
| A_change h20 spike | 5,854 | +0.198 | [−3.431, +3.772] | 5.0 | +5.0 | +4.353 | +0.078 | −0.009 | null |
| B_levelz h1 direction | 5,626 | −0.057 | [−0.079, −0.036] | 0.026 | +0.030 | +0.020 | −0.004 | −0.056 | null |
| B_levelz h1 spike | 5,626 | +0.252 | [−1.015, +1.565] | 5.0 | +5.0 | +0.444 | −0.515 | +0.253 | null |
| B_levelz h5 direction | 5,622 | −0.107 | [−0.157, −0.057] | 0.057 | +0.030 | −0.016 | −0.010 | −0.105 | null |
| B_levelz h5 spike | 5,622 | +0.758 | [−3.882, **+5.765**] | 5.0 | +5.0 | +5.216 | −1.317 | +0.924 | **underpowered** |
| B_levelz h20 direction | 5,607 | −0.173 | [−0.247, −0.099] | 0.115 | +0.030 | −0.073 | +0.002 | −0.168 | null |
| B_levelz h20 spike | 5,607 | −4.463 | [−15.875, **+5.439**] | 5.0 | +5.0 | +7.987 | +2.691 | −3.939 | **underpowered** |

**Gate passes: 0 of 12.** Powered null in **9 of 12**: there the CI upper bound excludes the registered bar,
so an effect of the claimed size would have shown. Three cells cannot rule out their own bar and are
UNDERPOWERED, not null — two of them marginally (+0.033 against +0.030; +5.765 and +5.439 against +5.0).

**Chance baseline.** 12 cells at BH q = 0.10 would be expected to yield about one false rejection if every cell
were null. Zero passed in the registered direction. BH rejected three cells, all with the **wrong sign** — see
below.

## Controls

| Control | Result | Reading |
|---|---|---|
| **Positive, planted lead** | k=0.03 → **+0.0260** (sd 0.0131, 200 draws) vs expected Spearman +0.0286; k=0.05 → +0.0434 vs +0.0477; k=0.15 → +0.1301 vs +0.1418 | The pipeline recovers a real lead, **attenuated ~8–9%**, flat across effect sizes. A true +0.03 reads ≈ **+0.027**. |
| **Known-zero**, within-year shuffle, 20 draws | mean −0.0016, sd 0.0120, range [−0.0236, +0.0169] | Centred on zero. No leakage. |
| **Placebo**, 60-session lag | −0.019 to +2.691 across cells, none near its bar | No bias in the design. |
| **Mirror** (VIX → MOVE) | Stronger than the forward direction in most cells, e.g. h1 direction −0.012 forward vs **+0.084** reverse | The asymmetry runs **the wrong way** for a MOVE lead. |
| **March 2023 removed** | every cell within 0.002 of its full-sample value | The result does not hinge on the episode the claim comes from. |
| **Contemporaneous** (description, not scored) | lag-0 Spearman +0.241; half1 +0.135, half2 +0.340 | This is the whole relationship. |

## The three wrong-signed cells, and why they are nothing

Three cells carry a CI entirely **below** zero: a high MOVE level relative to its own year is followed by VIX
**falling** (−0.057 / −0.107 / −0.173 at h = 1/5/20). Opposite sign to the hypothesis, so not a pass — and not
a finding either.

The registered persistence control is a *change* control, `log(VIX_t / VIX_{t−5})`. It does not hold VIX's own
*level*. Because MOVE and VIX co-move at +0.241, a MOVE level-z is partly a VIX level-z, and VIX mean-reverts
from a high level. Holding VIX's own level-z (post-hoc diagnostic, amendment A2):

| horizon | VIX's own level-z → future VIX | MOVE level-z **beyond** VIX's level-z | the registered cell |
|---|---|---|---|
| h = 1 | **−0.128** | −0.016 [−0.041, **+0.009**] | −0.057 |
| h = 5 | **−0.202** | −0.035 [−0.090, **+0.019**] | −0.107 |
| h = 20 | **−0.324** | −0.047 [−0.135, **+0.040**] | −0.173 |

All three collapse to zero. It was VIX mean-reverting, reaching the cell through the contemporaneous
correlation. It was never about MOVE.

## Non-overlapping robustness — every phase, not one

A non-overlapping grid is one of `h` disjoint systematic subsamples, and which one you get depends on where
the comb starts. The first run reported phase 0 only. The bug audit found phase 0 sitting on the **extreme** of
the phase distribution in all three cells whose CI excluded zero. Every phase is now swept:

| Cell | n/phase | phases | mean | range | phase 0 |
|---|---|---|---|---|---|
| A_change h5 direction | 1,174 | 5 | +0.0056 | [−0.0126, +0.0286] | +0.0065 |
| A_change h5 spike | 1,174 | 5 | +0.4242 | [−6.2138, +5.7932] | **−6.2138 (min)** |
| A_change h20 direction | 293 | 20 | −0.0017 | [−0.0995, +0.1069] | **+0.1069 (max)** |
| A_change h20 spike | 293 | 20 | −0.1750 | [−16.7310, +11.2555] | +7.9697 |
| B_levelz h5 direction | 1,125 | 5 | −0.1072 | [−0.1173, −0.0918] | −0.1173 |
| B_levelz h5 spike | 1,125 | 5 | +0.4963 | [−0.3346, +1.4990] | **+1.4990 (max)** |
| B_levelz h20 direction | 281 | 20 | −0.1748 | [−0.2404, −0.1021] | **−0.2404 (min)** |
| B_levelz h20 spike | 281 | 20 | −4.8806 | [−13.4890, +5.7527] | −3.5306 |

The two cells the first version of this file quoted as single numbers (+0.107 and −0.240) were the maximum and
the minimum of their own phase distributions. **Those sentences were wrong and have been removed.** The
non-overlap arm is not scored by the gate, so the 0-of-12 headline never depended on it. The only arm that is
robust across phases is `B_levelz h5 direction` (range [−0.117, −0.092]) and the sign of `B_levelz h20
direction` — both of which the level diagnostic above already dissolves.

## Deviations from the prereg

- **A1 (PRE-RESULTS)** — bootstrap block 10 → 21 (month block, per `stats-defaults`; block 10 would have been
  shorter than the h=20 horizon and would have understated uncertainty).
- **A2 (POST-HOC)** — the gate was coded two-sided while §4 registers H1/H2 as directional; corrected to the
  registered sign, which made the test stricter and dropped the pass count from 2 to 0. Added the post-hoc
  level diagnostic, which demotes the wrong-signed cells.
- **A3 (POST-HOC)** — corrections from the mandatory bug audit: results.json is now emitted by `run.py` itself
  rather than reshaped afterwards; the cache is truncated at the lockbox cut; the non-overlap arm sweeps every
  phase; the attenuation figure is measured over 200 draws against the Spearman the construction implies.

## Bug audit (required before any null)

Run by the `bug-audit` agent, briefed with code and data. Alignment, lookahead, indexing, types, NaN, costs
(not applicable — no position or return logic) and controls all **passed**; reproducibility was **bit-exact**
and an independent reimplementation reproduced all 12 point estimates to 4 dp. It returned **FAULT FOUND** on
four items, none of which changed a scored estimate, all now fixed: the hand-reshaped results file, a
hand-written `data.first` that matched nothing in the pipeline, the phase-artefact non-overlap numbers, and an
overstated attenuation figure (claimed ~17%, actually ~8–9%, an error whose direction **softened the null**).

One limitation to record: the audit was **not blind**. I pointed it at the prereg for the registered
definitions, and §4 states the expectation ("no lead") while RESULTS.md stated the verdict. Next time the
briefing should quote the definitions rather than linking the prereg.

## Descriptive (not part of the verdict)

Minor items the audit raised that change no number: `resid()` fits the control on the whole scored sample (an
expanding causal fit moves each direction cell by ≤0.014, no sign or bar crossing); the z-window loses one
extra row; gate (e)'s March-2023 removal drops predictor rows but not February rows whose outcome window
reaches into the episode; `p_from_ci` reads p from a normal fit to the bootstrap CI rather than the bootstrap
distribution.

## What this changes

- The desk may say **bond vol and equity vol move together, and neither leads**, with +0.241 as the number.
- `today.html`'s MOVE tooltip and the stocks/bonds divergence card keep their hedged wording; the ledger entry
  now stands behind it.
- `js/liveClaimGuard.test.mjs` gains a BANNED entry so no page can drift into asserting the lead.
- **What would reopen it:** an intraday test (this is daily closes only, and the March 2023 claim is partly
  intraday), or the conditional version the course actually hedges with — "when the stress is a rates story" —
  which needs a regime definition fixed in advance and its own prereg.

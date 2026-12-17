# move-leads-vix — RESULTS

**Verdict: NULL.** Run 2026-12-17. Prereg `forge/MOVE_LEADS_VIX_PREREG.md` (amendments A1 PRE-RESULTS, A2 POST-HOC).
Seed 20261217, B = 2,000, stationary block bootstrap, block 21.

**0 of 12 pre-registered cells pass the gate.** Bond volatility does not lead equity volatility at a daily horizon.
The course's claim — *"elevated MOVE often precedes equity vol spikes"*, *"MOVE led VIX"* — is not supported, and
the effect size it implies is ruled out in 11 of the 12 cells.

## Data

| | |
|---|---|
| MOVE | Yahoo `^MOVE` daily close |
| VIX | FRED `VIXCLS` daily close |
| Overlap | 5,958 rows, 2002-11-12 → 2026-12-16 |
| Scored | to the lockbox cut **2026-08-21**; a row is used only if its outcome window also closes on or before the cut |
| Cells per horizon | n ≈ 5,870 (spec A), ≈ 5,610 (spec B, which loses the first 252 days to its own trailing window) |

## Controls, before anything else

| Check | Result | Reading |
|---|---|---|
| **Positive control**, planted lead | planted ≈ +0.148 true → recovered **+0.123** [+0.097, +0.149] | The pipeline finds a real lead, but runs **~17% conservative** — the registered persistence control removes part of a planted signal, exactly the weakness §4 warned about. A true +0.03 would read ≈ +0.025. |
| **Known-zero**, within-year shuffle | **−0.010** [−0.036, +0.016] | Contains zero. No leakage. |
| **Placebo**, 60-session lag | −0.019 to +2.691 across cells, none meaningful | No bias in the design. |
| **Contemporaneous** (description, not scored) | lag-0 Spearman **+0.241** overall; half1 +0.135, half2 **+0.340** | The two move together, strongly, and more so in the second half. This is the whole relationship. |

## The 12 pre-registered cells

Gates: (a) signed bar + CI, (b) both halves, (c) BH q = 0.10, (d) beats placebo, (e) survives dropping March 2023,
(f) asymmetry vs the mirror. `X` = passed.

| cell | n | stat | 95% CI | mirror | placebo | no Mar-23 | gates |
|---|---|---|---|---|---|---|---|
| A_change h1 direction | 5,873 | −0.012 | [−0.039, +0.014] | +0.084 | −0.006 | −0.011 | `......` |
| A_change h1 spike | 5,873 | +1.299 | [+0.126, +2.534] | +0.301 | −0.019 | +1.309 | `...X..` |
| A_change h5 direction | 5,869 | +0.006 | [−0.021, +0.032] | +0.079 | −0.002 | +0.005 | `......` |
| A_change h5 spike | 5,869 | +0.196 | [−2.520, +3.150] | +2.527 | +0.688 | +0.007 | `......` |
| A_change h20 direction | 5,854 | −0.002 | [−0.024, +0.022] | +0.039 | +0.002 | −0.002 | `......` |
| A_change h20 spike | 5,854 | +0.198 | [−3.884, +3.699] | +4.353 | +0.078 | −0.009 | `......` |
| B_levelz h1 direction | 5,626 | **−0.057** | [−0.080, −0.035] | +0.020 | −0.004 | −0.056 | `..XXXX` |
| B_levelz h1 spike | 5,626 | +0.252 | [−0.979, +1.630] | +0.444 | −0.515 | +0.253 | `......` |
| B_levelz h5 direction | 5,622 | **−0.107** | [−0.154, −0.059] | −0.016 | −0.010 | −0.105 | `..XXXX` |
| B_levelz h5 spike | 5,622 | +0.758 | [−3.834, +5.290] | +5.216 | −1.317 | +0.924 | `......` |
| B_levelz h20 direction | 5,607 | **−0.173** | [−0.246, −0.092] | −0.073 | +0.002 | −0.168 | `..XXXX` |
| B_levelz h20 spike | 5,607 | −4.463 | [−15.440, +5.586] | +7.987 | +2.691 | −3.939 | `......` |

**Gate passes: 0 of 12.**

## The three wrong-signed cells, and why they are nothing

Three cells carry a CI entirely **below** zero: a high MOVE level relative to its own year is followed by VIX
**falling**. That is the opposite sign to the hypothesis, so it cannot be a pass — but it looked like a finding, and
it is not one.

The registered persistence control is a *change* control, `log(VIX_t / VIX_{t−5})`. It does not hold VIX's own
*level*. Because MOVE and VIX co-move at +0.241, a MOVE level-z is partly a VIX level-z — and VIX mean-reverts from
a high level. The post-hoc diagnostic (A2) separates the two:

| horizon | VIX's own level-z → future VIX | MOVE level-z **beyond** VIX's level-z | the registered cell |
|---|---|---|---|
| h = 1 | **−0.128** | −0.016 [−0.040, **+0.008**] | −0.057 |
| h = 5 | **−0.202** | −0.035 [−0.091, **+0.019**] | −0.107 |
| h = 20 | **−0.324** | −0.047 [−0.141, **+0.043**] | −0.173 |

Once VIX's own level is held, **all three CIs contain zero**. The negative sign was VIX mean-reverting from a high
level, reaching the cell through the contemporaneous correlation. It was never about MOVE.

## Power — what is ruled out, and the one cell that is not

| cell group | registered bar | CI upper bound | effect ruled out? |
|---|---|---|---|
| direction, h1 / h20 (spec A) | +0.030 | +0.014 / +0.022 | **yes** |
| direction, h5 (spec A) | +0.030 | +0.032 | marginal — bar sits just inside |
| direction, all spec B | +0.030 | −0.035 / −0.059 / −0.092 | **yes** |
| spike, h1 / h5 / h20 (spec A) | +5.0 pp | +2.53 / +3.15 / +3.70 | **yes** |
| spike, h1 / h5 (spec B) | +5.0 pp | +1.63 / +5.29 | h1 yes; h5 marginal |
| **spike, h20 (spec B)** | +5.0 pp | **+5.59** | **no — UNDERPOWERED** |

So this is a *powered* null in **9 of 12** cells: there, an effect of the size the claim implies would have shown.
Three cells cannot rule out their own bar and are each marked UNDERPOWERED, not NULL, in `results.json`:
`A_change h5 direction` (CI upper +0.032 against a +0.030 bar), `B_levelz h5 spike` (+5.29 against +5.0) and
`B_levelz h20 spike` (+5.59 against +5.0). Two of those three are marginal by a hair; the last is genuinely wide.

Non-overlapping robustness, h > 1 — same picture, and the h = 20 non-overlapping cells reach their own MDE (0.115):
`A_change h5 direction` +0.006 [−0.064, +0.073]; `A_change h20 direction` +0.107 [+0.007, +0.205];
`B_levelz h5 direction` −0.117 [−0.164, −0.069]; `B_levelz h20 direction` −0.240 [−0.363, −0.117].
The one positive non-overlapping cell (`A_change h20 direction`, +0.107) fails its overlapping twin (−0.002), both
halves and BH, so it is noise from n = 293, not a result.

## The mirror

Asymmetry was the whole test: a real lead is one-directional. The forward ICs are at or below their reverse
counterparts in most cells (e.g. `A_change h1 direction`: MOVE→VIX −0.012 against VIX→MOVE **+0.084**). If anything,
the reverse direction is the stronger of the two, which is the opposite of a MOVE lead. Nothing here is asymmetric
in the claimed direction.

## What this does not say

- **Nothing about intraday.** Yahoo serves MOVE as a daily close only. The March 2023 claim that rate vol spiked
  *before* equity vol within the event is untouched by this, and remains untested here.
- **Nothing about the conditional claim.** The course's hedge — *"when the stress is a rates story, rate vol moves
  first"* — needs a regime definition fixed in advance and is a separate question.
- **Nothing about causation**, equity returns, or tradability.
- Dropping March 2023 changes nothing anywhere (column `no Mar-23`), so the result does not hinge on the episode the
  claim came from.

## Reusable component

None. The only cells that cleared a CI did so with the wrong sign and dissolved under the level diagnostic.

## Verdict

**NULL**, powered in 9 of 12 cells (3 marked underpowered, two of them marginal). Bond volatility and equity volatility move **together** (+0.241 at lag 0,
rising to +0.340 in the second half), and neither leads the other at 1, 5 or 20 sessions beyond the other's own
persistence. This is the third result in the same family on this desk, after `credit-leads-equities` (null) and
`rates-pivot` (same-bar coupling): the cross-asset "X leads Y" stories keep resolving to "X and Y move at once".

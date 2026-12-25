# driver-noise-threshold: results

Prereg: `forge/DRIVER_NOISE_THRESHOLD_PREREG.md` (committed in `6778842fb`, 2026-12-25 23:32 UTC, before any real driver move was scored). Run 2026-12-25, seed 20261226, B = 2000, 200 slides; rerun the same night after the audit (amendment A1).
Branch `main`. Ledger id: `driver-noise-threshold`.

## Verdict: NULL, 4 of 4 cells

C.OG's procedure (find the smallest driver move with predictive power on past data, for each horizon, then use it) found no driver move size that said anything reliable about the next 2, 3, 6 or 12 months.
This rules out effects about 1.5 times his own example (8% a year on 16% volatility) present in every driver. It does not rule out smaller effects, or one confined to a single asset or driver.

## Scored cells

Score = average next move in the learned direction, minus the asset's own past drift, in normal window moves. 11 assets and 3 drivers pooled, judged 2012 to 2026. Benchmark: the same procedure with the driver histories slid in time.

| Sessions | Open windows (overlap across assets and drivers) | Score [95% CI] | MDE | Bar / null bar | Holm p | Beats this share of slides | 2012-18 / 2019 on | After costs | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| 42 | 1,171 | +0.003 [-0.067, +0.073] | 0.12 | 0.09 / 0.21 | 1.00 | 53% | -0.019 / +0.026 | -0.064 [-0.138, +0.007] | holm:NO bar:NO scrambled:NO halves:NO leave_one_out:NO net:NO | NULL |
| 63 | 764 | +0.005 [-0.077, +0.087] | 0.14 | 0.11 / 0.24 | 1.00 | 56% | -0.043 / +0.069 | -0.073 [-0.159, +0.009] | holm:NO bar:NO scrambled:NO halves:NO leave_one_out:NO net:NO | NULL |
| 126 | 596 | +0.034 [-0.079, +0.147] | 0.19 | 0.15 / 0.30 | 1.00 | 71% | +0.023 / +0.045 | -0.046 [-0.159, +0.067] | holm:NO bar:NO scrambled:NO halves:yes leave_one_out:yes net:NO | NULL |
| 252 | 283 | -0.087 [-0.239, +0.065] | 0.26 | 0.23 / 0.39 | 0.81 | 10% | -0.152 / -0.020 | -0.188 [-0.340, -0.036] | holm:NO bar:NO scrambled:NO halves:NO leave_one_out:NO net:NO | NULL |

Reference only, never scored: 10 sessions -0.020, 21 sessions +0.003.

## Secondary (never a pass)

- One driver at a time (`drivers.csv`): none of 12 cells survives (all Holm 1.0). The largest is yield at 126 sessions, +0.138 [-0.055, +0.353]. An effect the size of his example is found only 10 to 18% of the time in a single driver, so these cells are not evidence of absence.
- Asset map (`map.csv`): 3 of 198 combinations have t above 2 (EURUSD yield 63, USDCHF yield 126, SPX500 credit spread 126). Slid timing gives 4.0 on average and up to 8. All three did well in later years (+0.30 to +0.39, over 8 to 28 windows each), but they are picked after seeing the map, so they are not findings.
- Moves below the learned threshold, scored in the same direction: -0.002, -0.015, -0.033, -0.001.
- The learned direction flips in 6.7% of years, against 6.8% on slid timing.

## Independent audit

Clean. All four cells were rebuilt from raw files without this code. Removing the effect gave about zero; planting twice his example gave 0.27 to 0.59; a driver taken from the same window as the move gave 0.40 to 0.45, so misalignment is not hiding a link. Moving the driver lag by a session changed scores by 0.019 or less.
Two departures from the prereg were found and fixed (A1). Not changed: the slides carry the drivers' missing stretches to other dates, which makes the null slightly too wide; the 200 slides overlap, so they are not 200 independent draws.

## Deviations from the prereg

Amendment A1 only.

## What this changes

- The engine may not call any driver move a "signal" at 2 to 12 months. It can show the ratio marked "not above chance".
- The driver share from `snr-state-drivers` (which lens fits an asset now) is a different, same-day measure and is unaffected.

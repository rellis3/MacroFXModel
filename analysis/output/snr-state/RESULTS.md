# snr-state: results

Prereg: `forge/SNR_STATE_PREREG.md` (committed in `3baa906b4`, 2026-12-25 21:55 UTC, before any real state was scored). Run 2026-12-25, seed 20261225, B = 2000, rerun the same day after the audit (amendment A1).
Branch `main`. Ledger ids: `snr-state-path` (null), `snr-state-path-slow` (underpowered), `snr-state-drivers` (validated), `snr-state-rules` (null), `snr-state-rules-quarter` (underpowered).

## Verdict: split. VALIDATED in sample: how much of an asset's move its macro drivers explain carries into the next month and quarter. NULL: whether price travels cleanly does not carry over at a day or a week. NULL or UNDERPOWERED: neither state changes what trend or fade rules earn.

## Scored cells

"Clean / noisy" is the chance the next window is clean after each state (persist), or what the trend rule earned in expected window moves before costs (rule).

| Cell | n | After clean / noisy | Gap [95% CI] | MDE / bar | Holm p | Halves | Held-out markets | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| path day persist | 23,463 | 0.338 / 0.333 | +0.5pp [-0.6, +1.7] | 2.4 / 6.0 | 1.000 | +1.2 / -0.3 | +1.5 [+0.3, +2.6] | holm:NO bar:NO scrambled:NO halves:NO held:yes | NULL |
| path day rule | 23,463 | -0.023 / -0.004 | -0.019σ [-0.047, +0.009] | 0.075 / 0.100 | 1.000 | -0.005 / -0.032 | -0.019 [-0.047, +0.012] | holm:NO bar:NO scrambled:NO halves:yes held:yes | NULL |
| path week persist | 22,123 | 0.328 / 0.350 | -2.2pp [-4.2, -0.3] | 6.0 / 7.0 | 1.000 | -3.5 / -1.0 | -0.6 [-2.5, +1.2] | holm:NO bar:NO scrambled:NO halves:yes held:yes | NULL |
| path week rule | 22,123 | 0.011 / -0.020 | +0.031σ [-0.013, +0.073] | 0.107 / 0.150 | 1.000 | +0.061 / +0.001 | +0.006 [-0.043, +0.055] | holm:NO bar:NO scrambled:NO halves:yes held:yes | NULL |
| path month persist | 48,677 | 0.315 / 0.372 | -5.7pp [-8.5, -2.8] | 6.3 / 10.0 | 0.009 | -8.2 / -3.8 | -2.6 [-5.8, +0.5] | holm:yes bar:NO scrambled:yes halves:yes held:yes | UNDERPOWERED |
| path month rule | 48,677 | -0.005 / 0.026 | -0.032σ [-0.094, +0.032] | 0.204 / 0.210 | 1.000 | -0.042 / -0.026 | -0.039 [-0.103, +0.032] | holm:NO bar:NO scrambled:NO halves:yes held:yes | NULL |
| path quarter persist | 50,297 | 0.290 / 0.362 | -7.1pp [-10.7, -3.5] | 9.8 / 10.0 | 0.064 | -10.1 / -4.6 | -0.7 [-4.6, +3.2] | holm:NO bar:NO scrambled:yes halves:yes held:yes | UNDERPOWERED |
| path quarter rule | 50,297 | 0.084 / 0.003 | +0.081σ [-0.047, +0.209] | 0.298 / 0.210 | 1.000 | +0.223 / -0.050 | -0.095 [-0.296, +0.098] | holm:NO bar:NO scrambled:NO halves:NO held:NO | UNDERPOWERED |
| drivers month persist | 40,383 | 0.520 / 0.191 | +32.9pp [+27.9, +37.8] | 9.2 / 7.0 | 0.000 | +42.8 / +24.6 | +11.8 [+6.1, +17.5] | holm:yes bar:yes scrambled:yes halves:yes held:yes | VALIDATED |
| drivers month rule | 40,383 | -0.028 / 0.047 | -0.074σ [-0.150, +0.003] | 0.144 / 0.200 | 0.392 | -0.053 / -0.090 | +0.007 [-0.068, +0.087] | holm:NO bar:NO scrambled:yes halves:yes held:NO | NULL |
| drivers quarter persist | 39,978 | 0.562 / 0.158 | +40.4pp [+32.9, +47.7] | 13.9 / 11.0 | 0.000 | +52.6 / +30.2 | +22.6 [+13.7, +31.2] | holm:yes bar:yes scrambled:yes halves:yes held:yes | VALIDATED |
| drivers quarter rule | 39,978 | 0.012 / 0.143 | -0.131σ [-0.241, -0.018] | 0.214 / 0.200 | 0.189 | -0.195 / -0.065 | -0.142 [-0.301, +0.000] | holm:NO bar:NO scrambled:yes halves:yes held:yes | UNDERPOWERED |

The month and quarter path cells were declared blind before the run: a planted regime with a true ratio of 1 was not found there. Both lean the other way (a clean quarter is followed by slightly fewer clean windows), which is weaker in the held-out markets.

## Trend and fade after costs (descriptive, `states.csv`)

Spread plus financing, the 10-year left out. No state has a net result above zero with an interval that excludes zero, for either rule at any horizon. The best is the trend rule after a low-driver quarter, +0.056 window moves [-0.065, +0.182].
Net does not equal gross minus cost across the first columns: use `trend_gross_costed_rows` for that.

## What the driver state is made of (post-hoc, `posthoc.txt`: can only demote or describe)

- Not only the dollar: without it (yield and risk) the month gap is +26pp and the quarter +34pp. Yield alone +20 / +28, dollar alone +36 / +43, risk alone +30 / +40.
- Part of it is slow drift: with thirds taken from the last three years only, +25 / +31pp.
- Not volatility: the gap is +29 to +46pp inside each third of the asset's own volatility.
- It fades: the correlation of the 63-session reading with itself is 0.39 a quarter later, 0.21 a year later, 0.04 after two years.
- It is weaker on the held-out markets (+12 / +23pp) and close to nothing on several crosses, copper and WTI (`assets.csv`).
- The moves are explained on the same day. It says nothing about which way price goes, or that a driver leads.

## Controls

Scrambled prices through the same code: all 12 gaps average within 0.013 of zero over 40 draws. Planted regimes are found at a day, a week, and for the drivers. 200 windows of each kind recomputed the slow way: 0 differences.

## Independent audit

Three cells rebuilt from raw data without this code matched to 4 decimals. Faults found and fixed (no verdict changed): a day with no yield was dropped, so "63 sessions" could stretch and its return was lost; four false steps in the ZN roll-adjusted file;
weekend financing on day holds; "current state" lagged by a window. The driver passes hold with a block of 504 sessions. The held-out markets share dates, the dollar and the S&P with the main ones, so they are support, not independent proof.

## Deviations from the prereg

Amendment A1 only.

## What this changes

- `state-horizon` may show each asset's driver share and dominant drivers with how often it carries over. The path reading may be shown as a description of the last 63 sessions, with no claim about the next.
- Neither state goes into a trading rule. Swiss 2-year yields end 2025-07-31 and the other yield files in October or November 2026: refresh them before anything shows a current driver state.
- Forward record: `snr-state-drivers-forward`.

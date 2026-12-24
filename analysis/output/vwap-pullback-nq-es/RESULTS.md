# vwap-pullback-nq-es — results

Prereg: `forge/VWAP_PULLBACK_NQ_ES_PREREG.md` (committed in `c60b31c3f`, 2026-12-24). Run 2026-12-24, seed 20261224, B = 2000.
Branch `main`. Ledger id: `vwap-pullback-nq-es`.

## Verdict: NULL

After an overnight that held outside the one-deviation band of its Globex VWAP, entering at the first New York pullback to VWAP in the overnight direction
earned nothing distinguishable from zero on NQ or ES, at 60 minutes or to the close. All four cells fail the first gate (net above zero) and all four
intervals sit below their pass bar. 2015-06-29 to 2026-08-21, 641 NQ and 638 ES trades.

## Scored cells (day-moves, net of costs)

| Cell | n | Gross | Net | 95% CI | MDE | Pass bar | Holm p | Vs shifted lines | Vs same minute, other days | Cell verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| NQ-60 | 641 | +0.022 | +0.011 | [-0.030, +0.053] | 0.074 | 0.08 | 1.00 | +0.023 [+0.000, +0.046] | +0.020 [-0.023, +0.063] | null |
| NQ-close | 641 | -0.015 | -0.026 | [-0.100, +0.049] | 0.138 | 0.15 | 1.00 | -0.002 [-0.034, +0.030] | -0.028 [-0.108, +0.049] | null |
| ES-60 | 638 | +0.005 | -0.025 | [-0.062, +0.013] | 0.065 | 0.08 | 0.74 | +0.013 [-0.009, +0.035] | -0.002 [-0.040, +0.036] | null |
| ES-close | 638 | -0.017 | -0.047 | [-0.122, +0.028] | 0.141 | 0.15 | 0.74 | -0.006 [-0.032, +0.020] | -0.027 [-0.106, +0.051] | null |

## Gates

| Gate | NQ-60 | NQ-close | ES-60 | ES-close |
|---|---|---|---|---|
| G1 net above zero (Holm) | fail | fail | fail | fail |
| G2 beats shifted lines | pass, by 0.0003 | fail | fail | fail |
| G3 beats same-minute control | fail | fail | fail | fail |
| G4 above holding the overnight direction | pass | pass | fail | pass |
| G5 both halves positive | pass (+0.010, +0.012) | fail | fail | fail |
| G6 positive at double cost | pass (+0.001) | fail | fail | fail |

The one shifted-line pass is not evidence: on the 424 sessions where all five lines were touched it falls to +0.015, t 1.6, and NQ-60 goes negative without its best 1% of trades (-0.002).

## Components (secondary family, 36 tests, BH q 0.10: none pass)

- **The bounce**: after the touch, price went a quarter day-move with the trade first 49.5% (NQ) and 49.6% (ES) of the time, the same as at the shifted lines.
- **The trend filter**: trending minus ordinary days, 60 minutes: NQ +0.024 [-0.033, +0.081], ES +0.016 [-0.030, +0.060].
- **Holding above the band from 09:30** (his continuation trade): NQ -0.027 / -0.035, ES -0.025 / -0.017 (60 minutes / close).
- **Holding the overnight direction on every trending day**: -0.007 to -0.055, all intervals include zero.
- **Waiting for a close back on the trend side**: +0.003 to +0.019, all include zero. **A resting limit at VWAP**: -0.043 to +0.008.
- **Stop one band beyond VWAP**: NQ -0.03R [-0.18, +0.14], ES -0.13R [-0.27, +0.02]; two trades in three were stopped.
- **Long and short apart**: shorts at 60 minutes were the best slice against the same-minute control (NQ +0.065, ES +0.056) and still fail, also after correction.
- **The opposite trade** loses its costs as well (-0.033 and -0.035 at 60 minutes): there is no reversal to fade.

## Audit
Independent, briefed with code and data only: clean. Every trade rebuilt from the raw bars without the study's code (same dates, sides, touch minutes, entries); results reproduced; no filled-bar
version, alternative control pool or block length moves a verdict. Highs and lows are the traded extremes in the NT8 bars; a missing minute carries the last close.

## Deviations from the prereg
None. Undisclosed detail found by the audit: the stop trade skips setups with under 1 point of risk (1 NQ, 5 ES).

## What this does not say
It tests his rule mechanically. He also waits for a nearby same-day option level that holds, and uses discretion; we have no history of those levels. An effect smaller than
about 0.05 day-moves on NQ (0.01 to 0.03 on ES) is not excluded. The first half of 2015 is warm-up.

## What this changes
VWAP stays a target line and is not used as an entry on index futures. Reopen only with a history of same-day option levels.

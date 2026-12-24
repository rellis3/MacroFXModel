# value-migration-daily-nq-es — results

Prereg: `forge/VALUE_MIGRATION_DAILY_NQ_ES_PREREG.md` (committed in `d20615f68`, 2026-12-24). Run 2026-12-24, seed 20261225, B = 2000.
Branch `main`. Ledger ids: `value-migration-daily-nq-es` (bias), `value-migration-daily-edge` (prior value edge).

## Verdict: NULL (both ledger ids)

A cash session whose point of control, or whole value area, sits above or below the session before says nothing usable about the direction of the next cash session on NQ or ES.
The prior value edge does not hold a first touch better than lines placed beside it. All six cells are powered and all six intervals sit below their pass bar.
2,725 scoreable sessions per market, 2015 to 2026-08-21.

## Bias: 09:30 open to 15:59 close, day-moves

| Cell | n | Gross | Net | 95% CI | MDE | Pass bar | Holm p | Excess over drift | Minus price twin | Cell verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| NQ-poc | 2706 | -0.007 | -0.019 | [-0.062, +0.023] | 0.077 | 0.08 | 1.00 | -0.012 [-0.054, +0.029] | +0.029 [-0.016, +0.076] | null |
| NQ-value | 2283 | +0.016 | +0.005 | [-0.038, +0.047] | 0.083 | 0.09 | 1.00 | +0.011 [-0.031, +0.053] | +0.035 [-0.006, +0.077] | null |
| ES-poc | 2708 | -0.012 | -0.043 | [-0.083, -0.003] | 0.074 | 0.08 | 0.22 | -0.015 [-0.055, +0.025] | -0.011 [-0.057, +0.032] | null |
| ES-value | 2254 | -0.008 | -0.039 | [-0.082, +0.004] | 0.081 | 0.09 | 0.38 | -0.011 [-0.054, +0.031] | +0.006 [-0.037, +0.048] | null |

Win rates 47.8% to 51.3%. Being long on the same days made +0.019 / +0.028 on NQ and -0.004 / -0.000 on ES after costs, more than the bias rule in all four cells.

## Edge: first touch of the prior value low (long) or high (short)

| Cell | n | Hold rate | Minus shifted lines | 95% CI | MDE | Pass bar | Holm p | Net 60 min (day-moves) | Cell verdict |
|---|---|---|---|---|---|---|---|---|---|
| NQ-edge | 775 | 47.0% | -1.8pp | [-5.5, +2.0] | 6.3pp | 7pp | 1.00 | -0.032 [-0.075, +0.007] | null |
| ES-edge | 773 | 50.3% | +1.6pp | [-2.4, +5.7] | 6.3pp | 7pp | 1.00 | -0.036 [-0.074, +0.002] | null |

## Gates

| Gate | NQ-poc | NQ-value | ES-poc | ES-value |
|---|---|---|---|---|
| G1 net above zero (Holm) | fail | fail | fail | fail |
| G2 beats its own drift | fail | fail | fail | fail |
| G3 beats the price twin | fail | fail | fail | fail |
| G4 both halves positive | fail (-0.047, +0.011) | fail (-0.023, +0.034) | fail | fail |
| G5 positive at double cost | fail | fail | fail | fail |

| Gate | NQ-edge | ES-edge |
|---|---|---|
| E1 holds more often than shifted lines (Holm) | fail | fail |
| E2 both halves | fail | pass (+0.2pp, +2.8pp) |
| E3 net 60 minutes above zero | fail | fail |

## Components (secondary family, 42 tests, BH q 0.10: none pass)

Excess over drift, day-moves.
- **Other horizons**: to 10:30, to 12:00, held from the 18:00 open, over two sessions: -0.029 to +0.018, all include zero.
- **Bigger or cleaner moves**: largest third of POC moves NQ -0.035, ES -0.033; value areas fully separate NQ -0.025, ES -0.011; two moves in a row -0.001, -0.008. All include zero, and none is above it.
- **Long and short apart**: -0.017 to +0.016.
- **Other ways to draw the POC** (one-tick rows; time instead of volume): -0.014 to +0.000.
- **Volume against price**: POC and closing price agree on 80% of days. On the 544 NQ and 564 ES days they disagree, following the POC gave +0.070 [-0.044, +0.189] and -0.028 [-0.139, +0.076].
- **The price twin**: NQ -0.040 [-0.084, +0.001], ES -0.002. No momentum in closes either.
- **The edge trade held to the close**: NQ -0.051, ES -0.063, both include zero.
- **The opposite bias** loses its costs too (-0.004 to -0.028): nothing to fade.

## Audit
Independent, briefed with code and data only: clean. Every side, touch and race was rebuilt from the raw bars without the study's code, with no mismatch on 2,725 days per market; a rerun was identical.
Ten other ways to draw the profile (row size, value-area method, half days included) keep every bias cell between -0.055 and +0.011 net, none with an interval above zero. The edge range is -3.6 to +2.8pp;
the auditor did not bootstrap those variants, and the most favourable ES one would put its upper bound near the 7pp bar. The secondary tests were checked by reading and rerun, not rebuilt.
Highs and lows are the traded extremes in the NT8 bars; a missing minute carries the last close. Data note: 19-22 October 2020 and a few roll-week days carry thin volume (11 NQ, 14 ES scored days);
dropping them moves nothing by more than 0.001.

## Deviations from the prereg
None.

## What this does not say
It tests the bias rule and the level mechanically. He also uses order flow, option levels and profile shape to pick entries. A bias effect under about 0.02 to 0.05 day-moves is not excluded, nor an edge of a
few points in the hold rate.

## What this changes
Day-to-day profile migration is not used for daily bias, and the prior value edge is not called a strong level on index futures.

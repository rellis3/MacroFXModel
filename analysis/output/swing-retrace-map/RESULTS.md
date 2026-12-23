# swing-retrace-map — results

Prereg: `forge/SWING_RETRACE_MAP_PREREG.md` (committed in `c22a89ae`, 2026-12-23). Run 2026-12-23, seed 20261223, B = 2000, 100 sign-flip draws.
Branch `claude/wizardly-planck-k5hz53`. Ledger ids: `swing-retrace-map-fib`, `swing-retrace-map-state`.

## Verdict: NULL

- **Fib depths (Q1, Q2): NULL on all six cells.** Pullbacks do not turn at, or bounce from, 23.6 / 38.2 / 50 / 61.8 / 78.6 / 88.6 more than at the
  depths a few points either side. Every interval excludes its pass bar.
- **State of the move (Q3): NULL for 1σ and 2σ swings, UNDERPOWERED for 4σ.** Leg size, speed, pullback time, momentum, trend, vol and session
  together add 0.3% / 0.1% / −0.5% Brier skill over depth alone, against a 1% bar.
- What does set the odds is depth. The observed chance of making a new extreme matches random direction to within about 1pp at every depth.

Data: 11 markets, OANDA M15 closes, 2018 to 2026-08-21. No highs or lows exist in this file, so nothing here depends on a bar's high or low, and
**wick reactions are untested**. 221,194 pullbacks summed over the three swing sizes (a big swing's pullback can count at more than one size); 49 still open at the end were counted and dropped.

## Scored cells

Turn: 1 = like neighbouring depths. Bounce: fib minus neighbours. Skill: over geometry plus drift.

| Cell | n | Estimate | 95% CI | Chance mean | MDE | Pass bar | Holm p | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| turn-1 | 120,474 | 0.98 | 0.96 to 1.01 | 0.99 | 0.05 | 1.06 | 1.00 | holm:FAIL above_chance:FAIL bar:FAIL halves:FAIL | NULL |
| bounce-1 | 119,384 | 0.01pp | -0.17pp to 0.19pp | -0.02pp | 0.34pp | 2.00pp | 1.00 | holm:FAIL above_chance:pass bar:FAIL halves:pass | NULL |
| skill-1 | 68,260 | 0.32% | 0.14% to 0.51% | 0.18% | 0.34% | 1.00% | 1.00 | holm:FAIL above_chance:pass bar:FAIL halves:pass | NULL |
| turn-2 | 66,118 | 1.01 | 0.96 to 1.05 | 0.99 | 0.09 | 1.16 | 1.00 | holm:FAIL above_chance:pass bar:FAIL halves:pass | NULL |
| bounce-2 | 38,156 | -0.07pp | -0.42pp to 0.27pp | -0.02pp | 0.64pp | 2.00pp | 1.00 | holm:FAIL above_chance:FAIL bar:FAIL halves:FAIL | NULL |
| skill-2 | 22,260 | 0.11% | -0.27% to 0.49% | -0.07% | 0.70% | 1.00% | 1.00 | holm:FAIL above_chance:pass bar:FAIL halves:pass | NULL |
| turn-4 | 34,602 | 1.04 | 0.95 to 1.12 | 0.98 | 0.16 | 1.21 | 1.00 | holm:FAIL above_chance:pass bar:FAIL halves:pass | NULL |
| bounce-4 | 11,349 | 0.21pp | -0.51pp to 0.93pp | -0.05pp | 1.32pp | 2.00pp | 1.00 | holm:FAIL above_chance:pass bar:FAIL halves:pass | NULL |
| skill-4 | 6,658 | -0.51% | -1.39% to 0.38% | -0.40% | 1.63% | 1.00% | 1.00 | holm:FAIL above_chance:FAIL bar:FAIL halves:FAIL | UNDERPOWERED |

## Controls

- **Sign-flipped returns** (same volatility, random direction): column "Chance mean".
- **Planted signals** are found: in the prereg §5, and by the audit on real returns (a 20% chance of being turned at each fib clears the turn bar at every
  scale; the audit's plant did not establish detection at 78.6 and 88.6).
- **Halves**: `halves` in `results.json`. **Bug audit** (2026-12-23, `bug-audit` agent): scored cells reproduced exactly; one fault, in the unscored
  state cells and map, fixed in Amendment A1.

## Deviations from the prereg

Amendment A1 (post-hoc, demotes or describes only).

## Descriptive (not part of the verdict)

### Depth map: observed / chance

Columns: chance of a new extreme before a full retrace; chance of the pullback reaching deeper; median further give-back; median time to resolve.

**Swings of 1σ or more**

| Now at | n | New extreme first | Reaches 50 | Reaches 61.8 | Reaches 78.6 | Further | Resolves in |
|---|---|---|---|---|---|---|---|
| 20% | 38,383 | 72% / 72% | 50% / 51% | 42% / 43% | 34% / 35% | 24pp | 9h |
| 30% | 28,783 | 63% / 63% | 67% / 67% | 56% / 57% | 46% / 46% | 33pp | 12h |
| 40% | 22,991 | 54% / 53% | 84% / 84% | 71% / 70% | 57% / 57% | 39pp | 14h |
| 50% | 19,198 | 45% / 45% | — | 84% / 84% | 68% / 68% | 37pp | 13h |
| 60% | 16,429 | 36% / 36% | — | 98% / 98% | 79% / 79% | 31pp | 12h |
| 70% | 14,163 | 27% / 27% | — | — | 90% / 90% | 23pp | 9h |
| 80% | 12,091 | 19% / 19% | — | — | — | 15pp | 5h |
| 90% | 9,250 | 11% / 11% | — | — | — | 7pp | 2h |

**Swings of 2σ or more**

| Now at | n | New extreme first | Reaches 50 | Reaches 61.8 | Reaches 78.6 | Further | Resolves in |
|---|---|---|---|---|---|---|---|
| 20% | 12,951 | 75% / 75% | 47% / 47% | 39% / 39% | 32% / 31% | 23pp | 26h |
| 30% | 9,425 | 65% / 65% | 65% / 65% | 54% / 54% | 44% / 43% | 33pp | 37h |
| 40% | 7,406 | 55% / 56% | 82% / 82% | 69% / 68% | 55% / 55% | 41pp | 43h |
| 50% | 6,078 | 46% / 47% | — | 84% / 83% | 67% / 67% | 41pp | 44h |
| 60% | 5,225 | 37% / 37% | — | 97% / 97% | 78% / 78% | 34pp | 39h |
| 70% | 4,560 | 28% / 28% | — | — | 89% / 90% | 26pp | 28h |
| 80% | 3,958 | 19% / 19% | — | — | — | 17pp | 18h |
| 90% | 3,325 | 10% / 10% | — | — | — | 8pp | 6h |

"Now at" is the first M15 close at or through that depth, so the average close is a few points deeper. Hours are trading hours.

### State of the move (top third minus bottom third, in points of "new extreme first", after Amendment A1)

| Swing | State | Raw gap | Chance gap | Excess | z | 2018–22 / 2023–26 | Survives BH |
|---|---|---|---|---|---|---|---|
| 1σ | leg size (sigma) | -1.4 | -0.5 | -0.9 | -1.62 | -1.1 / -0.7 | no |
| 1σ | leg speed | +0.4 | +0.3 | +0.1 | +0.17 | +0.2 / +0.1 | no |
| 1σ | pullback time / leg time | +3.6 | +2.6 | +1.0 | +1.53 | +0.8 / +1.2 | no |
| 1σ | momentum into level (1h) | +2.4 | +2.3 | +0.1 | +0.16 | +0.0 / +0.1 | no |
| 1σ | pullback speed | +0.4 | +1.4 | -1.0 | -1.59 | -1.0 / -1.0 | no |
| 1σ | 20-day trend with the leg | -1.5 | -0.5 | -1.1 | -0.80 | +0.3 / -2.9 | no |
| 1σ | short vol / long vol | +0.8 | -0.3 | +1.1 | +2.15 | +1.1 / +1.0 | no |
| 1σ | London+NY vs Asia+late | -0.7 | +0.3 | -1.0 | -1.99 | -1.5 / -0.5 | no |
| 1σ | up legs vs down legs | +3.1 | +0.0 | +3.1 | +3.32 | +2.0 / +4.6 | yes |
| 2σ | leg size (sigma) | -1.9 | -0.2 | -1.7 | -1.48 | +0.2 / -4.1 | no |
| 2σ | leg speed | +0.5 | +0.1 | +0.4 | +0.39 | +1.7 / -1.3 | no |
| 2σ | pullback time / leg time | +3.8 | +1.9 | +1.9 | +1.95 | +2.7 / +0.8 | no |
| 2σ | momentum into level (1h) | -0.3 | +1.0 | -1.2 | -1.42 | -0.2 / -2.6 | no |
| 2σ | pullback speed | -0.8 | +0.6 | -1.4 | -1.35 | -0.8 / -2.1 | no |
| 2σ | 20-day trend with the leg | -1.5 | -0.7 | -0.7 | -0.32 | +0.8 / -2.7 | no |
| 2σ | short vol / long vol | +1.3 | -0.1 | +1.3 | +1.40 | +0.8 / +1.9 | no |
| 2σ | London+NY vs Asia+late | -1.2 | +0.4 | -1.6 | -1.81 | -1.6 / -1.5 | no |
| 2σ | up legs vs down legs | +2.7 | -0.0 | +2.7 | +1.74 | +1.3 / +4.6 | no |
| 4σ | leg size (sigma) | -1.2 | +0.5 | -1.7 | -0.71 | -1.7 / -1.8 | no |
| 4σ | leg speed | -0.1 | -0.0 | -0.1 | -0.03 | +1.5 / -2.3 | no |
| 4σ | pullback time / leg time | +3.6 | +1.6 | +2.0 | +1.10 | +4.8 / -1.6 | no |
| 4σ | momentum into level (1h) | -0.3 | +0.5 | -0.8 | -0.55 | -0.8 / -0.8 | no |
| 4σ | pullback speed | -2.7 | -0.3 | -2.4 | -1.27 | -4.6 / +0.6 | no |
| 4σ | 20-day trend with the leg | -0.9 | -0.9 | -0.0 | -0.01 | +0.1 / -0.2 | no |
| 4σ | short vol / long vol | +0.4 | -0.2 | +0.6 | +0.33 | -0.5 / +1.9 | no |
| 4σ | London+NY vs Asia+late | -1.6 | +0.2 | -1.7 | -1.47 | -2.6 / -0.7 | no |
| 4σ | up legs vs down legs | +3.0 | -0.2 | +3.2 | +1.10 | +0.0 / +7.5 | no |

The one survivor, up legs resuming more often than down legs, has no fib or retracement content. A rising market over the sample would produce it; that
cause was not tested. It is a candidate for its own prereg, not a result.

## What this changes

- A fib depth is not to be scored as a confluence in the engines, desk terminal or Helix Live. `js/levelSources.js` still emits `swing_fib` as a level
  source; that is unchanged here and is the owner's call.
- A retracement gauge may show depth and the plain odds from the map as context, not as a signal.
- Reopen with 1-minute highs and lows (wicks), or for swings smaller than 1σ.

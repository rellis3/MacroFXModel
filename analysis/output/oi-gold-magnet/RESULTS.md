# oi-gold-magnet: results (2026-11-30)

Prereg: `forge/OI_GOLD_MAGNET_PREREG.md` (pushed 98ddc6f7 before scoring). Seed 20261130, date-clustered bootstrap B 2000. Script `scripts/oi-gold-magnet/magnet.py`; numbers in `results.json`.

**Plain answer: on gold, OI lines are not magnets.** Price reaches a call wall, put wall, gamma peak or max pain exactly as often as any other price the same distance from the 07:00 price: 23.2% vs 23.0%. Around monthly expiry it's the same. The expiry-day pin and the expiry-window hold cells are too small to call either way.

## Sample
877 sessions (2022-11-08 .. 2026-04-16), 3,758 real sites and 14,193 placebo sites. Excluded and counted: 717 sites within 0.10σ of the open and 746 beyond 3σ. Scored: 3,609 real sites. Expiry window (front OG expiry 0-3 business days away): 159 sessions. Expiry day (0-1 business days): 79 sessions. Real lines sit a median 1.35σ from the open (placebos 1.32σ), so most are out of reach on a normal day.

## Zero control (run first, passed)
The +0.25σ placebo family scored as "real" against the other three: M1 −0.16pp [−1.06, +0.79] (bar ±2), M3 −1.66pp [−4.40, +1.16] (bar ±4).

## Gated cells
| Cell | Real | Expected (same distance) | E | 95% CI | Halves | n | Verdict |
|---|---|---|---|---|---|---|---|
| M1 reach, all lines | 23.2% | 23.0% | +0.31pp | [−0.47, +1.13] | +0.29 / +0.34 | 3,609 | **NULL** |
| M2 call wall | | | +0.01 | [−1.23, +1.25] | −0.17 / +0.21 | 1,675 | **NULL** |
| M2 put wall | | | +0.95 | [−0.15, +2.05] | +1.14 / +0.80 | 1,695 | **NULL** |
| M2 gamma peak | | | +0.28 | [−1.52, +2.02] | +1.32 / −0.30 | 829 | **NULL** |
| M2 max pain | | | −1.53 | [−4.06, +1.11] | −3.02 / −0.58 | 332 | **NULL** |
| M3 reach, expiry window | | | +1.35 | [−1.09, +4.16] | +2.82 / +0.86 | 659 | **NULL** |
| M4 close pin (gamma peak / max pain within 1σ), expiry day | | | +5.67 | [−4.04, +16.29] | n/a / 0.0 | 54 | **UNDERPOWERED** |
| M5 first-touch hold, expiry window (shifted copies) | held | placebo | +2.66 | [−5.20, +10.42] | +8.35 / −3.69 | 238 | **UNDERPOWERED** |

The M4 first half could not be computed: too few expiry-day placebos per distance bin in that half. BH across M2: no type passes (smallest one-sided p, put wall, 0.045).

## Reported, not gated
- Reach by starting distance: ≤0.5σ +0.47pp (70.0% vs 69.5%, n 607); 0.5-1σ +2.38pp [−0.98, +5.78] (n 745); >1σ −0.42pp (n 2,257).
- ±0.5σ placebos only: +0.25pp. Pin on all days (gamma peak / max pain): −0.44pp.
- Per year M1: 2022 +2.4, 2023 +0.5, 2024 −0.4, 2025 +0.5, 2026 +1.2 (every CI spans 0).
- Median time to first reach: 390 minutes for both real and placebo.
- M3 per type: call wall +1.8, put wall +2.3, gamma peak +3.0, max pain −22.7 (n 6).

## What it changes
On gold the "Magnet" label on max pain has no support, and neither has a magnet reading of walls or the gamma peak. Together with `oi-profile-gold-history` (hold NULL), gold OI Profile lines behave like ordinary prices, both for reaching them and for bouncing off them. The ★ is unchanged; it stays with `oi-gamma-peak-pin` F1, as the owner decided.

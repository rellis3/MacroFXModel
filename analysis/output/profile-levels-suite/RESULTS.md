# profile-levels-suite — results

Prereg: `forge/PROFILE_LEVELS_SUITE_PREREG.md` (committed in `bd1d92e67`, 2026-12-25 06:16 UTC, before any real level was read). Run 2026-12-25, seed 20261225, B = 2000.
Branch `main`. Ledger ids: `profile-levels-suite-reject` (null), `-size` (underpowered), `-drift` (underpowered), `-naked` (underpowered), `-eighty` (null).

## Verdict: NULL for rejection at the POC, value edges and weekly levels, and for the 80% rule. UNDERPOWERED for naked POCs and for most size and drift cells.

No scored cell passes (0 of 16, every Holm p ≥ 0.66). 7 are NULL and 9 UNDERPOWERED. The comparison is always a made-up line 0.25 to 0.75σ away, touched in the same market and hour at a similar
distance from the open. Five markets (NQ, ES, GC, 6E, CL), 2015-01 → 2026-12-23, real futures volume, 29,361 first touches.

## Scored cells

| Cell | n | Real / made-up | Difference [95% CI] | MDE / bar | Holm p | Beats draws | Halves (to 2020 / from 2021) | Second control | Held-out markets | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|
| dPOC reject | 6,899 | 0.508 / 0.500 | +0.8pp [-0.6pp, +2.2pp] | 2.6pp / 3.0pp | 1.00 | 0.82 | +2.1pp / -0.7pp | +0.4pp | +1.7pp [+0.5pp, +2.8pp] | holm:NO bar:NO draws:NO halves:NO second:yes held:yes | NULL |
| dPOC size | 6,899 | 0.184 / 0.187 | -1.9% [-5.0%, +1.3%] | 6.0% / 6.0% | 1.00 | 0.95 | -0.6% / -3.0% | -3.3% | -5.4% [-7.6%, -3.1%] | holm:NO bar:NO draws:yes halves:yes second:yes held:yes | UNDERPOWERED |
| dPOC drift | 6,896 | -0.001 / -0.017 | +0.016σ [-0.016σ, +0.048σ] | 0.062σ / 0.060σ | 1.00 | 0.82 | +0.034σ / -0.001σ | -0.005σ | +0.017σ [-0.013σ, +0.046σ] | holm:NO bar:NO draws:NO halves:NO second:NO held:yes | UNDERPOWERED |
| dEdge reject | 14,802 | 0.490 / 0.500 | -1.0pp [-1.9pp, -0.1pp] | 1.8pp / 3.0pp | 0.66 | 1.00 | -2.1pp / -0.0pp | -1.1pp | -1.0pp [-1.8pp, -0.3pp] | holm:NO bar:NO draws:yes halves:yes second:yes held:yes | NULL |
| dEdge size | 14,802 | 0.195 / 0.195 | +0.2% [-1.7%, +2.3%] | 3.8% / 6.0% | 1.00 | 0.25 | +1.5% / -1.0% | -2.4% | -0.2% [-1.8%, +1.3%] | holm:NO bar:NO draws:NO halves:NO second:NO held:NO | NULL |
| dEdge drift | 14,796 | -0.027 / -0.016 | -0.011σ [-0.031σ, +0.010σ] | 0.039σ / 0.060σ | 1.00 | 0.70 | -0.019σ / -0.001σ | -0.029σ | -0.005σ [-0.020σ, +0.009σ] | holm:NO bar:NO draws:NO halves:yes second:yes held:yes | NULL |
| nPOC reject | 2,949 | 0.491 / 0.484 | +0.7pp [-1.5pp, +2.8pp] | 4.1pp / 3.0pp | 1.00 | 0.78 | +0.8pp / +0.8pp | - | +1.2pp [-0.5pp, +3.0pp] | holm:NO bar:NO draws:NO halves:yes second:yes held:yes | UNDERPOWERED |
| nPOC size | 2,949 | 0.239 / 0.245 | -2.5% [-6.4%, +1.5%] | 7.5% / 6.0% | 1.00 | 0.93 | -0.8% / -3.3% | - | -0.2% [-4.1%, +3.8%] | holm:NO bar:NO draws:NO halves:yes second:yes held:yes | UNDERPOWERED |
| nPOC drift | 2,949 | -0.004 / -0.000 | -0.003σ [-0.045σ, +0.038σ] | 0.082σ / 0.060σ | 1.00 | 0.20 | +0.036σ / -0.045σ | - | +0.012σ [-0.024σ, +0.046σ] | holm:NO bar:NO draws:NO halves:NO second:yes held:NO | UNDERPOWERED |
| wPOC reject | 1,569 | 0.477 / 0.490 | -1.2pp [-3.6pp, +1.2pp] | 4.7pp / 5.0pp | 1.00 | 0.72 | -1.2pp / -1.1pp | -0.9pp | -0.3pp [-2.7pp, +2.2pp] | holm:NO bar:NO draws:NO halves:yes second:yes held:yes | NULL |
| wPOC size | 1,569 | 0.202 / 0.212 | -4.8% [-10.1%, +0.9%] | 10.8% / 10.5% | 1.00 | 0.95 | -3.3% / -4.9% | -8.2% | -1.9% [-6.3%, +2.9%] | holm:NO bar:NO draws:yes halves:yes second:yes held:yes | UNDERPOWERED |
| wPOC drift | 1,569 | -0.005 / -0.044 | +0.038σ [-0.015σ, +0.087σ] | 0.097σ / 0.090σ | 1.00 | 0.93 | +0.056σ / +0.009σ | -0.000σ | +0.020σ [-0.022σ, +0.065σ] | holm:NO bar:NO draws:NO halves:yes second:NO held:yes | UNDERPOWERED |
| wEdge reject | 3,142 | 0.493 / 0.484 | +0.9pp [-0.9pp, +2.7pp] | 3.5pp / 4.0pp | 1.00 | 0.75 | +1.2pp / +0.4pp | +0.9pp | -0.7pp [-2.4pp, +1.1pp] | holm:NO bar:NO draws:NO halves:yes second:yes held:NO | NULL |
| wEdge size | 3,142 | 0.223 / 0.220 | +1.4% [-2.7%, +5.6%] | 7.9% / 7.0% | 1.00 | 0.60 | -1.4% / +4.5% | -2.8% | -0.9% [-4.1%, +2.7%] | holm:NO bar:NO draws:NO halves:NO second:NO held:NO | UNDERPOWERED |
| wEdge drift | 3,142 | -0.034 / -0.010 | -0.024σ [-0.059σ, +0.009σ] | 0.064σ / 0.060σ | 1.00 | 0.90 | -0.043σ / -0.001σ | -0.032σ | -0.002σ [-0.033σ, +0.028σ] | holm:NO bar:NO draws:NO halves:yes second:yes held:yes | UNDERPOWERED |
| eighty | 2,167 | 0.381 / 0.383 | -0.2pp [-2.7pp, +2.3pp] | 4.9pp / 5.0pp | 1.00 | 0.30 | -1.0pp / +0.6pp | - | -1.5pp [-3.4pp, +0.5pp] | holm:NO bar:NO draws:NO halves:NO second:yes held:yes | NULL |

reject = 0.25σ back before 0.25σ through. size = |move| after 60 minutes. drift = signed move back the way price came after a day.
An UNDERPOWERED cell could not be ruled out at its own bar; it is not a sign that something is there. `dPOC size` misses by a hair (MDE 6.01% against 6%; its interval does exclude the bar).

## The grid (registered decomposition)

489 cells: market, part of day, weekday, volatility, trend, speed, open inside or outside value, side, touch number, naked age, VAH/VAL from inside/outside. **0 survive** Benjamini-Hochberg. 34 have p < 0.05;
the same grid on made-up lines gives 23 on average and up to 36. So no day, session or regime stands out. File: `grid.csv`.

## Magnet

| Level | Reached in the session, real minus made-up (main) | Held-out markets |
|---|---|---|
| Yesterday's POC | +1.6pp [+0.5, +2.7], survives BH | +2.9pp [+2.1, +3.8] |
| Yesterday's value edges | +0.6pp [-0.1, +1.3] | +0.9pp [+0.3, +1.5] |
| Naked POC | +0.6pp [-0.3, +1.4] | +0.4pp [-0.3, +1.1] |
| Weekly POC / edges | -0.2 / 0.0pp | +0.6 / -0.6pp |

The POC row is mostly the direction it lies in, not the POC (post-hoc, can only demote): against made-up lines on the SAME side of the open it is +0.3pp [-1.0, +1.7] main and +1.0pp [+0.1, +1.9] held out.

## Small things that did repeat (descriptive, not a pass)

- **Yesterday's POC, very short range**: 0.10σ back before 0.10σ through 51.2% against 48.7% at made-up lines: +2.6pp [+1.2, +4.0]; +2.8pp [+1.6, +3.9] on the held-out markets; closer matching +2.2 / +2.6pp. Price goes about
  0.011σ less far through it in 15 minutes. By 0.25σ the main-market gap is +0.8pp and by 0.50σ it is -0.4pp. A 51/49 split at 0.10σ is worth about 0.0025σ before any cost (under a point on NQ).
  It was one of the listed barrier sensitivities, not a scored cell.
- **Yesterday's value edges** reject slightly LESS than made-up lines: -1.0pp main [-1.9, -0.1], -1.0pp held out [-1.8, -0.3]. Fails Holm and is a third of the bar.

## Controls

- Planted signal: 6% of failed rejections flipped was found 20 of 20 times (mean +3.0pp). The audit planted ramps in the price paths and rebuilt everything: injected +4.0pp, found +4.5pp; injected -8.8pp, found -7.1pp.
- Highs and lows are the traded extremes in the NT8 bars; missing minutes cannot create a touch. In the touch minute only "through" counts, for real and made-up lines alike.
- Finer matching (15-minute or hourly time, distance tenths, side) changes no scored conclusion: `posthoc_match.csv`.

## Independent audit (2026-12-25) and deviations

Faults found, fixed and rerun; no verdict changed: the second control counted repeat weekly touches; two time-of-day bins differed from the prereg; weekly levels re-armed each session without a 0.25σ move;
114 sessions with no prior value area were counted as "open outside value". First run and corrected run have identical scored estimates.
Upstream, not fixed here: `nt8_stitch.py` sets a roll ratio of 1.0 when two contracts share no earlier bar, which leaves a false jump (GC 27 of 108 rolls). It touches 0.65% of real and 0.75% of made-up touches; leaving them out moves
no main cell by more than 0.0025. Magnet and `eighty` were not rerun without them. Naked POCs gave 2,949 touches against about 4,800 on made-up lines, so those cells lost their power.

## What this changes

The engine may draw a POC, value edge or naked POC as a reference line, with the ordinary odds of any line at that distance and hour. It may not call one support, resistance, a target or a magnet, and these levels are not a confluence.
The 80% rule is false as taught: the far edge was reached by the close 38% of the time, the same as a shifted value area (38%).
Not tested: a trade after costs, cash-session profiles, composite profiles, high/low-volume nodes, today's developing POC, order flow at the touch, levels stacked together.
Naked POCs reopen with more history or markets pooled in a new prereg.

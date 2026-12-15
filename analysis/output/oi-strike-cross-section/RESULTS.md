# oi-strike-cross-section — results

Prereg: `forge/OI_STRIKE_CROSS_SECTION_PREREG.md` (committed in `8f1b7a1ba`, 2026-12-15 17:34 UTC). Run 2026-12-15 17:36 to 17:39 UTC, seed 20261215, B = 2000.
Branch `research/oi-strike-cross-section`. Ledger ids: `oi-strike-cross-section-hist-q1..q3`, `oi-strike-cross-section-q1..q3`.

## Verdict: NULL on the long history (all three questions), UNDERPOWERED on our own captures (all three questions)

Across 31,600 first touches of ordinary and large strikes (9 markets, 1,536 dates, 2020-09 to 2026-08), the size of a strike makes no difference to what price does
there. The smallest third held 48.5% of the time and the largest third 48.5%. The move over the next hour was 1.11 times normal for both. Expiry (0-7 days against 8+) and PIN
against BREAKOUT do not change that. The history could have found an effect a quarter to nine tenths of the pass bar, so this is a real null for monthly and quarterly open interest.

Our own captures (2,150 touches, 81 dates, with weeklies) point nowhere clearly and are too short to rule things out on expiry or regime.

## Scored cells: history

Units: hold = change in the hold rate (0.10 = 10 points); move = log change in the 60-minute range (0.10 = about 10%). Bar 0.10.

| Cell | Touches | Smallest to largest strike | 95% CI (date) | 95% CI (week) | MDE | Holm p | Shuffle percentile | Halves | Markets same sign | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| Q1-hold | 29,985 | -0.003 | [-0.020, +0.014] | [-0.018, +0.012] | 0.025 | 1.00 | 39 | -0.010 / +0.004 | 6/9 | NULL |
| Q1-move | 31,150 | +0.004 | [-0.013, +0.019] | [-0.012, +0.020] | 0.023 | 1.00 | 51 | +0.005 / +0.003 | 4/9 | NULL |
| Q2-hold | 6,029 | -0.019 | [-0.077, +0.043] | [-0.080, +0.043] | 0.092 | 1.00 | 36 | -0.014 / -0.028 | 4/9 | NULL |
| Q2-move | 6,264 | +0.006 | [-0.056, +0.066] | [-0.053, +0.064] | 0.087 | 1.00 | 42 | -0.036 / +0.052 | 5/9 | NULL |
| Q3-hold | 29,985 | -0.013 | [-0.047, +0.022] | [-0.050, +0.021] | 0.055 | 1.00 | 19 | +0.003 / -0.032 | 4/9 | NULL |
| Q3-move | 31,150 | +0.013 | [-0.019, +0.046] | [-0.020, +0.048] | 0.056 | 1.00 | 82 | -0.020 / +0.053 | 4/9 | NULL |

## Scored cells: own captures

| Cell | Touches | Smallest to largest strike | 95% CI (date) | 95% CI (week) | MDE | Holm p | Shuffle percentile | Halves | Markets same sign | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| Q1-hold | 2,047 | +0.010 | [-0.053, +0.076] | [-0.048, +0.072] | 0.101 | 1.00 | 62 | +0.015 / +0.010 | 6/11 | UNDERPOWERED |
| Q1-move | 2,127 | -0.006 | [-0.062, +0.051] | [-0.060, +0.053] | 0.107 | 1.00 | 40 | -0.041 / +0.027 | 5/11 | UNDERPOWERED |
| Q2-hold | 1,874 | +0.065 | [-0.047, +0.183] | [-0.018, +0.150] | 0.171 | 1.00 | 81 | +0.159 / -0.035 | 9/11 | UNDERPOWERED |
| Q2-move | 1,951 | -0.142 | [-0.255, -0.013] | [-0.254, -0.033] | 0.179 | 0.21 | 2 | -0.191 / -0.085 | 8/11 | UNDERPOWERED |
| Q3-hold | 2,047 | +0.065 | [-0.057, +0.182] | [-0.081, +0.210] | 0.201 | 1.00 | 82 | -0.034 / +0.165 | 7/11 | UNDERPOWERED |
| Q3-move | 2,127 | +0.034 | [-0.072, +0.149] | [-0.076, +0.135] | 0.171 | 1.00 | 78 | +0.077 / -0.005 | 5/11 | UNDERPOWERED |

The one to watch is own Q2-move: strikes whose gamma sits in 0-7 day expiries were followed by smaller moves than strikes whose gamma sits further out (-0.142, raw p 0.035).
It passed every gate except the correction for six cells (Holm p 0.21), and its MDE (0.179) is above its own estimate. The history shows nothing (+0.006 [-0.056, +0.066]), but it has no
weeklies, so it is not the same test. It is a candidate for a forward prereg, not a finding.

## Gates failed

- hist Q1-hold: failed size, ci, ci_week, holm, halves, shuffle, round
- hist Q1-move: failed size, ci, ci_week, holm, markets, shuffle
- hist Q2-hold: failed size, ci, ci_week, holm, markets, shuffle
- hist Q2-move: failed size, ci, ci_week, holm, halves, markets, shuffle
- hist Q3-hold: failed size, ci, ci_week, holm, halves, markets, shuffle
- hist Q3-move: failed size, ci, ci_week, holm, halves, markets, shuffle
- own Q1-hold: failed size, ci, ci_week, holm, markets, shuffle, round
- own Q1-move: failed size, ci, ci_week, holm, halves, markets, shuffle, round
- own Q2-hold: failed size, ci, ci_week, holm, halves, shuffle
- own Q2-move: failed holm
- own Q3-hold: failed size, ci, ci_week, holm, halves, markets, shuffle
- own Q3-move: failed size, ci, ci_week, holm, halves, markets, shuffle

## Controls

- **Other-day price paths** (real strikes, another day's prices): 20 history and 40 own draws average about zero on every cell (prereg §5). Planted 0.10 hold effect read back as 0.098.
- **Shuffled sizes** within the session, 500 runs: percentiles in the tables.
- **Round numbers** controlled: no estimate changes meaningfully.
- **Bug audit:** 300 random own touches recomputed from the raw files with separate code: 0 mismatches on touch result, strike price or 60-minute move.
- **Highs and lows:** OANDA M1 mid bars as stored, no filled bars.
- The touch bar can only count as "through", so hold rates sit just under 50% (48.5% history, 48.2% own) for every strike alike.

## Deviations from the prereg

- The prereg was committed before the run (17:34:46 UTC; first outcome file 17:36:57) but its push failed and it reached GitHub only after the run. The order rests on local commit and file times.
- Unresolved races: history 1,572 neither side by 22:00 and 43 both in one bar; own 102 and 1. Dropped from hold, as registered.

## Decomposition (post-hoc, results seen; describes only)

- **A few giant strikes?** History strikes holding 30%+ of the session's gamma (3,427 touches): hold +0.3 points [-1.7, +2.2]; move +5.5% [+3.4, +7.5]. The move is **not the strike**: giving the flag to a
  random other strike in the same session produces the same +5.3% [+3.6, +7.0]. It marks the kind of session. The single largest strike per session: move +2.4%, inside the random-strike range.
- **Near and far apart** (`audit.json`): own near -0.061 [-0.127, +0.010] and far +0.081 [+0.009, +0.150] on move; history both about zero.
- **Slices:** BH at 10%: 0 of 20 own and 0 of 21 history slices survive.

### Map: history

| Cut | Small third: touches, hold %, move | Middle | Big third | Slope on hold [95% CI] |
|---|---|---|---|---|
| all: all | 11,177, 48.5%, 1.11 | 8,970, 48.7%, 1.101 | 9,838, 48.5%, 1.108 | -0.003 [-0.019, +0.014] |
| regime: BREAKOUT | 4,736, 48.5%, 1.128 | 3,761, 48.8%, 1.116 | 4,291, 49.1%, 1.114 | +0.005 [-0.018, +0.031] |
| regime: PIN | 6,441, 48.4%, 1.093 | 5,209, 48.6%, 1.092 | 5,547, 48.1%, 1.101 | -0.009 [-0.032, +0.015] |
| group: fx | 6,629, 49.0%, 1.077 | 5,166, 48.7%, 1.067 | 5,994, 49.4%, 1.086 | +0.003 [-0.019, +0.026] |
| group: gold | 1,260, 49.0%, 1.208 | 1,042, 48.0%, 1.226 | 1,012, 48.0%, 1.222 | -0.028 [-0.084, +0.029] |
| group: index | 3,288, 47.3%, 1.139 | 2,762, 48.8%, 1.123 | 2,832, 46.8%, 1.14 | -0.008 [-0.040, +0.023] |
| expiry: mostly 0-7 DTE | 1,613, 48.5%, 1.119 | 1,915, 48.7%, 1.126 | 2,364, 47.4%, 1.137 | -0.019 [-0.062, +0.027] |
| expiry: mostly 8+ DTE | 9,564, 48.5%, 1.108 | 7,055, 48.6%, 1.095 | 7,474, 48.9%, 1.099 | +0.003 [-0.017, +0.022] |
| type: call heavy | 4,109, 48.4%, 1.058 | 2,946, 49.0%, 1.07 | 3,188, 49.2%, 1.089 | +0.006 [-0.025, +0.037] |
| type: mixed | 3,593, 48.3%, 1.105 | 3,431, 48.1%, 1.076 | 3,939, 46.9%, 1.092 | -0.025 [-0.054, +0.004] |
| type: put heavy | 3,475, 48.7%, 1.18 | 2,593, 48.9%, 1.164 | 2,711, 50.1%, 1.156 | +0.011 [-0.018, +0.043] |
| oi_change: flat | 7,140, 48.5%, 1.098 | 6,108, 48.7%, 1.09 | 7,472, 48.4%, 1.1 | -0.002 [-0.024, +0.018] |
| oi_change: growing 5%+ | 3,614, 48.6%, 1.127 | 2,511, 47.9%, 1.128 | 1,946, 49.1%, 1.141 | -0.007 [-0.041, +0.029] |
| oi_change: shrinking 5%+ | 423, 46.3%, 1.122 | 351, 53.3%, 1.095 | 420, 47.9%, 1.105 | +0.013 [-0.076, +0.102] |
| distance: 0.25-0.5 | 3,675, 48.9%, 1.008 | 3,002, 49.9%, 0.992 | 3,317, 49.0%, 1.015 | -0.006 [-0.035, +0.023] |
| distance: 0.5-1 | 4,425, 48.9%, 1.094 | 3,625, 48.1%, 1.116 | 3,919, 49.0%, 1.105 | -0.001 [-0.028, +0.026] |
| distance: 1-2 | 3,077, 47.4%, 1.26 | 2,343, 47.8%, 1.233 | 2,602, 47.2%, 1.261 | -0.001 [-0.035, +0.032] |
| regime x expiry: BREAKOUT / 0-7 | 692, 47.8%, 1.139 | 825, 48.8%, 1.1 | 1,102, 46.6%, 1.124 | -0.026 [-0.094, +0.041] |
| regime x expiry: BREAKOUT / 8+ | 4,044, 48.7%, 1.126 | 2,936, 48.7%, 1.119 | 3,189, 50.0%, 1.11 | +0.017 [-0.012, +0.045] |
| regime x expiry: PIN / 0-7 | 921, 49.0%, 1.1 | 1,090, 48.5%, 1.132 | 1,262, 48.2%, 1.152 | -0.013 [-0.068, +0.045] |
| regime x expiry: PIN / 8+ | 5,520, 48.3%, 1.092 | 4,119, 48.6%, 1.079 | 4,285, 48.0%, 1.09 | -0.008 [-0.035, +0.018] |

### Map: own captures

| Cut | Small third: touches, hold %, move | Middle | Big third | Slope on hold [95% CI] |
|---|---|---|---|---|
| all: all | 739, 48.7%, 1.128 | 606, 46.5%, 1.082 | 702, 49.1%, 1.077 | +0.010 [-0.053, +0.073] |
| regime: BREAKOUT | 439, 51.7%, 1.173 | 361, 45.2%, 1.099 | 400, 50.2%, 1.104 | -0.010 [-0.090, +0.075] |
| regime: PIN | 300, 44.3%, 1.047 | 245, 48.6%, 1.052 | 302, 47.7%, 1.052 | +0.052 [-0.045, +0.150] |
| group: fx | 262, 49.6%, 1.116 | 203, 44.3%, 1.035 | 251, 49.0%, 1.162 | -0.003 [-0.113, +0.102] |
| group: gold | 96, 53.1%, 1.15 | 77, 42.9%, 1.087 | 86, 47.7%, 1.114 | -0.024 [-0.221, +0.192] |
| group: index | 381, 47.0%, 1.148 | 326, 48.8%, 1.098 | 365, 49.6%, 1.048 | +0.028 [-0.057, +0.116] |
| expiry: mostly 0-7 DTE | 477, 46.3%, 1.113 | 423, 48.7%, 1.052 | 485, 48.5%, 1.087 | +0.043 [-0.030, +0.118] |
| expiry: mostly 8+ DTE | 262, 53.1%, 1.134 | 183, 41.5%, 1.114 | 217, 50.7%, 1.031 | -0.041 [-0.153, +0.082] |
| type: call heavy | 189, 45.5%, 1.119 | 137, 53.3%, 1.002 | 106, 52.8%, 0.944 | +0.123 [-0.055, +0.280] |
| type: mixed | 246, 48.8%, 1.063 | 237, 43.5%, 1.104 | 323, 46.1%, 1.071 | +0.007 [-0.103, +0.117] |
| type: put heavy | 304, 50.7%, 1.177 | 232, 45.7%, 1.102 | 273, 51.3%, 1.162 | -0.026 [-0.127, +0.084] |
| oi_change: flat | 314, 46.2%, 1.121 | 221, 52.0%, 1.035 | 307, 55.4%, 1.076 | +0.111 [+0.023, +0.197] |
| oi_change: growing 5%+ | 418, 50.0%, 1.126 | 379, 43.3%, 1.102 | 387, 44.4%, 1.083 | -0.068 [-0.141, +0.009] |
| oi_change: shrinking 5%+ | 7, 85.7%, 1.473 | 6, 50.0%, 1.369 | 8, 37.5%, 1.051 | n/a |
| distance: 0.25-0.5 | 222, 50.0%, 0.989 | 207, 46.4%, 0.917 | 266, 49.6%, 1.014 | +0.006 [-0.115, +0.132] |
| distance: 0.5-1 | 312, 48.1%, 1.09 | 254, 46.1%, 1.155 | 269, 48.3%, 1.057 | -0.004 [-0.111, +0.103] |
| distance: 1-2 | 205, 48.3%, 1.396 | 145, 47.6%, 1.239 | 167, 49.7%, 1.252 | +0.056 [-0.089, +0.190] |
| regime x expiry: BREAKOUT / 0-7 | 285, 50.2%, 1.191 | 260, 47.3%, 1.061 | 281, 49.8%, 1.118 | +0.029 [-0.075, +0.128] |
| regime x expiry: BREAKOUT / 8+ | 154, 54.5%, 1.128 | 101, 39.6%, 1.173 | 119, 51.3%, 1.071 | -0.057 [-0.210, +0.100] |
| regime x expiry: PIN / 0-7 | 192, 40.6%, 1.002 | 163, 50.9%, 1.047 | 204, 46.6%, 1.072 | +0.098 [-0.015, +0.214] |
| regime x expiry: PIN / 8+ | 108, 50.9%, 1.161 | 82, 43.9%, 1.069 | 98, 50.0%, 1.023 | -0.001 [-0.218, +0.224] |

## What this changes

Pages may not say a bigger OI strike holds better or moves price more. Nothing was switched on or off. Own captures: about 95 dates are needed for Q1, about 260 for Q2 and about 330 for Q3 to reach the bar;
Q2-move is the cell worth its own forward prereg. This does not touch `oi-gamma-peak-pin`, which runs on its own.

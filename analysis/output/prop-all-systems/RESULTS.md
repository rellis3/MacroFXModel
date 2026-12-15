# prop-all-systems — results

Prereg: `forge/PROP_ALL_SYSTEMS_PREREG.md` (committed in `d26d21ff8`, 2026-12-14; amendments A1 pre-results, A2 post-hoc, A3 pre-results pass 2, A4 post-hoc).
Run 2026-12-14, seed 20261214, 5,000 paths per cell, block 5; edge CI stationary bootstrap block 10, B = 2,000.
Branch `main`. Ledger id `prop-all-systems`. Scripts `scripts/prop-all-systems/` (`systems.py` loaders, `propsim.py`
simulator, `run.py`, `table.py`). Toolkit uploads (C.OG's `Date,Return %,MAE %` at 1% risk per trade, plus each
`_ZERO_EDGE` twin): `toolkit/<system>.csv`.

## Verdict: CONTEXT (a screen)

28 systems, each at five risk sizes, on FTMO 2-step and Goat 2-Step GOAT, each against its zero-edge twin.

**One system clears the registered gate on both firms: `noise-area-momentum-NQ`** (Nasdaq intraday noise-area momentum,
vol-targeted, net of the study's costs, worst point from its own minute bars). FTMO at 1% risk: funded **78%** vs
**27%** for its twin, P(any payout) 75%, a median 174 trading days to funded, EV **+11.1%** of the account per challenge vs
+1.3% for the twin. Goat at 0.5%: funded 82% vs 17%, EV **+1.9%** vs −0.2%. Its daily mean is positive after Holm across 28
systems. This is a screen pass, not a result: its own study is UNDERPOWERED ("strong Nasdaq cell"), it was built on
NQ futures, and FTMO/Goat trade the NAS100 CFD. It goes to a confirmation prereg before any money.

**Two other "pays from its edge" rows do not stand** (A2): `analogml-motif` (backtest with optimistic same-bar ties;
the live motif bot won 25% of 44 trades against a 40% break-even) and `portfolio-book` (the 4-sleeve reference book, not
CFD-tradeable, flattered window; the tradeable version, `portfolio-book-prop`, pays from the structure only).

**The prop structure pays on its own, on FTMO, not on Goat.** On FTMO most zero-edge twins have positive EV
(capped loss, refunded fee, 80% of gains paid). Eleven systems are EV-positive on FTMO, most of them only because of that:
`futures-qlike-p90-follow`, `overnight-hold`, `noise-area-momentum-ES`, `nq-forecast-target-ev` beat their twins but
their own edge is not significant after Holm; `gold-night-range-breakout`, `gamma-regime-trades`, `rule-a-pre2020` are
EV-positive **while losing to their own twin** (pure structure). On Goat almost nothing pays: **Goat Guard** (a day
whose open trades fall 1% cuts the split, the fourth time closes the account) closes 77–97% of funded accounts within a
year at the sizes that can pass, and the 6% caps on the first two payouts hold the rest down. Only noise-area NQ (+1.9%),
futures-qlike (+0.55%), noise-area ES (+0.24%) and gold-night-range (+0.02%) are positive there.

**The losers are honest losers.** Every system with a clearly negative edge (17 of 28) is EV-negative on both firms;
the structure does not rescue a system that loses ~0.05R or more per trade.

## Control

THE MIRROR: a planted +0.1R per trade on `cog-setup-a`'s twin (0.5% risk) lifts funded from 28% to 99% (FTMO) and
30% to 99% (Goat). The simulator responds to an edge.

## Ranked tables (best risk size per system; twin at the same size)

"Edge CI" is the 95% interval of the mean **daily** result in 1R units (calendar weekdays, zero on no-trade days).
EV per challenge = P(funded) × (12-month payouts + refund) − fee, % of the account. Days are trading days.

### FTMO 2-step (fee 0.54%)

| System | Trades | Mean per trade | Edge CI (daily, 1R units) | Holm p | Best risk | Funded (twin) | P(any payout) | Days to funded | EV per challenge (twin) | Gap | Call |
|---|---|---|---|---|---|---|---|---|---|---|---|
| analogml-motif | 28,423 | +0.098 | [+0.869, +1.236] | 0.00 | 0.1% | 100% (23%) | 100% | 134 | +21.41% (+0.60%) | +20.81% | pays from its edge |
| noise-area-momentum-NQ | 2,281 | +0.078 | [+0.034, +0.094] | 0.00 | 1.0% | 78% (27%) | 75% | 174 | +11.13% (+1.31%) | +9.82% | pays from its edge |
| futures-qlike-p90-follow | 1,364 | +0.054 | [-0.014, +0.099] | 1.00 | 1.0% | 44% (26%) | 36% | 113 | +4.65% (+1.56%) | +3.10% | pays from the structure only |
| overnight-hold | 3,911 | +0.034 | [+0.006, +0.099] | 0.40 | 0.5% | 51% (23%) | 47% | 262 | +3.72% (+0.73%) | +2.99% | pays from the structure only |
| noise-area-momentum-ES | 2,347 | +0.029 | [-0.008, +0.058] | 1.00 | 1.0% | 41% (24%) | 35% | 175 | +3.17% (+1.08%) | +2.09% | pays from the structure only |
| nq-forecast-target-ev | 1,550 | +0.022 | [-0.024, +0.067] | 1.00 | 1.0% | 35% (26%) | 30% | 135 | +2.46% (+1.21%) | +1.25% | pays from the structure only |
| gold-night-range-breakout | 2,558 | -0.022 | [-0.061, +0.022] | 1.00 | 2.0% | 24% (28%) | 16% | 36 | +1.34% (+1.91%) | -0.57% | pays from the structure only |
| portfolio-book | 2,911 | +0.081 | [+0.022, +0.077] | 0.00 | 0.5% | 24% (5%) | 21% | 368 | +0.77% (-0.38%) | +1.15% | pays from its edge |
| gamma-regime-trades | 353 | -0.027 | [-0.027, +0.014] | 1.00 | 2.0% | 21% (30%) | 17% | 202 | +0.67% (+1.63%) | -0.95% | pays from the structure only |
| rule-a-pre2020 | 1,386 | -0.040 | [-0.224, +0.138] | 1.00 | 0.5% | 19% (24%) | 12% | 64 | +0.45% (+1.03%) | -0.58% | pays from the structure only |
| portfolio-book-prop | 1,303 | +0.019 | [-0.014, +0.034] | 1.00 | 1.0% | 13% (11%) | 10% | 225 | +0.10% (-0.09%) | +0.19% | pays from the structure only |
| jordan-line-F | 3,845 | -0.109 | [-0.496, -0.045] | 1.00 | 0.5% | 10% (20%) | 5% | 28 | -0.06% (+0.81%) | -0.87% | doesn't pay |
| cog-setup-b | 4,536 | -0.201 | [-0.504, -0.206] | 1.00 | 1.0% | 10% (21%) | 3% | 13 | -0.12% (+1.26%) | -1.38% | doesn't pay |
| nq-continuation-execution | 2,681 | -0.050 | [-0.142, -0.028] | 1.00 | 1.0% | 9% (30%) | 6% | 77 | -0.19% (+1.89%) | -2.08% | doesn't pay |
| rates-residual-catchup | 1,682 | -0.058 | [-0.071, -0.017] | 1.00 | 2.0% | 9% (24%) | 5% | 69 | -0.24% (+1.20%) | -1.44% | doesn't pay |
| gamma-regime-trades-fx | 1,963 | -0.081 | [-0.157, -0.054] | 1.00 | 2.0% | 9% (21%) | 4% | 31 | -0.28% (+0.90%) | -1.18% | doesn't pay |
| gold-line-system-tick | 3,523 | -0.170 | [-0.586, -0.236] | 1.00 | 0.5% | 5% (25%) | 2% | 42 | -0.41% (+1.52%) | -1.93% | doesn't pay |
| futures-oc-tp-fade-p75 | 3,377 | -0.065 | [-0.176, -0.073] | 1.00 | 2.0% | 6% (15%) | 2% | 24 | -0.42% (+0.07%) | -0.49% | doesn't pay |
| cog-setup-a | 6,142 | -0.066 | [-0.204, -0.109] | 1.00 | 2.0% | 5% (12%) | 1% | 19 | -0.45% (-0.06%) | -0.39% | doesn't pay |
| analogml-pattern | 19,815 | -0.037 | [-0.407, -0.142] | 1.00 | 0.25% | 2% (15%) | 1% | 105 | -0.49% (+0.29%) | -0.78% | doesn't pay |
| short-vx-rule | 52 | +0.218 | [+0.001, +0.006] | 0.05 | 2.0% | 1% (0%) | 0% | 799 | -0.53% (-0.54%) | +0.01% | doesn't pay |
| forge-gold-oos | 10,112 | -0.083 | [-0.720, -0.342] | 1.00 | 0.25% | 0% (11%) | 0% | 52 | -0.53% (-0.12%) | -0.41% | doesn't pay |
| line-touch-limit-unseen | 1,045 | -0.377 | [-0.223, -0.128] | 1.00 | 2.0% | 0% (19%) | 0% | 48 | -0.54% (+0.58%) | -1.12% | doesn't pay |
| oi-line-close-entry | 3,314 | -0.106 | [-6.907, -0.967] | 1.00 | 0.1% | 0% (9%) | 0% | 25 | -0.54% (-0.17%) | -0.37% | doesn't pay |
| range-edge-limit-fade | 24,006 | -0.109 | [-1.196, -0.862] | 1.00 | 0.25% | 0% (21%) | 0% | 52 | -0.54% (+0.81%) | -1.35% | doesn't pay |
| daily-open-fib-retest | 1,252 | -0.724 | [-0.360, -0.271] | 1.00 | 2.0% | 0% (27%) | 0% | 27 | -0.54% (+2.02%) | -2.56% | doesn't pay |
| jordan-atr-band | 4,483 | -0.794 | [-1.454, -1.088] | 1.00 | 0.1% | 0% (12%) | 0% | — | -0.54% (-0.11%) | -0.43% | doesn't pay |
| jordan-atr-band-cont | 6,347 | -0.771 | [-1.869, -1.622] | 1.00 | 0.1% | 0% (7%) | 0% | — | -0.54% (-0.34%) | -0.20% | doesn't pay |

### Goat 2-Step GOAT (fee 0.458%)

| System | Trades | Mean per trade | Edge CI (daily, 1R units) | Holm p | Best risk | Funded (twin) | P(any payout) | Days to funded | EV per challenge (twin) | Gap | Call |
|---|---|---|---|---|---|---|---|---|---|---|---|
| noise-area-momentum-NQ | 2,281 | +0.078 | [+0.034, +0.094] | 0.00 | 0.5% | 82% (17%) | 73% | 347 | +1.93% (-0.24%) | +2.17% | pays from its edge |
| futures-qlike-p90-follow | 1,364 | +0.054 | [-0.014, +0.099] | 1.00 | 0.5% | 56% (26%) | 40% | 298 | +0.55% (-0.12%) | +0.67% | pays from the structure only |
| noise-area-momentum-ES | 2,347 | +0.029 | [-0.008, +0.058] | 1.00 | 0.5% | 40% (18%) | 30% | 406 | +0.24% (-0.22%) | +0.46% | pays from the structure only |
| gold-night-range-breakout | 2,558 | -0.022 | [-0.061, +0.022] | 1.00 | 0.5% | 15% (26%) | 11% | 309 | +0.02% (+0.73%) | -0.71% | pays from the structure only |
| overnight-hold | 3,911 | +0.034 | [+0.006, +0.099] | 0.40 | 0.25% | 39% (9%) | 23% | 496 | -0.06% (-0.40%) | +0.34% | doesn't pay |
| nq-forecast-target-ev | 1,550 | +0.022 | [-0.024, +0.067] | 1.00 | 0.5% | 42% (22%) | 24% | 373 | -0.09% (-0.29%) | +0.19% | doesn't pay |
| portfolio-book | 2,911 | +0.081 | [+0.022, +0.077] | 0.00 | 0.5% | 20% (4%) | 12% | 351 | -0.19% (-0.43%) | +0.25% | doesn't pay (beats its twin) |
| analogml-motif | 28,423 | +0.098 | [+0.869, +1.236] | 0.00 | 0.1% | 100% (25%) | 19% | 124 | -0.24% (-0.45%) | +0.21% | doesn't pay (beats its twin) |
| gamma-regime-trades | 353 | -0.027 | [-0.027, +0.014] | 1.00 | 2.0% | 24% (33%) | 11% | 179 | -0.24% (-0.13%) | -0.11% | doesn't pay |
| rule-a-pre2020 | 1,386 | -0.040 | [-0.224, +0.138] | 1.00 | 0.25% | 16% (25%) | 8% | 179 | -0.32% (-0.20%) | -0.12% | doesn't pay |
| portfolio-book-prop | 1,303 | +0.019 | [-0.014, +0.034] | 1.00 | 0.5% | 9% (6%) | 4% | 452 | -0.38% (-0.42%) | +0.04% | doesn't pay |
| cog-setup-b | 4,536 | -0.201 | [-0.504, -0.206] | 1.00 | 0.25% | 5% (32%) | 2% | 84 | -0.38% (+1.34%) | -1.72% | doesn't pay |
| jordan-line-F | 3,845 | -0.109 | [-0.496, -0.045] | 1.00 | 0.25% | 8% (27%) | 2% | 94 | -0.43% (-0.32%) | -0.10% | doesn't pay |
| rates-residual-catchup | 1,682 | -0.058 | [-0.071, -0.017] | 1.00 | 2.0% | 4% (10%) | 1% | 41 | -0.44% (-0.41%) | -0.03% | doesn't pay |
| gamma-regime-trades-fx | 1,963 | -0.081 | [-0.157, -0.054] | 1.00 | 1.0% | 4% (33%) | 1% | 99 | -0.45% (-0.11%) | -0.34% | doesn't pay |
| short-vx-rule | 52 | +0.218 | [+0.001, +0.006] | 0.05 | 2.0% | 2% (0%) | 0% | 761 | -0.45% (-0.46%) | +0.01% | doesn't pay |
| nq-continuation-execution | 2,681 | -0.050 | [-0.142, -0.028] | 1.00 | 0.5% | 3% (31%) | 1% | 218 | -0.45% (+0.05%) | -0.50% | doesn't pay |
| futures-oc-tp-fade-p75 | 3,377 | -0.065 | [-0.176, -0.073] | 1.00 | 1.0% | 3% (24%) | 1% | 75 | -0.45% (-0.26%) | -0.20% | doesn't pay |
| gold-line-system-tick | 3,523 | -0.170 | [-0.586, -0.236] | 1.00 | 0.5% | 4% (21%) | 0% | 36 | -0.45% (-0.39%) | -0.06% | doesn't pay |
| cog-setup-a | 6,142 | -0.066 | [-0.204, -0.109] | 1.00 | 1.0% | 3% (31%) | 0% | 55 | -0.46% (-0.25%) | -0.21% | doesn't pay |
| forge-gold-oos | 10,112 | -0.083 | [-0.720, -0.342] | 1.00 | 0.25% | 0% (6%) | 0% | 32 | -0.46% (-0.45%) | -0.01% | doesn't pay |
| daily-open-fib-retest | 1,252 | -0.724 | [-0.360, -0.271] | 1.00 | 0.1% | 0% (0%) | 0% | — | -0.46% (-0.46%) | +0.00% | doesn't pay |
| range-edge-limit-fade | 24,006 | -0.109 | [-1.196, -0.862] | 1.00 | 0.1% | 0% (18%) | 0% | — | -0.46% (-0.36%) | -0.10% | doesn't pay |
| line-touch-limit-unseen | 1,045 | -0.377 | [-0.223, -0.128] | 1.00 | 0.1% | 0% (0%) | 0% | — | -0.46% (-0.46%) | +0.00% | doesn't pay |
| jordan-atr-band | 4,483 | -0.794 | [-1.454, -1.088] | 1.00 | 0.1% | 0% (14%) | 0% | — | -0.46% (-0.35%) | -0.11% | doesn't pay |
| jordan-atr-band-cont | 6,347 | -0.771 | [-1.869, -1.622] | 1.00 | 0.1% | 0% (4%) | 0% | — | -0.46% (-0.45%) | -0.01% | doesn't pay |
| oi-line-close-entry | 3,314 | -0.106 | [-6.907, -0.967] | 1.00 | 0.1% | 0% (4%) | 0% | 24 | -0.46% (-0.46%) | +0.00% | doesn't pay |
| analogml-pattern | 19,815 | -0.037 | [-0.407, -0.142] | 1.00 | 0.1% | 0% (12%) | 0% | 399 | -0.46% (-0.46%) | -0.00% | doesn't pay |

Mirror: {"system": "cog-setup-a", "size": 0.5, "planted_R_per_trade": 0.1, "ftmo": {"twin_funded": 0.2774, "planted_funded": 0.9942, "ok": true}, "goat": {"twin_funded": 0.3046, "planted_funded": 0.9942, "ok": true}}

## Deviations from the prereg

A1 (pre-results): Goat Guard and payout-cap mechanics from the firm's own pages. A2 (post-hoc, demote only): real
intraday worst points for noise-area; analogml-motif and portfolio-book labelled as not standing.

## Caveats that move numbers

- The replica is still **unchecked against C.OG's real toolkit** (agenda card Q1). Upload `toolkit/<system>.csv` and its
  twin to his tool to compare.
- Fees are assumptions (FTMO 0.54%, Goat 0.458% = $458 regular price; Goat has run $224-229 sales). EV is linear in the
  fee; the break-even fee per cell is in results.json.
- MAE (the worst point inside a day) is stored for 9 systems; for the rest it is min(0, result), which is optimistic on
  the daily-loss limits and Goat Guard. Stored: jordan-atr-band(-cont), overnight-hold, portfolio-book(-prop),
  nq-forecast-target-ev, analogml-pattern/-motif, noise-area NQ/ES (A2).
- Goat Guard is approximated as at most one trigger a day, from the day's worst point.
- Best-of-five sizes flatters each system a little; the twin is taken at the same size.

## Descriptive: time and money for the screen pass (noise-area NQ)

FTMO, 1% risk: 12-month funded payout 14.4% of the account on average (median at funded week 26: 8.1%), first payout at
the first 10-day window, 32% of funded accounts blown within the year. Goat, 0.5%: 2.9% a year, 86% blown within the
year (Goat Guard), first payout after a median 40 funded days.

## What this changes

Nothing goes live. `noise-area-momentum-NQ` goes to a confirmation prereg (forward paper record on the NAS100 CFD with
real costs, or an out-of-time backtest) before any challenge is bought on it. Pass 2 (the systems needing new adapters
or a regenerated trade dump) runs under its own amendment. The table tells the owner which challenges would only be a
bet on FTMO's structure: that is allowed, knowingly, but it says nothing about the system.

---

# Pass 2 (amendment A3, run 2026-12-15)

29 more systems through the same simulator, firms, sizes, twins and gate: the yield-spread book, the honest atlas
books, G10 carry, the swing book, the Jordan race, the gold band/line systems, value migration, residual/hedge books,
education backtests and others (A3 table). Loaders `systems2.py`; `run.py --pass2` then `--merge` →
`results_pass2.json`. Seed 20261214; random streams keyed 1000 + the system's position. Holm runs **jointly over all
57 systems** (pass 1 + pass 2); the pass-2-only Holm is in results_pass2.json. Every regenerated trade dump reproduced
its banked headline before use (A4 lists them). Ten systems were not run, with reasons (A3).

## Verdict: CONTEXT — nothing in pass 2 stands as a funded-account edge

**One row clears the gate mechanically and does not stand: `rules-book`** (FTMO 2% funded 76% vs twin 22%, EV +8.3% vs
+0.7%; Goat EV +2.6%). The book is in-sample by construction and two of its three sleeves were later deflated from
validated (family Holm). A4 demotes it.

**`gold-line-system-jordan` shows FTMO EV +8.3% (twin +1.5%) but does not clear the gate (joint Holm p 0.61), and its
number does not stand**: the edge sits in same-minute M1 fills the tick check did not confirm (A4).

**The yield-spread book** (`ys-long`, six pairs, 1976-2026): FTMO 2% funded 21% vs 13%, EV +0.82% vs +0.14%; Goat EV
−0.27%. Joint Holm p 0.21, and the trade file carries the GS2 lookahead found on 2026-10-17. Does not stand.

**Everything else is structure or loss.** Fourteen more rows are EV-positive on FTMO only because the twin is
(hedge-residual-CARRY, river-stops, value-migration-best, h4-trend-hold, gold-band-fade-A2, residual-pca, oi-gamma,
cog-yield-dir, swing-book, Jordan race S1, trade-at-lines, g10 carry A0, gold-band-fade-A1); eight of them lose to their
own twin. On Goat the best honest row is h4-trend-hold at +0.54% (twin +0.18%), not significant.

**The honest atlas books, G10 carry, the swing book and the Jordan race:**
- Atlas vote / asia fib / monday fib (honest gonogo): **doesn't pay** on either firm; 0% funded at every size.
- G10 carry A0 (monthly): FTMO EV +0.23% (twin −0.12%), Goat −0.17%; edge CI spans 0. Structure only.
- Swing book (2023-26 replay, net of costs and financing): FTMO +0.59% vs twin +1.52% (worse than zero edge); Goat −0.31%.
- Jordan race S1: FTMO +0.46% vs +0.62%; S2 doesn't pay.

## Tables

### FTMO 2-step (fee 0.54%)

| System | Trades | Mean per trade | Edge CI (daily, 1R units) | Holm p | Best risk | Funded (twin) | P(any payout) | Days to funded | EV per challenge (twin) | Gap | Call |
|---|---|---|---|---|---|---|---|---|---|---|---|
| gold-line-system-jordan | 647 | +0.306 | [+0.015, +0.269] | 0.61 | 0.5% | 58% (26%) | 50% | 116 | +8.34% (+1.48%) | +6.86% | pays from the structure only |
| rules-book | 311 | +0.334 | [+0.016, +0.034] | 0.00 | 2.0% | 76% (22%) | 73% | 258 | +8.33% (+0.69%) | +7.64% | pays from its edge |
| gold-band-fade-A2 | 936 | +0.055 | [-0.024, +0.087] | 1.00 | 1.0% | 40% (27%) | 33% | 111 | +3.76% (+1.65%) | +2.11% | pays from the structure only |
| hedge-residual-CARRY | 2,434 | +0.005 | [-0.036, +0.041] | 1.00 | 1.0% | 36% (34%) | 30% | 145 | +2.36% (+2.13%) | +0.23% | pays from the structure only |
| river-stops | 891 | +0.013 | [-0.053, +0.085] | 1.00 | 1.0% | 32% (26%) | 27% | 146 | +2.30% (+1.37%) | +0.92% | pays from the structure only |
| value-migration-best | 1,255 | +0.044 | [-0.038, +0.081] | 1.00 | 0.5% | 34% (27%) | 28% | 204 | +2.09% (+1.29%) | +0.80% | pays from the structure only |
| h4-trend-hold | 16,719 | +0.010 | [-0.182, +0.319] | 1.00 | 0.25% | 31% (27%) | 22% | 51 | +1.86% (+1.26%) | +0.60% | pays from the structure only |
| residual-pca-idx6 | 2,540 | -0.008 | [-0.045, +0.027] | 1.00 | 1.0% | 28% (30%) | 22% | 151 | +1.41% (+1.65%) | -0.24% | pays from the structure only |
| residual-pca-wide10 | 2,108 | -0.013 | [-0.057, +0.027] | 1.00 | 1.0% | 25% (33%) | 21% | 135 | +1.24% (+2.05%) | -0.81% | pays from the structure only |
| gold-band-fade-A1 | 1,021 | -0.025 | [-0.068, +0.039] | 1.00 | 2.0% | 21% (26%) | 13% | 37 | +1.14% (+1.78%) | -0.63% | pays from the structure only |
| oi-gamma-bot-backtest | 1,114 | -0.043 | [-0.107, +0.043] | 1.00 | 2.0% | 18% (27%) | 11% | 41 | +1.09% (+2.48%) | -1.38% | pays from the structure only |
| ys-long-yield-spread | 1,173 | +0.098 | [+0.003, +0.015] | 0.21 | 2.0% | 21% (13%) | 17% | 272 | +0.82% (+0.14%) | +0.68% | pays from the structure only |
| cog-yield-dir-oos | 1,521 | -0.033 | [-0.060, +0.008] | 1.00 | 2.0% | 20% (31%) | 14% | 60 | +0.75% (+2.22%) | -1.48% | pays from the structure only |
| swing-book | 1,104 | -0.026 | [-0.109, +0.058] | 1.00 | 1.0% | 17% (26%) | 12% | 93 | +0.59% (+1.52%) | -0.94% | pays from the structure only |
| jordan-race-S1 | 3,752 | -0.011 | [-0.207, +0.153] | 1.00 | 0.25% | 16% (19%) | 12% | 127 | +0.46% (+0.62%) | -0.17% | pays from the structure only |
| trade-at-lines-follow-p75 | 3,404 | -0.056 | [-0.146, -0.020] | 1.00 | 1.0% | 15% (28%) | 10% | 47 | +0.27% (+1.76%) | -1.49% | pays from the structure only |
| g10-carry-A0 | 260 | +0.069 | [-0.002, +0.008] | 1.00 | 2.0% | 18% (12%) | 16% | 456 | +0.23% (-0.12%) | +0.35% | pays from the structure only |
| hedge-residual-MR | 2,430 | -0.074 | [-0.114, -0.034] | 1.00 | 2.0% | 10% (23%) | 5% | 44 | -0.17% (+1.05%) | -1.22% | doesn't pay |
| dip-bias-with | 1,574 | -0.048 | [-0.059, -0.003] | 1.00 | 2.0% | 9% (17%) | 5% | 76 | -0.20% (+0.47%) | -0.67% | doesn't pay |
| hedge-residual-MOM | 2,434 | -0.110 | [-0.150, -0.070] | 1.00 | 2.0% | 8% (25%) | 4% | 34 | -0.26% (+1.36%) | -1.63% | doesn't pay |
| ladder-per-line | 2,990 | -0.086 | [-0.169, -0.091] | 1.00 | 2.0% | 4% (21%) | 2% | 31 | -0.43% (+0.76%) | -1.19% | doesn't pay |
| jordan-race-S2 | 8,519 | -0.101 | [-0.749, -0.414] | 1.00 | 0.5% | 1% (12%) | 0% | 31 | -0.52% (-0.02%) | -0.50% | doesn't pay |
| futures-exhaustion-vwap | 70,260 | -0.076 | [-2.526, -1.406] | 1.00 | 0.1% | 1% (9%) | 0% | 41 | -0.52% (-0.20%) | -0.33% | doesn't pay |
| value-migration-base | 11,793 | -0.084 | [-0.449, -0.274] | 1.00 | 0.5% | 0% (21%) | 0% | 61 | -0.53% (+0.83%) | -1.36% | doesn't pay |
| atlas-monday-fib-honest | 650 | -0.271 | [-0.194, -0.076] | 1.00 | 1.0% | 0% (18%) | 0% | 87 | -0.53% (+0.53%) | -1.07% | doesn't pay |
| jordan-vwap-session-reversion | 55,200 | -0.114 | [-2.702, -1.978] | 1.00 | 0.25% | 0% (8%) | 0% | 12 | -0.54% (-0.36%) | -0.18% | doesn't pay |
| close-reversal-C2 | 136,543 | -0.252 | [-21.977, -18.003] | 1.00 | 0.1% | 0% (0%) | 0% | — | -0.54% (-0.54%) | +0.00% | doesn't pay |
| atlas-vote-honest | 27,480 | -0.060 | [-1.850, -1.040] | 1.00 | 0.1% | 0% (5%) | 0% | 79 | -0.54% (-0.36%) | -0.18% | doesn't pay |
| atlas-asia-fib-honest | 4,100 | -0.414 | [-1.618, -1.221] | 1.00 | 0.1% | 0% (7%) | 0% | — | -0.54% (-0.32%) | -0.22% | doesn't pay |

### Goat 2-Step GOAT (fee 0.458%)

| System | Trades | Mean per trade | Edge CI (daily, 1R units) | Holm p | Best risk | Funded (twin) | P(any payout) | Days to funded | EV per challenge (twin) | Gap | Call |
|---|---|---|---|---|---|---|---|---|---|---|---|
| gold-line-system-jordan | 647 | +0.306 | [+0.015, +0.269] | 0.61 | 0.25% | 73% (27%) | 67% | 277 | +3.78% (+0.39%) | +3.39% | pays from the structure only |
| rules-book | 311 | +0.334 | [+0.016, +0.034] | 0.00 | 2.0% | 66% (21%) | 54% | 225 | +2.64% (+0.03%) | +2.60% | pays from its edge |
| h4-trend-hold | 16,719 | +0.010 | [-0.182, +0.319] | 1.00 | 0.1% | 35% (27%) | 29% | 265 | +0.54% (+0.18%) | +0.36% | pays from the structure only |
| hedge-residual-CARRY | 2,434 | +0.005 | [-0.036, +0.041] | 1.00 | 0.5% | 27% (25%) | 22% | 356 | +0.22% (+0.09%) | +0.13% | pays from the structure only |
| gold-band-fade-A2 | 936 | +0.055 | [-0.024, +0.087] | 1.00 | 0.25% | 22% (8%) | 19% | 509 | +0.21% (-0.27%) | +0.48% | pays from the structure only |
| value-migration-best | 1,255 | +0.044 | [-0.038, +0.081] | 1.00 | 0.25% | 25% (16%) | 20% | 438 | +0.18% (-0.11%) | +0.30% | pays from the structure only |
| river-stops | 891 | +0.013 | [-0.053, +0.085] | 1.00 | 0.5% | 32% (23%) | 22% | 360 | +0.15% (-0.05%) | +0.20% | pays from the structure only |
| residual-pca-idx6 | 2,540 | -0.008 | [-0.045, +0.027] | 1.00 | 0.5% | 18% (23%) | 13% | 366 | -0.11% (+0.01%) | -0.12% | doesn't pay |
| residual-pca-wide10 | 2,108 | -0.013 | [-0.057, +0.027] | 1.00 | 0.5% | 16% (26%) | 12% | 357 | -0.13% (+0.15%) | -0.28% | doesn't pay |
| g10-carry-A0 | 260 | +0.069 | [-0.002, +0.008] | 1.00 | 2.0% | 17% (10%) | 9% | 404 | -0.17% (-0.31%) | +0.14% | doesn't pay |
| oi-gamma-bot-backtest | 1,114 | -0.043 | [-0.107, +0.043] | 1.00 | 0.5% | 14% (29%) | 9% | 261 | -0.18% (+0.38%) | -0.56% | doesn't pay |
| ys-long-yield-spread | 1,173 | +0.098 | [+0.003, +0.015] | 0.21 | 1.0% | 17% (7%) | 8% | 478 | -0.27% (-0.41%) | +0.14% | doesn't pay |
| gold-band-fade-A1 | 1,021 | -0.025 | [-0.068, +0.039] | 1.00 | 0.5% | 18% (28%) | 10% | 287 | -0.28% (-0.19%) | -0.09% | doesn't pay |
| jordan-race-S1 | 3,752 | -0.011 | [-0.207, +0.153] | 1.00 | 0.1% | 11% (14%) | 7% | 444 | -0.30% (-0.25%) | -0.05% | doesn't pay |
| swing-book | 1,104 | -0.026 | [-0.109, +0.058] | 1.00 | 0.5% | 15% (30%) | 7% | 257 | -0.31% (-0.10%) | -0.21% | doesn't pay |
| hedge-residual-MR | 2,430 | -0.074 | [-0.114, -0.034] | 1.00 | 2.0% | 8% (21%) | 3% | 34 | -0.40% (-0.20%) | -0.20% | doesn't pay |
| cog-yield-dir-oos | 1,521 | -0.033 | [-0.060, +0.008] | 1.00 | 0.5% | 4% (17%) | 2% | 446 | -0.41% (-0.15%) | -0.26% | doesn't pay |
| trade-at-lines-follow-p75 | 3,404 | -0.056 | [-0.146, -0.020] | 1.00 | 0.5% | 9% (31%) | 3% | 144 | -0.42% (+0.06%) | -0.48% | doesn't pay |
| dip-bias-with | 1,574 | -0.048 | [-0.059, -0.003] | 1.00 | 1.0% | 5% (15%) | 2% | 188 | -0.43% (-0.35%) | -0.07% | doesn't pay |
| hedge-residual-MOM | 2,434 | -0.110 | [-0.150, -0.070] | 1.00 | 2.0% | 7% (21%) | 2% | 29 | -0.43% (-0.29%) | -0.14% | doesn't pay |
| ladder-per-line | 2,990 | -0.086 | [-0.169, -0.091] | 1.00 | 2.0% | 4% (19%) | 0% | 29 | -0.45% (-0.41%) | -0.05% | doesn't pay |
| futures-exhaustion-vwap | 70,260 | -0.076 | [-2.526, -1.406] | 1.00 | 0.1% | 1% (5%) | 0% | 31 | -0.46% (-0.45%) | -0.00% | doesn't pay |
| jordan-race-S2 | 8,519 | -0.101 | [-0.749, -0.414] | 1.00 | 0.5% | 1% (8%) | 0% | 28 | -0.46% (-0.43%) | -0.03% | doesn't pay |
| atlas-monday-fib-honest | 650 | -0.271 | [-0.194, -0.076] | 1.00 | 1.0% | 0% (10%) | 0% | 69 | -0.46% (-0.42%) | -0.04% | doesn't pay |
| close-reversal-C2 | 136,543 | -0.252 | [-21.977, -18.003] | 1.00 | 0.1% | 0% (0%) | 0% | — | -0.46% (-0.46%) | +0.00% | doesn't pay |
| value-migration-base | 11,793 | -0.084 | [-0.449, -0.274] | 1.00 | 0.1% | 0% (2%) | 0% | — | -0.46% (-0.45%) | -0.01% | doesn't pay |
| jordan-vwap-session-reversion | 55,200 | -0.114 | [-2.702, -1.978] | 1.00 | 0.1% | 0% (30%) | 0% | 75 | -0.46% (-0.46%) | -0.00% | doesn't pay |
| atlas-vote-honest | 27,480 | -0.060 | [-1.850, -1.040] | 1.00 | 0.1% | 0% (1%) | 0% | — | -0.46% (-0.46%) | +0.00% | doesn't pay |
| atlas-asia-fib-honest | 4,100 | -0.414 | [-1.618, -1.221] | 1.00 | 0.1% | 0% (7%) | 0% | — | -0.46% (-0.45%) | -0.00% | doesn't pay |

## Deviations and caveats (pass 2)

- A4 (post-hoc, demote only): rules-book, gold-line-system-jordan, ys-long do not stand; favourable picks stay descriptions.
- futures-exhaustion-vwap, close-reversal-C2, jordan-vwap-session-reversion and atlas-vote trade every touch (tens of
  trades a day); their daily sums describe the study, not a sizing anyone would use.
- gold-line-system-jordan has no per-trade file: daily R sums from its equity curve, MAE = min(0, day).
- MAE stored for: ys-long (close-to-close only), gold-band, close-reversal (proxy), value-migration, education sets,
  atlas (mid), swing; the rest min(0, R) (optimistic). Same fee and replica caveats as pass 1.
- Not run (A3): jordan-impulse-range, regime-picks-rule, bias-engine-backtest, residual-fx8, VolRange backtest,
  jordan-impulse-4h-range-levels, level-context-engine, futures-line-lab, hedge-finder-book, OI bots live forward.

## What pass 2 changes

Nothing. Of 57 systems, noise-area-momentum-NQ remains the only screen pass, and it still needs its confirmation prereg.
Toolkit files for the pass-2 systems are in `toolkit/`.

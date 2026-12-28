# yield-gap-shock-bidask — results

Prereg: `forge/YIELD_GAP_SHOCK_BIDASK_PREREG.md` (committed in `0a541317d`, 2026-12-28, before the run script existed). Run 2026-12-28, seed 20261228, B = 2000, 500 placebo draws.
Branch main (laptop). Ledger id: `yield-gap-shock-bidask`. Independent bug audit 2026-12-28: every figure and the verdict reproduce exactly; its three disclosures are in "Audit" below.

## Verdict: UNDERPOWERED

The frozen rule (5-day change in the 2y yield gap, |z| ≥ 1.5, side of the shock, 3-day hold from London midnight, 15 FX pairs), filled at OANDA's worst quote inside the entry and exit minutes, 2016-11 → 2026-08:

- **Net +0.034 [−0.035, +0.104], one-sided p 0.17**, on 5,326 calls over 1,384 days. Unit: the trade's move divided by (the pair's daily sigma × √3), as in the parent studies.
- Gate 1 (CI above zero): **fail**. Gate 2 (beats random sides, p95 −0.018): pass. Gate 3 (both halves): **fail**, −0.015 (2016-11 → 2021-09) and +0.079 (2021-10 → 2026-08). Gate 4 (control): pass.
- The CI upper bound (0.104) is above 0.05 and the MDE is 0.099, so by the registered rule the cell is UNDERPOWERED, not NULL: the design could not have confirmed an effect smaller than about 0.10.
- **Per call the honest net is +0.005** (the headline is the mean of daily books, as registered in §3; §1 said "per trade", so both are given). Days with one call average +0.164; days with five or more average −0.004.

**What it did settle: the cost.** The real round trip at London midnight is **0.050 in the outcome unit (0.088 of a daily sigma; median 0.077, 90th percentile 0.145)** at worst-in-minute quotes, against the 0.017 (0.03 of a daily sigma) the parent studies assumed: about three times as much. At opening quotes it is 0.026 (0.046 of a daily sigma), still half as much again. Gross on mid prices is +0.084; the spread takes 60% of it and modelled financing a further 0.017.

## Scored cells

| Cell | n | Estimate | 95% CI | MDE | Pass bar | p | Cell verdict |
|---|---|---|---|---|---|---|---|
| F5-h3, honest fill | 5,326 calls, 1,384 days | +0.034 | [−0.035, +0.104] | 0.099 | CI low > 0 | 0.17 | UNDERPOWERED |

## Disclosed with the verdict (registered in §4)

| Arm | Net | 95% CI | p |
|---|---|---|---|
| Optimistic fill (opening quotes) | +0.058 | [−0.012, +0.123] | 0.056 |
| Honest fill plus financing (modelled rates) | +0.018 | [−0.048, +0.087] | 0.29 |
| Honest fill, unscreened | +0.033 | [−0.035, +0.097] | 0.18 |
| Mirror (fade the shock) | −0.134 | [−0.202, −0.064] | — |
| Entry and exit at 07:00 London, honest | +0.024 | [−0.040, +0.093] | 0.25 |
| Parent's fitting years 2016-22, honest | +0.005 | [−0.074, +0.082] | 0.45 |
| Parent's out-of-sample years 2023-26, honest | +0.100 | [−0.029, +0.219] | 0.058 |

- Gross: OANDA mid +0.084, Yahoo +0.083 (hit rate 51%).
- Dropped: 78 of 5,410 calls had no bar within 30 minutes of midnight (holidays); 6 more removed by the A1 screen.
- By year (per call): 2016 −0.16, 2017 0.00, 2018 −0.01, 2019 −0.07, 2020 −0.12, 2021 +0.07, 2022 +0.06, 2023 +0.20, 2024 −0.05, 2025 +0.05, 2026 −0.14. Four of eleven years positive.
- By pair (per call): 6 of 15 positive. Best USDCAD +0.21, EURUSD +0.14, USDJPY +0.14; worst AUDCAD −0.27, AUDUSD −0.12, GBPCAD −0.11.
- By side (per call): long +0.013, short −0.004.
- Arithmetic only: the 2005-15 gross of +0.103 less today's measured cost of 0.050 is +0.05. Spreads in 2005-15 are not measured and were probably wider.

## Controls

- **Parent reproduction**: the parent's own arithmetic on its out-of-sample window gives +0.1313 against the banked +0.131 (1,348 calls): the panel is the parent's data.
- **OANDA mid against Yahoo**: per-call correlation 0.996.
- **Placebo**: random sides on the same calls and fills average −0.049 (the cost, as it should); 95th percentile −0.018; the rule is above every draw.
- **Mirror**: −0.134; honest plus mirror = −0.099 = twice the cost less nothing, so no fill artefact pays both ways.

## Audit (independent, 2026-12-28)

Seven checks; fills, signs, units, indexing, costs, control and the verdict rule are clean and every number was recomputed exactly. Three disclosures:

1. **Yahoo's daily open is the 00:00 UTC price all year, which is 01:00 London in summer**, not London midnight (median gap to the OANDA mid at London 00:00: 0.98 bp in winter, 3.06 bp in summer; 1.00 bp one hour later). The headline's fills are OANDA and the signal uses no prices, so only the sigma scale is touched: about 0.001 on gross. The parent studies' wording "London-midnight snapshot" is wrong for summer; recorded as a data fault (`plans/DATA_SPEC.md` §5).
2. **The A1 screen removed real moves.** Five of the six screened calls were real (GBPCAD 21-23 Sep 2022, all losers; AUDUSD 6-7 Oct 2022). Screened +0.0343 against unscreened +0.0329; the verdict is the same either way.
3. **The headline is day-weighted and the breakdowns are per call**, and they differ: +0.034 per day, +0.005 per call. Both are stated above.

Also: every financing rate used is modelled (observed rates start 2026-09-20, after the window).

## Deviations from the prereg

None in the scored cell. Post-hoc amendment A1 (in the prereg) records the Yahoo clock wording and the per-day / per-call reading.

## Decomposition (owner's rule for a result that is not validated)

| Part | Figure | Reading |
|---|---|---|
| The signal's direction, before costs | +0.084 (mid), hit 51% | present on these years, as the parents found; not re-tested here against a bootstrap |
| Spread at London midnight, worst quote | −0.050 | three times the parent's assumption |
| Spread at London midnight, opening quote | −0.026 | 1.5 times the parent's assumption |
| Financing for 3 to 5 nights (modelled) | −0.017 | a real cost the parents left out |
| Entry hour moved to 07:00 | +0.024 net | no better: the tighter spread is offset by the move already made |
| Concentration | one-call days +0.164, five-plus-call days −0.004 | the book's gain sits on days when one pair alone has a shock |

Not pre-registered as components, so none is a result. The last row is the one a later prereg could take as an input (a shock in one pair against a shock across many).

## What this changes

- The Book's condition for the trigger ("a bid/ask M1 re-run holds") is **not met and not refuted**. It stays shadow-only.
- Any description of the rule quotes the measured cost: about 0.09 of a daily sigma a round trip at midnight, not 0.03.
- Reopen with: a longer bid/ask history (none exists before 2016-10), or a forward record at live spreads; a single-pair-shock version needs its own prereg.

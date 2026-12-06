# dbp-without-v1 — results

Prereg: `forge/DBP_WITHOUT_V1_PREREG.md` (committed in `3a6495df1`, 2026-12-06, before any outcome was computed). Run
2026-12-06, seed 20261117 (`js/deskBiasH2H.js` SEED), B = 2000 day-cluster resamples. Branch `research/dbp-without-v1`.
Ledger ids: `dbp-without-v1`, `dbp-without-v1-h2h`, `dbp-without-v1-bumps`. Every number below is in `results.json`,
`h2h.json`, `parity.json`, `forward.json` or `evidence/evidence.json` in this folder.

## Verdict: NULL — Bias V1 adds nothing to the Desk Bias Process

In plain words: over 2010-01-04 → 2026-10-16 (4,380 London weekdays × 13 markets), the structure calls that V1 agreed
with (the calls the DBP actually makes) earned **−0.012 R per call less** than the structure calls V1 disagreed with,
95% CI **[−0.047, +0.026]**. A useful gate (+0.05 R) is ruled out. The edge flips sign between the halves, sits at the
19th percentile of a shuffled-V1 placebo, and no market group or conviction part survives the multiple-testing
correction. The registered gate held on 2 of 5 conditions (agree beat no-side by +0.006 R; hit-excess difference
+0.4 pp), not the three that carry weight (CI, halves, placebo). By the prereg's decision rule, **V1 adds nothing to the
DBP and can be retired**; the DBP would run the same without it (fewer gated days, the same per-call quality).

## Scored cell and its disaggregation

Rows = arm B's (structure only) called rows, split by V1's macro side. Net R = a one-day trade through the imported
`tradeRule`: entry at 06:00 London at the mid, stop at the DBP invalidation (else 1 σ_day), out at the stop or 21:00
London, half the bar's own spread each side.

| Cell | n agree / disagree / none | Net R agree | Net R disagree | Net R none | **Δ agree − disagree (95% CI)** | MDE | Halves (H1 / H2) | Verdict |
|---|---|---|---|---|---|---|---|---|
| **Pooled (scored)** | 7,677 / 2,933 / 12,353 | −0.020 | −0.008 | −0.026 | **−0.012 [−0.047, +0.026]** | 0.053 | −0.051 / +0.020 | **NULL** |
| FX (9) | 3,358 / 2,054 / 10,095 | −0.020 | +0.001 | −0.033 | −0.021 [−0.061, +0.020] | 0.059 | −0.040 / −0.006 | NULL |
| Gold | 711 / 316 / 785 | +0.057 | +0.031 | −0.021 | +0.026 [−0.064, +0.122] | 0.134 | −0.012 / +0.058 | UNDERPOWERED |
| Indices (3) | 3,608 / 563 / 1,473 | −0.035 | −0.063 | +0.024 | +0.028 [−0.048, +0.107] | 0.111 | −0.018 / +0.060 | UNDERPOWERED |

Other contrasts, pooled (95% CI): agree − none net R +0.006 [−0.017, +0.029]; hit excess to 21:00 agree − disagree
+0.4 pp [−2.4, +3.2], agree − none +0.7 pp [−1.1, +2.5]; to 07:00 next day agree − disagree +1.1 pp [−1.6, +3.7].
21-weekday block bootstrap of Δ: −0.012 [−0.049, +0.025] (same answer). Hit rates vs point-in-time B0 (d21): agree
51.6% (excess +0.0 pp), disagree 50.3% (−0.4 pp), none 49.6% (−0.7 pp).

**The gate:** (1) CI excludes 0 positive: no; (2) agree beats none: yes (+0.006); (3) both halves positive: no;
(4) above placebo p95 (+0.032): no (real −0.012, 19th percentile); (5) hit-excess difference positive: yes (+0.004).
Mirror (V1 harmful, CI below 0): no.

**Disaggregation:** 47 cells (H1 per group and contrast, S2 bumps, S3 arm C), BH q = 0.10: **0 survive**.

## Secondary: A (DBP as live) vs B (structure only) vs C (V1 alone), the live head-to-head trade rule

`headToHead` from `js/deskBiasH2H.js` on each arm's full daily sequence (hold while the side repeats; exit on flip /
Neutral at the next 06:00, at the stop, or Friday 21:00 London; half-spread each side), M15 bid/ask bars.

| Arm | Calls (of 56,940 market-days) | Trades | Win | Mean R gross | **Mean net R per trade (95% CI)** | Total net R |
|---|---|---|---|---|---|---|
| A — DBP as live (V1 gate) | 7,677 (13.5%) | 5,408 | 46.7% | +0.008 | **−0.014 [−0.042, +0.015]** | −73.3 |
| B — structure only | 22,963 (40.3%) | 15,392 | 44.9% | +0.005 | **−0.020 [−0.040, −0.001]** | −312.1 |
| C — V1 macro side alone | 14,817 (26.0%) | 10,072 | 45.6% | +0.020 | **−0.018 [−0.051, +0.019]** | −176.9 |

By group, mean net R per trade (CI): FX A −0.024 [−0.061, +0.013], B −0.026 [−0.049, −0.004], C −0.042 [−0.086, +0.010];
gold A **+0.079 [+0.001, +0.157]** (499 trades), B +0.023 [−0.027, +0.077], C +0.040 [−0.033, +0.116]; indices A −0.022
[−0.068, +0.025], B −0.017 [−0.056, +0.020], C +0.003 [−0.054, +0.064]. Per trade, A and B are the same within noise
(A −0.014 vs B −0.020); none of the three arms makes money net of spread pooled. A loses less in total only because it
trades a third as often. Gold under A is the only positive cell with a CI above 0, one of 12 group cells, not corrected
(descriptive; consistent with the banked `bias-day-trade-gold` lean).

Per call (one-day trade, point-in-time B0): A hit 51.6% (excess +0.0 pp [−1.7, +1.7]), net −0.020 [−0.042, +0.002];
B hit 50.3% (−0.4 pp [−1.4, +0.6]), net −0.021 [−0.036, −0.009]; C hit 51.1% (+0.2 pp [−1.0, +1.4]), net −0.032
[−0.055, −0.007].

## S2: V1's conviction bumps on B's rows (pooled; none survives BH)

| Part | n with / without | Δ net R (95% CI) | Δ hit excess d21 (95% CI) |
|---|---|---|---|
| \|score\| ≥ 0.8 vs below, among agree rows (+1 conviction) | 2,146 / 5,531 | −0.012 [−0.054, +0.031] | +0.8 pp [−2.3, +4.0] |
| Regime (V1's risk score R) supports B's side vs not (+1) | 13,660 / 9,303 | −0.015 [−0.039, +0.011] | −1.1 pp [−3.0, +0.8] |
| COT crowded on B's side vs not (−1) | 2,839 / 20,124 | −0.017 [−0.046, +0.013] | −1.4 pp [−3.7, +0.8] |

Conviction does not grade A's calls: hit to 21:00 by conviction 2 / 3 / 4 / 5 = 50.8% / 51.1% / 52.1% / 52.3%, net R
+0.010 / −0.011 / −0.024 / −0.041 (n 735 / 2,409 / 3,173 / 1,349). Higher conviction loses more net.

## Controls

- **Replay parity with production:** the 12 stored DBP issues (2026-11-19 → 2026-12-04, 156 cards), replayed from
  the fetched OANDA history and the stored V1 records: W1 / D1 / H4 slope, break of structure, both swings, structure
  side, macro side and **system call match 156 of 156**; price and macro score differences 0 (`parity.json`). The
  replay is the live code on the live inputs.
- **Arm identity:** A's called rows are exactly B's agree rows (7,677 = 7,677, same side).
- **Block placebo** (V1 sides moved in 21-weekday blocks, same move for all markets, 500 draws): mean +0.003, 95th
  percentile +0.032; real −0.012 at the 19th percentile.
- **Evidence pack** (`evidence/`): row-level shuffled placebo 21.5th percentile; positive control: a planted +0.05 R on
  agree rows found 75% of the time (+0.10 R: 100%; +0.025 R: 0%); lookahead canary: relation leaked from the outcome
  sign → +0.92 R (clean −0.012); removing the top 1% of rows → −0.010. The pack's own label is UNDERPOWERED because
  its plant rule wants ≥ 80% detection at the bar (75% here, MDE 0.053 vs bar 0.05); the prereg's registered rule
  (CI upper bound below the bar → NULL) gives NULL, and that is the verdict banked. The design is right at the edge
  of its bar; the observed sign is the wrong way.
- **Concentration:** by year Δ ranges −0.25 (2012) to +0.15 (2022), 7 of 17 years positive. By market only USDCHF is
  positive with a CI above 0 (+0.22, 60 disagree rows; uncorrected); NZDUSD has no V1 macro side in history (below).
- **Sensitivity, no event gate (hit only):** agree − disagree d21 hit excess +1.3 pp [−1.0, +3.3] (13,394 / 4,971 rows).
- **Unresolved rows** (counted, not dropped silently): B 445 of 22,963 calls had no trade (no price within 15 min of
  06:00 or no σ), 747 no 21:00 outcome; A 191 / 366; C 307 / 576.

## Forward record (descriptive; stored production issues, read-only GET)

12 issues 2026-11-19 → 2026-12-04, 156 market-days: 41 system calls (all 156 AI decisions were ACCEPT, so 41 published
calls). 25 market-days event-gated. Of the 97 open structure sides, **V1 agreed on 41, vetoed 56** (47 for no macro side,
9 for a conflict). 20 more days had a V1 side but no structure side. Too short to score.

## Deviations from the prereg (all applied to every arm alike)

1. Calendar: three sources with different taxonomies (FF repaired high-impact to 2025-04-07; the legacy file's Major
   rows 2025-04-08 → 2026-07-02, which hold **US / Euro Area / UK only**; Nasdaq Major after). 43% of market-days are
   PRE-EVENT (gated for all arms). As registered; noted because coverage varies by era.
2. V1 differences from live (as in the banked backtest): no data momentum and no CB-statement stance (no history),
   2y-yield policy proxy instead of futures. Data momentum reaches the call only through the macro score (and the
   dollar-smile line, which no rule reads). The GBP policy proxy now uses the BoE GLC 2y (the live source since
   2026-12-03) from the BoE archive, not the 5y the banked run used. Engine price bars are OANDA D / H4 as live reads
   them (the banked rebuild had NY-close closes and no H4 before 2016).
3. Missing drivers lower V1's coverage: V1 has a macro side on 0% of NZDUSD days (NZD has no policy series: RBNZ 403)
   and 8% of USDCHF days in history, against 37-72% elsewhere. "None" is therefore 54% of B's rows in history vs 48%
   (47 of 97) in the live record — similar.
4. σ_day = realised 20-day σ (no vol-line history), for every arm.
5. Window ends 2026-10-16 (engine macro inputs end 2026-10-15); outcomes use prices to 2026-12-04.

## What this changes

V1 as the DBP's gate is a coin flip on which structure calls go out: it neither picks the better ones nor its
conviction parts grade them. Retiring V1 from the DBP loses nothing measurable. A DBP without V1 (arm B) is not a
money-maker either (−0.020 R per trade net); retiring V1 is about removing a component that adds nothing, not about
finding an edge. Would reopen: a V1 with data momentum and futures policy (only testable forward), or a gold-only
prereg on the A-arm lean (+0.079 R per trade, uncorrected).

# exhaustion-calc-timing: results

Prereg: `forge/EXHAUSTION_CALC_TIMING_PREREG.md` (ea299337, amendment A1). Seed 20261201. Script
`scripts/exhaustion-calc-timing/run.py`; per-market output `results_<SYM>.json`, `report_<SYM>.txt`.
GC / NQ / 6E futures, fits from 2018, scored 2021 → 2026-08-21 (pick-based tests 2022 → 2026-08-21, A1). Holdout untouched.

**Verdict: H1 NULL · H2 CONTEXT (gold 08:00, EUR/USD 09:30 NY; ~1–2%) · H3 NULL.**

## What was asked

Are Jordan's lines (HL, Close+, Close−) as good as they can be as exhaustion lines? Scored by pinball loss at the
median / P75 / P90 lines (the proper score for a percentile line; at the median it is the absolute miss of the median
line), as skill against a naive line (trailing median of the same line) on the same window.

## H1: pick each line's calc by pinball instead of QLIKE (at 00:00): NULL

| Market | pinball pick − QLIKE pick (share of naive loss; − = better) | p | Halves |
|---|---|---|---|
| Gold | +0.0009 [−0.0030, +0.0039] | 0.98 | mixed |
| Nasdaq | −0.0068 [−0.0217, +0.0048] | 0.41 | both − |
| EUR/USD | −0.0184 [−0.0394, −0.0027] | 0.045 | both − (fails BH) |

The two rules mostly pick the same calcs. Picking by QLIKE is not what holds the lines back.

**Which calc lands each line best (skill vs naive, 00:00, 2021 → 2026-08):**

| Line | Gold | Nasdaq | EUR/USD |
|---|---|---|---|
| HL | N7_ALL (shadow) 0.145 | SHAR 0.165 | N7_ALL 0.062 |
| Close+ | N7_ALL 0.113 | SHAR 0.146 | N7_ALL 0.098 |
| Close− | N7_ALL 0.117 | HARCJ 0.124 | HARCJ 0.061 |

On gold the shadow calc is best on every line at every draw time. Both pick rules settle on it from 2024.
The lines beat a naive line by about 10–16% (gold, Nasdaq) and 6–10% (EUR/USD). That is the room the calc gives.

## H2: does the move since the NY close improve lines drawn later? CONTEXT

SOFAR (HARCJ plus realised vol since the last 17:00 NY close) vs HARCJ alone:

| Market | 07:00 | 08:00 | 09:30 NY |
|---|---|---|---|
| Gold | −0.0097, p 0.017 (fails BH) | **−0.0095, p 0.012, PASS** | −0.0182, p 0.038, halves mixed |
| Nasdaq | +0.0198 (worse) | +0.0195 (worse) | −0.0126, p 0.37 |
| EUR/USD | +0.0050 | +0.0090 (worse) | **−0.0222, p 0.005, PASS** |

It helps gold in the morning and EUR/USD at the US open, by about 1–2% of the naive loss, and it hurts Nasdaq in
the morning. Market-specific and small.

## H3: is a different draw time better than midnight? NULL

Skill(anchor) − skill(00:00), pinball-picked calc:

| Market | 23:00 (evening before) | 07:00 | 08:00 | 09:30 NY |
|---|---|---|---|---|
| Gold | +0.0096, p 0.083 | −0.0097 | −0.0180 | −0.0263 |
| Nasdaq | +0.0012 | −0.0166 | **−0.0338, p 0.005 (worse)** | −0.0383 |
| EUR/USD | +0.0017 | −0.0148 | −0.0047 | +0.0106 |

Lines drawn later are no better against their own naive line, and on Nasdaq at 08:00 clearly worse. A 23:00 draw on
gold leans slightly better (+1%, not significant). Midnight stands.

## Notes

- BH over the 24 tests defined (H1 × 1, H2 × 3, H3 × 4, per market; the prereg's "9 × 3 = 27" was a miscount).
  Passing a test needs BH, the direction and the same sign in both halves.
- The pick skill figures cover 2022 → 2026-08 and the single-calc figures 2021 → 2026-08, so they are not directly
  comparable.
- What this changes: nothing in the line calcs. QLIKE picks stay. The shadow calc stays best on gold, and midnight
  stays the draw time. The so-far layer is a candidate only for gold 08:00 and EUR/USD at the US open.

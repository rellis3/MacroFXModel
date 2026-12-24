# vwap-return-clock: results

Prereg: `forge/VWAP_RETURN_CLOCK_PREREG.md` (committed in `bff10379e`, 2026-12-24 10:57). Run 2026-12-24 11:00, once, seed 20261224, B = 2000, 20-session blocks.
Test 2021-01-04 to 2026-08-21, NQ / GC / 6E futures, real volume. Ledger ids: `vwap-return-clock-odds`, `vwap-return-clock-pull-nq`, `vwap-return-clock-pull`.

## Verdict: three questions, three answers

- **H3, the forecast: VALIDATED in sample, all three markets.** A random walk whose VWAP drifts toward price forecasts the chance of being back at VWAP
  within 30 to 240 minutes better than the historical rate (Brier skill NQ 0.137, GC 0.113, 6E 0.075; bar 0.02), and stays within 0.8 / 2.7 / 0.8 points
  of what happened. It is a chance, not a trade.
- **H2, does price pull back: NULL on NQ.** Returns came 41.7% of the time, 41.8% on scrambled twins. The interval [-1.4, +1.2] points rules out the 3-point bar.
- **H2 on GC and 6E: UNDERPOWERED.** +2.6 and +2.7 points over the twins, above all 40 twins, short of the 3-point bar, and the interval contains the bar.

## Scored cells

| Cell | n (states) | Estimate | 95% CI | MDE | Pass bar | Holm p | Cell verdict |
|---|---|---|---|---|---|---|---|
| H1-NQ | 6,639 | +0.024 | [+0.019, +0.029] | 0.008 | model check | - | not scored |
| H2-NQ | 6,639 | -0.001 | [-0.015, +0.012] | 0.022 | 0.03 | 0.5687 | NULL |
| H3-NQ | 6,639 | +0.137 | [+0.121, +0.152] | 0.026 | 0.02 | 0.0 | VALIDATED |
| H1-GC | 5,930 | +0.025 | [+0.020, +0.030] | 0.008 | model check | - | not scored |
| H2-GC | 5,930 | +0.026 | [+0.009, +0.043] | 0.029 | 0.03 | 0.003 | UNDERPOWERED |
| H3-GC | 5,930 | +0.113 | [+0.097, +0.131] | 0.028 | 0.02 | 0.0 | VALIDATED |
| H1-6E | 5,918 | +0.023 | [+0.018, +0.028] | 0.008 | model check | - | not scored |
| H2-6E | 5,918 | +0.027 | [+0.012, +0.043] | 0.025 | 0.03 | 0.0006 | UNDERPOWERED |
| H3-6E | 5,918 | +0.075 | [+0.060, +0.091] | 0.026 | 0.02 | 0.0 | VALIDATED |

H1 / H3 estimates are Brier skill; H2 is a difference in return rate (0.03 = 3 points). Both halves (2021-23, 2024-26) are positive in every H3 cell.

## Controls

- **Twins** 40 per market, whole pipeline. The audit reproduced draw 0 exactly and shuffled outcomes destroy the H3 skill (-0.17 / -0.12 / -0.10).
- **Independent audit** (code and data only): clean, no fault that changes a stored number. States rebuilt from raw bars by separate code, all matched.
- **What the GC / 6E excess is.** Twins that redraw direction every minute also remove minute-to-minute bounce. With direction flipped in 30-minute blocks (audit, 8 draws, post hoc)
  the excess falls to +0.6 (GC) and +1.4 points (6E). So most of gold's and about half of the euro's sits inside half an hour. "Price is pulled back to VWAP" over-reads it.
- **Mirror** within 240 minutes price reached the point the same distance on the far side about as often as it came back to where VWAP stood:
  NQ 51.6% against 52.5%, GC 46.1% against 43.5%, 6E 45.2% against 45.6%.
- **Harder benchmark** (audit, post hoc, no interval): against a rate that also knows the time of day the H3 skill is 0.067 / 0.064 / 0.043, still above 0.02.

## Deviations from the prereg

None in the scoring. The rule that separates NULL from UNDERPOWERED (does the interval contain the bar) is this repo's banking rule, not written in the prereg. The MDE of the GC and 6E
H2 cells is just under the bar, so "inconclusive against the bar" is the fuller description.

## Descriptive (not part of the verdict)

- **Known weak spot** gold at 2 sigma: the futures forecast is 2 to 5 points too low.
- **Deep stretches, all years** (first 2 sigma, back within 240 min; `twins_deep.json`, not covered by the audit), real against twins: NQ 60.9% / 58.1%, GC 44.1% / 39.1%, 6E 43.5% / 40.4%.
  The desk's old comparison ("a random walk: 16%") came from a constant-volatility series and overstated the pull.
- **Live feed** (`live_check.json`, OANDA CFD 5-minute, tick volume, fit 2016-20, checked 2021 to 2026-08-21; not covered by the audit). Rule fixed first: show a market only if forecast and observed
  are within 3 points at every horizon. GOLD 2.7 shown, EURUSD 1.3 shown, NQ 3.02 not shown. By session the error is larger, up to about 6 points in Asia.

## What this changes

Helix Live shows the chance of being back at VWAP for GOLD and EURUSD past 1 sigma (`js/core/vwapReturn.js`). The 16% and 19% random-walk comparisons are gone from Helix Live and the desk watch.
Not tested: whether fading a stretch pays. The desk's earlier tests of that found it did not.

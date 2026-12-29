# oi-zero-one-dte-levels — results

Prereg: `forge/OI_ZERO_ONE_DTE_LEVELS_PREREG.md` (committed in `3a79a1da`, 2026-12-29). Run 2026-12-29, seed 20261229, B = 2000.
Branch `claude/practical-curie-12zdcl`. Ledger id: `oi-zero-one-dte-levels`.

## Verdict: UNDERPOWERED

The registered gate was: first touches of the 0–1 day sites hold at least 5 points more often than the lines beside them, the
95% interval clear of zero, and positive in both date halves. The measured difference is **+1.1 points [−4.5, +6.8]**: 49.6% of
351 first touches held at the real sites, 48.5% of 1,164 at their placebos, on 84 dates. Both halves are positive (+1.7, +0.6),
the interval includes zero, and it still reaches past +5, so the design cannot tell "+5" from "nothing". An effect of about 7
points or more is ruled out. There is no sign that these levels turn price more than an ordinary line does, and this sample is
too small to say they do not by the registered margin.

The owner's claim (the levels are fought, so price turns away) is not supported and not refuted at the 5-point mark.

## Scored cells

| Cell | n (real / placebo) | Estimate | 95% CI | MDE (80%) | Pass bar | Cell verdict |
|---|---|---|---|---|---|---|
| H1: hold rate at 0–1 day sites minus hold rate at their placebos, first touch, pooled | 351 / 1,164 on 84 dates | +1.12pp (49.57% vs 48.45%) | [−4.50, +6.79] | 7.96pp | +5pp | UNDERPOWERED |

Gate parts: bar met no · interval clear of zero no · half 1 positive yes (+1.73) · half 2 positive yes (+0.55). The mirror
(−5 and clear of zero, the accelerator reading) is not met either.

## Controls

- **Placebo lines against their own shifted lines** (a line that is not a level, treated as one): +0.76pp [−1.73, +3.32],
  n 1,164 / 3,078. Inside the registered ±2, so the design is not biased toward a hold or a break.
- **Bug audit** (`bug-audit` agent, code and data only), on the first run: FAULT FOUND. Six faults, all fixed and re-run; see
  Deviations. What it verified independently: all 60,987 replayed lines reproduced with 0 mismatches; every scored bar opens
  after the capture and before 22:00 London, across the October clock change; levels rebuilt from the raw tables match on 802
  of 803 market-days given the pipeline's basis; calls and puts are the right way round on the three inverted pairs; random-walk
  bars give E −0.7, +3.1, −1.1 on three seeds; a planted hold effect of 12 and 27 points is recovered at +12.5 and +27.7.
- **Bars**: OANDA M1 mid candles with their own highs and lows (`price=M` through `/api/ohlc-range`), not built from closes.
- **Concentration**: by market class the estimate is FX +2.0, gold +8.2 (n 39), indices −1.9; no class is clear of zero.

## Deviations from the prereg

Amendment A1 (POST-HOC, results seen): the first run was +0.62pp [−4.52, +5.60], n 425 / 1,553, 91 dates, also UNDERPOWERED.
The audit found that the stale-book rule never fired (129 market-days now dropped), that the 7–11 Dec FX captures were placed on
the wrong future (36 more dropped), an unregistered 20-contract floor per strike, four US30 rows that were not a 0–1 day book,
morning-settled index quarterlies kept against §3, and placebos not cleared against every real site. Each fix brings the code to
§3. The verdict word is the same before and after. The first run's numbers are kept in `results_first_run_before_audit.json`.

What was dropped, of 1,452 captures (132 files × 11 markets): weekend copies 198; saved on another London date 231 (weekend
copies again, and the whole of 2026-11-19); expiries that could not be placed on a future 100 (the September and December roll
weeks, and GBP/USD on 29 days); no 0–1 day expiry 132 (mostly US30 and USD/CHF); stale book 129. That leaves 662 market-days
with a book, 628 with a site of 50 contracts or more, 619 scored (9 on the unfinished 2026-12-29 left out). Of 1,569 real
sites: 1,186 were never touched in the window, 31 still open at 22:00, 1 chop, 174 held, 177 broke.

## Descriptive (not part of the verdict)

Sixteen cells, none clear of zero, none a Benjamini–Hochberg survivor at 10% (0 of 16 under 5%; 0.8 expected by chance).

| Cell | Real | Placebo | Difference | 95% CI | n real |
|---|---|---|---|---|---|
| call wall | 56.7% | 50.8% | +5.9 | [−5.2, +16.6] | 90 |
| put wall | 50.8% | 47.9% | +2.9 | [−5.5, +11.7] | 126 |
| biggest strike | 53.1% | 50.8% | +2.4 | [−8.3, +12.8] | 128 |
| max pain | 43.0% | 47.3% | −4.3 | [−15.0, +6.3] | 128 |
| 0-day legs only | 49.1% | 45.9% | +3.1 | [−3.3, +9.7] | 320 |
| 1-day legs only | 53.0% | 50.5% | +2.5 | [−5.6, +10.7] | 200 |
| 0-day, touch BEFORE the expiry stops | 49.5% | 45.8% | +3.7 | [−3.3, +10.8] | 285 |
| 0-day, touch AFTER the expiry stops | 45.7% | 46.8% | −1.1 | [−21.9, +20.1] | 35 |
| FX | 49.7% | 47.6% | +2.0 | [−6.0, +10.0] | 149 |
| gold | 51.3% | 43.1% | +8.2 | [−12.4, +28.0] | 39 |
| indices | 49.1% | 50.9% | −1.9 | [−11.6, +7.9] | 163 |
| core gamma long at the capture | 48.7% | 52.3% | −3.6 | [−14.7, +7.5] | 119 |
| core gamma short at the capture | 50.0% | 46.5% | +3.5 | [−2.9, +10.1] | 232 |
| touch 2 and later | 43.8% | 48.8% | −5.0 | [−13.1, +2.6] | 274 |
| no 50-contract floor | 49.3% | 49.2% | +0.1 | [−5.1, +5.3] | 416 |
| 200-contract floor | 48.5% | 49.4% | −1.0 | [−7.3, +5.5] | 264 |

- **The mechanism check** (the registered decomposition's main part): before the 0-day expiry stops, +3.7 [−3.3, +10.8]; after
  it, −1.1 on 35 touches. The direction is the one the claim predicts and neither number is distinguishable from zero.
- **Time beside the level**: price closed within 0.10 σ of a real site on 4.75% of the window's minutes, against 4.26% for the
  placebos: +0.49 points [−0.02, +1.02], with the control at +0.23 [+0.03, +0.43]. Price does not avoid these levels; if
  anything it spends slightly more time beside them.
- **Post-hoc, no weight**: against the ±0.25 σ placebos alone the real sites are 49.6% vs 49.4%; against the ±0.5 σ placebos
  49.6% vs 47.4%. By distance from the capture price: under 0.25 σ 53.1% vs 49.4% (n 98); 0.25–0.5 σ 49.0% vs 47.3%;
  0.5–1 σ 48.1% vs 46.5%; over 1 σ 47.1% vs 52.3% (n 51).

No part beats its placebo in both halves after BH, so there is no reusable candidate to list.

## What this changes

Nothing live. The 0–1 day lines stay drawn as places price may reach, with the 50/50 read they carry now.

Reopen: at the realised spread (SE 2.84 points on 84 dates) a 5-point effect needs an SE of about 1.8, which is about 210 usable
dates: roughly six more months of nightly captures. Re-score once, on captures after 2026-12-29 only, under a short forward
prereg. A bigger gain than more dates would be fewer lost days: 129 stale books and 100 unplaced captures are 35% of the
market-days that had a 0–1 day book.

## Reproduce

```
node scripts/oi-zero-one-dte-levels/pull.mjs <dir>/raw
node scripts/oi-zero-one-dte-levels/pull_forecast.mjs <dir>/forecast.json
node scripts/oi-zero-one-dte-levels/levels.mjs <dir>/raw <dir>/forecast.json <dir>/levels.jsonl
node scripts/oi-zero-one-dte-levels/fetch_m1.mjs <dir>/levels.jsonl <dir>/m1
node scripts/oi-zero-one-dte-levels/score.mjs <dir>/levels.jsonl <dir>/m1 <dir>/events.jsonl
node scripts/oi-zero-one-dte-levels/stats.mjs <dir>/events.jsonl <dir>/levels.jsonl analysis/output/oi-zero-one-dte-levels
```

Everything is read through the site's own read-only routes; no keys are needed and nothing is written back.

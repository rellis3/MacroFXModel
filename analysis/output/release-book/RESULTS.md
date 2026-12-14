# release-book — results

Prereg: `forge/RELEASE_BOOK_PREREG.md` (committed in `c1ebf4783`, 2026-12-14, before any outcome was computed). Run 2026-12-14,
seed 20261214, no bootstrap (Fisher exact per cell). Branch `main` (laptop). Ledger id: `release-book`.

## Verdict: VALIDATED (in sample, and it describes how a print is priced: it is not a trade)

The registered book-level gate was: at least 10 cells with a stated direction, and at least 5 times the placebo's count. **266 cells
stated a direction; the placebo stated 0 in each of 5 replicates** (2,189 to 2,205 cells tested in each). The positive control (a
planted 75/25 split) was found in 1,230 of 1,231 cells that had 40+ prints a side, so the pipeline can find a direction when one is
there. A cell states a direction only with 8+ beats and 8+ misses, Fisher p surviving Benjamini-Hochberg at 10% across all 2,207
tested cells, and the same sign in 2016-2020 and in 2021-2025.

What this means in plain English: for the big releases, the first 30 minutes after a beat and after a miss go opposite ways often
and consistently enough that chance cannot produce it (random half hours with the same labels produced none). For most series x
market pairs, including most low-impact releases, there is no consistent direction: 1,941 of 2,207 tested cells are "size only".

What it does **not** mean: the 30-minute move is measured from the last close **before** the print. Nobody can enter there. The
banked null `post-release-momentum-pooled` (entering at +15 minutes and holding to 21:00 makes nothing) still stands; this result does
not contradict it. A stated direction is a description of the reaction, not a forecast and not an entry.

## Scored cells (the gate)

| Check | Value | Pass mark | Pass? |
|---|---|---|---|
| Cells stated (BH q ≤ 0.10 and both halves) | 266 of 2,207 tested | ≥ 10 | yes |
| Placebo stated, mean of 5 replicates | 0 (0, 0, 0, 0, 0) | real ≥ 5 x placebo | yes |
| Positive control, planted 75/25 cells with 40+ a side found | 1,230 / 1,231 (99.9%) | ≥ 90% | yes |
| BH-significant cells that failed the halves rule | 5 of 271 | (part of the cell rule) | — |
| Cells with 40+ prints a side | 1,123 | (power for ~0.38 up-share difference at α 0.01) | — |

Placebo raw Fisher p < 0.05 counts: 78, 76, 76, 103, 71 of ~2,200 (3.2-4.7%): at or under the 5% a fair test should give (Fisher
exact is conservative). None survives BH.

### By impact (tested / stated)

| FF impact (modal) | series | size cells | median x30 | tested for direction | stated |
|---|---|---|---|---|---|
| high | 50 | 447 | 2.00 | 372 | 185 (50%) |
| medium | 39 | 366 | 1.23 | 331 | 17 (5%) |
| low | 240 | 1,957 | 1.12 | 1,504 | 64 (4%) |

### By prints per side (smaller side)

| n per side | tested | stated |
|---|---|---|
| 8-19 | 546 | 45 |
| 20-39 | 538 | 82 |
| 40-99 | 1,087 | 136 |
| 100+ | 36 | 3 |

A `'none'` cell with fewer than 40 prints a side means "not enough prints to say" (prereg §5: at n = 20 only a 0.54 up-share
difference was findable), not "no direction".

### Dependence

The 266 stated cells are not 266 independent findings: they come from **70 series**, which collapse to about **55 release groups**
(series printed in the same minute, e.g. US CPI m/m, y/y, core m/m), across 33 markets. US CPI alone gives 32 cells (CPI m/m, core
m/m, y/y on each USD market). BH is valid under this kind of positive dependence; the count of distinct releases is the honest unit.
13 low-impact and 55 high-impact stated cells belong to series that share their minute with another high-impact release at least half
the time (e.g. GB Core CPI y/y, which FF tags low, prints with GB CPI y/y), so part of their direction belongs to the headline print.

## Examples (bp of log return; beat = actual above the forecast)

| Release | Market | prints | x30 | after a beat (30 min) | after a miss (30 min) | to 21:00 London, beat / miss | book says |
|---|---|---|---|---|---|---|---|
| CA CPI m/m | USDCAD | 111 | 2.96 | 14 up, 25 down, median −6.9 | 37 up, 7 down, median +14.7 | −6.8 / +12.8 | stated (q 0.0005): beat, CAD firmer |
| US Non-Farm Employment Change | EURUSD | 112 | 3.99 | 21 up / 45 down, −14.8 | 29 up / 16 down, +7.2 | −10.9 / +7.2 | stated (q 0.015) |
| US Non-Farm Employment Change | GOLD | 110 | 3.79 | 21 / 43, −19.8 | 34 / 11, +20.3 | −11.4 / +22.8 | stated (q 0.0006) |
| US CPI m/m | NQ | 100 | 3.77 | 9 / 26, −32.8 | 30 / 0, +24.8 | +15.4 / +63.3 | stated (q 2e-7): every miss rose |
| US Core CPI m/m | USDJPY | 111 | 3.74 | 23 / 12, +11.3 | 10 / 29, −13.2 | +3.8 / −20.0 | stated (q 0.015) |
| AU Employment Change | AUDUSD | 111 | 3.63 | 43 / 26, +11.1 | 14 / 27, −12.9 | +0.7 / −26.4 | stated (q 0.057) |
| GB CPI y/y | GBPUSD | 111 | 2.13 | 28 / 23, +1.2 | 10 / 32, −15.2 | +4.4 / −21.9 | stated (q 0.036) |
| US Retail Sales m/m | NQ | 76 | 1.85 | 18 / 13, +5.0 | 16 / 24, −5.5 | −13.1 / +39.0 | none (q 0.51) |
| US Unemployment Claims | EURUSD | 483 | 1.76 | 106 / 97, +0.6 | 113 / 152, −1.7 | −0.5 / −6.9 | none (q 0.26) |
| US Natural Gas Storage (low) | USDCAD | 482 | 1.05 | 111 / 126 | 112 / 110 | — | none (q 0.82), and no size either |
| US Federal Funds Rate | EURUSD | 74 | 6.16 | 1 beat | 1 miss | — | size only: rate decisions almost never differ from the forecast, so they are never tested for direction |

The close columns are descriptive. They include the first 30 minutes; for stated cells the beat-minus-miss gap keeps its sign at +4h
in 251 of 266 cells and at 21:00 in 214 of 243 (median 0.9x the 30-minute gap). That says the first reaction is mostly not given back
by the close; it says nothing about adding to it after +15 minutes (that is the banked null).

## Controls and the bug audit (before the verdict)

- **Alignment / clocks.** High-impact rows: median |30-min move| / the same clock's ordinary half hour is 1.6-2.5x in every year
  2016-2025 (2016 1.69, 2023 2.48, 2024 2.52, 2025 2.01), and 1.9-2.3x for each time source (FF clock, other vendor, imputed schedule).
  The 2023+ +04:30 one-hour fault (DATA_SPEC #27) is repaired by the prep; the yearly ratios show no 2023 dip.
- **Lookahead.** Reference is the close of the last bar opening before the release minute; outcome at +30. The label (beat/miss) is
  known only after the print, on purpose: this is a description. Placebo labels travel with the print.
- **Indexing / sign.** CA CPI beat → USDCAD down, US CPI miss → NQ up, GB CPI miss → GBPUSD down: the signs are what the currency's
  side of each pair implies. The positive control recovers a planted split.
- **NaN / zeros.** 253,199 of 255,583 print-market rows measured; zero 30-min moves and in-line prints dropped from the 2x2.
- **Costs.** Not applicable: no trade is scored. Stated in §7 of the prereg.
- **Control.** Shifted-time placebo, 5 replicates, 0 stated. Positive control 99.9%.

## Data faults and limits found

- **FF archive clocks, low impact.** With low-impact rows included, the other vendor agrees with the FF real clock on 88.8% of matched
  2016+ rows (92.8% within 2 minutes), down from 95.8% for high/medium only. Mis-timed rows add noise (pull towards "none"); they cannot
  create a direction that also survives the placebo. 4,709 rows could not be timed and 2,422 could not be parsed (all impacts, 2007+).
- **Central-bank decisions** carry almost no non-zero surprises, so they are size-only by construction (FOMC, ECB, BoE, RBNZ ...).
- **UK100 / DE30** are measured only in their trading hours (UK100 3,620 of 4,184 GB prints, DE30 6,454 of 6,897 EU prints).
- **Window ends 2025-04-07** (the archive). Prints since then are in KV `econ_surprise_v1`; not read here.
- **"Low" is FF's tag.** FF tags some important prints low (GB Core CPI y/y prints with the headline); the book keeps FF's label.

## Deviations from the prereg

- A1 (POST-HOC, describes only): the prereg header says 33 instruments; its own relevance list holds 34 (27 FX + 7 others). The list was
  run unchanged.

## Counts

329 series (50 high, 39 medium, 240 low) across 8 economies; 34 markets; 2,770 size cells (n ≥ 4); 2,207 direction-tested cells; 266
stated. `release_book.json` is 1.1 MB.

## What this changes

- The live engine may show, for the 266 stated cells only, "after a beat this market rose in X of n prints in the first 30 minutes
  (both halves held)", with size alongside; every other cell is size only. Never as a call, never as an entry.
- Forward record (protocol step 7): score prints from 2025-04 on (KV `econ_surprise_v1`, live FF calendar) against the frozen book.
  The recorder is not built by this study.
- Nothing here reopens `post-release-momentum-pooled` or `priced-in-direction`.

Files: `release_book.json` (engine), `results.json`, `direction_cells.csv` (every tested cell), `audit.json`, `prep_log.json`,
`measure_log.json`. Scripts: `scripts/release-book/prep.py`, `measure.py`, `book.py`, `audit.py`. Large intermediates
(`releases.parquet`, `rows.parquet`, `placebo_rows.parquet`) are not committed; rerun prep + measure to rebuild them.

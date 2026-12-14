# release-book — after a beat versus a miss, does each release's first 30 minutes go a consistent way on each market?

**Pre-registered 2026-12-14, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `release-book` (one scored question: the per-cell direction gate and the book-level count vs placebo) |
| Branch | `main` (laptop; committed locally, the main session pushes) |
| Register row | `plans/RESEARCH_REGISTER.md` → `release-book` |
| Data | ForexFactory archive `data/calendar/ff_calendar_2007_2025.csv`, 8 currencies (USD EUR GBP JPY AUD NZD CAD CHF), impact high / medium / low, rows with an actual (size) and actual + forecast (direction). M1 OANDA mid caches `VolRangeForecaster/data/m1/*_m1.parquet`, 33 instruments (27 FX crosses + GOLD, NQ, SPX500, US30, US2000, DE30, UK100). Window 2016-01-05 → 2025-04-07 (the archive's end). The lockbox (sessions after 2026-08-21) is not touched: the archive stops 16 months before it |
| Seed | `20261214` (placebo draws) |
| Uncertainty | Fisher exact test per cell (two-sided), Benjamini-Hochberg across every tested cell; no bootstrap (the cell statistic is a 2x2 count) |
| Scripts / outputs | `scripts/release-book/` → `analysis/output/release-book/` (`RESULTS.md`, `results.json`, `release_book.json`) |
| Harness | own Python scripts: the release table reuses the timing repair of `scripts/surprise-size-pooled/prep_releases.py` unchanged except that low-impact rows are kept and rows without a forecast are kept for size |

## 1. The claim (required)

Owner, 2026-12-14 ("Yeah do it"): a release book for every economic release with enough history, at every impact level, on
every market we hold M1 for. For each release series and market: how big the first 30 minutes usually is against an ordinary half
hour at that clock, and whether a beat and a miss send that market different ways in those 30 minutes. A direction is written into
the book only if it is consistent: enough prints on both sides, survives a false-discovery correction across every cell tested, and
holds in both halves of the sample.

## 2. Why it is not already settled (required)

- `event-impact-map` (validated, Event Response Book): SIZE of the 30-minute spike per family, 76 families x 26 instruments. Our size
  column repeats that measurement on more series (medium and low impact, the FF-titled series the ERB dropped for clock faults, e.g.
  Canadian CPI). Its direction line ("median up-rate 50.5%") is the **next-day** move, **unconditional** on beat/miss. It never
  tested the first 30 minutes split by beat vs miss.
- `priced-in-direction` (null): lead-up yield state x outcome on the next day. Different conditioning (pre-release state) and horizon.
- `post-release-momentum-pooled` (null): from a **+15 min entry**, does the first move carry to 21:00. That is a tradable continuation
  question. This study measures the move **from the last close before the print**, which nobody can trade. A pass here does not
  contradict that null: it says the print is priced in a consistent direction at once, and that null says nothing is left after 15
  minutes. The +4h and 21:00 London columns are carried as a caveat so the book does not read as a hold signal.
- `surprise-size-pooled-fx` (validated): bigger surprises, bigger 30-minute ranges. Size, not direction.
- `analysis/output/release_layer1/summary.json`: 15 families, 2024 on, descriptive.

None of them gives a per-series, per-market beat-vs-miss direction with a multiplicity correction and a placebo.

Method lessons applied (`education/RESEARCH_METHOD_LESSONS.md` lesson 1, a planted positive control, §3; and this repo's rules): count the cells and state the chance baseline
(BH plus a shifted-time placebo through the identical pipeline); a pooled median selected for size holds its sign across halves by
arithmetic (ERB build log), so the halves rule here uses each half's own up-share difference, not a pooled ranking; honest no-lookahead
reference (last close before the release minute).

## 3. Definitions, fixed in advance (required)

- **Release table.** `scripts/release-book/prep.py`: the surprise-size-pooled timing repair, unchanged (placeholder rows take the FF
  calendar day and the series' modal local clock, or the other vendor's stamp when it matches on actual; real-clock rows stamped
  +04:30 from 2023 on get +60 min; untimeable rows dropped and counted). Impact high / medium / low kept. Duplicates on
  (DateTime, Currency, Event) dropped. Window 2016-01-05 → 2025-04-08 UTC.
- **Series** = (country, ForexFactory title). Country = FF currency mapped US EU GB JP AU NZ CA CH (EUR rows include the German,
  French, Italian titles under their own titles). Impact reported = the modal impact of the series' prints in the window.
- **Beat / miss** = parsed actual > / < parsed forecast (K/M/B/T and % handled as in prep). Equal = in-line, excluded from direction.
  Beat means the number came in above the forecast, whatever that means for the currency (an unemployment rate above forecast is a
  "beat" here). The test is whether the two sides differ; the sign is reported as data.
- **Markets per release** (fixed relevance map, quoted prices as the desk quotes them, "up" = the quoted price rose):
  - USD: EURUSD GBPUSD USDJPY AUDUSD NZDUSD USDCAD USDCHF, GOLD, NQ, SPX500, US30, US2000
  - EUR: EURUSD EURGBP EURJPY EURAUD EURNZD EURCAD EURCHF, DE30
  - GBP: GBPUSD EURGBP GBPJPY GBPAUD GBPNZD GBPCAD GBPCHF, UK100
  - JPY: USDJPY EURJPY GBPJPY AUDJPY NZDJPY CADJPY CHFJPY
  - AUD: AUDUSD EURAUD GBPAUD AUDJPY AUDNZD AUDCAD AUDCHF
  - NZD: NZDUSD EURNZD GBPNZD NZDJPY AUDNZD NZDCAD
  - CAD: USDCAD EURCAD GBPCAD CADJPY AUDCAD NZDCAD CADCHF
  - CHF: USDCHF EURCHF GBPCHF CHFJPY AUDCHF CADCHF
  (NQ = `nq_m1`, SPX500 = `spx500_m1`, US30 = `us30_m1`, GOLD = `gold_m1`; the duplicate files nas100_usd / spx / dow / xauusd are not used.)
- **Moves (bp of log return), knowable when.** Release minute t (UTC, floored). Reference = close of the last M1 bar with open time
  < t (that bar closes at t, before the print), within 10 minutes, else the event-market row is dropped. m30 = close of the last bar
  with open time ≤ t+29 (closes at t+30), within 10 minutes of t+30. h4 = the same at t+240. Close = the same at 21:00 London on the
  release's London date (dropped if the release is at or after 20:30 London). The first-30-minute move includes the release minute:
  nobody can trade it; it is a description of how the print is priced.
- **Ordinary half hour.** For each event-market row: the same London wall clock on each of the previous weekdays (up to 40 back)
  until 20 are found where no high- or medium-impact release of either of the market's currencies (USD for gold and US indices, EUR for
  DE30, GBP for UK100) falls within ±30 minutes; median |move| over those 20 (needs ≥ 10). Cell `usual30` = median of those per-row
  baselines; `abs30` = median |m30|; `x30 = abs30 / usual30`.
- **Size cell**: every series x relevance market with ≥ 4 measured prints (direction not required).
- **Direction cell (tested)**: ≥ 8 beats and ≥ 8 misses with a non-zero m30. Zero m30 moves are dropped from the 2x2.
- **Statistic.** 2x2 table [beat up, beat down; miss up, miss down]; Fisher exact two-sided p. Effect = up-share(beat) − up-share(miss).
- **Halves.** H1 = 2016-01-05 → 2020-12-31, H2 = 2021-01-01 → 2025-04-08. Each half's own effect; its sign must match the full
  sample's sign and each half needs ≥ 3 beats and ≥ 3 misses, else the halves rule fails.
- **Cell verdict** (set now): `direction: 'stated'` iff tested AND BH q ≤ 0.10 across every tested cell (real run) AND both halves
  carry the full-sample sign. Otherwise `'none'` ("size only, no consistent direction").
- **De-clustering.** None across series: CPI m/m and CPI y/y in the same minute are separate cells measuring the same price move.
  Each cell is a separate row of the book, and that dependence is stated in the results (BH remains valid under positive dependence,
  PRDS). Within a cell prints are separate dates.
- **Placebo (control).** Every print keeps its beat/miss label and is moved to a random time: same weekday, a week offset drawn
  uniformly from ±1..8 weeks, a London clock drawn uniformly from a 5-minute grid 01:00-20:25 London, redrawn (up to 50 times)
  until no release of any impact in any of the 8 currencies lies within ±60 minutes and the M1 window is measurable. One draw per
  print, shared by all its markets. The identical pipeline (tested rule, Fisher, BH at 0.10 across the placebo's own tested cells,
  halves) runs on it. 5 replicates (seeds 20261214 + k, k = 0..4); replicate 0 is the headline, all five reported.
- **Positive control** (method lesson 1, `education/RESEARCH_METHOD_LESSONS.md`): on placebo replicate 0's measured rows, replace
  each print's label by a planted one: "beat" when the placebo m30 is up with probability 0.75, otherwise the opposite (an up-share
  split of 0.75 vs 0.25, difference 0.5, known from outside the pipeline). The pipeline must state ≥ 90% of the planted cells that
  have ≥ 40 per side; the known-zero case is the placebo itself (expected ≈ 0 stated). If the positive control fails, the run is
  a code fault, not a result.
- **Caveat columns** (descriptive, no gate): median signed h4 and close move after beats and after misses.

## 4. Hypotheses, expectation first (required)

| # | Question | Pre-registered expectation |
|---|---|---|
| a | Size: are most series' first 30 minutes larger than an ordinary half hour? | No expectation stated beyond the ERB: a minority of high-impact series above 2x, most low-impact near 1x |
| b | Direction cells: how many pass the cell gate? | Not predicted (the test decides) |
| c | **THE GATE (book level).** Overall VALIDATED for "releases have a consistent first-30-minute direction after beats vs misses" iff stated cells (real) ≥ 10 AND ≥ 5 x the mean placebo stated count over the 5 replicates (placebo mean 0 counts as satisfied when real ≥ 10). | — |
| d | **NULL** iff stated cells ≤ max(2, 2 x placebo mean) AND ≥ 50 tested cells have ≥ 40 prints on each side (powered for a ~0.33 up-share difference at α 0.01, §5) | — |
| e | **UNDERPOWERED** iff the NULL count condition holds but fewer than 50 cells reach 40 per side | — |
| f | **CONTEXT** otherwise (stated cells exist but do not clear 5 x placebo) | — |
| g | **THE MIRROR.** The placebo is the mirror: random half hours carrying the same labels. Its pass rate should be at or under the FDR level | expected ≈ 0 stated |

Per the "every computed gate is an enforced gate" rule: the placebo count, the halves rule and the n rule are all inside the pass
rule above; the results file prints each.

## 5. Power — what this design can and cannot find (required)

No outcome has been computed. A two-proportion test with up-share near 0.5, 80% power, two-sided, n per side equal:
MDE (difference in up-share) ≈ (z_{α/2} + 0.84) x sqrt(0.5 / n). The BH bar per cell depends on how many pass; at α ≈ 0.01:

| n per side | MDE (α 0.01) | MDE (α 0.001) | Verdict for a cell |
|---|---|---|---|
| 8 | 0.85 | 0.99 | UNDERPOWERED by design for anything but a near-perfect split |
| 20 | 0.54 | 0.63 | finds only very large splits |
| 40 | 0.38 | 0.44 | finds a 70/30 vs 30/70 split |
| 100 | 0.24 | 0.28 | finds a 62/38 vs 38/62 split |

So the book can state directions only for large, frequent releases; a cell marked `'none'` with n < 40 per side is "not enough
prints to say", not "no direction". The results will print the count of tested cells at each n band.

## 6. Multiplicity — how many cells, and the corrected bar (required)

- Scored cells: every direction-tested cell (series x market, ≥ 8 per side). Expected several hundred to a few thousand.
- Correction: Benjamini-Hochberg at q = 0.10 across all of them at once (owner's spec), plus the halves conjunction, plus the placebo
  count in the book-level gate. Chance baseline: the placebo through the identical pipeline.
- Promotion bar: none. Nothing here sizes or gates a position (§7).

## 7. What this does NOT test (required)

- **Not tradable.** The 30-minute move starts before the print. A stated direction says how the market priced the print, not that
  anyone could enter after seeing it. Entry after the print is `post-release-momentum-pooled` (NULL).
- **Not a forecast of the surprise.** Beat vs miss is known only after the print.
- **Not a hold signal.** h4 and 21:00 columns are descriptive; no gate.
- Not costs, not cause, not the "priced-in" lead-up state.
- In sample only (2016-2025-04). Forward check on prints after 2025-04 (KV `econ_surprise_v1`) is a separate step.

## 7b. QA exemptions

None.

## 8. What each verdict changes (required)

- **VALIDATED** → ledger entry `release-book` (events, validated in sample, reaction not tradable); the live engine may show the
  stated direction for stated cells only, worded "after a beat this market rose in X of n prints in the first 30 minutes (both
  halves)", never as a call; every other cell shows size only. Forward record: score new prints from KV against the frozen book.
- **NULL** → ledger entry; the book carries size only and the page says direction after a beat or miss has been a coin flip.
- **UNDERPOWERED / CONTEXT** → ledger entry; size only on the page; stated cells, if any, shown as "history, not consistent beyond
  chance".

## Amendments

### A1 — 2026-12-14 — POST-HOC (results seen)
Describes only. The header says 33 instruments; the relevance list in §3 holds 34 (27 FX + GOLD, NQ, SPX500, US30, US2000, DE30,
UK100). The list ran unchanged; the count in the header was a typo.

## RESULTS — run 2026-12-14

VALIDATED (in sample; a description of the reaction, not an entry). 266 of 2,207 tested cells stated a direction; placebo 0 in
each of 5 replicates; positive control 1,230 / 1,231. Full write-up: `analysis/output/release-book/RESULTS.md`.

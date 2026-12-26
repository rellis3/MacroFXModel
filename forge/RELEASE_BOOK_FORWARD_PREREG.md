# release-book-forward — do the release book's stated directions hold on prints it never saw?

**Registered 2026-12-14, at the validated bank of `release-book`. Confirms: `release-book`.**

| | |
|---|---|
| ID | `release-book-forward` |
| Frozen | `analysis/output/release-book/release_book.json` as committed with the `release-book` results (266 stated cells); code `scripts/release-book/` at that commit. Nothing is refitted |
| Data | prints after 2025-04-07 (the frozen window's end): KV `econ_surprise_v1` (read-only) or the live ForexFactory feed, joined by country + FF title; M1 from the local caches (extended to 2026-12) |
| Seed | 20261214 |

## Rule (frozen)

For each stated cell, take every new print with a non-zero surprise. Measure m30 exactly as `scripts/release-book/measure.py` does
(last close before the release minute to +30). Score per cell: does the new up-share difference (beat minus miss) carry the book's
sign? Pooled score: share of stated cells (with ≥ 3 new beats and ≥ 3 new misses) whose new difference has the book's sign, against
50% (a coin flip), sign test; and the pooled 2x2 with each cell's rows oriented by the book's sign.

## Pass / kill

- Pass: pooled share with the book's sign ≥ 70% and sign-test p < 0.01; the pooled oriented up-share difference > 0.15.
- Kill: pooled share ≤ 55%, or the oriented difference ≤ 0.05: the stated directions go back to "history only" on any page.
- In between: CONTEXT; read again after a further 12 months.

## When read

The data for 2025-04-08 → today already exists and was never used to build the book. Score on or after 2026-12-21 once the scorer
is written (not built by `release-book`); then once a year.

**QA exemption:** MISALIGNED - this is a forward record: the window registered above runs from 2025-04-08 to the present, so it crosses the
2026-08-21 lockbox cut on purpose.

## Amendments

### A1 — 2026-12-26 — PRE-RESULTS (no price has been read for any new print)

Written while building the scorer, `scripts/release-book-forward/score.py`. The registered pass and kill marks are unchanged. This fixes how
they are read, and adds one condition that can only make a pass harder.

1. **Prints.** `analysis/output/release-book-forward/releases.csv`, frozen 2026-12-26 from the read-only route `/api/econ-surprise?history=1`:
   652 prints of 47 of the 70 stated series, to 2026-12-23. The other 23 series have no new print in the store.
2. **Clocks.** 514 of 550 non-zero surprises sit on the series' usual clock in the frozen book. A print exactly 60 minutes off that clock is
   the vendor's known daylight-saving fault and is moved back (14). More than 2 hours off is dropped (1). Any other offset is kept as a real
   reschedule (21). Copies of one print within 5 days are folded to the one nearest the usual clock (3); if the copies disagree on beat or
   miss, all are dropped (0).
3. **Eligible cells.** 3 beats and 3 misses with a measured, non-zero 30-minute move. At most 122 of the 266 cells, from 25 series. The other
   144 are not tested by this look, and the result may not be quoted for them.
4. **Ties.** A cell whose new difference is exactly zero has not kept the sign.
5. **Added condition: minute flips.** The cells are not independent, because one US print moves a dozen markets and several series share a minute.
   Simulated with no effect and full dependence inside a minute, the registered sign test alone reaches p < 0.01 about 10% of the time.
   (The full registered rule passes 0.25%.) So a pass also needs the share of cells holding to beat 10,000 draws in which every release
   minute's moves are flipped together at random, p < 0.01. Registered marks met but this one missed reads CONTEXT.
6. **Power** (simulated from the book's own up-shares, worst-case dependence; `coverage.json`): the rule passes 99% of the time if the
   effects are as large as in the book, 50% at half that size, 0.1% at zero. In-sample effects are usually overstated, so CONTEXT is a
   likely reading even if part of the book is real.
7. **Words.** Pass = VALIDATED. Kill = NULL if the full-size power on the measured rows is at least 80%, else UNDERPOWERED. Between = CONTEXT.
8. **One look.** The scorer refuses to run twice, and refuses if a needed M1 cache is missing or ends more than 7 days before the last print.

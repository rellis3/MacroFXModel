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

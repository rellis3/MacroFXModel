# line-system-portfolio-scan / line-system-cfd-scan: the 2026-12 run is NOT a result

**Audit 2026-12-17.** Every `results_*.json` in these two folders has been re-stamped `"verdict": "INVALID"`
(the word the run printed is kept as `verdict_as_run`). No cell in either scan is a measurement. Nothing from
these folders may be quoted, banked or put on a page until the re-run described below is done.

## What went wrong

The engine (`scripts/line-system-tick-3mkt/run.py`) fills each trade on the Dukascopy tick path inside the minute.
When an hour of ticks is missing it falls back to a fixed worst-case ordering:

```python
seq = [O[j], Lo[j], H[j], C[j]] if C[j] >= O[j] else [O[j], H[j], Lo[j], C[j]]
```

The minute always travels to the **adverse** extreme first. That is the correct anti-lookahead *bound*
(`data-rules` item 4), but it is not a neutral fill model: for a fade system with a stop it manufactures losses,
because any minute holding both the stop and the target resolves as a stop.

Two faults, both silent:

1. **No coverage guard.** The prereg and a code comment both required "repeated until coverage >= 97%", but nothing
   enforced it. `prefetch.py` could not reach the feed (`nothing could be fetched (server?) -> stop fetching`) and the
   run scored anyway. USDJPY: `coverage 0.0%, minutes tick/fallback 0/1870478`.
2. **Missing controls read as a failed gate.** The 20 shuffled-line controls produced nothing, so `fake_p95` was NaN,
   so `G3 = OOS_R > nan` was `False`, so `all(gates)` was `False`, so the cell was stamped **`NULL`**.

## What it did to the numbers

The three markets with a warm tick cache reproduced their banked values; the ten without collapsed by about half a
unit of risk per trade, uniformly, regardless of asset class — the signature of the fallback, not of a market.

| | banked (tick-3mkt) | this scan | tick coverage |
|---|---|---|---|
| Gold | +0.140 | +0.101 | 99.8% |
| Nasdaq | +0.033 | −0.034 | 86.0% |
| EUR/USD | −0.239 | −0.273 | 100.0% |
| nine new futures | never run | −0.57 to −0.88 | **0.0%** |

Failure split: portfolio scan — 10 of 12 markets below the coverage bar (NQ 86%, the nine new ones 0%), gold and
EUR/USD above it but with no controls. CFD scan — all 15 below the bar (best: EUR/USD 87.5%).

## The fix in code (2026-12-17)

- `scripts/line-system-tick-3mkt/run.py`: `MIN_COV` (default 97, `LS_MIN_COV` to override). A cell below the bar, or
  with zero controls when `NFAKE > 0`, is `INVALID` with an `invalid_reason`, never `NULL` or `UNDERPOWERED`.
- `scripts/line-system-portfolio-scan/run.py`: `summary()` excludes an invalid market from `in_sel` and every
  portfolio whatever its in-sample mean looks like, and prints the excluded list. `line-system-cfd-scan.summary()`
  calls this one, so it inherits the guard.

## To re-run (laptop only)

This container has neither the NT8 M1 futures parquets (`analysis/output/nt8/` is gitignored) nor `numba`, so the
re-run cannot happen in a cloud session.

```
set LS_EXT_TO=2026-12-02
python scripts/line-system-portfolio-scan/prefetch.py analysis/output/line-system-portfolio-scan
python scripts/line-system-portfolio-scan/run.py <SYM> 1m 2m 3m     # per market, at below-normal priority
python scripts/line-system-portfolio-scan/run.py summary
```

About 15,800 tick-hours are missing across the ten futures (~1,550 each, ~28 KB each, ~440 MB). The feed 503s in
spells and rate-limits; `prefetch.py` at 8 threads is ~0.6 files/s, so budget ~7–8 hours of fetching before any
scoring pass, and keep it below-normal (`CLAUDE.md`: the H.E.L.I.X. recordings come first).

**Until coverage is at the bar on every market, these two studies have no verdict — not NULL, no verdict.**

# g10-carry-book-pre2005: the frozen G10 carry rule on 1985-2004 (pre-registration)

*Written 2026-12-12 after the owner's "Yeah" to the plan (step 1), before any pre-2005 return, rank or Sharpe was computed. Only the
inventory of FRED series (first and last dates) was read to set the data rules below.*

## Question

Does the frozen A0 rule of `g10-carry-book` (long the 3 highest 3m-rate currencies, short the 3 lowest, monthly, vol-scaled to 10%,
cap 4×) earn a positive net Sharpe on **1985-2004, years no carry or swing study here has used**?

## Rule: unchanged

`scripts/g10-carry-book/run.py` functions `build`, `weights`, `book`, `sharpe`, `boot`, `placebo` are imported, not copied. A1 (trend
filter) failed its own condition and is not re-tested. Seed 20261211, block 3 months, B 2,000, placebo 1,000.

## Data (fixed from the inventory)

- **Prices:** FRED H.10 daily noon New York rates: DEXUSUK, DEXJPUS, DEXSZUS, DEXUSAL, DEXUSNZ, DEXCAUS, DEXNOUS, DEXSDUS (from 1971),
  DEXUSEU (from 1999-01-04). Holidays forward-filled up to 5 days. Noon NY, not 17:00: immaterial for a monthly book, noted.
- **Rates, all OECD via FRED, monthly, no vintages, known 45 days after the reference month ends:**
  USD, GBP, AUD, NZD, CAD, NOK, SEK 3m interbank (`IR3TIB01xxM156N`); EUR 3m interbank (EZ) from 1999;
  **JPY** 3m CD rate `IR3TCD01JPM156N` until 2002-03, then 3m interbank; **CHF** call money `IRSTCI01CHM156N` until 1999-06, then 3m
  interbank (a short-rate proxy, as the store already uses call money for EUR after 2026-02).
- **DEM / EUR:** FRED no longer serves a daily DEM rate (DEXGEUS 404; EXGEUS is a monthly average, which would smooth returns), so
  EUR is **absent before 1999-01**. The book has 9 currencies 1985-98 and 10 from 1999. This drops a low-yield currency from the
  early sample; stated, not fixed.
- **Availability:** a currency is in the ranking at a rebalance only if it has a price on that date and 252 trading days before, and a
  known rate. Otherwise its score is missing and its weight 0.
- **Window:** rebalances from 1985-01-31; holds that end on or before 2005-02-01 (the first `g10-carry-book` entry). About 240 months.
- **Costs:** pre-2005 spreads were wider than the measured 2026 profile. **Verdict case: 2× the measured spreads** (NOK/SEK 2× their
  proxy). 1× and 4× shown. CFD markup case (1.09 pp on gross) shown as the tradeable label.

## Verdict (1985-2004, 2× spreads)

- **VALIDATED (confirms the premium on unseen years):** one-sided bootstrap p(Sharpe ≤ 0) < 0.05 AND above the placebo p95 AND a
  positive mean in both halves (1985-94, 1995-2004).
- **NULL:** Sharpe CI high < 0.3.
- **UNDERPOWERED:** anything else.
- **Pooled 1985-2026** (this sample + the `g10-carry-book` 2005-26 A0 series, 1× spreads there): Sharpe and CI reported,
  descriptive, because 2005-26 is already seen.

## Power

About 20 years: Sharpe SE about 0.22 on its own (confirm needs an observed Sharpe above about 0.36 at one-sided 5%). Pooled 42 years:
SE about 0.15. A true 0.3-0.4 premium would confirm on 1985-2004 alone roughly half the time.

## Checks before reading the result

As `g10-carry-book`: return identity (price change + independently summed accrual), dollar-neutral weights, hand-checked costs,
entries after rebalances; planted world → VALIDATED; 300 random worlds centre on 0. Plus: count of currencies in the ranking per year.

## What it changes

- VALIDATED: carry is confirmed as a premium on unseen years; still not tradeable on CFD unless the markup case is positive. Forward
  re-run continues as in `g10-carry-book` A1.
- NULL: the 2016-26 carry run is read as a decade-specific result, not a premium; recorded on the Evidence Book.
- UNDERPOWERED: the pooled 42-year figure is the best available description; no change.

No page, route or live change in any case.

## Amendments

### A1 — 2026-12-13 — harness fixes made before any result was read

- The two proxy rate series named above (`IR3TCD01JPM156N`, `IRSTCI01CHM156N`) were added to the fetch list (first run stopped on a missing file).
- The controls reuse `run.py`'s `judge()`, whose halves split at 2016; on this sample one half was empty, so the planted world read
  UNDERPOWERED. The halves split was set to 1995 as registered above. Nothing else in the rule changed.
- The pooled step rebuilt the 2005-26 series with the 1985 start date still set and stopped on an assertion; the start was reset to
  2005 for that series. The 1985-2004 result was neither printed nor saved before the fix.
- EUR entered the ranking in 2000, not 1999, because the registered 252-day availability rule needs a year of prices after its launch.

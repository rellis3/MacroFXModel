# g10-carry-book: ranked, vol-scaled G10 carry book with a trend filter (pre-registration)

*Drafted 2026-12-11; owner approved as written 2026-12-12 ("Do what you suggest"), before any return, Sharpe or rank was computed.
Changes after approval are recorded under Amendments.*

## Question

Owner 2026-12-11 ("Book A"): **does a ranked, vol-scaled G10 carry book earn a positive return after costs over 2005-26, and does a
fixed trend filter on its legs improve on plain carry?** The book is judged against cash (0) and against the unfiltered carry book.

## What this adds, and what it repeats

| Prior | Result | Difference here |
|---|---|---|
| `fx-factor-carry` (2026-11-01): 8 currencies, rank weights, judged on OOS 2018-26 only | UNDERPOWERED: net Sharpe +0.36 [−0.66, +1.54], IC +0.08; IS 2005-17 Sharpe +0.06 (seen) | 10 currencies (adds NOK, SEK); top-3 / bottom-3 legs; judged on all of 2005-26 (about 2.5× the months); trend filter; retail financing case |
| `carry-crash-overlay-test`: repricing-ratio gate on a top-2/bottom-2 book | script only, no banked verdict | a different filter (per-currency trend), fixed below |
| `residual-fx8-paper-layers`: momentum guard on residual *fades* | worse (−0.30) | different object: here the trend filter guards a *carry* leg, the published carry-crash protection |
| `hedge-residual-carry`, `slow-bias-clock` | UNDERPOWERED | not cross-sectional G10 carry |

**Known before running, stated so nobody mistakes it for a fresh sample:** 2005-17 and 2018-26 carry Sharpes for 8 currencies under
rank weights (+0.06 and +0.36) are already known. 2005-26 is therefore not unseen data. What is new is the universe, the leg
construction, the filter and the full-sample judgement. Nothing below is tuned; every rule is fixed here.

## Data (frozen)

- **Currencies (10):** USD, EUR, GBP, JPY, CHF, AUD, NZD, CAD, NOK, SEK.
- **Prices:** OANDA D1 mid closes (17:00 New York). The seven USD pairs from `features/px_d1_*` (2002-05 → 2026-10-16).
  USDNOK and USDSEK fetched from OANDA D1 on the laptop into the same layout before the run (fetch only, no scoring).
- **Rates (3-month):** as `fx-factor-stack` A1.3, unchanged: first prints, 2013-06-03 bulk backfill at `fixed_lag:45`; USD = EFFR
  from 2013-06-04; EUR = DE call money + 0.008667 pp after 2026-02; GBP = BoE Bank Rate. **NOK, SEK:** FRED `IR3TIB01NOM156N`,
  `IR3TIB01SEM156N` (OECD 3m interbank, monthly, no vintages), known 45 days after month end (the same fixed lag).
- **Window:** first rebalance 2005-01-31 → last whole month in the store (expected September 2026). About 260 monthly returns.
- **Currency return** c vs USD = log pair change (inverted for USD-base pairs) + carry accrual (r_c − r_USD)/100/365 a calendar day.

## Construction (frozen)

- **Score:** 3m rate of c − 3m rate of USD (USD scores 0), known at the month's last trading day.
- **A0, unfiltered carry:** long the top 3 currencies, short the bottom 3, equal weight within each leg, dollar-neutral.
- **A1, filtered carry:** A0, then a leg currency is held only if its trend agrees:
  - trend(c) = 63-trading-day log spot change of c against the equal-weight basket of the other nine (spot only, no accrual),
    known at the rebalance close;
  - a long-leg currency is kept if trend > 0; a short-leg currency is kept if trend < 0; others go to weight 0;
  - survivors keep equal weight within their leg; if one leg is empty the book is flat that month (no one-sided carry).
- **Vol scaling (both):** weights scaled to 10% annualised on an EWMA (λ 0.94) covariance of the ten daily currency returns,
  data ≤ the rebalance close; gross leverage capped at 4×.
- **Timing:** scores and weights at the month's last trading day close; positions from the next trading day's close to the
  same point a month later (one day of lag, as `fx-factor-stack`).

## Costs (frozen)

- **Case 1, institutional (the verdict case):** half the measured spread (`spread_profile`, median UK hours 10-19) on one-way
  turnover; accrual at interbank rates. NOK/SEK, which the profile lacks: 2× the widest measured G10 USD-pair spread.
- **Case 2, retail CFD (the tradeable label):** Case 1 plus a 1.09 pp a year financing markup on each leg's gross notional
  (the markup measured in `overnight-hold-fx`), charged daily.
- 2× Case 1 spreads shown as a sensitivity.

## Benchmarks

- **Cash:** 0. The book is self-financing long-short, so its return is already an excess return.
- **Unfiltered carry:** A0 (above). A1 − A0 monthly difference, block-bootstrapped.
- **Dollar basket** (equal-weight long the nine vs USD, with accrual), reported with the book's correlation and beta.
- **Placebo:** each month's scores permuted across the ten, same construction, filter and costs, 1,000 draws.
- **Mirror:** sign-reversed A0/A1 scored on the same bars.

## Statistics (frozen)

- Net monthly returns; Sharpe annualised (√12); moving-block bootstrap, block 3 months, B 2,000, seed 20261211.
- Halves: 2005-01 → 2015-12 and 2016-01 → end. Recent decade 2018-01 → end reported.
- Max drawdown on the compounded net book; worst 3 months.
- Two judged arms (A0, A1): Holm across 2 on the bootstrap p of Sharpe ≤ 0.

## Verdicts (Case 1, 2005-26, per arm)

- **VALIDATED:** Sharpe CI low > 0 (Holm-adjusted) AND positive in both halves AND above the placebo p95 AND the mirror fails.
  For A1 additionally: A1 Sharpe ≥ A0 Sharpe (point estimate), or the filter is not worth having.
- **NULL:** Sharpe CI high < 0.3 (the low end of the published carry premium net of cost).
- **UNDERPOWERED:** anything else.
- **Tradeable on CFD:** only if VALIDATED and the Case 2 Sharpe point estimate > 0.

## Power, stated before running

About 21.7 years of monthly returns give a Sharpe standard error of about 0.21. The CI excludes 0 only for an observed
Sharpe above about 0.42. If the true net Sharpe is 0.4 (the published range), power is under 50%. **UNDERPOWERED is the likely
outcome even if the premium is real.** NULL needs the whole interval below 0.3, so an observed Sharpe near or below 0.

## Bug audit and controls (run before reading results)

- Mechanics check as `scripts/fx-factor-stack/verify.py`: month returns equal the pair change plus accrual; weights sum to 0 per leg pair;
  turnover and cost deduction recomputed by hand for three months.
- Planted control: a synthetic world with a known carry premium must come back VALIDATED; 300 random worlds must centre on 0.
- Lookahead: every rate's known-date ≤ the rebalance date; trend window ends at the rebalance close.

## What each result changes

- **A1 or A0 not NULL:** registered for a forward record beside `residual-fx8-forward` (own amendment: recorder, KV key, judge date).
  No page, no bot, no desk input.
- **Both NULL:** carry as a G10 premium is closed for this desk on monthly 3m rates; `fx-factor-carry` forward ledger rows continue as
  registered.
- **Any combination of books under one risk budget:** a separate decision, owner yes required.

## Files

- Scripts `scripts/g10-carry-book/` (fetch_nok_sek, run, verify), outputs `analysis/output/g10-carry-book/`.
- Laptop run at below-normal priority. Register row `g10-carry-book`.

## Amendments

(none yet)

### A1 — 2026-12-12 — POST-RESULTS (forward record only; no change to the judged study)

Both arms came back UNDERPOWERED (not NULL), so the forward record named above applies. It is the frozen code
(`scripts/g10-carry-book/`, the commit before `analysis/output/g10-carry-book/RESULTS.md`) re-run on data after 2026-10-01, scoring only
holds that start after that date. Checkpoints: 2027-12-31 (descriptive only) and 2028-12-31 (A0 forward Sharpe reported beside the
history; no verdict expected at 24 months: SE ~0.7). Case 2 (CFD markup) stays the tradeable label. No recorder, route or page is built.

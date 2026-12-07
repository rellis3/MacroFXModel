# bull-steepener-fx — After a large bull steepening of a country's curve, does its currency weaken against the dollar over the next 5 days?

**Pre-registered 2026-12-07, before any outcome was computed.** (Setup counts and control-sample SDs for §5 were
computed. No setup outcome was looked at.)

| | |
|---|---|
| ID / ledger id | `bull-steepener-fx` (primary); `bull-steepener-fx-mirror` (descriptive) |
| Branch | `ccr-050d6f6e-ky0hpm` |
| Register row | `plans/RESEARCH_REGISTER.md` → `bull-steepener-fx` |
| Data | daily 2y and 10y government yields and H.10 noon New York FX. **US:** FRED DGS2/DGS10, scored **1976-06-01 → 1989-12-29 only** (1990 onward was seen in the exploration). **DE:** Bundesbank 2y/10y, scored 1999-01-04 → 2026-08-21, outcome EURUSD. **GB:** BoE IUDSNPY (5y par, the short leg on our yield board) and IUDMNZC (10y), 1998 → 2026-08-21, GBPUSD. **JP:** MoF 2y/10y, 1987-07-01 → 2026-08-21, USDJPY inverted. **CA:** Bank of Canada Valet 2y/10y, 2001 → 2026-08-21, USDCAD inverted. **AU:** RBA F2 2y/10y, 2013-09 → 2026-08-21, AUDUSD. All end at the lockbox (2026-08-21). Fetched by `scripts/fx-short-term-fair-value/fetch.mjs` (keyless, latest vintage). |
| Seed | `20261207` |
| Uncertainty | stationary block bootstrap over dates (all markets resampled together by date), mean block 20 trading days, B = 5,000 |
| Scripts / outputs | `scripts/bull-steepener-fx/` → `analysis/output/bull-steepener-fx/` |
| Harness | own script (Python): the data is daily official yields, not M1, and none of the repo harnesses reads them |

## 1. The claim

From the exploratory look `yield-trigonometry-explore` (2026-12-07; prompted by Garin, VIP Discord: "layer 1 is
nearly all trigonometry on yields"). Read as the angle of a curve move, the four regimes (bear/bull ×
steepener/flattener) mostly flipped between halves. One did not: on big 5-day **bull steepeners** in the US curve
(front end falling faster than the long end, i.e. the market pricing cuts), the USD basket over the next 5 days was
−0.17σ raw (−0.12σ after the 2y change), about −0.12 in both halves, with a CI crossing 0 and within the shuffle
placebo.

The general claim tested here: **when a country's curve bull-steepens sharply, its currency keeps weakening against
the dollar over the next week.** The mechanism is that cuts are being priced faster than the long end can price
growth, the carry differential is expected to narrow, and positioning adjusts over days rather than on the print.

## 2. Why it is not already settled

- `yield-trigonometry-explore` (EXPLORATORY, not banked) found the effect on US data 1990-2026. That window is
  **excluded** here. The US is scored only on 1976-06 to 1989-12, which nobody here has used.
- The five other markets' curves have never been conditioned on in this way. Their FX series were part of the
  exploration's USD basket, but not split by their own curve regime.
- `macro-input-horizon-map-confirm-F5-h3` (VALIDATED) is about the 5-day change in the 2y yield *gap* vs the US. It
  says nothing about curve shape. `macro-input-horizon-map` (UNDERPOWERED/NULL slow side) and `g10-2y-gap-l5h5`
  (UNDERPOWERED) are about level changes, not the steepener angle.
- `yields-to-fx-direction` (NULL for FX) tested yield moves as next-day FX direction, not curve-shape regimes at 5
  days. This is a different conditioning variable and horizon, not a re-run.

## 3. Definitions, fixed in advance

- **The setup.** For each market, on yield date t: Δ2 = 2y(t) − 2y(t−5), Δ10 = 10y(t) − 10y(t−5) (trading-day rows of
  that market's yield series). Level L = (Δ2 + Δ10)/2, slope S = Δ10 − Δ2, radius r = √(L² + S²). Big move: r > the
  80th percentile of r over the previous 252 rows (window ends at t−1; at least 200 rows). **Bull steepener:** big
  move with L < 0 and S > 0. Mirror (**bear flattener**): big move with L > 0 and S < 0.
- **Knowable when.** Yields are end-of-day values for date t: FRED DGS is about 15:30 NY, Bundesbank and BoE are
  end-of-day, MoF is the Tokyo close. The outcome starts at the **noon New York H.10 fix on the next FX business day
  after t** and ends at the noon fix 5 FX rows later. Yields dated t are all published before noon NY on t+1.
- **The outcome.** Domestic-currency strength against the USD, log change from the fix on t+1 to t+1+5, divided by
  (trailing 60-day SD of daily log changes, ending at the fix on t) × √5. Signs: EURUSD, GBPUSD, AUDUSD as quoted;
  USDJPY and USDCAD inverted. **US:** the domestic currency is the USD, measured against an equal-weight basket of
  JPY, GBP and CAD (positive = USD stronger). CHF was considered and left out to match the five markets'
  currencies; AUD is excluded pre-1990 because it was pegged until December 1983.
- **Instruments.** Six markets, each reported separately: US(1976-89), DE, GB, JP, CA, AU.
- **The control.** The same market's outcome on all non-setup days in its window (the market's own drift). The
  effect = setup mean − control mean, per market. The pooled effect = mean over all setups of (outcome − own market's
  control mean).
- **De-clustering.** In each market, a setup day within 5 rows after the previous kept setup is dropped (outcome
  windows do not overlap within a market).
- **Uncertainty.** Stationary block bootstrap on dates (mean block 20), all markets resampled together, so
  cross-market correlation on the same dates is kept. B = 5,000, seed 20261207. Percentile 95% interval.
- **Sample split for the stability gate.** The pooled sample split at the median setup date.

## 4. Hypotheses, expectation first

| # | Question | Pre-registered expectation |
|---|---|---|
| a | Pooled: is the currency weaker than its own drift over the 5 days after a bull steepener? | **Yes**, about −0.10 to −0.15σ√5 |
| b | Per market, the sign of (a) | negative in at least 4 of 6 |
| c | The 2y-only control: does the effect survive after removing what Δ2 alone predicts? (per market OLS of outcome on Δ2/SD(Δ2), fitted on all non-setup days of that market) | smaller, same sign (descriptive) |
| — | **THE GATE**: (a) pooled 95% CI below 0 **and** point estimate ≤ −0.05, **and** both halves of the pooled split negative, **and** (b) holds | |
| — | **THE MIRROR** (descriptive, not gated): bear flattener → currency stronger than drift | positive |

## 5. Power — what this design can and cannot find

Control SD = SD of the outcome over all days in each market's window. Setup counts are after de-clustering. MDE =
2.8 × SD / √n (80% power, two-sided α 0.05). The design effect is about 1 within a market (windows don't overlap).
Across markets, same-date setups correlate; the block bootstrap carries that, and the planning MDE is inflated by
√1.2.

| Cell | Planned n | Outcome SD (control) | Design effect | **MDE** | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| Pooled (a) | ~520 (US 76, DE 118, GB 143, JP ≥48, CA 105, AU 31) | ~1.04 | ~1.2 | **~0.14** | CI < 0 and ≤ −0.05 | POWERED for the effect seen in the exploration (0.12–0.17), **not** for anything below ~0.14 |
| US 1976-89 | 76 | 0.87 | 1 | 0.28 | descriptive | UNDERPOWERED alone |
| DE / GB / CA | 118 / 143 / 105 | ~1.06 | 1 | 0.27 / 0.25 / 0.29 | descriptive | UNDERPOWERED alone |
| JP / AU | ≥48 / 31 | ~1.07 | 1 | ≥0.43 / 0.53 | descriptive | UNDERPOWERED alone |

A pooled result between −0.14 and 0 with a CI touching 0 is `UNDERPOWERED`, not `NULL`. It is `NULL` only if the CI
excludes effects of −0.14 or larger in magnitude (i.e. the CI lies inside (−0.14, +∞) with the point estimate ≥ 0).

## 6. Multiplicity

- **One scored cell:** the pooled bull-steepener effect (a), with a conjunctive gate (halves and ≥4/6 markets). No
  further correction is needed.
- **Disaggregation cells** (six markets, the mirror, the 2y-controlled version): reported with BH at q = 0.10 and their
  chance baseline. Any of them is a candidate only, never a result.
- **Promotion bar:** |t| ≥ 3 on the pooled cell before it can size or gate anything live. A pass at |t| between 2 and
  3 goes on the ledger as research-only.

## 7. What this does NOT test

- Tradability: no costs, noon fixes, not executable prices. A pass is a description of drift, not a trade.
- Cause: it doesn't separate "cuts priced" from risk-off episodes in which curves bull-steepen and the dollar rallies
  as a haven. The US cell has the opposite haven sign, which is why it is reported separately.
- Other horizons or k values. Only k = 5 rows and h = 5 rows are scored. The exploration's other cells stay
  exploratory.
- Whether "trigonometry" in Garin's sense works. This tests one regime from one reading of his remark.

## 8. What each verdict changes

- **Pass (VALIDATED)** → a ledger entry. The swing bias may show "bull steepener this week" as a context line next to
  the 2y-gap shadow trigger. It doesn't trade until |t| ≥ 3 or a forward record holds.
- **Null** → a ledger entry, and the desk stops reading curve shape (steepener vs flattener) as an FX direction cue
  at a week. Garin's "trig on yields" gets the answer that its one surviving cell didn't replicate.
- **Underpowered** → noted with the MDE. The next step is more markets (CH, SE, NO, NZ curves) or the lockbox after its
  evaluation, not a re-cut of these.

---

## Amendments

(none)

## RESULTS — run <date>

*Written to `analysis/output/bull-steepener-fx/RESULTS.md`.*

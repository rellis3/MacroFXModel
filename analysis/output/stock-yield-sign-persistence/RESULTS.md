# stock-yield-sign-persistence: results

Run 2026-12-14. Prereg `forge/STOCK_YIELD_SIGN_PERSISTENCE_PREREG.md` (committed 7ca86e131 before the script existed).
Data: FRED keyless latest vintage (DGS2, NASDAQCOM, SP500) downloaded 2026-12-13, last common day 2026-12-10;
events from `data/calendar/ff_calendar_2007_2025.csv` (last event in it 2025-03-19). Seed 20261214, B = 2000. Numbers: `results.json`.

## Verdicts
- **H1 persistence: CONTEXT.** The sign does carry over, a little: statistically above chance, below the pre-set practical bar (+0.10).
- **H2 event-day direction: VALIDATED** as registered, with a control that limits what it means (below).

## H1: does the 20-day sign carry into the next 20 days?
| | Nasdaq 2000-2026 (primary) | S&P 2016-2026 (mirror) |
|---|---|---|
| block pairs | 335 | 123 |
| share of blocks positive | 72% | 60% |
| same sign next block | 66.0% | 69.1% |
| chance (from the shares) | 59.6% | 51.7% |
| **excess** | **+0.063** [+0.005, +0.115] | +0.174 [+0.057, +0.256] |
| shuffled-order null, 95th pct | +0.034 (real is above) | +0.066 (real is above) |
| corr of one block's value with the next | 0.31 | 0.50 |
| after a block ≥ +0.5: next block positive | 87% (71 cases) | 84% (19 cases) |

Gate: excess ≥ +0.10 with CI above 0 and above the shuffled null. Nasdaq clears the CI and the null but not the +0.10
size → gate **fails**. Mirror (S&P same sign, CI low > −0.05) passes. The prereg's verdict rule had a gap (CI above 0 but
size below the bar was not named); by the protocol's table that is "statistical but not economic" = CONTEXT. See the dated amendment.

Plain reading: the coupling is sticky, but mostly because it is positive most of the time (72% of Nasdaq months since 2000).
Knowing this month's sign adds about 6 points over that base rate. Her case (a block at +0.5 or more) was followed by a
positive block 87% of the time, against 72% for any block: descriptive, from 71 cases, not a scored question.

## H2: on CPI / Fed days, does (20-day sign going in) × (the day's 2y move) call the index's direction?
| | Nasdaq 2007-2025 | S&P 2018-2025 |
|---|---|---|
| event days | 298 (178 CPI, 120 Fed) | 121 |
| hit rate, 20-day sign | **61.1%** [55.7, 66.4] | 65.3% [56.2, 73.6] |
| hit rate, 252-day sign (slow rule) | 53.7% | 57.0% |
| **20-day minus slow** | **+7.4 pts** [+2.3, +12.4] | +8.3 [−1.7, +18.2] |
| CPI days / Fed days, 20-day | 64.6% / 55.8% | 69.4% / 59.2% |

Gate (hit rate CI above 50% and beats the slow rule with CI above 0): **passes** on Nasdaq; the S&P replicate points the same
way with a wider interval.

**Control (added after the results, describes only):** the same rule on all *non*-event days in 2007-2025 hits 58.6% (Nasdaq,
3,341 days) with the 20-day sign and 59.7% with the 252-day sign; S&P 57.0% / 57.2%. So:
- the 61% on event days is not special: stocks take the day's 2y move the recent way on most days;
- what is specific to CPI and Fed days is that the **slow** sign does worse there (54% vs 60% on ordinary days), so the
  recent 20-day coupling is the better guide on those days.

What it is not: a trade. The rule needs the day's 2y move, which is known only at the close. It says how stocks have tended
to take a rates surprise given the coupling going in, so it is context for the day card on CPI and Fed days.

## Bug audit
- Lookahead: the 20-day and 252-day correlations end the day before the event (`shift(1)`); blocks don't overlap.
- Alignment: index and DGS2 are joined on dates before differencing, so no change spans a day missing in one series.
- Event dates: CPI rows carry 00:00 local time; date part checked against the actual release dates (2025-02-12, 2025-03-12; 2007-01-18). Fed rows 21:30/22:30 +03:30 = 14:00 ET the same date.
- Controls: shuffled-order null for H1 (mean −0.002, as it should be); slow-sign rule and non-event days for H2.
- Not checked: point-in-time vintages (DGS2 revisions are negligible; the indices aren't revised).

## What changes
- H1 CONTEXT → per prereg §8 the "growth-led / inflation-led" label is **not** built as a regime. It may be shown as a
  description with its base rate ("positive 72% of months; the sign repeats 66% of the time vs 60% by chance").
- H2 VALIDATED → the day card may say on CPI/Fed days, as context at its hit rate (61%), which way stocks have tended to take the
  2y move given the coupling going in. The forward record: score every CPI and Fed day from 2026-12-14; the calendar on file ends
  2025-03, so 2025-04 → 2026-12 is a further out-of-sample check once those dates are loaded.

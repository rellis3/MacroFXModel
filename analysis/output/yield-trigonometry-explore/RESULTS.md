# yield-trigonometry-explore: results

**Exploratory, not pre-registered.** Run 2026-12-07. Seed 20261207. Script: `scripts/yield-trigonometry-explore/explore.py`.
Numbers: `results.json`. Question source: Garin (VIP Discord), "layer 1 is nearly all trigonometry on yields";
cards Q1-Q4 in `.claude/skills/research-director/agendas/yield-trigonometry.md`.

The data:
- **Yields:** FRED DGS2 and DGS10, daily close.
- **FX:** H.10 noon New York fixes for six USD pairs (EUR, JPY, GBP, AUD, CAD, CHF), read as USD strength.
- **Window:** 1990-01-02 to 2026-08-21. The lockbox was not touched. All FRED series are latest vintage. Treasury
  yields are not revised, so this costs little here.

## Verdict in one line

Nothing here amounts to a usable "trigonometry" edge on US yields. There are no stable cycles, a fitted sine
forecasts worse than "no change", and calendar harmonics explain nothing. The angle of a curve move adds nothing that
clears a shuffle placebo. The one lead worth a pre-registration is the **bull steepener → weaker USD** cell.

## Q1. Curve-move angle (level/slope regime) vs the next USD move, beyond the 2y change alone

**Construction:**
- Level = (Δ2y + Δ10y)/2 and slope = Δ10y − Δ2y over k = 1 or 5 days. The angle atan2(slope, level) puts each move in
  one of four regimes: bear steepener, bear flattener, bull steepener, bull flattener.
- The test uses only big moves: radius above its trailing 252-day 80th percentile, about 1,600 days.
- The outcome is a six-pair USD basket from the noon fix on t+1 to t+1+h, in units of trailing σ·√h.
- The control is what the 2y change alone predicts (expanding OLS, refit yearly). The cell value is the residual after
  that control.
- The placebo shuffles the regime labels within each year (500 times).

| k / h | max cell residual | placebo p95 | placebo p |
|---|---|---|---|
| 1d / 1, 5, 10, 20 | 0.036 / 0.091 / 0.102 / 0.088 | 0.086 / 0.113 / 0.127 / 0.135 | 0.70 / 0.26 / 0.31 / 0.65 |
| 5d / 1, 5, 10, 20 | 0.039 / 0.118 / 0.081 / 0.076 | 0.081 / 0.128 / 0.129 / 0.140 | 0.55 / **0.086** / 0.55 / 0.80 |

- **No horizon beats the placebo.** The closest is 5-day moves at 5 days (p 0.086), before any correction for the 8
  cells looked at.
- **Most "effects" flip between halves** (1990-2008 vs 2008-2026). Example: bear steepener at 10 days is −0.08 then
  +0.14 (k1); bear flattener is −0.14 then +0.32 (k5).
- **The one consistent cell is the bull steepener.** On 5-day moves (front end falling faster than the long end, i.e.
  the market pricing cuts), the USD basket over the next 5 days is −0.17σ raw and −0.12σ after the 2y control, about
  −0.12 in both halves. It is negative at every horizon at k5 h5 and k1 h5/h10/h20. The interval still includes 0
  ([−0.24, +0.04]), and the cell sits within the shuffle spread. It fits a mechanism: cuts are being priced and the
  dollar keeps falling. It's a lead, not a result.

## Q2. Do yield changes contain cycles beyond red noise?

**Method:** Welch periodogram of daily Δ2y, Δ10y and Δslope, for periods of 2.5 to 260 days. The null is 300 AR(1)
surrogates with bootstrapped residuals. The statistic is the maximum across bins (global p). Run on the full window and
on both halves.

- **Full-sample peaks are at short periods only:** about 4.5 days (2y), 6.9 days (10y) and about 19 days (slope, near
  the monthly data calendar). Global p is 0.02 to 0.04.
- **None is stable across halves.** 2y: p 0.41 in the first half, 0.04 in the second. 10y: 0.05 / 0.29. Slope: 0.21 / 0.08.
- **The surrogates keep the autocorrelation but not volatility clustering.** Real rates have clustering, so the real
  periodogram scatters more than the null, and these p-values are optimistic.
- **The long "market cycles" (months to a year) do not appear at all** once the red-noise null is used. A 171-day bin
  ranked second in the full 2y sample, did not clear the null and is absent in both halves.

## Q3. Causal walk-forward sine forecast of the 2y yield

**Method:**
- Every 5th day, fit a sine to the trailing 504 daily changes, choosing the period from {5, 10, 21, 32, 42, 63, 126,
  252} on the window itself.
- Forecast the 2y change over the next h days.
- Compare with a random walk (zero change) and with AR(1).

| h | forecasts | OOS R² sine vs random walk | OOS R² AR(1) vs random walk |
|---|---|---|---|
| 5 days | 1,729 | **−4.5%** | −0.15% |
| 20 days | 1,726 | **−10.9%** | −0.12% |

The fitted sine is worse than assuming no change, and the gap grows with horizon. This is the parameter-freedom trap:
the sine fits the past window and has no forecasting power.

## Q4. Calendar harmonics vs event dummies

**Method:** sin/cos of day-of-month, day-of-year (2 harmonics each) and day-of-week, against dummies for month-end and
the first Friday (payrolls). Fit 1990-2015, scored 2016 to 2026-08-21 (2,650 days).

| | events only | harmonics only | both |
|---|---|---|---|
| Δ2y OOS R² | 0.04% | 0.08% | 0.03% |
| Δ10y OOS R² | 0.25% | 0.07% | 0.08% |

Effectively zero. The little there is sits on the event days (payrolls for the 10y), not on smooth calendar cycles.

## What this means for Garin's claim

- If his "trigonometry on yields" means **cycles or sine fits**, the data says no: there are no stable cycles in US
  yield changes, and sine forecasts lose to "no change".
- If it means **the angle of a curve move**, that carries no clear information beyond the 2y change. The bull
  steepener → weaker USD cell is the only thing worth a pre-registration (fresh window, or the lockbox after its
  evaluation).
- If his layer 1 is a **regime filter** (which kind of rates day it is) rather than a forecast, it can still be useful
  as description. It would be wrong only as a timing or direction signal.

## Caveats

- **Exploratory and not pre-registered.** Several cells were looked at, and nothing here can be banked as validated.
- **FX is the noon New York fix,** not 17:00 NY, and there are no costs (no trades are proposed).
- **The 2y control is a linear OLS refitted yearly**, which is causal. Regime cells overlap at h > 1; the 20-day block
  bootstrap covers that.
- **US curve only.** Other countries' curves and the 2y gap per pair are not tested here.

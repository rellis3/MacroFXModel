# pa-bias-portfolio: does the institutional trend strategy make money on our data?

*Exploratory, not pre-registered. Positive control for the bias system (owner 2026-12-08: "people and institutions
trade this for years and it works", so why do our bias tests keep coming back null?).*

Scripts: `scripts/pa-bias-portfolio/tsmom.py` (our 56 markets, 2017-03 to 2026-12), `long_history.py` (FRED, 1973-2026).
Rules are the published ones, nothing fitted: sign of the 12-month return (Moskowitz, Ooi, Pedersen 2012), also the
1/3/12-month blend (Hurst, Ooi, Pedersen 2017); each market sized to 10% a year by its ex-ante EWMA sigma; decided at
day t, earns day t+1; 1 bp of notional per unit of turnover; the book is equal risk across markets.

## 1. Our data, 2017-2026 (56 markets: 34 from M1 at London midnight + 22 OANDA daily CFDs)

| strategy | whole book Sharpe (net) | bonds | energy | FX (30) | indices | metals |
|---|---|---|---|---|---|---|
| 12-month trend | **+0.10** (t 0.3) | +0.38 | +0.12 | -0.13 | +0.11 | +0.24 |
| 1/3/12-month blend | -0.24 | +0.21 | +0.24 | -0.42 | -0.10 | +0.02 |
| 20-day trend | -0.27 | -0.08 | +0.53 | -0.30 | -0.28 | -0.03 |
| 60-day trend | -0.25 | +0.27 | -0.15 | -0.40 | -0.15 | +0.14 |
| 1-day reversal | -0.61 | -0.97 | -0.14 | -0.60 | -0.13 | +0.34 |
| always long | +0.31 | -0.35 | +0.12 | +0.08 | **+0.46** | **+0.50** |

12-month trend made +2.4% a year, nearly all of it in 2022 (+16.8%; bonds +57%). FX trend lost money in every variant.

## 2. Fifty years, FRED (USD vs JPY, GBP, CAD, AUD, CHF, EUR from 1999; US 10y and 2y Treasuries)

| period | trend book Sharpe | a year | FX | bonds | years + | t |
|---|---|---|---|---|---|---|
| 1973-1985 | 1.55 | 23.9% | 0.95 | 1.89 | 11/13 | 5.6 |
| 1986-1995 | 1.77 | 22.8% | 0.56 | 2.47 | 10/10 | 5.6 |
| 1996-2005 | 1.39 | 20.9% | 0.71 | 1.76 | 8/10 | 4.4 |
| 2006-2015 | 0.51 | 7.5% | 0.23 | 0.72 | 6/10 | 1.6 |
| **2016-2026** | **0.13** | 2.0% | **-0.23** | 0.72 | 4/11 | 0.4 |
| 1973-2026 | 1.07 | 15.7% | 0.48 | 1.50 | 39/54 | 7.8 |

Rolling 10-year windows: Sharpe above 0 in 97% of them, but t above 2 in only 68%.
(Caveats: FX is spot only, without carry; the bond proxy carries the 1981-2020 bond bull market, so treat the bond
figures as an upper bound.)

## What this says

1. **Two independent sources agree on this decade.** The textbook trend book scores Sharpe 0.10 on our OANDA data and
   0.13 on FRED for 2016-2026. Our nulls are not a broken pipeline; the method finds the edge where it exists
   (t 5-6 in the 1970s-90s).
2. **The institutional edge is real but has shrunk to a whisper on these markets this decade, and FX trend has turned
   negative.** That matches the industry's experience: trend funds lived through 2016-2021 on a few good years and 2022.
3. **A 10-year test can't confirm a Sharpe-0.5 strategy.** Even over 50 years, where the overall t is 7.8, a third of
   10-year windows would fail a t > 2 bar. Funds hold trend because of a century of evidence, not one decade. So a null on
   2016-2026 means "not proven in this window", not "does not work". The owner's graded-weight rule (a null is not dead) is
   the right reading.
4. **What earned in this decade:** long indices (+0.46) and long metals (+0.50), bond trend in 2022, energy short-term
   trend (+0.53). Short-horizon direction on single FX pairs earned nothing.

## Consequences for the bias model (pa-bias-model)

- Score as a **book** (vol-scaled, diversified, net), as well as per call. A small per-call edge across many markets is
  what institutions actually trade.
- **Use long history** for anything FRED can carry (FX, rates): learn and check on 1973-2015, use 2016-2026 as the
  "has it decayed" test.
- Report **how likely** the edge is (P(Sharpe > 0), with its CI) beside the verdict word, so a small real edge gets
  graded weight instead of a flat null.
- For FX, the direction call needs inputs other than the pair's own trend (cross-sectional currency strength, rates).
  Trend on its own has failed this decade.

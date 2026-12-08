# gold-night-range-breakout: does a stop-entry breakout of gold's 21:00-04:00 (GMT+3) range, held to 17:00, earn net R?

**Pre-registered 2026-12-08, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `gold-night-range-breakout` (main gate); components and variants reported under the same id |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `gold-night-range-breakout` |
| Data | Gold (XAU/USD) OANDA M1 bid/ask: `data/m1_bidask/gold_m1.parquet` (2016-10-23 → 2026-10-20) spliced with `data/m1_forward/gold_m1.parquet` from its first bar (2026-08-20) to 2026-12-03. No lockbox cut: owner rule "analysis shows all data" (2026-12) |
| Seed | `20261208` |
| Uncertainty | stationary block bootstrap over trading days, mean block 20 days, B = 2000 |
| Scripts / outputs | `scripts/gold-night-range-breakout/` → `analysis/output/gold-night-range-breakout/` |
| Harness | own Python script (minute-path stop fills on bid/ask, not covered by runStudy/study.mjs) |

Misc family (retail playbook from a video). Method lessons applied: #1 positive control (GBM known-zero and planted-trend
cases, below); #4 edge source named (§1).

## 1. Claim

Source: a trader's YouTube explanation of a TradingView strategy, pasted by the owner on 2026-12-08. The trader is not C.OG.
For gold on 15-minute bars, with the chart clock fixed at GMT+3, the rule is:
- Range = the high and low from 21:00 to 04:00.
- After 04:00, a buy stop goes at the range high and a sell stop at the range low.
- Stop loss = 0.5% of the entry price. No target: the trade closes at 17:00.

The video claims +207.6% over 6 years with no compounding, a 43.4% win rate and a 25% maximum drawdown. At 1% risk per
trade that is roughly +0.14R per trade.

Edge source, as claimed: forecasting skill. A break of the overnight range is taken to call the London/NY-morning
direction. The other side would be range faders and liquidity at the overnight extremes. A risk premium is also
possible: in 2024-26 the long side is exposed to gold's drift.

## 2. Why this is not already settled

- `asia-day-bias` (BANKED): Asia direction does not lean the day. All series NULL; gold +0.038 was UNDERPOWERED. That is a
  close-to-close direction read, not a stop entry at the range extremes.
- `range-edge-limit-fade` (BANKED NULL): fading the Asia range edges with limits loses net. This study is the mirror
  trade: following the break with stops.
- `daily-open-fib-retest` (misc, NULL): a different playbook. It shares the gold M1 bid/ask fill method.

No study has tested a stop-entry breakout of the overnight range held to a fixed time.

## 3. Definitions

- **Clock (primary, V0):** fixed UTC+3, as the trader's script sets it. The range runs from 18:00 UTC on day D-1 to
  01:00 UTC on day D. Orders are live from 01:00 UTC. Exit is at the open of the first bar at or after 14:00 UTC.
  Days D are Monday to Friday. Monday's range is whatever bars exist after the Sunday reopen.
- **Range:** max of mid high and min of mid low over the range bars. A day is skipped, and counted, if the range has
  fewer than 180 bars or the trading window has fewer than 300 bars.
- **Trigger:** the chart (mid) high reaches the level H, or the mid low reaches L.
- **Entry fill:** a long fills on the ask at max(H + half-spread of that bar, ask open if the bar opened above H). A
  short fills on the bid, mirrored.
- **Stop loss:** a long is stopped at entry × (1 − 0.005) and a short at entry × (1 + 0.005). A long is stopped when the
  bid low reaches the stop and fills at min(stop, bid open). A short is stopped on the ask high and fills at
  max(stop, ask open).
- **Exit:** a long closes at the bid open of the exit bar and a short at the ask open. If nothing triggers before the
  exit bar, there is no trade that day.
- **R** = signed P&L ÷ (0.005 × entry).
- **One trade per day (V0):** the first level touched wins, and the other order is cancelled (OCO). If both levels
  are touched in the same minute bar, both outcomes are computed and the worse one is counted (honest bound).
- **Fill bounds (headline = honest):**
  - Honest: the stop loss is checked inside the trigger bar (bid low or ask high of that minute).
  - Optimistic: the stop is checked from the next bar.
- **Variants, each reported, none promoted:**
  - V1: both orders stay live. Each side fills at most once, and the day's R is the sum.
  - V2: broker clock, where broker time = New York time + 7h (GMT+2 winter / GMT+3 summer). Range 21:00-04:00 broker,
    exit 17:00 broker.
  - V3: stop 0.4%.
  - V4: stop 1.0% (the script's default).

  "Price already outside the range when orders go live" cannot happen except on a gap. The range runs up to the bar
  before the orders go live, and a gap is handled by the open fill above.
- **Placebo levels:** for each day, 200 boxes of the same width W, shifted by δ drawn uniformly from [−W/2, +W/2] and
  kept only if the price at the orders-live bar is inside the shifted box. The full V0 rule runs on each box. The real
  mean is compared with the distribution of 200 placebo means.
- **Drift baseline:** long at the ask open at 01:00 UTC, the same 0.5% stop, out at 14:00 UTC, every day, in R. The short
  version too.

## 4. Hypotheses, THE GATE and THE MIRROR

- **THE GATE (V0, honest fills, net of the spread)** passes only if all four hold:
  - Mean R per trade > 0, with the block-bootstrap 95% CI excluding 0.
  - The real mean is above the 95th percentile of the 200 placebo means.
  - Both halves have a mean > 0: 2016-10 to 2020-12, and 2021-01 to 2026-12.
  - The short-side mean is ≥ 0.

  If all four hold → VALIDATED. If the CI includes 0 while the MDE ≤ 0.14R → NULL. If the MDE > 0.14R → UNDERPOWERED.
  If the CI excludes 0 but the placebo or the halves fail → CONTEXT, and the result is described as drift or regime.
- **THE MIRROR:** the same rule on the shifted placebo boxes, reported long and short separately against the drift
  baseline. If the placebo matches the real result, the range edges carry no information.
- **Positive control:** the pipeline runs on GBM minute paths at gold's per-day σ with zero spread. It must return a
  mean R within ±0.03 of 0. On the same paths with a planted drift (random sign each day, |μ| = 0.3σ_day over the
  window), it must return a clearly positive mean. If either check fails, the main result is not read.

## 5. Power

There are about 2,500 eligible days and V0 trades on most of them. With an SD of R around 1.0 and a block-inflated SE of
about 0.025, the MDE (80% power, two-sided 5%) is about 0.07R. The claimed effect is about +0.14R. Powered. The short
side alone (n ≈ 1,200) has an MDE of about 0.10R. The MDE is recomputed from the realised SD and reported.

## 6. Multiplicity

There is one gate: V0, honest bound. V1-V4, the optimistic bound, the per-year and per-side splits, and the components
are descriptive and cannot pass the strategy. Components get Benjamini-Hochberg at q = 0.10 across all component cells.

## 7. Components (null decomposition, pre-registered)

1. **Break → close beyond the level:** P(the 14:00 price is beyond the triggered level), real vs placebo.
2. **Stop survival:** P(not stopped by 14:00), real vs placebo.
3. **Gross mid R** (no spread), real vs placebo, to separate edge from cost.

A component is a reusable candidate only if it beats the placebo in both halves after BH.

## 8. What it does NOT test

- The FTMO pass rates or compounding claims. Those follow from R and its drawdowns.
- Tick-level fills.
- Other instruments.
- Other range windows. The trader chose this window by searching hours. We test only his window, plus the clock variant.

## 9. What each verdict changes

- **VALIDATED** → a forward-record card on the research board, then a prop-challenge simulation on R.
- **NULL or CONTEXT** → the card goes to Done, and the misc index records any component.
- **Drift-only** → the card says "a long gold bias in disguise".

## Amendments

### A1 — 2026-12-08 — PRE-RESULTS
Minimum range bars lowered from 180 to 100. Gold reopens Sunday 23:00 UTC in winter, so a winter Monday's 18:00-01:00 UTC range holds ~120 bars and 180 would drop every winter Monday, which the trader's rule trades. No outcome had been computed.

## RESULTS

2026-12-08: **NULL**. V0 honest -0.022R [-0.067, +0.023], n 2,558, MDE 0.064; placebo 23rd percentile; halves -0.078 / +0.017; short -0.088. See `analysis/output/gold-night-range-breakout/RESULTS.md`.

# day-bias-replay: the 1-day bias engine replayed (exploratory, not pre-registered)

Owner 2026-12-07: a 1-day bias engine with a direction for every market. Script: `scripts/day-bias-replay/` (build_daily.py, replay.py; every rule fixed before the first run, stated in replay.py). Live engine: `js/core/dayBias.js` with `js/core/dayBiasWeights.json` from this run; live-vs-replay parity on 2026-12-02: max score difference 0.009 over 34 markets.

Data: London-midnight daily bars from the research M1 cache (OANDA mid), 34 markets (28 FX less NZDCHF, 6 indices, gold), 2016-01 to 2026-12-03. FRED DGS2, VIXCLS, T10YIE, DFII10 (latest vintage; HY OAS left out: FRED serves only 3 years).
Fit 2016-2021 (weights = correlation with the next-day move, half own market, half class pool). Scored 2022-01-03 to 2026-12-02. Cost 0.03 sigma a round trip. 10-day block bootstrap.

## Result

Thin. Out of sample the call is right about half the time; the strong bucket is the best at 50.3%; the fit years read 51.8% in sample, so most of the fitted edge did not carry forward. Gross is about zero, net of cost negative.

| Group | Calls | Hit | Gross sigma | Net sigma [95%] |
|---|---|---|---|---|
| All | 43509 | 49.7% | -0.0038 | -0.0338 [-0.0552, -0.0127] |
| weak | 18605 | 49.2% | -0.0151 | -0.0451 [-0.0594, -0.0237] |
| medium | 13033 | 49.9% | 0.0066 | -0.0234 [-0.0624, -0.0048] |
| strong | 11871 | 50.3% | 0.0027 | -0.0273 [-0.0431, 0.0386] |
| FX | 34635 | 49.5% | -0.0067 | -0.0367 [-0.0586, -0.0155] |
| IDX | 7604 | 50.7% | 0.0081 | -0.0219 [-0.0704, 0.027] |
| METAL | 1270 | 50.2% | 0.0049 | -0.0251 [-0.0894, 0.0386] |
| 2022 | 8821 | 49.4% | -0.0113 | -0.0413 [-0.0955, 0.0079] |
| 2023 | 8817 | 49.4% | -0.0104 | -0.0404 [-0.0829, -0.0037] |
| 2024 | 8874 | 49.1% | -0.0131 | -0.0431 [-0.086, 0.0011] |
| 2025 | 8850 | 49.8% | -0.0064 | -0.0364 [-0.0802, 0.0075] |
| 2026 | 8147 | 50.9% | 0.0246 | -0.0054 [-0.05, 0.0407] |
| placebo (random side) | 43509 | 49.9% | -0.0008 | -0.0308 [-0.0421, -0.0203] |

In sample (fit years): hit 51.7%, gross 0.0491 sigma.

## Weight (graded)

Faint. Indices and gold read 50.7% and 50.2%; FX 49.5%. 2026 is the best year (50.9%, gross +0.025). Shown live with these replay rates as its probability, graded every day from the stamped midnight price, so the forward record builds about 40 calls a day.

## 2. The 07:00 London bias, traded to 16:30 and 21:00 (owner 2026-12-07: "how can daily and London end bias be traded")

Scripts: `build_session.py` (M1 to 07:00 / 16:30 / 21:00 per market and day), `session_replay.py` (14 inputs at 07:00 incl. the Asia
session, fit 2016-21, scored 2022 to 2026-12-03, stop 0.5 and 1 sigma, worst-case stop: entry bar counts), `max_inputs.py`,
`continuation_stack.py`, `continuation_regime.py`. Max = his 07:00-07:59 Signal Copier signals on markets we hold (KV signal_copier_signals).

- **Asia does not call the London day on its own.** Asia move: 50.2% (to 16:30) / 49.8% (to 21:00); where 07:00 sits in the Asia range
  49.8% / 50.7%; the dollar's Asia move 49.6% / 50.1%; 43,300 calls each, 2022-26. The test sees a 1-point edge, so the data argues
  against Asia as a direction signal by itself.
- **The 14-input 07:00 engine:** 50.2% / 50.5% out of sample (strong 50.9% / 51.1%; in sample 52.0% / 51.6%); R after cost slightly
  negative at both stops.
- **Max, same rule, same days (105 calls, 2026-10-09 to 12-03):** 67.6% right; +0.20R to 16:30 and +0.27R to 21:00 at a 1-sigma stop
  (CI above 0). Ours on those days 54.3% / 50.5%; we agree with him about half the time; when we agree his hit is 72% / 67%.
- **What Max's side lines up with:** yesterday's London leg 73%, the overnight leg 73%, the 5-day trend 70%: continuation. He is 68%
  short and 69% long USD on USD pairs in this window.
- **A continuation stack** (yesterday's London leg, overnight and 5-day all agree; 30% of market-days): 55.8% / 55.1% in Max's window,
  but 48.6% / 49.7% over 2022-26 and 49.9% / 50.0% over 2016-21. A switch on the stack's own trailing 10/20-day result did not help
  (ON 47.6-48.8% in 2022-26).
- **Reading:** Max's two months coincide with a run where continuation paid; the public price, dollar and rates inputs at 07:00 do
  not hold his edge over 10 years. What is left to model is his selection (which 3-4 markets, which days, when he stands aside),
  which needs more of his history than the two months the copier holds.

## 3. Our own 07:00 engine: calendar flows and the London open (2026-12-07, exploratory)

Owner: "I don't want to build a system from Max, I wanted my own system." Two more families were tested on the same 34 markets, using the same trade
rule (07:00 or later entry, stop at 0.5 or 1 sigma worst case, exit at 16:30 or 21:00, cost 0.03 sigma). Each was fitted or side-chosen on
2016-2021 and scored from 2022 to 2026-12-03.

**Calendar flows (`flow_replay.py`).** Inputs: each market's own drift, day of week, month end, the month-end equity rebalance (US500 vs DE40/UK100
month to date), turn of the month, the 10th business day, FOMC day, the day before FOMC and payroll Friday. Pooled in dollar terms for the USD pairs.
- Combined: 50.3% (to 16:30) and 50.3% (to 21:00) on 43,300 calls, -0.01R. The walk-forward from 2019 gave 50.3% and 50.7%.
- No single effect cleared cost. The month-end rebalance sign reversed out of sample (48.3% and 47.2%, -0.08 to -0.09R), the known decay of
  that trade once it was crowded. FOMC day was 53.1% on 1,325 calls, with a CI spanning zero.

**The London open (`build_open.py`, `open_replay.py`).** Five rules, each set to follow or fade on 2016-21:
- follow 07:00 to 08:00, then enter at 08:00;
- follow 07:00 to 09:00, then enter at 09:00;
- fade 07:00 to 14:30, then enter at 14:30;
- trade the break of the Asia range, armed at 07:00;
- trade the break of the 07:00-07:59 range, armed at 08:00.
- Every rule scored 50.1-50.7% out of sample, with a gross move of +0.00 to +0.014 sigma.
- That is a real but tiny continuation, below the 0.03 sigma cost, so -0.02R at a 1 sigma stop.
- Gold alone is the one positive cell (Asia break to 21:00: +0.04R, CI -0.01 to +0.09, 1,069 calls). It is not significant and was picked
  among many cells.

**Reading:** across price, Asia, dollar, rates, calendar and the London open, about 40 public inputs, a 07:00 call on every market every day
sits at 50-51%. The day's direction is not in public data at 07:00. What does predict the day is its size (the vol work: QLIKE lines). An own system
has two paths. One is new information not yet tested at this horizon: options skew, positioning, order flow. The other is trading the
predictable part, the range and the levels, with direction taken from the 1-day engine at its honest hit rate.

## 4. Is the 50% a bug? Audit, then currency strength (2026-12-07, exploratory)

Owner: "how can bullish to bearish be a 50.1% thing ... there's no strength of currency. It feels like poor analysis." (`strength_replay.py`)
- **Scoring control:** a made-up input built to correlate with the London move at a known strength scores its theoretical hit rate
  (rho 0.05: 51.6% vs 51.4%; 0.1: 53.2% vs 53.1%; 0.3: 59.7% vs 59.0%). So the 50-51% means our inputs correlate under about 0.02 with
  the day's direction. Grading, signs and joins work.
- **Alignment control:** yesterday's raw London range predicts today's (mean correlation per market 0.15; shuffled 0.00). The days line up.
  Size is forecastable; direction is not.
- **Bug found and fixed in this script:** rows with no strength score had been counted as losses. That made the hit rate 45%, a false low.
  After the fix the numbers below are right.
- **Currency strength:** the 8 currencies ranked by their average move across their pairs (Asia, yesterday, 5 days, 20 days, and all four).
  Each pair trades strength(base) minus strength(quote): every pair, the strongest-vs-weakest pair only, or the top 3. Out of sample
  2022-2026 it scored 49.3-50.9%, the top pair 48.4-51.3%. The best cell is fading 20-day strength, top 3 pairs, 07:00 to 16:30:
  50.8%, +0.00R, CI -0.04 to +0.04.

## 5. EMA trend and crosses (2026-12-08, exploratory)

Owner: "what about EMA indicators and the crosses into the bias?" (`ema_replay.py`). The EMAs are calculated on London-day closes up to D-1. The rules tested:
- the fast/slow state for 8/21, 9/21, 12/26, 20/50, 50/100 and 50/200;
- a fresh cross on D-1, and the cross held for 5 days;
- price above or below the EMA 20, 50 and 200.

Each was scored on the London day and on 07:00 to 16:30 / 21:00. No fitting; follow and fade are both readable.
- **FX, 2022-26:** every state rule scored 49.6-51.0% on 38,263 calls. Crosses scored 49.1-50.5%.
- **Indices and gold:** 51-54% on the long-run states. That is their 2022-26 uptrend (mostly long calls in a rising market), not timing.
  The fresh 12/26 cross on indices reached 56.9% on 241 calls, but it is one cell picked from 63 (21 rules x 3 classes).
- **Net of cost**, every rule is -0.04 to +0.02R at a 1-sigma stop. 2016-21 reads the same: about 50%.

## 6. The desk's news read as a 07:00 input (2026-12-08, exploratory, short history)

`news_replay.py` on `GET /api/desk-news/days`: the stored tier-1/2 headlines from 16 Nov to 7 Dec 2026. There are 1,823 currency impacts in all,
each the model's -2 to +2 per currency. Tone at 07:00 = the summed impacts over the prior 24 h (T24) or since 21:00 (ON). A pair is
scored as base minus quote. Outcomes come from M1 to 3 Dec, so 14 London days.
- **T24:** 54.9% to 16:30 and to 21:00 (344 calls; 95% interval 49.7-60.2%). **ON:** 50.2% and 52.1% (317 calls).
- **Control:** the news tone agrees with the 24 h price move 55% of the time. On the same pairs and days, the price move alone scores
  56.7% / 57.3%. Where news and price disagree, news scores 48.1% / 47.4% (154 calls). So in this window the news read carried
  nothing beyond the price continuation that this autumn rewarded.
- **Days, not calls:** the per-day hit swings from 12% to 89%, because every pair carries the same dollar view, so this is about 14 independent days.
  It needs months of forward record before it can be judged.

## 7. Our own system: the 1-day bias for the side, range lines for entry, stop and target (2026-12-08, exploratory)

`build_system.py` and `system_replay.py`. Rh is the 20-day mean London range, and the lines sit at the 00:00 open +- 0.25 / 0.5 / 0.75 Rh. Five trade shapes
were simulated for both sides on M1 from 07:00, with exit at 21:00. The worst-case rules are: stop checked from the entry bar, target only from the next bar.
Cost 0.03 sigma. The side is the midnight engine's sign. The controls (mirror, always long, random) use the same fills.

| Shape (risk 0.5 Rh) | Fill rate | Bias side R | Mirror R | Random R |
|---|---|---|---|---|
| PULL: limit at the near line, target the opposite near line | 59% | -0.129 | -0.125 | -0.124 |
| PULL2: as PULL, 2:1 target | 59% | -0.132 | -0.125 | -0.128 |
| BRK: stop-entry at the near line, 2:1 | 59% | -0.046 | -0.045 | -0.045 |
| MKT: market at 07:00, 1:1 | 100% | -0.047 | -0.029 | -0.043 |
| MKT2: market at 07:00, 2:1 | 100% | -0.046 | -0.029 | -0.028 |

Out of sample, 2022 to 3 Dec 2026. Strong calls are no better (PULL strong -0.147). Gold strong is the only cell near zero
(MKT2 +0.037, 336 trades, CI -0.07 to +0.15). The bias side equals the mirror and random in every shape, so the lines do not create a direction
edge the side lacks. The limit shapes lose more under the worst-case fill rule, which is the honest bound.
From 07:00 the midnight call scores 48.3% against the mirror's 49.4%. Whatever the engine carries is spent before London opens.

## 8. The day bias as the entry, held until it flips (2026-12-08, exploratory)

Owner: "I was asking a 1 day trade to enter the trade, we may hold that trade for days and weeks if the bias stays ... if day bias flips being out
would be better." (`hold_replay.py`) Rules:
- **ALWAYS:** in every day on the sign.
- **ENTER_M / ENTER_S:** enter only on a medium-or-strong / strong call. Hold while the sign holds, go flat on a flip, re-enter only on a new qualifying call.

Fills are at the 00:00 open (MID) or the 07:00 open (AT07). Cost 0.015 sigma per side, on entry and exit only. Scored 2022 to 3 Dec 2026.
The controls (MIRROR, RANDOM, LONG) use the same trades.

| Rule (MID fill) | Trades | Hold | Win | Mean P&L (sigma) | Sigma / market / yr | Monthly Sharpe | Mirror mean | Random mean |
|---|---|---|---|---|---|---|---|---|
| ALWAYS | 16,127 | 2.7 d | 51.0% | -0.038 | -3.68 | -0.64 | -0.022 | -0.035 |
| ENTER_M | 10,734 | 3.0 d | 51.6% | -0.012 | -0.74 | -0.15 | -0.049 | -0.024 |
| **ENTER_S** | 6,215 | 3.3 d | **52.7%** | **+0.011** | **+0.42** | **+0.11** | -0.071 | -0.059 |
| ENTER_S, 07:00 fill | 6,206 | 3.3 d | 51.3% | +0.001 | +0.03 | +0.01 | -0.061 | -0.056 |

- Holding a strong entry until the flip is the first form of the engine to beat its mirror and random on the same trades. Its gross edge is
  +0.041 sigma a trade.
- It is thin, and it is late:
  - The yearly sigma per market reads -1.3, -2.3, -1.2, +0.4, +6.6 (2022 to 2026), so most of the gain is 2026.
  - FX is flat (-0.005 a trade).
  - Indices make +0.058 a trade (1,408 trades) and gold +0.062 (179 trades).
  - Entering at 07:00 instead of 00:00 gives up most of it.
- **Reading:** a lead worth keeping. Entering on strong calls and exiting on a flip suits the engine better than a daily trade, but it has not yet
  shown it holds across years.

## 9. The 1-day engine set to go with the trend (2026-12-08)

Owner: "I want to go with the trend." The fit had set the FX price and dollar weights negative, so the engine faded the move. No one had asked for that, and it was never said. `replay.py` with TREND=1 keeps the fitted sizes but fixes the signs:
- price inputs follow the market's own move;
- dollar inputs follow the dollar's move, through each market's dollar side;
- rates and risk stay as fitted.

The same out-of-sample period is used (2022 to 2 Dec 2026). Results are in `results_trend.json` and `hold_results_trend.json`.

- **Daily call:** 49.9% (the fitted version scored 49.7%). Strong calls 49.6% (was 50.3%). Net -0.035 sigma a day.
- **Held until it flips, strong entry, 00:00 fill:** 5,882 trades, win 42.5%, -0.057 sigma a trade, -2.0 sigma per market per year. The mirror
  (the fade) scored -0.003. Yearly: -0.7, -6.2, +0.2, -6.5, +3.2. Indices about flat, FX -0.078, gold -0.109.
- **Reading:** over one-to-four-day holds, following the recent move lost in 2022, 2023 and 2025. The one-day horizon slightly favours the fade,
  which is why the fit chose it. Going with the trend is the right idea at the horizon where trends persist (weeks: the Jordan-shaped ranking
  engine), not as a one-day call. The live weights are unchanged (day-bias-1) pending the owner's decision.

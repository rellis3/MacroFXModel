# vwap-return-clock: how long until price is back at the session VWAP, and does price itself pull back?

**Pre-registered 2026-12-24, before any outcome was computed on real data.** Only sign-scrambled twins (section 5) have been run.

| | |
|---|---|
| ID / ledger id | `vwap-return-clock` |
| Branch | `claude/vwap-return-clock` (prereg), then main |
| Register row | `plans/RESEARCH_REGISTER.md` → `vwap-return-clock` |
| Data | CME futures NQ, GC, 6E, 1-minute, real volume (`analysis/output/nt8/continuous/*_1m_unadj.parquet`, repaired 2026-12-24), 2014-12 → 2026-08-21. Fit ≤ 2020, test 2021 → 2026-08-21 |
| Seed | `20261224` |
| Uncertainty | date-block bootstrap, 20-session blocks, B = 2000 |
| Scripts / outputs | `scripts/vwap-return-clock/` → `analysis/output/vwap-return-clock/` |
| Harness | own script: a hit-probability forecast is not a trade or a mean difference, which is what runStudy scores |

## 1. The claim

Owner, 2026-12-24, from notebook 6.1 of cantaro86/Financial-Models-Numerical-Methods (hitting time of a mean-reverting process): Jordan's
target is the VWAP line, so how long should a return to it take, and is a return more likely than chance?

VWAP is not a fixed level. It absorbs volume, so it moves toward price. With X = price − VWAP and V the day's volume so far, a price that is
a **pure random walk** still has dX = σ dW − (dV/V) X: the gap shrinks with no reversion in price. That share has an exact formula. The claim
splits in three:

- **H1** The random walk with VWAP catching up (M1) forecasts returns better than the random walk to a frozen VWAP (M0).
- **H2** Real prices return to VWAP more often than their own scrambled twins, i.e. price itself pulls back.
- **H3** M1 is good enough to show: better than the plain historical return rate, and calibrated.

## 2. Why it is not already settled

- `level-near-miss-entry` [null] fitted a 3.5 h half-life to close − VWAP and noted that part is mechanical, without sizing it. It scored
  first passage to the vol lines, not to VWAP.
- `GOLD_VWAP_FIXED_SIGMA_FINDINGS` section 7 compares return rates with one constant-volatility series, not a twin with the same volatility by time of day.
- `rubber-band-intraday` [null]: VWAP stretch does not predict the next 2 hours' return. H2 is the touch version of that question; H1 and H3 are new.
- `vwap-return-ten-markets` (registered 2026-12-23, not run) asks the H2 question at 240 min on CFDs with tick volume, sign-flipped twins.
  This study uses futures with real volume and does not replace it.
- `fqt-vwap-fade`, `futures-exhaustion-vwap`, `line-fill-path`, `jordan-vwap-band-tp` [null / underpowered] test trades. No trade is tested here.

## 3. Definitions, fixed in advance

- **Session** London 00:00–22:00, weekdays, at least 1,100 traded minutes, one contract all day. VWAP = hlc3 × volume from 00:00.
- **Unit** σ_v = median of the previous 20 sessions' RMS(hlc3 − VWAP).
- **State** the first 1-minute close at least 1σ_v (and, separately, 2σ_v) from VWAP since VWAP was last touched, between 01:00 and 20:00.
- **Knowable when** at that close. Outcomes use later bars only, against the VWAP of the bar before.
- **Outcome** price touches the moving VWAP within 30, 60, 120, 240 minutes. A horizon that runs past 22:00 is left out (known in advance).
- **Forecasts** M0, M1: `scripts/vwap-return-clock/core.py`. Volatility: 20-session variance by minute, scaled by today's level and the last 30
  minutes, fitted on realised variance ≤ 2020. Each model has one fitted volatility scale (≤ 2020). M2 adds a pull κ and is descriptive.
- **Control** the scrambled twin: every minute keeps its size, range, volume and time of day; only its direction is redrawn. 40 twins per market,
  each put through the whole pipeline.

## 4. Hypotheses, gates, mirror

Scored per market on the test years; every gate must hold.

| | Measure | Bar | Other gates |
|---|---|---|---|
| H2 | return rate, real minus twins, four horizons pooled | ≥ +0.03 | CI > 0, Holm p < 0.05, 2021–23 and 2024–26 both > 0, and above all 40 twins |
| H3 | Brier skill of M1 over the ≤ 2020 return rate by stretch and horizon | ≥ 0.02 | CI > 0, Holm, both halves > 0, and forecast within 0.03 of observed at every horizon |

**Mirror (descriptive)** how often price reaches the point the same distance away on the far side of VWAP's direction.
**H1 is a model check, not scored.** The catch-up is arithmetic and holds on the twins too (skill 0.012–0.018), and its MDE (~0.010) is no
smaller than a sensible bar. Its skill and interval are reported; an interval below 0 on real data would mean the model is wrong for markets.

## 5. Power (twins only)

40 scrambled twins per market, whole pipeline, test years. SE = date-block bootstrap plus the twins' own error. MDE at 80% power, α = 0.05/6.

| Cell | States / test days | Twin value (mean, sd over twins) | MDE | Pass bar | |
|---|---|---|---|---|---|
| H2 NQ | ~6,330 / 1,372 | return rate 0.418, 0.007 | 0.027 | 0.03 | POWERED |
| H2 GC | ~5,570 / 1,383 | 0.320, 0.007 | 0.023 | 0.03 | POWERED |
| H2 6E | ~5,580 / 1,381 | 0.319, 0.007 | 0.023 | 0.03 | POWERED |
| H3 NQ | same | skill 0.140, 0.008 | 0.028 | 0.02 | POWERED at the size expected (0.14); a true skill of 0.02–0.03 could be missed |
| H3 GC | same | 0.104, 0.009 | 0.027 | 0.02 | the same |
| H3 6E | same | 0.075, 0.009 | 0.024 | 0.02 | the same |

M1's forecast on twins is within 0.02 of the observed rate at every horizon (NQ 20.4 / 34.2 / 50.9 / 69.4% against 20.2 / 33.3 / 49.5 / 67.5%).

On the twins the fitted κ should be 0. It comes out slightly negative because the volatility forecast is not perfect, which is why H2 is
judged against the twins and never against κ = 0.

## 6. Multiplicity

Six scored cells (H2, H3 × 3 markets), Holm at 0.05 over all six. By-year, by-stretch, κ and mirror tables are descriptive.
Two versions of the volatility input were tried, both on twins only: a constant level (κ about −1 on twins, rejected) and the one registered.

## 7. What this does NOT test

Whether fading a VWAP stretch makes money, where a stop goes, which way price goes after VWAP, or any market or session outside the list.
A high return probability is not an edge: the stop side of the trade is not scored.

## 8. What each verdict changes

- **H3 pass** the tool may show "chance of being back at VWAP within T" for that market. **Fail** no such number is shown for it.
- **H1 check holds** the tool uses the catch-up formula, and says that part of a return is VWAP moving, not price.
- **H2 pass** page may say price pulls back beyond chance. **Null** the page says the return rate is what a random walk gives.
- **Underpowered** the page makes no claim either way.

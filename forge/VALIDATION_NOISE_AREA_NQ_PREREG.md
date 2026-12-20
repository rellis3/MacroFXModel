# validation-noise-area-nq — does noise-area momentum on NQ (V3, the only prop-screen pass) survive the 11-check validation checklist?

**Pre-registered 2026-12-20, before any outcome was computed.** Read so far: the banked `noise-area-momentum`
results.json (variant Sharpes, halves, permutation percentiles) and `prop-all-systems` RESULTS.md. Those numbers are
already public in the Evidence Book; nothing in the checks below has been computed.

| | |
|---|---|
| ID / ledger id | `validation-noise-area-nq` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `validation-noise-area-nq` |
| Data | the study's own cache `analysis/output/noise-area-momentum/_cache/NQ_days_v3.npz` (NT8 1-minute NQ, cash session, 2015-12-28 → 2026-08-21, 2,675 days, 36 CFD-filled) and its trade file `trades_NQ.json` (2,281 trades). Window unchanged from the banked study: this is an audit of that result, not new data; the out-of-time step is the separate confirmation prereg |
| Seed | `20261220` (every script) |
| Uncertainty | ISO-week-clustered bootstrap of daily returns, B = 2,000 (the banked study's method); shuffles 2,000 draws |
| Scripts / outputs | `scripts/validation/` (generic `checks.py` + adapter `run_noise_area_nq.py`) → `analysis/output/validation-noise-area-nq/` |
| Harness | own Python: the checks reuse the banked engine (`scripts/noise-area-momentum/engine.py`) unchanged |
| Checklist | `.claude/skills/validation-checklist/SKILL.md` (owner request 2026-12-19/20: one checklist that every result passes through) |

## 1. The claim

The system under test is `noise-area-momentum` **V3** on NQ: current band + VWAP stop, vol-targeted (leverage
min(4, 0.02 / σ14)), lookback 14, band multiplier 1.0, cost 0.725 index points a round trip. Banked: net Sharpe 1.15,
both halves positive, 100th percentile of the within-day permutation null; it is the one system of 57 that cleared the
prop screen. The question is whether that result is sound under checks the banked study did not run.

## 2. Why it is not already settled

`noise-area-momentum` P1 tested V2 at 1x on NQ and ES (NQ passes its own cell, the pair UNDERPOWERED);
`prop-all-systems` screened V3 against a zero-edge twin. Neither ran a multiple-testing deflation over the whole
search, a parameter neighbourhood, cost doubling, a regime/side split or the trade-sequence (drawdown clustering)
check. This study runs exactly those, and is the first use of the checklist.

## 3. Definitions

- **Daily net return** r_d = V3 net daily return from `engine.run_variant` (account fraction). **Per-trade R** =
  net_bp_1x × lev_v3 / 10⁴ from `trades_NQ.json`, in trade order.
- **Trial count N** (check 11): noise-area study 7 variants × 5 instruments (ES, NQ, YM, RTY, SPY) = 35; prop screen
  57 systems (noise-area NQ among them). **N = 35 + 57 − 1 = 91** for the primary deflation; N = 7 (own variants on
  NQ only) reported beside it, not gated.

## 4. The checks and their pass marks (THE GATE)

| # | Check | Pass mark |
|---|---|---|
| 1 | Multiple testing | Deflated Sharpe probability (Bailey & López de Prado 2014; per-day SR, skew and kurtosis of r_d, null SR variance 1/(T−1) adjusted for skew/kurtosis) **≥ 0.95 at N = 91** |
| 2 | Out of time | net > 0 in ≥ 70% of calendar years with ≥ 100 days; both halves net Sharpe > 0; best year's net ≤ 50% of the total net (sum of r_d) |
| 3 | Regime and side | mean r_d > 0 in each tercile of the pre-day σ14 (the sizing input, known before the day); long trades' and short trades' mean R both > 0 |
| 4 | Costs | mean r_d at 2× cost: week-clustered 95% CI lower bound > 0 |
| 5 | Sample size | mean r_d 95% CI (week-clustered) excludes 0; ≥ 200 trades |
| 6 | Benchmark | within-day permutation null percentile ≥ 97.5 (carried from the banked study, not re-run) **and** prop screen gap to the zero-edge twin > 0 on both firms (carried) |
| 7 | Trade sequence | descriptive flag, not part of the pass (see §4a) |
| 8 | Style and mirror | family declared: **breakout / momentum**. Mirror = opposite side at the same times, net = −gross − cost (same sizing). Pass: system mean r_d CI lower > mirror mean r_d CI upper |
| 9 | Exit families | V1 (opposite band), V3 (band + VWAP), V4 (VWAP only), V5 (band only), all lookback 14 / band 1.0: pass if ≥ 3 of 4 have net Sharpe > 0 |
| 10 | Neighbourhood | V3 at lookback {10, 14, 18} × band {0.75, 1.0, 1.25}: pass if ≥ 7 of 8 neighbours have net Sharpe > 0 **and** median neighbour Sharpe ≥ 0.5 × the centre's |
| 11 | Trials counted | N declared in §3 with sources. Pass when written (it is) |

**Overall:** VALIDATED-AS-SOUND only if 1–6 and 8–11 all pass. Any fail is reported with its number. Even a full pass
says "sound in sample to 2026-08-21", not "works": the forward / out-of-time confirmation is the separate prereg already
pending owner go.

### 4a. Check 7, trade sequence (C.OG, Discord 2026-12-18: drawdowns cluster, exits from drawdown expand)

Reported, not gated; its output decides which drawdown model sizing should use.

- (a) Ljung-Box on per-trade R, lags 1–5: p-values.
- (b) Wald–Wolfowitz runs test on win/loss (R > 0) sequence: z and p; longest losing streak vs its distribution under
  2,000 shuffles of trade order (percentile).
- (c) Max drawdown depth and longest drawdown duration (days) of the compounded r_d path vs (i) 2,000 i.i.d. shuffles of
  r_d and (ii) 2,000 stationary block bootstraps (mean block 20 days). **Flag CLUSTERED** if the real max drawdown is
  above the 95th percentile of the i.i.d. shuffle; otherwise **I.I.D. ADEQUATE**.
- (d) C.OG's expansion claim: for every trade, is the account (compounded per-trade R) in a drawdown deeper than the
  median drawdown depth at its entry? Mean R of the **next 20 trades** after in-drawdown entries vs after the others;
  difference and its percentile under 2,000 shuffles of trade order. Described with its number; no rule is built from it
  here.

## 5. Power

Banked mean CI [2.5, 6.0] bp a day on 2,675 days (V2); checks 2–5 are well powered for sign. Check 7(d) is the weak one:
trades in drawdown overlap heavily (20-trade windows), so the shuffle percentile is the only read and it will be noisy.

## 6. Multiplicity

The checks are a conjunction (all must pass), so no correction across them; the search-wide multiplicity is check 1
itself.

## 7. What it does NOT test

New data after 2026-08-21; the CFD (NAS100) version; prop rules (done in `prop-all-systems`); any rule built on check 7.

## 8. What each outcome changes

- All pass → the confirmation prereg (NAS100 CFD, out of time) goes ahead as planned; the checklist's first record.
- Check 1 fails → the screen pass is consistent with selection luck from the search; confirmation becomes the only route
  and its bar should not be relaxed.
- Check 10 or 9 fails → the result is a parameter point; say so wherever the system is shown.
- Check 7 flags CLUSTERED → prop / sizing models for this system use the block bootstrap, not i.i.d. Monte Carlo.

## Amendments

(none)

## RESULTS

See `analysis/output/validation-noise-area-nq/RESULTS.md`.

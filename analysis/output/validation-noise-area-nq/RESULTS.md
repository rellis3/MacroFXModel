# validation-noise-area-nq — results

Prereg: `forge/VALIDATION_NOISE_AREA_NQ_PREREG.md` (committed in `002c0a2c7`, 2026-12-20). Run 2026-12-20, seed 20261220,
B = 2,000 (ISO-week-clustered), shuffles 2,000. Branch `main`. Ledger id: `validation-noise-area-nq`.
Script `scripts/validation/run_noise_area_nq.py` (generic checks in `scripts/validation/checks.py`). This was the first
run of the validation checklist (`.claude/skills/validation-checklist/SKILL.md`).

## Verdict: CONTEXT. 9 of 10 gated checks pass; check 1 (multiple testing) fails

Noise-area momentum V3 on NQ (2015-12-28 → 2026-08-21, 2,675 days, 2,281 trades, in sample) holds up on years, vol
regime, side, doubled costs, sample size, benchmark, mirror, exit family and parameter neighbourhood. It **fails the
search-wide deflation**. The deflated Sharpe probability is 0.916 at N = 91 trials, below the registered 0.95.
Corrected only for its own 7 variants it is 0.995. So the checklist does **not** call it sound. The edge is not
shown to be luck, but at the size of the search that found it the in-sample record can't separate it from the
best of 91 zero-edge tries at the 95% level. The out-of-time / NAS100 CFD confirmation remains the only route,
and its bar should not be relaxed.

## Scored checks

| # | Check | Number | Pass mark | Result |
|---|---|---|---|---|
| 1 | Multiple testing | DSR 0.916 at N = 91 (Sharpe 1.15 vs expected best-of-91 noise 0.77 a year; skew 2.69, kurtosis 24.7, T 2,675). N = 7: 0.995 | ≥ 0.95 at N = 91 | **FAIL** |
| 2 | Out of time | 10 of 11 full years net positive (2016 −17.7%); halves Sharpe 0.98 / 1.35; best year 2018 = 29% of total | ≥ 70%, both > 0, ≤ 50% | PASS |
| 3 | Regime and side | σ14 terciles mean +7.1 / +6.3 / +6.7 bp a day; longs +8.6 bp a trade (1,185), shorts +7.1 (1,096) | all > 0 | PASS |
| 4 | Costs ×2 | mean +5.25 bp a day [+2.06, +8.62], Sharpe 0.90 (from +6.70 at 1×) | CI lower > 0 | PASS |
| 5 | Sample | mean +6.70 bp a day [+3.64, +9.92]; 2,281 trades | CI excludes 0, ≥ 200 | PASS |
| 6 | Benchmark | 100th pct of within-day permutation null; prop twin gap FTMO +11.1% vs +1.3%, Goat +1.9% vs −0.2% (both carried from banked studies) | ≥ 97.5; gap > 0 | PASS |
| 8 | Style and mirror | breakout / momentum; mirror −9.61 bp [−12.80, −6.54] vs system [+3.64, +9.92] | separated | PASS |
| 9 | Exit families | net Sharpe V1 opposite band 1.03, V3 band + VWAP 1.15, V4 VWAP only 1.19, V5 band only 1.17 | ≥ 3 of 4 > 0 | PASS (4 of 4) |
| 10 | Neighbourhood | lookback 10/14/18 × band 0.75/1.0/1.25: 8 of 8 neighbours > 0, range 0.95–1.20, median 1.05 = 0.91 × centre | ≥ 7 of 8, median ≥ 0.5× | PASS |
| 11 | Trials counted | N = 91 (noise-area 7 variants × 5 instruments + 57 prop systems − 1) | declared | PASS |

## Check 7: trade sequence (C.OG, 2026-12-18), descriptive

- **Trade to trade: no clustering.**
  - Wins and losses alternate about as often as chance: runs test z +1.07, p 0.28.
  - The longest losing streak, 12 trades, sits at the 11th percentile of shuffles. That is *shorter* than chance (median 14).
  - Lag-1 autocorrelation of trade R is −0.056 (Ljung-Box p 0.008). The sign is negative: a loss is slightly more likely
    to be followed by a win. Part of this is mechanical. The system can reverse inside a day, so a stopped-out trade and
    the next one share a day.
- **Drawdowns are deeper than shuffles of the same days: flag CLUSTERED.**
  - The real maximum drawdown is 30.3%. It sits at the 97.8th percentile of i.i.d. shuffles, whose 5/50/95 points are
    13.6 / 18.9 / 27.9%. It also sits at the 96.1st percentile of 20-day block bootstraps (12.3 / 18.2 / 29.6%).
  - The longest underwater spell is 490 days, which is ordinary (70th percentile).
  - So the clustering is at the scale of a regime or a year (2016 alone was −17.7%), not of trades or weeks. An
    i.i.d. Monte Carlo of this system understates its worst drawdown by about a tenth. Even 20-day blocks are too short
    to reproduce it.
- **"Exits from drawdown expand": not seen here.**
  - Trades entered while the account is more than 2.9% below its peak (1,017 entries) average +6.2 bp over the next 20
    trades. Other entries average +9.0 bp.
  - The difference is −2.8 bp, at the 14th percentile of 2,000 trade-order shuffles. That isn't distinguishable from
    zero, and it points the other way from expansion.
  - It's one system. Read it as "this system does not show it", not as a verdict on C.OG's general point.

## Controls

The mirror (check 8), the banked within-day permutation null and the prop zero-edge twin (check 6). The shuffles in
check 7 are their own nulls.

## Deviations from the prereg

- The study's minute cache (`NQ_days_v3.npz`) was rebuilt on 2026-11-23, after the banked run of 2026-11-18. The
  recomputed V3 Sharpe is 1.15354 against 1.15346 banked, on the same 2,281 trades (mean 6.7031 vs 6.7026 bp). The
  script asserts agreement within 0.005 and records both.
- Check 6 is carried from banked files, as registered.

## What this changes

- **The system.** Noise-area NQ stays a screen pass, not a validated system. The pending NAS100 CFD / out-of-time
  confirmation prereg is the next step and keeps its full bar. Wherever the prop result is shown, it should say
  "best of 91 tries; deflated probability 0.92".
- **Sizing.** Any prop or sizing model of this system should not use i.i.d. Monte Carlo, because it puts the 95th
  percentile drawdown at 28% when the real one is 30%. Use the real path or year-scale blocks.
- **The checklist.** The check that failed is the search-wide one. No single study's own files can run it,
  because it needs the count of everything tried before the system was picked.

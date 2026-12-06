# risk-reversal-confirm — do the frozen VIX/S&P risk rules from 2023-26 hold on 2005-2019?

**Pre-registered 2026-12-06, before any outcome on 2005-2019 was computed for these cells.** The 2005-2019 window was
never used for any driver cell (the earlier confirm used 2005-15 for 2y-yield inputs only).

| | |
|---|---|
| ID / ledger id | `risk-reversal-confirm` (cells `risk-reversal-confirm-<cell>`) |
| Branch | `ccr-3797e99a-x2xnyh` |
| Register row | `plans/RESEARCH_REGISTER.md` → `risk-reversal-confirm` |
| Data | Same 15-pair London-midnight panel built to 2019-12-31 (`LOCK=2019-12-31 DUMP_ROWS=... node scripts/midnight-daily-bias-backfill/run.mjs`, prices from 2004); Yahoo ^VIX, ^GSPC (and the other driver files) from 2003; same lags |
| Window | Entries 2005-07-01 → outcome end <= 2019-12-31. Halves: entries to 2012-06-30 / from 2012-07-01 |
| Seed | `20261206` |
| Uncertainty | Date-clustered moving-block bootstrap, block = max(20, h), B = 2000; random-sign placebo 500 |
| Scripts / outputs | `scripts/risk-reversal-confirm/` → `analysis/output/risk-reversal-confirm/` |

## 1. The claim

The swing-engine work found, on 2023-26 only: after a risk-off month FX goes risk-on for 2-8 weeks, and after a risk-off
week risk-off carries on about 5 days. The owner's brief needs that checked on a different decade before it enters
the blend (Test 2). 2005-19 includes 2008, 2011 and 2015, real risk-off episodes.

## 2. Cells, frozen exactly as scored on 2023-26 (no refit)

| Role | Cell | Input | Rule | Hold |
|---|---|---|---|---|
| Primary | `VIX20-h40` (from `swing-engine-gap-test`, VALIDATED) | 20-close VIX change × risk exposure, z | |z| >= 1.5, REVERSAL side (risk-on after VIX rise) | 40 |
| Secondary | `SPX20-h40` (CONTEXT) | 20-close change of −ln S&P × risk exposure, z | |z| >= 1.0, reversal | 40 |
| Secondary | `SPX20-h10` (CONTEXT) | same | |z| >= 1.0, reversal | 10 |
| Secondary | `VIX-d5-h5` (from `daily-driver-horizon-map`, CONTEXT) | 5-close VIX change × risk exposure, z | |z| >= 1.0, CONTINUATION (risk-off after VIX rise) | 5 |

Exposure: JPY +1, USD +0.5, EUR 0, GBP −0.5, CAD −0.5, AUD −1. z = value / the pair's trailing 250-row sd (>= 60).
Cost 0.03 sigma round trip. All definitions as in those studies' scripts, executed unchanged.

**Bad prints:** the pre-2016 Yahoo history has bad prints (see `forge/MACRO_INPUT_HORIZON_MAP_CONFIRM_PREREG.md` A1).
The same screen applies: drop a pair-day whose outcome window contains a midnight-to-midnight move above 8 sigma_20.
Unscreened is reported beside it.

## 3. Gates (screened, full window)

1. Bootstrap 95% CI lower bound of net > 0;
2. gross > the placebo's 95th percentile;
3. net > 0 in both halves.

Primary: all three and one-sided p <= 0.05. Secondaries: all three and Holm over the 3 (0.0167, 0.025, 0.05).
VALIDATED if it passes; otherwise UNDERPOWERED if the CI upper >= 0.05 and MDE > 0.05, else NULL.

## 4. Expectation

Honestly unsure. The 40-day reversal rests on few 2023-26 episodes; 2008 (a risk-off month followed by a worse one)
could break it. Momentum-of-risk at 5 days has some literature support (VIX shocks persist a few days).

## 5. Power

About 3,600 days over 14.5 years: 4x the 2023-26 sample. At h = 40, about 90 blocks; the primary's 2023-26 CI
half-width 0.15 shrinks to about 0.07-0.08, MDE about 0.10. h = 5-10 cells: MDE about 0.04-0.07.

## 6. What each verdict changes

- **Passes:** the cell enters Test 2 as a candidate input.
- **Fails:** it stays out of Test 2 and is recorded as a 2023-26-only effect.

## 7. Not tested

Re-fitting thresholds, other drivers, combinations (Test 2), any date after 2019 (already used) or after the lockbox.

## Amendments

(none)

## RESULTS — run 2026-12-06

See `analysis/output/risk-reversal-confirm/RESULTS.md`. None holds on 2005-19 (all UNDERPOWERED, no gates passed);
2008 breaks the reversal (−0.8 at 40d). None enters Test 2.

# A4 honest-fill re-run of the 18-line gold base system: STOPPED at the control

Pre-registration: `forge/GOLD_LINE_SYSTEM_BASE_PREREG.md`, amendment **A4 - 2026-12-13**. Script
`scripts/gold-line-system-base/tick_rerun_a4.py`. Machine numbers: `a4_tick_rerun.json`.

**A4's control is a gate and it did not pass, so no arm was run.** A4 requires the ratio-1 identity -- the `base` arm
reproduced byte-for-byte before the fill rule is patched -- and the commissioning brief requires the run to stop and
say exactly what differed if the banked entry (`js/deskEvidence.js`, `gold-line-system-base-mae`) cannot be
reproduced to within rounding. The `next`, `pess` and `tick` arms and the 100 fake-line permutations are implemented
in the script and were not run.

```
GOLD: 1659 sessions with widths, 1659 with VWAP history; tick 0.1; costs (0.1, 0.1, 0.12); 18 lines, S2 rolling-MAE stop, VWAP +/- 0.5 sigma_v, BE off  [10s]

CONTROL (A4 ratio-1 identity, arm S2|vwap+0.5s|BEoff on M1, nothing patched):
  IS_R      banked      0.04407   now      0.04407   diff +0.00000
  OOS_R     banked      0.10580   now      0.09980   diff -0.00600
  OOS_lo    banked      0.03194   now      0.02197   diff -0.00997
  OOS_hi    banked      0.16006   now      0.15849   diff -0.00156
  OOS_n     banked   2119.00000   now   2119.00000   diff +0.00000
  OOS_totR  banked    224.18969   now    211.47556   diff -12.71413
  banked trade dates 1237, now 1218 (20 banked dates now trade-free, 1 new); equity curve identical through 2023-01-06, then 788 of the shared dates differ (first 2023-01-11); IS 2021-22 identical: True

TICK COVERAGE of the base arm's fills (local Dukascopy XAUUSD cache, nothing fetched):
  2119 OOS fills: arm minute 54.7%, arm+fill+exit 53.0%, whole arm->exit window 50.2%
  the arm->exit windows need 7083 distinct UTC hours; 2973 are cached, 4110 are not
  -> A4 headline arm = next  (A4: 'Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm descriptive.' Coverage = the share of OOS fills whose arm, fill and exit minutes all hold real ticks, as the 8-line sibling reported it (it had 97%).)

CONTROL FAILED -> STOPPING. No arm is run and no number is reported from an unverified harness (A4: the base arm must be reproduced byte-for-byte before patching).
  input m1      mtime 2026-12-07  C:\Users\relli\OneDrive\Documents\Programming\Trading\v2 trading model\MacroFXModel\analysis\output\nt8\continuous\GC_1m_unadj.parquet
  input widths  mtime 2026-11-27  C:\Users\relli\OneDrive\Documents\Programming\Trading\v2 trading model\MacroFXModel\analysis\output\gold-rolling-mae-window\widths\F_GOLD.parquet
```

## What differed (reading of 2026-12-13)

- **The engine is the banked engine.** In-sample 2021-2022 reproduces exactly: 1,070 trades, +0.04407R, and the daily
  equity curve is identical, date for date, to the banked `GOLD/equity.csv` through 2023-01-06 (its last trade date
  before the first divergence).
- **The input bars changed after the entry was banked.** The first divergent date is 2023-01-11. The GC continuous
  minute file (`analysis/output/nt8/continuous/GC_1m_unadj.parquet`) was rebuilt on 2026-12-07, after the 2026-11-27
  run, by the NT8 "merge back-adjusted" fix (bridge DoNotMerge + `nt8_stitch.drop_merged()`).
  `analysis/output/line-system-nt8fix-rerun/RESULTS.md` records that since 2020 five roll windows of about two weeks
  held the next contract shifted by a constant ($16.8 to $34.3) -- **May 2020, Jan 2023, Mar 2024, Nov 2024, May
  2026**, plus 25-26 Nov 2026. No window falls in 2021 or 2022, which is exactly why the in-sample half is untouched
  and the divergence starts in the Jan 2023 window.
- That same file says these earlier studies were **not** re-run on the corrected minutes: "Not re-run: the earlier
  studies (gold-line-system-base / -jordan, tick-check, poke-size) ... expect the same small downward shift."
- The widths the base reads (`analysis/output/gold-rolling-mae-window/widths/F_GOLD.parquet`) are still the pre-fix
  2026-11-27 build; the corrected gold widths were rebuilt only under
  `analysis/output/line-system-tick-3mkt/ext_build_2026-12-02/widths/`. So today the study runs on **corrected bars
  with pre-fix widths**, which is neither the banked state nor the corrected state.
- Consequence for the Evidence Book: the banked OOS +0.106R / +224R is not reproducible on any data now on disk. On
  today's bars the same arm is +0.0998R / +211.5R, before any fill-rule change.

## Tick coverage is already decided, and it is not the tick arm

This part does not depend on the data question: coverage is measured on the base arm's own fills. The local
Dukascopy XAUUSD cache was fetched for the **8-line** sibling (`scripts/gold-line-tick-check/hours.py` lists only the
hours that study's ~1,200 trades needed), and the 18-line base trades more than three times as often. Just over half
of its OOS fills have real ticks at the arm, fill and exit minutes, against the 97% the 8-line study had. A4 says:
"Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm descriptive." So on the
cache as it stands the headline arm is **`next`**, the no-same-minute-fill M1 bound, and `tick` is descriptive.

Two consequences the owner should see, neither of them this run's to settle:
1. A4's pass mark is written only for the `tick` arm ("the entry stays VALIDATED only if the `tick` arm's OOS mean R
   keeps a 95% CI lower bound above 0 and the total without the best 1% stays positive"). It does not restate a pass
   mark for `next`, so if `next` is the headline the pass mark has to be read across, or amended.
2. Full tick coverage is reachable: the arm-to-exit windows need about 7,000 distinct UTC hours and about 3,000 are
   cached. `scripts/gold-line-tick-check/fetch.py` would pull the rest from the free Dukascopy feed. This run was
   instructed not to fetch anything.

## What A4 needs before it can run

A decision the owner owns, not this run: which base the honest-fill comparison is made against. Either
(a) re-bank the `base` arm on the corrected bars (and decide whether the gold widths are rebuilt with them, as the
nt8fix re-run did), making that the new ratio-1 reference; or (b) restore the pre-fix GC minutes, which are
knowingly wrong. Once a reference is agreed, `BANKED` in the script is set to it and the four arms run unchanged.

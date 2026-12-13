# gold-line-system-base: does the full gold system (18 shadow lines, Jordan's gold entry, VWAP + 0.5σ target) make money, and which stop works better: the 0.15 × P90 that led `gold-line-target-stop` or Jordan's rolling MAE?

**Pre-registered 2026-11-27, before this combination has been simulated.**

| | |
|---|---|
| ID / ledger id | `gold-line-system-base` (S1: 0.15 × P90 stop) and `gold-line-system-base-mae` (S2: rolling-MAE stop) |
| Branch | `jvphone` (pushed to main) |
| Register row | `plans/RESEARCH_REGISTER.md` → `gold-line-system-base` |
| Source | Owner 2026-11-27: "the entry lines should be for gold the shadow lines, then the entry the gold entry, and the TP set to be the VWAP line". Builds on `gold-line-target-stop` (OH/OL P75/P90 only: best cell f 0.15, VWAP + 0.5σ_v, BE off, +0.112R, UNDERPOWERED) and `gold-rolling-mae-window` A2 (arm E on 18 lines, line-inside target, rolling-MAE stop: +0.059R OOS, UNDERPOWERED) |
| Lines | gold's 18 shadow lines (N7_ALL walk-forward widths, `analysis/output/gold-rolling-mae-window/widths/F_GOLD.parquet`): OH, OL, Close+, Close−, HL projection up (running low + HL width), HL projection down (running high − HL width) × P50 / P75 / P90 |
| Entry | Jordan's gold entry (ForecastBandFade.cs), as arm E of `gold-rolling-mae-window` A2, engine `sim` in `scripts/gold-rolling-mae-window/run_entry.py` (positive control: reproduces `gold-band-fade-stop` A2 exactly). Overshoot 0.10 × that line's stop arms a stop order at the line; fill on the retest (on the arming bar only if it closes back through; a later bar that opens past the line fills at its open); cancel at 1.2 × stop beyond the line; chase to a more extreme same-side line; one trade at a time; each line once a session; flat 22:00 London |
| Target | **VWAP + 0.5σ_v** (short; long: VWAP − 0.5σ_v), the VWAP of the bars before the fill bar, fixed at the fill bar. VWAP / σ_v exactly as `scripts/gold-line-target-stop/run.py` `sessions()` (hlc3 × exchange volume from 00:00 London; σ_v = median of the previous 20 sessions' RMS(hlc3 − VWAP)). A target not on the profit side of the entry = no target (stop / 22:00 only; share reported). Cannot fill on the fill bar |
| Data | GC futures M1 unadjusted with volume (NT8), 2020 → 2026-08-21. **IS 2021–2022, OOS 2023 → 2026-08-21** (2020 = burn-in for the rolling-MAE stop and σ_v; both arms scored on the same sessions). Lockbox untouched |
| Seed | `20261127` |
| Uncertainty | 63-session block bootstrap, B = 2000, 90% CI |
| Scripts / outputs | `scripts/gold-line-system-base/` → `analysis/output/gold-line-system-base/` |
| Live impact | None |

## 1. Claim

The system as the owner describes it (shadow lines → gold entry → VWAP-band target) earns a positive net R per trade on
gold out of sample, above the same pipeline on shuffled lines.

## 2. Why this isn't already settled

`gold-line-target-stop` had the entry and the VWAP target but only 4 lines (OH/OL P75/P90) and was one of 36 cells.
`gold-rolling-mae-window` A2 had the entry and all 18 lines but the line-inside target. Neither ran the combination.

## 3. Definitions

- **S1 stop:** 0.15 × the distance from the session open to that side's P90 line (OH P90 for upper lines, OL P90 for
  lower lines), as the `gold-line-target-stop` best cell.
- **S2 stop:** Jordan's rolling MAE: median line-to-line MAE of that level type over the trailing 63 sessions (the W
  IS choice), $ (`gold-rolling-mae-window`, same touches and code); 5-tick floor.
- Arm margin and cancel scale with each line's own stop.
- **Break-even:** off in the primary (the selected cell); on (+1R, from the bar after the fill) descriptive.
- **Costs:** $0.10 entry slip, $0.10 on non-target exits, $0.12 commission. net R = (P&L − cost) / stop. Before-cost R
  reported alongside. Pessimistic: the stop beats the target in a bar.

## 4. Hypotheses and gates

Two pre-declared tests, BH q = 0.10 over {S1, S2} on one-sided bootstrap p. For each: **VALIDATED** if OOS 90% CI > 0,
IS > 0, OOS above the shuffled-lines placebo's 95th percentile (100 same-year permutations of the widths, whole
pipeline rerun including the rolling-MAE stop), total OOS R > 0, and BH passes. **NULL** if the OOS CI's upper end is
< +0.05R. Otherwise **UNDERPOWERED**.

Descriptive (no verdict): BE on; targets VWAP + 1σ_v, VWAP, the line inside; S2 with pooled stops and with the
σ-scaled 6-month window; by year; by line family and tier; exit mix; no-target share; long vs short; the equity curve;
two randomly drawn trades per year on the M1 chart.

**Decomposition (if NULL / UNDERPOWERED, per the null rule):** lines (18 vs the 4 OH/OL P75/P90), stop (S1 vs S2),
target (the 4 above), compared with the same arm on shuffled lines.

## 5. Power

A2 E filled ≈ 2,100 OOS trades on 18 lines; with SD ≈ 1R and day clustering the 90% half-width is ≈ 0.065R, so an edge
of ≈ 0.08R is detectable; `gold-line-target-stop`'s +0.11 would be.

## 6. Multiplicity

Two tests (S1, S2). Everything else is descriptive. The target, entry and stop rules are fixed from earlier studies; this
one adds no search over them.

## 7. What it does NOT test

NQ / EURUSD (next, same script, once gold is read). The C.OG probabilistic layer (reach / turn odds, the clock) on the
arming rule: a separate layer after this base is measured. Trailing stops. The lockbox.

## 8. What each verdict changes

- **VALIDATED:** NQ / EURUSD replication, then a forward paper record and the one-time lockbox run. No live change
  without the owner.
- **NULL / UNDERPOWERED:** decomposed as §4; the base stays the reference that the probabilistic-entry layer is
  measured against.

## Amendments

- **A1, 2026-11-27, POST-HOC (results seen), describes only.** The concentration checks in RESULTS (stop-size quintiles,
  top-1% trades, a $1 floor, double slippage, OOS halves) were run after the verdict; they change no verdict.
- **A2, 2026-11-27, PRE-RESULTS for NQ and EURUSD (nothing scored on either).** Replication of the frozen gold
  system, Jordan's three-way comparison. Same script and rules unchanged: 18 shadow lines (`calc-upgrades-wide` N7_ALL
  build, widths in `analysis/output/gold-rolling-mae-window/widths/F_<SYM>.parquet`), Jordan's gold entry, VWAP ± 0.5σ_v
  target, S2 stop = rolling MAE 3 months per line (the gold choice, not re-chosen), BE off. Costs 1 tick in, 1 tick out
  on non-target exits, 1 tick commission (tick from the data); 5-tick floor. IS 2021–22, OOS 2023 → 2026-08-21.
  - **Per instrument:** the same gates as S2 on gold (OOS CI > 0, IS > 0, above its own 100-run shuffled-lines p95,
    total > 0), BH q = 0.10 over {NQ, EURUSD}.
  - **The mirror:** the gold result is a property of the system, not of gold, only if both pass. One pass = that
    instrument only. Neither = gold-only, flagged as possibly specific to gold.
  - S1 and all other arms are descriptive. Each instrument's own best rolling-MAE window (from `gold-rolling-mae-window`
    W run on it, also unchanged) is reported alongside, not tested.

### A4 - 2026-12-13 - PRE-RUN: honest-fill re-run of the 18-line base (mechanics audit)
The 2026-12 mechanics audit re-found, and the commissioning session verified, the same-minute fill rule already flagged by the
repo's own live audit on 2026-11-28 (FRAGILE / REOPENED, high): `run.py:108-110` tests the arming minute's **own close**
(`hit_f = (C[j] <= lv) if same else (Lo[j] <= lv)`), so the engine keeps same-minute retouch fills that already moved its way and
skips those that went against it. The 8-line sibling's tick replication took OOS +0.302R to +0.076R [-0.074, +0.195]. The owner's
instruction (2026-12-13) is to **re-run the 18-line base on ticks before any verdict changes**; the entry carries a visible
caveat meanwhile. Registered before the run:

- **Arms, all on the identical engine, costs and lines, 2021-2026 as banked.**
  1. `base` - as banked (same-minute fill if that minute closes back through the line).
  2. `next` - no same-minute fill at all: the honest M1 bound, needs no ticks.
  3. `pess` - same-minute fill always taken, regardless of that minute's close.
  4. `tick` - the real order inside each arming minute, from the local Dukascopy XAUUSD tick cache (2021-2026), fill only if the
     line is actually touched after arming within that minute.
- **Headline:** per the owner's standing intrabar rule, the **honest fill is the headline**. `tick` is the headline where tick
  data covers the trade; `next` is the headline bound elsewhere. `base` is reported alongside as the withdrawn number.
- **Pass marks:** the entry stays VALIDATED only if the `tick` arm's OOS mean R keeps a 95% CI lower bound above 0 **and** the
  total without the best 1% of trades stays positive. CI spanning 0 -> NULL; CI above 0 but the trimmed total negative ->
  UNDERPOWERED with the reason. Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm
  descriptive.
- **Controls:** the ratio-1 identity (base arm reproduced byte-for-byte before patching) and the existing 100 fake-line
  permutations re-run on the headline arm.
- **No verdict is changed before this runs.** Whatever it shows is banked as written here.

### A5 - 2026-12-13 - PRE-RUN: A4's reference and coverage clause, after A4's control failed
A4's mandatory control did its job and stopped the run: the banked arm, **unpatched**, gives OOS +0.0998R / +211.5R against the
banked +0.106R / +224R, with in-sample identical to 9 decimal places. The engine is the banked engine; the **bars changed**.
`analysis/output/nt8/continuous/GC_1m_unadj.parquet` was rebuilt 2026-12-07 by the NT8 back-adjusted-merge fix (five fake roll
windows since 2020, the first in Jan 2023 - exactly where the equity curves diverge), while the widths in
`analysis/output/gold-rolling-mae-window/widths/F_GOLD.parquet` are still the pre-fix 2026-11-27 set. The banked +0.106R / +224R
is therefore **not reproducible on any data now on disk**, before any fill-rule question. `analysis/output/line-system-nt8fix-rerun/RESULTS.md`
had already recorded that these gold-line studies were not re-run and to expect a downward shift.

Owner decisions, 2026-12-13, registered before the re-run:
1. **Reference:** the gold widths are **rebuilt on the corrected bars** (as the nt8fix re-run did) and the `base` arm is
   **re-banked on that corrected pair** as the new ratio-1 reference. The pre-fix bars are not restored: they contain the fake
   roll windows and are known to be wrong. The new reference number is reported alongside the withdrawn one, and the withdrawn
   one is never quoted again.
2. **Coverage:** the missing Dukascopy hours are **fetched** (the 18-line base needs 7,083 distinct UTC hours, 2,973 cached,
   4,110 missing; the cache was filled for the 8-line sibling, which trades a third as often). A4's clause "tick coverage below
   80% -> `next` is the headline" is therefore **not** triggered by the 53% measured on the stale cache; it is re-measured after
   the fetch and applied to that figure. If coverage is still below 80% after the fetch, `next` becomes the headline as A4 says.
- **Pass marks are unchanged from A4** and now read against the re-banked reference: VALIDATED only if the headline honest-fill
  arm's OOS mean R keeps a 95% CI lower bound above 0 **and** the total without the best 1% stays positive; CI spanning 0 ->
  NULL; CI above 0 with the trimmed total negative -> UNDERPOWERED. A4 wrote the pass mark for the `tick` arm only; it is hereby
  read across to whichever arm the coverage clause makes the headline. No pass mark is loosened.
- Control, unchanged and still mandatory: the re-banked `base` arm must reproduce byte-for-byte through the patched harness
  before any other arm is reported.

## RESULTS

### A4/A5 re-run, 2026-12-13 — RETIRED AS SUPERSEDED (owner's call); the pass marks implied NULL

**Control passed exactly.** On corrected bars (`GC_1m_unadj` rebuilt 2026-12-07) with widths rebuilt through the nt8fix chain,
the harness reproduced the new reference to 0.000000 on all six quantities (IS, OOS, both CI ends, n, total R) by two
independent code paths — what A4 could not get on the stale pair. The rebuilt widths independently equal the nt8fix re-run's
own corrected gold widths to 0.00% on all 16 columns and all 1,664 shared sessions.

| Arm | OOS mean R | 95% CI | n | Total | Without best 1% | Same-minute fills |
|---|---|---|---|---|---|---|
| base (the banked rule) | +0.125 | [+0.029, +0.194] | 2,148 | +268.7R | **−11.5R** | 950 (44%) at **+0.356**, rest −0.058 |
| **next — headline, honest fill** | **+0.004** | **[−0.086, +0.072]** | 2,105 | +9.1R | −250.2R | none |
| tick — descriptive, 57% coverage | −0.130 | [−0.224, −0.058] | 2,330 | −302.0R | −594.6R | 1,303 (56%) at −0.094 |
| pess — always take it | −0.181 | [−0.263, −0.135] | 2,785 | −505.3R | −831.8R | all |

- **The system was the fill.** 44% of trades filled in the minute the line armed earn +0.356R; every other trade earns −0.058R.
  Remove that fill and the system is flat; use the real tick order inside the minute and it loses money.
- **The withdrawn number went UP, not down.** Re-banked base is +0.125R / +268.7R against the withdrawn +0.106R / +224R, so
  `analysis/output/line-system-nt8fix-rerun/RESULTS.md`'s note that these gold-line studies should "expect the same small
  downward shift" **does not hold for this study**. Other studies lean on that note; it should not be trusted without a re-run.
- **Even the banked rule fails its own second clause** (trimmed total −11.5R), so on A4's two tests it reads UNDERPOWERED, not
  VALIDATED, independently of the fill question.
- **Coverage:** 57.0% (A4's clause needs 80%), so `next` is the headline and `tick` is descriptive, as registered. The free
  Dukascopy feed answered ~95% of requests with HTTP 503; 502 hours were fetched, 4,073 remain. Only the descriptive tick arm
  would move if they were fetched — `next` uses no tick data at all.
- **The lines themselves are not the problem.** 100 fake-line permutations on the headline arm put the real lines at the 98th
  percentile, with shuffled lines losing money. The line placement survives; the entry's result did not.
- **Verdict:** the registered pass mark ("CI spanning 0 -> NULL") implies **NULL**. The owner chose on 2026-12-13 to retire the
  entry as **superseded** by the nt8fix re-run rather than bank a null row. The Evidence Book entry is kept as the record with
  verdict `context` (the book allows only validated / null / underpowered / context) and the retirement stated in its claim.


`analysis/output/gold-line-system-base/RESULTS.md`: S2 (rolling-MAE stop) VALIDATED, OOS +0.106R [+0.032, +0.160], n 2,119,
+224R, placebo p95 +0.090, p 0.008; S1 (0.15 × P90) UNDERPOWERED, +0.040R [−0.004, +0.085]. Edge concentrated in small
stops and the top 1% of trades; needs tick data or a forward record.

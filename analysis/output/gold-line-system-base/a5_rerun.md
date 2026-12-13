# A5: honest-fill re-run of the 18-line gold base system, on the corrected bars

Pre-registration: `forge/GOLD_LINE_SYSTEM_BASE_PREREG.md`, amendments **A4** and **A5** (both 2026-12-13, pre-run).
Scripts: `scripts/gold-line-system-base/widths_corrected.py` (step 1), `rebank_a5.py` (step 2),
`hours_a5.py` + `fetch_a5.py` (step 3), `tick_rerun_a4.py` (step 4, A4's harness unchanged except for the three
reference inputs A5 adds). Machine numbers: `a4_tick_rerun.json`. Per-trade rows: `a4_trades_{base,next,pess,tick}.parquet`.

A4's control stopped the run because the banked `+0.106R / +224R` was not reproducible on any data on disk: the GC
minutes had been rebuilt on 2026-12-07 (NT8 back-adjusted-merge fix) while the widths were still the pre-fix
2026-11-27 build. A5 carried out the owner's two decisions: rebuild the widths on the corrected bars, re-bank the
`base` arm on that corrected pair as the new ratio-1 reference, and fetch the missing tick hours before re-measuring
coverage. **No verdict is applied here.**

## Step 1 - the gold widths rebuilt on the corrected bars

`analysis/output/gold-line-system-base/widths_corrected/F_GOLD.parquet` (new path; the 2026-11-27 file is untouched,
other studies still read it). Chain: ladder rows rebuilt from today's `GC_1m_unadj.parquet` into
`widths_corrected/build_gold/`, then `scripts/gold-rolling-mae-window/widths.py` on them - the same chain
`scripts/line-system-tick-3mkt/extend_widths.py` ran for the nt8fix re-run, minus its date extension, so the research
cut stays the stock lockbox 2026-08-21 the banked build used. Full column detail in `widths_corrected/diff.json`.

| Comparison | Result |
|---|---|
| pre-fix 2026-11-27 vs rebuilt | 1,659 shared sessions; worst-column move per session median **0.765%**, **1,450** sessions > 0.5%, **9** > 2%, max **8.16%** |
| rebuilt row count | 1,664 vs 1,659 (5 sessions that the corrected bars make usable) |
| largest column moves (median \| mean signed) | `oh50` 0.463% \| −0.456%, `ol50` 0.351% \| +0.408%, `cdn50` 0.271% \| −0.355%, `cdn90` 0.205% \| −0.301%, `ol90` 0.265% \| −0.174% |
| σ (`sig`) | median 0.059%, max 7.61%, mean signed −0.025% |
| **control A** - nt8fix re-run's own corrected gold widths vs this rebuild | **0.00% on all 16 columns, all 1,664 shared sessions** (independent reproduction) |
| **control B** - pre-fix 2026-11-27 vs pre-fix *extended* build | **0.00%**, so the date extension alone moves no old row and the table above is the nt8fix effect only |

The moves are small per session and two-sided; they are not a level shift. They are consistent with the nt8fix
re-run's own report (1,522 of 1,731 sessions > 0.5%, median 0.8%, 9 > 2%).

## Step 2 - the new ratio-1 reference, and the control

The reference was produced by the **banked script itself, unmodified** (`run.py` `main("GOLD")`, seed 20261127, the
same 32 arms and 100 same-year width permutations), with its `ROOT` pointed at a scratch tree holding the rebuilt
widths, so no banked output was touched. Kept in `widths_corrected/reference_run/` and `widths_corrected/a5_reference.json`.

| `base` arm (S2 rolling-MAE stop, VWAP ± 0.5σ_v, BE off, 18 lines) | withdrawn 2026-11-27 | **re-banked on corrected bars + rebuilt widths** |
|---|---|---|
| IS 2021-22 mean R | +0.04407 | **+0.03661** |
| OOS 2023-2026-08-21 mean R | +0.10580 | **+0.12511** |
| OOS 90% CI | [+0.03194, +0.16006] | **[+0.04006, +0.17980]** |
| OOS 95% CI | not reported | **[+0.02897, +0.19404]** |
| OOS n | 2,119 | **2,148** |
| OOS total R | +224.19 | **+268.74** |
| OOS total without the best 1% | not reported | **−11.50R** |
| shuffled-lines placebo | mean +0.034, p95 +0.090, p 0.008 | **mean +0.0371, p95 +0.0968, real at the 99th pct, p 0.005** |

The withdrawn pair is quoted here once for the handover and not again. Note the direction: on the corrected bars with
pre-fix widths A4 measured +0.0998R / +211.5R, and rebuilding the widths takes the same arm to +0.1251R / +268.7R -
*above* the withdrawn number. The nt8fix re-run's expectation of a small downward shift does not hold for this study.

**A5's mandatory control: PASSED.** The harness, with nothing patched, reproduces the reference through its own
separate code path to every digit printed:

```
  IS_R      ref      0.03661   harness      0.03661   diff +0.00000
  OOS_R     ref      0.12511   harness      0.12511   diff +0.00000
  OOS_lo    ref      0.03775   harness      0.03775   diff +0.00000
  OOS_hi    ref      0.17768   harness      0.17768   diff +0.00000
  OOS_n     ref         2148   harness         2148   diff +0
  OOS_totR  ref    268.73611   harness    268.73611   diff +0.00000
  equity curve identical on every shared date (0 divergent), IS 2021-22 identical: True
```

## Step 3 - the tick fetch, and what the free feed would give

`hours_a5.py` regenerated the needed-hours list for **this** study (the existing `gold-line-tick-check/hours.py` lists
the 8-line sibling's): every hour from 5 minutes before an arm to the exit. On the corrected widths the `base` arm's
windows need **6,916** distinct UTC hours (7,083 on the pre-fix widths, matching A5's registered figure); unioned over
`base`, `next` and `pess` it is **7,343** (7,711 including the pre-fix list, fetched as a superset).

`fetch_a5.py` then fetched missing hours from the free public Dukascopy datafeed (XAUUSD tick hours only, nothing
else), resumable, seeded-random order so a partial fetch covers the whole sample evenly rather than one era.

**The feed rate-limited it.** About 95% of requests came back HTTP 503; measured yield was 2-5 hours per minute at
1, 3, 4 and 6 concurrent, before and after a 10-minute cool-down (a single-threaded probe after the cool-down: 1 of 8
hours served). The budgeted 90-minute window at 3 concurrent returned 215 hours and 22 hard failures, leaving 4,051
of its list unattempted at the deadline. Today's total: **502 hours fetched, cache 4,058 → 4,560 files**;
**4,073 of the union list still missing**. At the observed yield the rest is roughly a day of polite fetching. The
cache holds no 0-byte files, so no needed hour is known to be tickless - the missing hours are unfetched, not empty.

## Step 4 - the four arms, and the coverage clause

Tick coverage on the filled cache, measured as the 8-line sibling measured it (the share of OOS fills whose arm, fill
and exit minutes all hold real ticks): **57.0%** of the tick arm's 2,330 OOS fills (arm minute 59.6%, whole arm→exit
window 54.0%); 54.0% on the `base` arm's 2,148 fills. Before today's fetch it was 53.0%.

> A4: "Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm descriptive."
> A5: "If coverage is still below 80% after the fetch, `next` becomes the headline as A4 says."

**57.0% < 80%, so the headline arm is `next`** - the no-same-minute-fill M1 bound - and `tick` is descriptive.
Tick/fallback minutes across the whole tick run: **263,964 tick minutes vs 1,578,588 fallback (14.3%)**. Where the
cache does hold a minute, the fallback's shape is a fair stand-in: the correlation between the minute's close
position in its own range and the last tick's position in the tick range is 0.88.

| arm | IS mean R [95% CI] | IS n | OOS mean R [95% CI] | OOS n | OOS total | OOS total w/o best 1% | same-minute fills | mean R same-minute | later fills | mean R later | PF |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `base` (withdrawn rule) | +0.037 [−0.082, +0.231] | 1,107 | **+0.125 [+0.029, +0.194]** | 2,148 | +268.7R | **−11.5R** | 950 (44%) | **+0.356** | 1,198 | **−0.058** | 1.19 |
| **`next` (headline)** | −0.166 [−0.242, −0.036] | 1,080 | **+0.004 [−0.086, +0.072]** | 2,105 | +9.1R | **−250.2R** | 0 | – | 2,105 | +0.004 | 1.01 |
| `pess` | −0.246 [−0.339, −0.114] | 1,398 | −0.181 [−0.263, −0.135] | 2,785 | −505.3R | −831.8R | 2,785 (100%) | −0.181 | 0 | – | 0.77 |
| `tick` (descriptive, 57% cover) | −0.249 [−0.317, −0.116] | 1,193 | −0.130 [−0.224, −0.058] | 2,330 | −302.0R | −594.6R | 1,303 (56%) | −0.094 | 1,027 | −0.174 | 0.84 |

90% CIs (the banked study's interval): `base` OOS [+0.040, +0.180]; `next` [−0.073, +0.061]; `pess` [−0.253, −0.144];
`tick` [−0.213, −0.070]. Exit mix OOS: `next` 30.5% target, 59.7% stop, 9.8% time; `base` 31.1 / 58.8 / 10.1;
`tick` 27.5 / 63.3 / 9.1. Fill counts: `base` 3,775, `next` 3,679, `pess` 4,872, `tick` 3,523 of ~5,050-5,090 arms.

**The 100 fake-line permutations, re-run on the headline arm** (`next`, the banked placebo stream, same-year width
permutations, whole pipeline including the rolling-MAE stop): fake mean −0.071, p95 **−0.017**, the real `next` arm at
the **98th percentile**. Real lines still beat shuffled lines; shuffled lines lose money.

### What the arms say about the fill rule

The `base` arm's whole result is the arming-minute fill: its 950 same-minute fills earn **+0.356R** each while its
1,198 later fills lose **−0.058R** each. Remove the same-minute fills (`next`) and the arm is +0.004R; take them all
regardless of the minute's close (`pess`) and it is −0.181R. The tick arm, where the cache has ticks, lands between
the two bounds and below zero (−0.130R), and its own same-minute fills are no longer the good half (−0.094R vs
−0.174R later). The banked rule sat at the favourable end of that spread because it read the arming minute's own
close.

### Pass mark applied

> A4: "the entry stays VALIDATED only if the `tick` arm's OOS mean R keeps a 95% CI lower bound above 0 **and** the
> total without the best 1% of trades stays positive. CI spanning 0 -> NULL; CI above 0 but the trimmed total
> negative -> UNDERPOWERED with the reason."
> A5: "A4 wrote the pass mark for the `tick` arm only; it is hereby read across to whichever arm the coverage clause
> makes the headline. No pass mark is loosened."

Headline arm `next`: OOS 95% CI **[−0.086, +0.072] spans 0**, and the total without the best 1% is **−250.2R**.
The first clause decides it: **the pass marks imply NULL.** The descriptive `tick` arm points the same way, harder -
its 95% CI is entirely below 0 ([−0.224, −0.058]) with −594.6R trimmed. The `base` arm clears the CI clause
(+0.029 lower bound) but not the trimmed-total clause (−11.5R), i.e. even on the withdrawn rule the corrected-bar
reference would read UNDERPOWERED rather than VALIDATED on A4's own two tests.

**The verdict is not applied here** - it is the owner's call, as A4 and A5 both say.

### Caveats this run does not resolve

1. Tick coverage is 57%, not the 97% the 8-line sibling had, because the free feed throttled the fetch. The `tick`
   arm is therefore descriptive under the registered clause, and 43% of its fills still use the M1 fallback path.
   Its numbers would move if the remaining 4,073 hours were fetched - the honest M1 bound `next` would not.
2. The reference changed from the banked one for a data reason (the NT8 fix), not a fill-rule reason. Any other study
   that reads `analysis/output/gold-rolling-mae-window/widths/F_GOLD.parquet` (2026-11-27) is still on the pre-fix
   widths; that file was deliberately left untouched.

## Appendix: the run log (step 4)

```
prereg A5 2026-12-13 (A4 arms, re-banked reference on the corrected bars + rebuilt widths)
widths analysis\output\gold-line-system-base\widths_corrected\F_GOLD.parquet  mtime 2026-12-13
bars   analysis\output\nt8\continuous\GC_1m_unadj.parquet  mtime 2026-12-07
GOLD: 1664 sessions with widths, 1664 with VWAP history; tick 0.1; costs (0.1, 0.1, 0.12); 18 lines, S2 rolling-MAE stop, VWAP +/- 0.5 sigma_v, BE off  [12s]

CONTROL (A4 ratio-1 identity, arm S2|vwap+0.5s|BEoff on M1, nothing patched):
  IS_R      banked      0.03661   now      0.03661   diff +0.00000
  OOS_R     banked      0.12511   now      0.12511   diff +0.00000
  OOS_lo    banked      0.03775   now      0.03775   diff +0.00000
  OOS_hi    banked      0.17768   now      0.17768   diff +0.00000
  OOS_n     banked   2148.00000   now   2148.00000   diff +0.00000
  OOS_totR  banked    268.73611   now    268.73611   diff +0.00000
  banked trade dates 1246, now 1228 (18 banked dates now trade-free, 0 new); equity curve identical through all, then 0 of the shared dates differ (first None); IS 2021-22 identical: True

TICK COVERAGE of the base arm's fills (local Dukascopy XAUUSD cache, nothing fetched):
  2148 OOS fills: arm minute 56.8%, arm+fill+exit 54.0%, whole arm->exit window 50.6%
  the arm->exit windows need 6916 distinct UTC hours; 3425 are cached, 3491 are not
  -> A4 headline arm = next  (A4: 'Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm descriptive.' Coverage = the share of OOS fills whose arm, fill and exit minutes all hold real ticks, as the 8-line sibling reported it (it had 97%).)
  control reproduces the banked entry -> proceeding to the arms

tick coverage: 263964 tick minutes vs 1578588 fallback (14.3%); of 2330 OOS fills, arm minute 59.6%, arm+fill+exit 57.0%, whole window 54.0% -> headline = next

ARMS (18 lines, S2 stop, VWAP +/- 0.5 sigma_v, BE off; A4's pass mark reads the 95% CI):
base  IS +0.037 [-0.082,+0.231] n  1107 | OOS +0.125 95% [+0.029,+0.194] 90% [+0.040,+0.180] n  2148 | total +268.7R, w/o top 1% -11.5R | PF 1.19 | same-minute fills 950 (44%) at +0.356 vs later 1198 at -0.058
      counts {'armed': 5045, 'chased': 588, 'cancelled': 665, 'filled': 3775} | by year [[2021.0, 542.0, 0.01, 5.282], [2022.0, 565.0, 0.062, 35.242], [2023.0, 562.0, 0.17, 95.627], [2024.0, 633.0, 0.047, 29.662], [2025.0, 591.0, 0.153, 90.446], [2026.0, 362.0, 0.146, 53.0]]
next  IS -0.166 [-0.242,-0.036] n  1080 | OOS +0.004 95% [-0.086,+0.072] 90% [-0.073,+0.061] n  2105 | total +9.1R, w/o top 1% -250.2R | PF 1.01 | same-minute fills 0 (0%) at +nan vs later 2105 at +0.004 | fake -0.071 p95 -0.017 rank 98%
      counts {'armed': 5077, 'chased': 687, 'cancelled': 695, 'filled': 3679} | by year [[2021.0, 535.0, -0.204, -108.929], [2022.0, 545.0, -0.128, -69.958], [2023.0, 549.0, 0.015, 8.071], [2024.0, 618.0, -0.124, -76.638], [2025.0, 581.0, 0.086, 50.205], [2026.0, 357.0, 0.077, 27.43]]
pess  IS -0.246 [-0.339,-0.114] n  1398 | OOS -0.181 95% [-0.263,-0.135] 90% [-0.253,-0.144] n  2785 | total -505.3R, w/o top 1% -831.8R | PF 0.77 | same-minute fills 2785 (100%) at -0.181 vs later 0 at +nan
      counts {'armed': 4872, 'chased': 0, 'cancelled': 0, 'filled': 4872} | by year [[2021.0, 685.0, -0.269, -184.142], [2022.0, 713.0, -0.224, -159.672], [2023.0, 716.0, -0.117, -83.56], [2024.0, 826.0, -0.279, -230.388], [2025.0, 776.0, -0.143, -110.668], [2026.0, 467.0, -0.173, -80.673]]
tick  IS -0.249 [-0.317,-0.116] n  1193 | OOS -0.130 95% [-0.224,-0.058] 90% [-0.213,-0.070] n  2330 | total -302.0R, w/o top 1% -594.6R | PF 0.84 | same-minute fills 1303 (56%) at -0.094 vs later 1027 at -0.174
      counts {'armed': 5086, 'chased': 933, 'cancelled': 614, 'filled': 3523} | by year [[2021.0, 586.0, -0.21, -123.285], [2022.0, 607.0, -0.287, -174.037], [2023.0, 614.0, -0.115, -70.898], [2024.0, 686.0, -0.249, -170.961], [2025.0, 639.0, -0.098, -62.634], [2026.0, 391.0, 0.006, 2.526]]

A4 pass mark on the headline arm (next): 'the entry stays VALIDATED only if the `tick` arm's OOS mean R keeps a 95% CI lower bound above 0 AND the total without the best 1% of trades stays positive. CI spanning 0 -> NULL; CI above 0 but the trimmed total negative -> UNDERPOWERED with the reason.'
  95% CI lower bound -0.086 (spans/below 0); total w/o top 1% -250.2R (negative) -> pass marks imply NULL (verdict not applied here: owner's call)
```

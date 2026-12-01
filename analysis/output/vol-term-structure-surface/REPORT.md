# Vol term structure, Phase 1: technical report

**Exploratory, not pre-registered.** Register row `vol-term-structure-surface` (EXPLORATORY, branch
`ccr-97942a57-r3cs8p`, 2026-11-29). Book: `plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` §5 A1-A4. Owner page:
`vol-term-structure.html`. No forward outcome is scored anywhere in this phase.

## Status (2026-11-29)

| Step | Status |
|---|---|
| A1 surface + Gate 0 | **done**. Data fit for use, with the exceptions listed below |
| A2 deseasonalise | **closed: failed three rounds** (run 3 rule: top-1%-trimmed max/min ≤ 1.5 and daily-cycle bump < 0.05). The 5-minute horizon is dropped; A3 starts from 30 minutes |
| Data checks D1-D6 (run 3) | **done**: prices clean against an independent download; NQ closure days removed |
| A1 description (vol distribution by horizon) | **done** (`tables/a1_distribution_<INSTR>.json`, book §12) |
| C.OG coverage review | **done**: 4 gaps found, amendments in book §12 (slot-relative 5m, build-up variable, forecast baseline, B no longer gated on A5) + 2w horizon |
| A1b cross-horizon description | **done**: slot-relative 5m passes (returns to A3); see below |
| A3 state variables | **done**: live test exact; acceleration and build-up fail stability (dropped from A4); gold/NQ intraday 'partly clock' |
| A4 state map | **not started** (blocked by A2) |

## Data

- Local M1 mid cache `VolRangeForecaster/data/m1/{eurusd,gbpusd,gold,nq}_m1.parquet` (`nq` = OANDA NAS100 CFD).
  All four run from 2016-01-04 00:00 to **2026-08-20 23:59 UTC**. The cache has not been refreshed since 2026-08-21
  (`analysis/output/data_integrity/REPORT.md`, 2026-11-14: "local M1 cache fresh: newest bar 2026-08-21, FLAG").
  Nothing newer is needed: the lockbox starts after 2026-08-21.
- The London session **2026-08-21 is a 60-minute stub** (it starts 23:00 UTC on 2026-08-20) and is dropped by the
  coverage rule. The last usable session is **2026-08-20**. Lockbox not touched.
- 2016-01 to 2016-09 is used only to warm up the trailing estimates. Statistics cover 2016-10-03 → 2026-08-20.
- `node scripts/data_integrity.mjs` was started this session but produced no output in 90 minutes (it seems to
  wait on network reads). It was stopped, and the 2026-11-14 report plus the direct file check above stand in for it.
- Calendar: `calendar_events.csv` (UTC stamps, USD/EUR/GBP, to 2026-07-02), Major and Moderate impact, exact
  duplicates dropped. The ForexFactory files (open RE-RUN `ff-calendar-2023-date-shift`) are not used. Sessions
  2026-07-03 → 2026-08-20 have no release adjustment and are flagged `unknown`.

## A1: the surface and Gate 0

Construction (`scripts/vol-term-structure/a1_surface.py`): London-date sessions, 00:00-22:00 London, weekdays,
laid on a fixed 1,320-minute grid. r = 1-minute log return of the mid close; a missing minute gives r = 0 and the
move lands on the next bar; the first bar of each session is log(close/open), so no overnight or weekend gap enters.
RV_h = Σ r² over the trailing h grid minutes (5, 30, 120, 1,320, 6,600 and 26,400 = 5m, 30m, 2h, 1d, 1w, 4w).
Bipower BV = (π/2) Σ|r_t||r_{t-1}|, and Parkinson σ² = ln(H/L)²/(4 ln 2) per session.
Table: `tables/a1_surface_daily_<INSTR>.csv`; checks: `tables/a1_gate0_<INSTR>.json`.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| sessions 2016-10-03 → 2026-08-20 | 2,562 | 2,562 | 2,550 | 2,550 |
| dropped (< 50% of grid minutes) | 2026-08-21 stub | same | same | + 2020-03-09, 2020-03-16 (limit-down days), 2025-11-28 |
| duplicate timestamps | 0 | 0 | 0 | 0 |
| median √RV / Parkinson | 1.15 | 1.16 | 1.14 | 1.10 |
| yearly range of that ratio | 1.10-1.21 | 1.12-1.23 | 1.08-1.22 | 1.07-1.12 |
| median jump share 1 − BV/RV | 6.4% | 7.4% | 5.4% | 4.8% |
| sessions with ≥ 15-minute gap 07-17 London | 0.16% | 0.08% | 0.16% | 0.63% |
| spike-and-reverse candidates (listed, not removed) | 109 | 84 | 130 | 191 |

Gate 0 rules were written in the script header before the run:

- **G0a duplicates = 0:** pass, all four.
- **G0b ≥ 95% of sessions kept and ≤ 5% of grid minutes missing per year, 2017-2025:** sessions pass everywhere.
  The minute rule **fails** for 2019 on EURUSD (7.9%), GBPUSD (10.1%) and GOLD (5.1%), and for 2017 on NQ (5.7%). The
  missing minutes sit in Asian hours and the late New York hour, where OANDA leaves out minutes with no tick. Price
  did not move, so r = 0 is right. This is not a feed outage.
- **G0e (added after the first EURUSD run, post-hoc): ≥ 15-minute gaps in liquid hours in ≤ 1% of sessions:** pass,
  all four. The shared outages 2022-05-12 and 2024-05-20 appear on every instrument; NQ adds March 2020.
- **G0c DST seams (coverage within ±5% of the 20 neighbouring sessions):** 2-5 **fail** per instrument at 0.90-0.95.
  Every one is a Friday in a week when US and UK clocks differ (plus Good Friday 2024-03-29). The New York close is an
  hour earlier in London time then, so the last London hour is thin. This is a clock effect, not a data fault. The
  clock check confirms the conversion is right: the US 08:30 NY data spike sits at **13:30 London in normal weeks
  (EURUSD 28.8× the day mean) and 12:30 London in the 175 mismatch sessions (17.6×)**.
- **G0d √RV/Parkinson within ±15% of its all-years median every year:** pass, all four.
- Spike-and-reverse screen: the first run merged them, but they sit on 13:30 release minutes, which makes them real
  news whipsaws. They are now listed and left in. The largest single minutes (GBPUSD 2016-10-07 00:07, −3.0%: the
  flash crash; GBPUSD 2016-06-24, Brexit; NQ 2022-10-13 13:30 CPI, −3.5%) are real events.

**Gate 0 verdict: the data is fit for A2+.** Read every failed rule above as explained, not hidden.

## A2: deseasonalising (validation failed)

Model (`scripts/vol-term-structure/a2_seasonal.py`): r̃ = r / √(shape(clock minute) × weekday × release).
Every factor comes from earlier data only.

- **Shape:** trailing mean r² over the previous N sessions (N = 20/60/120, main 60), pooled ±2 minutes, |r| capped at
  8 robust sd, release windows left out, normalised to mean 1 over the day (so the vol level stays in). Clock: London
  before 12:00 London, New York from 12:00 London on. The session factor is part of this shape.
- **Weekday:** trailing 52 same-weekday sessions / trailing 260 sessions.
- **Release:** a trailing mean of earlier releases' (bucket mean / that session's base), by type × offset bucket.
  Run 1: Major only, 4 coarse classes. Run 2 (current): 8 types (fomc, nfp, us_cpi, cb_local, us_major,
  local_major, us_moderate, local_moderate) and Moderate releases added. 10,766 release clusters on EURUSD.

Validation: each session's r̃² is divided by its own daily mean, then averaged by 5-minute London bucket.
**Rule: max/min ≤ 1.5 at N = 60.** Results (`tables/a2_validation_<INSTR>.json`, `tables/a2_profile_5m_<INSTR>.csv`):

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| before: max/min (5-min buckets) | 38.7 | 31.9 | 35.6 | 53.8 |
| before: p95/p5 | 8.5 | 8.8 | 7.5 | 14.5 |
| **after (N=60): max/min** | **1.75** | **1.75** | **1.69** | **3.02** |
| after: N = 20 / 120 | 2.44 / 1.81 | 2.61 / 1.82 | 2.45 / 1.70 | 3.89 / 2.30 |
| after: p95/p5 | 1.23 | 1.22 | 1.29 | 1.33 |
| after: CV across buckets | 7.3% | 6.6% | 7.3% | 9.7% |
| after: split-half correlation of the leftover shape | 0.67 | 0.54 | 0.70 | 0.77 |
| worst bucket after | 13:30 (1.45) | 13:30 (1.44) | 15:20 (1.34) | 13:30 (1.62) |
| quietest bucket after | 00:55 (0.83) | 00:55 | 21:25 | 21:25 (0.54) |
| release minute, mean normalised r² before → after | 13.2 → 1.09 | 14.9 → 1.09 | 13.1 → 1.00 | 9.9 → 1.13 |
| mismatch weeks (172-175 sessions), p95/p5 after: NY-afternoon clock vs London clock only | 1.87 vs 1.94 | 1.83 vs 1.87 | 2.07 vs 2.70 | 3.83 vs 12.35 |
| S(5m/2h) daily-cycle bump before → after (rule < 0.05) | 0.194 → 0.052 | 0.195 → 0.051 | 0.188 → 0.087 | 0.349 → 0.149 |
| **flat?** | **no** | **no** | **no** | **no** |

Mismatch-week max/min: EURUSD 4.55 vs 4.46, GBPUSD 3.33 vs 3.85. For gold and NQ it is undefined, because one bucket
is closed then (17:00-18:00 New York = 21:00-22:00 London). The New York afternoon clock matters most for NQ.

**What the adjustment does:** it removes 84-85% of the daily shape in log terms on FX and gold (EURUSD log(38.7) = 3.66 →
log(1.75) = 0.56), and 72% on NQ (log 53.8 = 3.98 → log 3.02 = 1.11). The release minute itself goes from about 13× the day mean to about 1.1×. Across most of the day
the profile is flat to about ±12-15% (p95/p5 1.22-1.33).

**Why it still fails** (`tables/a2_diag_release_<INSTR>.json`):

1. **Tails at the 13:30 slot.** Without the top 1% of sessions, the 13:30 bucket drops to 1.09 (EURUSD), 1.14
   (GBPUSD) and 1.34 (NQ); gold's worst bucket (15:20) goes from 1.34 to 1.19. The excess comes from a few
   surprise-size days, which a trailing seasonal factor can't predict by design (`surprise-size-pooled`: size, not
   timing, drives the 30-minute range).
2. **Under-adjusted Moderate releases.** The `us_moderate` factor pools every Moderate US release at every clock
   time (jobless claims at 13:30, EIA at 15:30, Fed speakers), so the 13:30 ones are too small. They carry 41-84% of
   the worst bucket's excess.
3. **Releases missing from the calendar.** Sessions with no listed release at 13:30 carry 13-49% of the excess
   (Standard-impact releases share that slot and are not loaded). On EURUSD the ECB press conference (13:30 London)
   is also under-adjusted: 2.9× on its 70 days.
4. **±2-minute pooling smears sharp steps.** It hits NQ at the 14:30 cash open (14:25 after = 0.83) and at the
   21:00-21:30 close (0.54 to 1.43), which is why NQ is the worst and its daily-cycle bump (0.149) fails clearly.
5. The weekday factor is small for FX (Mon 1.06-1.09, Fri 0.95). On gold it is large lately (Mon 1.32, Wed 0.78
   at the last session), which looks like a recent-regime effect. Not examined further.

**Fixes not yet made** (owner decision, see the page's questions box): key the release factor by type × release
clock time; load Standard-impact releases at the US data slots; stop pooling across the cash open and close
minutes; and add a robust (trimmed-mean) flatness measure next to the mean, so tails and shape are judged apart.

## A3 and A4

Not started. A3 needs r̃ from a passed A2. The design (horizons, pairs, lag family l ∈ {h/2, h, 2h}, EMA span ∈ {3, 5,
10} × h, trailing 1-year percentile levels) is fixed in `scripts/vol-term-structure/common.py`, ready to use.

## Files

| File | What |
|---|---|
| `scripts/vol-term-structure/common.py` | loader, grid, horizons, families, calendar typing |
| `scripts/vol-term-structure/a1_surface.py` | A1 + Gate 0 |
| `scripts/vol-term-structure/a2_seasonal.py` | A2 + validation |
| `scripts/vol-term-structure/a2_diag_release.py` | worst-bucket decomposition |
| `scripts/vol-term-structure/build_page_data.py` | `page_data.json` for the page |
| `tables/a1_*`, `tables/a2_*` | numbers behind every line above |
| `data/` (gitignored) | minute grids and r̃, rebuilt by the scripts |

Rebuild: `cd scripts/vol-term-structure && python a1_surface.py && python a2_seasonal.py && for n in EURUSD GBPUSD
GOLD NQ; do python a2_diag_release.py $n; done && python build_page_data.py` (about 15 minutes on the laptop).

## Data checks D1-D6 (run 3, owner request)

Brief and pass rules: book §11, written before running. Script `scripts/vol-term-structure/a0_data_checks.py`,
output `tables/a0_data_checks_all.json`. The second source (`data/m1_bidask`) is read with a row filter at
2026-08-20 23:59 UTC, so no lockbox row is loaded (asserted in code).

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| D1 minutes in both files (min of the two shares) | 99.46% | 99.45% | 99.42% | 99.43% |
| D1 close identical (rel. 1e-6) on shared minutes | 100% | 100% | 100% | 99.9999% |
| D2 impossible bars | 0 | 0 | 0 | 0 |
| D3 frozen ≥ 30 min, 07-17 London (non-holiday) | 2 | 2 | 2 | 15 (fail) |
| D4 crossed quotes | 0 | 0 | 0 | 0 |
| D5 release peaks at listed minute: all / clear-reaction type-years | 67/99, 45/47 | 73/98, 56/59 | 51/66, 33/40 | 37/66, 27/42 |

- D1, D2, D4 pass. The research file is the more complete of the two (0.5% of its minutes are missing from the bid/ask file).
- D3: the two shared days are broker outages (2022-05-12, 2024-05-20). NQ adds US full closures (2018-12-05, 2025-01-09,
  Good Fridays 2021-04-02, 2023-04-07, 2026-04-03), now removed from NQ in run 3, and the March 2020 circuit-breaker
  halts, which are kept as real market conditions.
- D5 fails as written. Low-impact types have no visible reaction (peak/median < 3), so their argmax is noise. NQ's US
  data peaks at +60 to +61 minutes are the 14:30 cash open. Gold's FOMC −30 is the press-conference rows in the same
  group. 2020 US CPI: all 12 timestamps hand-checked against the clock (13:30 London both seasons); the reaction was
  small next to Covid-era moves. No clock fault found.
- D6: USD Standard 2016 has 906 rows against a median of 1,820 (warm-up period only).

## A2 run 3 (final fix round, briefed before running)

Changes: release factor by type × release clock time (fallback type, then group); Standard US releases at 08:30/10:00
New York added; no ±2-minute pooling across the 08:00, 14:30 and 21:00 step edges; NQ closure days removed; flatness
judged on a per-bucket top-1%-trimmed mean as well. Outputs `tables/a2_validation_<INSTR>_run3.json`,
`tables/a2_profile_5m_<INSTR>_run3.csv`; run 2 files are kept unchanged.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| trimmed max/min (≤ 1.5) | 1.41 | 1.35 | 1.54 | 3.91 |
| daily-cycle bump (< 0.05) | 0.053 | 0.055 | 0.098 | 0.151 |
| plain max/min, run 2 → run 3 | 1.75 → 1.58 | 1.75 → 1.61 | 1.69 → 2.13 | 3.02 → 2.84 |
| trimmed worst / quietest slot | 07:00 / 00:55 | 07:00 / 00:55 | 02:00 / 00:55 | 13:30 / 21:25 |
| trimmed p95/p5 | 1.17 | 1.19 | 1.21 | 1.26 |
| **pass** | **no** | **no** | **no** | **no** |

Broad fail. As written in the brief, the 5-minute horizon is dropped and A3 starts from 30 minutes. No fourth round.

## A1 description: the vol distribution at each horizon

Script `scripts/vol-term-structure/a1_distribution.py`, output `tables/a1_distribution_<INSTR>.json`. Raw vol of every
non-overlapping window; no forward outcome. p90/p10:

| | 5m | 30m | 2h | 1d | 1w | 2w | 4w |
|---|---|---|---|---|---|---|---|
| EURUSD | 5.85 | 4.27 | 3.88 | 2.37 | 2.10 | 2.04 | 1.99 |
| GBPUSD | 6.01 | 4.36 | 3.92 | 2.20 | 2.00 | 1.93 | 1.84 |
| GOLD | 5.72 | 4.22 | 3.80 | 2.47 | 2.30 | 2.26 | 2.16 |
| NQ | 9.02 | 7.06 | 6.47 | 3.57 | 3.24 | 3.05 | 2.91 |

p99/p50:

| | 5m | 30m | 2h | 1d | 1w | 2w | 4w |
|---|---|---|---|---|---|---|---|
| EURUSD | 4.9 | 4.2 | 3.8 | 2.5 | 2.1 | 2.1 | 2.1 |
| GBPUSD | 5.0 | 4.2 | 3.9 | 2.8 | 2.8 | 3.0 | 2.6 |
| GOLD | 5.8 | 5.0 | 4.4 | 3.4 | 3.3 | 3.1 | 3.1 |
| NQ | 7.7 | 6.5 | 5.6 | 3.7 | 3.4 | 3.4 | 2.7 |

Lag-1 correlation of log vol:

| | 5m | 30m | 2h | 1d | 1w | 2w | 4w |
|---|---|---|---|---|---|---|---|
| EURUSD | 0.63 | 0.80 | 0.69 | 0.70 | 0.81 | 0.77 | 0.72 |
| GBPUSD | 0.61 | 0.80 | 0.70 | 0.71 | 0.79 | 0.73 | 0.65 |
| GOLD | 0.62 | 0.79 | 0.68 | 0.78 | 0.81 | 0.77 | 0.73 |
| NQ | 0.75 | 0.85 | 0.76 | 0.80 | 0.78 | 0.73 | 0.67 |

The median scaled per day rises with horizon, but the mean scaled per day is the same at every horizon (by
construction), so the rise is skew only.

## A1b: the timeframes against each other

Script `scripts/vol-term-structure/a1b_cross_horizon.py` → `tables/a1b_cross_horizon_<INSTR>.json`. Same-moment
description only. Snapshots every 30 minutes 07:00-21:30 London (about 75,000 per instrument) and at each day's end.

**Step 5, slot-relative 5 minutes: PASSES on all four**, so 5m returns to A3 in this form (slope pair 5m-slot/2h-slot).

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| daily-cycle bump, slot-relative 5m/2h (< 0.05) | 0.029 | 0.030 | 0.037 | 0.037 |
| same statistic on raw vol | 0.092 | 0.082 | 0.450 | 0.607 |
| hour share of top-10% readings, min-max (0.5-2) | 0.77-1.29 | 0.73-1.37 | 0.80-1.34 | 0.73-1.18 |
| **pass** | **yes** | **yes** | **yes** | **yes** |

**Steps 1-2, how tightly the timeframes move together** (log vol, run-3 adjusted; "without shared minutes" correlates
the short window with the rest of the long window only):

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 5m/2h: together / without shared minutes | 0.61 / 0.57 | 0.60 / 0.56 | 0.66 / 0.63 | 0.74 / 0.71 |
| 30m/1d: together / without shared minutes | 0.70 / 0.68 | 0.68 / 0.66 | 0.70 / 0.68 | 0.80 / 0.78 |
| 2h/1w: together / without shared minutes | 0.73 / 0.72 | 0.71 / 0.69 | 0.69 / 0.67 | 0.77 / 0.75 |
| 1d/4w: together / without shared minutes | 0.78 / 0.74 | 0.74 / 0.70 | 0.73 / 0.69 | 0.72 / 0.67 |
| 1d/2w: together / without shared minutes | 0.83 / 0.77 | 0.80 / 0.75 | 0.78 / 0.72 | 0.79 / 0.74 |
| 1w/4w: together / without shared minutes | 0.90 / 0.79 | 0.88 / 0.77 | 0.89 / 0.76 | 0.84 / 0.68 |

Neighbouring timeframes correlate 0.6-0.8, and removing the shared minutes lowers that only slightly (except 1w/4w,
0.84-0.90 → 0.68-0.79). So the overlap arithmetic is small, and about half of a short timeframe's variation is not
explained by the next longer one. There is room for the gap C.OG describes. The same-slot 5m reading correlates much
less with the long timeframes than adjusted 5m does:

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| slot-relative 5m with adjusted 1d | 0.24 | 0.23 | 0.30 | 0.42 |
| adjusted 5m with adjusted 1d | 0.52 | 0.49 | 0.55 | 0.66 |

That's expected: its reference is the last 60 sessions at that time slot, so it already measures "short vs a
~3-month baseline" and has the regime level largely taken out. In A3 it is used only inside its slope pair, never as
a level.

**Step 3, short given long** (4w quintile from its trailing year, read at the previous session's end):

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 30m (adjusted) median, top ÷ bottom 4w quintile | 1.68 | 1.50 | 1.65 | 1.98 |
| 30m width p90/p10, bottom → top quintile | 2.39 → 2.84 | 2.30 → 3.23 | 2.64 → 4.22 | 3.37 → 4.43 |
| 1d median, top ÷ bottom quintile | 1.61 | 1.48 | 1.51 | 1.79 |
| 1d width p90/p10, bottom → top quintile | 1.98 → 2.24 | 1.89 → 2.63 | 1.98 → 3.07 | 2.53 → 3.25 |

In a high-vol regime short vol is higher, and its distribution is also **wider** (most clearly on gold and GBPUSD).
It doesn't just scale up. A fixed multiple of "normal" means different things in calm and busy regimes, which A3's
level percentile and A4's level × slope cells have to respect.

**Step 4, how often short and long disagree:**

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 5m/2h: ignition shape / cooling shape (5% if unrelated) | 3.0% / 2.5% | 2.9% / 2.4% | 1.8% / 2.3% | 1.4% / 1.2% |
| 30m/1d: ignition shape / cooling shape (5% if unrelated) | 1.1% / 0.9% | 0.9% / 1.2% | 1.2% / 1.2% | 0.5% / 0.5% |
| 2h/1w: ignition shape / cooling shape (5% if unrelated) | 1.1% / 0.7% | 0.9% / 0.9% | 1.0% / 1.1% | 0.5% / 0.6% |
| 1d/4w: ignition shape / cooling shape (5% if unrelated) | 1.1% / 0.2% | 1.0% / 0.8% | 1.6% / 0.9% | 0.7% / 0.5% |
| 5m/2h: short/long vol ratio p95; share >= 2x | 1.94; 4.4% | 1.99; 4.9% | 1.99; 4.9% | 1.98; 4.8% |
| 30m/1d: short/long vol ratio p95; share >= 2x | 1.50; 1.2% | 1.49; 1.1% | 1.56; 1.4% | 1.60; 1.7% |
| 2h/1w: short/long vol ratio p95; share >= 2x | 1.43; 0.8% | 1.42; 0.9% | 1.49; 1.1% | 1.60; 1.6% |
| 1d/4w: short/long vol ratio p95; share >= 2x | 1.38; 0.5% | 1.37; 0.9% | 1.42; 1.1% | 1.62; 1.6% |

The ignition shape (short in its own top 10% while long is in its bottom half) occurs on 0.5-1.6% of snapshots for
30m and up, and 1.4-3% for same-slot 5m, against 5% if the timeframes were unrelated. Genuine short-vs-long divergences
are rare, which is what makes them candidates. **Input for the B1 prereg (from the distribution, not from outcomes):**
a short/long vol ratio of 1.5x is about the top 5% for 30m and up, 2x is about the top 1-1.7%, and 2.5x-3x are rarer
still. At same-slot 5m, 2x is about the top 5%. The registered k family {1.5, 2, 2.5, 3} should be stated in these
vol-ratio units, and 2.5-3 will have few events at 30m and up.

Limit: the same-slot reference doesn't know about releases, so a payrolls 13:30 reads hot against ordinary 13:30s.
That is wanted for detecting a vol event; B4 keeps scheduled-event ignitions as their own block anyway.

## A3: state variables

Script `scripts/vol-term-structure/a3_state_vars.py` → `tables/a3_state_<INSTR>.json`; canonical variables for A4 in
`data/a3_canon_<INSTR>.npz` (gitignored). Statistics on sessions 2017-10-02 → 2026-08-20, 5-minute grid. No forward
price outcome.

**Live test: PASS on all four.** Every variable, at every cut-off, matches the full-history value exactly, with the
run-3 adjusted moves rebuilt from the cut-off data as well. Nothing in the chain looks ahead.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| largest difference at any cut-off (≤ 1e-9) | 0e+00 | 0e+00 | 0e+00 | 0e+00 |
| values that were missing in one run only | 0 | 0 | 0 | 0 |
| **live pass** | yes | yes | yes | yes |

**Clock check at 30 minutes: FX passes, gold and NQ fail.** Their 30m/1d gap still carries the daily rhythm, so their
30-minute and 2-hour readings are labelled **"partly clock"** (daily and up unaffected). This is A2's failure on gold
and NQ showing up again at 30 minutes. The same-slot 5m pair is much cleaner on both (0.066, 0.105).

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| daily-cycle bump, 30m/1d (< 0.05) | 0.001 | 0.000 | 0.341 | 0.313 |
| same, 5m-slot/2h · 2h/1w · 1d/4w | 0.033 · 0.001 · -0.085 | 0.039 · 0.002 · -0.078 | 0.066 · 0.086 · -0.057 | 0.105 · 0.144 · -0.043 |
| **pass** | yes | yes | **no** | **no** |

**Stability (≥ 0.8 with every neighbouring setting).** Shown as the worst neighbour, with the worst *smoothing-only*
neighbour in brackets; ✗ = fails the written rule:

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| speed 30m | 0.79 (0.97) ✗ | 0.79 (0.97) ✗ | 0.86 (0.96) | 0.87 (0.95) |
| speed 2h | 0.68 (0.98) ✗ | 0.68 (0.98) ✗ | 0.72 (0.98) ✗ | 0.74 (0.98) ✗ |
| speed 1d | 0.82 (0.96) | 0.83 (0.96) | 0.81 (0.96) | 0.87 (0.95) |
| speed 1w | 0.88 (0.95) | 0.88 (0.96) | 0.87 (0.95) | 0.87 (0.95) |
| speed 2w | 0.87 (0.95) | 0.86 (0.96) | 0.87 (0.96) | 0.87 (0.96) |
| speed 4w | 0.88 (0.95) | 0.84 (0.95) | 0.85 (0.96) | 0.85 (0.97) |
| gap speed 5m/2h | 0.70 (0.97) ✗ | 0.69 (0.98) ✗ | 0.84 (0.95) | 0.83 (0.95) |
| gap speed 30m/1d | 0.78 (0.97) ✗ | 0.79 (0.97) ✗ | 0.86 (0.96) | 0.87 (0.95) |
| gap speed 2h/1w | 0.68 (0.98) ✗ | 0.68 (0.98) ✗ | 0.72 (0.98) ✗ | 0.74 (0.98) ✗ |
| gap speed 1d/4w | 0.83 (0.96) | 0.83 (0.95) | 0.82 (0.96) | 0.87 (0.95) |
| acceleration 30m | 0.46 (0.90) ✗ | 0.46 (0.90) ✗ | 0.60 (0.86) ✗ | 0.61 (0.85) ✗ |
| acceleration 2h | 0.32 (0.93) ✗ | 0.32 (0.93) ✗ | 0.36 (0.93) ✗ | 0.39 (0.92) ✗ |
| acceleration 1d | 0.49 (0.88) ✗ | 0.52 (0.87) ✗ | 0.45 (0.89) ✗ | 0.58 (0.86) ✗ |
| acceleration 1w | 0.62 (0.86) ✗ | 0.63 (0.86) ✗ | 0.60 (0.86) ✗ | 0.59 (0.86) ✗ |
| acceleration 2w | 0.57 (0.86) ✗ | 0.54 (0.88) ✗ | 0.60 (0.87) ✗ | 0.59 (0.87) ✗ |
| acceleration 4w | 0.60 (0.84) ✗ | 0.53 (0.86) ✗ | 0.55 (0.89) ✗ | 0.56 (0.89) ✗ |
| gap acceleration 5m/2h | 0.27 (0.94) ✗ | 0.25 (0.94) ✗ | 0.46 (0.87) ✗ | 0.44 (0.88) ✗ |
| gap acceleration 30m/1d | 0.46 (0.90) ✗ | 0.46 (0.90) ✗ | 0.60 (0.86) ✗ | 0.61 (0.85) ✗ |
| gap acceleration 2h/1w | 0.32 (0.93) ✗ | 0.32 (0.93) ✗ | 0.36 (0.93) ✗ | 0.39 (0.92) ✗ |
| gap acceleration 1d/4w | 0.50 (0.87) ✗ | 0.52 (0.87) ✗ | 0.47 (0.88) ✗ | 0.59 (0.85) ✗ |

- **Changing the smoothing barely matters** (0.84-0.98 for everything). **Changing the lag does:** speed measured over
  h against 2h, and acceleration over any lag change, fall below 0.8. Under the written rule:
  - **kept on all four:** speed at 1d, 1w, 2w, 4w and the 1d/4w gap's speed;
  - **also kept on gold and NQ:** speed at 30m and the 30m/1d and 5m-slot/2h gaps' speed (labelled "partly clock");
  - **not kept:** 2h speed everywhere, 30m speed and the short gaps' speed on FX, and **every acceleration** (worst
    neighbour 0.25-0.63).
- Reading: a lag change asks a different question (how fast vol changed over the last hour vs the last two), so the
  rule is strict on purpose. Acceleration fails it badly, which is the noise-doubling problem from the brief: what
  acceleration says depends heavily on which lag you pick.

**Separate (written rule R² ≥ 0.95 → drop): acceleration is NOT redundant.** Contrary to the pre-run worry, the extra
smoothing breaks the identity, and level plus speed (with or without lagged speed) explain only 0.49-0.94 of it:

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| acceleration 30m: R² on (L, V, V lagged) / on (L, V) | 0.76 / 0.72 | 0.76 / 0.72 | 0.70 / 0.70 | 0.66 / 0.66 |
| acceleration 2h: R² on (L, V, V lagged) / on (L, V) | 0.64 / 0.49 | 0.64 / 0.49 | 0.73 / 0.59 | 0.75 / 0.63 |
| acceleration 1d: R² on (L, V, V lagged) / on (L, V) | 0.68 / 0.64 | 0.67 / 0.63 | 0.72 / 0.67 | 0.68 / 0.67 |
| acceleration 1w: R² on (L, V, V lagged) / on (L, V) | 0.74 / 0.73 | 0.76 / 0.75 | 0.72 / 0.71 | 0.76 / 0.75 |
| acceleration 2w: R² on (L, V, V lagged) / on (L, V) | 0.82 / 0.80 | 0.84 / 0.81 | 0.77 / 0.75 | 0.80 / 0.78 |
| acceleration 4w: R² on (L, V, V lagged) / on (L, V) | 0.78 / 0.73 | 0.79 / 0.72 | 0.81 / 0.78 | 0.84 / 0.80 |
| acceleration 5m/2h: R² on (L, V, V lagged) / on (L, V) | 0.94 / 0.85 | 0.94 / 0.87 | 0.84 / 0.63 | 0.84 / 0.63 |
| acceleration 30m/1d: R² on (L, V, V lagged) / on (L, V) | 0.76 / 0.72 | 0.76 / 0.72 | 0.70 / 0.70 | 0.66 / 0.66 |
| acceleration 2h/1w: R² on (L, V, V lagged) / on (L, V) | 0.64 / 0.49 | 0.64 / 0.49 | 0.73 / 0.59 | 0.75 / 0.63 |
| acceleration 1d/4w: R² on (L, V, V lagged) / on (L, V) | 0.74 / 0.69 | 0.72 / 0.68 | 0.76 / 0.71 | 0.74 / 0.72 |

**Verdict on acceleration:** it is a separate quantity, but not a stable one. Under the written rules it is
**dropped from A4** and recorded as "C.OG's second derivative is not separately measurable here at a fixed choice
of lag". Smoothing alone would not have dropped it.

**Build-up (fix 2): fails stability.** On 6.5-10% of the time. Flags agree only 0.27-0.66 (phi) across neighbouring
settings, so it is not kept as a variable. As a property of the reading (not a price outcome): for 30m and up, a
build-up is followed by the gap actually opening up within the next lag 18-26% of the time, against 14-20% when it's
off. A small lift, and none for the same-slot 5m pair.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| 5m/2h: on / phi (≥ 0.8) / gap opens next if on vs off | 6.5% / 0.31 / 18% vs 18% | 6.6% / 0.34 / 18% vs 18% | 6.5% / 0.27 / 16% vs 17% | 6.5% / 0.27 / 15% vs 18% |
| 30m/1d: on / phi (≥ 0.8) / gap opens next if on vs off | 8.7% / 0.51 / 24% vs 20% | 8.8% / 0.51 / 24% vs 20% | 9.5% / 0.60 / 23% vs 18% | 9.4% / 0.62 / 21% vs 16% |
| 2h/1w: on / phi (≥ 0.8) / gap opens next if on vs off | 8.7% / 0.52 / 25% vs 19% | 8.7% / 0.52 / 25% vs 20% | 9.6% / 0.63 / 23% vs 18% | 10.0% / 0.66 / 19% vs 15% |
| 1d/4w: on / phi (≥ 0.8) / gap opens next if on vs off | 9.1% / 0.56 / 26% vs 19% | 9.1% / 0.53 / 21% vs 19% | 8.9% / 0.53 / 21% vs 17% | 8.9% / 0.58 / 21% vs 14% |

**Forecast baseline (fix 3): available.** `analysis/output/forecast_history/<INSTR>.csv` has a causality-checked,
point-in-time σ for all four, with no missing values. Rows before 2020-08-24 come from the first walk-forward fold
(fitted in-sample), so the forecast baseline is cleanly out of sample only from 2020-08-24.

| | EURUSD | GBPUSD | GOLD | NQ |
|---|---|---|---|---|
| point-in-time σ history | 2016-03-28 → 2026-08-20 | 2016-03-28 → 2026-08-20 | 2016-03-29 → 2026-08-20 | 2016-03-29 → 2026-08-20 |
| out-of-sample from | 2020-08-24 | 2020-08-24 | 2020-08-24 | 2020-08-24 |

**What A4 would use under the written rules:** level and slope at every horizon; speed at 1d/1w/2w/4w and the 1d/4w
gap's speed (all four), plus 30m speed and the short gaps' speed on gold and NQ ("partly clock"). No acceleration, no
build-up. Open for the owner (book §12 questions): judge stability on smoothing only once a single lag is chosen
(C.OG question 2, "how do you take the derivatives")? That would keep speed and acceleration everywhere, but it is a
rule change made after seeing results and would be labelled so.

## C1: first calibration run (walk-forward)

**Market finding.** Script `scripts/vol-term-structure/c1_calibration.py` → `tables/c1_calibration_<INSTR>.json`.
Walk-forward: 12 test blocks of 6 months (2020-10 → 2026-08-20), each scored by a model calibrated only on the
3 years before it (the first blocks have ~2 years, because the percentiles need a year of history from 2017-10).
~41,000 checkpoint rows and ~1,000 first retouches per instrument in the test period. Score = how much better the
predicted odds are than the forecast alone (log-loss improvement, %), with a 95% session-bootstrap interval, the
number of blocks where it was positive, and the 2025-26 blocks on their own.

Changes from the brief, made before any result was read: (1) "neither" in O1 is judged within 4 hours (cut at 22:00)
so late checkpoints have a fair window; (2) the threshold sweep is replaced by a regularised model on the continuous
percentiles, so no threshold is tuned; the strength of regularisation is chosen inside each calibration window;
(3) an extra retouch outcome, "the open still holding 2 hours later", because the 75th-line target is rarely reached.
One fix after the first run, before any result was used: the regularisation was also shrinking the forecast's own
inputs, which made every layer look worse than it is. Forecast inputs are now almost unpenalised, so each layer is
judged only on what it adds. The first run's numbers are discarded.

**Lift over the forecast alone** (pooled % [95%] · blocks positive · 2025-26):

| Outcome | Layer | EURUSD | GBPUSD | Gold | NQ |
|---|---|---|---|---|---|
| Continue vs revert (next 4 h) | vol distribution | +1.0% [+0.7, +1.3] · 11/12 · 25-26 +1.1% | +1.1% [+0.7, +1.4] · 11/12 · 25-26 +1.4% | +1.0% [+0.7, +1.3] · 12/12 · 25-26 +0.7% | +1.6% [+1.2, +2.0] · 11/12 · 25-26 +2.6% |
|  | + speed | +1.0% [+0.7, +1.4] · 12/12 · 25-26 +1.0% | +1.0% [+0.6, +1.3] · 11/12 · 25-26 +1.3% | +0.7% [+0.4, +1.1] · 11/12 · 25-26 +0.6% | +1.7% [+1.3, +2.1] · 11/12 · 25-26 +2.8% |
|  | + acceleration | +0.7% [+0.3, +1.0] · 9/12 · 25-26 +0.7% | +0.9% [+0.5, +1.3] · 10/12 · 25-26 +1.2% | +0.4% [+0.1, +0.8] · 9/12 · 25-26 +0.3% | +1.7% [+1.3, +2.1] · 12/12 · 25-26 +2.7% |
|  | + open position | +0.7% [+0.3, +1.0] · 9/12 · 25-26 +0.6% | +0.9% [+0.5, +1.3] · 10/12 · 25-26 +1.1% | +0.5% [+0.1, +0.8] · 9/12 · 25-26 +0.3% | +1.7% [+1.3, +2.2] · 12/12 · 25-26 +2.7% |
| Vol expansion (next 2 h ≥ 1.5× forecast) | vol distribution | +4.8% [+3.8, +6.0] · 12/12 · 25-26 +5.7% | +5.0% [+3.7, +6.3] · 10/12 · 25-26 +6.6% | +3.9% [+2.9, +4.8] · 11/12 · 25-26 +3.2% | +9.7% [+8.0, +11.4] · 12/12 · 25-26 +11.9% |
|  | + speed | +5.9% [+4.7, +7.0] · 12/12 · 25-26 +6.0% | +4.7% [+3.4, +6.0] · 10/12 · 25-26 +5.9% | +4.0% [+3.0, +4.9] · 9/12 · 25-26 +4.7% | +10.5% [+8.6, +12.3] · 11/12 · 25-26 +13.0% |
|  | + acceleration | +5.1% [+4.0, +6.3] · 12/12 · 25-26 +5.7% | +4.6% [+3.2, +5.9] · 10/12 · 25-26 +5.3% | +2.9% [+1.8, +3.9] · 9/12 · 25-26 +3.7% | +9.9% [+7.9, +11.8] · 11/12 · 25-26 +13.2% |
|  | + open position | +5.1% [+3.9, +6.3] · 12/12 · 25-26 +5.6% | +4.7% [+3.2, +6.0] · 10/12 · 25-26 +5.4% | +2.9% [+1.8, +3.9] · 9/12 · 25-26 +3.7% | +9.9% [+7.9, +11.8] · 11/12 · 25-26 +13.2% |
| Where the day's range finishes vs the forecast lines | vol distribution | -1.1% [-1.9, -0.4] · 3/12 · 25-26 +0.0% | -0.7% [-1.3, -0.2] · 4/12 · 25-26 -0.7% | -0.9% [-1.4, -0.4] · 1/12 · 25-26 -1.0% | -0.3% [-0.9, +0.4] · 6/12 · 25-26 -0.0% |
|  | + speed | -2.0% [-2.9, -1.1] · 2/12 · 25-26 -0.4% | -1.3% [-2.2, -0.4] · 3/12 · 25-26 -0.8% | -1.8% [-2.6, -0.9] · 0/12 · 25-26 -2.9% | -1.1% [-2.0, -0.1] · 3/12 · 25-26 +0.3% |
|  | + acceleration | -3.0% [-4.2, -1.9] · 2/12 · 25-26 -2.0% | -1.9% [-3.0, -0.9] · 2/12 · 25-26 -1.5% | -3.1% [-4.1, -2.2] · 0/12 · 25-26 -4.1% | -1.9% [-3.1, -0.9] · 3/12 · 25-26 -0.3% |
|  | + open position | -3.0% [-4.2, -1.9] · 2/12 · 25-26 -2.0% | -1.9% [-3.1, -0.9] · 2/12 · 25-26 -1.5% | -3.1% [-4.1, -2.2] · 0/12 · 25-26 -4.1% | -1.9% [-3.1, -0.9] · 3/12 · 25-26 -0.3% |
| Open retouch: 75th line before the stop (strict fill) | vol distribution | -4.4% [-9.5, +0.5] · 4/12 · 25-26 +0.3% | -3.1% [-8.9, +0.8] · 5/12 · 25-26 -19.2% | +3.7% [-0.2, +8.5] · 7/12 · 25-26 +1.1% | +7.9% [+0.2, +15.7] · 5/12 · 25-26 -7.2% |
|  | + speed | -1.8% [-4.7, +1.2] · 7/12 · 25-26 +0.4% | -1.0% [-4.0, +1.4] · 6/12 · 25-26 -8.4% | +4.0% [-0.3, +9.1] · 7/12 · 25-26 +1.8% | +2.9% [-6.2, +11.7] · 4/12 · 25-26 -2.9% |
|  | + acceleration | -0.7% [-3.8, +2.5] · 7/12 · 25-26 +1.3% | +0.3% [-0.9, +1.8] · 5/12 · 25-26 -1.2% | +3.5% [-0.9, +8.8] · 7/12 · 25-26 +0.2% | +8.2% [+0.6, +15.8] · 4/12 · 25-26 -1.5% |
|  | + open position | -0.7% [-3.8, +2.4] · 7/12 · 25-26 +1.2% | +0.4% [-0.9, +1.8] · 5/12 · 25-26 -1.3% | +3.5% [-0.9, +8.8] · 7/12 · 25-26 +0.3% | +8.2% [+0.6, +15.8] · 4/12 · 25-26 -1.5% |
| Open retouch: open still holding 2 h later (strict fill) | vol distribution | -2.0% [-4.3, -0.3] · 6/12 · 25-26 +1.0% | +0.5% [-0.8, +2.5] · 5/12 · 25-26 -0.9% | -1.4% [-2.6, -0.2] · 8/12 · 25-26 -3.0% | +2.2% [-1.2, +5.8] · 6/12 · 25-26 +2.1% |
|  | + speed | +0.1% [-0.5, +0.8] · 6/12 · 25-26 +1.3% | +0.5% [-1.1, +2.9] · 3/12 · 25-26 +1.0% | -0.5% [-1.4, +0.4] · 6/12 · 25-26 -1.5% | +3.2% [-0.9, +7.7] · 7/12 · 25-26 +3.6% |
|  | + acceleration | -0.1% [-0.9, +0.9] · 5/12 · 25-26 +1.1% | +0.5% [-1.2, +2.8] · 4/12 · 25-26 +0.7% | -0.3% [-1.1, +0.5] · 5/12 · 25-26 -0.5% | +2.7% [-1.2, +7.2] · 6/12 · 25-26 +3.3% |
|  | + open position | -0.1% [-0.9, +0.9] · 5/12 · 25-26 +1.2% | +0.5% [-1.2, +2.8] · 4/12 · 25-26 +0.7% | -0.4% [-1.2, +0.5] · 5/12 · 25-26 -0.6% | +3.6% [-0.4, +8.0] · 6/12 · 25-26 +3.3% |

**What each layer adds on top of the previous one** (the "layer up" question):

| Outcome | What each layer ADDS on the one before | EURUSD | GBPUSD | Gold | NQ |
|---|---|---|---|---|---|
| Continue vs revert (next 4 h) | + speed | -0.00 [-0.16, +0.15] | -0.06 [-0.24, +0.11] | -0.30 [-0.49, -0.11] | +0.11 [-0.07, +0.29] |
|  | + acceleration | -0.35 [-0.45, -0.24] | -0.06 [-0.19, +0.07] | -0.28 [-0.41, -0.15] | -0.04 [-0.18, +0.09] |
|  | + open position | +0.00 [-0.01, +0.01] | -0.01 [-0.02, -0.00] | +0.01 [-0.01, +0.03] | +0.04 [+0.01, +0.07] |
| Vol expansion (next 2 h ≥ 1.5× forecast) | + speed | +1.11 [+0.50, +1.69] | -0.34 [-0.91, +0.22] | +0.09 [-0.61, +0.79] | +0.82 [+0.05, +1.59] |
|  | + acceleration | -0.76 [-1.19, -0.32] | -0.07 [-0.58, +0.44] | -1.13 [-1.65, -0.62] | -0.63 [-1.14, -0.17] |
|  | + open position | -0.03 [-0.15, +0.08] | +0.02 [-0.04, +0.08] | +0.00 [-0.02, +0.02] | +0.02 [-0.01, +0.05] |

**The map in plain numbers** (test period; % continue / revert / neither in the next 4 h, and % of next-2h vol
expansions). "Gap" = 30-minute vol vs daily vol, as a percentile of its own last year; "speed" = how fast that gap
is changing, as a percentile of its own last year (≥ 0.8 widening fast, ≤ 0.2 narrowing fast):

| Short gap (30m vs 1d) | Gap speed | EURUSD cont / rev / neither · expansion | GBPUSD cont / rev / neither · expansion | Gold cont / rev / neither · expansion | NQ cont / rev / neither · expansion |
|---|---|---|---|---|---|
| gap low | narrowing fast | 31 / 34 / 35 · 11% (n 4045) | 35 / 32 / 33 · 13% (n 4028) | 33 / 32 / 35 · 12% (n 3824) | 34 / 31 / 35 · 10% (n 3671) |
| gap low | steady | 33 / 34 / 33 · 11% (n 3330) | 34 / 34 / 32 · 12% (n 3495) | 32 / 32 / 36 · 11% (n 3429) | 33 / 32 / 34 · 10% (n 3461) |
| gap low | widening fast | 32 / 30 / 38 · 16% (n 231) | 30 / 36 / 34 · 14% (n 199) | 32 / 34 / 34 · 12% (n 160) | 23 / 30 / 47 · 9% (n 165) |
| gap normal | narrowing fast | 37 / 36 / 27 · 14% (n 3810) | 38 / 37 / 25 · 16% (n 3847) | 36 / 36 / 28 · 15% (n 3807) | 38 / 40 / 22 · 17% (n 3725) |
| gap normal | steady | 36 / 37 / 26 · 12% (n 18404) | 37 / 37 / 25 · 14% (n 18344) | 36 / 35 / 30 · 12% (n 19060) | 37 / 37 / 26 · 15% (n 18904) |
| gap normal | widening fast | 36 / 37 / 27 · 12% (n 3007) | 37 / 37 / 26 · 15% (n 3019) | 33 / 35 / 32 · 14% (n 2626) | 34 / 35 / 31 · 16% (n 2723) |
| gap high | narrowing fast | 46 / 37 / 17 · 35% (n 142) | 37 / 43 / 20 · 36% (n 138) | 45 / 37 / 18 · 33% (n 129) | 48 / 41 / 11 · 44% (n 154) |
| gap high | steady | 39 / 38 / 23 · 19% (n 3702) | 40 / 39 / 21 · 23% (n 3734) | 40 / 37 / 23 · 24% (n 3874) | 41 / 41 / 18 · 28% (n 4012) |
| gap high | widening fast | 40 / 39 / 21 · 24% (n 4482) | 40 / 41 / 19 · 26% (n 4361) | 41 / 36 / 23 · 26% (n 4104) | 42 / 40 / 18 · 28% (n 4136) |
| **all** | | 36 / 37 / 27 · 14% | 37 / 37 / 26 · 16% | 36 / 35 / 29 · 15% | 37 / 37 / 26 · 17% |

**The midnight-open retouch** (first retouch per session; entry at the open, stop 0.1 forecast-σ beyond, target the
75th line, after cost):

| Retouch (test period 2020-10 → 2026-08) | EURUSD | GBPUSD | Gold | NQ |
|---|---|---|---|---|
| first retouches | 1083 | 1101 | 1092 | 1032 |
| 75th line before stop, generous fill | 5.6% | 6.6% | 6.6% | 5.9% |
| same, strict fill | 5.4% | 6.6% | 6.2% | 5.7% |
| mean R after cost, generous | -0.15R | -0.13R | -0.11R | -0.13R |
| mean R after cost, strict | -0.20R | -0.14R | -0.18R | -0.15R |
| open still holding 2 h later (strict) | 26.9% | 24.9% | 29.3% | 27.1% |
| 75th line reached at all | 18.7% | 19.3% | 19.0% | 20.8% |

**What it says, against C.OG's message**

1. **"A significant increase in short-term vol relative to the longer-term baseline… an indication of a developing
   vol event": supported on all four.** When the short gap is high, the next 2 hours are a vol expansion about 19-28% of
   the time against about 9-14% when it is low, and the state predicts expansions 4-10% better than the forecast in
   almost every block (NQ strongest, 12/12 blocks, stronger in 2025-26). This is the clearest market finding so far.
2. **"Pre-positioning before large breakouts or large mean reversion": the state says a move is coming, not yet
   which way.** Continue-vs-revert odds improve about 1-1.6% on all four, positive in 11-12 of 12 blocks and holding in
   2025-26 (gold weakest). Most of that is "neither" falling (from about a third when the gap is low to about a fifth or
   less when it is high): price resolves one way or the other. The tilt between continuation and reversion is small (a few points,
   continuation slightly ahead for gold, EURUSD and NQ when the gap is high).
3. **The layers:** the vol distribution (level and gap per timeframe) carries almost all of it. Speed adds a little
   on vol expansion for EURUSD and NQ (+0.8-1.1%). **Acceleration adds nothing and often subtracts** on every outcome.
   The open position adds nothing at checkpoints.
4. **Where the day's range finishes:** the state adds nothing to the forecast plus the range so far (slightly worse
   on all four). The forecast already has this.
5. **The retouch:** as traded here (tiny stop, far target) it reaches the 75th line first only 5-7% of the time,
   mean -0.11 to -0.20R after cost, and the open still holds 2 hours later 25-30% of the time. ~1,000 events per
   instrument is too few for the vol state to show a steady improvement (block results swing widely); NQ leans
   positive on "open holds 2 h" (+2 to +3.6%, interval crosses zero). Not resolved.

**Next (needs go):** C2 = direction. The state reliably says "a move is coming"; C.OG's claim is that its
characteristics say which way. C2 keeps the vol distribution layer and asks which way, adding the price side: the
move so far (from the open and over the last 1-2 h) against each timeframe's vol, the gap's position when price is
already extended, and the 4-week regime split. The retouch gets a separate look with wider stops (stop size in vol
units is itself a vol question).

## C2 (2026-12-01): which way and how big, at line touches and gap jumps

### C2 outcome (2026-12-01). Market finding, exploratory walk-forward (12 six-month test blocks, 2020-10 to 2026-08-20)

Run time about 5 minutes per instrument (events are far fewer than C1's checkpoints). Test-period events per
instrument: about 1,700-2,100 first line touches and 1,420-1,470 gap jumps. Lift = log-loss improvement over the base
model (forecast + time + line/side), pooled, 95% session-bootstrap interval, blocks positive out of 12.

**1. What happens at a first line touch (plain shares, test period, no model).** These come from the forecast lines
alone, and they lean in opposite directions:

| | p50 line → p75 first (breakout) | → back to the open first | neither in 4 h | p75 line → p90 first | → back to p50 first | neither |
|---|---|---|---|---|---|---|
| EURUSD | 35% | 20% | 45% | 28% | 35% | 37% |
| GBPUSD | 35% | 21% | 44% | 30% | 37% | 33% |
| GOLD | 33% | 21% | 47% | 30% | 35% | 36% |
| NQ | 35% | 26% | 40% | 30% | 36% | 34% |

At the median line, carrying on to the 75th line beats a full return to the open. At the 75th line, falling back to the
median beats reaching the 90th. (The distances differ: p50→p75 is shorter than p50→open, so this is a
description, not an edge.) In a high 4-week vol regime gold and NQ break out from p50 less often (29-30% vs 36-38%).

**2. Which way at the line: the vol state adds almost nothing.** Full-model lift: EURUSD −0.45 [−1.26, +0.32],
GBPUSD −0.05, GOLD −0.06, NQ +0.68 [−0.43, +1.70] (10/12 blocks; NQ speed layer +1.04 [+0.25, +1.81]). No regime or
line split changes that.

**3. Which way after a gap jump: small and real on three of four.** Lift from the vol distribution layer: EURUSD
+0.70 [+0.34, +1.10] (11/12), GOLD +0.72 [+0.12, +1.56] (9/12), NQ +1.13 to +2.09 with speed/price (10/12; 2025-26
+3.5 to +4.4), GBPUSD −0.48 (no). Price side adds nothing on top. When the full model leans hardest to breakout it is
overconfident (predicts ~55%, gets 45-49%), so the tilt is real but small.

**4. Vol expansion after a line touch: the biggest result so far.** Will vol keep expanding over the next 2 hours after
price reaches a line? Full-model lift EURUSD +11.8 [+8.2, +15.4] (12/12), GBPUSD +12.2 [+9.1, +15.1] (12/12), NQ
+12.4 [+8.5, +16.5] (11/12; p75 line +18.0; high 4w regime +19.2), GOLD +3.5 [−0.2, +6.8] (8/12). Most of it comes
from the **price side**: how far price moved in the last 1-2 hours measured in forecast-σ units, i.e. how hard it
arrived at the line relative to what the forecast expected. It holds in 2025-26 (EURUSD +13.8, GBPUSD +19.7, NQ
+19.3). Vol expansion after a gap jump: NQ +10.4 [+5.6, +15.0], EURUSD +4.5, GBPUSD +3.8, GOLD +1.1 (not clear).

**What it says, against C.OG's message.** Outcome (b) of the brief: the vol finding is stronger at the moments his
words point to (arriving at a line, a regime jump), and direction is weak. At the line the state tells you **how big
the next stretch is likely to be**, mainly from how fast price got there against the forecast's vol, not which way it
goes. After a gap jump there is a small directional lean on EURUSD, gold and NQ. That is consistent with "pre
positioning before large breakouts or large mean reversion": the layer says *large*, the other layers have to say
*which*. Gold is the weakest on the vol side throughout.

**Caveat.** Exploratory calibration with layer choices made in-sample per block; not a confirmed result. A confirmation
needs its own pre-registered step on untouched data (the lockbox stays untouched until then).

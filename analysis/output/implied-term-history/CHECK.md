# Implied short- vs long-dated vol: history and power check (2026-12-30)

Owner decision 2026-12-30 (`plans/OWNER_DECISIONS.md`). Inventory only: no feature built, no outcome read, nothing scored.
The question it serves: the options market's own short-dated vs longer-dated implied vol (dislocation on the implied
surface), the implied analogue of the realised short-vs-long gap, tested under the strong-control standard
(`vol-surface-volume-time`, book section 38). Information layer, size only.

## What exists

| market | short-dated | longer-dated | clean daily history | intraday |
|---|---|---|---|---|
| S&P 500 | VIX1D (2022-05-13), VIX9D (2011-01-04) | VIX (1990), VIX3M (2009-09), VIX6M (2008), VIX1Y (2007) | 2011 → 2026-10-21 (files need a free refresh to today); 0 gaps, 0 duplicates | VIX 30-day only, 1-minute, 34 days (Yahoo capture since 2026-11-12) |
| Nasdaq (NQ) | none short: settlement-inverted front expiry median 50 days (monthly options only; 6% of days under 10 days) | iv30, iv90 (CME settlements, 2020-09-08 → 2026-09-04, 1,508 days, 0 missing); VXN 30-day (2009) | iv30 vs iv90 only, 2020-09 → 2026-09; QuikStrike per-expiry from 2026-07-30 | VXN 30-day only, 1-minute, 32 days |
| Gold | none | GVZ 30-day (2009); CME CVOL 30-day (2016) | no term structure before QuikStrike (2026-07-30, about 95 sessions) | FOP 15-minute capture since 2026-12-10 |
| Euro | front expiry median 21 days (19% of days under 10) | iv30, iv90 (CME settlements, 2020-09-08 → 2026-09-04, 1,511 days, 0 missing) | front / 30 / 90, 2020-09 → 2026-09, QuikStrike bridge 2026-07-30 → 2026-12-29 | FOP 15-minute since 2026-12-10 |

Strong-control inputs for S&P: OANDA SPX500 M1 from 2016-01-04, forecast history from 2016-03-29, release calendar
2014-01-02 → 2026-07-02 (US majors extended to 2026-12 in BE1).

## Enough history to test (same walk-forward: 3-year calibration, 6-month test blocks, halves)

| market | verdict | why |
|---|---|---|
| S&P 500, daily | **PASS (history)** | 9-day vs 30-day vs 3-month for 15 years; the control limits the test to about 2020-10 → 2026, roughly 1,450-1,550 test days, the same span as the realised tests |
| Nasdaq, daily | **PARTIAL** | only 30-day vs 90-day (no short-dated tenor); 3-year calibration leaves about 2023-09 → 2026, roughly 800 test days |
| Euro, daily | **PARTIAL** | front (about 3 weeks) vs 30 vs 90 days; same span as Nasdaq, about 800 test days |
| Gold | **FAIL** | no implied term structure before July 2026 |
| Any market, intraday | **FAIL** | 30-day indices only, 3 to 5 weeks of captures; no intraday short-dated history |
| Speed of the implied surface | **S&P daily only** | needs the same daily series; nowhere intraday |

## Power

Not measurable from the files on hand: every earlier power figure is for intraday rows (many rows a day). A daily test
has one row a day, so its noise will be larger than the intraday 0.09-0.15% (A1); how much larger needs a power-only
run on daily rows (random columns and a planted signal, as A1), which is the owner's call.

## Already on the record (S&P front of the curve)

- `vix-inversion` (VALIDATED, 2026-09-17): VIX above VIX3M is followed by a wider week (range, first day of inversion).
- `vol-curve-front` (VALIDATED): VIX9D / VIX tells whether the production NQ / SPX range lines are too tight or too wide.
- Market-state flags (VIX inverted, VIX9D front dear / calm) on top of persistence + implied-vol lines: 0.9926 against a
  0.99 bar, not passed; "persistence + IV already carries most of what the flags measured".
- `event-vol-ramp` (UNDERPOWERED): the rise in VIX9D / VIX before releases (its speed).

None of these used the strong control (recent intraday realised vol + clock + releases + forecast) or the big-move
outcome; a new test would be that version, and would have to say why it is not a re-run.

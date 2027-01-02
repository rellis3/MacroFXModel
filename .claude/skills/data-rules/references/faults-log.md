# Data faults, contradictions and stale docs

The authoritative fault table is `plans/DATA_SPEC.md` §5. This file mirrors it in one line each, plus the
contradictions found between docs and code. Add new entries at the bottom of the right table, dated.

## Faults (mirrors DATA_SPEC §5)

| # | Fault | State |
|---|---|---|
| 1 | `*_d1.parquet` are UTC days with Sunday stubs | Research uses NY-close bars. IV-adjusted refit switched 2026-10-06 (`js/forecastLadderIvAdjParamsNY.js`); old widths ran ~10% too wide |
| 2 | Live index σ from Yahoo vs research OANDA | Fixed 2026-10-06 for SPX500/US30/US2000/DE30/UK100 (OANDA NY-close for ladders) |
| 3 | vol_session audits after London midnight recorded the next session (6 of 15) | Fixed cf47b9a0. Bad records stay; readers skip them via `auditUsable` |
| 4 | vol_session `oc` is signed | Documented; readers take abs |
| 5 | Calendar proxy ends 2026-07-02 | open |
| 6 | `inverseVolWeights` (`js/levelAtlasVoteReview.js`) uses full-sample variance (lookahead) | open |
| 7 | Local M1 cache ends 2026-08-21 (DE30/UK100 a day earlier) | open; past that is the H-A holdout anyway |

## Incidents

| Date | What | Lesson |
|---|---|---|
| 2026-08-16 | A local test run without `--as-of` used live R2 credentials and overwrote 41 motif trade-log records (`AnalogML/fix_r2_corruption_20260816.py`) | Never track or score locally with live R2 credentials |
| 2026-08-18 | Truncated `analogml/m1/` objects (chfjpy, euraud, eurjpy, gbpcad, gbpjpy, nzdusd) from non-atomic writes and racing loops (`AnalogML/purge_corrupt_m1_cache_20260818.py`) | Atomic writes and guarded reads, now in `refresh_m1.py` |
| 2026-08-24 | Gold pip 0.1 in `js/utils.js` and `levels.js` | Canonical 1.0, delegated to the registry |
| 2026-09-16 | eurusd/gbpusd/audusd parquets with 8 columns (BAM) collapsed every row to 1970 in `loadM1ForPair` | Fetch with `--price M` |

## Contradictions between docs and code (as of 2026-10-12)

1. `scripts/fetch_m1_oanda.py` defaults to `--price BAM`, and its docstring says the JS reader uses `row[5]`. The loader
   reads the last column. Use `--price M`.
2. DATA_SPEC fault 7 and the lockbox point at `AnalogML/refresh_m1.py` for top-ups, but that writes
   `AnalogML/data/m1/`, not the research cache. The holdout-safe downloader is `scripts/fetch_m1_forward.py` →
   `data/m1_forward/`.
3. Cache end date is given as 2026-08-21 (DATA_SPEC, lockbox) and 2026-08-20 (IEP prereg, fetch_m1_forward).
   `MD files/CLAUDE.md` says the R2 parquet was capped at 2026-05-21 on 2026-09-08. Check the actual last bar.
4. `fetch_m1_oanda.py`'s docstring says `OANDA_ENV` defaults to `live`; the code defaults to `practice`.
5. `bucketM1IntoSessions` defaults to a 22:00-UTC boundary, not London.
6. `calendar_events.csv` and the ForexFactory archive use different impact taxonomies.
7. `MD files/CLAUDE.md` is not at the repo root, so it isn't auto-loaded by Claude Code despite its header.
8. The blueprint's layer-1 list says the IV-adjusted re-check is "pending" and late audits were "6 of 14". DATA_SPEC
   says switched 2026-10-06 and "6 of 15". Trust DATA_SPEC.
9. `PIP_CALCULATION_FIX.md` is stale (2025-04). Use the registry.
10. 2026-10-17: net liquidity was computed in mixed units across the repo. WTREGEN is $ millions like WALCL (only RRPONTSYD is $ billions); the 2026-07-02 fix assumed otherwise and produced ≈ −TGA. Use `js/netLiquidity.js`. See DATA_SPEC §5 #8 for which banked results need re-running.
11. 2026-10-18: `calendar_events.csv` holds 46,095 exact-duplicate rows (of 102,759; spread 2014 → 2026-07-02). Date tags are unaffected; anything that COUNTS events (frequency, events per day, surprise averages) is inflated. `load_calendar()` in `scripts/calendar/fetch_nasdaq_calendar.py` drops them; the file itself is left as is so banked results stay reproducible.
12. 2026-10-18: OANDA no longer provides order books (owner). `scripts/fetch_oanda_books.py` and the `oanda_book_history_v1` notes describe a dead source.
13. 2026-10-19: feature-store `px_d1_*` FX/gold have Saturday/Sunday rows 2002-2013 (DATA_SPEC §5 #9). Count trading days on weekdays only before annualising or setting a day horizon; `runStudy` does not filter them yet.
14. 2026-10-19: the range-line Monday ladder is a day off in one place per season: the backtest at `boundaryHour 0` uses Sunday's stub as Monday; the live bot at 23 (BST) uses the London Tuesday session and keeps last week's range on Tuesday. Design: Monday's own session, last week's on Monday. See DATA_SPEC §5 #10. **Fixed 2026-10-24** in all three places, then the range line moved to London midnight on the London calendar (`'Europe/London'`) everywhere: never encode London midnight as a fixed UTC hour.
15. 2026-10-20: the OI research book's daily targets (`fwd_hi_1d`/`fwd_lo_1d`) come from UTC D1 files, so Friday targets the Sunday stub, and they pair OI(D) with session D+1 although OI(D) is published mid-way through D+1. Use New York-close M1 sessions and OI(D) → session D+2. See DATA_SPEC §5 #11.
16. 2026-10-24: Yahoo chart API daily dates differ by asset class. FX pairs (`=X`) are stamped ~23:00 UTC and belong to that UTC date: adding the London `gmtoffset` makes them one day late (EURUSD vs DX-Y.NYB same-day corr fell from -0.75 to -0.04). Asian indices are stamped 00:00 local (15:00 UTC the day before) and need the local date. Yahoo also repeats the live bar under the last close's date; keep the last value per date. Rule implemented in `scripts/market-review/fetch.py` `yahoo()`. Also re-confirmed: Nasdaq `economicevents?date=D` holds day D-1 (the earnings endpoint does not).
17. 2026-10-31: correction to 16. Yahoo FX daily bars are stamped at the bar END (London midnight), so the UTC date is right in BST and a day late in GMT. Use the London date of (stamp − 1 minute). DATA_SPEC §5 #18.
18. 2026-10-31: `fetchD1Aligned` London bars were labelled a day early in BST and kept the Sunday stub (fixed; DATA_SPEC §5 #13). Pass `to` for the lockbox: it is a live fetch.
19. 2026-10-31: do not copy a bootstrap into a study. Use `analysis/lib/eventBootstrap.mjs` for event-vs-control; the copied `drawBlock` gave zero-width intervals at n ≤ 10 (DATA_SPEC §5 #14).
20. 2026-10-31: `forge/vol.py` event tags were one session late in BST and `load_daily` emitted Sunday sessions in clock-gap weeks (fixed; #15). Re-key any london22 index with `forge.vol.london_date()` before an exact-date join. Live ladder event multipliers need a refit.
21. 2026-10-31: `cot_weekly.csv` is in pair terms for JPY/CAD/CHF; read `analysis/output/cot-crowding-programme/COT_WEEKLY_README.md` (#16). `FeatureStore.at()` now returns the newest period, not the newest publication (#17). GlobalLiquidity units and monthly lags fixed (#19). Weekend London keys are not sessions anywhere (#20).
- 2026-11-01: **FRED's public CSV (fredgraph.csv) returns HTTP 503 to the default `node` user-agent.** Every keyless
  FRED read on the server failed silently. Fixed with a named user-agent (`_FRED_CSV_HEADERS` in server.js).
  2026-11-28: the research scripts in `analysis/*.mjs` had their own header-less `fredCsv` copies; use
  `analysis/lib/fredCsv.mjs` (named UA, throws on non-200 or empty) instead of copying one.
- 2026-11-01: **FRED serves the ICE BofA HY OAS (BAMLH0A0HYM2) from 2023-10 only**, through both the API and the CSV
  (ICE licensing). For a long credit regime, use BAA10Y (committed in `analysis/output/cog_yield_dir/fred/`, feature
  `credit_baa10y`).
- 2026-11-01: edges-by-regime v1 used Yahoo cash-index OHLC although committed NY-close D1 from M1 exists
  (`oi_research_book/data/gex_range_es/*_nyclose_d1.parquet`). Superseded by v2. Check
  `plans/MARKET_STATE_ENGINE_PLAN.md` §0b before fetching anything.
- 2026-11-07: NT8 1-minute bars (`analysis/output/nt8/`) are end-stamped: the 09:30 New York minute carries the label 09:31 (median volume spikes on 09:31 and on 16:00, for NQ, ES, GC, CL). Move stamps back one minute before cutting sessions. Studies on these bars before this date were not audited for it (`forge/FAILED_AUCTION_VOLUME_PREREG.md` A1).
- 2026-11-13: NT8 continuous futures (ES/NQ/YM/RTY at least) miss ~6-week runs inside contracts in 2018 and 2024-26 (~40% of 2024-25 days); and a 09:30-16:00 ET cut keeps US-holiday Globex sessions (last bar 13:00). DATA_SPEC #24. Check `bdate_range` coverage before trusting an NT8 day count.
- 2026-11-15: cause of the NT8 holes found and fixed for ES/NQ/YM/RTY: 40-day BarsRequest chunks sometimes return only their first hour with NoError. `CHUNK_DAYS` = 7; `nt8_bridge/nt8_gapfill.py <ROOT>` re-pulls thin weeks (other roots still need it). Studies scored on the holed files are RE-RUN rows in the register.
- 2026-11-18: after the 2026-11-15 gapfill, the first 3-4 days of each old NT8 hole window are still empty on every root checked (NQ, ES, YM, RTY, GC, 6E; e.g. 2024-04-23..26): 37 NQ London sessions in 11 clusters. Gapfill does not recover them. `forge/data_screens.py <SYM>` lists them as `missing`. DATA_SPEC #24.
22. 2026-10-26: `analysis/output/cot-crowding-programme/prices_daily.csv` has 34 duplicate (date, sym) rows on US 4 July holidays, and its Yahoo `=F` futures are not back-adjusted, so roll days jump (162 moves over 6σ, mostly commodities). Drop duplicates before pivoting; report results with roll-jump days removed. See DATA_SPEC §5 #25.
23. 2026-10-26: `calendar_events.csv` summer 2014-2015 ECB/BoE times are one hour late (no DST); BoE rows include the unscheduled 2020-03-11 and 2020-03-19 decisions. See DATA_SPEC §5 #26.
24. 2026-11-28: the §5 #9 weekend rows were in the index `px_d1_*` too (SPX500 45, NAS100 43), not only FX/gold. `build_oanda_d1` now drops weekend dates (`drop_weekend_rows`); the real `features/` store needs a rebuild.
25. 2026-11-28: re-runs after #14/#15/#16/#18 done on branch wf2/rerun-b (`analysis/output/rerun-2026-11-28/RESULTS.md`). mv-dispersion-range is no longer validated; the ladder refit is side by side, not live.
26. 2026-11-28: `forge/vol.py` gained the `har_rv_log` estimator after the live ladder fit (cdd63ddd, 2026-09-15). A bare refit picks it everywhere, so pin the estimator set when isolating a fix.
27. 2026-11-28: ForexFactory archive 2023+ summer rows: `ff_calendar.apply_rule` dates placeholder rows a day early (stamp still +04:30 after Iran dropped DST); real-clock rows stamped +04:30 are 1 h early. Use the raw string's date; add 60 min to real clocks. `surprise_backfill.json` placeholder rows sit the evening before. See DATA_SPEC §5 #27.
28. 2026-12-16: `calendar_events_nasdaq.csv` writes large counts in scientific notation (`1.661e+06`) and `econSurprise.parseCalNumber` truncates them to the mantissa (1.661). The surprise SIGN is safe, every magnitude is not. Use `js/core/deskDay.js parsePrint()` (or handle the exponent yourself) before using an actual/consensus magnitude from that file. Same file: some MoM/YoY pairs print under one event name at one minute and can only be told apart by scale. See DATA_SPEC §5 #28.
29. 2026-12-17: the line-system tick engine's **no-tick fallback is the worst-case ordering** (adverse extreme first), and it was scored as if it were a backtest. `line-system-portfolio-scan` / `line-system-cfd-scan` ran at 0% tick coverage on every market they had no warm cache for, and the cells printed `NULL` (missing shuffled controls left `fake_p95` NaN, failing G3 silently). Check `coverage` and `fake_means` before reading any cell from these engines; `MIN_COV` now stamps thin cells `INVALID`. See DATA_SPEC §5 #29 and `analysis/output/line-system-portfolio-scan/RUN_INVALID.md`.
30. 2026-12-22: QuikStrike DTE on our own captures is rounded: index options read one day too many (today's 16:00 expiry = 1), gold weeklies land either side, FX is right. Date expiries from the contract code or use `fix_dte` in `scripts/near-atm-oi-range/build.py`. DATA_SPEC #30.
31. 2026-12-22: own-capture OI strikes are shifted by the wrong futures month's basis around quarterly rolls (FX the week after quarterly option expiry, index the week of futures expiry), by 0.2 to 2.7 day-moves. Check `bookUnderlying` against `basis`. DATA_SPEC #31.
32. 2026-12-24: NT8 futures files had missing days (stub minute file, ticks present; or no weeks before a roll) and FDAX / BTC / MBT days copied from the previous contract. Repair with `nt8_bridge/nt8_holefill.py`; check a root for short days before using 2026 bars. DATA_SPEC #32.
- 2026-12-25: NT8 continuous futures, `_ratio` files: rolls where the two contracts share no earlier bar are given ratio 1.0, leaving a false price jump (GC 27 of 108 rolls, 6E 6, SI 7, HG 8, 6J 6, CL 4). DATA_SPEC §5 row 33. Open.
34. 2026-12-28: a line price has ALREADY passed when it becomes known is not a touch. `analyseRangeWindow` counts it and fills at the line; it made the range-line book (+0.13% a trade) and `range-ladder-placebo-confirm` (+2.92pp). Require the touch bar to open on the near side, and run the method on a random path before believing a line-versus-shifted-line gap. DATA_SPEC #34.
35. 2026-12-28: Yahoo daily FX opens are the 00:00 UTC price all year, so the "London-midnight" studies (midnight-daily-bias-backfill, macro-input-horizon-map and its confirm, the swing tests built on them) are 01:00 London in summer. No lookahead; about 0.001 on the F5-h3 gross. For midnight fills use OANDA M1 at London 00:00 (`data/m1_bidask`, 2016-10 on). DATA_SPEC #35.
36. 2026-12-30: the live chosen forecast read Yahoo cash bars for five indices and NQ=F for the Nasdaq, not the OANDA NY-close bars it was tested on (loss 1-13% worse); NQ=F also jumps at every roll, and after 18:00 New York Yahoo overwrites the finished day with the new session. Forward index records before this date are on the wrong bars. DATA_SPEC #36.
37. 2027-01-01: `features/surprises.parquet`: rows stamped 19:30/20:30 UTC are dated the day before the release (46% of rows, nearly all payrolls), and there are no rows from about April 2025 to September 2026. See DATA_SPEC §5 #37.
38. 2027-01-01: `features/fed_tga` and `fed_reserves` switch from billions to millions on 2025-11-12. See DATA_SPEC §5 #38.
39. 2027-01-02: every Monday's live vol forecast (at least 2 Nov to 28 Dec 2026) was tagged a quiet day because the one-week calendar file had not turned over on Friday night; its lines are 2-8% narrow. Fixed the same day; old Mondays stay as made. DATA_SPEC #39.

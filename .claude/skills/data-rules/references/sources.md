# Data sources: where data lives and how it gets there

Env var **names** only (never print values): `OANDA_KEY`, `OANDA_ENV`, `OANDA_ACCOUNT_ID`, `R2_ACCESS_KEY`,
`R2_SECRET_KEY`, `R2_BUCKET` (+ `R2_ENDPOINT`, `R2_KEY_PREFIX` in JS), `FRED_KEY`. OANDA is reachable from Railway but
returns 403 from the sandbox; use `railway run …` where a script says so.

**In a cloud session the M1 caches are usually absent.** The SessionStart hook runs `scripts/r2_download.py`, which
exits with an error if the R2 vars are unset. Check `ls VolRangeForecaster/data/m1` before assuming data exists, and tell
the user if it doesn't rather than silently switching source.

## M1 price history

| Store | Path | Schema | Filled by |
|---|---|---|---|
| Research M1 (FX + gold) | `VolRangeForecaster/data/m1/{pair}_m1.parquet` | `open, high, low, close` f64, `volume` i64, `time` (UTC naive); BAM files add `bid_*`/`ask_*` **after** `time` | `scripts/r2_download.py` (R2 `r2-storage`, `m1/{pair}_m1.parquet`; 26 instruments; skips files > 10 KB, so it **never refreshes**), `scripts/fetch_m1_oanda.py` (`--years 5`, **use `--price M`**, `--no-upload` to avoid R2 writes), legacy `scripts/download_m1_parquets.sh` (gdown) |
| Index M1/H1/H4/D1 | `portfolioBacktest/cache/` (~2.4 GB, gitignored) | — | copied in by hand; `forge/vol.py` `INDEX_PAIRS = nq, spx500, de30, uk100, us30, us2000` |
| AnalogML M1 | `AnalogML/data/m1/{pair}_m1.parquet` | DatetimeIndex `datetime` (tz UTC), OHLCV | `AnalogML/refresh_m1.py` (incremental, atomic writes, mirrors to R2 `analogml/m1/`). Split from the research dir on 2026-08-17 after a schema collision; **it does not top up the research cache** |
| Bid/ask history (2026-10-20) | `data/m1_bidask/<key>_m1.parquet` (34: 28 FX, gold, nq/spx/dow/dax/uk100/us2000; 2016-10 -> 2026-10-19, ~2.9 GB, gitignored) | research schema + `bid_o..bid_c, ask_o..ask_c` AFTER `time` | `railway run python scripts/fetch_m1_oanda.py <keys> --price BAM --no-upload --years 10 --out data/m1_bidask`. OANDA **practice** pricing, standard spread-only account (no commission) - not the MT5 broker. Quality: `python scripts/costs/check_bidask.py` -> `analysis/output/costs/BIDASK_QUALITY.md` (all 34 clean: 0 crossed/zero/dup; mid = research mid on 100% of minutes). Spread widens over the decade (GBPNZD 3.8p 2021 -> 8.7p 2026), so price fills at their own minute, never a flat table. Rows after 2026-08-21 are lockbox. **Online copy (2026-10-20):** R2 `r2-storage/bid-ask/` (`m1/` these files, `oanda-pull/` the local `Oanda Parquet Files/Bid and Ask` spread_open/close pull + `instrument_meta_log.parquet` financing snapshot, `quality/`, `manifest.json` with sha256 per file); publish with `railway run python scripts/costs/upload_bidask_r2.py` (writes under `bid-ask/` only, skips same-size objects) |
| Bias-backtest data (2026-12-22) | `data/pit_macro/us/*.csv` (ALFRED first prints + same-release prior), `data/pit_macro/oecd/*.csv` (OECD first prints, G10 from 1998-08; `EA.csv` stitched), `data/costs/financing_daily.parquet` (OANDA financing 2004 on: observed from 2026-09-20, modelled before), 7 more bid/ask instruments (silver, platinum, oil, wti, natgas, copper, jp225) | see `plans/BIAS_BACKTEST_DATA.md` | `scripts/backtest_data/fetch_us_first_prints.py` (railway run), `scripts/backtest_data/fetch_oecd_first_prints.py`, `scripts/costs/financing_model.py`, `scripts/costs/merge_bidask_tail.py`. Traps: OECD `known_by` is a month-level floor; `real_first=0` rows are revised history; FRED's fredgraph drops a bare `Mozilla/5.0` user agent and resets Python's urllib (curl without a UA works); OANDA financing history has all-zero placeholder days |
| Bias-backtest data, step 2 (2026-12-23) | `data/pit_macro/jp/mof_weekly.csv` (MoF weekly flows 2005-), `data/pit_macro/jp/jpx_weekly.csv` (JPX investor type 2016-), `data/pit_macro/eu_surveys/` (EC surveys 1985-, the ifo stand-in) | `scripts/backtest_data/fetch_japan_flows.py`, `fetch_eu_surveys.py`; see `plans/BIAS_BACKTEST_DATA.md` | use `released`/`known_by`, never the week or month itself; JPX file layout changed 2026-09-14 (parser handles both); ifo.de blocks scripts |
| Holdout forward block | `data/m1_forward/<sym>_m1.parquet` + `manifest.json` | as AnalogML + bid/ask | `railway run python scripts/fetch_m1_forward.py`: post-2026-08-20 bars, download only, never scored |
| Nightly tail | R2 `m1-tail/{key}.json` | — | merged automatically by `loadM1ForPair` (lockbox risk, see `lookahead-and-oos.md`) |

`fetch_m1_oanda.py` notes that mid OHLC is not the exact midpoint of bid/ask; take spread from the raw bid/ask columns.

## Daily bars

- Live σ: OANDA `granularity=D`, 800 bars, 17:00 NY (`fetchD1Aligned` in `js/volBacktestEngine.js`).
- Research σ: NY-close bars from M1. `node scripts/rangebook/ny_close_d1.mjs NAME:fileKey ...` →
  `analysis/output/ladder_candidates/d1/<NAME>.json` (`[{d,o,h,l,c}]`, n ≥ 60).
- **Not for σ:** `VolRangeForecaster/data/m1/*_d1.parquet` (UTC days with Sunday stubs).

## Implied vol and options

- CME settlement IV inversion: `oi_research_book/data/iv_daily_{aud_usd,eur_usd,gbp_usd,nas100_usd,usd_cad,usd_chf,usd_jpy}.parquet`
  (2020-09 →). Also `gamma_iv_*`, `surface_*`, `wall_summary_*`, `daily_master_*`. Built from R2 `OI Data/*.csv` by
  `oi_research_book/scripts/01_build_daily_dataset.py`.
- OI archive: `OI Data/NAS100_USD.csv` (1,521 days).
- CBOE: `analysis/surfaces/cboe/`, refreshed by `python scripts/data/fetch_cboe_vol_indices.py` (no key; never shrinks
  a file). 21 indices since 2026-10-21: VIX term (VIX1D/9D/VIX/3M/6M/1Y), VXN, VXD, RVX, VVIX, SKEW, **VXTLT** (20+y
  Treasury ETF implied vol, 2004 →: the free rates-vol series next to Yahoo `^MOVE`), GVZ, OVX, VXSLV, VXGDX, VXEEM,
  VXFXI, VXEWZ, VXAZN, VXAPL. Layout is Cboe raw: 5-col `DATE,OPEN,HIGH,LOW,CLOSE` (use CLOSE) or 2-col `DATE,<SYM>`
  (GVZ, OVX, VVIX, SKEW, VXTLT). Dates are **MM/DD/YYYY**. EVZ (euro FX vol) is withdrawn (AccessDenied).
- **Implied-vol term archive** (2026-10-21): `analysis/output/iv_term/iv_term_daily.csv`, rebuilt by
  `python oi_recon/iv_term_archive.py` from every QuikStrike `*_rawIVTerm.tsv` on the capture laptop (`oi_recon/out/`
  is gitignored, so this CSV is the durable copy). CME settlement vol per expiry (ATM strike, future, straddle, iv,
  iv_prior, OI), one row per trade date x product x expiry. FX majors, gold, NQ/ES/YM/RTY from 2026-07-30; commodities
  from 2026-10-02; rates (SR3/ZN/ZT, `run_secondary.py --rates`) once their pids are learned. `stale=1` = vols
  identical to the previous trade date. This is our own forward CVOL-style record; CVOL history itself is licensed
  (DataMine) and cmegroup.com blocks scripts.
- Live: QuikStrike capture. GVZ is also fetched from FRED in the HAR-IV shadow.
- **Cboe full chains (2026-10-19 →)**: R2 `cboe_raw/<SYM>/<YYYY-MM-DD>.json`, every contract once a day after the close
  (server.js `_cboeRawArchiveTick`, flag `cboeRawArchive`) for SPX, NDX, RUT, DJX, XSP, VIX, SPY, QQQ, IWM, DIA, GLD, SLV,
  USO, TLT, HYG, FXE, FXY, UUP (~11 MB/day). KV `cboe_raw_<SYM>_<date>` only as the no-R2 fallback (indices). Read via
  `/api/cboe-raw?sym=QQQ&date=`. `open_interest` is the start-of-day (prior-close) figure; prices/IV/greeks are the
  15-min-delayed close. No history before the first capture. ETF options dominate equity dealer gamma (QQQ ≈ 3× NDX,
  ≈ 17× CME NQ on 2026-10-16): a CME-only or index-only gamma read is a small slice.

## Economic calendar

- `calendar_events.csv` (root): 102,760 rows, `date,datetime_raw,country,ccy,impact,event,actual,previous,consensus`,
  2014-01-02 → **2026-07-02**. Read as **latin-1**. Impact tiers Major / Moderate / Standard.
- `forge/ff_calendar.py`: repaired ForexFactory history, 2007 → **2025-04-07**, different taxonomy (e.g. Building Permits
  is Major in the csv and Low in FF). Live ladder multipliers were fitted on FF.
- Live: ForexFactory feed (`js/econCalendar.js`).
- **Continuation (2026-07-03 →)**: `calendar_events_nasdaq.csv` (root), Nasdaq's free economic-events API via
  `scripts/calendar/fetch_nasdaq_calendar.py`, all countries, UTC times, extra columns `source,impact_src,status`.
  Refreshed twice a week by `.github/workflows/calendar-refresh.yml` (7 days ahead as `scheduled` rows). **Different
  event names** ("Nonfarm Payrolls", not "Payroll Jobs Growth") and keyword-assigned impact (`impact_src=keyword`).
  Load both with `load_calendar()` from that script; never match a literal event name across the 2026-07-02 seam.
  The old file has ~46k exact duplicate rows (faults-log #11).
  Nasdaq reuses one name for some MoM/YoY pairs (two "CPI" rows at the same minute): tell them apart by value scale.
- After coverage ends, tags are unknown. Exclude them (`forge/vol.py` `tag_column(covered=...)`) and pass `end=` to
  `load_daily`.

## FRED

- Point-in-time: `railway run python scripts/fetch_fred_vintages.py [series…]` → `data/iep_macro/<id>_vintages.csv`
  (`date,value,realtime_start,realtime_end`). Needs `FRED_KEY`.
- Series health: `node scripts/audit_fred_series.mjs [out.json]` (no key). Traps: a discontinued series doesn't error;
  `fredgraph` silently falls back to the base series for an unknown suffixed ID; a live ID can be the wrong measure
  (`CANSLRTCR03GPSAM` is car registrations, not retail sales).
- Units: RRPONTSYD is in **billions**; WALCL/TGA are in **millions**.
- Publication lags used so far: WALCL 8d, TGA 2d, RRP 1d, HY OAS 1d.
- **Keyless from a cloud session (2026-11-04)**: `https://fred.stlouisfed.org/graph/fredgraph.csv?id=<ID>` answers without
  `FRED_KEY` (latest vintage only, not point-in-time). With OANDA 403 here, the H.10 noon New York rates (DEXUSEU,
  DEXUSUK, DEXJPUS, DEXUSAL, DEXCAUS, 1971/1999 →) are the daily FX history to use, at a noon clock, not 17:00 NY. The
  issuer yield feeds in `js/yieldFeeds.js` (Bundesbank, MoF, BoC Valet with `start_date`, RBA F2 from 2013) and BoE
  IADB are keyless and reachable too. Example: `scripts/fx-short-term-fair-value/fetch.mjs`.

## Index σ source (live)

NQ uses NQ=F futures (fine). SPX500, US30, US2000, DE30 and UK100 use OANDA NY-close bars for the ladder family since
2026-10-06 (`ladder_sigma_source: 'oanda'`). Yahoo cash-index σ was 14–28% low. The Yahoo-σ ladder is kept as
`ladder_yahoo`, and the incumbent range bands stay on Yahoo. BTCUSD and non-gold commodities have no research history.

**NT8 bars with NinjaTrader closed (2026-12-24):** `nt8_bridge/nt8_files.py` `pull(inst, start, end, tick=False)` reads the .ncd files NT8 already saved. 98.4% of 1,192 day files identical to our saved bars; where 7 of the 28 differing files were checked against live NT8, the reader was right. It can't fetch anything new: NT8 must have been open to download it. It drops the newest bar (NT8 may not have written it out).

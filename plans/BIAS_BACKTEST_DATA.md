# Data for backtesting the biases (Asset Bias, Swing Book, swing-bias)

Owner, 2026-12-22: "start step 1", data only, no backtests yet. This file records what the step-1 data is, where it lives,
how far back it can be used point-in-time, and what is still missing. No result is claimed here: this is data, not a
test.

A fair bias backtest needs three things: (1) every input as it was known on the day (first prints, pricing as it then
stood), (2) prices, (3) trading costs including overnight financing, because the biases hold 1 to 20 days.

## What step 1 added (2026-12-22)

| Need | File(s) | Coverage | Built by |
|---|---|---|---|
| US macro first prints | `data/pit_macro/us/<ID>.csv` (date, value, released, prev_same_release) + `manifest.json` | 12 series; usable point-in-time from: payrolls 1955, unemployment 1959, CPI 1972, core CPI 1996, trade 1996, sentiment 1998, core PCE 2000, retail 2001, GDP 1992, IP 1926, claims 2009, earnings 2010 | `railway run python scripts/backtest_data/fetch_us_first_prints.py` (ALFRED, every vintage) |
| G10 macro first prints | `data/pit_macro/oecd/<AREA>.csv` (period, value, edition, known_by, prev_same_edition, real_first) + `manifest.json`; `EA.csv` = the euro area stitched from EA11/EA18/EA19/EA20 | DEU, EA, GBR, JPN, CAN, CHE, AUS, NZL, USA: CPI, unemployment, employment, hourly earnings, industrial production, retail volume, real GDP, current account; true first prints from 1998-08 (AU and NZ CPI quarterly; NZ everything quarterly; CH CPI monthly, the rest of CH partly quarterly) | `python scripts/backtest_data/fetch_oecd_first_prints.py` (OECD DSD_STES_REVISIONS, no key) |
| Germany's own 2/5/10y | R2 `archive/series/g10_yields/DE_2Y` etc., daily from the next archive run | Bundesbank par yields from 1997 (the archive pulls from 2000, as for every G10 curve) | `js/macroCapture.js` `BUBA`, run in `_archiveDaily` |
| Overnight financing, history | `data/costs/financing_daily.parquet` (instrument, date, long_pct, short_pct, source) + `financing_calibration.json` | 75 OANDA instruments incl. all 42 board assets, daily from 2004-01-01; `source='observed'` on captured days, `'model'` before | `python scripts/costs/financing_model.py` |
| Bid/ask minute history | `data/m1_bidask/<key>_m1.parquet` | 34 held since 2026-10 (2016-10 on), extended to 2026-12; 7 added: silver, platinum, Brent, WTI, natgas, copper, Nikkei (10 years) | `scripts/fetch_m1_oanda.py --price BAM` then `scripts/costs/merge_bidask_tail.py`, quality `scripts/costs/check_bidask.py` |

Bid/ask done 2026-12-23: all 41 run to 2026-12-23. Merge found no gaps. Quality: no crossed bars anywhere; silver has 202 outlier bars; usdjpy 6,298 and usdchf 3,158 zero-spread bars. `check_bidask.py` has no pip size for the 7 new keys, so read their spreads in bps (median / p90): silver 7.6/13.0, platinum 18.5/36.1, Brent 4.6/7.8, WTI 4.7/8.1, natgas 22.1/34.7, copper 4.7/5.9, Nikkei 3.0/5.2.

### How to use them point-in-time

- **ALFRED:** `released` is the release day. Use a value only in sessions that START after it (a 13:30 London release is not
  known at that day's midnight open). `value - prev_same_release` is the change the market saw, immune to rebasing.
- **OECD:** the editions carry no day, so `known_by` (first day of the month after the edition) is a conservative floor.
  Where our calendar/surprise store has the release day, that date is sharper. Rows with `real_first = 0` are history the
  first edition (Feb 1999) carried already revised: never use them as first prints.
- **Financing:** long base pays `long_pct` (annual %, negative = pays) per night held; OANDA charges triple on its rollover
  day (`financing_days_wed` in the instrument snapshot). Modelled days assume the broker cut and basis fitted on the
  captured days held all the way back to 2004: an estimate, not the history.

### Financing model, what the fit says (in-sample, 75 captured days, 2026-09-20 to 2026-12-22)

- carry = overnight rate of base minus quote, + a basis; broker cut per side fixed.
- FX: cut median 1.06% a year per side; |basis| median 0.09%; fit RMSE median 0.14% (worst AUD/USD 0.28%).
- Indices: cut 2.5%, basis ~0: OANDA's index financing is the plain rate, so **dividends are separate cash adjustments**
  (not in this file). Metals: cut ~1.2%, gold basis -0.30% (lease).
- Overnight rates: USD fed funds effective (FRED DFF); EUR EONIA to 2019-09 then €STR (when the ECB portal will not serve
  EONIA, the stand-in is the MRO minimum bid to Oct 2008 and the deposit rate + 8bp after; the calibration file says
  which was used); GBP SONIA; JPY TONA; CHF SARON from 2009, BIS policy rate before; CAD, AUD, NZD BIS policy rates.
- Data fault found: OANDA's financing history has days with both rates exactly 0 (mostly weekends): placeholders, dropped.

## Already held before step 1 (usable now)

Prices: OANDA M1 mid from ~2004 (research cache), D1/H1/H4. COT from 2006, CFTC TFF from 2006. BIS policy rates, real and
nominal effective exchange rates. VIX from 1990, VIX3M from 2007, MOVE daily from 2002. Moody's Aaa/Baa spreads from the
1980s (the long credit leg). G10 2y/10y curves: CA, AU, SE, NO, EA AAA, JP (MoF), UK (BoE fitted curve from 1979),
CH (SNB spot 1988-2025-07, then interpolated), US (FRED). 2y yield shock and dollar inputs were already tested 2005-2015.

### US rate futures from NinjaTrader (2026-12-23)

`scripts/backtest_data/fetch_nt8_rate_strip.py` (needs NT8 open and the bridge) -> `data/rates_strip/<ROOT>/*_1m.parquet` and `data/rates_strip/daily.parquet` (one row per contract per UTC day: last 1-minute close before 21:00 UTC, implied_rate = 100 - price, day_volume).

- NT8 serves each contract only for about its last 6-9 months, back to 2008. SOFR (SR3, SR1) resolves but returns no bars at all.
- Eurodollar (GE): 58 quarterly contracts, 2008-10 to the Jun-2023 expiry. On a typical day the furthest contract with volume expires about 4 months ahead, so the 3-month rate it prices reaches about 7 months.
- Fed funds (ZQ): 197 monthly contracts, 2008-09 to now. The furthest month with volume is about 5 months ahead. Nothing for 2011-05 to 2013-12 (the zero-rate years; GE covers them).
- That makes a US path about 6 months ahead from 2009, not the 12 months the engine reads. Use it as a cross-check on the 2y stand-in, not as the input.
- IBKR not pulled: it serves about 2 years of expired futures, and the store already holds SR3 from 2024-04 and ER3 from 2024-11. Non-US STIR history beyond that stays a paid gap.
- A contract still trading is saved up to the pull date and then skipped on reruns: delete its file to extend it.

## Still missing (by input)

| Input | Gap | Free fix | Paid fix |
|---|---|---|---|
| Risk state | uses the high-yield OAS 20-day change, which FRED holds only from 2023-10 | substitute Moody's Baa or HYG (2007) for the backtest; the live engine is not changed | ICE index history |
| Priced 12-month path | market pricing stored only from our captures; non-US futures since 2026-11. US partly filled 2026-12-23 from NT8 (below) | 2y yield as the stand-in (all held, NZ excepted) | futures settlement history (CME / ICE / Eurex data shops) |
| Data surprises | needs the consensus each release was expected at, for years | none clean (calendar sites: terms of use) | economic calendar history (Bloomberg ECO or similar) |
| Index dividends | OANDA pays/charges dividends separately on index CFDs | index dividend yields (monthly) as an estimate | dividend futures / vendor |
| NZD 2-year | RBNZ blocks our pulls (owner: leave blank) | none | - |
| Euro / yen positioning beyond COT | not held | Japan MoF weekly portfolio flows, JPX trading by investor type (step 2) | - |

## Step 2 (2026-12-23)

Owner go on 2026-12-23. Still data only: no backtest.

| Data | File (gitignored) | Coverage | Script | Point-in-time use |
|---|---|---|---|---|
| Japan MoF weekly portfolio flows | `data/pit_macro/jp/mof_weekly.csv` | 1,145 weeks, 2005-01 to now, no gaps | `scripts/backtest_data/fetch_japan_flows.py --only mof` | `released` = week end (Saturday) + 5 days, the Thursday 08:50 JST release. MoF publishes no weekly vintages: the file is the latest figures |
| JPX trading by investor type (Tokyo & Nagoya, value) | `data/pit_macro/jp/jpx_weekly.csv` | 570 weeks, 2016-01 to now | same script, `--only jpx` | `released` = week end + 6 days (JPX: 4th business day, 15:30 JST) |
| EU business and consumer surveys (the ifo stand-in) | `data/pit_macro/eu_surveys/latest.csv`, `first_print.csv`, `revisions.json` | monthly 1985-01 to now, DE EA EU FR IT ES NL UK and others: industry, services, retail, construction, consumer, ESI, employment expectations | `scripts/backtest_data/fetch_eu_surveys.py` | `known_by` = 1st of the next month. Vintages only from 2023-06 (42 stored); before that the latest values are used |

Notes:
- JPX changed its weekly file on 2026-09-14 (`stock_1_w_*.xlsx`): one wide sheet, each investor split into cash and margin and foreigners into institutions and individuals. The parser adds the parts back to the old totals, and the series runs on across the switch without a step. Its trust banks and insurers columns exist only in the new layout.
- ifo itself could not be pulled: ifo.de answers scripted downloads with a bot-check page. The Commission survey covers the same sectors for Germany. Its revisions are small: German ESI moves a median 0.5 points between first print and now (p90 1.2) against a standard deviation of 9.8; industry 0.2 points, services 0.4.
- IBKR TONA and SARON futures: not added. IB Gateway was listening on 4002 but its API never finished the handshake on 2026-12-23 (three tries). When it answers: find the contract symbols (`reqContractDetails` / `reqMatchingSymbols`), add the roots to `scripts/ibkr/contracts.py` as phase-2 strips, and the existing 30-minute job records them forward. IBKR serves only about 2 years back, so this is a forward record, not history.

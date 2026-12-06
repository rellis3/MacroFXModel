# Data review: every feed, where it is pulled, where it is used, what it becomes

2026-12-05. Built by scanning the live code (server.js, the two workers and every module they import), not from the hand lists.
Purpose (owner): list every data feed; show where each is pulled and used; where the same data is pulled or built in several
places, replace them with ONE API in ONE code base serving every place; set the layers of central services to build on.

## 1. The size of the problem

- 83 outside hosts, called from 366 places in the code.
- 720 GET routes; 104 have no caller anywhere.
- The same data is fetched by separate code again and again:

| Data | Separate fetch functions | Files | Should be |
|---|---|---|---|
| FX / index / gold prices (OANDA) | 50 | 18 | 1 price service |
| Yahoo prices (VIX, indices, futures, yields) | 19 | 12 | 1 Yahoo client |
| FRED series | 18 | 9 | 1 (js/core/fred.js exists; 11 functions still bypass it) |
| Government bond yields (US, UK, DE, JP, CA, AU, EZ, CH, NZ) | 18 | 9 | 1 yields service |
| Economic calendar & releases (Finnhub, Nasdaq, ForexFactory, BLS) | 17 | 5 | 1 calendar service |
| Policy rates & central bank statistics | 11 | 9 | 1 policy-rate service |
| Treasury auctions & fiscal | 9 | 6 | 1 |
| COT / CFTC | 7 | 5 | 1 |
| BIS / OECD / IMF | 7 | 4 | 1 statistics client |
| Central bank text (statements, speeches, minutes) | 23 | 17 | one fetcher per bank is right; the speech and press RSS are pulled twice (cbSpeeches.js and newsOps.js) |
| NY Fed / OFR funding | 3 | 2 | 1 |

Examples of the same thing pulled separately:
- Japanese 2y/10y yields from the Ministry of Finance CSV: yield2y.js (twice), yieldFeeds.js (twice), intlYields.js, macroCapture.js,
  flowChainSources.js, paperBoardsRoutes.js. Eight pulls of one file.
- German yields from the Bundesbank: yieldFeeds.js, intlYields.js, flowChainSources.js, server.js _ylOfficial.
- The Finnhub economic calendar: econCalendar.js, server.js _computeEventImpact, nqFetchNewsRisk, _worker.js, Trade_Decision_Engine.
- The Nasdaq economic calendar: server.js _refreshCalFeed, _calAheadRows, flush, _lsrNasdaq.
- OANDA candles: fetchDailyCandles, fetchDailyOHLC, _fetchOandaD1Aligned, fetchH4Bars, fetchH4BarsShort, _fetchHourlyCandles,
  _fetchOandaM5, _oiM5Bars, _scCandles, fetchHMMBars, three runHMM refreshes, plus an own OANDA client in 13 modules.
- Treasury auctions from TreasuryDirect: macroCapture.js, paperBoardsRoutes.js, server.js /api/treasury-auctions.

## 2. Where the data is used (routes by family)

| Family | Routes | No caller | Read by (count of routes each reader kind uses) |
|---|---|---|---|
| Prices & candles | 38 | 6 | pages 24, modules 18, server 14, bots 11, terminal 5, Helix 2 |
| Yields & curves | 15 | 4 | pages 8, server 8, modules 6, terminal 4, Helix 1 |
| Policy rates & CB pricing | 19 | 3 | pages 12, terminal 9, modules 8, server 7, Helix 3, bots 1 |
| Econ data & surprises | 44 | 6 | pages 30, server 22, modules 18, terminal 12, Helix 5, bots 2 |
| Calendar & events | 19 | 3 | pages 14, modules 11, server 8, terminal 7, Helix 5, bots 1 |
| COT & positioning | 22 | 3 | pages 14, modules 8, server 7, terminal 3, Helix 3 |
| OI & options | 58 | 6 | pages 42, server 31, modules 28, terminal 10, bots 6, Helix 2 |
| Vol & ranges | 102 | 19 | pages 71, server 44, modules 25, bots 7, terminal 4, Helix 2 |
| CB language | 23 | 1 | pages 16, modules 14, server 10, terminal 1, bots 1 |
| Risk & regime | 34 | 4 | pages 23, modules 17, server 13, terminal 7, bots 3, Helix 1 |
| Bias, desk & pair views | 68 | 4 | server 55, modules 41, terminal 39, pages 34, bots 4, Helix 3 |
| Other (admin, research, bots, settings) | 278 | 45 | |

The same view is also assembled in several places. The clearest case is the per-pair picture, built four times:
the terminal pair card, the Desk Pack per-pair section, Helix pair facts and the bias pair view.

## 3. The target: one source per data, one view per family, layers on top

```
L0 SOURCES     one client per provider: oanda, yahoo, fred, cftc, finnhub/nasdaq/ff calendar, central-bank sites, bis/oecd/imf, treasury
                 (fetch, retry, rate limit, cache, health in one place; nothing else calls an outside host)
L1 DATASETS    one stored dataset per data family, built only from L0:
                 prices · yields · policy rates & CB pricing · econ releases & surprises · calendar · COT · OI & options · CB language · funding
L2 PER CURRENCY  each currency's readings, built only from L1 (the fundamentals card)
L3 DERIVED     vol & ranges, regime & risk, built from L1/L2
L4 DECISIONS   bias (V1, Desk Bias Process), built from L2/L3
L5 NARRATIVE   Helix, newsletter, desk run: read L1-L4, never fetch
L6 VIEWS       pages, terminal, bots: read one API per family; one PAIR API (base + quote from L2, pair derived from L3/L4)
```

Rule: a layer reads only the layer below through its API. Nothing pulls an outside host except L0. Nothing stores the same data twice.

## 4. Build order (most duplication and most readers first)

Each step: build the one service, switch every reader to it with numbers proven identical on production, delete the old copies,
report pulls, copies and lines before and after.

1. Prices: one OANDA price service (candles by instrument, granularity, range; quotes; spreads; books). Replaces ~50 functions.
2. Yields: one yields service (2y and 10y per G10 country, official source first). Replaces 18 functions in 9 files.
3. Calendar: one calendar service (Finnhub + Nasdaq + ForexFactory merged). Replaces 17.
4. Yahoo: one client. Replaces 19.
5. FRED: every remaining direct call onto js/core/fred.js. Replaces 11.
6. Policy rates, Treasury auctions, COT, BIS/OECD, NY Fed: one each.
7. The pair API: one per-pair dataset that the terminal pair card, Desk Pack, Helix and bias all read.
8. Then: delete the 104 routes with no caller (each checked), the code of the switched-off systems, and the duplicate lists.

Method notes: the scans are in the session scratchpad (pulls.mjs, bytype.mjs, routeuse.mjs). Function names come from the
nearest declaration above each URL, so a few labels are approximate; the counts per file are exact.

## 5. Progress

- 2026-12-05 17:06, step 1 done: `js/core/oanda.js` is the one OANDA price service. About 60 server sites and 15 modules
  moved onto it (20 files, +331 / -773). On production, 7 price routes and 6 bias routes were byte-identical before and after;
  OANDA made 240 pulls with 0 failed. Not moved: `_worker.js` (`/api/quote`, the signal copier's path), cron-worker.
- 2026-12-05 17:24, step 2 done: `js/core/officialStats.js` is the one door to the official statistics files (MoF, Bundesbank,
  BoE IADB, BoC Valet, RBA, ECB, SNB, RBNZ).
  - Moved onto it: yieldFeeds, intlYields, yield2y, flowChainSources, paperBoardsRoutes, macroCapture, boeSeries,
    marketHistory, and server.js (yield legs, policy series, commodity FX, the policy-rate fetchers).
  - What it does: one address per source; identical requests in flight share one download; the MoF history file is
    pulled once per 6 h per month instead of by each of its 8 readers.
  - Proof: the old and new code were run side by side against the live sources, 20 of 20 identical.
  - Left as is: the BoE curve zips (yield2y fetchUk2y with If-Modified-Since, boePath, g10FreeCapture), Riksbank and
    Norges in macroCapture (one reader each), and the central-bank text fetchers (statements, calendars: one per bank,
    as planned).
- 2026-12-05 17:40, step 3 done: `js/core/calendarSources.js` covers ForexFactory, Nasdaq economic and earnings, and the
  Finnhub calendars, used by econCalendar.js and 9 server sites. `js/core/pull.js` is now the one download routine under
  every service.
  - Production: calendar-feed, earnings-ahead and earnings-reported identical. events and calendar-ahead differ only by
    Nasdaq's new BoC consensus (2.75%), published between the two snapshots.
  - Not moved: _worker.js and Trade_Decision_Engine (switched off).
- 2026-12-05 17:50, step 4 done: `js/core/yahoo.js` is the one Yahoo chart client, replacing 13 chart readers in 9 files.
  - Old vs new against Yahoo: identical.
  - Production: stress-shadow and yield-shape-regime identical; risk-flags differs only by its timestamp.
  - The crumb endpoints (yahooFundAum, cogHistoricalDataLoader) and the headline RSS stay with their readers.
- 2026-12-05, step 5 done: the last direct FRED fetches (levels.js fetchFredLatest, hmm5m-train.js, the yield2y US
  fallback) go through js/core/fred.js. Left: GlobalLiquidity/backtest_real.mjs, a research script.
- 2026-12-05, step 6 reviewed: Treasury, CFTC, BIS, NY Fed and TGA share hosts, but each reader asks a different question
  (different dataset or query). No data is pulled twice, so nothing to merge; one service each would add code and
  save no pulls.
- 2026-12-06, layer-0 batch 1: the last direct readers of hosts that already had a door moved onto `js/core/officialStats.js`.
  - Moved: macroCapture Riksbank and Norges Bank yields; g10FreeCapture SNB cubes, ECB money/€STR and the BoE GLC curve zips
    (unconditional pulls); boePath Bank Rate (BoE IADB); server.js `_fetchEcbDaily` (/api/yield-coupling-real, ECB JSON).
  - New addresses in officialStats URLS: ecbJson, snb, boeCurveZip, riksbank, norges.
  - Proof: old vs new code against the live sources, 9 of 9 data reads identical, plus error text identical on 5 failure checks.
  - FRED: no direct reader left outside js/core except _worker.js (Signal Copier, untouched) and
    scripts/residual-fx8-carry-forward/record_carry.py (Python run by the server; cannot use js/core).
  - Still on their own fetch, on purpose: the conditional / range BoE zip reads (yield2y fetchUk2y, boePath curve and
    archive) and the BoE MPC dates page (a schedule page, like the other banks' calendars).
- 2026-12-05, step 8 begun:
  - The compare machinery for the 14 adopted core datasets is deleted: 14 server compare blocks and routes, the compare
    functions in their modules, and their tests. The 6-hourly compare sweep now runs only the 3 datasets still in
    shadow (event-calendar, session-refs, release-outcomes).
  - server.js: 8 dead declarations and 18 unused imports removed.

> **Archived 2026-12-31: history, not current guidance.** The plans audit (`plans/PLANS_AUDIT_2026-12-31.md`) found this plan out of date as a whole, and the owner approved moving it here ("1,2 archive"). What is true now: `plans/OWNER_DECISIONS.md`, the code and the generated maps (`PAGE_MAP.md`, `API_MAP.md`, `MODULE_MAP.md`, `DATA_MAP.md`).

# Where the same number is worked out more than once (core brain step 3, 2026-12-04)

Full table from `node scripts/core/duplicate_reads.mjs --md <file>` (static, read-only: follows each analysis route's calls through
server.js and the js modules down to the raw reads). A raw source with two or more **separate readers** (functions or modules that each read it
themselves) is calculated more than once, so readers can disagree. Those are the first things to move onto a core dataset, one reader at a time,
proven identical on production before each switch.

How to read it: trust the **readers** column. The route counts are an upper bound (a module is one unit, so a big module pulls in every route that
imports it). Host-level rows (OANDA, Yahoo, central-bank sites) are many different pulls from one provider, mostly not a duplicate number.

## The order to migrate (data families, most separate readers first)

| # | Family | Separate readers today | Core today | Move |
|---|---|---|---|---|
| 1 | **cb futures pricing** `kv:cb_rate_futures_v1` | 3: core cb-pricing build, Bias V2 snapshot, /api/cb-expectations | cb-pricing (switching) | cb-expectations reads the core cb-pricing (one reader, quickest win); Bias V2 only when identical |
| 2 | **VIX** `kv:fredhistory_series_vix`, `fred:VIXCLS`, vix3m | 7: Bias V1 gather, Bias V2 snapshot, release reactions (x2), trade-decision history, FX factors, FX fair value | none (risk-state holds a VIX read, not this series) | new core series in risk-state or a `vol-index` dataset; frozen Bias inputs last, proven identical |
| 3 | **US 10y / 2y** `fred:DGS10`, `fred:DGS2` | DGS10 6: _corrYields, _fxfvBuild, _mbGlobalYields, feed routes, flow chain, term premium; DGS2 4 outside the core | yield-2y holds DGS2 | extend the core yields to the curve (2y, 10y); switch readers one at a time |
| 4 | **OI store** `kv:oi_store`, `oi_store_cmdty`, `oi_history` | 19 + 4 + 5 | none | core OI dataset (L1): one read, one shape; the vol/OI readers switch in turn |
| 5 | **Vol forecast store** `kv:vol_forecast_*`, `_latest`, `_index`, `vol_session_*`, `vol_reference_*` | 15 + 7 + 5 + 8 + 7 | none | core vol-forecast dataset (L1/L3): the "vol work served by the core" card |
| 6 | **Credit HY** `kv:fredhistory_series_hy` | 3: Bias V1, Bias V2, trade-decision | none | with the credit-and-flows dataset |
| 7 | **Broad dollar** `fred:DTWEXBGS` | 3: feed routes, surface lab, world monitor | none | with the curve/rates dataset |
| 8 | **Fed path** `kv:mpt_store_v1` | 3: data health, morning brief, /api/fed-path | none | read through cb-pricing or its own core series |

Rows not in the list are bot logs and config (switched-off bots), the central-bank statement stores (one route family each) and provider hosts.

## Calculations worked out more than once (2026-12-12, after the 11 Dec validation pass)

Not raw reads: the same formula written out in several places. Status after the 12 Dec batch (log on plans/CORE_BRAIN_ARCHITECTURE.md):

| Calculation | One definition | On it | Still a copy (why left) |
|---|---|---|---|
| Net liquidity WALCL - TGA - RRP | `js/netLiquidity.js` netLiquidityBn | macro.js, stateLiquidity (weekly + "today" from 12 Dec), liquidityGateEngine, cogV3Engine, netLiqMomentum, macroEquityEngine, liquidityNetRegressionCore, marketBoards liquidity board (12 Dec), feedCore (12 Dec) | COG shadow G1 (rounding differs on 1 of 39 days), globalLiquidityEngine (classic script, missing = 0), diversification.html (browser), Python research scripts |
| TGA (three definitions) | core `tga` (`js/core/tga.js`) | liquidity pulse, state layer DTS, Feed (12 Dec); labels: Feed, Helix funding board | liquidity board and weekly net liquidity (need WTREGEN in $M), COG shadow's own DTS parse (own 600-row window, $M), Helix funding board data (R2 archive) |
| "20d" change of a yield | `js/terminal/ratesBoardCore.js` changeBp(s, 28) | rates board, /api/rates, global-yields US 2y/10y, credit-liquidity, curve board | global-yields gapChg20d, fxChg20d and the curve words' gap move (20 prints): switching changes their numbers, so left (owner rule) |
| y/y % of a monthly index | `js/cpiEngine.js` yoyPct (date-matched) | cpi, ism, ppi, retail, labour, real yield | paperBoardsCore core PCE (by index; PCEPILFE has no gap today, so the same numbers; rounds with Math.round; loaded in the browser), regimeCore yoy (CAD CPI, by month bucket, unrounded), globalBoards REER chg12m (at(-13), BIS monthly). Moving any changes rounding: left |
| Policy rate now | `/api/policy-rates` (js/policyRates.js, server `_policyRatesNow`) | about ten server readers call `_policyRatesNow` (world-rates overlay, the xccy basis overnight step, carry-vol, the Taylor board, and others) | none reads a "now" rate another way; the other DFEDTARU / ECBDFR / IUDBEDR / WS_CBPOL reads are histories or monthly means with their own meaning (/api/rates upper bound, weekMap, the overnight-to-policy step, release actuals, BoE path, world-rates BIS cycle) |

## Full table

540 analysis routes, 416 traced to a raw read; 194 raw sources; 77 read by two or more separate pieces of code (13 of them already held by a core dataset).

| Raw source | Separate readers | Routes | Layers | Core dataset holds it |
|---|---|---|---|---|
| `host:api-fxpractice.oanda.com` | 31: _fetchOandaD1Aligned, _fetchOandaM5, _fetchSpreads, _oandaBaseMe, _oandaBaseW, _oiM5Bars, _scCandles, computeDailyBrief, … | 305 | 1,2,3,4,5,6 | — |
| `host:api-fxtrade.oanda.com` | 31: _fetchOandaD1Aligned, _fetchOandaM5, _fetchSpreads, _oandaBaseMe, _oandaBaseW, _oiM5Bars, _scCandles, computeDailyBrief, … | 305 | 1,2,3,4,5,6 | — |
| `kv:oi_store` | 19: _briefIvLive, _buildDataHealth, _buildHedgingSummary, _buildMorningBrief, _injectServerContext, _persistIvByName, _refreshOIBotZones, _refreshOIBotZonesCboe, … | 21 | 1,3,4,5,6 | — |
| `kv:vol_forecast_*` | 15: _dbpGather, _faTag, js/dailyReadRoutes.js, js/drawdownShadowRoutes.js, js/harShadowRoutes.js, js/stressShadowRoutes.js, js/tradePlanRoutes.js, js/volForecastScheduler.js, … | 48 | 1,3,4,5,6 | — |
| `r2:*` | 12: _bsRoute, _hedgingPlanPayload, _volatilityV2FadeStopInfo, _volatilityV2InstrumentPreview, _volatilityV2P90StopInfo, js/ladderV2ShadowRoutes.js, js/smileRoutes.js, js/volBacktestM1Engine.js, … | 158 | 1,2,3,4,5,6 | — |
| `host:api.stlouisfed.org` | 10: _fetchFredDaily, _fredSeries, fetchFredSeries, refreshFredHistory, js/flowChainSources.js, js/fredFetch.js, js/nasdaqDataSources.js, js/yield2y.js, … | 211 | 1,2,3,4,5,6 | yield-2y |
| `host:query1.finance.yahoo.com` | 9: _yahooDaily, fetchVixYahoo, fetchYahooOHLC, js/flowChainSources.js, js/nasdaqDataSources.js, js/stressShadowRoutes.js, js/vixCaptureRoutes.js, js/volForecastScheduler.js, … | 62 | 1,3,4,5,6 | — |
| `kv:vol_session_*` | 8: js/dailyReadRoutes.js, js/drawdownShadowRoutes.js, js/harShadowRoutes.js, js/stressShadowRoutes.js, js/volStateRoutes.js, /api/newsletter/archive, /api/vol-forecast/audit/:date?, /api/vol-forecast/levels-history | 13 | 3,4,5,6 | — |
| `host:www.bankofengland.co.uk` | 7: js/boePath.js, js/boeSeries.js, js/flowChainSources.js, js/intlYields.js, js/newsOps.js, js/researchPod.js, js/yield2y.js | 152 | 1,2,3,4,5,6 | yield-2y, cb-language |
| `kv:vol_forecast_latest` | 7: js/dailyReadRoutes.js, js/drawdownShadowRoutes.js, js/harShadowRoutes.js, js/stressShadowRoutes.js, js/tradePlanRoutes.js, js/volForecastScheduler.js, js/volStateRoutes.js | 43 | 1,3,4,5,6 | — |
| `kv:vol_reference_*` | 7: /api/cog-dow, /api/cog-level-poc, /api/cog-reverse-engineer, /api/vol-forecast/cog-window-review, /api/vol-forecast/compare/:date, /api/vol-forecast/reference-dump, /api/vol-forecast/reference/:date | 7 | 3,6 | — |
| `fred:DGS10` | 6: _corrYields, _fxfvBuild, _mbGlobalYields, js/feedRoutes.js, js/flowChainSources.js, /api/term-premium | 72 | 1,2,3,4,5,6 | — |
| `host:www.bankofcanada.ca` | 6: js/bocCalendar.js, js/newsOps.js, js/policyRates.js, js/yield2y.js, js/yieldFeeds.js, /api/commodity-fx | 38 | 1,3,4,5,6 | yield-2y, cb-language |
| `host:www.rba.gov.au` | 6: js/newsOps.js, js/policyRates.js, js/rbaCalendar.js, js/yield2y.js, js/yieldFeeds.js, /api/commodity-fx | 38 | 1,3,4,5,6 | yield-2y, cb-language |
| `host:cdn.cboe.com` | 6: _cboeCloseLatest, _cboeCsv, js/cboeChain.js, js/ladderV2ShadowRoutes.js, js/paperRecordRoutes.js, js/surfaceLabRoutes.js | 28 | 1,3,4,5,6 | — |
| `kv:fredhistory_series_*` | 5: _loadMacroChanges, _watchInputs, computeRiskFlags, js/stateRoutes.js, levels.js | 154 | 1,2,3,4,5,6 | — |
| `host:www.federalreserve.gov` | 5: js/fomcCalendar.js, js/fomcFetch.js, js/newsOps.js, js/researchPod.js, /api/fed-speakers | 44 | 1,3,4,5,6 | cb-language |
| `kv:vol_forecast_index` | 5: js/volForecastScheduler.js, /api/desk-volcheck, /api/vol-forecast/archive, /api/vol-forecast/archive/range, /api/vol-forecast/levels-history | 43 | 1,3,4,5,6 | — |
| `host:www.mof.go.jp` | 5: js/flowChainSources.js, js/intlYields.js, js/paperBoardsRoutes.js, js/yield2y.js, js/yieldFeeds.js | 20 | 1,3,4,5,6 | yield-2y |
| `fred:DGS2` | 5: _corrYields, _fxfvBuild, _mbGlobalYields, js/flowChainSources.js, js/yield2y.js | 14 | 1,3,4,5 | yield-2y |
| `kv:oi_history` | 5: _injectServerContext, _refreshOIBotZones, /api/cog-rep/oi-signal-check, /api/oi-history, /api/options-history | 5 | 1,3,4 | — |
| `kv:vol_reference_index` | 5: /api/cog-dow, /api/cog-level-poc, /api/cog-reverse-engineer, /api/vol-forecast/cog-window-review, /api/vol-forecast/reference-dump | 5 | 3,6 | — |
| `host:3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com` | 4: js/r2Store.js, js/volBacktestM1Engine.js, /api/r2/list, /api/vol-backtest/diagnose | 232 | 1,2,3,4,5,6 | — |
| `host:fred.stlouisfed.org` | 4: _fredCsv, _refreshNowcast, js/flowChainSources.js, js/yield2y.js | 80 | 1,2,3,4,5,6 | yield-2y |
| `host:www.rbnz.govt.nz` | 4: js/newsOps.js, js/rbnzCalendar.js, js/rbnzFetch.js, js/yield2y.js | 31 | 1,3,4,5,6 | yield-2y, cb-language |
| `host:api.statistiken.bundesbank.de` | 4: _ylOfficial, js/flowChainSources.js, js/intlYields.js, js/yieldFeeds.js | 15 | 1,3,5,6 | — |
| `host:api.nasdaq.com` | 4: _calAheadRows, _loadEarningsReported, _refreshCalFeed, /api/earnings-ahead | 9 | 1,3,5,6 | — |
| `host:stats.bis.org` | 4: js/bankCredit.js, js/worldRates.js, /api/fair-value, /api/fci-board | 7 | 1,3,5 | — |
| `kv:fredhistory_series_vix` | 4: _beGather, _bev2Snapshot, _rrxVix, _tdeMacroHistory | 5 | 3,4 | — |
| `kv:oi_store_cmdty` | 4: js/srZonesRoutes.js, /api/oi-reachability, /api/oi-store, /api/vol-forecast/zones | 4 | 1,3,4 | — |
| `fred:DTWEXBGS` | 3: js/feedRoutes.js, js/surfaceLabRoutes.js, /api/world-monitor | 68 | 1,2,3,4,5,6 | — |
| `host:finnhub.io` | 3: _loadEarningsReported, Trade_Decision_Engine/featureState.js, js/econCalendar.js | 52 | 1,3,4,5,6 | — |
| `host:data-api.ecb.europa.eu` | 3: _fetchEcbDaily, js/flowChainSources.js, js/yield2y.js | 14 | 1,3,4,5 | yield-2y |
| `kv:volatility_bot_v2_config` | 3: _refreshVolatilityV2Plan, _restoreVolatilityV2Config, /api/level-atlas/vote-state/:instrument | 7 | 3,4,5 | — |
| `kv:cb_rate_futures_v1` | 3: _bev2Snapshot, _cbpBuild, /api/cb-expectations | 6 | 1,3,4 | — |
| `kv:mpt_store_v1` | 3: _buildDataHealth, _buildMorningBrief, /api/fed-path | 4 | 1,3,6 | — |
| `kv:fredhistory_series_hy` | 3: _beGather, _bev2Snapshot, _tdeMacroHistory | 4 | 4 | — |
| `fred:VIXCLS` | 3: _fxFactorsBuild, _fxfvBuild, _rrxVix | 3 | 3 | — |
| `kv:beigebook_analysis_*` | 3: /api/beigebook/history, /api/beigebook/latest, /api/beigebook/release/:date | 3 | 1 | — |
| `kv:fomc_analysis_*` | 3: _buildMorningBrief, /api/fomc/latest, /api/fomc/meeting/:date | 3 | 1 | — |
| `kv:fred_data_v3` | 2: _buildDataHealth, levels.js | 151 | 1,2,3,4,5,6 | — |
| `fred:RRPONTSYD` | 2: js/feedRoutes.js, /api/liquidity-pulse/data | 66 | 1,2,3,4,5,6 | — |
| `host:nfs.faireconomy.media` | 2: _refreshCalFeed, js/econCalendar.js | 50 | 1,3,4,5,6 | — |
| `host:data.snb.ch` | 2: js/policyRates.js, js/yield2y.js | 24 | 1,3,4,5 | yield-2y |
| `host:www.snb.ch` | 2: js/newsOps.js, js/snbCalendar.js | 18 | 1,3,4,5,6 | cb-language |
| `kv:fib_atlas_bot_plan` | 2: _loadFibAtlasPlanRaw, js/asiaFibAtlasRoutes.js | 18 | 3,4 | — |
| `r2:helix/days/*` | 2: js/helixMemoryRoutes.js, js/helixRoutes.js | 15 | 1,3,5,6 | — |
| `host:www.ons.gov.uk` | 2: _fetchIntlSeries, js/fredActuals.js | 14 | 1,2,3,5 | — |
| `host:www.ecb.europa.eu` | 2: js/newsOps.js, js/researchPod.js | 13 | 3,5,6 | cb-language |
| `host:export.arxiv.org` | 2: js/literature.js, js/researchPod.js | 12 | 3,6 | — |
| `host:doi.org` | 2: js/literature.js, js/researchLibrary.js | 11 | 3,6 | — |
| `host:arxiv.org` | 2: js/arxivMath.js, js/literature.js | 11 | 3,6 | — |
| `fred:BOE_IUDMNZC` | 2: _fxfvBuild, _mbGlobalYields | 6 | 1,3,5 | — |
| `host:publicreporting.cftc.gov` | 2: js/fundingRead.js, /api/cot-source | 5 | 1,3,5 | — |
| `kv:vol_hit_rates` | 2: computeDailyBrief, /api/vol-forecast/hit-rates | 5 | 3,5 | — |
| `kv:fredhistory_series_vix3m` | 2: _beGather, _bev2Snapshot | 3 | 4 | — |
| `host:www.treasurydirect.gov` | 2: js/paperBoardsRoutes.js, /api/treasury-auctions | 3 | 1,6 | — |
| `kv:policy_v2` | 2: levelsV2Engine.js, /api/levels-v2/entries | 3 | 3,4 | — |
| `kv:ai_entries_v2_${sym.replace(` | 2: levelsV2Engine.js, /api/levels-v2/entries | 3 | 3,4 | — |
| `kv:ledger_v2` | 2: levelsV2Engine.js, /api/levels-v2/ledger | 3 | 3,4 | — |
| `host:feeds.finance.yahoo.com` | 2: _fetchYahooHeadlines, js/newsOps.js | 2 | 1,5 | — |
| `kv:boe_analysis_*` | 2: /api/boe/latest, /api/boe/meeting/:date | 2 | 1 | — |
| `kv:boj_analysis_*` | 2: /api/boj/latest, /api/boj/meeting/:date | 2 | 1 | — |
| `kv:trade_hist_motif_bot_status_*` | 2: _computeMotifDailyReconciliation, /api/motif-bot/live-vs-backtest | 2 | 3 | — |
| `kv:motif_bot_decision_log` | 2: _computeMotifDailyReconciliation, /api/motif-bot/live-vs-backtest | 2 | 3 | — |
| `kv:oi_hold_calibration` | 2: _refreshOIBotZones, /api/oi-bot/hold-calibration | 2 | 1,6 | — |
| `kv:tg_config` | 2: reloadConfig, levelsV2Engine.js | 2 | 3 | — |
| `kv:ecb_analysis_*` | 2: /api/ecb/latest, /api/ecb/meeting/:date | 2 | 1 | — |
| `kv:fomc_latest` | 2: _buildMorningBrief, /api/fomc/latest | 2 | 1 | — |
| `kv:fib_atlas_bot_decision_log` | 2: /api/fib-atlas-bot/rung-diagnostic, /api/fib-atlas-bot/trade-log | 2 | 4 | — |
| `r2:footprint/days/*` | 2: _fpR2Days, /api/footprint/day | 2 | 1 | — |
| `kv:oi_bot_trade_log` | 2: _refreshOIHoldCalibration, _refreshOISizeCalibration | 2 | 6 | — |
| `kv:range_line_confluence` | 2: /api/range-line-bot/confluence, /api/range-line-bot/zones | 2 | 4 | — |
| `kv:range_line_oi` | 2: /api/range-line-bot/oi, /api/range-line-bot/oi-audit | 2 | 4 | — |
| `kv:range_line_bot_plan` | 2: /api/range-line-bot/plan, /api/range-line-bot/zones | 2 | 4 | — |
| `kv:bot_daily_recon_*` | 2: _getOrComputeDailyRecon, /api/bot-audit/daily-reconciliation | 1 | 3 | — |
| `kv:oi_size_calibration` | 2: _refreshOISizeCalibration, /api/oi-bot/size-calibration | 1 | 6 | — |

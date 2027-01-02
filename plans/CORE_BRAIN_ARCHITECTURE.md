# Core Brain: architecture and build tracker

**Read this first before any work on the desk terminal's data, engines or calls.** This file is the living record of the migration to one layered brain: what each layer is, the contract every layer follows, what has been built, and what is next. Update the tracker and the log in the same commit as the code.

- **Started:** 2026-12-02 (owner decision).
- **Owner's doc (pictures, before and after):** https://claude.ai/artifact/BypcfDhksF1HAeFDPnekaG
- **Contract in code:** `js/core/registry.js`, served at `/api/core/registry`.
- **Guard:** `js/core/registry.test.mjs`. It fails if a core module or route is unregistered, or if a dataset is missing from the tracker below.
- **Migration check page:** `core-brain.html`.

## What exists now (2026-12-06): read this section first

The owner's goal: one service per data feed, every reader using it, nothing pulled twice or stored twice, a smaller repo.
This section is the current state. The sections below it are the build history from 2 to 5 December.
The feed review it is based on, and the dated progress log, are in `plans/DATA_REVIEW.md`.

### Layer 0: one service per outside source (all in `js/core/`)

Every outside fetch goes through one of these. A new reader uses the service; it never builds its own URL and `fetch`.

| Service | Sources | Readers moved onto it | Proof (production unless stated) |
|---|---|---|---|
| `pull.js` | (the one download routine under every service) | shares identical requests in flight; caches only where asked; error carries `.status` | unit tests |
| `oanda.js` | OANDA candles, pricing, order/position books, instruments | about 60 server.js sites and 15 modules | 7 price and 6 bias routes byte-identical; 240 pulls, 0 failed |
| `officialStats.js` | MoF Japan, Bundesbank, BoE IADB and curve zips, BoC Valet, RBA, ECB, SNB, RBNZ, Riksbank, Norges | yieldFeeds, intlYields, yield2y, flowChainSources, paperBoardsRoutes, macroCapture (incl. Riksbank, Norges), boeSeries, marketHistory, g10FreeCapture, boePath (Bank Rate), server.js | 9 of 9 yield and rate routes identical; old vs new code 20 of 20 identical, batch 1 (6 Dec) 9 of 9. MoF history file: one pull per 6 h instead of 8 |
| `calendarSources.js` | ForexFactory week file, Nasdaq economic and earnings lists, Finnhub economic and earnings | econCalendar.js and 9 server.js sites | calendar-feed, earnings-ahead and earnings-reported identical; the other two differ only by a newly published forecast |
| `yahoo.js` | Yahoo chart API | 13 readers in 9 files | old vs new identical; stress-shadow and yield-shape-regime identical |
| `fred.js` | FRED API and fredgraph CSV | every server and module FRED read | 11 routes identical (4 Dec); the last 3 direct calls moved 5 Dec |
| `cboe.js` | Cboe daily index CSVs and delayed option chains (cdn.cboe.com) | server.js `_cboeCsv` (Bias V1 VIX/VIX3M input), `_cboeCloseLatest` and the 6 chain readers; marketHistory, ladderV2ShadowRoutes, paperRecordRoutes, surfaceLabRoutes | old vs new code 18 of 18 identical, live, 6 Dec (`_cboeCsv` VIX, VIX3M, GVZ, DSPX byte-identical; the chains answer 403 to both, same error text) |
| `usOfficial.js` | Federal Reserve Board calendar, NY Fed rates and RRP, Cleveland Fed nowcast, TreasuryDirect, Fiscal Data (TGA), TIC, OFR, BLS API (POST), CFTC public reporting | server.js (cot-source, COT backfill + probe, TGA, SOFR p99, nowcast, treasury-auctions, fed-speakers, BLS); cotArchive, fundingRead, g10FreeCapture, macroCapture, paperBoardsRoutes, treasuryDts | old vs new code 21 of 21 identical, live, 6 Dec |
| `officialStats.js` (batch 3, 6 Dec) | BoJ data API, ONS, StatCan (POST), Eurostat, OECD SDMX, BIS SDMX, IMF SDMX, OBR and GOV.UK content | policyRates (BoJ), g10FreeCapture (TONA, COFER), worldRates, bankCredit, server.js fair-value / leading-indicators / fci-board BIS, intl statistics (regime, CPI fill), UK fiscal documents | old vs new code against the live sources: 32 of 32 checks identical (OBR pages after the reader's parse: the raw page carries a per-request token; OECD's full CLI query answers 500 to old and new alike, also on production, so its transport was proved on a one-country query) |
| `publisherFiles.js` | SPDR GLD archive, iShares IAU page, Caldara-Iacoviello GPR file | goldEtfSources, server.js GPR | old vs new identical (GLD, IAU, GPR file byte-identical) |

Still on their own fetch, on purpose (checked 2026-12-06 by listing every fetch() in the server's module graph):
- `_worker.js`: the Signal Copier's `/api/quote` path and the OANDA price stream. Never touched. (The worker's other data routes, ohlc, 1m,
  book, spread, regime candles, ECB, FRED history, Finnhub events and surprises, CFTC, Myfxbook, go through the doors from 2026-12-06.)
- Not downloads of data: Telegram sends, model calls, the server calling its own routes, the KV transport, the OANDA connectivity ping.
- The BoE curve zip files where the read is conditional or a range request (yield2y, boePath), and the BoE MPC dates page.
- `scripts/residual-fx8-carry-forward/record_carry.py`: Python run by the server, reads FRED itself.
- (moved 2026-12-06) The Yahoo crumb endpoints, headline feeds, news and research RSS, literature, fiscal pages and Finnhub: `js/core/web.js`.
- (moved 2026-12-06) The central banks' statement and speech fetchers now go through `js/core/cbDocs.js` (one per bank still parses its own pages).
- The fiscal-events reader's
  home.treasury.gov branch and the red-book PDF download (gov.uk's gov.uk and obr.uk pages now go through the door).
- Bias V1 note: from 2026-12-06 V1 is being retired (study dbp-without-v1: NULL). The core computes R itself in shadow
  (`/api/core/risk-state/r`, KV core_risk_r_<date>); readers move after a week of identical days. Paused there until the owner says go.

### One source per number (decisions)

- **CB pricing:** every reader except Bias V1 uses the core store's meeting-by-meeting 3/6/12-month figures (`/api/core/cb-pricing`).
  `/api/cb-expectations` serves them from 2026-12-05 (owner: "core for all but bias"). Bias V1 reads the raw futures
  store and is frozen. Whether V1 stays at all is an open question (owner: "V1 bias isn't great").
- **2y yields:** already one source. The core 2y store (`yield2y_daily_v1`, official sources) is read by global-yields
  (Desk Pack), Helix and Bias V1.
  - The pair page's "2y spread z" is the YieldSpread bot's own signal, a different measure, and stays.
- **COT:** two read paths over identical numbers (24 of 24 checked 4 Dec).
- **Prices:** all through `oanda.js`; the four places read different bars on purpose (daily, H4, 5-minute, the session
  open), not different sources.

### Layers 1 to 6

Unchanged in meaning; see the layer table below. The datasets and their status are in `js/core/registry.js`
(`/api/core/registry`).

The shadow-compare build is finished for 14 datasets: their compare code was deleted on 2026-12-05 (1,404 lines). Three
still compare until they are adopted: event-calendar, session-refs and release-outcomes.

### Removed (2026-12-05)

- Bias Engine V2 compute (off since 4 Dec).
- The compare machinery of the 14 adopted datasets.
- Dead declarations and unused imports in server.js.
- The switched-off systems (owner-approved, landed 2026-12-06, about 1.38M lines, mostly stored JSON):
  - QMR live monitors, levels-v2 Telegram alerts, the OI-Conf bot, GlobalLiquidity's Python research;
  - the motif bot, the motif/AnalogML backtest pages and scripts, the VuManChu fade study;
  - the Vote Atlas v2/v3 bots, their local decision engine, plan producer, drift audit and pages;
  - the Fib Atlas v1/v2 bots, their local engine, routes, zone pricers, drift audit and pages.
  - Kept because something live still reads them: Trade_Decision_Engine (desk pack, today, trade cards), cog-standalone
    (Helix podcast player, /privacy), js/oiConf.js (srZones), the AnalogML trackers and VuManChu chart/state routes,
    `/api/level-atlas/vote-state` and `bot-enabled` (today, vol-forecast), and the fib engines (atlas-books research).
  - KV records of the deleted bots' history are left in place; the daily reconciliation now covers only the Signal Copier.

### Considered and not built

- **A per-pair API.** The terminal already loads each route once per page visit and picks every pair out of it, so a
  pair route would add fetches and code. The real per-pair problem was the different sources, settled above.

### Rules for new code

1. **Outside data:** comes in through a `js/core` service. If the source has none, add its address to the right service
   (or a new small one on `pull.js`).
2. **New routes:** registered on the core (the route guard enforces it).
3. **Moving a reader:** prove its numbers identical on production before and after. Never change a reader's meaning on
   the way.
4. **No meta layers:** no new registries, compares or shadows unless they remove more code than they add.
5. **Reading a store the core holds from outside the server** (a page, a Python script, a bot): through the store door
   (`js/core/stores.js`, `GET /api/core/raw?key=`; Python `pylego/core.py` CoreClient / core_get), never the generic
   `/api/kv/get`. It returns the same `{ data, timestamp }` envelope. A key the core does not hold (a bot's own config,
   plan, status, credentials) stays on `/api/kv/get` / `pylego.kv.KvClient`; writes always do.

## Why

The terminal is a flat fan of about 15 engines. Each reads the raw stores on its own, and the same number is calculated several ways. For example, central-bank pricing is calculated 5 or 6 ways, and on 2026-12-02 they disagreed by up to 21bp. Pages, the desk run, Helix and Jarvis can therefore say different things.

The aim is one central brain. Fundamentals sit at the base, analysis is layered on top, and every product gives the same message in the same structure. There is one visualisation per dataset.

## The layers

![Core Brain: the layers (2026-12-06)](core_brain_layers.svg)

The picture (`plans/core_brain_layers.svg`) is also on the Core Brain page (Access page, desk-admin.html: Core Brain button, owner only). Redraw it when a layer changes.

| # | Layer | What it holds | Reads |
|---|---|---|---|
| 0 | Raw stores | Feeds as fetched: KV, R2, FRED, OANDA, IBKR pulls, scraped releases | (outside) |
| 1 | Core datasets | One store per dataset: one number per thing | 0 |
| 2 | Core fundamental engine | Per-currency pillars. Today this is the macro scorecard, with its maths **unchanged** | 1 |
| 3 | Derived engines | Factor scorecard, terms of trade, financial conditions, Taylor, regimes | 1–2 |
| 4 | Decision rules | Rules start the call; the desk argues adjustments | 1–3 |
| 5 | Narrative | Desk write-up, newsletters, Helix, Jarvis explain the call | 1–4 |
| 6 | Views | One visualisation per dataset, plus a track record per layer | any API |

### Snapshots: a save, not a layer (owner, 2026-12-03)

A snapshot is not a layer of its own. Any layer can be snapshotted, so there can be bias snapshots, volatility snapshots, Fed snapshots and so on.

1. **Ask.** A service asks a layer for "now", through the layer's function or API. For example, at 06:00 London the desk-anchor service asks the factor scorecard (layer 3) and the fundamental pillars (layer 2).
2. **Answer.** The layer works out the answer as of now and returns its usual envelope: the data, `asOf`, `stale`, `sources` and `version`.
3. **Save.** The service saves that envelope **write-once** under a dated key (`<name>_<date>`, plus an index). It is never edited after that, because history is never rewritten.
4. **Read.** Readers choose one of two questions:
   - Read live for "what is happening now".
   - Read the saved copy for "what did we know at 06:00". The saved copy is what lets us grade a call fairly later.

Layer 1 cleans the data once (duplicates, time zones, one scale), and every engine above reads those clean numbers. The engine that is being snapshotted does not clean anything again.

| Snapshot | Layer saved | When |
|---|---|---|
| Bias engine issue (V1 / V2) | 4 decision rules | Morning issue |
| Desk run and Desk Pack | 1–5 (the pack is the inputs, the run is the call) | After the OI run |
| Market-live day record | 1 (currency strength, risk) | Through the day |
| Desk anchor (`desk_anchor_<date>`) | 2 fundamental pillars + 3 factor scorecard | 06:00–06:30 London weekdays, from 2026-12-04 |
| Core currency strength at 21:00 (`core_ccy_london_<date>`) | 1 (London and since-midnight windows) | 21:00–21:30 London weekdays, from 2026-12-03; read by the evening issue |
| *Possible next:* central-bank pricing at the London close, the vol forecast at issue time | 1 / 3 | Each would be added only when a reader needs the "as known then" copy |

## Layer 0 coverage: what is held, and how much has reached layer 1 (2026-12-03)

Layer 1 so far holds six **number** datasets. A large part of layer 0 is still read straight from its raw store by the engines above. That works, but it means each reader cleans the data in its own way.

| Layer 0 family | What is held | In layer 1? |
|---|---|---|
| Short-rate futures, OIS | 8 banks' meeting paths (IBKR strip, ZQ pull, BoE OIS) | **Yes**, `cb-pricing` |
| Government yields | 2y per currency, curves | **Yes**, `yield-2y`; curve shape not yet |
| Economic releases | Calendar prints, consensus, actuals | **Partly**: `surprise-z` holds the surprise, not the level series the scorecard reads |
| Positioning | CFTC COT | **Yes**, `cot` |
| FX prices | OANDA intraday | **Yes**, for `ccy-strength` and `risk-state` |
| **Central-bank language** | Statements, minutes and accounts, press-conference transcripts, outlook and policy reports, plus each bank's own document types (BoJ opinions, RBA SMP, ECB projections, BoE MPR, FOMC SEP, BoC remarks, RBNZ MPS and deliberations, SNB). Each document is scored by the model on a hawkish–dovish scale from -1 to +1 and stored in KV as `<bank>_analysis_<kind>_<date>`. Also held: the FOMC statement redline (`js/fomcDiff.js`), the central-bank lexicon (`js/cbLexicon.js`), officials' speeches and speaker drift for 7 banks (`/api/cb-speeches`, `/api/speech-drift`), the Beige Book, and the FOMC backfill scores. | **Building (2026-12-03):** `cb-language` in shadow; speech drift reads it. The scorecard's `cbSentiment` still reads the raw scores (`_loadCbSentiment`) because it feeds the frozen bias stance. |
| Fiscal, geopolitics, news | Fiscal event analysis, GPR, news outcome | No |
| Volatility and options | IV, vol forecast, OI, GEX, chains | **Deliberately not touched** (owner: no impact on the vol work) |
| Credit, flows, terms of trade | BIS credit, commodities | No; layer 3 engines read them directly |

**Proposed next dataset: `cb-language` (layer 1).** This would give one store for everything the banks say. For each bank it would hold:
- the latest score for each document type;
- the change since the last statement;
- the tone of the minutes or accounts;
- speaker drift;
- the Beige Book for the Fed.

Every item would be point-in-time (`asOf` = the moment of publication, never the moment we scored it) and carry the model and prompt version that scored it. Readers that would switch to it: the scorecard's `cbSentiment` input (a reader change only; the maths stays the same), Helix, Jarvis, the desk run and the statements board. Owner go 2026-12-03: built (`js/core/cbLanguage.js`).

## The rules

1. **Each layer reads only the layer below it, through that layer's API.** Nothing reaches past a layer to the raw stores or recomputes its numbers.
2. **Every core answer has the same envelope:**
   - `ok`, `dataset`, `layer`, `version`, `builtAt`, `asOf`, `stale`, `staleWhy`;
   - `sources` [{id, label, asOf, ageH}];
   - `data`;
   - `notes`.

   Build it with `envelope()` and check it with `checkEnvelope()`, both in `js/core/registry.js`. Readers never meet a missing field.
3. **Build alongside, compare, switch, delete.**
   - A new store is built next to the old code and runs in shadow.
   - `/api/core/compare/<dataset>` checks every old way against it daily, with one summary per day in KV `core_compare_log_v1`.
   - Readers switch one at a time, one push each.
   - The old ways are deleted after about two weeks clean.
   - Never a big-bang cutover, never a cloned terminal.
4. **In-server calls use functions, not HTTP.** Routes are for pages and outside readers. Self-fetch costs memory on Railway. The shadow compare route self-fetches only so that it sees exactly what the old readers see.
5. **History is never rewritten.**
   - Saved desk runs, newsletters, Helix, Jarvis and the records stay as they are.
   - A record that spans a switch is split at the switch date, not pooled.
   - Old derived series keep the `version` that made them, and can be recomputed from raw data and shown side by side.
6. **The fundamental engine's maths does not change during the migration.** Improvements come later, chosen by the owner, with evidence from the per-layer records.
7. **Products keep their routes.** The desk run, newsletters, Helix and Jarvis keep their names and shapes. Behind them, they start reading the core.
8. **Every value is checked before anything reads it (owner, 2026-12-03: "a quantitative engineer in front of every engine").** Plain code in `js/core/quality.js`, no model call.
   - Each dataset module exports `QUALITY`, its rule list (`{ id, what, warn, fail }`), and puts `quality` (`Q.summarise`) in its envelope. The registry guard fails a built dataset without both.
   - The primitives: on schedule against the source's own cadence (`js/dataHealth.js classify`, business days for market data), not dated in the future, inside the range it can take (soft = warn, hard = fail), a change against its own past changes (robust z, warn only), two sources agree, the arithmetic adds up, keys unique, dates ascending.
   - **pass** = used as is. **warn** = used, flagged with the reason. **fail** = withheld: null in `data`, the reason in `quality` and on the item (`withheld`). Readers already treat null as missing.
   - **Fail only for what cannot be right** (outside what is possible, dated in the future, a duplicate, broken arithmetic, a dead feed). A big real move only warns, so a 2022 gilt day or April 2020 payrolls still reaches the readers.
   - Before a new fail rule ships, run it on production data; a fail rule that fires on good data withholds good data.
   - `GET /api/core/quality` gathers every dataset's stamp; the compare log keeps each day's worst run and every issue seen that day; `core-brain.html` shows both.

## Adding a dataset (checklist)

1. Add an entry to `DATASETS` in `js/core/registry.js`. Give it: layer, status `shadow`, module, routes, shape, builtOn, oldWays, readers.
2. Write `js/core/<name>.js`. It must be pure, take `now` as a parameter, and return `envelope(...)`. Add a `compare()` covering every old way, plus a test.
3. Add routes `/api/core/<dataset>` and `/api/core/compare/<dataset>` in server.js, next to the cb-pricing ones. Write the compare summary to `core_compare_log_v1`.
4. Add a section to `core-brain.html`, and the `QUALITY` rules with their tests (rule 8); dry-run them on production data.
5. Update the tracker table and the log below.
6. Run `node js/core/registry.test.mjs`, then the pre-push guard.

## Switching a reader (checklist)

1. Confirm the reader's numbers in the compare. Each difference must be explained, or the core must be right.
2. Point the reader at the core function (in the server) or the route (pages). One reader per push.
3. Move the dataset's status to `switching`, then to `adopted` once all readers are moved. Log the date. Split any record that spans the switch date.
4. After about 14 days clean on the compare log, delete the old way. Set the status to `retired` and log it.

## Tracker

Status values: `planned` → `shadow` → `switching` → `adopted` → `retired`.

| Dataset | Layer | Status | Core | Replaces | Next |
|---|---|---|---|---|---|
| `cb-pricing` Central-bank pricing | 1 | adopted (2026-12-05) | `js/core/cbPricing.js`, `/api/core/cb-pricing` | cb-expectations rungs + meeting solve, fed-path zq, Jarvis lanes | Round 2 + 3 done 2026-12-03 (adds the Rates board Fed path card and the Overview map priced layer). Every reader switched 2026-12-03 except the frozen bias engine (cbx-week6); desk snapshot records the core Fed path (src core). Next: ~2 weeks clean then retire cbx-rung, cbx-path, buildLanes |
| `yield-2y` 2-year yields | 1 | adopted (2026-12-05); UK 2y fixed + 18:30 build (2026-12-03) | `js/core/yield2y.js`, `/api/core/yield-2y` | global-yields board + series, g10-rates archive, yield-curve US leg, rates-board, fx-factors pull | Boards, series, fx-factors, g10-rates, Helix week, world monitor, rates-board switched 2026-12-03. Next: yield-curve US leg (daily slope design, scorecard input frozen); fx-fair-value + financial conditions own pulls; NZD source |
| `surprise-z` Data surprise z | 1 | adopted (2026-12-05) | `js/core/surpriseZ.js`, `/api/core/surprise-z` | macro board z, eco grid z, live reader log, roll-up, fx-factors column, bias surprise-rule, release-history | Live reader + fx-factors switched; Nasdaq offset fixed + fetch log 2026-12-03. Next: core point-in-time per-print z so eco grid / live reader / roll-up can switch; ingest guard once the fetch log pins the 24 h copies; claimant-count polarity |
| `cot` COT positioning | 1 | adopted (2026-12-05) | `js/core/cot.js`, `/api/core/cot` | cot-state, the raw-contract percentile, history readers, old /api/cot pull, fx-factors, bias engine driver | One scale + history readers + Helix week on core 2026-12-03. Next: bot fallback (owner, live bot); delete specPct from the worker after ~2 weeks clean |
| `ccy-strength` Currency strength | 1 | adopted (2026-12-05) | `js/core/ccyStrength.js`, `/api/core/ccy-strength` | replay, World matrix, live layer, Jarvis CURRENCIES, desk.html card, price-read rule, Market Read, evening issue | today window (00:00 London) live; live layer, Jarvis CURRENCIES, desk card switched 2026-12-03; 21:00 London snapshot stored for the evening issue (its writer reads it beside the u chart). Next: risk tape to σ (needs new thresholds: owner) |
| `risk-state` Risk state | 1 | adopted (2026-12-05) | `js/core/riskState.js`, `/api/core/risk-state` | risk flags as direction, world stress, regime barometer, Global Read axis, V2 / Through the day R, HMM (context) | Regime frame, Global Read axis, morning brief + per-pair prompt switched 2026-12-03. Next: intraday core window for the live tape; V2 / Through the day frozen |
| `cb-language` Central-bank language | 1 | switching (2026-12-03) | `js/core/cbLanguage.js`, `/api/core/cb-language` | scorecard cbSentiment, statement board, speech-drift statements, per-bank history | Speech drift and the statement board (with all its readers) switched 2026-12-03. Next: scorecard cbSentiment only with the owner's OK (feeds the frozen bias stance); RBNZ statement source |
| `fundamental-core` Core fundamental pillars | 2 | adopted (2026-12-05) | `js/core/fundamentalCore.js`, `/api/core/fundamental-core` (macro scorecard, unchanged) | bias engine V1/V2 composites, factor scorecard composite (as the de facto core) | Owner: which composite anchors the desk (today fx-factors); V2's second staleness rule |
| `oi` Options open interest | 1 | adopted (2026-12-05) | `js/core/oi.js`, `/api/core/oi` (KV oi_store + oi_store_cmdty, values unchanged) | 19 separate parses of the 1.4 MB store (OI levels/today/reachability, vol zones, SR zones, hedging, morning brief, IV live, data health, OI bots) | Compare exact on production, then switch readers one at a time |
| `vol-forecast` Daily vol forecast | 1 | adopted (2026-12-06) | `js/core/volForecast.js`, `/api/core/vol-forecast` (KV vol_forecast_latest, values unchanged) | 15 separate parses of the forecast store (daily read, trade plan, vol state, shadows, desk vol check, archive routes) | Every reader reads through the core (checked 2026-12-06: only the forecaster writes the keys; the replay and ghost walk moved today) |
| `curve` Yield-curve shape | 1 | adopted (2026-12-06) | `js/core/curve.js`, `/api/core/curve` (KV yield_curve_v1, values unchanged) | /api/yield-curve read raw by the yield-curve page, atlas, world economies | Every reader through the core (checked 2026-12-06; State page moved today); only the yield-curve engine writes it. Bias V1's gather keeps its own read (frozen) |
| `macro-series` Macro market series | 1 | adopted (2026-12-05) | `js/core/macroSeries.js`, `/api/core/macro-series` (KV fredhistory_series_*, 31 FRED/BoE series, values unchanged) | about a dozen own reads of the FRED history cache (macro changes, chain, risk flags, state, bias VIX/HY fallbacks) | Compare vs /api/fred, then switch readers (exact parse) |
| `econ-levels` Economic level series | 1 | adopted (2026-12-06) | `js/core/econLevels.js`, `/api/core/econ-levels` (the release engines' stores, values unchanged) | scorecard (11 reads), Taylor board, state page, world economies, engine routes | Every reader through the core (checked 2026-12-06; State page moved today). Bias V1's gather keeps its own rate-diff / real-yield reads (frozen) |
| `intraday-levels` Intraday structural levels | 1 | adopted (2026-12-06) | `js/core/intradayLevels.js`, `/api/core/intraday-levels` (KV range_line_confluence, values unchanged) | level-scenario shadow, level-scenarios page, range-line zones | Every reader through the core (checked 2026-12-06); the only other touch is the producer's boot check that the artifact exists |
| `release-outcomes` Release outcomes | 3 | REMOVED (2026-12-06, owner) | was `js/core/releaseOutcomes.js` | | Both stores matched the price bars on all 11 shared releases; nothing read it |
| `range-pressure` Bigger-day signals | 3 | switching (2026-12-23) | `js/core/rangePressure.js`, `/api/core/range-pressure` (the market bundle through `js/rangePressure.js`, maths unchanged, dated and graded; since 2027-01-02 joined with the market-state engine's conditions, so the site has one list and one count) | `atlas.html` and the newsletter it sends computed it in the browser | Read by the Overview, Helix facts, the Ask agent, atlas. Size only |
| `nq-rates` Rates against the Nasdaq | 3 | switching (2026-12-23) | `js/core/nqRates.js`, `/api/core/nq-rates` (the chart page's monitor, maths unchanged) | none: it sat behind one chart page | Context only (exploratory; the catch-up trade is NULL). Nasdaq only |
| `line-record` Did the forecast lines hold | 3 | switching (2027-01-01) | `js/core/lineRecord.js`, `/api/core/line-record` (the QLIKE lines of the last 60 finished sessions against what each day did) | `/api/markets-extra` coverage: the older model's record, kept and labelled | Size only. 50% line held 47%, 75% line 74%, 90% line 90% to 30 Dec; Nasdaq, S&P and oil run wider |
| `line-touch` Line touches in the last hour | 3 | switching (2026-12-23) | `js/core/lineTouch.js`, `/api/core/line-touch` (the vol line engine's newest touch per market, odds copied) | none: only the engine's own page | Size only; which-way odds not passed on (UNDERPOWERED). Live record due at 500 touches a market |
| `range-used` Range used | 3 | switching (2026-12-22) | `js/core/rangeUsed.js`, `/api/core/range-used` (today's high minus low since 00:00 London over the forecast's fitted median daily high-low range, `ladder_flat.hl_p50`, for the London date; built in process from the live layer's day and the forecast store) | asset cards, Pair strip and the calls against the tape (`/api/market-live` `rangeUsed`), the live-layer board, vol clock and Monitor (`/api/live-layer`, `/api/vol-clock`), the forecast-check line | Other pages that compute their own (atlas.html, desk.html, today.html) switch next; the River junction keeps its ADR scale (pre-registered), relabelled |
| `session-refs` Session references | 1 | shadow (2026-12-04) | `js/core/sessionRefs.js`, `/api/core/session-refs` (OANDA M1 from 00:00 London + D1; each named definition as its readers compute it) | none yet | Compare vs /api/asia-today and /api/market-live; then each reader switches to its own definition |
| `laptop-jobs` Laptop jobs | 0 | adopted (2026-12-12) | `js/core/laptopJobs.js`, `/api/core/laptop-jobs` (KV laptop_jobs_v1 from scripts/laptop_jobs/report_jobs.py every 15 min) | none: the server saw only the stores the laptop writes, by write time | Each job: ran, exit 0, on time, own verdict OK; laptop still reporting; IB Gateway. A data job failing fails the dataset (desk alert). |
| `event-calendar` Economic calendar | 1 | adopted (2026-12-06) | `js/core/eventCalendar.js`, `/api/core/event-calendar` (fetchWeekEvents, values unchanged) | ~20 readers share fetchWeekEvents; a second ForexFactory pull in _refreshCalFeed | The two ForexFactory pulls folded into one (ffWeek 10-minute shared copy) after the compare agreed 103/103 and 23/23 on the new week |
| `tga` Treasury General Account | 1 | switching (2026-12-12) | `js/core/tga.js`, `/api/core/tga` (FRED WTREGEN week average, FRED WDTGAL Wednesday level, the Treasury statement daily close; three definitions kept apart, $bn) | liquidity pulse, the Feed, state layer DTS read (switched, identical by construction, checked on the live sources); liquidity board, COG shadow DTS parse, Helix funding archive (not yet) | Switch the WTREGEN-in-$M readers once net liquidity reads TGA from here |
| `market-stats` Market stats (stat-trader base rates) | 3 | shadow (2026-12-12) | `js/core/marketStats.js`, `/api/core/market-stats` (?inst= today's state + odds from here; no inst = tables held; `/base` = the full table) over the study tables (analysis/output/market-stats/web) + the shared desk-bars pulls | the market-stats page Live tab's browser calc (moved unchanged; 966/966 renders identical on production bars, 9 markets) | Readers: market-stats page (switched), day-card live odds lines (new). CONTEXT only: no direction. Next: any system that wants a range's odds reads here, never the study files |
| `rates-read` Rates read (like-for-like 2y gap, priced path, the day's repricing) | 3 | switching (2026-12-22) | `js/core/ratesRead.js`, `/api/core/rates-read`; daily snapshots KV `core_rates_read_snaps_v1` (service `ratesReadSnap`) | on SCREENS: the mismatched short-rate differential from `/api/rate-diff` (Pair / Deep Rates card "Short leg" rows, the currency modal bar). `/api/rate-diff` itself stays and now says it is not like for like | Engines NOT switched by rule (tested or recorded inputs): bias engine V1 rates driver, macro scorecard `rateDiff`, hedging carry, state page, Desk Pack `rates_cb`. z against ~90 stored 2y points (n about 88), not 250. The priced-path repricing needs two stored days; its z needs 20 |
| `state-risk` State: risk appetite | 3 | shadow (2026-12-21) | `js/core/stateRisk.js`, `/api/core/state-risk` (+ `?date=`, `/history`); the state contract `js/core/stateContract.js` | none yet: the pilot of `plans/STATE_ENGINES_SPEC.md` (engine 7 of 11). No maths of its own, the core risk state in the state contract | A week of saved days (22:30 London, KV `core_state_risk_<date>`) with state and score equal to `risk-state`; then the next consolidation engines (policy, liquidity, catalyst, vol) |
| `state-policy` State: policy and its pricing | 3 | shadow (2026-12-21) | `js/core/statePolicy.js`, `/api/core/state-policy` (+ `?date=`, `/history`) | none yet: phase 1 of `plans/STATE_ENGINES_SPEC.md`. Per bank: the word is meetingRead (catalysts) on core cb-pricing; components from cb-pricing, cb-language, yield-2y | Check on production; then the policy gap (dots against the path) and the corridor |
| `state-liquidity` State: liquidity and funding | 3 | shadow (2026-12-21) | `js/core/stateLiquidity.js`, `/api/core/state-liquidity` (+ `?date=`, `/history`) | none yet: phase 1 of `plans/STATE_ENGINES_SPEC.md`. The plumbing pillar of the macro regime (state, score, trend) with the banking pillar and the TGA daily close | Check on production; macro-regime reads this engine instead of its own pillar (spec section 6) |
| `state-horizon` State: signal against noise | 3 | shadow (2026-12-26) | `js/core/stateHorizon.js`, `/api/core/state-horizon` (+ `?date=`, `/history`) | Desk terminal Macro > Markets & FX (Signal or noise), Ask agent. Per market: how much of 63 sessions of daily moves yields, the dollar and risk explained, over what was left | One week of saved days; forward check `snr-state-drivers-forward` |
| `state-catalyst` State: surprise and the calendar | 3 | shadow (2026-12-21) | `js/core/stateCatalyst.js`, `/api/core/state-catalyst` (+ `?date=`, `/history`) | none yet: phase 1 of `plans/STATE_ENGINES_SPEC.md`. The test behind the catalysts headline, per day and per currency, with surprise-z scores | Check on production; the regime read attached once the macro-regime engine is in the contract |
| `technical` Technical engines, side by side | 3 | shadow (2026-12-24) | `js/core/technical.js`, `/api/core/technical` | none yet: the frame every technical engine plugs into (`plans/TECHNICAL_ENGINE_PLAN.md` section 9) | A desk view of macro, fundamentals and technicals for one market |
| `tech-structure` Technical: swing structure | 3 | shadow (2026-12-24) | `js/core/techStructure.js`, `/api/core/technical/structure` (+ `?date=`, `/history`) | `tech-room` | One week of saved days |
| `tech-room` Technical: room today | 3 | shadow (2026-12-24) | `js/core/techRoom.js`, `/api/core/technical/room` (+ `?date=`, `/history`) | none yet | One week of saved days |
| `state-vol` State: volatility and options | 3 | shadow (2026-12-21) | `js/core/stateVol.js`, `/api/core/state-vol` (+ `?date=`, `/history`) | none yet: phase 1 of `plans/STATE_ENGINES_SPEC.md`. Per market, read only: vol-forecast and oi as five lenses. No state word assigned (no adopted rule exists) | Owner: freeze cut-offs for a word, or leave it as lenses only |

### Wrapped engines (2026-12-03, like for like)

Owner: "like for like ... just migrate it to the brand new architecture". Every engine below (66) is registered on its layer with its maths, inputs and output unchanged (js/core/engines.js). Its own route is tapped (server.js), so every page, Helix, Jarvis and the desk read through the registry and each answer gets the quant check (reported on /api/core/quality and the Core Brain page, never withheld). Envelope at /api/core/e/<key>. Status: adopted (wrapped). Next for each: move its raw inputs onto layer 1 datasets, one at a time.

| Engine | Layer | What | Route (tapped) |
|---|---|---|---|
| `policy-rates` | 1 | Policy rates (each bank’s own series) | /api/policy-rates |
| `global-yields` | 1 | Global yields board (2y from the core, 10y legs) | /api/global-yields |
| `world-rates` | 1 | World rates and cycle | /api/world-rates |
| `xccy-basis` | 1 | Cross-currency basis | /api/xccy-basis |
| `tic-holders` | 1 | US Treasury holders by country (TIC, monthly; holdings by custody location, not flows): the Money Globe's "Who funds America" mode | /api/tic-holders |
| `country-money` | 1 | Who owes the world and who is owed, 13 economies (IMF, World Bank, quarterly): the Currencies picture and two globe layers | /api/country-money |
| `em-gauges` | 1 | EM carry gauges | /api/em-gauges |
| `china-em` | 1 | China and emerging markets board (2026-12-28: policy rates, China 10-year, inflation, exports, EM credit spreads) | /api/china-em |
| `credit-board` | 1 | Credit board (HY, IG, CCC spreads) | /api/credit-board |
| `credit-cycle` | 1 | Credit cycle (BIS credit gaps and debt service ratios) | /api/credit-cycle |
| `liquidity-board` | 1 | Liquidity board | /api/liquidity-board |
| `econ-surprise` | 1 | Economic surprise index | /api/econ-surprise |
| `calendar-feed` | 1 | Calendar with actuals | /api/calendar-feed |
| `cvol` | 1 | Implied vol (CVOL, VIX family) | /api/cvol |
| `oi-today` | 1 | Options open interest today | /api/oi-today |
| `oi-levels` | 1 | Options open-interest levels | /api/oi-levels |
| `ohlc-range` | 1 | Daily ranges (OHLC) | /api/ohlc-range |
| `oi-replay` | 3 | OI Replay (every OI line per archived capture day, the live Profile build on all books) | /api/oi-replay |
| `oi-replay-futures` | 1 | Futures 1m candles for the OI Replay (NT8 bars in R2 fut_m1, laptop upload) | /api/oi-replay/futures |
| `macro-scorecard` | 2 | Macro scorecard (the fundamental pillars’ engine) | /api/macro-scorecard |
| `fx-factors` | 3 | Factor scorecard | /api/fx-factors |
| `tot-board` | 3 | Terms of trade | /api/tot-board |
| `fci-board` | 3 | Financial conditions | /api/fci-board |
| `taylor-board` | 3 | Taylor rule | /api/taylor-board |
| `jobs-read` | 3 | Jobs-report read (one score per employment report, new 2026-12-04) | /api/jobs-read |
| `fair-value` | 3 | Real effective exchange rates (BIS) | /api/fair-value |
| `fx-fair-value` | 3 | FX fair value | /api/fx-fair-value |
| `swing-bias` Swing bias (layered currency strength) | 4 | shadow (2026-12-06) | `js/core/swingBias.js`, `/api/core/swing-bias` | nothing yet (new: the primary-direction layer LAYER_INTERFACES.md marks as not built) | Frozen prior weights, no forward record. Next: midnight issue + immutable ledger; macro momentum and policy-gap studies to measure the weights; Desk Terminal preview panel |
| `swing-book` Swing book (multi-asset midnight swing bias) | 4 | shadow (2026-12-06) | `js/core/swingBook.js`, `/api/core/swing-book`, `/api/core/swing-book/book` | swing-book.html | FX, indices, metals, energy; evidence-weighted votes (V full past the tested threshold, U 0.25, H 0.15, X 0); midnight snapshot + forward book + 06/08/14:30/21 reviews in KV from 2026-12-07 |
| `macro-regime` Macro regime (the environment) | 3 | shadow (2026-12-07) | `js/core/macroRegime.js`, `/api/core/macro-regime` | macro-outlook, macro-outlook.html | Seven pillars (financial conditions, credit, rates, plumbing, banking, risk, growth/inflation): state, trend, inputs, and the verdicts of the studies that tested each as a direction signal. Context only, no direction vote |
| `catalysts` Catalysts (what could change the view) | 3 | shadow (2026-12-07) | `js/core/catalysts.js`, `/api/core/catalysts` | macro-outlook, macro-outlook.html | Releases this week (consensus, typical miss from the surprise store), central-bank meetings over 20 sessions from the priced strips (what is priced, what would surprise). Event risk and size only |
| `day-bias` 1-day bias | 4 | shadow (2026-12-07) | `js/core/dayBias.js`, `/api/core/day-bias` | macro-outlook, macro-outlook.html | A direction for every market for the next London day from price, dollar and rates & risk inputs at midnight; weights and hit rates from scripts/day-bias-replay (OOS 49.7% all, 50.3% strong); graded daily inside the macro outlook record |
| `macro-outlook` Macro outlook (20/5/1-day) | 4 | shadow (2026-12-07) | `js/core/macroOutlook.js`, `/api/core/macro-outlook`, `/api/core/macro-outlook/record` | macro-outlook.html | Per asset: direction only from validated rules at their tested horizon (probability = the rule's out-of-sample hit rate), unproven leans at 50%, 1-day from `day-bias` at its replay rate; alignment, catalysts, positioning, range. Write-once midnight snapshot built on the night's swing book; graded forward |
| `day-card` Day card (bias, weighting, day map, plan) | 4 | shadow (2026-12-08) | `js/core/dayCard.js`, `/api/core/day-card`, `/api/core/day-card/record` | day-card.html | One card per market at London midnight, built only on macro-outlook: bias from a validated rule, else the tested drift (indices, gold long), else STAND ASIDE; every input's vote shown with counts yes/no; day map and plan from the vol-forecast open-to-high/low lines (plan untested); Telegram-style text; graded per tier from the stored midnight outlook snapshots |
| `country-regime` Country regime (growth x inflation, eight economies) | 3 | shadow (2026-12-19) | `js/core/countryRegime.js`, `/api/core/country-regime` | asset-bias | The quadrant for all eight economies from the fundamental-core pillars (growth, labour, demand; inflation) with the priced policy path and the series quadrant beside it where held. Context, no vote. Germany reads the euro area |
| `asset-bias` Asset bias (one bias per market) | 4 | shadow (2026-12-19) | `js/core/assetBias.js`, `/api/core/asset-bias` | asset-bias.html | The swing book score read as BULLISH / BEARISH / NEUTRAL for every market, its votes grouped into seven layers that add up to the score, the economies it reads, the price state (trend, volatility, break alarm) and what changed. No new weights |
| `bias-call` Bias call (the one call per desk market) | 4 | shadow (2026-12-22) | `js/core/biasCall.js`, `/api/core/bias-call` | nothing yet (the desk terminal's cards are the planned reader) | The kept bias system (swing bias -> swing book -> asset bias) under the desk's own market names: call (the swing book trade call, unchanged), bias, label, score, evidence grade, top layers. 41 of 51 desk markets covered; the other 10 read NO VIEW. A name map and a copy, no maths |
| `term-premium` | 3 | Term premium | /api/term-premium |
| `leading-indicators` | 3 | Leading indicators (OECD) | /api/leading-indicators |
| `commodity-fx` | 3 | Commodity currencies | /api/commodity-fx |
| `carry-vol` | 3 | Carry against vol | /api/carry-vol |
| `copper-gold` | 3 | Copper / gold | /api/copper-gold |
| `session-heat` | 3 | Session heat | /api/session-heat |
| `autocorrelation` | 3 | Autocorrelation board | /api/autocorrelation |
| `lead-lag` | 3 | Lead-lag board | /api/lead-lag |
| `regime` | 3 | Regime | /api/regime |
| `macro-regime-fx` | 3 | Currency regime table | /api/macro-regime-fx |
| `rates-regime` | 3 | Rates regime | /api/rates-regime |
| `multiverse-cloud` | 3 | Multiverse cloud (the rest of today from past London sessions like it; symmetric, no direction; plans/MULTIVERSE_ENGINE.md) | /api/multiverse/cloud |
| `multiverse-book` | 3 | Multiverse book river (open swing-book trades on shared past dates: the book's rest of today in R, stop odds, co-movement; reads `/api/core/swing-book/book`'s store) | /api/multiverse/book |
| `multiverse-score` | 3 | Multiverse forward record (checkpoint snapshots scored after 22:00 against the clock; prereg Q5) | /api/multiverse/score |
| `multiverse-scorecard` | 3 | Multiverse scorecard (prereg Q1-Q4 from the committed research outputs in analysis/output/multiverse-engine/, Q5 the forward record; the terminal Scorecard and Helix THE SCORECARD) | /api/multiverse/scorecard |
| `world-stress` | 3 | World stress | /api/world-stress |
| `risk-flags` | 3 | Risk flags | /api/risk-flags |
| `funding-read` | 3 | Dollar funding read | /api/funding-read |
| `cb-expectations` | 3 | Central-bank expectations board | /api/cb-expectations |
| `economy-line` | 4 | A short line for each economy (2027-01-02): ten economies, growth, prices against the bank's aim, jobs, the rate and what is priced for a year, the next release, one verdict by a written rule | `js/core/economyLine.js`, `/api/core/economy-line` | Desk terminal Macro, Economy (Today may place the compact form) |
| `pair-economy` | 4 | The two economies behind a pair (2026-12-30): jobs, growth, spending, trade, rates, inflation, borrowing and dollar funding side by side, which side each favours and why; an explanation, not a vote in macro-bias | `js/core/pairEconomy.js`, `/api/core/pair-economy?market=` | Desk terminal Pair |
| `from-here` | 4 | What usually happens from here (2026-12-30): the banked base rates that apply to one market now (the next big releases, the dollar after a Fed meeting, a crowded position into a release, whether macro's hold on it lasts), each with its count and weak spot | `js/core/fromHere.js`, `/api/core/from-here?market=` | Desk terminal Pair |
| `days-like` | 3 | Days like today (2026-12-30): how big days have been that began in today's conditions (the VIX, a big release, yesterday's size) against all days, with the count and a 90% range; never pips, never direction | `js/core/daysLike.js`, `/api/core/days-like?market=` | Desk terminal Pair |
| `ccy-why` | 4 | Why each currency is where it is (2026-12-31, owner: one reason, from the core, everywhere): one sentence per currency, the facts helping and hurting; the pages' own three functions run on the server. A thing that moved today is a reason only when the currency moved that way against at least five of the other seven, and the two moved at the same time and step by step (`js/core/reasonFit.js`; checked on 197 past days, 31 Dec 2026); US yields are the dollar's reason only | `js/core/ccyWhy.js`, `/api/core/ccy-why` | Helix, podcast scripts, letters and videos (`js/jarvis/helixConsistency.js`); Desk terminal Today, Currencies and Pair run the same functions in the page |
| `day-drivers` | 4 | The day's drivers ranked (2027-01-02, panel review items 3 and 5): US yields, the dollar, shares, oil, copper, gold, the VIX and the biggest main release by how unusual each move was for that market, what fits each and what does not, and the headline of the session; with the one-day event shocks (`js/core/dayShock.js`: four usual days or more beside a named headline) and the 20- and 60-session moves with and without them | `js/core/dayDrivers.js`, `/api/core/day-drivers` | Desk terminal Today, Changed, Chain, Trader's read. A description, not a forecast |
| `move-split` | 3 | How much of today's move each cause accounts for (2027-01-01, owner: "go for it if it adds context"): the dollar, US yields, shares, oil and copper, for the seven dollar pairs and the DAX, the rest said as not accounted for. Links are the 63 sessions before the day, kept only when they run their usual way | shadow | `js/core/moveSplit.js`, `/api/core/move-split` | Desk terminal: Pair. Next: the currency sentence, Helix and the letters |
| `macro-bias` | 4 | Macro bias (2026-12-30): per market (7 dollar pairs, gold, S&P, Nasdaq, DAX, FTSE, WTI) which way the macro facts lean, the facts for and against, and how much macro has driven it; set at 08:00 London and scored in the evening | `js/core/macroBias.js`, `/api/core/macro-bias` (+ `/record`) | Desk terminal Today, Pair, Record. A description the owner weighs, not a signal; forward record forge/MACRO_BIAS_FORWARD_PREREG.md |
| `release-scenarios` | 3 | Release scenarios (2026-12-13): per big release of the week, its record against forecast, the first half hour against an ordinary one, the first-30-minute direction after above / below prints with n (data only), banks: consensus matched; never held to the close (js/core/releaseScenarios.js) | /api/release-scenarios |
| `fed-path` | 3 | Fed path | /api/fed-path |
| `rates-board` | 3 | Rates board | /api/rates-board |
| `vol-forecast` | 3 | Vol forecast | /api/vol-forecast |
| `fx-expiries` | 1 | FX option expiries (DTCC public FX options, laptop daily push to KV fx_expiries_v1): open size by pair, date and strike for 10 weekdays, today's near-spot list; a share of the market; description only; added 2026-12-10 | /api/fx-expiries |
| `published-check` | 6 | The check after publishing: the newest Helix Letter as its reader sees it, one quantity across every route that serves it, and an issue that never came out; reads only, a fault goes to the owner's Telegram; added 2026-12-24 | /api/published-check |
| `event-odds` | 1 | Prediction-market odds per release (Kalshi public data): the priced middle and 80% range before a print, how surprising it was after; context, not a lean; added 2026-12-10 | /api/event-odds |
| `political-odds` | 1 | Political-risk prices (Polymarket public data). The whole open market is swept once a day, noise dropped by rule, each kept event matched to a hand-written STORY (Hormuz, Iran, Russia/Ukraine, Taiwan, the Fed, a shutdown, France, the UK, oil, gold, the AI cycle) with what that story bears on written by hand; the watch list is then re-priced by slug every 30 min. The usable number is the 1-day/1-week/1-month CHANGE, not the level. A story our own data holds from a deeper market is marked `held` and kept out of the headline (the Fed: our ZQ strip had January 2027 at +22bp while Polymarket had an 80% chance of a 25bp hike — they agree, and the strip is better). Read in process by `catalysts` (L3) in two halves, neither of which joins the release counts or `byCcy` that size the expected range: `data.unscheduled` (standing risk, read by its CHANGE) and `data.votes` (elections, with the market's own resolution date and how far off it is — the desk's window is 20 sessions and our calendar holds no French, German, Japanese, Italian or Canadian election in twenty years, so this is the only place that date exists). Three rung shapes are read apart: a date ladder ("by December 31"), a LEVEL ladder ("Above 4.5%", "↑$5,000") and a field of candidates; only the field is ordered by price. A row whose LEAD is at or above 97% is `settled` and a level ladder with no rung in doubt is `spent`, and the discovered board drops both — on 2026-12-14 five of 31 rows were in one of those states, including a gold level ladder led by "↓ $3,000" at 1.0%, the dearest of six rungs the year had already ruled out. A daily series per leader is snapshotted to R2 `political-odds/<key>.json` so a study reads a stable file. Context, not a lean, and untested as a predictor of any market; added 2026-12-14, widened from eight pinned topics to the whole board 2026-12-14 | /api/political-odds |
| `vol-line-engine` | 3 | Vol line engine: big-move odds at every QLIKE CFD line touch (frozen research engine BE1, forward-logged; book section 40), added 2026-12-10 | /api/vol-line-engine |
| `wider-market` | 3 | Wider market board | /api/wider-market |
| `world-monitor` | 3 | World monitor | /api/world-monitor |
| `market-live` | 3 | Market live: moves since the open, the core's currency strength, the live risk tape (u), added 2026-12-06 | /api/market-live |
| `bias-engine` | 4 | Bias engine V1 | /api/bias-engine |
| `bias-engine-v2` | 4 | Bias engine V2 | /api/bias-engine-v2 |
| `range-calls` | 4 | Range calls | /api/range-calls |
| `morning-sheet` | 4 | Morning sheet: one market on one screen before the open (price, today's levels with the Level engine's chance, releases, the forecast's day beside the options' day, the call); composed by js/core/morningSheet.js from the routes that already hold each figure, no maths of its own; read by the Pair card and the Today board; added 2026-12-29 | /api/core/morning-sheet |
| `rate-gap` | 4 | Rate gap against price: one pair's 2-year and 10-year yield gap and its 17:00 New York closes on one dated chart (js/core/rateGap.js); the 2-year reading is `rates-read`'s, copied; a paused publisher ends the line; read by the Rates card on Pair and Deep dive; added 2026-12-29 | /api/core/rate-gap |
| `daily-brief` | 5 | Daily brief | /api/daily-brief |
| `morning-brief` | 5 | Morning brief | /api/morning-brief |
| `desk-pack` | 5 | Desk Pack (the desk run’s inputs) | /api/desk-pack |
| `desk-bias-process` | 4 | Desk bias process (V1 against V2, rechecks) | /api/desk-bias-process |
| `global-read` | 4 | Global read (the world axis) | /api/global-read |
| `hedge-today` | 4 | Hedge today (session hedge card) | /api/hedge-today |
| `trade-watch` | 4 | Trade Watch | /api/trade-watch |
| `weekmap` | 4 | The week, scored | /api/weekmap |
| `helix-bundle` | 5 | H.E.L.I.X. bundle (what each broadcast reads) | /api/helix/bundle |
| `helix-week` | 5 | H.E.L.I.X. week | /api/helix/week |
| `helix-week-ahead` | 5 | H.E.L.I.X. week ahead | /api/helix/week-ahead |
| `helix-factcheck` | 5 | H.E.L.I.X. fact check | /api/helix/factcheck |
| `newsletter` | 5 | Newsletter (the issues sent) | /api/newsletter/archive |
| `desk-run` | 5 | Desk run (the desk’s written call) | /api/desk-run |
| `desk-weekly` | 5 | Desk weekly | /api/desk-weekly |
| `desk-news` | 5 | Desk news | /api/desk-news |
| `news-channel` | 5 | News channel | /api/news-channel |
| `helix-scorecard` | 6 | H.E.L.I.X. track record | /api/helix/scorecard |
| `analyst-scorecard` | 6 | Analyst track record | /api/analyst-scorecard |
| `forecast-scorecard` | 6 | Forecast track record | /api/forecast-scorecard |
| `desk-bias-record` | 6 | Desk bias track record | /api/desk-bias-record |
| `news-outcome` | 6 | News outcome record | /api/news-outcome |
| `data-health` | 6 | Data health board (every source on its own cadence) | /api/data-health |

Layers 3–6 get rows as their work starts (migration steps 3–6 in the owner's doc).

## Findings

- **2026-12-02, `cb-pricing`:** 38 checks, 29 agree, 9 differ.
  - **Agree:** the week change at 6 months (the bias engine's input, 7 of 7); the second fed funds pull (within 2bp); the BoE OIS path (exact); the Jarvis lanes (10 of 10).
  - **Differ:**
    - The "priced by 3 months" rung reads one quarterly contract, which averages over the quarter, instead of the meetings inside it (CAD 36 vs 57bp, EUR 20 vs 37bp). The Macro summary's 3-month column, Helix week and the fact-check read it.
    - The old ECB/BoE/BoJ meeting solve prices 22bp at the 17 Dec BoE meeting, against 4bp on the BoE's own OIS curve. Helix week reads it.

- **2026-12-02/03, `yield-2y`:** 43 checks, 33 agree, 9 differ, 1 missing. On the same date and source every way matches exactly.
- **2026-12-03, `surprise-z` point-in-time z:** each print now also carries `zPit` (robust scale, earlier prints only, fixed once printed). The compare shows it against the eco grid and live reader (`context.pointInTime`) before either switches.
- **2026-12-03, `yield-2y` not switched by design:** FX fair value (250-day regression, forward-recorded) and financial conditions (756-session z, UK leg the 5y gilt) keep their own long-history pulls; the core holds 90 points.
  - Timing: the store is built at 05:30 London, so it is one print behind the boards for USD/EUR/CAD by the afternoon.
  - Source: EUR Bund 2y on the world board vs euro AAA 2y, 4.5bp.
  - **The "UK 2y" everywhere is the 5-year gilt** (BoE IUDSNPY). `js/yield2y.js` labels it 2y, so the bias engine V1/V2 GBP policy proxy reads a 5y. A true UK 2y needs a new source.
  - **NZD 2y is held nowhere** (RBNZ returns 403).
- **2026-12-02, `ccy-strength`:** 184 checks, 171 agree, 13 differ.
  - World matrix 1W ranks: 8 of 8 exact. Replay 1D/1W: rho 1.00. Price read: identical.
  - The since-the-open ways (live layer, Jarvis CURRENCIES, desk.html card) differ on GBP/JPY/AUD. That is a window difference, and it will be larger in the London morning. **The core has no since-the-open window**, so switching those readers needs one added, or they change meaning.
- **2026-12-02, `surprise-z`:** 232 checks, 172 agree, 31 differ, 29 missing.
  - fx-factors 8/8; release-history 19/19; macro board identical wherever it shows a z. It hides 27: 16 in-line, 11 whose sign contradicts the beat/miss arrow.
  - The calendar grid, live reader, roll-up and bias surprise-rule use another scale (sample SD, not de-meaned). Payrolls: core -0.63 vs rule -0.04, so **the bias surprise-rule can effectively never fire on NFP**.
  - The live reader log still holds bad z from before the 27/28 Nov matcher fixes (CA trimmed CPI +7.13 vs -0.67).
  - **Store fault:** 298 duplicate prints, double-counted in the per-currency index.
- **2026-12-02, `cot`:** 136 checks, 106 agree, 30 differ.
  - cot-state, bias engine, fx-factors and history readers agree exactly.
  - **The raw-contract percentile (the second scale) differs for 8 of 14** (CAD 68 vs 30, CHF 25 vs 6). The Positioning heat map, Global Read alert, morning brief and Desk Pack read it.
  - The old /api/cot pull is the futures+options combined report with gold from the legacy report (fallback only).
- **2026-12-02, `risk-state`:** 14 checks, 11 agree, 3 differ.
  - R -0.25 (neutral) agrees with the flags, barometer, Global Read, V2 and Through the day.
  - World stress says STRESS (credit level and funding). It is a stress composite, so it stays its own board, not a switch.
  - The core is the 05:30 issue and lags intraday credit.
- **2026-12-02, `fundamental-core` (layer 2):** 64 checks, 51 agree, 12 differ, 1 missing. Rank rho: V1 0.72, V2 0.29, fx-factors 0.33.
  - **JPY opposite to the factor scorecard:** the scorecard has no carry or price pillar, and the desk factor anchor reads fx-factors.
  - V2's F1 data momentum drops quarterly dims that the scorecard keeps (a second staleness rule).
  - V1 reads the core exactly (NZD dropped by its 120-day age rule).

## Log

- 2027-01-02: PANEL REVIEW, Markets and FX, Record and Data status. (1) `range-pressure` is the one list of bigger-day conditions: `data.n` and `data.on` count six tested ones (they were 3 there and 4 on Macro); `data.pressure` stays the three-rule object for `atlas.html`. (2) New shared maths `js/core/publisherDates.js`: the newest date inside each main series, graded on its publisher's own calendar, served as `inside` on `/api/data-health`. (3) `/api/copper-gold` carries `split`: copper, copper against gold, and its links with the Aussie and kiwi, with and without a one-day shock (`js/core/dayShock.js`). (4) `/api/market-live` refreshes its copy of the risk state while the markets are shut, so the header prints the core's newest issue.
- 2026-12-23: WIRED IN AND A SWITCH BUILT OFF (owner: "wire in the others now"; the range line "switch if it passes"). (1) New L3 datasets `range-pressure`, `nq-rates`, `line-touch`, read by the terminal (`js/terminal/sizeReads.js`), Helix's core facts and the Ask agent; the jobs report read reaches Helix for three days after it prints. (2) `js/core/rangeLine.js`, service flag `chosenRangeLine`, OFF: a new forecast is stamped with the chosen line (persistence and implied vol) and every reader that follows the switch prints the line the forecast was made with; forward-scored consumers are pinned to the export line (the lists are in the file, its test fails a reader on neither). It waits for the sealed holdout of 2027-01-04. (3) `scripts/unused_findings.mjs`: validated findings nothing live cites, report only.

- 2026-12-22: ONE ANSWER PER QUANTITY on the desk terminal (owner: "I don't want the same site showing contradictory info. That is what the core engine build was meant to do."). (1) L3 `range-used` built and switched: the cards (95%), the Monitor / vol clock (the older `hl_median` line) and the fitted median (79%) disagreed on EUR/USD; one definition now, served on `/api/market-live`, `/api/live-layer`, `/api/vol-clock` and `/api/core/range-used`; the River junction keeps its ADR scale (pre-registered base rates) and says so. Forecast check on 1,809 market-days: fitted median exceeded 53.6%, older line 34.5% (target 50%). The cards' day-type word ("trend up") is gone (day-type-expansion NULL): position in the range in words instead. Session windows moved to `js/core/sessions.js` (same hours). (2) `ccy-strength` core-ccys-4: every terminal strength display reads the core; headline = today; rolling windows a labelled switch; a noise floor under every named leader; unit renamed from σ to typical moves (numbers unchanged). (3) `risk-state` is the one risk lead (Regime tile, header chip) with flags, world stress and the equity leg beneath it as components (`js/core/riskLead.js`); the desk's regime word is commentary.
- **2026-12-02:** Owner chose layered APIs, built alongside and switched one reader at a time.
  - Step 1: `cb-pricing` core store and compare are live in shadow (commit 232095506). `core-brain.html` added.
  - Contract (`js/core/registry.js`), envelope, guard test and this tracker added.
- **2026-12-02/03 overnight (owner asleep; brief: build it all, impact nothing):** every planned layer-1 dataset plus layer 2 is built in SHADOW.
  - New: `yield-2y`, `ccy-strength`, `surprise-z`, `cot`, `risk-state`, `fundamental-core`.
  - No reader switched, no existing calculation changed. The desk terminal, desk run, newsletters, Helix, Jarvis, podcast and videos read exactly what they read before.
  - Shared plumbing: one compare registry in server.js (`_coreCompareFns`); the per-dataset log `core_compare_log_<dataset>` (90 days); the `coreCompare` service (every 6 h, one dataset at a time, plus one run 20 min after boot unless one ran in the last 5 h).
  - `core-brain.html` renders every dataset from the registry.
  - **Waiting on the owner:** the switches listed in the tracker's Next column, and the store faults above (UK 2y is a 5y, NZD 2y missing, surprise duplicates, the raw COT scale).
- **2026-12-03 (owner approved items 1, 2, 4 and 6):**
  - **y2 store:** GBP switched from IUDSNPY (the 5y) to the BoE GLC 2y. Every entry carries `series`/`tenor`; old 5y points are never carried. Second build at 18:30 London weekdays. Bias engine GBP proxy reads the 2y from this date, so its record is split at 2026-12-03. NZD: none found (RBNZ 403).
  - **risk-state:** neutral band |R| < 0.3 (core-risk-2).
  - **cb-pricing: shadow -> switching.** Macro summary ~3m/~12m, Helix week (priced path, next decisions) and Helix fact-check fed_path now read the core. CAD 3m 36->57bp, BoE 17 Dec 22bp->4bp; fed_path within 1.3bp and still agrees with the Atlanta Fed. No old fallback: if /api/cb-pricing is down those show dashes. Remaining readers listed in the tracker.
  - **surprise-z: store deduped at read** (dedupeReleases, 36 h rule, latest most-trusted copy; 3,754 copies dropped of 17,270). Index moves: CAD −0.11→−0.20, CHF −0.02→−0.13, JPY −0.25→−0.31; recent counts roughly halve; bias releaseZ unchanged; stored KV unchanged.
  - **ccy-strength: core-ccys-2** adds `fxday` (since 17:00 NY) and `london` (since 08:00 London) windows: same WLS fit on the feed's cached bars (`feed.bars()`, no new fetch), σ scaled by a pooled 24-hour variance profile. Compare checks market-live, jarvis-ccy and desk-oc on FXDAY rows (rolling 1D kept as reference), so those check counts change from this date. Replay: readers' rank rho 0.70 vs rolling 1D → 0.92-0.93 vs fxday (01:00-21:00 London); 22:00-00:00 London disagrees by design (FX day has rolled).
  - **cot: one scale (owner).** Raw contract-count percentile retired; 13 readers moved to share of OI (the core's pct). Global Read 95/5: ES, 10Y, palladium off; cocoa on. AI per-pair prompt fixed: 'Net % of OI' was printing a percentile.
  - **desk-anchor-composite registered** (forge/DESK_ANCHOR_COMPOSITE_PREREG.md); daily snapshot desk_anchor_<date> from 2026-12-04. History run waits for the owner's go.
  - **ccy-strength core-ccys-3:** `today` (since 00:00 London, owner) added; live layer, Jarvis CURRENCIES and the desk card read it (σ; old u rows kept as market-live ccyU for the risk tape and compare). Replay, price-read and the /api/ccy-strength readers adopted; World matrix, Market Read and evening issue not switched (not duplicates / need a snapshot). The live layer now rebuilds the core at most every 5 minutes in the FX week (about 9 free OANDA calls a minute).
  - **desk-anchor-composite history (descriptive, CONTEXT):** pillars 1d +0.05, 5d +0.10, 20d +0.24 rank IC (57/53/38 days); V1 1d +0.29 (13); V2 1d +0.22 (10). No decision; factors vs fundamentals is forward-only from 2026-12-04.
  - **Owner: "smash through them all" — round 2 switches:** cb-pricing (Jarvis lanes, Desk Pack, Taylor, fed-path page, Fed→yields join, Helix podcast, statements board); surprise-z (live reader deduped, Nasdaq fetch-offset fix + fetch log, fx-factors on core); cot (fallbacks removed, history readers + Helix week on core; JPY/CAD/CHF sign fixed in Helix); risk-state shadow→switching (regime frame, Global Read axis, morning brief + per-pair prompt; 12-03 Mixed→Risk-off); yield-2y shadow→switching (boards, fx-factors incl. CHF, g10-rates, Helix week; store keeps 90 points). Frozen: bias engines V1/V2/intraday. Not touched: vol pipeline.
  - **cb-pricing round 3 + docs (owner):** the Rates and policy board's Fed path card reads the core (fpWithCore; core down = "not loaded", no fall back), and so does the Overview map's priced layer (core m3/m6/m12; age chip = the futures strip). Docs: snapshots are a per-engine save, not a layer; layer 0 coverage map added; `cb-language` proposed as the next layer-1 dataset.
  - **cb-language built (owner: "build it"), shadow:** one store per bank: statement, change, every scored document of the last 4 meetings with publishedAt (bank calendar, URL day or window bound) + scoredAt + knownAt, follow-ups vs statement, newest word, speaker drift, Beige Book. Compare 57 of 57 agree with the scorecard, statement board, speech drift and history. 53 of 64 documents were scored more than 2 days after publication (back-fill), so a replay must use knownAt. Speech drift statements switched to the core. Scorecard cbSentiment left on the old read (frozen bias stance).
  - **cb-language shadow → switching:** the statement board (/api/cb-board) reads through the core loader; rebuilt on production data, all eight bank tiles identical, so its readers (Desk terminal board + bank summary, Desk Pack, desk snapshot, currency card, map stance) are on the core with no number changed.
  - **cb-pricing round 4:** the desk snapshot's fed section records the core Fed path (/api/fed-path gains an additive `core` field), tagged `src: 'core'`; Since you last looked skips the Fed comparison across the switch. BoE path view = the core's BoE source, not a duplicate. Every non-frozen reader is now on the core.
  - **ccy-strength 21:00 snapshot:** write-once `core_ccy_london_<date>` (London + since-midnight windows) at 21:00–21:30 London weekdays; `/api/core/ccy-strength/london`; the evening writer gets the core ranking as its own line beside the u chart (the chart stays u, matching every market tile).
  - **Data quality layer (owner: "a quant in front of every engine"):** `js/core/quality.js` + a `QUALITY` rule list in all eight datasets; fail = withheld, warn = flagged; `/api/core/quality`; daily worst-run in the compare log; Core Brain page panel. Production dry runs before shipping: cb-pricing 7/7, COT 14/14, risk 5/5, cb-language 73/73 pass; yield-2y CHF 3 sessions late (warn); fundamentals AUD/CAD retail sales + NZD CPI discontinued (warn); surprise-z found the BoC 2026-10-28 decision held twice with conflicting actuals (2.50% hold vs 2.25% cut, 0.3 s apart; the cut copy was in the CAD index at -3.9σ): both withheld. Currency strength (56-triangle cross-rate check on the live bars) is verified after deploy (the bars live in the server).
  - **BoC 2026-10-28 fixed (policy-rate check):** the stored 2.25% was the bank fill read before Valet showed the hike; bank fills now need two agreeing observations, and every bank-filled decision over a week old is re-read twice a day, corrections folded in at read (stored rows untouched). Production: 2.50%, in line.
  - **Wrapped engines (owner: "like for like, just migrate"):** 46 engines registered on layers 1–5 (`js/core/engines.js`), maths unchanged; each route tapped for the quant check (reported, never withheld); `/api/core/e/<key>`; off switch `SVC_CORE_TAP=0`. Data health gains a `retired` state (switched-off bots, EVZ).
  - **yield-2y readers:** FX fair value (USD, JPY, CAD, AUD) and financial conditions (US, JP) read the core 2y, older history from the same issuer only; EUR/GBP stay (different instruments).
  - **surprise-z side by side:** the calendar grid shows the core point-in-time z (`zCore`, "c±x") beside its own z, which is unchanged. The live reader, Telegram and the bias rule keep their scale: switching would change sign for inverted series and the alert timing (owner to choose the scale after seeing both).
  - **Layer diagram:** `plans/core_brain_layers.svg`, in this doc and on the Core Brain page (Access page link, owner only).
  - **2026-12-04, owner rule for every remaining switch:** "all layers use data in the same way as previously, just coupled". Each reader's existing calculation moves into the core unchanged; it is proven identical on production, then the reader reads the core. No reader changes scale, units or meaning.
  - **cb-language → scorecard cbSentiment switched:** `_loadCbSentiment` reads the core (`scorecardStance`); 14 of 14 checks identical (7 currencies, score and meeting date). The old KV read stays only as the compare's reference (`_loadCbSentimentDirect`).
- 2026-12-04: the catalogue (`js/core/catalogue.js`). Every one of the 726 routes that predate the build-on-the-core rule is now registered with its layer: 252 ops (layer 0, settings/status/admin, not analysis), 98 data (L1), 4 fundamentals (L2), 211 derived and research engines (L3), 85 decisions (L4), 16 narrative (L5), 60 views and track records (L6). The baseline file is gone: the route guard now needs every GET route in the wrapped engines, a core dataset or the catalogue. The tap checks every catalogued analysis route light (built, errors, empty, future; no schedule check until each cadence is known) on the answers it already serves, nothing new is fetched; `/api/core/catalogue` lists layer and last check per route. Layers were set by route name and are corrected by hand as each brick is migrated. Maths and outputs unchanged.
- 2026-12-04: step 3 begins with a map of duplicate calculations (`scripts/core/duplicate_reads.mjs`, `plans/archive/core_duplicate_reads.md`): 77 raw sources are read by two or more separate pieces of code. Migration order by family: cb futures pricing, VIX, US 10y/2y, OI store, vol forecast store, credit HY, broad dollar, Fed path.
- 2026-12-04: family 1 (cb futures): `js/core/cbPricing.js readFutures` is the core's one read of KV cb_rate_futures_v1; /api/cb-expectations and the core cb-pricing build use it (same parse, identical by construction, checked on production after deploy). Left as they are: Bias V2's snapshot (frozen) and the desk-run policy step (its own retry).

- 2026-12-04: VIX checked: Cboe and FRED VIXCLS closes agree on all 517 shared days (2y); the readers differ only in freshness (Cboe a day sooner), so no switch. The FRED families (10y, 2y, dollar, HY) are the same series through cache or direct pull. New L1 dataset `oi` (js/core/oi.js): the data layer's one read of the OI store, values copied unchanged, quality in front (book, walls and max pain vs spot, P/C, basis, pipeline warnings); 189 of 189 fields equal to /api/oi-store on the 4 Dec store.- 2026-12-04 afternoon: readers onto the core reads. vol-forecast: six module readers (daily read, trade plan, vol state, HAR / stress / drawdown shadows) read through js/core/volForecast.js readLatest (their own parse and error rule); five identical on production, the HAR shadow differed only because a USDJPY hourly fetch failed after the restart, an old fault now fixed (no day cached with a symbol's candles missing; one paced retry). oi: 17 readers + the paper record read through js/core/oi.js readStore (kvSafe where they caught a KV failure); three that reuse the raw text stay as they are, plus /api/oi-store itself (memo on raw), the OI bot zone builders and three bundle reads.
- 2026-12-04: bias inputs. COT switched: V1 and V2 read the core COT store (12 of 12 identical before the switch). Already on the core: 2y (yield2y_daily_v1 is the core store), central-bank stance (scorecard cbSentiment reads core cb-language). Not switched: data momentum (core rounds to 2dp, V1 uses the unrounded mean of the same scorecard), risk R (the core risk state is built from it). Surprise readers (eco grid, live reader, Telegram) already read the same deduped rows as the core; the reader scale stays theirs by the owner's rule.
- 2026-12-04 evening: batch A (vol store): js/core/volForecast.js readDay / readSession (vol_forecast_<date>, vol_session_<date>), the six vol modules' 12 dated reads switched (same parse; kvSafe where they caught a KV failure). Batch B (OI leftovers): js/core/oi.js readKey for oi_store / oi_store_cmdty / oi_history; 10 more readers switched (OI reachability, OI signal check, OI history, options history, OI profile and tiers exports, vol zones, the AI context, the daily archive). Left in the vol store: ~40 server.js reads with mixed parse styles (archive, reference, hit-rate routes).
- 2026-12-04 evening: batch A/B after the deploy: oi-reachability, oi-signal-check, options-history, drawdown/stress shadows, vol-state identical; daily-read and trade-plan differ only in lastTick (null straight after a restart), oi-history only in the 9th decimal of EUR/USD wall strikes (live spot).
- 2026-12-04 evening: batch E. New L1 `curve` (js/core/curve.js over yield_curve_v1): 56/56 equal to /api/yield-curve, 8/8 pass. New L1 `macro-series` (js/core/macroSeries.js over fredhistory_series_*, 31 series): against /api/fred (fred_data_v3, a second pull) 21/21 same-day values equal, 0 differ, 4 where the dashboard holds the day before; quality 28 pass, 2 warn (ECB and BoJ short rates stepping after flat months: real). Weekly-released series (DTWEXBGS, DEXJPUS, ACM tp10/fy10) judged on a 7-day schedule. Readers switched to readSeries (same read, same parse): _watchInputs (chain), the funding floor, /api/macro-changes, risk flags (kvSafe), /api/state. Bias engine FRED reads untouched (frozen; their parse is raw || '[]'). PRODUCTION after the push: macro-series 22/22 same-day equal to /api/fred (0 differ, 4 a day apart), 29 pass 2 warn; curve 56/56; macro-changes identical; risk flags and /api/state differ only in live prices (MOVE, SPY/TLT, SMH/XLE/XLRE), every FRED-fed number identical.
- 2026-12-04 evening (project lead queue from plans/archive/core_duplicate_reads.md): (1) FRED cache finished: release-reaction VIX, trade-decision macro history, levels.js yield-spread z via readSeries; the six fred_data_v3 readers via readDash (each keeps its unwrap). FIX: data health 'FRED dashboard cache' leg read .data from a { d, t } store and was 'unknown' forever. (2) Vol archive: vol_forecast_index (desk volcheck, archive, range, export, levels history, scheduler x2) and C.OG references vol_reference_index / vol_reference_<date> (10 COG research routes) via volForecast.js readIndex / readReferenceIndex / readReference (jsonSafe for readers that skip a malformed day). (3) Fed path: mpt_store_v1 via cbPricing.js readMpt (fed-path, data health, morning brief). (4) OI tail: 11 more readers via oi.js readKey; kept raw by design: /api/oi-store memo, a savedAt reader, an od.data lookup, oi_history_meta / oi_history_raw.
- 2026-12-04 evening, production after 3c8261d: 21 routes snapshotted before/after. Identical: fed-path, release-reactions, trade-decision state, desk-volcheck, vol archive / range / export / compare / reference / reference-dump, cog-dow, cog-level-poc, cog-overlay-test, cog-reverse-engineer, sr-zones export, levels-history (89 sessions, 48% on re-request; the first call after the restart gave 80: its 90 parallel vol_session reads drop failures silently, a known fragility). Live-only: oi-levels, oi-reachability, sr-zones, vol intelligence (spot, basis, spread, session). Data health: the fixed FRED leg first judged the monthly OECD 10y on a daily clock ('dead'); now only daily legs count (prints more than 5 days apart skipped), worst leg aud_usd (H.10, weekly release).
- 2026-12-04 evening: vol-store push 99ed9a4 checked on production: session, archive, by-date, audit, hit-rates (json and text), newsletter archive byte-identical; /archive/bulk-export now serves (984 KB; was a 400 behind /archive/:date). Credit-and-flows dataset closed as covered (HY, IG, SOFR, IORB, RRP in macro-series; credit and liquidity boards are wrapped L1 engines; a third copy would split the one truth).
- 2026-12-04 evening: new L1 `econ-levels` (js/core/econLevels.js): one read (readEngine, plain parse) of the 11 engine stores the scorecard reads, one level shape for CPI headline/core, GDP, unemployment, wages, participation, retail, confidence, PPI. On production stores 53/53 equal to the engine routes; quality 49 pass, 4 warn: AUD and JPY unemployment/participation still on September (October published; the OECD mirror lags). Readers switched (same parse): the scorecard's 11 reads (feeds fundamental-core and, through it, the frozen bias engines: identical by construction, before/after diffed) and the Taylor board.
- 2026-12-04 evening, econ-levels push 08e519b: compare 53/53 on production. The scorecard first lost its rates factor after the deploy: rate_diff_v1 was the one scorecard store on the Railway file store (missed by the 2026-08-08 persistence list), so every redeploy dropped it until the poller's 116 s boot tick; the scorecard was identical once rebuilt. FIX 07f6a42: rate_diff_v1 in kv.js _CF_EXACT. Noted, not changed: the rate-diff poller is dueAfterDays 1 on a monthly series, so it rebuilds every ~20 minutes (FRED calls and now a CF write each time).
- 2026-12-04 night: new L1 `intraday-levels` (js/core/intradayLevels.js over KV range_line_confluence, the producer's structural levels from js/levelSources.js): 19/19 instruments equal to /api/range-line-bot/confluence on the production artifact, 20/20 pass. Readers switched (same parse): the level-scenario shadow getConfluence, /api/range-line-bot/confluence, /api/range-line-bot/zones. Not in v1 by design: ladder lines (vol-forecast), OI walls (oi), session references (London open, Asia/London range: need M1 and a clock; next), the volume-profile copies (sr-zones, confluence zone export) which compute their own numbers. rate_diff_v1 rebuilt onto Cloudflare 19:22; its survival across the next deploy is the check.
- 2026-12-04 night: 'fiscal and news' split by evidence (scoping: fiscal_* and the news stores each have one owner or one helper; the calendar is the duplicate). New L1 `event-calendar` (js/core/eventCalendar.js over fetchWeekEvents, the shared 30-minute cache: no extra pull); its compare is the second ForexFactory pull in _refreshCalFeed (own parser, own clock): 106/106 scheduled rows agree, upcoming high-impact set empty on a Friday night (Monday is the real test). Next: fold the two pulls into one once the compare holds through a week; a news-outcomes dataset (release_reaction_log_v1 + newsOutcomes) after. Never call: POST /api/desk-news/run, the newsWire tick, POST /api/fiscal/fetch-now (paid model calls). intraday-levels after deploy: 19/19, readers byte-identical; rate_diff_v1 present 9 s after the 7da2d54 restart (fix proven).
- 2026-12-04 20:08: owner "three biases is too many": biasEngineV2 and biasEngineIntraday switched off (js/serviceFlags.js, 2e07853; DEFAULT_OFF in the flag test; A14 allows the test file). V1 (05:30, feeds the DBP) and the Desk Bias Process (06:00 issue, 21:00 review) stay. V2 stored records stay readable; SERVICES_ON=biasEngineV2 restores. The core stores that compare against V2 keep reading its last records (comparison only).
- 2026-12-04 21:00: layer 0 one door to FRED (js/core/fred.js fredFetch: same Response, pull log /api/core/fred-pulls): 11 FRED-fed routes identical before/after (7f9e6b6). L3 `release-outcomes` (reaction log % vs news outcomes pips, read only): 15 releases in both, direction 15/15; sizes not judged (whole pips, no spot), implied spot spreads wider than rounding: check against bars. L1 `session-refs`: a map found ~7 Asia, 4 London-open, 9+ day-open and 4 prior-day definitions live; the dataset holds each named definition as its readers compute it; production 96/96 (digest Asia 16/16, market-live sessions + yesterday + week open 80/80). Fixed: vol-level alerts session high/low from 150 M5 bars (~12.5h) -> 300. OANDA door parked (next to trading paths). Next: watch session-refs on Monday's live session, then switch readers per definition; 22:00 V1 shadow issue (owner may say no).
- 2026-12-04 21:10 TIDY PHASE (owner: "will this be tidier and cleaner eventually"). The shadow step ADDS code for a while (core + old copy side by side); tidiness comes from the last two steps, which every dataset must reach: (1) switch: readers read the core; (2) delete: the old copy's code is removed once the compare has been clean for its period. Counted in one number that only goes down: separate copies of the same number (scripts/core/duplicate_reads.mjs: 63 raw sources read by 2+ pieces of code on 2026-12-04, was 77) plus definition copies (session refs: ~7 Asia, 4 London-open, 4 prior-day). Definition merges (e.g. Asia 00-06 vs 00-07) change a reader's meaning, so each is the owner's call with a recommendation. First deletions due: old cb-pricing paths (mid-Dec), the second ForexFactory pull (after 11 Dec), the duplicate FRED fetch helpers (server fetchFredSeries vs js/fredFetch.js vs zscoreSpreadEngine fetchFredObservations: three copies of one function).
- 2026-12-04 22:00 OWNER RULING: "Asia is London midnight to 6am" (00:00-06:00 Europe/London, DST-aware). Done (6b09780): market-live sessions Asia 00-06 (06-07 no session; London/NY unchanged) + terminal tooltip; core session-refs holds one Asia (asia0006), 00-07 retired; digest/asia-today already 00-06. Session-refs vs digest 16/16 after deploy; market-live re-check Monday (FX week shut at deploy). Still on another window, each with its plan: level-scenario shadow 00-07 (pre-registered forward test, model fitted on it: keep to its end, refit on 00-06); levelsV2Engine 22:00 UTC + 6h, 5m bodies (live levels.html zones: switch next, with a version note); TDE first bar + 6h bodies (runs only with TDE_PAIRS); QMR gates 21:00-08:59 UTC H1 (an "overnight" window for the index gates, validated as such: relabel overnight, not Asia); fib atlas 00-06 London bodies (bot off); research engines default 00-06 UTC and two pass 'Europe/London' which rangeFibEngine silently reads as UTC (fix the string); footprint.html labels Asia 00:00-07:00 UTC.
- 2026-12-04 23:10 (owner: "just swap and build it all out"): swaps proven identical on production: the digest / asia-today Asia read on session-refs (ba98129); every read of the eleven release-engine stores (routes, refresh status, pollers, PPI seeds, vol intelligence rate-diff) on readEngine, 17 routes identical (1bd95c5). Registry: cb-language, vol-forecast, econ-levels, curve, intraday-levels adopted (every reader on the core; old ways wait out the clean period, then delete). Built (8c21974): Helix fact check refuses a fact whose core item is withheld (macro-series yields / vix / hy, cb-pricing USD, yield-2y); the desk alerts read /api/core/quality, a dataset withholding a value is a Desk Terminal alert chip and one Telegram line. Checked first (owner): QMR alerts retired in code (QMR_ALERTS_RETIRED) and its Telegram off; levelsV2 Telegram off, model built 2026-06-30; TDE idle (no decisions); fib atlas off; volLevels Telegram off (superseded): candidates to switch off, owner's list.
- 2026-12-05 09:00: layer 0 doors finished. FRED: the three copies of the series fetch folded into one (js/core/fred.js fetchFredObservations, moved unchanged from js/zscoreSpreadEngine.js with its governor and retries; server.js and js/fredFetch.js fetchFredSeries call it; zscoreSpreadEngine re-exports it). OANDA: one read door js/core/oanda.js oandaRead (GET candles / pricing only, never orders, by construction and test) on 38 server.js sites and 13 in modules; pull log /api/core/oanda-pulls (afb0ac9). Bias V1 22:00 London issue (owner 2026-12-04): the same V1 Sunday to Thursday 22:00-22:30 for the next London weekday, write-once KV bias_engine_eve_<date>, /api/bias-engine/eve; the 05:30 issue stays the scored record.
- 2026-12-05 10:00 (owner: "do them all"): dormant systems OFF (qmrMonitors, levelsV2Alerts, volLevelAlerts, tde, fibAtlasPlan; no reader, alerts already off; SERVICES_ON restores). Nine datasets ADOPTED: cb-pricing, yield-2y, surprise-z, cot, ccy-strength, risk-state, oi, macro-series, fundamental-core; each by-design holdout named in its registry finding (frozen V1 inputs, readers that need longer history, different units or models). Left: session-refs switching (market-live sessions, Monday with live bars), event-calendar shadow (fold after 11 Dec), release-outcomes shadow (no reader; size gap closed: both stores match the raw M1 bars exactly, the implied-spot spread was rounding in the check). Tidy scan: the old modules are almost all still used by the by-design readers (6 unused helpers only), so deletion follows each holdout's retirement, not a date. Asia follow-ups: rangeFibEngine dayStartEpoch throws on an unknown tz ('Europe/London' was silently UTC); its research callers pass 'utc' explicitly (same numbers); footprint Asia 00-06 London. Levels V2 keeps 22:00-04:00 UTC: its learned policy was fitted on it (refit, not relabel; alerts off).
- 2026-12-06 afternoon: layer-3 input map (all 27 derived engines). Every engine that reads data the core holds already reads it through a core reader (risk flags, Taylor, CB expectations, Fed path, factor scorecard, vol forecast). The rest pull through the layer-0 doors or read their own output stores. The one structural gap: the FRED-fed engines (financial conditions, FX fair value, term premium, rates board, wider market, terms of trade, world monitor, factor-scorecard VIX) pull 0.6 to 12 years of history, and the core's macro-series holds only the 90-print cache, so they cannot switch without a deep-history dataset (next). Moved today, same parse each: the Desk Terminal replay, ghost walk and OI-over-time routes (core oi.readKey, volForecast readDayPlain / readIndex); the State page's country stores (econLevels.readEngine); the 2-year store (new core yield2y.readStore, server _y2Read now calls it); the Fed path's second futures pull (new core cbPricing.readZq).
- 2026-12-06 15:30: layer 0 FRED shared history (js/core/fred.js fetchFredObservations, the one series fetch about 30 engines use). The pull log showed 185 pulls for 115 series after a restart (2y, 10y and VIX seven times each: every engine asks its own window on its own clock). Now one pull per series serves every caller for 15 minutes, fetched from the widest start any caller has asked for; each caller gets a new Map of the observations on or after its own start (FRED's observation_start is that same cut), errors never kept, copies older than 15 minutes dropped. /api/core/fred-pulls adds `history` (calls, shared, pulled). Not changed: the fredgraph CSV readers (_fredCsv), the release-actual pollers (own fredFetch), BoE pseudo ids.
- 2026-12-06 evening: FRED CSV pulls (_fredCsv: rates board, regime, wider market and the rest) shared in the core too (fred.js sharedWhole, 15 min, own copy per caller). Tracker: vol-forecast, curve, econ-levels and intraday-levels ADOPTED (no reader goes around the core; Bias V1's frozen gather excepted). Checked and left: surprise-z per-print z already in the core (switching the eco grid / live reader changes their scale and sign: owner); the live risk tape stays on its intraday u measure by design (registry); NZD 2y and RBNZ statements blocked at source (RBNZ firewall 403 to the server and the laptop; the code does not get round it).
- 2026-12-06 night (owner: "remove the 3, migrate the others"): REMOVED the release-outcomes comparison, Jarvis's old buildLanes and the NZD 2y RBNZ pull. MIGRATED: Bias V1's gather and the core R read through the core readers (cbPricing.readFutures, econLevels.readEngine, macroSeries.readSeries) with V1's own retry / unwrap / error rules (live V1 read compared before and after the deploy); /api/market-live (the live layer and risk tape) wrapped on the core as a layer-3 engine; NEW layer-0 door js/core/cbDocs.js (cbFetch, a logged drop-in for fetch) under every central-bank statement, minutes, speech, RSS and Beige Book reader (fomcFetch, beigeBookFetch, ecbFetch, boeFetch, bojFetch, cbPageText.fetchHtml for BoC / RBA / RBNZ / SNB), pull log at /api/core/cb-doc-pulls. Corrected: the old COT raw percentile (specPct) is read by the switched-off bot/ cot_filter and the COT page's two-scale table, not by the Signal Copier; it goes with the planned worker clean-up.
- 2026-12-06 late (owner: "do it all"): STORE DOOR. `js/core/stores.js` + `/api/core/raw?key=` + `/api/core/store-reads`: the stored text of any key a core module reads (the held set is built from the modules' own key constants, plus the dated vol_forecast_/vol_session_/vol_reference_ and fredhistory_series_ families), verbatim, in the worker's `{ data, timestamp }` / `{ miss: true }` shape; other keys are refused (404). Moved onto it, same parse: the server's raw OI reads (/api/oi-store's memo, the OI bot zone builder); the browser's OI reads (js/oi.js page loads, forecast-path, today, oi-dashboard, oi-dashboard-v2 history + commodities, cot-extremes fallback); Python: the two gamma studies (oi_history), oi_recon seed + daily check (oi_store), the range-line bot's confluence read (bot switched off; code only). New `pylego/core.py` (CoreClient, same retries as KvClient) + test. The jobs reader's Wayback pulls of BLS's release page now go through the publisherFiles door (`URLS.empsitWaybackIndex/Copy`), same request and parse. Still on /api/kv/get by design: bot configs/plans/status/credentials (each bot's own store, not core data) and the OI page's read-modify-write merges (a writer reads the copy it writes back).
- 2026-12-06 21:40: LAST DOWNLOADS ONTO DOORS. A list of every fetch() in the server's module graph (828 files) found ~25 downloads still bare. New `js/core/web.js` (webFetch: a logged drop-in for fetch, by group and host, never logs query strings; `/api/core/web-pulls`) for the sources with no door of their own: research-pod feeds, literature, news wire, Yahoo headlines and chart fallbacks, fiscal pages, Yahoo crumb (cog loader), Finnhub (TDE, worker events/surprise), CFTC (worker cot, cot-extremes), Myfxbook. Central-bank pages (ECB press RSS, BoJ opinions/minutes, Beige Book PDF, CB speeches) onto cbDocs. The worker's OANDA reads (ohlc, 1m, book, spread, regime candles) onto oanda.js `oandaRead`, its FRED history onto `fredFetch`, its ECB onto cbFetch. All drop-ins: same request, fetch's own Response. Unused bare helper removed from flowChainSources. What is left bare: the list above.
- 2026-12-06 23:10 (handoff session; owner answered three open decisions):
  - SURPRISE SCALE settled: readers keep their own SD-of-60 scale; core z stays a side column (registry finding). Nothing changed.
  - RISK TAPE units: owner "decide later" (stays u).
  - DESK ANCHOR: owner chose the layered arm, "add pillars, keep factors". Prereg A25 (forge/DESK_ANALYST_PIPELINE_PREREG.md):
    js/deskVoice.js anchorToPillars runs after anchorToFactors in the desk run; a currency bias against the core pillars' clear
    direction (|c| >= 0.15) naming no pillar overruled goes to 0, skipped where factors clearly (|z| >= 0.5) disagree with the
    pillars. Pillars read in process (_coreFundStore). Dry run on Friday 4 Dec's book: zeroes none (JPY, CAD against the pillars
    but their whys name "policy"/"labour" ... "overruled"). First run under A25: Monday 7 Dec. Behaviour change by owner decision.
  - Sunday-evening checks on production: core R recompute vs stored V1 (no core record yet, first is Mon 05:30): 2, 3, 4 Dec
    identical; 30 Nov and 1 Dec differ only on credit because the recompute sees HY OAS prints FRED published after the issue
    (expected, the route says so). session-refs vs market-live after the FX open: prior pdh/pdl/pdc/wo 20/20 agree; the
    Sunday-evening session rows differ by 0.03 to 0.17u, always the core beyond market-live, which is its cached copy ~40-60 s
    older (timing, not definition). The real check is Monday's completed Asia and London sessions. /api/market-live built at
    22:00 with 0 markets (quality pass: the light check does not look inside), 33 markets by 22:49. Event calendar 2/2 on the new week.
    IBKR 8 Dec roll: automatic (Mar27 Eurex contract files present), the memory note was stale.
- 2026-12-09 (Monday checks banked; FRED, calendar, live-layer quality):
  - MONDAY CHECKS PASSED: core R vs V1 identical on 7 and 8 Dec (score -1.25, every driver equal; V1 retirement asked after ~a week,
    about 14 Dec). session-refs 84/84 agree on completed sessions (asia 28, london 12, ny 12, prior 32). Event calendar passes 7-9 Dec.
    A25 runs: /api/desk-run head.book.voice.anchoredPillars present, empty (zeroed none) on 9 Dec.
  - DUPLICATE SCAN re-run (scripts/core/duplicate_reads.mjs): 526 analysis routes, 165 raw sources, 40 read by two or more pieces of
    code (77 on 4 Dec), 15 of them already held by a core dataset. OI and vol forecast no longer appear (adopted 4-5 Dec). What is left
    is mostly NOT a duplicate number: central-bank hosts are different documents per module (speeches, calendars, policy rates, yields;
    the one shared file, the BoE curve zip, is read for two different sheets), bot logs and research fetches. The real remainder:
    FRED series read by several engines (one shared copy since 6 Dec, each engine a different calculation), the API-vs-CSV double
    path for FRED, Bias V1/V2/core R side by side (owner decision), and the session definitions below.
  - FRED (df4009f, live): server.js _fredSeries (macro-regime-fx study) and _fetchFredDaily (/api/yield-coupling-real) read the shared
    FRED history instead of pulls of their own. Production before/after: yield-coupling-real 2Y and 10Y identical (5489 days each);
    the regime study rebuilt before and after the deploy identical byte for byte (128,914 bytes less builtAt).
  - FRED API vs CSV shadow compare (js/core/fred.js pathCompare, served as `paths` on /api/core/fred-pulls; memory only, no pulls of its
    own): first read 7/7 series identical over thousands of dates (BAMLH0A0HYM2 784, DFII10 5986, DGS10 5736, DGS2 5736, DTWEXBGS
    5245, T10YIE 5987, VIXCLS 9333; same last date). After about a week of identical reads, the CSV readers can share one copy.
  - CALENDAR (82d6143, live): the last good ForexFactory week is saved to KV ff_week_last_good_v1 (Cloudflare; only when it changed, at
    most every 10 min); with nothing cached (a restart while ForexFactory refuses) js/econCalendar.js serves that file unchanged, as a
    failed pull naming the copy's age, so event-calendar quality is warn (cached rows served), not withheld. First write 12:41:39.
  - MARKET-LIVE quality (3df8baf, live): a holds rule per wrapped engine (js/core/engines.js HOLDS); market-live with markets {} inside
    an open FX week (Mon 00:00 to Fri 20:00 UTC) now fails its check (reported, never withheld). 7 checks, pass at 12:43.
  - SESSION REFS stay 'switching': the compare covers the digest Asia (switched 4 Dec) and market-live. market-live's prior levels
    already come from the same refLevels the core uses; its live sessions include unfinished ticks, so moving them to the core's
    completed bars would change their meaning. The other readers (levelReach Asia 00-07, levelsV2 and TDE 22:00 UTC + 6h, QMR gates,
    desk 08:00 open, ccyStrengthCore) each use a window the core does not hold; moving any onto the owner's one Asia (00-06 London)
    changes its numbers: owner question.
- 2026-12-12 (duplicate calculations onto the core, after the 11 Dec validation pass):
  - NET LIQUIDITY: three more hand copies of WALCL - TGA - RRP call js/netLiquidity.js netLiquidityBn. Production proof, old code vs
    new on the live route's inputs: /api/liquidity-board all five items identical in value, asOf, 4w/13w change, percentile and state
    (old code reproduces the live route byte for byte; the unrounded spark points of the net line move in the last bits, max 9e-13);
    the Feed liquidity panel byte-identical (156 weeks, six rows); /api/state liquidity "today" 5937.2 reproduced, old = new on all
    225 DTS days. Left, with reasons: the COG shadow G1 (works in $M; through netLiquidityBn its flow rounds differently on 1 of 39
    stored days, 16.9 -> 16.8bn on 2026-12-08: not identical, owner call), js/globalLiquidityEngine.js (classic script shared with
    the page, missing legs count as 0), diversification.html (browser copy, same arithmetic), the Python research copies.
  - TGA: new L1 `tga` (js/core/tga.js, /api/core/tga): the H.4.1 week average, the H.4.1 Wednesday level and the Treasury statement
    close, each under its own name, not merged. Switched (same fetch underneath): liquidity pulse and the state layer (DTS, identical
    on 738 and 273 days against the live source), the Feed (WDTGAL, 228 of 228 to the bit); the Feed and Helix funding board take
    their TGA label from it (same text). Next: the readers that need WTREGEN in $M for net liquidity.
- 2026-12-12 (laptop jobs: the core now knows whether the laptop's feeds ran and worked):
  - Owner: "how does this migration know the laptop feeds are working, still active, have done their job?" It didn't: the server judged only
    the stores the laptop writes, by write time, and one session behind still read "fresh". Found on the day: IB Gateway refused or timed
    out the API 8-12 Dec, so central-bank futures, basis, skew, index option chains and rate legs failed every run (rate legs not once in
    three days) while data health showed fresh; the OI download wrote its store with its own verdict NOT OK.
  - NEW core dataset `laptop-jobs` (layer 0, js/core/laptopJobs.js, /api/core/laptop-jobs). The laptop task "MacroFX job report" (every
    15 min, hidden, read only) runs scripts/laptop_jobs/report_jobs.py: Task Scheduler's last run, exit code, next run and triggers for
    every MacroFX / Helix job, the jobs' own verdict lines, IB Gateway port 4002 -> KV laptop_jobs_v1 (allowed in _worker.js). Checks:
    laptop reporting (warn 40 min, fail 90 min silent), exit 0, on time (1.25 x the trigger gap + 1 h), own verdict OK, gateway.
    A data job failing fails the dataset, so /api/core/quality raises the desk alert; housekeeping and broadcasts warn. A data job that
    exits non-zero but wrote its stores after it started warns (the OI download's own compare). JOBS maps each job to the stores it feeds.
  - First live read 14:07: 23 jobs, 4 data jobs failing (the three IBKR central-bank / basis / skew / chain runs, OI), IB Gateway not
    listening, CB 0630 and the R2 backup missed their Saturday runs.
- **2026-12-16 (the room):** **The Morning, Live** (`js/core/morningSim.js`, `morning-sim.html`, `GET /api/core/morning-sim`).
  The owner turned down the replay three times in one day — prose, then data panels, then panels with highlights — and the third time named what was wrong:
  "its like reading a book each morning, was thinking it would be like a simulation and i would see charts opening and highlighting, notes being taken of key
  things found usefuly in 3d". Every version had rendered the data as a DOCUMENT, paced by the reader's scroll. A simulation is paced by a clock, has a place,
  and leaves a record behind it. So this is the same stored morning in a room: six monitors on a shallow arc (three.js r160, the vendored engine the Jarvis
  holograms use), the camera moving between them, each feed drawing itself in with the analyst's quoted figure bracketed where it really sits, and the findings
  printing onto a notes board that fills up as the act runs. One act at a time — `?act=world` is the first, and `know`, `ccy` and `asset` work the same way.
  - **What is real and what is staged, kept apart on the page.** Every number, panel, claim, feed id and clock reading is out of `desk_run_<date>` and
    `desk_pack_<date>` through `js/core/deskView.js`; nothing is generated or paraphrased. The ROOM is not: no desk ever recorded a screen layout, a camera
    path or how long anyone looked at anything, so monitor assignment, visiting order and dwell times are this page's staging. `STAGING` says exactly that and
    the page prints it in the corner. A sim that let those blur would be worse than the document it replaces.
  - **A citation is not always a feed.** The analysts' `evidence` field holds three different things: a pack feed (`global-read`), an Evidence Book entry id
    (`surprise-size-pooled-fx`) and a series or field name read inside another feed (`BAMLH0A3HYC`, `rrp`). The replay page showed all three as a feed missing
    from the pack, which reads as a hole in the data when two of the three are nothing of the kind. `citationKind` tells them apart; a non-feed cited beside a
    live feed now rides along on that feed's shot ("also leaning on …") instead of taking a blank screen, which cut the world act's dark cards from 17 of 56
    reads to 3 — the 3 being beats that rest entirely on banked results, which is itself worth seeing.
  - **A feed keeps its monitor.** Coming back to `desk-watch` lights the same screen again, because that is how a person works; when all six are busy the one
    not looked at longest is reused, and the shot records what it replaced.
  - Three faults in `deskView.js` found by building the room, each of which had been showing a blank panel on the replay page as well:
    a figure traced into a LIST (`flags[2].value`) rebuilt as an object keyed "2" that nothing could draw, so the list is now kept whole and becomes a rows
    panel with the quoted cell marked; a list of `{name, state, value}` records drew as a 4-point line whose x axis was the order the flags happen to be listed
    in, so a series now needs a time key or OHLC bars; and a figure written into a feed's own PROSE ("Canada November CPI 2.4% y/y vs 2.6% expected" at
    `items[16].title`) was traced but never drawn, which alone accounted for 11 of the world act's 13 blank screens — it is now a `quotes` panel showing the
    feed's sentence with the quoted token lit inside it.
  - Checked by standing the page up against the real 2026-12-15 run and screenshotting it headless: 48 shots, 42 live screens, 3 dark, 25 notes, 5.6 minutes
    of playback for the world act. Two fixes came out of that pass — the draw-in was clamped to frame time, so on a slow renderer a screen stayed half-empty
    for twenty seconds (it now lands in wall-clock time whatever the frame rate), and stepping while PAUSED left every monitor blank, because the reveal was
    driven by playback time rather than time since the shot came up.
- **2026-12-16 (afternoon act):** **The day does not stop at the book.** Two more acts on records the desk already keeps.
  *The afternoon* (`afternoonScenes`) is the intraday rechecks of the morning bias-process call: at each fixed hour and after each tier-1 print,
  every market is read again against the same six layers, and the recheck is stored BESIDE the morning issue, never editing it. One scene per slot,
  with every market's state, which of them moved, and the reason the desk gave — on 2026-12-15, 13 markets stood aside at the London open on a
  pending PPI, then 9 went active BEARISH at 14:00 because "the post-event reaction is negligible and does not contradict the bearish side".
  *The close* (`closeScenes`) is the day's score with its PLACEBO ON THE SAME TABLE — the same cards with their directions shuffled — plus the
  drift side, so the number is never read alone, and the page says a single day beating it is not evidence of anything. The desk's own evening
  reflection (worked / failed / lessons / watch) follows, labelled as a reflection, not a result. Both acts are optional: a morning with no stored
  rechecks simply ends at the book, and an unscored day has no close.
- **2026-12-16 (later still):** **The screen behind the claim** (`js/core/deskView.js`, `GET /api/core/morning-replay/beats`).
  Owner, on the first build: "that design feeds too text like ... show me what to look for, highlight the info and a sentence on what is being
  looked at and what was found, then move on ... each stage actually show me what numbers are looked at". The first build walked the morning as the
  desk's PROSE. The numbers it was looking at are stored too: `desk_pack_<date>` keeps every feed's actual payload, per analyst, for the same 34
  mornings. So each analyst scene is now a run of READINGS instead of a write-up. For each point: take the numbers out of the claim, find those exact
  values inside the feed the point cited, prune the feed to the quoted field plus the siblings it is read against (quoting `axes.risk.score` puts all
  five axes on screen), and draw it — bars, a sparkline, rows or a key-value grid, chosen from the SHAPE of the data so a feed that gains a field
  still renders. **A highlight is only ever drawn where the analyst's own figure is literally in the feed it cited**; a figure that is not there comes
  back in `unlocated` and is printed, because "the analyst quoted a number that is not in the feed it named" is exactly what a reader should see.
  Figures written into a feed's own prose are found there too and marked as prose. On 2026-12-15, 94% of the global-market analyst's quoted figures
  traced to a field or a sentence. The write-up is still there, behind a toggle.
- **2026-12-16 (later):** **The Morning, Replayed** (`js/core/morningReplay.js`, `morning-replay.html`, `GET /api/core/morning-replay` + `/days`).
  The desk already runs a documented process every morning and saves all of it — `desk_run_<date>` keeps each of the eleven analysts' typed reports
  AND what each was handed, both sides of every debate with their openings and their rebuttals, the red team's numbered challenges, the Head's answer
  to each, and the book; kept for good, one key a day. What was missing was the playback, not the recording. This walks one stored morning scene by
  scene. A shared module and global core routes, not a dataset: it quotes a stored run and re-runs nothing. Decisions worth keeping: (1) the walk is
  in the desk's own documented top-down order (global → currency → asset, evidence clerk first), and `ORDER_NOTE` tells the reader that the order is
  the page's choice, because the eleven actually run in parallel and are stored alphabetically; (2) every analyst scene carries that analyst's record
  from `js/analystScorecard.js`, including the CONVICTION SLOPE — on 2026-12-15 most analysts read "no clear edge" and several had negative slopes,
  meaning their confident calls come off less often than their hedged ones, which is the most useful thing on the page; (3) `NOT_PROVEN` is carried in
  the payload and printed on the page, because a smooth walk to a published book would otherwise teach the process as if the process were proven, and
  `plans/DESK_BIAS_PROCESS_SPEC.md` records that every direction test behind it came back near the base rate; (4) a no-hindsight guard in the test
  stops any scene carrying a field from after the run. 34 stored mornings on production as of 2026-12-16 (2026-11-03 → 2026-12-16), one per weekday.
- **2026-12-16:** **Believe It or Bin It** (`js/core/evidenceGame.js`, `evidence-game.html`, `GET /api/core/evidence-game` + `POST /call` + `POST /reset`).
  The Evidence Book played as a judgement drill: the claim as pre-registered, its sample and its bar, and the player calls the verdict before the result is shown.
  A shared module and a global core route, not a dataset: it is a view over the banked book (`js/deskEvidence.js`) with no new maths, no new data and no quality
  contract of its own. Three decisions worth keeping: (1) only SETTLED verdicts are dealt — 156 of the 990 entries were reopened or could not be traced by the code
  audit, and a verdict that is not settled is not a fact to score a call against, leaving 741 playable; (2) the verdict never leaves the server before the call, so it
  is not in the page source or the network tab (GET sends redacted cards, `POST /call` is the only reveal) and the redaction is guarded over every entry by
  `js/core/evidenceGame.test.mjs`; (3) the benchmark is named on the page, as the house rules require — the deck runs 36% underpowered, so answering "underpowered" to
  everything scores 36%, and that is the line, not 0%. Scored with a proper multi-class Brier, so a confident wrong call costs more than a hedged one and hedging a
  call you knew costs something too.
- **2026-12-12 (later):** `market-stats` on the core (owner: "yeah add to the core"). Layer 3, shadow. `js/core/marketStats.js` holds the page's live maths
  unchanged (sessions, ranges, ADR) plus the odds lookups as data, over the market-stats study tables and the shared desk-bars pulls (no new OANDA route).
  - The page's Live tab now reads `/api/core/market-stats?inst=`; old browser calc vs core compared on production bars (9 markets, every ~35 minutes over
    4 days): 966 of 966 rendered Live tabs identical.
  - Day card: `/api/core/day-card/live` carries `stats` (up to 4 odds lines per card market, each with its random walk; refreshed every 5 minutes).
  - In the quality board (the tables' summary: held and age; no bars). Not yet in the Ask agent (it needs a per-market tool).
  - Forward record (same dataset): the A3 prior-day break candidates (NQ, US2000, DE30) scored each weekday after 22:30 London on OANDA M1
    into R2 `market-stats/forward_v1.json`; `/api/core/market-stats/forward`. Prereg `forge/MARKET_STATS_PD_BREAK_FORWARD_PREREG.md`.
  - Ask agent: `session_odds` tool reads `/api/core/market-stats` (same state as the page and the day card).
  - Calibration record (2026-12-13): every market's live odds replayed at each half hour on the served 5-minute bars against what followed,
    folded into R2 `market-stats/calibration_v1.json`; `/api/core/market-stats/calibration`. Prereg `forge/MARKET_STATS_LIVE_ODDS_CALIBRATION_PREREG.md`.
    The forward and calibration records show on the market-stats page's Forward tab.

- **2026-12-18 — The Agent Desk (layer 6):** `js/core/agentDesk.js`, `GET /api/core/agent-desk`, `agent-desk.html`.
  Owner brought a Grok Bot advert (ten AI agents, $110 to $9,642 in 485 minutes on Solana launch tokens; labelled *AI content*
  by its uploader, "scenario replay" on the equity panel) and asked for the better version on our own data. The format was the
  part worth taking: ten seats, one job each, a visible handoff, a book you can see.
  - **A view, not a dataset.** Registered as a shared module + global route (like `evidenceGame`), because it originates no
    number: every figure is copied from the layer that owns it with that layer's own as-of. Inputs are gathered in process
    (rule 4): `_coreSwingBookStore`, the swing trades store, `_mlPayload`, `_coreVfStore`, `_coreIntradayLevelsStore`,
    `_coreSessionRefsStore`, `_coreCatalystsStore`, plus `js/deskEvidence.js`.
  - **Ten seats on three benches.** Swing (SCOUT, SIGNAL, RISK, EXIT, KEEPER) reads the swing book, which is where the
    validated inputs and the forward record are. Intraday (TAPE, VOL, LEVELS, CATALYST) describes the session and is
    watch-only by construction: no seat there has a forward record on this desk. CHIEF reads the other nine.
  - **The risk gate.** Nothing sizes unless a seat graded V has a validated input firing past its tested threshold AND the
    book that found it is held. Shut, the whole desk is reduced to description, and that is the correct answer.
  - **Every seat carries its evidence.** Each declares banked study ids; the verdict is read through `shownVerdict()` at build
    time, so a demoted or reopened entry changes the card on its own. `js/core/agentDesk.test.mjs` fails on an id the Evidence
    Book does not hold, and on a seat standing on an audit-reopened entry whose note does not say so.
  - First live call found three faults, all fixed with tests: the gate opened off a half-built book whose own seats were blind;
    KEEPER quoted a tally taken before the last two seats were built; the forecaster's `event_tag: 'none'` was being read as an
    event on all 51 instruments. Of the 25 studies the seats stand on, 4 are validated, 7 null, 6 underpowered, 6 unconfirmed,
    2 context — which is the honest headline, and the page leads with it.
- **2026-12-19:** Owner: "build the best one from the parts of the others but every asset needs a bias"; "we need similar [macro] for German, UK,
  Canadian, Japan, Swiss, euro". Two shadow datasets, no new weights and no new pulls:
  - `country-regime` (L3): the growth x inflation quadrant for all eight economies from the fundamental-core pillars, the priced path beside it,
    and the series quadrant where held (a disagreement is flagged). Japan, Switzerland, Australia and New Zealand had no quadrant before.
    Germany reads the euro area (German-only releases are not held). Context only: the quadrant tilt is UNDERPOWERED.
  - `asset-bias` (L4): the swing book score read as BULLISH / BEARISH / NEUTRAL for all 42 markets, its votes grouped into seven layers that add
    up to the score (the FX slow vote split back into the swing-bias inputs), the economies each market reads, a price state from the swing
    book's bars (trend, volatility, a CUSUM break alarm; description, untested as predictors) and what changed against the stored snapshots.
  - View: asset-bias.html. Hub: regime.html, regime-viewer.html and regime-backtest.html moved to Retired (nothing deleted; routes unchanged).
    The hub now applies a retirement over a saved layout once (`NAV_MOVES`), keeping the rest of the owner's layout.
- **2026-12-20:** `asset-bias` intraday (owner: "add the intraday watch flags and shadow re-read"; "track the price in OANDA at the read times and see
  if over the day the bias was right"). Four write-once reads a weekday (06:00, 08:00, 14:30, 21:00 London; KV `asset_bias_rev_<date>_<hhmm>`):
  every market's OANDA mid against the midnight snapshot's close, watch flags (1.5 daily sigma against the bias; high-impact releases since
  midnight) and a shadow re-read (the swing book rebuilt with the live mid as today's bar). The bias never changes intraday. Routes
  `/api/core/asset-bias/intraday` and `/api/core/asset-bias/record` (the midnight bias graded to each read and to the day close against a
  same-mix benchmark, excess interval taken across days; shadow flips graded from their read to the close). Under 60 days: a running count.
- **2026-12-21: state engines, phase 0 (owner: "start the state engines build with the risk appetite pilot").** The plan is
  `plans/STATE_ENGINES_SPEC.md`: eleven questions about the market, one layer 3 engine each, every reader on its output.
  - The contract is `js/core/stateContract.js`: one state word from a fixed list, components each with its window and as-of, the components that
    disagree, when the word last changed, the Evidence Book verdicts, a falsifier, and which construction (market prices or macro data).
  - The pilot is `state-risk` (`js/core/stateRisk.js`, `/api/core/state-risk`): the core risk state in the contract, no maths of its own. SHADOW.
  - History starts today: each engine is saved write-once each London weekday 22:30 to 23:30 (KV `core_state_<engine>_<date>` and an index);
    `?date=` returns a saved day and `/history` the index. Days before today do not exist (the backfill is phase 3 of the spec).
  - Guard `js/core/stateWords.test.mjs`: a new file that writes "risk-on" / "risk-off" itself fails; the 21 older readers are listed and the
    list only shrinks.
  - Exit test for the pilot: a week of saved days whose state and score equal `risk-state` (quality rule "mirror"). Nothing reads it yet.
- **2026-12-21: state engines, phase 1 (owner: "build the next four consolidation engines").** `state-policy`, `state-liquidity`, `state-catalyst` and
  `state-vol` are built in SHADOW beside `state-risk`. None adds maths: each word is a rule the repo already runs (meetingRead in catalysts for policy,
  the test behind the catalysts headline for the calendar, the plumbing pillar of the macro regime for liquidity).
  - The contract is version 2: an engine may carry `items` (a state per bank, currency or market). Policy and vol are per item with a null headline.
  - `state-vol` assigns NO word: no page or engine turns a vol percentile into a word by a rule, and this build adds no thresholds. Its list
    (low, normal, high) is reserved until the owner freezes cut-offs.
  - Not built here, listed on each envelope as `notBuilt`: the policy gap and the corridor (policy), the regime-conditioned surprise (catalyst).
  - All five engines are saved by the one evening tick. Checked only on fixtures and a local boot with no data store: the first real values are on production.
- **2026-12-22: one bias system (owner: of about eleven direction systems, the chain swing bias -> swing book -> asset bias is kept).** Three
  changes make it fit the slot; no screen and no reader changed yet.
  - `swing-book` **core-swingbook-5, the stale gate.** The 2y yield-gap shock (the only voting validated rule) was tested on same-day yields. On
    2026-12-22 it fired from a series last printed 2026-12-16 while the envelope read stale false, quality pass. A validated vote is now cast
    only when every series behind it is dated no more than one business day before the snapshot date (weekends skipped; no holiday calendar,
    so a holiday can suppress a fresh vote, never allow a stale one). A suppressed input stays listed (z, asOf, `suppressed`, `staleDays`, a
    note), its market warns (quality `vFresh`), the envelope reads stale and `data.vGate` shows each 2y series' age. U and H votes, thresholds,
    weights and bands are untouched. v2, v3 and v4 are pinned by hash and do not gate. The macro outlook and the day card read "a validated
    rule fired" from the book's own `firing`, so they follow; the outlook now also carries the book's stale flag.
  - `swing-book` **core-swingbook-6 (2026-12-25), one VIX signal, one vote.** For indices the VIX 5-day change, the VXN 5-day change and VIX / VIX3M
    are nearly the same number, so one VIX fall voted two or three times. Only the first readable one votes; the others stay listed (`countedIn`).
    The US 2y and 10y real yield inputs also carry the Treasury's own newest prints. No weight or threshold changed; v2 to v5 are pinned by hash.
    It removes a double count and stale data; it was not tested for better results.
  - `asset-bias` **core-ab-2, the evidence grade on the label.** Each market carries `evidence { tag, text }`: V (a validated rule firing on the
    bias's side, after the gate), U (untested inputs only) or - (no view), in one plain sentence whose hit rate is the Evidence Book entry's.
    `data.summary` counts the grades. Additive: every core-ab-1 field is unchanged.
  - `bias-call` **(L4, new): the adapter.** One call per DESK market name (GOLD, NQ, SPX500, DE30 ...) copied from asset bias through an explicit,
    tested name map. 41 of the 51 desk markets are covered; EURNOK, EURSEK, USDNOK, USDSEK, PALLADIUM, SOYBEAN, WHEAT, CORN, SUGAR and BTCUSD
    read NO VIEW ("not covered by the bias system yet"): no call is borrowed from a related market. Nothing reads it yet.
  - **The forward record across the bump.** Stored snapshots (`swing_book_<date>`), index rows and trades keep the version that made them and are
    never re-graded. Open trades run to their tested hold or stop. `bookStats.byVersion` reads the closed record split by the version that
    opened each trade (rule 5). The asset-bias intraday reads now name the swing book version of their midnight snapshot.
- **2026-12-22 (later): the rates side of the first screen (owner: the analysis made better and correct, one answer per quantity, every number dated).**
  A review found three faults: the "rate differential" on screens was `/api/rate-diff`, a monthly series weeks old that sets a US 2-YEAR yield against
  other countries' overnight or 3-month rates; `/api/policy-rates` lagged decisions (JPY 1.25 four days after the BoJ set 1.50, EUR 2.50 five days after
  the ECB moved), so `cb-pricing` showed a move already made as "priced for the next meeting" (+58.9 bp for the ECB) and its check passed; and the
  day's repricing was on no first screen.
  - **`rates-read`, layer 3** (`js/core/ratesRead.js`, `/api/core/rates-read`, cached 5 minutes, built in process from `yield-2y`, `cb-pricing` and
    the policy rates). Per currency: the official 2y print and its date (the estimated day flagged), the gap to the US 2y on a date BOTH legs hold, its
    1 / 5 / 20-observation change with a z against its own past changes (n stated; about 88 today because the 2y store keeps ~90 points), the policy
    rate with its date and source, the priced next meeting and 12 months and how each moved since the previous stored snapshot, a stale flag with the
    reason, and the three largest moves by |z| as dated sentences. `data.pairs` holds the same gap for the 28 crosses. A stale row keeps its own date
    and is never dropped or carried forward. Description only.
  - **Snapshots.** `cb-pricing` holds only a 1-week change, so the dataset stores its own: KV `core_rates_read_snaps_v1`, one row a London day (the
    day's last reading stands), service `ratesReadSnap` every 30 minutes, written only on change. The comparison is null with its reason until two
    days exist; a z on it needs 20 stored daily changes. Never back-filled.
  - **Policy rates on decision day** (`js/policyRates.js` `overlayDecisions`). The latest decision print per bank from every calendar store (the eco
    grid, the live reader, the tracker; kept in KV `core_rates_read_decisions_v1`) is the rate when it is newer than the publisher series, or when the
    series is dated later but still sits at the print's previous value within 10 days (the ECB's deposit rate changes on the effective date; the
    calendar prints the refinancing rate, read as deposit = refi - 15 bp). Source "decision print <date>". Once the publisher has caught up and they
    disagree by more than 1 bp the publisher is kept and a warning names both (`/api/policy-rates` `warnings`, `quality`).
  - **`cb-pricing` check `policy-base`**: FAILS (the bank is withheld) when the first meeting's step is over 35 bp while the policy rate's date is
    before the bank's latest decision date, or a decision print disagrees with it.
  - **Screens switched**: the Overview and Macro > Curve & yields "Rates overnight" panel (`js/terminal/ratesReadView.js`), the Pair / Deep Rates
    card (2-year gap for the pair, replacing "Short leg" and "Short-leg gap z"), the currency modal. **Engines left as tested, the fault said on
    their output**: `/api/rate-diff` (`likeForLike: false`, `legs`, `notes`), the bias engine V1 rates driver (`caveat`). Not touched: the macro
    scorecard `rateDiff` dimension, the hedging carry, the state page, the Desk Pack `rates_cb` feed.
- **2026-12-23: Helix and the newsletters finished on the core (owner: "finish the single analysis across desk and helix").** `rates-read` gained
  `data.us` (the US 10-year and the 2s10s slope on one date, from `macro-series`, with the rank within the held window) and `pricedBefore` (what was
  priced for a meeting before it was decided, from its own snapshots). Every Helix writer, the evening edition, the session updates, the market reads,
  the brief and the Atlas newsletters quote `coreFacts` and are checked against it before they are stored or spoken; table in
  `plans/HELIX_PROGRAMME_MAP.md`. `/api/helix/core-facts` serves the block to the page that builds the newsletters. Switched off second sources: the
  live layer's copy of currency strength in the tone scene, `/api/rates-board` and `/api/weekmap` figures, the Letter chart's own percentile, the Fed
  tracker's odds beside the core path, `/api/oi-store` levels and `hl_median` sizes in the newsletters, an average in u as the evening currency chart.
  Guard: `js/core/helixQuotesCore.test.mjs`. Not on the core, so still from their own source: other countries' daily 10-years, 2s30s and 10s30s.
- **2026-12-23: single analysis across desk and Helix, desk side.** Four quantities that had several answers now have one:
  - **Gamma state** (`js/gammaState.js`, in `/api/core/oi` `data.markets[KEY].gamma`): the sign of net dealer gamma over every CME-listed expiry
    still trading, at the last price held, with the book day, both times, the switch price and the evidence. Chosen because the only validated
    result about the sign (`gex-range-es`, S&P 500, size of the day) was measured on the CME book across expiries. `/api/oi-today`,
    `/api/hedging-summary` and `/api/sr-zones` carry it; words in `js/gammaWords.js` (positions only, the tested statement on the S&P only).
    The stored `fullBook` has its sign reversed on USD/JPY, USD/CAD and USD/CHF (`js/oi.js` builds it before the calls and puts are turned):
    the core state is right, the stored field is left as it is. Kept on their own inputs: the hedging-state and hedging-plan-oi forward records,
    the global read's Nasdaq input (`recordRegime`), the gamma-peak test (`recordRegime` on S/R zones), the OI bot planners.
  - **Calendar** (`/api/core/event-calendar` `data.rows`): a week back, five weeks ahead, each date confirmed or expected
    (`js/releaseCadence.js`), actuals from the printed-release store, the core surprise z only. `data.events` keeps the week, same rows.
  - **Release impact** (`data.impact`, `data.releaseImpact`, `js/releaseImpact.js`): the next tier-1 release per market within 48 hours, sized by the release book.
  - **The call**: today.html, day-card.html and macro-outlook.html read `/api/core/bias-call`; other directions are inputs, commentary or a named paper record.

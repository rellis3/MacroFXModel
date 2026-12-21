// js/core/registry.js: THE CORE BRAIN CONTRACT. The one list of layers, datasets and the shape every core answer takes.
// Living tracker for humans: plans/CORE_BRAIN_ARCHITECTURE.md (read it first). Guarded by js/core/registry.test.mjs: every core module and route must be
// registered here, and every core answer must pass checkEnvelope().
//
// THE RULES (owner, 2026-12-02):
//   1. Each layer reads only the layer below it, through that layer's API. Nothing reaches past a layer to the raw stores or recomputes its numbers.
//   2. Every core answer has the same envelope (ENVELOPE below): the value plus as-of, sources, stale flag, version and notes.
//   3. New layers are built ALONGSIDE the old code, compared (/api/core/compare/<dataset>), readers switched one at a time, old ways deleted after ~2 weeks clean.
//   4. Inside the server, layers call each other's FUNCTIONS; the HTTP routes are for pages and outside readers (self-fetch costs memory on Railway).
//   5. Saved history is never rewritten. A record that spans a switch is split at the switch date; old derived series keep the version that made them.
//   6. The core fundamental engine's maths (layer 2, the macro scorecard) is not changed by the migration; improvements come later, with evidence.

export const LAYERS = [
  { n: 0, id: 'raw', name: 'Raw stores', what: 'Feeds as fetched: KV, R2, FRED, OANDA, IBKR pulls, scraped releases. Never read by a view or an engine above layer 1.' },
  { n: 1, id: 'datasets', name: 'Core datasets', what: 'One store per dataset (central-bank pricing, 2y yields, surprise z, COT, currency strength, risk state ...). One number per thing.' },
  { n: 2, id: 'fundamental', name: 'Core fundamental engine', what: 'Per-currency fundamental pillars (today: the macro scorecard, js/macroScorecardEngine.js). Named on the core, maths unchanged for now.' },
  { n: 3, id: 'derived', name: 'Derived engines', what: 'Factor scorecard, terms of trade, financial conditions, Taylor rule, regimes: read layers 1-2 only.' },
  { n: 4, id: 'decision', name: 'Decision rules', what: 'Rules start the call (currency bias, pair direction from legs, "did an input change"); the desk argues adjustments.' },
  { n: 5, id: 'narrative', name: 'Narrative', what: 'The desk write-up, newsletters, Helix and Jarvis explain the calls and flag disagreement. They do not originate numbers.' },
  { n: 6, id: 'views', name: 'Views', what: 'One visualisation per dataset; duplicate panels become links to it; each layer shows its own track record.' },
];

/** Where a dataset is in the migration. */
export const STATUS = {
  planned: 'not started',
  shadow: 'built alongside the old ways; compared daily; nothing reads it to make a call',
  switching: 'readers moving to it one at a time',
  adopted: 'every reader on the core; old ways waiting out the clean period',
  retired: 'old ways deleted',
};

/** The envelope every core answer carries. `data` holds the dataset's own shape (documented on its entry below). */
export const ENVELOPE = {
  ok: 'boolean: the store could be built',
  dataset: 'the DATASETS key',
  layer: 'the layer number',
  version: 'the code version that made it (bump when the maths changes; saved records keep it)',
  builtAt: 'ISO time this answer was built',
  asOf: 'ISO time of the newest input it reflects (null when nothing is held)',
  stale: 'boolean: an input is older than its dataset allows',
  staleWhy: 'plain words when stale, else null',
  sources: 'array of { id, label, asOf, ageH }',
  data: 'the dataset itself',
  notes: 'array of plain-words caveats',
};
/** Optional envelope fields: checked when present. quality = js/core/quality.js summarise (2026-12-03: the quant check on every value; fail = withheld). */
export const ENVELOPE_OPTIONAL = {
  quality: '{ version, checkedAt, status pass|warn|fail, items, checks, counts {pass, warn, fail}, issues [{ key, id, status, why }], more, byKey }',
};
/** Shared helpers in js/core that are not a dataset's module, and core routes that belong to no one dataset. */
export const SHARED_MODULES = ['js/core/agentDesk.js', 'js/core/quality.js', 'js/core/stateContract.js', 'js/core/catalogue.js', 'js/core/fred.js', 'js/core/oanda.js', 'js/core/officialStats.js', 'js/core/calendarSources.js', 'js/core/pull.js', 'js/core/yahoo.js', 'js/core/cboe.js', 'js/core/usOfficial.js', 'js/core/publisherFiles.js', 'js/core/cbDocs.js', 'js/core/stores.js', 'js/core/web.js', 'js/core/multiverse.js', 'js/core/releaseScenarios.js', 'js/core/releaseBook.js', 'js/core/evidenceGame.js', 'js/core/deskDay.js', 'js/core/morningReplay.js', 'js/core/deskView.js', 'js/core/morningSim.js'];   // morningSim: the stored morning as a SHOT LIST for the 3D desk (The Morning, Live, 2026-12-16) — which monitor a feed comes up on, where the highlight lands, what goes on the notes wall; every figure is the run's, the room is staging   // deskView: the screen behind a claim — the analyst's own figures located inside the stored feed payload they cited (2026-12-16)   // morningReplay: one stored desk_run_<date> walked scene by scene in the desk's own order (The Morning, Replayed, 2026-12-16); quotes the run, re-runs nothing   // deskDay: one past London session played back, with its macro drivers scored against their own 60 days (Desk Day, 2026-12-16); a narrative view over layer-1 series, no dataset of its own   // evidenceGame: the Evidence Book played as a judgement drill (Believe It or Bin It, 2026-12-16); a view over the banked book, no dataset of its own, so no QUALITY contract   // releaseScenarios: the pure core of the wrapped engine release-scenarios (layer 3, 2026-12-13)   // multiverse: the pure core of the wrapped engines multiverse-cloud and multiverse-score (layer 3, 2026-12-12, plans/MULTIVERSE_ENGINE.md)   // cbDocs: the one door to the central banks' own pages (statements, minutes, speeches, RSS; layer 0, 2026-12-06);   // cboe: the one door to Cboe (daily index CSVs, delayed option chains; layer 0); usOfficial: the one door to the Fed, NY Fed, Cleveland Fed, Treasury, OFR, BLS and CFTC (layer 0); publisherFiles: the one door to the gold trusts' holdings files and the GPR index (layer 0); fred: the one door to FRED (layer 0 transport); oanda: the one read door to OANDA candles / pricing (layer 0, GET only, never orders); officialStats: the one door to the central banks', MoF and other official statistics files (layer 0); calendarSources: the one door to the ForexFactory, Nasdaq and Finnhub calendars (layer 0); pull: the shared download routine under those doors; yahoo: the one Yahoo chart client (layer 0); catalogue: every older route on its layer (route guard + tap)
import { engineDatasets } from './engines.js';
export const GLOBAL_ROUTES = ['/api/core/registry', '/api/core/quality', '/api/core/catalogue', '/api/core/fred-pulls', '/api/core/cb-doc-pulls', '/api/core/oanda-pulls', '/api/core/raw', '/api/core/store-reads', '/api/core/web-pulls', '/api/core/evidence-game', '/api/core/desk-day', '/api/core/desk-day/notable', '/api/core/morning-replay', '/api/core/morning-replay/days', '/api/core/morning-replay/beats', '/api/core/morning-sim', '/api/core/agent-desk'];   // agent-desk: the ten-seat desk over layers 1-4 (js/core/agentDesk.js) — who on this desk is saying what, on what authority, and the banked study behind it; originates no number
   // morning-sim: one act of the stored morning as a shot list for the 3D desk (js/core/morningSim.js)   // beats: the readings behind one analyst's report, from desk_pack_<date> (js/core/deskView.js)   // morning-replay: the stored morning as an ordered walk (js/core/morningReplay.js)   // desk-day: the session replay (js/core/deskDay.js); point-in-time windows only   // evidence-game: a hand of REDACTED cards, the benchmark and the player's record (js/core/evidenceGame.js); the verdict is only ever sent by POST /api/core/evidence-game/call   // raw + store-reads: js/core/stores.js, the one read door to core-held stores for pages, Python and bots (2026-12-06)

/**
 * Every dataset, by layer. status moves planned -> shadow -> switching -> adopted -> retired; the log on plans/CORE_BRAIN_ARCHITECTURE.md records each move.
 *   module   the core file (js/core/...)          routes   the core route and the comparison route
 *   oldWays  what it replaces (deleted at retirement)   readers  the products that switch to it
 */
export const DATASETS = {
  'cb-pricing': {
    layer: 1, status: 'adopted', name: 'Central-bank pricing', since: '2026-12-02',
    module: 'js/core/cbPricing.js', routes: { core: '/api/core/cb-pricing' },
    shape: 'data.banks[CCY]: { bank, policy, status, source, next {date, stepBp, prob, cumBp}, m3/m6/m12 {bp, date, w1Bp}, meetings[], notes }',
    builtOn: '/api/cb-pricing (js/terminal/cbPricingCore.js): futures strips (laptop IBKR) + the BoE OIS curve',
    oldWays: ['/api/cb-expectations m3/m12 rungs (js/cbExpectations.js)', '/api/cb-expectations meeting solve (js/cbMeetingPath.js)', '/api/fed-path zq second fed funds pull (js/fedPathZq.js)', 'Jarvis lanes (js/terminal/ratePathsCore.js buildLanes)'],
    readers: ['Macro tab central-bank summary', 'Helix week', 'Helix fact-check', 'Taylor board', 'Bias engine V1/V2 policy driver', 'Jarvis rate paths', 'Desk Pack (cb-expectations, fed-path)', 'priced vs desk'],
    findings: ['2026-12-05 ADOPTED (owner: "do them all"): every switchable reader on the core (rounds 1-4); kept by design: the bias engine V1 policy driver (V1 inputs frozen until proven identical; the core numbers differ, e.g. CAD 3m 36->57bp), the fed-path 1D/20D zq ends (the core has no 1- or 28-day strip). Old ways wait out the clean period, then are deleted (retired).', '2026-12-02: 38 checks, 29 agree, 9 differ. The 3-month rung reads one quarterly contract, not the meetings (CAD 36 vs 57bp); the old BoE meeting solve prices 22bp at 17 Dec vs 4bp on the BoE OIS curve (Helix week reads it).', '2026-12-03 SWITCHED (owner): Macro summary ~3m/~12m (js/terminal/cbSummaryCore.js via coreBanksOf), Helix week priced path + next decisions (js/jarvis/helixWeekCore.js, in process via _coreCbpStore), Helix fact-check fed_path primary (js/terminal/helixFactCheckCore.js coreWindowBp, same 91-day window) now read the core. Production change: CAD 3m 36->57bp, EUR 20->37, USD 54->46; BoE 17 Dec next decision 22bp->4bp; fed_path within 1.3bp of before. Still on old ways: bias engine week change, Jarvis lanes, Desk Pack feeds, Taylor fallback, fed-path page, Helix podcast priced facts, Macro statements board.', '2026-12-03 SWITCHED round 2: Jarvis RATE PATHS lanes/script/cue (lanesFromCore; ghost = 1 week from w1Bp; CHF and CAD lanes now drawn), Desk Pack cb-expectations + fed-path (same keys, core numbers via join trims), Taylor market column (core m12 only), fed-path.html per-meeting panel + week curve, Fed path to yields join (path/5D/horizons/proxy; 1D/20D stay on the zq pull end to end: the core has no 1- or 28-day strip), Helix podcast path/m12 facts + weekly look-back, Macro statements board ~6m + futures card + meeting rows. Production: futures card USD m3 55->47, CAD 36->57, GBP m12 89->78; podcast BoE next meeting 23bp->4bp; Jarvis Fed total 85.8->87.5. Frozen: bias engine V1/V2 cbx-week6. Left: Rates board Fed rows, map-layer cbx context, deskSnapshot fed extract, BoE path view.', '2026-12-03 SWITCHED round 3: Rates and policy board Fed path card (fpWithCore; Dec meeting +26.5->+28.5bp, by June 3.26->3.39 steps) and the Overview map priced layer (core m3/m6/m12: USD m6 82->74, EUR 40->51, GBP 61->49, CAD 62->74). Core down = not loaded, no fall back. Left: deskSnapshot fed extract, BoE path view; bias engine cbx-week6 frozen.', '2026-12-03 SWITCHED round 4: the desk snapshot (time machine) fed section records the core Fed path (/api/fed-path .core, additive), tagged src core; Since you last looked does not compare records across the switch. The BoE path view is the core BoE source itself, not a duplicate. Left: the bias engine cbx-week6 (frozen).'],
  },
  'yield-2y': {
    layer: 1, status: 'adopted', name: '2-year yields', since: '2026-12-03',
    module: 'js/core/yield2y.js', routes: { core: '/api/core/yield-2y' },
    shape: 'data.ccys[CCY]: { ccy, ok, tenor, tenorNote, level (%), date, chg1dBp, prevDate, chg5dBp, from5dDate, chg5dWhy, source {label, url, fetchOk, error, lastOkAt, fetchedAt}, ageD, stale }',
    builtOn: 'KV yield2y_daily_v1 (js/yield2y.js; /api/yield2y): each issuer\'s official daily 2y (FRED DGS2, ECB AAA SR_2Y, BoE GLC nominal spot 2y, MoF, SNB rendoeid, BoC Valet, RBA F2, RBNZ B2), built twice per London weekday (05:30 and 18:30)',
    oldWays: ['/api/global-yields board and /api/global-yields/series (server.js _mbGlobalYields; Bundesbank 2y for EUR, no CHF/NZD)', '/api/g10-rates R2 archive board (js/helixData.js; Helix week G10_2Y)', '/api/yield-curve US short leg (FRED GS2 monthly, js/yieldCurveEngine.js)', '/api/rates-board US 2y (js/terminal/ratesBoardCore.js)', '/api/fx-fair-value own pull of the same series (server.js _fxfvBuild)'],
    readers: ['Bias engine V1 policy proxy', 'Bias engine V2 2y repricing proxy and pair y2 gap', 'Desk Terminal Macro yields panel and map layers', 'Desk Pack (global-yields, yield-curve)', 'Chart tab yield-spread overlays', 'FX factor scorecard rates momentum', 'World monitor', 'Helix G10 view, podcast, fact-check, week', 'Rates & policy board', 'yield-curve.html, world economies, global read'],
    findings: ['2026-12-05 ADOPTED (owner: "do them all"): every switchable reader on the core; kept by design: FX fair value (250-day regression, a forward-recorded model) and financial conditions (756-session z, UK 5y by its own label) need history the core does not hold; the yield-curve US leg is a monthly slope. Old ways wait out the clean period, then are deleted (retired).', '2026-12-03: 43 checks, 33 agree, 9 differ, 1 missing. Same date + same source = exact match everywhere. Differences are timing (the store is built at 05:30 London, one print behind the boards for USD/EUR/CAD by the afternoon) and source (EUR Bund 2y vs euro AAA 2y, 4.5bp).',
      '2026-12-03: the "UK 2y" everywhere is BoE IUDSNPY, the 5-YEAR par yield; js/yield2y.js labels it 2y, so bias engine V1/V2 read a 5y as a 2y for GBP (no call affected today: V1 used futures). A true UK 2y needs a new source (owner decision).',
      '2026-12-03 FIXED (owner): GBP in the y2 store is now a true 2-year, the BoE GLC nominal spot curve at 2y (5y 4.8496 on 11-27 -> 2y 4.7219 on 12-01; same window 11-20 to 11-27 the 5y moved -2.0bp and the 2y +0.4bp). Bias engine V1/V2 GBP proxy reads the 2y from this date. The world board and G10 archive still hold the UK 5y, so their GBP rows now differ by design. Second daily build at 18:30 London added.',
      '2026-12-03: NZD 2y is held nowhere (RBNZ returns 403), so the bias engine\'s NZD policy proxy is empty. Switching afternoon readers needs a second daily build of the store (owner decision).', '2026-12-03 SWITCHED: global-yields board + series, fx-factors ratesMom (+CHF), g10-rates + Helix week (GBP true 2y, CHF added), world monitor, chart overlays and rates-board 2y read the y2 store; same-issuer history only before the store first point; store KEEP_POINTS 60->90. GBP board 4.85 (5y)->4.72 (2y), EUR 3.15 (Bund)->3.07 (AAA); factor composite moves (USD ratesMom z 1.31->1.16). Not switched: yield-curve US leg (monthly slope; scorecard input), fx-fair-value and financial conditions own pulls.', '2026-12-03 NOT SWITCHED (kept on their own pulls, by design): FX fair value (_fxfvBuild) regresses on 250 days of 2y history and is a forward-recorded model (fx_fair_value_log_v1), the core keeps 90 points; financial conditions (/api/fci-board) z-scores each part over 756 sessions (min 250) and its UK leg is the 5y gilt by its own label. Both need history the core does not hold; moving them would change forward records.'],
  },
  'surprise-z': {
    layer: 1, status: 'adopted', name: 'Data surprise z', since: '2026-12-03',
    module: 'js/core/surpriseZ.js', routes: { core: '/api/core/surprise-z' },
    shape: 'data.ccys[CCY]: { score (sigma), status scored|stale-only|collecting|none, n, nRecent, nSeries, lastPrint, assumedPolarity, top[{event, at, z, actual, estimate, polarity}] }; data.releases[]: { key, series, ccy, country, event, at, ms, actual, estimate, beat, z, polarity, sign } (last 120 days, the route’s last 4 per series); data.scale (the documented z)',
    builtOn: '/api/econ-surprise (js/econSurprise.js scoreReleases + buildSurpriseIndex + seriesHistory) over KV econ_surprise_v1: z = (raw - series median surprise) / (1.4826 x MAD), whole history, polarity applied; index = 60-day half-life mean',
    oldWays: ['/api/macro-engines-board cell z (js/terminal/macroEnginesCore.js)', '/api/eco-grid z (js/terminal/ecoGridCore.js via js/surpriseReader.js surprise())', '/api/release-surprises live reader log (js/surpriseReader.js, KV release_surprise_log_v1)', 'surprise roll-up (js/terminal/surpriseRollup.js)', '/api/fx-factors surprise column (js/terminal/factorScorecardCore.js)', 'bias surprise-rule releaseZ (js/biasForecasters.js)', '/api/release-history z (js/releaseHistory.js)'],
    readers: ['Desk Pack (econ-surprise, release-surprises)', 'Morning brief', 'FX factor scorecard', 'Macro tab Economy board', 'Currency card macro strip', 'Jarvis SURPRISE hologram', 'Calendar grid', 'Calendar live surprises + strip', 'Pair tab surprise card', 'Telegram live surprises', 'moved-why', 'event-moves', 'Bias surprise-rule', 'Helix week / podcast', 'state.html', 'global read'],
    findings: ['2026-12-06 OWNER DECISION (settled): the readers keep their own scale (SD of the last 60 prints: eco grid, live reader, its Telegram line, the bias rule). They already read the same deduped rows through the core; the core point-in-time z stays a side column (calendar grid c±x). No switch planned.',
      '2026-12-05 FIXED (owner OK): the UK claimant count change is now inverted in js/econSurprise.js INVERTED_HINTS (more claimants = weaker), so the core, release history, event response and bias forecasters agree with the macro board; 89 GB prints had been scored the wrong way round; GBP index +0.23 -> +0.19.', '2026-12-05 ADOPTED (owner: "do them all"): every reader reads the one deduped store (_readSurpriseStore) and the one scoreReleases; the readers not on the core route differ by design only (claimant-count polarity on the macro board, raw-sign point-in-time z on the eco grid / live reader, older prints in release history); bias surprise rule frozen. Old ways wait out the clean period, then are deleted (retired).', '2026-12-02: 232 checks, 172 agree, 31 differ, 29 missing. Index = fx-factors 8/8; release-history 19/19; macro board 109/109 where it shows a z (it hides 27: 16 in-line, 11 whose sign contradicts the beat/miss arrow).',
      '2026-12-02: the eco grid, live reader, roll-up and bias rule use a different scale by design (sample SD, not de-meaned, point in time). Payrolls: core z -0.63 vs bias rule -0.04, so the rule (gate 0.5) can effectively never fire on NFP. AU services PMI flips sign.',
      '2026-12-02: the live reader log still holds bad z from before the 27/28 Nov matcher fixes (CA trimmed CPI +7.13 vs core -0.67), so the Telegram history and release reactions carry them.',
      '2026-12-02 STORE FAULT (inherited, not fixed): 298 duplicate prints (same actual and consensus, 1h or ~24h apart) in 205 of 275 recent series, double-counted in the index and its top lists. Owner decision whether to dedupe in mergeReleases/canonicalReleases (moves every reader at once).', '2026-12-03 FIXED AT READ (owner): full count 3,754 duplicate Nasdaq prints (719 in 209 series in the last 120 days), all from 2025-08 on. Deduped at read (same series + same actual + same consensus within 36 h = one release; keep the most trusted source (official > ForexFactory > Nasdaq), then the LATEST instant, because the early copies sit a day before the print); js/econSurprise.js dedupeReleases in canonicalReleases and _readSurpriseStore; stored history untouched, ingest reads raw. 1 h copies: Nasdaq clock is Eastern at the FETCH date offset, parsed at the release date offset (calendarFeed parseNasdaq). 24 h copies: cause not proven, still written. Live surprise reader _lsrStore still reads KV raw.', '2026-12-03 SWITCHED: live reader _lsrStore reads the deduped store; parseNasdaq reads the clock at the FETCH instant New York offset (every live caller passes fetchMs; DST fixtures), so no new 1 h copies; Nasdaq rows carry fetch {at, date} to pin the 24 h early copies; fx-factors surprise column reads the core index (8/8 identical). Not switched: macro board and release-history (same maths, need older prints than the core carries), eco grid / live reader z / roll-up (raw-sign point-in-time scale by design; need a core point-in-time z), bias rule (frozen). Core polarity does not invert the UK claimant count.', '2026-12-03 BUILT (shadow field): zPit per print, the same robust scale and polarity measured only against the series’ earlier prints (>= 6), so it is fixed once printed (js/econSurprise.js pitZ, O(n) MAD per print; on /api/econ-surprise series rows and core data.releases). The compare reports it against the eco grid and live reader as context.pointInTime (sign, size bucket, median gap) so their switch can be judged like for like.', '2026-12-03 FIXED (owner: yes): the BoC 2026-10-28 decision was held twice, 0.3 s apart: 2.25% (the rate before the hike took effect) and 2.50% (Bank of Canada V39079: 2.25 to 10-28, 2.50 from 10-29; consensus 2.50, so in line, not a -3.9 sigma miss). Cause: this morning’s parseNasdaq fetchMs offset kept the fetch instant’s sub-second remainder, so the exact-ms merge filed a second copy. Fixed: etOffsetMs whole minutes; mergeReleases matches a stored release in the same minute; dedupeReleases resolves same-minute copies that disagree (official fill, then the latest read of the feed; undecided = both stay and quality withholds both). Stored history untouched.'],
  },
  'cot': {
    layer: 1, status: 'adopted', name: 'COT positioning', since: '2026-12-03',
    module: 'js/core/cot.js', routes: { core: '/api/core/cot' },
    shape: 'data: { reportDate, release, percentile {basis, reports:156, prior:155, minReports:52, rule}, markets[KEY]: { key, sym, contract, group, pair, pairSign, terms, flippedFromFeed, trader, reportDate, release, net, netPctOI, openInterest, week {contracts, pp}, pct, z, histLen } } KEY = USD (ICE DXY future) EUR GBP JPY CHF CAD AUD NZD MXN GOLD NQ ES YM RTY; currencies long-the-currency, assets own terms',
    builtOn: '/api/cot-extremes (_worker.js processTFF/processDisagg, KV cot_extremes_v3): CFTC Socrata TFF + Disaggregated, 156 weekly reports; the share-of-open-interest fields (one percentile scale)',
    oldWays: ['/api/cot-state pct/share (server.js _buildCotState, js/cotState.js)', '/api/cot-extremes specPct raw-contract percentile (the second scale)', '/api/desk-cot-history reader-side percentile + week change (js/terminal/cotHoloCore.js, js/jarvis/helixWeekCore.js)', '/api/cot old manual CFTC text pull, futures+options combined (KV cot_urls, _worker.js parseCFTCFile)', '/api/fx-factors positioning (USD derived 100 - mean of seven)', 'bias engine V1/V2 positioning driver'],
    readers: ['Bias engine V1/V2 positioning driver', 'Factor scorecard positioning', 'Desk run external.cot', 'Desk Pack (cot-state, cot-extremes)', 'desk-terminal Positioning heat map + pair card + COT grid', 'today.html drawer + pair composite', 'Global Read', 'desk.html', 'Morning brief / per-pair AI', 'C+Z export', 'Atlas newsletter', 'Jarvis COT terrain', 'Helix week + podcast', 'gold card', 'cot-extremes.html'],
    findings: ['2026-12-05 DUPLICATES MOVED: every server read of the COT stores (11: cot-state, desk COT history, cot-source, the COT analysis, the export, correlations, the state ETF gamma, the core itself) goes through js/core/cot.js readKey, the one door; each keeps its own parse (numbers identical by construction, checked on production).', '2026-12-05 ADOPTED (owner: "do them all"): every switchable reader on the core (rounds 1-2); kept by design: the cot-extremes comparison panel (a comparison) and the Python bot fallback (the bots are off). Old ways wait out the clean period, then are deleted (retired).', '2026-12-04 SWITCHED: the bias engines (V1 and V2 share inputs.cot) read the core COT store in the gather (server.js step cot) instead of /api/cot-state: the same twelve markets under the same names, pct and share identical 12 of 12 on production before the switch; only the source text changed. USD and MXN stay out, as before.', '2026-12-02 (report 2026-11-24): 136 checks, 106 agree, 30 differ. cot-state, bias engine, fx-factors and the history readers agree exactly, so switching them changes no numbers.',
      '2026-12-02: the raw-contract percentile (the second scale) differs for 8 of 14 (CAD 68 vs 30, NZD 41 vs 12, MXN 55 vs 80, GOLD 39 vs 19, CHF 25 vs 6: raw contracts mix crowding with market size). Read by the desk-terminal Positioning heat map, today.html, Global Read and its 95/5 alert, desk.html, the morning brief, and the Desk Pack, so the analysts see both scales.',
      '2026-12-02: the old /api/cot pull is the futures+options combined report with gold from the legacy report (gold -22.5% of OI vs +27.15%): 22 of 24 differ. Used only as a fallback card and by gold-app.js.', '2026-12-03 SWITCHED (owner): raw contract-count percentile (specPct) retired. 13 readers read share of OI off /api/cot-extremes (specSharePct = core pct by construction): desk-terminal heat map, today.html drawer + pair COT bias + cross composite, Global Read (currency pct and 95/5 alert), desk.html, per-pair AI snap (levPct now net % of OI, as labelled), morning brief / C+Z export, cot-extremes.html (toggle removed), Desk Pack cot-extremes (raw fields trimmed), index COT card, levels.js, atlasPosition. On report 2026-11-24 the Global Read alert lost ES (95->94), 10Y and palladium and gained cocoa; USDCAD COT composite leg flipped sign. Left: cot-extremes comparison panel, two server.js null-share fallbacks, the Python bot fallback.', '2026-12-03 round 2: server.js COT weekly-read AI and per-pair cotMarket read share only (fallbacks removed; 0 of 36 rows affected). Core percentile rule exported (cot.js sharePct): Jarvis terrain and the desk-terminal COT grid chip use it; Helix week/week-ahead positioning reads the core store in process: JPY/CAD/CHF now in currency terms (the programme said the yen was net long for a long-USD/JPY book). Left: the Python bot fallback, the cot-extremes comparison panel.'],
  },
  'ccy-strength': {
    layer: 1, status: 'adopted', name: 'Currency strength', since: '2026-12-03',
    module: 'js/core/ccyStrength.js', routes: { core: '/api/core/ccy-strength', snapshot: '/api/core/ccy-strength/london' },
    shape: 'data.ccys[CCY].{h1,h4,d1,w1,today,fxday,london}: { score (σ), rank 1..8, pct (score × unitPct, ≈ log % vs the basket) }; data.windows[k]: { key, available, from, to, pairs, unitPct, flat, sinceClose, leader, laggard, spread, concentration } (+ for fxday/london: label, anchor, elapsedH, varShare, unitBasis seasonal|sqrt-time); data.profile: { basis, n, minSlot, pairs, share[24] }; data.main = d1; data.closed/anchored/closeLabel. today = since 00:00 London (the desk day, owner 2026-12-03), fxday = since 17:00 New York (FX day), london = since 08:00 London (unavailable before it opens); same WLS fit on the feed bars (strengthFeed.bars()); σ = pair 1D normal move × √(share of a normal FX day variance since the open, pooled 24-hour seasonality profile)',
    builtOn: '/api/ccy-strength (js/ccyStrengthCore.js buildStrength via js/deskBoardRoutes.js makeStrengthFeed, app.locals.strengthFeed): 28 OANDA pairs, weighted least squares, σ units, rolling 1H/4H/1D/1W; fxday/london from js/ccyStrengthCore.js buildAnchored on the same cached bars',
    oldWays: ['/api/replay/strength (js/replayStrength.js: same engine, truncated bars)', '/api/fx-performance World matrix row average (js/terminal/fxPerfCore.js)', '/api/market-live .ccy (js/marketLive.js: mean u since the open)', 'Jarvis CURRENCIES (js/terminal/jarvisCcyCore.js)', 'desk.html strength card (js/deskApp.js currencyStrength)', 'price-read rule (js/liveLayerCore.js priceRead)', 'today.html Market Read (currencyStrengthReturns)', 'evening issue (js/newsletterEvening.js currencyStrength)'],
    readers: ['Currencies tab strength board + Overview summary line', 'Insight Currency rates matrix', 'Jarvis FX MATRIX', 'Overview price read', 'Flow at-a-glance', 'Terminal newsletter V2', 'Desk snapshot strength', 'World tab FX matrix', 'Overview map today layer', 'Live strip', 'Broadcast MARKET TONE', 'Jarvis CURRENCIES', 'desk.html strength card', 'Replay tab strength'],
    findings: ['2026-12-05 ADOPTED (owner: "do them all"): every switchable reader on the core; kept by design: market-live .ccyU (the u rows, a different unit) for the live risk tape and the evening writer’s u chart. Old ways wait out the clean period, then are deleted (retired).', '2026-12-02 23:05 UTC: 184 checks, 171 agree, 13 differ. World matrix 1W 8 of 8 exact ranks, 1D rho 0.95; replay 1D/1W rho 1.00; price read identical. The since-the-open ways (live layer rho 0.81, Jarvis 0.88, desk card 0.93) differ on GBP/JPY/AUD: a window difference (since 00:00 London vs rolling 24h), so they will differ much more in the London morning.',
      'Owner decision before switching the map today layer, live strip, broadcast tone, Jarvis CURRENCIES and the desk.html card: the core has no since-the-open window; add one to the core, or let those readers change meaning to rolling 24h.', '2026-12-03 (owner: institutional choice) core-ccys-2: session-anchored windows fxday (since 17:00 New York) and london (since 08:00 London), seasonal variance-time σ. The since-the-open readers all anchor at 00:00 London (live layer; vol tracker behind Jarvis and the desk card); fxday is their match. Replayed hourly on production bars 30 Nov-2 Dec, 01:00-21:00 London: rank rho vs rolling 1D 0.70, vs fxday 0.92-0.93; 08:00-21:00 0.96-0.98. From 22:00 to 00:00 London fxday has rolled and the readers have not (rho ~0.41) by design. Compare now checks market-live, jarvis-ccy, desk-oc on FXDAY rows, rolling 1D kept as rank reference. Next: switch those readers to core fxday (their day start moves 00:00 London -> 17:00 New York).', '2026-12-03 SWITCHED (owner: today = 00:00 London) core-ccys-3: today window since 00:00 London, same fit, seasonal σ (variance from the reopen on Sunday evenings). Production 09:16 UTC estimate: rank rho vs live layer, Jarvis and desk card all 1.00 (vs fxday 0.76). Switched: market-live .ccy (map today layer, live strip, broadcast tone, nudges, day record), Jarvis CURRENCIES, desk.html card (8 majors; NOK/SEK rows dropped). Old rows kept as market-live .ccyU for the risk tape and the compare. Adopted, no code change: replay, price-read, Currencies board, Overview, Insight matrix, Jarvis FX MATRIX, Flow, newsletter V2, desk snapshot. Not switched: risk tape (u thresholds), stored-day replay, Jarvis weather, World matrix (1m/YTD cells), Market Read (residual check), evening issue (needs a 21:00 london snapshot).', '2026-12-03: 21:00 London snapshot (londonSnapshot, write-once KV core_ccy_london_<date>, /api/core/ccy-strength/london, service ccyLondonSnap): the core London and today windows as they stood at 21:00. The evening issue writer reads it beside its own u chart (a different unit: kept). First record 2026-12-03 21:00.'],
  },
  'swing-bias': {
    layer: 4, status: 'shadow', name: 'Swing bias (layered currency strength)', since: '2026-12-06',
    module: 'js/core/swingBias.js', routes: { core: '/api/core/swing-bias' },
    shape: 'data: { layers[], rules, evidence, inputs[] {key, layer, label, source, evidence, weighted, what, unit}, ranking [CCY by score], currencies[CCY]: { score, rank, coverage, missing[], inputs[key] {raw, z, contrib, asOf} }, pairs[PAIR]: { base, quote, score, coverage, contribs[key], decision { call LONG|SHORT|NO VIEW, reasons[], gates, crowd, sizeMult, sigmaDailyPct, stopPct, notionalPctOfEquity, horizonSessions, exit } }, book[], riskState }',
    builtOn: 'in process: fundamental-core (L2 macro and external pillars), cb-pricing (L1 priced 12-month path, week repricing), taylor-board (L3 rule vs priced), fx-factors (L3 value, carry, surprise, risk beta, price trend), cot (L1 crowding), risk-state (L1 R), vol-forecast (L1 daily sigma for stops). Every input ranked across the eight currencies; layer priors S 0.30, M 0.25, P 0.20, N 0.15; positioning, risk and price shown with no direction weight',
    oldWays: [],
    readers: ['Reference shelf: desk-reference/swing-bias-chain.html (owner only)'],
    findings: ['2026-12-06 SHADOW (owner: "a bias engine which is strong ... enter from London midnight, hold, exit when the bias flips"): built on the core, frozen prior weights, no forward record yet. Next: the midnight issue and its immutable ledger; macro momentum and policy-gap studies to replace the priors with measured weights.'],
  },
  'swing-book': {
    layer: 4, status: 'shadow', name: 'Swing book (multi-asset midnight swing bias: FX, indices, metals, energy)', since: '2026-12-06',
    module: 'js/core/swingBook.js', routes: { core: '/api/core/swing-book', book: '/api/core/swing-book/book' },
    shape: 'data: { today, rules, evidence, dxy {z, change20, asOf}, ranking[] {rank, asset, label, cls, call, confidence, score, hold, why}, assets[ASSET]: { cls, sym, call LONG|SHORT|FLAT, confidence HIGH|MEDIUM|LOW|null, score, hold, size, why, lastClose, lastDate, sigmaDailyPct, stopPct, notionalPctOfEquity, lifecycle, prevCall, prevScore, inputs[] {key, label, clock, evidence V|U|H|X (v4 adds S|I: shadow, no vote), role, z, firing, threshold, hold, side, push, asOf, note} }, counts }',
    builtOn: 'in process: swing-bias (L4 FX slow layers: macro, value, carry, policy gap, surprises, COT), the 2y yield store (L1, longer history from the issuers), the FRED daily history (US 2y, breakevens, real yields, HY, VIX), OANDA D1 bars (prices, the ICE DXY from six legs). Evidence-weighted votes: V full past its tested threshold, U 0.25, H 0.15, X 0',
    oldWays: [],
    readers: ['swing-book.html (owner)'],
    findings: ['2026-12-06 SHADOW (owner: "a fx, indices and metals bias engine which we can at midnight London trade on"): validated inputs from macro-input-horizon-map-confirm (FX 2y-gap shock) and commodity-rules-heldout (dollar -> metals, US 2y 3m -> energy); indices LOW only. Midnight snapshot + forward book in KV from day one; exits per swing-monitor-test3 (fixed hold + stop).',
      '2026-12-06 v2 (owner: "fix them all"): late 2y days nowcast from bond futures; more inputs as small votes (strength, risk-off, VIX term, VXN, US surprises, dollar/2y for indices and energy; COT shown); correlated calls share one 1% risk budget, book cap 3%; event risk and for/against shown; indices watch-only (swing-book-index-inputs 2005-09: UNDERPOWERED, wrong-sign lean).',
      '2026-12-11 v3 (owner brief, C.OG method): every call carries its thesis (the validated input that made it, z at entry, threshold, noise band 0.5 from swing-monitor-test3); each midnight the book re-reads it on open trades. Thesis exit recorded as a SHADOW beside the tested hold (test3 already scored that exit on these entries: no gain, metals worse); RULES.thesisExit switches it live. Stop: 2.5 sigma stays live and the ceiling; noise-threshold stops pre-registered (swing-noise-stop), NOISE_STOP empty. Roles direction/size/timing explicit; Clock B never votes. Fix: stops now check the first session (v2 skipped it).',
      '2026-12-12 v4 core-swingbook-4 (owner): commodity-rules-heldout reopened (DESIGN), so the dollar -> metals and US 2y 3-month -> energy rules are shadow only (S; I = in-sample where the market was in the fit set: gold, silver, WTI, copper), no vote. Everything else is v3. v2 and v3 stay reproducible (coreStore version option, both pinned by hash in the test). Macro outlook core-outlook-2 quotes no probability for them.'],
  },
  'macro-regime': {
    layer: 3, status: 'shadow', name: 'Macro regime (the environment: conditions, credit, rates, plumbing, banking, risk, growth/inflation)', since: '2026-12-07',
    module: 'js/core/macroRegime.js', routes: { core: '/api/core/macro-regime' },
    shape: 'data: { headline, composite { score -2..+2 (+ = easier), state EASY|NEUTRAL|TIGHT, trend EASING|STEADY|TIGHTENING, pillars }, pillars[] { id, name, kind conditions|descriptor, held, score, state, trend, line, asOf, inputs[] { label, value, unit, asOf, ... }, evidence[[study, verdict]] }, byCcy[CCY] { fci, quadrant, surprise, priced12mBp, repriced1wBp, nextMeeting }, rules }',
    builtOn: 'in process: fci-board, credit-board, liquidity-board, funding-read, risk-flags, regime (L3 engines), bank-credit (BIS), cb-pricing, surprise-z, risk-state (L1 core). Context only: every pillar carries the verdicts of the studies that tested it as a direction signal (none passed at a swing horizon)',
    oldWays: [],
    readers: ['macro-outlook (L4, the multi-horizon outlook)', 'macro-outlook.html (owner)'],
    findings: ['2026-12-07 SHADOW (owner: "a multi-horizon, macro-driven market bias engine ... explain the macro environment"): the base layer of the macro outlook. Descriptive cut-offs frozen before any outcome was seen; no direction vote.'],
  },
  'state-risk': {
    layer: 3, status: 'shadow', name: 'State: risk appetite (state engine 7 of 11, the pilot; plans/STATE_ENGINES_SPEC.md)', since: '2026-12-21',
    module: 'js/core/stateRisk.js', routes: { core: '/api/core/state-risk', history: '/api/core/state-risk/history' },
    shape: 'data: { state (risk-on|neutral|risk-off), words[], score R (-2..+2), scale, components[] { id, name, held, value, unit, d, contrib, weight, state, window, asOf, source }, disagree[ids], changed { from, on } | null, windows {id: lookback}, evidence[] { id, verdict, note }, falsifier, construction, strength, coverage, neutralWhy, alarm { level, active, available, flags[], move }, from { dataset, version, direction, score, issue } }. ?date=YYYY-MM-DD: that day\'s saved record. /history?from=&to=: the saved days\' index rows',
    builtOn: 'in process: risk-state (L1 core, adopted) and nothing else. No maths of its own: the state contract (js/core/stateContract.js) around the core risk state. Saved write-once each London weekday 22:30 to 23:30 (KV core_state_risk_<date>, core_state_risk_index)',
    oldWays: [],
    readers: [],
    findings: ['2026-12-21 SHADOW (owner: "start the state engines build with the risk appetite pilot"): phase 0 of plans/STATE_ENGINES_SPEC.md. Exit test: a week of saved days whose state and score equal the core risk state\'s (quality rule "mirror"). Nothing reads it yet.'],
  },
  'state-policy': {
    layer: 3, status: 'shadow', name: 'State: policy and its pricing (state engine 3 of 11; per bank)', since: '2026-12-21',
    module: 'js/core/statePolicy.js', routes: { core: '/api/core/state-policy', history: '/api/core/state-policy/history' },
    shape: 'data: { state null, scope per-item, itemWords (priced-to-hike|live-hike|priced-to-hold|live-cut|priced-to-cut), items[] { id CCY, name, state, score (share of a 25bp step priced), policy, changed, gapVsUsd12mBp, components[] next|path12m|tone|y2 { held, value, unit, window, asOf, source, ... } }, headline, evidence[], falsifier, construction, notBuilt[] }. ?date= a saved day; /history the saved days',
    builtOn: 'in process: cb-pricing, cb-language, yield-2y (L1 core). The word is meetingRead of the catalysts dataset on the next meeting (same cut-offs). Saved write-once each London weekday 22:30 to 23:30 (KV core_state_policy_<date>)',
    oldWays: [],
    readers: [],
    findings: ['2026-12-21 SHADOW (owner: "build the next four consolidation engines"): phase 1 of plans/STATE_ENGINES_SPEC.md. No maths of its own. Nothing reads it yet.'],
  },
  'state-liquidity': {
    layer: 3, status: 'shadow', name: 'State: liquidity and funding (state engine 4 of 11)', since: '2026-12-21',
    module: 'js/core/stateLiquidity.js', routes: { core: '/api/core/state-liquidity', history: '/api/core/state-liquidity/history' },
    shape: 'data: { state (EASY|NEUTRAL|TIGHT), score -2..+2 (+ = easier), trend (EASING|STEADY|TIGHTENING), line, components[] plumbing|banking|tga { held, value, state, trend, line, inputs[], window, asOf }, disagree[], changed, evidence[], falsifier, construction, from { dataset, version, pillar, state, score } }. ?date= a saved day; /history the saved days',
    builtOn: 'in process: macro-regime (L3 core: the plumbing and banking pillars, unchanged) and tga (L1 core). Saved write-once each London weekday 22:30 to 23:30 (KV core_state_liquidity_<date>)',
    oldWays: [],
    readers: [],
    findings: ['2026-12-21 SHADOW (owner: "build the next four consolidation engines"): phase 1 of plans/STATE_ENGINES_SPEC.md. No maths of its own. Nothing reads it yet.'],
  },
  'state-catalyst': {
    layer: 3, status: 'shadow', name: 'State: surprise and the calendar (state engine 10 of 11)', since: '2026-12-21',
    module: 'js/core/stateCatalyst.js', routes: { core: '/api/core/state-catalyst', history: '/api/core/state-catalyst/history' },
    shape: 'data: { state (decision-today|release-today|quiet), components[] today|next5|next20 { held, value, decisions, events[], window, asOf }, items[] per CCY { id, state, components[] today|next5|decision|surprise }, headline (the catalysts line), changed, evidence[], falsifier, construction, notBuilt[] }. ?date= a saved day; /history the saved days',
    builtOn: 'in process: catalysts (L3 core) and surprise-z (L1 core). The word is the test behind the catalysts headline. Saved write-once each London weekday 22:30 to 23:30 (KV core_state_catalyst_<date>)',
    oldWays: [],
    readers: [],
    findings: ['2026-12-21 SHADOW (owner: "build the next four consolidation engines"): phase 1 of plans/STATE_ENGINES_SPEC.md. No maths of its own. Nothing reads it yet.'],
  },
  'state-vol': {
    layer: 3, status: 'shadow', name: 'State: volatility and options (state engine 11 of 11; per market; read only)', since: '2026-12-21',
    module: 'js/core/stateVol.js', routes: { core: '/api/core/state-vol', history: '/api/core/state-vol/history' },
    shape: 'data: { state null, scope per-item, itemWords (low|normal|high, RESERVED: not assigned), wordsAssigned false, items[] per market { id, state null, lenses (0-5 held), optionsHeld, components[] where|howMuch|when|richCheap|whichWay { held, value, unit, window, asOf, source, ... } }, session, headline, evidence[], falsifier, construction, notBuilt[] }. ?date= a saved day; /history the saved days',
    builtOn: 'in process: vol-forecast and oi (L1 core), read only: nothing in the vol work changes. Saved write-once each London weekday 22:30 to 23:30 (KV core_state_vol_<date>)',
    oldWays: [],
    readers: [],
    findings: ['2026-12-21 SHADOW (owner: "build the next four consolidation engines"): phase 1 of plans/STATE_ENGINES_SPEC.md. No maths of its own. Nothing reads it yet.'],
  },
  'catalysts': {
    layer: 3, status: 'shadow', name: 'Catalysts (what could change the view: releases, central-bank meetings, what is priced, what would surprise)', since: '2026-12-07',
    module: 'js/core/catalysts.js', routes: { core: '/api/core/catalysts' },
    shape: 'data: { today, sessions {d1, d5, d20}, calendarTo, headline, meetings[] { ccy, bank, date, window, stepBp, cumBp, probOf25, priced, surprise, holdSurpriseBp, moveSurpriseBp, w1Bp }, events[] { at, date, window d1|d5|d20, ccy, event, impact, kind release|cb-decision|cb-talk, consensus, prev, surpriseSize {typical, oneZ, unit, n}, read }, byCcy[CCY][d1|d5|d20] { high, medium, meeting, top[] }, china[], rules, unscheduled { line, crossCheck, nLive, nMoved, byMarket[USD|EUR|GBP|JPY|CHF|CAD|AUD|GOLD|OIL|indices] { moved[], standing[] } { key, story, say, title, p, name, d1, d7, volume, held, why }, thresholds, asOf } }',
    builtOn: 'in process: event-calendar (L1, the ForexFactory week file), cb-pricing (L1 meeting strips), surprise-z (L1 scored releases: the typical surprise per series), political-risk (L1 Polymarket board: the UNDATED half, plus the DATED votes). Event risk and size only: surprise direction is UNDERPOWERED in the Evidence Book. The unscheduled block is deliberately outside the high/medium counts and byCcy, which drive the expected range from validated event-day multipliers: an undated probability has no place in them (js/core/catalysts.test.mjs asserts byCcy and events are identical with and without it). `votes` is the third category and sits outside them for the same reason: an election is dated but months out, so it is neither a release that sizes a range nor a standing tail. Our own calendar holds 28 election rows in 102,760, US and UK only, every one tiered the lowest of three, so for a French, German, Japanese, Italian or Canadian vote the board is the only place the date exists',
    oldWays: [],
    readers: ['macro-outlook (L4, the multi-horizon outlook)', 'macro-outlook.html (owner)'],
    findings: ['2026-12-07 SHADOW (owner: "what upcoming events could change the outlook ... what is priced in versus what could surprise"). Releases known for the calendar week only; meetings for 20 sessions from the priced strips.',
      '2026-12-14 the undated half added (owner: "all sorts of events which may impact the markets ... how can we make sure that data feeds into the analysis as info"): the political-risk board as data.unscheduled, grouped by what each story bears on, headline from what RE-PRICED rather than the level. Untested as a predictor: context, never a lean.'],
  },
  'day-bias': {
    layer: 4, status: 'shadow', name: '1-day bias (a direction for every market for the next London day, at midnight)', since: '2026-12-07',
    module: 'js/core/dayBias.js', routes: { core: '/api/core/day-bias' },
    shape: 'data: { today, version, fit, oos, overall { weak|medium|strong: { hit, calls, netSigma, netCI } }, calls[ASSET] { view LONG|SHORT|NO DATA, score, strength weak|medium|strong, prob, replay, weights own|<class> pool|all-market pool, sigmaPct, layers[] { id price|dollar|rates, name, score, items[] { key, label, z, weight, contrib } } } }',
    builtOn: 'in process: the swing book history (OANDA London-midnight D1 bars for every market; FRED DGS2, VIXCLS, T10YIE, DFII10). Weights and hit rates from scripts/day-bias-replay (fit 2016-21, scored 2022 to today, 34 markets) in js/core/dayBiasWeights.json',
    oldWays: [],
    readers: ['macro-outlook (L4, the 1-day horizon)', 'macro-outlook.html (owner)'],
    findings: ['2026-12-07 SHADOW (owner: "1-day bias engine"). Replay out of sample: hit 49.7% all, 50.3% strong (in sample 51.8%): thin. Probability shown = that replay rate; graded daily from the stamped midnight price.'],
  },
  'macro-outlook': {
    layer: 4, status: 'shadow', name: 'Macro outlook (20-day, 5-day and 1-day directional outlook at London midnight)', since: '2026-12-07',
    module: 'js/core/macroOutlook.js', routes: { core: '/api/core/macro-outlook', record: '/api/core/macro-outlook/record' },
    shape: 'data: { today, headline, environment { headline, composite, pillars[] }, catalysts { headline, meetings[], calendarTo }, views[] { asset, h20, p20, h5, p5, alignment, summary }, assets[ASSET] { horizons { h20, h5, h1: { view, prob, evidence V|U|R|null (R = the day-bias replay rate), confidence, basis, hold } }, alignment { state ALIGNED|CONFLICT|ONE HORIZON|NO VIEW, line }, summary, catalysts { h1, h5, h20: { meetings[], events[] } }, positioning { legs[], line }, range { h1, h5, h20 (median high-low %), volPct }, context[] (per currency), risk }, rules, evidence }',
    builtOn: 'in process: swing-book (L4: direction from validated inputs only), macro-regime and catalysts (L3), cot and vol-forecast (L1). Probability = the out-of-sample hit rate of the validated rule that fired (macro-input-horizon-map-confirm 53.1%); since core-outlook-2 (2026-12-12) the commodity-rules-heldout rules are shadow only, no probability (the study was reopened); unproven leans 50%; 1-day from day-bias (L4) at its replay hit rate',
    oldWays: [],
    readers: ['macro-outlook.html (owner)'],
    findings: ['2026-12-07 SHADOW (owner: "a multi-horizon, macro-driven market bias engine ... a reasoned, evidence-backed directional bias before London trading begins"). Write-once midnight snapshot macro_outlook_<date>; graded forward by gradeRecord at /api/core/macro-outlook/record.'],
  },
  'day-card': {
    layer: 4, status: 'shadow', name: 'Day card (bias, weighting, day map and plan per market at London midnight)', since: '2026-12-08',
    module: 'js/core/dayCard.js', routes: { core: '/api/core/day-card', record: '/api/core/day-card/record', live: '/api/core/day-card/live' },
    shape: 'data: { today, headline, rules, cards[] { asset, label, cls, bias LONG|SHORT|STAND ASIDE, tier VALIDATED|DRIFT|NO EDGE, prob, hold, basis, weighting[] { id, name, vote, value, counts, evidence }, flags[] { id, line }, map { anchor, anchorSrc, high, highStretch, low, lowStretch, rangePct, rangePct75, eventTag, volPct }, plan { side, entry, entryWhen, stop, t1, t2, rT1, rT2, exit, stopPct, note }, dp, summary, text } }',
    builtOn: 'in process: macro-outlook (L4) only: its validated rules, the 1-day engine, the vol-forecast open-to-high/low lines, catalysts and COT. Drift tier from pa-bias-baseline (indices 53.8%, gold 53.1% up days 2016-26). Past cards rebuild from the stored macro_outlook_<date> snapshots',
    oldWays: [],
    readers: ['day-card.html (owner)'],
    findings: ['2026-12-14 context line (owner go): on US CPI / Fed days the S&P and Nasdaq cards say which way the index has taken the 2y move given its 20-day corr going in (61% vs 54% for the 1-year sign, stock-yield-sign-persistence-events VALIDATED); never changes the bias. Data: factor-risk daily closes + FRED DGS2, loaded only on those days.', '2026-12-08 SHADOW (owner: "an output like Max\'s Telegram ... the fund-bias weighting ... a decision on what the day may unfold like"). Graded forward per tier at /api/core/day-card/record; the stop/target plan is untested until that record says otherwise.'],
  },
  'country-regime': {
    layer: 3, status: 'shadow', name: 'Country regime (growth x inflation state of the eight economies)', since: '2026-12-19',
    module: 'js/core/countryRegime.js', routes: { core: '/api/core/country-regime' },
    shape: 'data: { rules, quadrants, order[], counts, economies[CCY]: { ccy, name, bank, markets[], growth, inflation (-1..+1), growthState, inflationState UP|FLAT|DOWN, quadrant (when both clear) | lean, clear, label, what, pillars, thin, policy { bp12m, w1Bp, stance }, series { regime, since, months, previous, watchFor, agrees } | null, line, asOf, ageDays } }',
    builtOn: 'in process: fundamental-core (L2: the growth, labour, demand and inflation pillars), cb-pricing (L1: the priced 12-month path), the series quadrant per currency (js/regimeCore.js) where it exists (USD, GBP, EUR, CAD). One method and one scale for all eight; Germany reads the euro area',
    oldWays: [],
    readers: ['asset-bias (L4: the economies a market reads)', 'asset-bias.html (owner)'],
    findings: ['2026-12-19 SHADOW (owner: "the macro layer explains US ... we need similar for German, UK, Canadian, Japan, Swiss, euro"): the quadrant for all eight economies from the scorecard pillars. Context only, no vote: growth-inflation-quadrant-usd / -idx are UNDERPOWERED. Japan, Switzerland, Australia and New Zealand had no quadrant read before this.'],
  },
  'asset-bias': {
    layer: 4, status: 'shadow', name: 'Asset bias (one bias per market: layers, economies, price state, what changed)', since: '2026-12-19',
    module: 'js/core/assetBias.js', routes: { core: '/api/core/asset-bias', intraday: '/api/core/asset-bias/intraday', record: '/api/core/asset-bias/record' },
    shape: 'data: { today, rules, layers[], counts, snapshots, ranking[] { asset, cls, bias, strength, read, score, call, confidence, trend, vol, since, changed }, changes[] { asset, kind bias|trend|vol|break|macro, date, text }, assets[ASSET]: { bias BULLISH|BEARISH|NEUTRAL|NO DATA, strength STRONG|FIRM|LEAN|null, read, score (the swing book score), why, call { side, confidence, hold, watchOnly, why }, layers[] { id, name, contribution, weight, share, inputs[] { key, label, evidence, z, push, weight, firing, note } }, macro { economies[] { ccy, role, label, clear, growth, inflation, policy, series, line }, read, gap }, price { trend { state UP|DOWN|RANGE, since, days, previous, t }, vol { state QUIET|NORMAL|LOUD, since, days, pct, sigma20Pct }, brk { pressure, side, lastAlarm } }, history { since, snapshots, previous, flips, change1, series[] }, changed, changes[] } }',
    builtOn: 'in process: swing-book (L4: the score and every input vote, unchanged), swing-bias (L4: the FX slow vote split back into its inputs), country-regime (L3), the swing book daily bars (price state), the stored swing-book midnight snapshots (bias history). No new weights',
    oldWays: ['regime.html (US-only quadrant page; hub: Retired)', 'regime-viewer.html and regime-backtest.html (HMM regime bot pages; hub: Retired)'],
    readers: ['asset-bias.html (owner)'],
    findings: ['2026-12-19 SHADOW (owner: "build the best one from the parts of the others but every asset needs a bias"): the swing book score read as BULLISH / BEARISH / NEUTRAL for all 42 markets, audited by layer, with the economies, the price state and what changed. No re-weighting: bias-engine-backtest (UNDERPOWERED) and swing-blend-test2-improves (NULL) say a new weight set would be a new untested claim.'],
  },
  'market-stats': {
    layer: 3, status: 'shadow', name: 'Market stats (stat-trader base rates per session range, today\'s state and the odds from here)', since: '2026-12-12',
    module: 'js/core/marketStats.js', routes: { core: '/api/core/market-stats', base: '/api/core/market-stats/base', forward: '/api/core/market-stats/forward', calibration: '/api/core/market-stats/calibration' },
    shape: '?inst=X: data { inst, cls, px, lastBarTime, frames { L|U: { date, isToday, nowMin, tNext, day { high, low, used (x ADR), adrPct, pos, odds { n, newHigh {p, rw}, newLow {p, rw}, extADR, toAbove, toBelow } }, ranges[{ name, label, status later|building|waiting|active|closed, RH, RL, po, pos in|above|below, state none_up|none_dn|high|low|both, tHighMin, tLowMin, advH, advL, odds { clock {n, a {what, p, rw}, b}, backTo, farSide, touchEither, otherAfterFirst, runPastBreak, againstFirst } }] } }, lines[] }; no inst: the tables held + edge candidates; /base?inst=&frame=: the full base-rate table',
    builtOn: 'the market-stats study tables (analysis/output/market-stats/web/<INST>.json, scripts/market-stats/playbook.py, prereg A3, 34 markets 2016-26, rebuilt monthly) + /api/desk-bars OANDA 5-minute (6 days) and 30-minute (20 days) bars (server.js _deskBarsData, shared cache)',
    oldWays: ['market-stats.html Live tab computed the same state in the browser from /api/desk-bars (moved here unchanged)'],
    readers: ['market-stats.html Live tab', 'day-card live (odds lines per card)', 'Ask agent session_odds tool', 'the Multiverse junction base rates (/api/multiverse/cloud `junction`: junctionOdds on the DAY clock block, one cell per fork side)', 'forward record of the prior-day break rules (R2 market-stats/forward_v1.json, prereg market-stats-pd-break-forward)', 'calibration record of the live odds (R2 market-stats/calibration_v1.json, prereg market-stats-live-odds-calibration)'],
    findings: ['2026-12-12 SHADOW (owner: "yeah add to the core"). CONTEXT, ledger market-stats: descriptive base rates with the random walk beside each, no direction. The page Live tab switched with identical output (old browser calc vs core on production bars).'],
  },
  'risk-state': {
    layer: 1, status: 'adopted', name: 'Risk state', since: '2026-12-03',
    module: 'js/core/riskState.js', routes: { core: '/api/core/risk-state', ownR: '/api/core/risk-state/r' },
    shape: 'data: { direction (risk-on|neutral|risk-off), score R (-2..+2), strength, coverage, neutralWhy, issue {date, issuedAt, live, version}, components { vixLevel {d, contrib, level, pct1y, asOf}, vixTerm {d, contrib, ratio}, credit {d, contrib, hyOasPct, chg20bp}, spxTrend {d, contrib, ret20Pct} }, alarm { level CALM|CAUTION|RISK_OFF, active, available, flags[], move } } (one market state, not per currency)',
    builtOn: 'the bias engine risk score R (js/biasEngine.js riskScore, stored issue KV bias_engine_<date>) + the risk flags unchanged as the alarm tier (server.js computeRiskFlags)',
    oldWays: ['/api/risk-flags level as a direction (server.js computeRiskFlags)', '/api/world-stress overall (js/marketBoards.js worldStress)', '/api/regime-board risk-on/off barometer frame (js/statePlaybook.js riskBarometer)', '/api/global-read risk axis (js/globalReadCore.js)', '/api/bias-engine-v2 risk (js/biasEngineV2.js)', 'Through the day hourly R (js/biasIntraday.js)', 'HMM regimes /api/hmm/regimes, /api/hmm-daily-history (context only: variance, not direction)'],
    readers: ['Desk Pack (risk-flags, world-stress, global-read, hmm/regimes)', 'Bias engine V1/V2 (Risk role x R)', 'Through the day', 'Helix broadcast MARKET TONE (risk-flags) and bias panels', 'Desk terminal flags panel, flag strip, stress strip, What changed, regime board, Global Read cards', 'live layer risk tape', 'newsletters (world-stress, regime-board)', 'chat context and morning brief prompt (risk-flags)'],
    findings: ['2026-12-05 ADOPTED (owner: "do them all"): every switchable reader on the core; kept by design: the live risk tape (an intraday price measure in u, not R), world stress (layer 3 tiles), HMM (variance, not direction), desk tone (a ruling); V2 and Through the day are off. Old ways wait out the clean period, then are deleted (retired).', '2026-12-02: 14 checks, 11 agree, 3 differ. R -0.25 (neutral) agrees with the risk flags (CALM), the barometer frame (Mixed), the Global Read axis (+0.19, mixed), V2/v1r and Through the day.',
      '2026-12-02: world stress says STRESS (credit level >= 90th pct of the year and 3 funding flags); R reads only the 20-day HY change and no funding. Not a switch: world stress answers a different question and should become a layer-3 board over the core alarm tier.',
      '2026-12-02: the core is the 05:30 issue, so it lags the intraday boards (HY 20d +17bp vs +11bp after the 1 Dec print). The core neutral band is |R| < 0.5 (labelOf) while R moves a currency from 0.3: owner may prefer 0.3.', '2026-12-03 SWITCHED: regime board risk frame (statePlaybook ctx.coreRisk), Global Read risk axis + envLabel (coreRiskAxis: R/2, core drivers, direction), morning-brief risk line and per-pair prompt read the core; flags kept as the alarm tier. On 12-03 the frame went Mixed->Risk-off and the axis +0.21->-0.25 (R -0.50). Not switched: live tape (needs an intraday core window), desk tone (a ruling), world stress (layer 3), HMM, V2 / Through the day (frozen).'],
  },
  'cb-language': {
    layer: 1, status: 'adopted', name: 'Central-bank language', since: '2026-12-03',
    module: 'js/core/cbLanguage.js', routes: { core: '/api/core/cb-language' },
    shape: 'data.banks[fomc|ecb|boe|boj|rba|rbnz|boc|snb]: { ccy, bank, statementKind, status read|no_read|none, meeting, statement {kind, meetingDate, score (-1 dovish..+1 hawkish), stance, aiRegime, headline, publishedAt, publishedBasis calendar|url|window|scored, scoredAt, backfilled, url}, prior, change {delta, from}, latest (newest published document), followUps [{kind, score, vsStatement}], docs[], timeline[], coverage, speakers {speeches, speechAvg, drift, label, big}, next }; data.beige (same shape); data.byCcy',
    builtOn: 'the stored model reads of every central-bank document (KV <bank>_analysis_<kind>_<meetingDate>, beigebook_analysis_<date>) + the speech log (KV cb_speech_log_v1, js/cbSpeeches.js speakerDrift), dated by each bank calendar module. Scores unchanged.',
    oldWays: ['/api/macro-scorecard cbSentiment (server.js _loadCbSentiment)', '/api/cb-board (js/terminal/cbBoardCore.js over KV)', '/api/speech-drift statements (server.js _cbspStatements)', '/api/<bank>/latest and /history'],
    readers: ['Macro scorecard cbSentiment (layer 2) -> bias engine V1/V2 stance (FROZEN)', 'Desk terminal statements board, bank summary, speakers card', 'Desk Pack and desk snapshot cb feeds', 'currency card, map stance layer', 'Helix week and Jarvis central-bank lines'],
    findings: ['2026-12-05 DUPLICATES MOVED: all 26 reads of the bank documents by the per-bank pages (FOMC, ECB, BoE, BoJ, RBNZ, RBA, BoC, SNB, Beige Book: latest, history, meeting, backfill) go through js/core/cbLanguage.js readDoc, the one door; each page keeps its own parse.', '2026-12-04: every reader on the core (scorecard cbSentiment, statement board and its terminal views, speech drift, Desk Pack, currency card, map stance); 57/57.', '2026-12-03 (dry run on production): 57 checks, 57 agree: the scorecard cbSentiment (8 of 8 score + meeting), the statement board (scores, changes, status), speech drift (statements and drift) and per-bank history all read the same stored numbers.',
      '2026-12-03: point in time. 53 of 64 documents in the last 4 meetings were scored more than 2 days after publication (back-filled 2026-11-09..22); e.g. the 2026-10-28 FOMC statement was scored 2026-11-17. The meeting date is not when the market read it and generatedAt is not either: the core carries publishedAt (calendar 48, URL 2, window 14) and knownAt.',
      '2026-12-03: follow-ups vs statement: Fed minutes +0.20 and press conference +0.27 more hawkish than the statement; BoJ outlook +0.30, opinions +0.20; RBA SMP +0.23; BoC MPR -0.27. Speakers: BoJ +0.36 vs statement, RBA -0.42, BoC -0.39. Descriptive only (cb-tone-direction NULL).',
      '2026-12-03 SWITCHED: speech drift statements (server.js _cbspStatements -> statementsOf(core)); same rule, 14 of 14 identical. NOT switched: scorecard cbSentiment (feeds the bias engine V1/V2 stance, frozen); the statement board (next). RBNZ: no statement ever read (firewall 403).', '2026-12-03 SWITCHED: the statement board (/api/cb-board) reads its statements through the core loader (_coreCblGet, compacted reads with the diff phrases kept); rebuilt on production data, all eight bank tiles identical. Its readers (Desk terminal board + bank summary, Desk Pack, desk snapshot, currency card, map stance) follow.'],
  },
  'fundamental-core': {
    layer: 2, status: 'adopted', name: 'Core fundamental pillars', since: '2026-12-03',
    module: 'js/core/fundamentalCore.js', routes: { core: '/api/core/fundamental-core' },
    shape: 'data.currencies[CCY]: { composite, dimMeanComposite, rank, dir, factorsScored, factorsTotal, dominant, pillars { rates|inflation|growth|labour|demand|external: { label, score, dims[], coverage, of, excludedStale[], asOf } }, dataMomentum, cbSentiment { score, meetingDate, regime, inComposite:false }, dims, dimAsOf, stale[], asOf, ageDays }; data.board: { ranking, pair, driver, pillarSpread, uncovered, staleCount, staleDims, discontinued, generatedAt }',
    builtOn: '/api/macro-scorecard (js/macroScorecardEngine.js via server.js _buildMacroScorecard), maths UNCHANGED. Six pillars; no risk pillar.',
    oldWays: ['Bias engine V1 currency score and direction (/api/bias-engine, js/biasEngine.js)', 'Bias engine V1 data-momentum input (server.js _beGather step scorecard)', 'Bias engine V2 currency score (/api/bias-engine-v2, js/biasEngineV2.js; shadow)', 'Bias engine V2 F1 data momentum recompute (js/biasEngineV2.js dataF1)', 'Factor scorecard composite z (/api/fx-factors, js/terminal/factorScorecardCore.js)'],
    readers: ['Bias engine V1/V2 data and stance drivers', 'Morning brief (scorecard lines and board-gate support)', 'AI per-pair analysis prompt (_macroScorecardBlockFor)', 'Desk Pack macro_economy feed (desk run)', 'Global read (js/globalReadInputs.js)', 'Macro engines board (Macro tab)', 'Currency modal and card', 'World economies (Insight tab)', 'today.html currency drawer', 'atlas.html Pairs card', 'indexv2.html pair edge', 'macro-scorecard.html', 'scorecard history (2-hourly KV)'],
    findings: ['2026-12-05 ADOPTED (owner: "do them all"): the pillars are the macro scorecard maths unchanged; V1 data input equals the core 7 of 7 on production (NZD dropped by V1 own 120-day age rule). The other compare rows are different models, not copies: the V1 score and the factor scorecard add drivers the pillars do not hold (ranks rho 0.67 / 0.28 by design). V2, the only second recompute (F1 cadence budgets), is off since 2026-12-04.', '2026-12-02: 64 checks, 51 agree, 12 differ, 1 missing. Rank rho vs V1 0.72, V2 0.29, fx-factors 0.33. One opposite direction: JPY (core +0.18 vs fx-factors z -0.32), because the factor scorecard weighs carry and the scorecard has no carry or price pillar. The desk factor anchor (js/deskVoice.js) reads fx-factors, not this core.',
      '2026-12-02: V1 reads the core’s data momentum exactly (7 of 7; NZD dropped by V1’s flat 120-day age rule). V2’s F1 recompute differs for 5 of 8: its frozen cadence table treats JPY/CAD ism, GBP/CHF labour and NZD/CHF confidence as monthly and drops them (a second staleness rule on the same numbers).'],
  },
  oi: {
    layer: 1, status: 'adopted', name: 'Options open interest', since: '2026-12-04',
    module: 'js/core/oi.js', routes: { core: '/api/core/oi', raw: '/api/core/oi-raw' },   // raw: one market's raw capture for one day (readRawDay), 2026-12-14
    shape: 'data: { newest, markets[KEY]: { key, pair, oiAsOf, savedAt, spot, futures, basis, priceScale, futuresSource, expiry, dte, maxPain, callWall, putWall, callWallOI, putWallOI, gammaFlip, gexFlip, gex, dex, fullBookGex, regime, pcRatio, totalCallOI, totalPutOI, expectedMove {move, pct, upper, lower, dte}, atmIV, riskReversal, termShape, dataWarning } } KEY as the store keys it (EUR/USD, XAU/USD, NAS100_USD, BCO_USD ...)',
    builtOn: 'KV oi_store (FX, gold, indices) + oi_store_cmdty (commodities, only where oi_store has no key): the OI pipeline writes it; values copied unchanged',
    oldWays: ['19 separate readers of KV oi_store, each parsing the 1.4 MB blob itself (plans/core_duplicate_reads.md family 4): /api/oi-store, /api/oi-levels, /api/oi-today, /api/oi-reachability, vol-forecast zones/intelligence/ivadj-ladder, SR zones, swing map, hedging summary, morning brief, IV live, data health, paper record, the switched-off OI bots'],
    readers: [],
    findings: ['2026-12-05 DUPLICATES MOVED: the last two raw reads (per-pair server snapshot, the brief IV) read through js/core/oi.js (readStore, readStoreWhole for the savedAt); the 4 raw-text readers kept on purpose.', '2026-12-05 ADOPTED (owner: "do them all"): 29 readers on the core; the 4 raw ones are /api/oi-store itself and the bot zone builders (bots off). Old ways wait out the clean period, then are deleted (retired).', '2026-12-04: 29 readers on the core; 4 keep the raw text or wrapper on purpose (/api/oi-store itself, the bot zone builders).', ],
  },
  'vol-forecast': {
    layer: 1, status: 'adopted', name: 'Daily vol forecast', since: '2026-12-04',
    module: 'js/core/volForecast.js', routes: { core: '/api/core/vol-forecast' },
    shape: 'data: { sessionDate, sessionLabel, computedAt, instruments[KEY]: { key, vol_annual, vol_pct, vol_vov, hl_median, hl_75, oc_median, oc_75, oh_median, oh_75, ol_median, ol_75, hl_5d, hl_5d_75, hl_20d, hl_20d_75, news_mult, drift_d, ladder {sigma_daily_pct, sigma_used_pct, event_tag, event_mult, params_source}, drift, data_source } } (range lines in % of price)',
    builtOn: 'KV vol_forecast_latest (js/volForecastScheduler.js, each session); values copied unchanged; the forecaster is not touched',
    oldWays: ['15 separate readers of the forecast store (plans/core_duplicate_reads.md family 5): daily read, trade plan, vol state, HAR / stress / drawdown shadows, desk vol check, vol-forecast archive / compare / levels-history, cog-dow, the scheduler itself'],
    readers: [],
    findings: ['2026-12-04: every raw read of the forecast, archive, references, session and hit-rate stores is on the core read (408/408).', ],
  },
  curve: {
    layer: 1, status: 'adopted', name: 'Yield-curve shape', since: '2026-12-04',
    module: 'js/core/curve.js', routes: { core: '/api/core/curve' },
    shape: 'data: { newest, ccys[CCY]: { ccy, slope (pp, long - short), long (%), short (%), date (month), longDate, shortDate, z, score, inverted }, availability }',
    builtOn: 'KV yield_curve_v1 (server.js _buildYieldCurveScores: monthly FRED / OECD short and long rates per currency); values copied unchanged',
    oldWays: ['/api/yield-curve (the store served raw)'],
    readers: [],
    findings: ['2026-12-04: yield_curve_v1 is read only through readEngine (scorecard, /api/yield-curve, its poller); 56/56.', '2026-12-04: production 56/56 equal to /api/yield-curve; 8/8 currencies pass.'],
  },
  'econ-levels': {
    layer: 1, status: 'adopted', name: 'Economic level series', since: '2026-12-04',
    module: 'js/core/econLevels.js', routes: { core: '/api/core/econ-levels' },
    shape: 'data: { newest, ccys[CCY]: { cpiHeadline, cpiCore, gdpGrowth, unemployment, wageGrowth, participation, retailYoy, confidence, ppiHeadline, ppiCore: { value, date, unit, cadence } }, levels[] }',
    builtOn: 'KV stores of the release engines (cpi_v1, gdp_v1, ism_v1, labor_market_v1, retail_sales_v1, consumer_confidence_v1, ppi_v1; server.js _build*Scores); values copied unchanged',
    oldWays: ['each store parsed separately: the scorecard (11 reads), the Taylor board, the state page (kvJson), world economies (over HTTP), the route and refresh-status of each engine'],
    readers: ['macro scorecard (11 store reads; feeds fundamental-core, the morning brief and the frozen bias engines)', 'Taylor board'],
    findings: ['2026-12-04: every read of the eleven engine stores is on readEngine: the scorecard, the Taylor board, each engine route and refresh status, the release pollers and the hedging rate-diff read (same parse, 53/53).', '2026-12-04: production 53/53 equal to the engine routes; 49 pass, 4 warn (AUD and JPY unemployment / participation on September). The before/after diff found rate_diff_v1 on the Railway file store: every redeploy dropped the scorecard rates factor for ~2 minutes until the boot poller rebuilt it; moved to Cloudflare KV (kv.js _CF_EXACT). Scorecard identical once rebuilt.'],
  },
  'intraday-levels': {
    layer: 1, status: 'adopted', name: 'Intraday structural levels', since: '2026-12-04',
    module: 'js/core/intradayLevels.js', routes: { core: '/api/core/intraday-levels' },
    shape: 'data: { generatedAt, strategy, tolFrac, confLookback, instruments[key]: { key, date, pip, n, bySource, levels[{ price, source }] } }',
    builtOn: 'KV range_line_confluence (js/rangeLineConfluenceProducer.js over js/levelSources.js, each market morning); values copied unchanged',
    oldWays: ['three own parses of range_line_confluence: the level-scenario shadow (getConfluence), /api/range-line-bot/confluence (feeds level-scenarios.html), /api/range-line-bot/zones'],
    readers: ['level-scenario shadow (getConfluence)', '/api/range-line-bot/confluence (level-scenarios.html)', '/api/range-line-bot/zones'],
    findings: ['2026-12-04: the three readers on the core; the producer bootstrap keeps an existence check only.', '2026-12-04: production 19/19 equal to the old route; 20/20 pass; the three readers byte-identical after the switch (the shadow differs only in lastTick after the restart).'],
  },
  'laptop-jobs': {
    layer: 0, status: 'adopted', name: 'Laptop jobs (did each scheduled feed run, work, and on time)', since: '2026-12-12',
    module: 'js/core/laptopJobs.js', routes: { core: '/api/core/laptop-jobs' },
    shape: 'data: { host, reportedAt, silentMin, ibGateway { port4002, process }, counts { jobs, fail, warn, pass }, jobs[{ name, what, tier (data|ops), ibkr, status, why, last, next, result, gapH, verdict { ok, text }, feeds[{ key, lastWrite }] }] }',
    builtOn: 'KV laptop_jobs_v1, posted every 15 minutes by the laptop (scripts/laptop_jobs/report_jobs.py: Windows Task Scheduler last run, exit code, next run and triggers; the verdict lines in the jobs\' own logs; IB Gateway port 4002) + kv.writeTimes for the stores each job feeds',
    oldWays: ['none: before this the server saw only the stores the laptop writes, by write time (data health), one session behind still "fresh"'],
    readers: ['/api/core/quality (desk alert on fail)'],
    findings: ['2026-12-12 BUILT (owner: "how does this migration know the laptop feeds are working, still active, have done their job?"). First report: IB Gateway listens on 4002 but refuses or times out the API; every IBKR job failed 8-12 Dec (central-bank futures, basis, skew, index option chains, rate legs) while data health showed those stores fresh; the OI download wrote its store with its own verdict NOT OK (compare fell short).'],
  },
  'event-calendar': {
    layer: 1, status: 'adopted', name: 'Economic calendar (this week)', since: '2026-12-04',
    module: 'js/core/eventCalendar.js', routes: { core: '/api/core/event-calendar', compare: '/api/core/compare/event-calendar' },
    shape: 'data: { source, n, released, byImpact, nextHigh[], events[{ country, event, impact, time, ms, estimate, prev, actual }] }',
    builtOn: 'js/econCalendar.js fetchWeekEvents (ForexFactory this week, Finnhub fallback, 30-minute cache shared by ~20 readers); values copied unchanged',
    oldWays: ['a second ForexFactory pull on its own clock and parser: server.js _refreshCalFeed (js/calendarFeed.js parseForexFactory) behind /api/calendar-feed, the macro engines board and news outcomes'],
    readers: [],
    findings: ['2026-12-10 FILLED (owner: releases must read their print within minutes): the ForexFactory week file carries no actuals (every row null on 10 Dec), so every reader saw releases as never printed. server.js _fetchWeekEvents now lays the live release tracker print (KV release_reaction_log_v1, same country, event and minute) on rows with no actual, marked actualFrom; a row with an actual is never changed (js/core/eventCalendar.js withTrackerActuals).', '2026-12-06 ADOPTED (owner: "migrate the others"): the compare agreed on the new week (103/103 scheduled rows, 23/23 high-impact); the two ForexFactory pulls are one (js/core/calendarSources.js ffWeek, a 10-minute shared copy, each caller its own clone).', ],
  },
  'session-refs': {
    layer: 1, status: 'switching', name: 'Session references (day open, Asia, London, New York, 08:00 open, yesterday)', since: '2026-12-04',
    module: 'js/core/sessionRefs.js', routes: { core: '/api/core/session-refs', compare: '/api/core/compare/session-refs' },
    shape: 'data: { date, defs { id: { what, readers[] } }, instruments[NAME]: { date, dayOpen, open0800, asia0006 { high, low, open, last, netPct, rangePct } (THE Asia: 00:00-06:00 London, owner 2026-12-04), london0712 { high, low }, ny12 { high, low }, prior { pdh, pdl, pdc, pdDate, wo }, partial { id: bool } }, errors }',
    builtOn: 'OANDA M1 mid complete bars from 00:00 London (js/volBacktestEngine.js fetchM1Range), the digest Asia pull made exactly as server.js _asiaRangeToday makes it, OANDA D at 17:00 New York (fetchD1) through js/marketLive.js refLevels; each named definition copied from its live readers',
    oldWays: ['server.js _asiaRangeToday (digest, /api/asia-today: Asia 00-06 London)', 'js/marketLive.js sessions by London wall hour and refLevels (/api/market-live)', 'js/levelReach.js Asia 00-07 / London 07-12 (level-scenario shadow)', 'js/deskScore.js and js/deskUpdate.js 08:00 London open', 'server.js QMR gates (21:00-08:59 UTC H1 overnight, 07:00 UTC H1 London open)', 'levelsV2Engine.js 22:00 UTC + 6h body range', 'Trade_Decision_Engine featureState first-bar + 6h body range', 'js/ccyStrengthCore.js 08:00 London last-M5 close', 'js/asiaFibAtlasEngine.js 00-06 London body range (bot off)'],
    readers: ['07:00 Telegram digest and /api/asia-today (server.js _asiaRangeToday, SWITCHED 2026-12-04: identical before/after on production)'],
    findings: ['2026-12-04 map of the live code: about 7 Asia definitions, 4 London opens, 9+ day-open copies and 4 prior-day definitions live at once; three modules call the 00:00 London open the London open (levelReach, tradePlanRoutes, srZones). The dataset holds each definition by name; readers switch only to the one they already use.',
      '2026-12-04 fixed on the way: the vol-level alerts took the session high/low from 150 M5 bars (~12.5h), dropping early Asia after ~12:30 London; now 300 bars (25h).'],
  },
  'macro-series': {
    layer: 1, status: 'adopted', name: 'Macro market series (FRED history cache)', since: '2026-12-04',
    module: 'js/core/macroSeries.js', routes: { core: '/api/core/macro-series', points: '/api/core/macro-series/points' },
    shape: 'data: { newest, series[key]: { key, id (FRED id), cadence daily|monthly|discontinued, n, from, last {date, value}, prev {date, value}, chg } } (values in each series\' own units)',
    builtOn: 'KV fredhistory_series_<key> (server.js refreshFredHistory, 31 series, last 90 observations each, every 6h); values copied unchanged',
    oldWays: ['about a dozen own reads of fredhistory_series_<key>: /api/fredhistory, /api/macro-changes, the risk flags, the chain, stateRoutes, the bias engines\' VIX/VIX3M/HY fallbacks and US real yield, the regime read', '/api/fred (KV fred_data_v3, a second pull of the same series for the dashboard)'],
    readers: ['chain watch inputs (_watchInputs)', 'funding floor (SOFR/IORB/IOER)', '/api/macro-changes', 'risk flags (HY, USD/JPY, VIX, VIX3M)', '/api/state'],
    findings: ['2026-12-05 ADOPTED (owner: "do them all"): every reader on the core read except the writer (refreshFredHistory) and the bias engines’ frozen FRED reads (V1 inputs frozen). Old ways wait out the clean period, then are deleted (retired).', '2026-12-04: every FRED-cache reader on the core except the bias engine inputs (frozen by owner rule).', '2026-12-04: production 22/22 same-day values equal to /api/fred (fred_data_v3), 0 differ, 4 a day apart; 29 pass, 2 warn (ECB and BoJ short-rate steps). Five readers switched (same read and parse): macro-changes identical, risk flags and state differ only in live prices.'],
  },
  'tga': {
    layer: 1, status: 'switching', name: 'Treasury General Account (three definitions, kept apart)', since: '2026-12-12',
    module: 'js/core/tga.js', routes: { core: '/api/core/tga' },
    shape: 'data: { series[weekAverage|wednesdayLevel|dailyClose]: { kind, id, label, meaning, cadence, unit $bn, n, from, last {date, value}, prev, chg }, sameWednesday { date, weekAverage, wednesdayLevel, dailyClose, weekAverageMinusLevel, dailyCloseMinusLevel } }',
    builtOn: 'FRED WTREGEN (H.4.1 week average) and WDTGAL (H.4.1 Wednesday level) through js/core/fred.js; the Daily Treasury Statement closing balance through js/treasuryDts.js (js/core/usOfficial.js). Converted to $bn once, as the readers did (FRED x 1e-3).',
    oldWays: ['each reader naming and converting its own TGA: /api/liquidity-pulse/data (DTS), the Feed liquidity panel (WDTGAL), the state layer\'s daily TGA (DTS)'],
    readers: ['/api/liquidity-pulse/data (dailyClose)', 'the Feed liquidity panel (wednesdayLevel)', 'the state layer liquidity "today" estimate and TGA daily row (dailyClose)'],
    findings: ['2026-12-12 built (validation pass: three TGA definitions on the plumbing boards, 867.5 vs 823.0 for the same date with no label). The three are different numbers by meaning and are not merged. Switched with the same fetch underneath, so identical by construction, checked against the live sources: liquidity pulse (DTS), Feed (WDTGAL), state layer (DTS). Not switched yet: the liquidity board and the Bias/state weekly net liquidity (they need WTREGEN in $M for js/netLiquidity.js), the COG shadow\'s own DTS parse (its own 600-row window, $M), Helix funding board (reads the R2 archive, label already the same text).'],
  },
};

// THE WRAPPED ENGINES (2026-12-03, owner: "like for like, just migrate it"): every other engine the site runs, registered on its layer with maths,
// inputs and output unchanged (js/core/engines.js). Served at /api/core/e/<key>; their own routes are tapped, so each answer's quality is recorded.
// A rebuilt dataset above (cb-pricing, ...) keeps its own entry; a wrapped key never overrides one.
for (const [k, d] of Object.entries(engineDatasets())) if (!DATASETS[k]) DATASETS[k] = d;
/** The one route that serves every wrapped engine's envelope (generic over js/core/engines.js ENGINES). */
export const WRAPPED_ROUTE = '/api/core/e/:key';

const isIso = v => typeof v === 'string' && Number.isFinite(Date.parse(v));

/** Build an envelope. Everything not given gets its empty value, so readers never meet a missing field. */
export function envelope(dataset, { ok = true, version, builtAt, asOf = null, stale = false, staleWhy = null, sources = [], data = null, notes = [], quality = null } = {}) {
  const d = DATASETS[dataset];
  if (!d) throw new Error(`core: dataset ${dataset} is not in js/core/registry.js`);
  return { ok: !!ok, dataset, layer: d.layer, version, builtAt, asOf, stale: !!stale, staleWhy: stale ? (staleWhy ?? 'an input is stale') : null, sources, data, notes, ...(quality ? { quality } : {}) };
}

/** The problems with an answer's envelope ([] = fine). */
export function checkEnvelope(a) {
  const p = [];
  if (!a || typeof a !== 'object') return ['not an object'];
  for (const k of Object.keys(ENVELOPE)) if (!(k in a)) p.push(`missing ${k}`);
  if (!DATASETS[a.dataset]) p.push(`dataset ${a.dataset} not registered`);
  else if (a.layer !== DATASETS[a.dataset].layer) p.push(`layer ${a.layer} does not match the registry (${DATASETS[a.dataset].layer})`);
  if (typeof a.version !== 'string' || !a.version) p.push('version must be a non-empty string');
  if (!isIso(a.builtAt)) p.push('builtAt must be an ISO time');
  if (a.asOf != null && !isIso(a.asOf)) p.push('asOf must be an ISO time or null');
  if (typeof a.stale !== 'boolean') p.push('stale must be boolean');
  if (!Array.isArray(a.sources)) p.push('sources must be an array');
  else a.sources.forEach((s, i) => { if (!s?.id) p.push(`sources[${i}] has no id`); });
  if (!Array.isArray(a.notes)) p.push('notes must be an array');
  if (a.quality != null) {
    const q = a.quality;
    if (!['pass', 'warn', 'fail'].includes(q.status)) p.push('quality.status must be pass, warn or fail');
    if (!q.counts || !['pass', 'warn', 'fail'].every(k => Number.isInteger(q.counts[k]))) p.push('quality.counts must hold pass, warn and fail counts');
    if (!Array.isArray(q.issues)) p.push('quality.issues must be an array');
  }
  return p;
}

/** The registry as served by /api/core/registry (the tracker on core-brain.html). */
export const registry = () => ({ layers: LAYERS, status: STATUS, envelope: ENVELOPE, datasets: DATASETS });

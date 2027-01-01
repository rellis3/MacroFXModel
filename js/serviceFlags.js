// js/serviceFlags.js — the single registry of every background job the Railway
// service runs, and the one place that decides whether each one is switched on.
//
// WHY THIS EXISTS
// The Railway service is one container running `start.sh`: a supervised set of
// Python/Node bots plus `node server.js`, which itself holds ~60 `setInterval`
// schedulers. Every one of those runs 24/7 whether or not anyone is looking at
// the page it feeds or trading the signal it produces — and until now, turning
// one off meant editing server.js and redeploying. Several schedulers had
// already grown their own ad-hoc opt-out var (`VOLATILITY_V2_PLAN_REFRESH`,
// `FIB_ATLAS_PLAN_REFRESH`, `CONE_FWD_AUTO`, `SURPRISE_ALERT_AUTO`,
// `VM_LOG_ENABLED`, `VM_HEARTBEAT`) with no index of what existed. This file is
// that index, and it keeps every one of those legacy names working (`legacyEnv`)
// so nothing set in Railway today changes meaning.
//
// DEFAULTS. Every service shipped defaulting to the state it was already in
// before this registry existed, so the registry's own deploy changed nothing.
// That is still true of every row EXCEPT the five HMM jobs, which the owner
// switched off on 2026-09-16 (see their `on: false` and the note on each). A
// default that is `false` is a deliberate, dated decision — not a tidy-up — and
// each one says what stops working. `SVC_<ID>=1` turns any of them back on from
// the Railway env without a deploy. See `MD files/RAILWAY_SERVICE_FLAGS.md`.
//
// PRECEDENCE (first match wins)
//   1. `SVC_<ID>` / a legacy alias  — per-service, explicit, always wins
//   2. `SERVICES_OFF=a,b,c`         — comma list of ids to disable
//   3. `SERVICES_ON=a,b,c`          — comma list of ids to (re-)enable
//   4. `SERVICE_PROFILE=lean`       — only services marked `lean: true` run
//   5. the service's own `on` default
//
// COST FIELD — HONEST SCOPE. `cost` is a RELATIVE ranking of work per hour
// (ticks/hour × what one tick does: OANDA calls, python spawns, model fits),
// derived by reading the code. No load, CPU or memory measurement backs it, and
// no £/$ figure is attached to it here — the same discipline
// `MD files/INFRASTRUCTURE_COST_ANALYSIS.md` §6 sets out. To get real numbers,
// read `/api/services` after a day of uptime: every gated job records its own
// run count and cumulative wall time there, which is measurement rather than
// another static read.

/** Recognised falsey/truthy env spellings. Anything else = "not set". */
function parseBool(raw) {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (v === '') return null;
  if (['0', 'false', 'off', 'no', 'n'].includes(v)) return false;
  if (['1', 'true', 'on', 'yes', 'y'].includes(v)) return true;
  return null;
}

function parseList(raw) {
  return String(raw ?? '').split(',').map(s => s.trim()).filter(Boolean);
}

/**
 * The registry. One row per switchable background job.
 *
 *   id       stable key — what you put in SERVICES_OFF and what /api/services reports
 *   env      canonical env var (always `SVC_` + the id, upper-snake)
 *   legacyEnv  pre-existing opt-out vars that still work, checked after `env`
 *   where    'server' (a server.js scheduler) | 'start.sh' (a supervised bot process)
 *   label    human name
 *   cadence  how often it fires
 *   cost     'high' | 'med' | 'low' — relative work per hour, see header
 *   lean     does it still run under SERVICE_PROFILE=lean?
 *   on       default when nothing is set (false = the code was already opt-IN)
 *   feeds    who consumes the output — the thing to check before switching it off
 */
export const SERVICES = [
  // ── Live price / level / alert core ──────────────────────────────────────
  { id: 'monitor', where: 'server', label: 'Price monitor + level-proximity alerts',
    cadence: `every MONITOR_MS (3s default)`, cost: 'high', lean: true, on: true,
    feeds: 'Telegram level alerts, /api/monitor/status, the daily 06:05 London level refresh trigger',
    note: 'Early-returns unless alerts are enabled and a Telegram bot is configured, but still wakes 1,200×/hour.' },
  { id: 'levels', where: 'server', label: 'Level engine refresh (v1 + v2 + daily HMM)',
    cadence: 'every REFRESH_LEVELS_MS (30 min default)', cost: 'high', lean: true, on: true,
    feeds: 'levels.html, indexv2, every level-consuming bot via KV, Telegram v2 zones' },
  { id: 'volLevelAlerts', where: 'server', label: 'Vol-forecast level-proximity scan',
    cadence: 'every VOL_LEVEL_ALERT_MS (90s default)', cost: 'low', lean: true, on: false,   // OFF (owner 2026-12-05: switch off the dormant systems): its Telegram was superseded and off; the 90 s scan sent nothing. SERVICES_ON=volLevelAlerts restores it
    note: 'OFF since 2026-12-05 (owner: switch off the dormant systems; nothing reads them). Stops: the 90 s vol-level proximity scan (its Telegram was already off). SERVICES_ON=volLevelAlerts restores it.',
    feeds: 'Telegram vol-level alerts — no-op unless a dedicated bot is configured' },

  // ── HMM regime family ────────────────────────────────────────────────────
  { id: 'hmm5m', where: 'server', label: '5m HMM regime (v1)',
    cadence: 'every HMM5M_REFRESH_MS (30s default) × every configured pair', cost: 'high', lean: true, on: false,
    feeds: '/api/hmm5m → indexv2 + desk tiles, Telegram regime-change alerts, regime history',
    note: 'OFF since 2026-09-16 (owner). Per tick it was one 500-bar OANDA fetch and one HMM fit PER PAIR — ~2,500 fetch+fit/hour at 26 pairs. '
        + 'While off, two things in the LIVE level alerts stop silently: the polarity-flip direction override (detectPolarityFlip reads state.hmm5mBars, '
        + 'which only this job fills, so a broken-and-retested level keeps its old direction) and the VuManChu M5 reads in the alert text/chart '
        + '(vumanchuM5Bars returns null). Neither errors — they just stop happening.' },
  { id: 'hmm5mV2', where: 'server', label: '5m HMM regime (v2 shadow)',
    cadence: 'every HMM5M_REFRESH_MS (30s default) × every configured pair', cost: 'high', lean: false, on: false,
    feeds: '/api/hmm5m-v2 → RegimeV2/regime_bot_v2.py, RegimeV4, bot/regime_bot.py, indexv2',
    note: 'OFF since 2026-09-16 (owner). Doubled the hmm5m workload. While off, /api/hmm5m-v2 serves `{}` — a 200, not an error — so RegimeV2/regime_bot_v2.py '
        + '(started by start.sh, live money) reads no regime for any pair, fails `regime not in TRADEABLE` and sits in `watching` forever. It does not trade. '
        + 'Same for RegimeV4 / bot/regime_bot.py and anything on the MT5 box. Consider SVC_BOT_REGIME_V2=0 too rather than paying for a process that cannot act.' },
  { id: 'hmm1h', where: 'server', label: '1h HTF HMM (v2)',
    cadence: 'every 5 min × every configured pair', cost: 'med', lean: true, on: false,
    feeds: '/api/hmm1h-v2 → regime_bot_v2.py gate E7, RegimeV4, desk',
    note: 'OFF since 2026-09-16 (owner). This one fails OPEN, not closed: regime_bot_v2.py guards E7 with `if ... && h1_regime`, so an empty feed SKIPS the '
        + '"1h opposed" check rather than blocking the trade — the bot would trade with one less safety gate. Moot while hmm5mV2 is also off (the bot never '
        + 'reaches the gates), but turning hmm5mV2 back on WITHOUT this one restores trading minus E7. Re-enable them together.' },
  { id: 'hmm30m', where: 'server', label: '30m MTF HMM (v2)',
    cadence: 'every 5 min × every configured pair', cost: 'med', lean: false, on: false,
    feeds: '/api/hmm30m-v2 → regime_bot_v7.py primary signal (NOT started by start.sh — MT5-box bot)',
    note: 'OFF since 2026-09-16 (owner). The safest of the five: nothing in this container consumes it. Only matters if regime_bot_v7.py is live on the MT5 box.' },
  { id: 'hmm2h', where: 'server', label: '2h HTF HMM (v2)',
    cadence: 'every 10 min × every configured pair', cost: 'med', lean: false, on: false,
    feeds: '/api/hmm2h-v2 → regime_bot_v7.py 4× confirmation gate (NOT started by start.sh)',
    note: 'OFF since 2026-09-16 (owner). As hmm30m: no consumer inside this container. V7 on the MT5 box is the only thing that would notice.' },
  { id: 'regimeHistory', where: 'server', label: 'Regime-history flush (local KV + R2)',
    cadence: '5 min local, 60 min R2', cost: 'low', lean: true, on: true,
    feeds: 'regime-viewer.html history — pure persistence of what the HMM loops already computed' },

  // ── Macro / econ data pollers ────────────────────────────────────────────
  { id: 'macroContext', where: 'server', label: 'Macro context (VIX, HY spread, curve)',
    cadence: 'every MACRO_REFRESH_MS (6h default)', cost: 'low', lean: true, on: true,
    feeds: 'hmm5m-v2 macro conditioning, /api/macro-context' },
  { id: 'fredDashboard', where: 'server', label: 'FRED dashboard cache',
    cadence: 'every MACRO_REFRESH_MS (6h default)', cost: 'low', lean: true, on: true,
    feeds: '/api/fred — pre-warms KV so page loads never trigger concurrent FRED batches' },
  { id: 'fredHistory', where: 'server', label: 'FRED history cache (21 series × 90 obs)',
    cadence: 'every MACRO_REFRESH_MS (6h default)', cost: 'low', lean: true, on: true,
    feeds: '/api/fredhistory' },
  { id: 'econPollers', where: 'server', label: 'Econ release pollers (14 series)',
    cadence: 'each polls every 10 min', cost: 'med', lean: false, on: true,
    feeds: 'labor-market / cpi / gdp / ism / ppi / retail-sales / trade-balance / real-yield / rate-matrix / yield-curve / consumer-confidence / credit-* pages',
    note: '14 separate timers, 84 wake-ups/hour, for series that print at most once a day. Cheap per tick, but nothing here needs 10-minute latency — the release-poller de-dupes and does nothing 99% of the time.' },
  { id: 'cbSentiment', where: 'server', label: 'Central-bank sentiment engines (FOMC/ECB/BoE/BoJ/RBNZ/RBA/BoC/SNB/Beige Book)',
    cadence: '9 engines, each every 30 min', cost: 'med', lean: false, on: true,
    feeds: 'fomc-sentiment.html, ecb-sentiment.html, boe-sentiment.html, boj-sentiment.html, rbnz-sentiment.html, rba-sentiment.html, boc-sentiment.html, snb-sentiment.html, beige-book.html',
    note: 'A run downloads and parses statement PDFs and calls the Anthropic API — that is an ANT_KEY bill as well as CPU. Releases are calendar-scheduled: the poll is a no-op outside meeting days.' },
  { id: 'fiscalEvents', where: 'server', label: 'Fiscal events (UK Budget / Spring Forecast, US Quarterly Refunding)',
    cadence: 'every 5 min, a no-op outside an event window', cost: 'low', lean: false, on: true,
    feeds: 'fiscal-events.html, /api/fiscal/events',
    note: 'Fetches gov.uk / obr.uk / home.treasury.gov only from 30 min before an event until its documents are read (one model call per document set). Old events with nothing to find are retried at most every 6h.' },
  { id: 'serviceStats', where: 'server', label: 'Service-stat flush to R2',
    cadence: 'every SVC_STATS_FLUSH_MS (15 min default) + once on SIGTERM', cost: 'low', lean: true, on: true,
    feeds: '/api/services\'s `today`/`window` totals. This is the meter itself: off ⇒ the per-job numbers go back to resetting on every redeploy, which is what made them useless in the first place.' },
  { id: 'memSample', where: 'server', label: 'Memory high-water sampler',
    cadence: 'every 60s, no I/O', cost: 'low', lean: true, on: true,
    feeds: '/api/services\'s `memory` block (rss/heap/peak). Added 2026-09-24: Railway\'s own usage dashboard showed a 33GB avg / 66GB peak RSS this project '
        + 'had no visibility into at all — every existing number here was CPU wall-time, nothing measured memory. Off ⇒ memory goes back to that same blind spot.' },
  { id: 'vixCapture', where: 'server', label: '1-minute VIX / VXN recorder (Yahoo, every 6 h)',
    cadence: 'every 6 h + once 2 min after boot', cost: 'low', lean: false, on: true,
    feeds: '/api/vix-capture status; R2 vix_m1/<SYM>/<date>.json. Yahoo serves only 7 days of 1-minute bars, so off for more than a week loses minutes for good.' },
  { id: 'exhaustionLadder', where: 'server', label: 'Exhaustion-ladder refit (weekly)',
    cadence: 'checked every 6 h + 15 min after boot; refits when the stored fit is over 7 days old', cost: 'med', lean: false, on: true,
    feeds: '/api/exhaustion-ladder (KV exhaustion_ladder_v1) -> today.html card strip + Levels tab. Off = the last fit stays and ages.' },
  { id: 'paperRecord', where: 'server', label: 'Rich-vol break paper record (forward test, no orders)',
    cadence: 'every 5 min; next-day flags from 21:00 London; signals 00:00-10:00 London', cost: 'low', lean: false, on: true,
    feeds: '/api/paper-record -> paper-record.html. Reads oi_store IV, CBOE vol-index CSVs (once a day) and the level-atlas live M1 cache; writes paper_record_v1. Off = the record stops (days left unflagged are marked skipped).' },
  { id: 'ipsShadow', where: 'server', label: 'S1 shadow: time-aware intraday probabilities (forward test, read-only)',
    cadence: 'every 5 min; one checkpoint per London hour 02-20 (weekdays), outcomes after 22:10 London', cost: 'low', lean: false, on: true,
    feeds: '/api/ips-shadow -> ips-shadow.html. Reads forecastState (vol forecast) and OANDA M1 since London midnight (29 instruments, one request each per checkpoint); writes write-once R2 shadow/ips_v1/<date>/<HH>.json + outcomes.json. Off = the prospective record has gaps (sessions become invalid). Registered: forge/VF3_SHADOW_P1_PREREG.md.' },
  { id: 'levelScenarioShadow', where: 'server', label: 'S3 shadow: level scenarios — reach / which-first / time (forward test, read-only)',
    cadence: 'every 5 min; checkpoints 03/07/10/13/16 London (weekdays), outcomes after 22:10 London', cost: 'low', lean: false, on: true,
    feeds: 'level-scenarios.html (the page computes live in the browser); /api/level-scenario-shadow. Reads forecastState, KV range_line_confluence and OANDA M1 since London midnight (22 instruments per checkpoint); writes write-once R2 shadow/reach_v1/<date>/<HH>.json + outcomes.json. Off = the prospective record has gaps. Registered: forge/LEVEL_SCENARIO_SHADOW_PREREG.md.' },
  { id: 'chosenRangeLine', where: 'server', label: 'The range line switch: every daily range on the chosen line (persistence + implied vol) instead of the export line',
    cadence: 'a setting, read when a forecast is made; every 30 min it remakes the coming session\'s line until 06:00 London (no network of its own: held bars and implied vol)', cost: 'low', lean: false, on: false,
    feeds: 'js/core/rangeLine.js: stamps each new vol forecast, so range used, the core vol-forecast (Helix, the Letter), the daily brief, the session tracker, the vol clock and the day map print the chosen line. Forward-scored records stay on the export line (rangeLine.js PINNED).',
    note: 'OFF since it was built (2026-12-23). The test meant to decide it was withdrawn unopened the same day (forge/STABILITY_AND_HOLDOUT_PREREG.md, Amendment H2), so it stays off unless the owner says otherwise: SVC_CHOSEN_RANGE_LINE=1. It takes effect from the next session whose line is not yet fixed and never restates a stored day; set it back to 0 and the next forecast is on the export line again.' },
  { id: 'dailyRead', where: 'server', label: 'Daily Read: next-day continuation/exhaustion tags, yesterday scored, lesson of the day',
    cadence: 'every 5 min; setup after the 22:00 UTC forecast; scores each audited session', cost: 'low', lean: true, on: true,
    feeds: '/api/daily-read -> daily-read.html. Reads vol_forecast_latest, vol_forecast_<date>, vol_session_<date> and paper_record_v1 (KV only, no network); writes daily_read_v1. Off = the page stops updating.' },
  { id: 'surfaceLab', where: 'server', label: 'Surface Lab: nightly 3D surfaces (FX absorption, persistence, vol time, rates curve)',
    cadence: 'checks every 30 min; rebuilds when the build is older than 12 h (about 60 OANDA + 12 FRED requests)', cost: 'low', lean: true, on: true,
    feeds: '/api/surface-lab -> surface-lab.html. Reads OANDA daily + 15-min candles and FRED Treasury yields; writes surface_lab_v1 (re-derivable). Off = the page shows its last build.' },
  { id: 'feed', where: 'server', label: 'The Feed: weekly liquidity table, cross-asset rolling correlations, sixteen-commodity range map',
    cadence: 'checks every 30 min; rebuilds when the build is older than 12 h (about 14 OANDA + 15 FRED requests)', cost: 'low', lean: true, on: true,
    feeds: '/api/feed -> feed.html. Reads OANDA daily candles and FRED (H.4.1, SOFR/IORB, 10y, broad dollar, energy spot); writes feed_v1 (re-derivable). Off = the page shows its last build.' },
  { id: 'yieldShapeRegime', where: 'server', label: 'Yield-shape regime signal (EUR/GBP/NZD/CHF, forward test, no orders)',
    cadence: 'every 5 min', cost: 'low', lean: true, on: true,
    feeds: '/api/yield-shape-regime -> yield-shape-regime.html. Reads Yahoo ^TNX (once/day) and the level-atlas live M1 cache; writes yield_shape_regime_v1. Off = the record stops.' },
  { id: 'cboeSnapshot', where: 'server', label: 'Cboe index-options snapshot (SPX/NDX/RUT/DJX vs CME, for tracking)',
    cadence: 'checks every 30 min, US session weekdays; refreshes each index\'s day row at most every 2 h (4 Cboe fetches, 1 KV write per refresh)', cost: 'low', lean: true, on: false,
    feeds: '/api/cboe-snapshots (the CME-vs-Cboe comparison record). Fetches the free delayed Cboe chain; writes cboe_snap_v1. Analysis only — no bot reads it. Off = the record stops; /api/cboe-chain (the dashboard toggle) still works on demand.',
    note: 'OFF since 2026-12-10 (owner yes): Cboe answers 403 to the server since about 2026-11-20, so every fetch failed. CME options intraday now come from the laptop IBKR capture (/api/fop-intraday). SERVICES_ON=cboeSnapshot restores it.' },
  { id: 'cboeRawArchive', where: 'server', label: 'Cboe full-chain archive (every contract of 18 index/ETF chains incl. SPY/QQQ/IWM, once a day after the close)',
    cadence: 'checks every 30 min; writes once per chain per US trading day after 16:25 New York (18 Cboe fetches, 18 R2 writes, ~11 MB a day)', cost: 'low', lean: true, on: false,
    feeds: '/api/cboe-raw (days list; ?sym=QQQ&date= decodes a day). Writes R2 cboe_raw/<SYM>/<date>.json (KV fallback, indices only, without R2). The history for dealer-positioning tests; no bot reads it. Off = days are lost for good.',
    note: 'OFF since 2026-12-10 (owner yes): Cboe answers 403 to the server since about 2026-11-20, so every fetch failed. CME options intraday now come from the laptop IBKR capture (/api/fop-intraday). SERVICES_ON=cboeRawArchive restores it.' },
  { id: 'cboeIntraday', where: 'server', label: 'Cboe intraday log (SPX/NDX/SPY/QQQ/GLD/SLV/FXE/IWM contracts near price, every 15 min through the US session)',
    cadence: 'every 15 min, US session weekdays (8 Cboe fetches, 8 R2 writes of ~5-150 KB each; about 230 writes a day)', cost: 'low', lean: true, on: false,
    feeds: '/api/cboe-intraday (snapshots, and the volume traded between each pair of them, per strike). Writes R2 cboe_intraday/<SYM>/<date>/<hhmmss>.json, one object per snapshot; nothing without R2. Analysis and display only: no bot reads it. Off = the intraday record has gaps that cannot be refilled.',
    note: 'OFF since 2026-12-10 (owner yes): Cboe answers 403 to the server since about 2026-11-20, so every fetch failed. CME options intraday now come from the laptop IBKR capture (/api/fop-intraday). SERVICES_ON=cboeIntraday restores it.' },
  { id: 'ratesLegsSync', where: 'server', label: 'Rate legs from R2 (the chart page\'s futures legs, uploaded by the laptop)',
    cadence: 'at boot, then every 30 min: 1 R2 read of the manifest; the changed .json.gz legs only when the laptop has sent new ones (at most every 6 h, ~6 MB)', cost: 'low', lean: true, on: true,
    feeds: 'analysis/output/cog_chart/ on the server\'s disk, which /api/cog-chart/*, the spread episodes and the event-day context read. Source: R2 rates-legs/cog_chart/ (scripts/rates_line/legs_r2.py). Off = the legs stay at whatever this deploy started with; the 3-day KV overlay still lays the newest bars on top.' },
  { id: 'hedgingForward', where: 'server', label: 'Dealer-hedging state forward record (full Cboe book; forward test, read-only)',
    cadence: 'every 10 min; snapshot once per weekday at/after 07:00 London, scored once after 22:15 London', cost: 'low', lean: true, on: false,
    feeds: '/api/hedging-forward (counts only until the judge date). Reads /api/hedging-summary, the chosen daily lines and OANDA M1; writes write-once R2 forward/hedging_state/<date>.json. Registered: forge/HEDGING_STATE_FORWARD_PREREG.md. Off = the record has gaps.',
    note: 'OFF since 2026-12-10 (owner yes): Cboe answers 403 to the server since about 2026-11-20, so every fetch failed. CME options intraday now come from the laptop IBKR capture (/api/fop-intraday). SERVICES_ON=hedgingForward restores it.' },
  { id: 'directionLedger', where: 'server', label: 'Direction forecast ledger: baseline (and later research) P(up) forecasts, scored forward (forward record, read-only)',
    cadence: 'every 30 min; issues once per New York close (6 OANDA daily-candle pulls per tick), resolves each horizon once its closes exist', cost: 'low', lean: true, on: true,
    feeds: '/api/direction-ledger (?summary=1 scores, ?date= one day). Writes write-once R2 forward/direction_ledger/<date>.json and out/<date>_h<h>.json. Registered: forge/DIRECTION_BAR_PREREG.md. Off = the record has gaps that are never back-filled.' },
  { id: 'biasScoreboard', where: 'server', label: 'Bias scoreboard: same-day direction rows (B0, desk ratings, desk currency view, Max Cole\'s posted sides, surprise rule, 4h EMA20 slope), scored forward (forward record, read-only)',
    cadence: 'every 5 min; issues once per London weekday in fixed windows (base 07:00-09:00, desk to 10:00, Max 16:05-20:00), resolves 21:00 / next 07:00 / +5 days', cost: 'low', lean: true, on: true,
    feeds: '/api/direction-ledger?sameday=1 (&summary=1 interim scores, &date= one day, &dump=1 for scripts/bias-scoreboard/score.mjs). Reads OANDA M1/D, desk_run_elig_<date>, signal_copier_signals (instrument/side/time/style only), econ_surprise_v1, the week calendar. Writes write-once R2 forward/direction_ledger/sameday/. Registered: forge/BIAS_SCOREBOARD_PREREG.md. Off = the record has gaps that are never back-filled.' },
  { id: 'yield2y', where: 'server', label: '2y government yields: the eight currencies\' 2-year yields, daily, from the official free sources (the bias engine\'s policy fallback)',
    cadence: 'every 15 min; fetches at 05:30, 18:30, 21:40 and 23:40 London on weekdays and 23:40 on Sunday (8 small official files: US Treasury par curve with FRED DGS2 as fallback, ECB YC, Bundesbank 2y Bund point, BoE GLC, MoF JGB, SNB rendoeid, BoC Valet, RBA F2), plus on demand when the bias engine finds the store older than 20 h and before the swing book\'s 00:05 issue when the late build was missed', cost: 'low', lean: true, on: true,
    feeds: '/api/yield2y (?refresh=1), the core 2y dataset (/api/core/yield-2y), the swing book\'s 2y yield-gap rule (its stale gate needs the previous session\'s close: the 23:40 build) and the bias engine\'s policy driver when a currency\'s futures input is missing or stale. Writes KV yield2y_daily_v1 with a per-currency source status. Off = no scheduled fetch: the swing book\'s validated vote is then not cast (stale yields); the bias engine still fetches on demand when the store is stale.' },
  { id: 'biasEngine', where: 'server', label: 'Bias engine: the rule-based macro bias for every currency, cross and asset (plans/BIAS_ENGINE_SPEC.md; checklist, not a trade signal)',
    cadence: 'every 5 min; issues once per London weekday between 05:30 and 06:00 (34 OANDA candle pulls, the CBOE VIX files and KV reads, once)', cost: 'low', lean: true, on: true,
    feeds: '/api/bias-engine (?date=, ?market=, ?index=1) and the bias scoreboard forecaster bias-engine (<D>_engine.json). Reads the stores behind /api/cb-expectations (with KV yield2y_daily_v1, the 2y yields, as the policy fallback), /api/macro-scorecard, /api/rate-diff, /api/real-yield, /api/cot-state, CBOE VIX/VIX3M, the FRED cache (HY, TIPS) and OANDA D/H4. Writes write-once KV bias_engine_<date> and bias_engine_index. Off = no stored issue (the route still computes a live read) and the scoreboard record has gaps that are never back-filled.' },
  { id: 'swingBookMidnight', where: 'server', label: 'Swing book, the 00:00 London issue: the multi-asset midnight swing bias (FX, indices, metals, energy) and its forward book (owner 2026-12-06)',
    cadence: 'every 5 min; issues once per London weekday between 00:05 and 00:45 (one history pull: ~55 OANDA D1 pulls, 5 FRED series, the issuer 2y files)', cost: 'low', lean: true, on: true,
    feeds: '/api/core/swing-book (?date=, ?index=1) and /api/core/swing-book/book. Writes write-once KV swing_book_<date>, swing_book_index and the book swing_book_trades_v1. Off = no snapshot that night (a gap, never back-filled).' },
  { id: 'macroOutlookMidnight', where: 'server', label: 'Macro outlook, the 00:10 London issue: the 20-day, 5-day and 1-day outlook per asset (environment, catalysts, direction, positioning, range), built on that night\u2019s swing book (owner 2026-12-07)',
    cadence: 'every 5 min; issues once per London weekday between 00:10 and 00:45, after the swing book (reads the boards already cached: FCI, credit, liquidity, funding, risk flags, the core stores)', cost: 'low', lean: true, on: true,
    feeds: '/api/core/macro-outlook (?date=, ?index=1) and /api/core/macro-outlook/record. Writes write-once KV macro_outlook_<date> and macro_outlook_index. Off = no snapshot that night (a gap, never back-filled).' },
  { id: 'swingBookReview', where: 'server', label: 'Swing book intraday reviews at 06:00, 08:00, 14:30 and 21:00 London: each open trade against live price and the bias (information; the exit stays the tested hold)',
    cadence: 'every 5 min; one review per slot per weekday (one OANDA pricing call for the open trades)', cost: 'low', lean: true, on: true,
    feeds: '/api/core/swing-book/book latestReview. Writes write-once KV swing_book_rev_<date>_<hhmm>. Off = no reviews; the book is unaffected.' },
  { id: 'assetBiasRead', where: 'server', label: 'Asset bias intraday reads at 06:00, 08:00, 14:30 and 21:00 London: every market\u2019s OANDA mid against the midnight bias, watch flags and a shadow re-read (owner 2026-12-20; information, the bias is unchanged)',
    cadence: 'every 5 min; one read per slot per weekday (OANDA pricing for ~45 symbols in batches of 20)', cost: 'low', lean: true, on: true,
    feeds: '/api/core/asset-bias (today\u2019s newest read), /api/core/asset-bias/intraday, /api/core/asset-bias/record, /api/core/bias-call/record (the 08:00 read also keeps the calls the pages show with bid, ask and financing, the 21:00 read the exit quotes). Writes write-once KV asset_bias_rev_<date>_<hhmm> and asset_bias_rev_index. Off = no reads; the bias is unaffected.' },
  { id: 'biasEngineEve', where: 'server', label: 'Bias engine V1, the 22:00 London issue: the same V1 run at 22:00 for the next London weekday, so the day’s bias exists before its 00:00 open (owner 2026-12-04)',
    cadence: 'every 5 min; issues once Sunday to Thursday between 22:00 and 22:30 London (the V1 gather: 34 OANDA candle pulls, the CBOE VIX files and KV reads, once)', cost: 'low', lean: true, on: true,
    feeds: '/api/bias-engine/eve (?date=, ?market=, ?index=1). Writes write-once KV bias_engine_eve_<date> and bias_engine_eve_index. Off = no 22:00 issue that evening (the 05:30 issue is unaffected); never back-filled.' },
  { id: 'biasEngineIntraday', where: 'server', label: 'Bias fast layer: at each hourly slot from 08:00 London, the dollar and US 2-year move since 07:00 mapped onto each market through its hourly betas (js/biasFastCore.js; forge/BIAS_FAST_LAYER_PREREG.md); the forward record, read by nothing in production',
    cadence: 'every 2 min on weekdays; runs once inside each [slot, slot + 30 min) window, slots hourly 08:00-21:00 London; OANDA H1 pulls', cost: 'low', lean: true, on: false,   // OFF since 2026-12-04 with V2. Since 2026-12-05 this service runs the fast layer only (the V2 hourly re-run was deleted). SERVICES_ON=biasEngineIntraday restores it
    note: 'OFF since 2026-12-04 (switched off with V2, which also stopped the fast-layer forward record). Since 2026-12-05 it runs the fast layer only; the V2 hourly re-run code is deleted. SERVICES_ON=biasEngineIntraday restores the fast layer.',
    feeds: '/api/bias-engine-v2/intraday (?date=) field fast (its Desk Terminal panel was removed 2026-12-22; the record is still written). Writes write-once-per-slot KV bias_engine_fast_<date> (400-day TTL). Off = no fast-layer slots, a gap in its forward record.' },
  { id: 'deskBiasProcess', where: 'server', label: 'Desk Bias Process: one rule-based daily bias per market, reviewed by an AI analyst that may accept or override it (plans/DESK_BIAS_PROCESS_SPEC.md; no forward record yet, not a trade signal)',
    cadence: 'every 5 min; issues once per London weekday between 06:00 and 06:30, after the bias engine issue (52 OANDA candle pulls, the week calendar, 13 model calls on task desk-analyst)', cost: 'med', lean: true, on: true,
    feeds: '/api/desk-bias-process (?date=, ?market=, ?live=1 system-only, ?index=1, ?dump=1), /api/desk-bias-process/h2h (the head to head and weekly review, computed on demand, cached 30 min; its Desk Terminal tab was removed 2026-12-22) and the bias scoreboard forecasters process-ai and process-system (<D>_process.json). Reads KV bias_engine_<date>, vol_forecast_<date>, the ForexFactory week and OANDA W/D/H4/H1. Writes write-once KV desk_bias_process_<date> and desk_bias_process_index. Off = no stored issue (the route still gives a live system-only read) and the head-to-head record has gaps that are never back-filled.' },
  { id: 'deskBiasRecheck', where: 'server', label: 'Desk Bias Process intraday rechecks: the morning call re-checked after each tier-1 release, at 08:05, 14:35 and the 21:00 review (plans/DESK_BIAS_PROCESS_SPEC.md; stored beside the morning call, never editing it)',
    cadence: 'every 2 min on weekdays 06:30-21:35 London; each slot once inside [slot, +30 min) (W/D/H4/H1/M5 OANDA pulls for the slot\'s markets, the week calendar, model calls on task desk-analyst only for updates that change a call)', cost: 'med', lean: true, on: true,
    feeds: '/api/desk-bias-process/rechecks (?date=: the schedule, each market\'s current call and timeline; its Desk Terminal tab was removed 2026-12-22) and the head to head (process-ai+rc, process-system+rc). Reads KV desk_bias_process_<date>, bias_engine_<date>, vol_forecast_<date>, the ForexFactory week and OANDA; writes write-once slots into KV desk_bias_process_rc_<date>. Off = no rechecks (the morning call stands all day).' },
  { id: 'tradePlan', where: 'server', label: 'Trade-plan shadow: direction score joined to the vol ladder, forward record (display only, no orders)',
    cadence: 'every 10 min; pre-open direction snapshot 22:15-23:59 London, plan written once after 00:00 London, scored once after 22:00 London', cost: 'low', lean: true, on: true,
    feeds: '/api/trade-plan, trade-plan.html. Reads Global Read / direction ledger, the live ladder in KV, /api/stress-shadow and OANDA M1; writes write-once R2 forward/trade_plan/<date>.json and out/<date>.json. Registered: forge/TRADE_PLAN_SHADOW_PREREG.md. Off = the record has gaps.' },
  { id: 'hedgingPlanOiForward', where: 'server', label: 'Textbook hedging plan (orders on the OI walls) forward record beside the forecast-line plan (forward test, no orders)',
    cadence: 'every 10 min; snapshot once per weekday between 07:00 and 08:00 London (missed if later), scored once after 22:15 London', cost: 'low', lean: true, on: true,
    feeds: '/api/hedging-plan-oi/record (counts only until the judge date), /api/hedging-plan-oi/export (TradingView block). Reads /api/oi-profile/export?json=1 and OANDA M1; writes write-once R2 forward/hedging_plan_oi/<date>.json. Registered: forge/HEDGING_PLAN_OI_PREREG.md. Off = the record has gaps.' },
  { id: 'oiCboeShadow', where: 'server', label: 'OI bot Cboe shadow: Cboe-built zone plan + paper executor for CME and Cboe plans (forward test, no orders)',
    cadence: 'every 5 min (4 OANDA M1 pulls); the Cboe plan rebuilds every 10 min (Cboe chains refetched every 5 min in the US cash session, hourly outside it)', cost: 'low', lean: true, on: false,
    feeds: '/api/oi-bot/cboe-shadow -> the Cboe shadow panel on oi-zones.html. Writes oi_bot_zones_cboe and oi_shadow_v1 only; never oi_store or oi_bot_zones, so the live bot is untouched. Off = the comparison stops recording.',
    note: 'OFF since 2026-12-10 (owner yes): Cboe answers 403 to the server since about 2026-11-20, so every fetch failed. CME options intraday now come from the laptop IBKR capture (/api/fop-intraday). SERVICES_ON=oiCboeShadow restores it.' },
  { id: 'dailySnapshot', where: 'server', label: 'Daily snapshot (one row per day of what the page thought)',
    cadence: 'hourly, overwrites the current UTC day\'s row', cost: 'low', lean: false, on: true,
    feeds: '/api/daily-snapshot -> the day-history strip. Reads KV that other jobs already wrote; it adds no upstream fetches of its own, so off just freezes the history at the last row written.' },
  { id: 'deskWatch', where: 'server', label: 'Desk watch trigger evaluation',
    cadence: 'every 15 min', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-watch → today.html + evidence.html early-warning panel, and the desk_watch_v1 firing log; gauges + register fires → evidence.html?filter=watched (js/claimWatch.js: Crown setups and the desk’s own gauged findings ride this tick)' },
  { id: 'globalRead', where: 'server', label: 'Global Read: the evidence-weighted synthesis of every engine on today.html',
    cadence: 'every 15 min (plus once 2 min after boot); reads ~28 of this server\'s own routes, no upstream fetches', cost: 'low', lean: false, on: true,
    feeds: '/api/global-read -> today.html Global Read panel, currency drawer and pair cards; /api/global-read/record -> the pre-registered forward record (global_read_v1, one row per London session). Off = the panel shows its last read and the record pauses.' },
  { id: 'deskSnapshot', where: 'server', label: 'Desk Terminal time machine: CORE snapshots of the terminal\'s analysis, one FULL snapshot a day (plans/TIME_MACHINE.md)',
    cadence: 'every 5 min (the tick); a CORE point every 5 min while the FX week is open, every 30 min otherwise; hour chunks written to KV about every 20 min; FULL once a London day from 10:00; finished days copied to R2 hourly (once each)', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-snapshots (?from=&to=&fields=&step=), /api/desk-snapshots/full?date=, /index, /status; the data-health rows "Desk time machine". Reads this server\'s own routes over loopback (about 20 cached feeds per CORE point, slow ones every 10-30 min), no upstream fetches, no model calls. Writes KV desk_snap_core_<hour> and desk_snap_full_<date>, R2 archive/desk_core and archive/desk_full. Off = no history from then on; history already stored stays.' },
  { id: 'deskPack', where: 'server', label: 'Desk Pack: one dated snapshot of every feed the analyst pipeline reads (plans/DESK_ANALYST_PIPELINE.md, Phase 0)',
    cadence: 'every 10 min; builds once per London weekday from 06:40 (and on POST /api/desk-pack/build); reads ~100 of this server\'s own routes six at a time, no upstream fetches, no model calls', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-pack (?skill=, ?date=, ?summary=1), /api/desk-pack/index, /api/desk-pack/status. Writes desk_pack_<date> (gzipped) and desk_pack_index. Off = no pack for the day; the later pipeline phases have nothing to read.' },
  { id: 'deskUpdate', where: 'server', label: 'Desk session updates: the London-open (08:05) and New York-open (14:35) re-read of the desk book (plans/DESK_ANALYST_PIPELINE.md, Phase 5)',
    cadence: 'every 5 min on weekdays; each slot once, within 90 minutes of its time, only when a book was written before it: ~41 OANDA M1 fetches, 8 local feed reads, one model call (task desk-head)', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-update (?date=), POST /api/desk-update/run?slot=london|ny|evening (08:05, 14:35, 22:15 London; the evening call is the one the swing track /api/desk-swing-track acts on at midnight). Writes desk_run_update_<date>. Never edits the morning book; scored on its own in the evening (score.updates). Off = no intraday updates; the book stands as written all day.' },
  { id: 'newsWire', where: 'server', label: 'Desk news analyst: the headline wire, tagged and read for the desk (plans/DESK_ANALYST_PIPELINE.md, agent 21, §9z)',
    cadence: 'every 2 min: 14 RSS feeds and 2 Finnhub calls (FINNHUB_KEY), each on its own back-off; at most one model call (task desk-news, DeepSeek by default, up to 20 headlines) only when new tier-1/2 headlines arrive; up to 24 OANDA M1 calls for the +5 / +30 min reaction checks', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-news (?hours, ?tier, ?ccy; ?pack=1 is the Desk Pack feed desk-news), /api/desk-news/record (the reaction record, description not a signal), POST /api/desk-news/run; Telegram (tgMaster.newsBreaking: a tier-1 read, once per headline, max 6 an hour; tgMaster.newsWire mutes it too). Writes desk_news_wire (72 h) and desk_news_record_v1. Off = no headlines; the desk reads its other feeds.' },
  { id: 'deskWeekly', where: 'server', label: 'Desk weekly strategist: the Sunday view for the week ahead (plans/DESK_ANALYST_PIPELINE.md, agent 19, §9x)',
    cadence: 'every 30 min on Sundays from 16:00 London; once per ISO week: one model call (task desk-head) and a Telegram note', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-weekly (also the Desk Pack feed desk-weekly), POST /api/desk-weekly/run; Telegram (tgMaster.deskWeekly). Writes desk_weekly_latest and desk_weekly_<week>. Off = no week view; the daily desk runs without it.' },
  { id: 'chiefOfStaff', where: 'server', label: 'Desk chief of staff: a short Telegram note each morning (after the book and its claims check) and evening (after the score) (plans/DESK_ANALYST_PIPELINE.md, agent 22, §9w)',
    cadence: 'every 10 min on weekdays; each note once a day; a few KV reads, no model call', cost: 'low', lean: false, on: true,
    feeds: 'Telegram (tgMaster.chiefOfStaff); POST /api/desk-cos/send?which=morning|evening. Writes desk_cos_<date>. Off = no notes; everything stays in the Desk Office.' },
  { id: 'tradeWatch', where: 'server', label: 'Desk trade watcher: each card\'s entry zone, first target and invalidation against live prices (plans/DESK_ANALYST_PIPELINE.md, agent 18, §9u)',
    cadence: 'every 2 min on weekdays 07:00-21:00 London: one OANDA pricing call for the live cards; no model call', cost: 'low', lean: false, on: true,
    feeds: '/api/trade-watch; Telegram only when tgMaster.tradeWatch is switched on (off by default since 2026-12-25). Writes desk_trade_watch_<date> on each event. Each event fires once per card per day. Off = no alerts; the book is unchanged.' },
  { id: 'marketLive', where: 'server', label: 'Desk Terminal live layer: every market on the book against live prices, move since the open in u, the day\'s range, lines touched, currency strength (js/marketLive.js)',
    cadence: 'every minute while the FX week is open: one OANDA pricing call; M1 bars since 00:00 London and 20 daily bars for the indices and gold once a day; the position-book store every 20 min; no model call', cost: 'low', lean: false, on: true,
    feeds: '/api/market-live (the terminal polls it every minute); Telegram (tgMaster.liveLayer) nudges; writes market_live_day_<date> once at 21:05 London. Off = the cards show the morning view only.' },
  { id: 'helixLiveLog', where: 'server', label: 'Helix Live day log: what happened in the markets today, how unusual it was for the time of day, and what price did in the hour after (js/helixLiveRecorder.js)',
    cadence: 'every minute while a Helix Live page is on air, every other minute otherwise, while the FX week is open: 14 small OANDA candle calls a pass, 37 Yahoo quotes every 3 to 15 minutes in US hours; no model call', cost: 'low', lean: false, on: true,
    feeds: '/api/core/live-desk (the Helix Live timeline and scorecard). Writes helix_live_day_<date> and helix_live_score_v1 at most every 15 minutes. Off = no timeline, no breaking items and no scorecard; the screens still rotate.' },
  { id: 'fxFairValueLog', where: 'server', label: 'Short-term FX fair value forward record: one row a London weekday of each pair\'s gap to the rates-and-risk fair value (js/fxFairValue.js; description only, Evidence Book fx-short-term-fair-value)',
    cadence: 'every 3 h + once 6 min after boot; writes at most once a London weekday (10 OANDA daily-candle calls and the yield feeds, cached 6 h with /api/fx-fair-value)', cost: 'low', lean: false, on: true,
    feeds: 'KV fx_fair_value_log_v1 → /api/fx-fair-value/log (the forward record a re-test would be judged on). Off = no forward record; the page still draws.' },
  { id: 'speechScores', where: 'server', label: 'Central-bank speech scoring: Fed, ECB, BoE, BoJ, BoC, RBA and SNB speeches read once each on the statement scale, and each bank\'s speaker drift (js/cbSpeeches.js)',
    cadence: 'every 30 min + once 4 min after boot: seven RSS feeds, up to 8 pages read a run, at most 4 model calls a run and SPEECH_MAX_PER_DAY (12) a day', cost: 'low', lean: false, on: true,
    feeds: 'KV cb_speech_log_v1 → /api/cb-speeches, /api/speech-drift → the rates_cb analyst (Desk Pack), the terminal\'s speakers and Speech drift panels, desk alerts (drift). Off = no new speeches are read; the log stays.' },
  { id: 'surpriseReader', where: 'server', label: 'Live surprise reader: a high-impact print\'s surprise (actual - consensus, z against its history) and the release playbook, on Telegram within a minute (js/surpriseReader.js)',
    cadence: 'every 60 s; a no-op unless a high-impact release is within 2 min before to 30 min after its time, then Nasdaq actuals at most every 40 s', cost: 'low', lean: false, on: true,
    feeds: 'Telegram (tgMaster.surpriseReader), KV release_surprise_log_v1 → /api/release-surprises → the terminal\'s Calendar tab. Off = no live surprise messages; the 30-minute release scorecard is separate and unchanged.' },
  { id: 'publishedCheck', where: 'server', label: 'Published check: reads the newest Letter as its reader sees it, holds every route serving the VIX, credit and US yields against the core, and notices a missing issue (js/jarvis/publishedCheck.js)',
    cadence: 'every 10 min: this server\'s own stored answers; no model call', cost: 'low', lean: false, on: true,
    feeds: 'Telegram (tgMaster.helixChecks, the mute), KV published_check_v1 → /api/published-check. Off = no check after publishing; the checks before publishing are separate.' },
  { id: 'deskAlerts', where: 'server', label: 'Desk alerts: world stress, options skew, fair value, carry/vol, leading indicators and speaker drift; one Telegram line per state change (js/deskAlerts.js)',
    cadence: 'every DESK_ALERTS_EVERY_MIN (15 min): reads six of this server\'s own boards; no model call', cost: 'low', lean: false, on: true,
    feeds: 'Telegram (tgMaster.deskAlerts, the mute), KV desk_alerts_v1 → /api/desk-alerts → the terminal\'s Overview. Off = no checks and no messages; the stored state waits, so turning it back on does not resend.' },
  { id: 'qlikeAlerts', where: 'server', label: 'QLIKE level alerts: price reached a QLIKE per-line p75/p90 level on the CFD board, once per level per session (js/qlikeLevelAlerts.js, js/qlikeAlertRoutes.js)',
    cadence: 'every 60 s while the FX week is open and the session runs (00:00-22:00 London): one OANDA pricing call for 17 markets, one M1 candle per market per session for the open; the board is the stored QLIKE board, no model call', cost: 'low', lean: false, on: true,
    feeds: 'Telegram (tgMaster.qlikeLevels, quiet 22:00-07:00 London, at most 20 a day), KV qlike_alerts_v1 → /api/qlike-alerts → the terminal Alerts panel and the Helix alert inbox. Off = no checks and no notes; the log stays.' },
  { id: 'volLineEngine', where: 'server', label: 'Vol line engine: the chance of a big move in the next hour at every touch of the QLIKE CFD lines, GOLD / EURUSD / GBPUSD / NQ (frozen research engine BE1; js/volLineEngine.js, js/volLineEngineRoutes.js)',
    cadence: 'every 60 s while the FX week is open: new M1 bars for 4 markets (OANDA), the stored QLIKE board, the Vol Forecast sigma, the week calendar; the time-of-day profile builds a few sessions per tick until it holds 252', cost: 'low', lean: false, on: true,
    feeds: 'R2 vol-line-engine/ (profile, shares, one log per session) → /api/vol-line-engine → vol-line-odds.html live panel and the forward scorer (be1_forward.py). No Telegram. Off = no new touches logged; the logs stay.' },
  { id: 'multiverse', where: 'server', label: 'The Multiverse forward record: at 07:00, 12:00 and 15:00 London stores each market\'s cloud of the rest of the day (and the clock\'s), and after 22:00 scores them on what happened (js/multiverseRoutes.js, plans/MULTIVERSE_ENGINE.md)',
    cadence: 'every 5 min, a no-op except in the 30 minutes after each checkpoint and once after 22:10 London; one desk-bars call (15-minute bars, shared cache) per market with a library; nothing at all until the laptop uploads a library', cost: 'low', lean: false, on: true,
    feeds: 'R2 multiverse/snap/<date>/ and multiverse/score/ → /api/multiverse/score → multiverse.html record strip; prereg Q5. Off = no new snapshots or scores; /api/multiverse/cloud still answers on request.' },
  { id: 'eventOdds', where: 'server', label: 'Prediction-market odds per release: what Kalshi priced for CPI, payrolls, claims, GDP and the Fed, ECB, BoC, SNB and RBNZ decisions; how surprising each print was by those odds (js/eventOdds.js, js/eventOddsRoutes.js)',
    cadence: 'every 10 min: one market list per mapped series in this week\'s calendar (Kalshi public API, free, ~8 calls a second at most); once per release, the minute candles of the 15 minutes before it', cost: 'low', lean: false, on: true,
    feeds: 'R2 event-odds/<event>.json (the odds frozen just before each print) → /api/event-odds → the desk session update, the release specials and flash podcast, the calendar. Context only, never a direction. Off = no new odds; stored ones stay.' },
  { id: 'politicalOdds', where: 'server', label: 'Political-risk prices: what a crowd pays on the French and German elections, the UK and Japanese leadership, the next Fed chair and a US shutdown, with the 1-day, 1-week and 1-month change in each (js/polymarket.js, js/polymarketRoutes.js)',
    cadence: 'every 15 min: one event lookup per watch-list topic (Polymarket public API, free, no key, one request at a time); the daily probability series per topic pulled and snapshotted once a day', cost: 'low', lean: false, on: true,
    feeds: 'R2 political-odds/<topic>.json (one probability per UTC day, for later study) → /api/political-odds → the odds page. Context only, never a direction, and untested as a predictor of any FX move. Off = no new prices; stored series stay.' },
  { id: 'deskAlertRules', where: 'server', label: 'Desk alert rules: the alerts you set yourself (range used, Fed path move, data gone stale, a level touched, a weekend gap closed); one Telegram note per episode (js/deskAlertRules.js)',
    cadence: 'every 2 min, and only when at least one rule is active and Telegram is on: reads this server\'s own live-layer, fed-path and (for level alerts, market open) replay/day routes; no model call; at most 12 notes a day', cost: 'low', lean: false, on: true,
    feeds: 'Telegram (tgMaster.deskAlertRules, the mute); KV desk_alert_rules_v1 → /api/desk-alert-rules → the terminal\'s alert bell (preview). Off = no checks and no notes; the rules wait.' },
  { id: 'releaseReactions', where: 'server', label: 'Release reactions: each high-impact print the surprise reader logged, its actual move at +30 min and +4 h against what history expects for a surprise of that size (priced in / in line / under / over / opposite) (js/releaseReaction.js)',
    cadence: 'every 2 min; a no-op unless a logged release is due its +30 min or +4 h measurement, then one OANDA M1 call per market (about 9)', cost: 'low', lean: false, on: true,
    feeds: 'KV release_reaction_log_v1 → /api/release-reactions (the events_news analyst\'s Desk Pack feed) → the terminal\'s Calendar tab; the +30 min follow-up on Telegram under tgMaster.surpriseReader. Off = no new measurements; the study backfill is still served.' },
  { id: 'chainStats', where: 'server', label: 'Chain transmission statistics: per link, rolling correlation of daily changes, lead/lag, divergence z and trend (js/chainStats.js). Context, not a signal',
    cadence: 'checked hourly, built once per London day (+ once 9 min after boot): the drill bundle in memory plus ~8 FRED CSV reads', cost: 'low', lean: false, on: true,
    feeds: 'KV chain_stats_v1 → /api/chain-stats → the terminal\'s Chain tab and the desk alerts (divergences only). Never in the Desk Pack. Off = the stats are built on first request instead.' },
  { id: 'deskTheory', where: 'server', label: 'Desk theory desk: weekly testable theories from the Evidence Book, the register, the notes and the scored record (plans/DESK_ANALYST_PIPELINE.md, Phase 9, §9t)',
    cadence: 'every 30 min on Saturdays from 09:00 London; once per ISO week: one model call (task desk-head)', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-theory, POST /api/desk-theory/run. Writes desk_theory_latest. Proposals only: nothing is run or banked. Off = no weekly proposals (research ops at /api/research-ops needs no service).' },
  { id: 'allocationCommittee', where: 'server', label: 'Desk allocation committee: weekly per-bot keep / cut / pause / raise / promote-filter from the fleet, live-vs-backtest and forward shadows (plans/DESK_ANALYST_PIPELINE.md, §9ae)',
    cadence: 'every 30 min on Sundays from 17:00 London; once per ISO week: one model call (task desk-head)', cost: 'low', lean: false, on: true,
    feeds: '/api/allocation, POST /api/allocation/run; Telegram (tgMaster.allocation). Writes allocation_latest. Advice only: no bot is changed. Off = no weekly review; run it on demand.' },
  { id: 'helixChecksReview', where: 'server', label: 'Programme checks review: the week of podcast and morning-story checks (context rules, claims check, listener) graded red / amber / green (js/jarvis/helixChecksReview.js; owner 2026-12-19)',
    cadence: 'every 30 min on Sundays from 19:30 London; once a week; R2 reads and KV reads only, no model call', cost: 'low', lean: false, on: true,
    feeds: '/api/helix/checks/review (?days=, ?format=md; owner only), POST /api/helix/checks/review/run; Telegram (tgMaster.helixChecks). Writes helix/checks/review/<date>.json and helix_checks_review_last. Off = no weekly review; a RED programme still alerts.' },
  { id: 'researchPod', where: 'server', label: 'Research pod: three researchers (quant, macro, flow) propose new systems from the catalogue gaps, the data inventory, the Evidence Book and a fresh read of the web (plans/DESK_ANALYST_PIPELINE.md, Phases 23-25, §9ab)',
    cadence: 'every 30 min on Sundays from 09:00 London; once per ISO week: three model calls (task desk-head) and ~8 web feed reads', cost: 'low', lean: false, on: true,
    feeds: '/api/research-pod, POST /api/research-pod/run (the owner can also ask a question), /feedback, /card. Writes research_pod_*. Proposals and designs only: nothing is run or banked. Off = no weekly session; the owner can still run one.' },
  { id: 'deskScore', where: 'server', label: 'Desk Score: each day\'s desk book scored against 08:00-21:00 London, then the end-of-day reflection and the evening edition (plans/DESK_ANALYST_PIPELINE.md, Phase 4, §9l; forge/DESK_ANALYST_PIPELINE_PREREG.md)',
    cadence: 'every 10 min; once per London weekday after 21:10 when a desk run exists for the day: ~41 OANDA M1 fetches, then two model calls: the reflection (task desk-analyst) and the evening edition (task desk-head)', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-score (?date=), /api/desk-score/record, /api/desk-memory, POST /api/desk-score/run?date=. Writes desk_run_score_<date>, desk_run_score_index, desk_run_reflect_<date>, the analyst scorecard (desk_run_analyst_<date>, analyst_scorecard_v1; /api/analyst-scorecard), and keeps the first eligible run of each day in desk_run_elig_<date>. Off = the pre-registered test stops counting and the desk has no memory.' },
  { id: 'analystScorecardFeedback', where: 'server', label: 'Analyst scorecard feedback: the Global Manager, the Currency Manager and the Head read each analyst\'s running hit rate, calibration and shrunk weight before ruling (js/analystScorecard.js; forge/DESK_ANALYST_PIPELINE_PREREG.md amendment A10)',
    cadence: 'read once per desk run (full mode), no schedule of its own; no extra model call', cost: 'low', lean: false, on: false,
    feeds: 'the global_manager, currency_manager and head_of_desk prompts (section "Analyst track record (scorecard)"); each run records it in run.trackRecord. The scorecard itself is always measured (after the evening score) and served at /api/analyst-scorecard either way.',
    note: 'OFF since 2026-11-04 (new, off from the start): it changes what the rulings read, so the book\'s behaviour, while the pre-registered test is running (prereg §7: the pipeline is not tuned to the running score). SVC_ANALYST_SCORECARD_FEEDBACK=1 turns it on; turning it on is logged as a prereg amendment before the next scored day, and the desk is then scored as operated, read by run.trackRecord. Owner turned it on from the 2026-11-05 run (prereg A12): the code default stays OFF, the server sets SVC_ANALYST_SCORECARD_FEEDBACK=1.' },
  { id: 'deskRun', where: 'server', label: 'Desk Run: the analyst skills + Head of Desk book from the Desk Pack (plans/DESK_ANALYST_PIPELINE.md, Phase 1)',
    cadence: 'every 10 min; runs once per London weekday from 06:55 when on; ~32 paid model calls per full run, ~12 for ?mode=quick (tasks desk-analyst, desk-head)', cost: 'med', lean: false, on: false,
    feeds: '/api/desk-run (?date=, ?summary=1), /api/desk-run/index, /api/desk-run/status, desk-run.html. Off by default (2026-11-03): each run spends model tokens, so it runs on demand (POST /api/desk-run) until the owner sets SVC_DESKRUN=1. Writes desk_run_<date> and desk_run_index.',
    note: 'OFF since 2026-11-03 (new, off from the start): each run is ~12 paid model calls (analysts on the desk-analyst task, the Head on desk-head). Off = no automatic morning run; POST /api/desk-run still runs it on demand.' },
  { id: 'ratesRegime', where: 'server', label: 'Rates vs Nasdaq regime (same-bar link, move attribution, rate-shock alerts)',
    cadence: 'every 15 min (2 OANDA M15 pulls, 45 days)', cost: 'low', lean: false, on: true,
    feeds: '/api/rates-regime → rates.html "Who is driving Nasdaq" card, Telegram (tgMaster.ratesRegime), rates_regime_v1 daily history' },
  { id: 'jarvisWatch', where: 'server', label: 'Jarvis watcher: the macro chain judged on the server, Telegram when a link breaks or heals, a market goes past 2x its noise or memory crosses the limit (description, not a trade)',
    cadence: 'every 2 min (daily inputs re-read every 30 min through the cached routes; chain-live every 2 min); at most 12 alerts per London day, same event once per 6 h', cost: 'low', lean: false, on: true,
    feeds: '/api/jarvis/watch (owner-only), Telegram (tgMaster.jarvis), jarvis_watch_v1 (last snapshot + alert log)' },
  { id: 'jarvisMorning', where: 'server', label: 'Jarvis "While you slept" digest: chain 1-day summary, biggest moves against noise, overnight alerts, high-impact releases today (template text, no model call)',
    cadence: 'checked every 5 min, sent once per London weekday from 06:30', cost: 'low', lean: false, on: true,
    feeds: '/api/jarvis/morning (owner-only), Telegram (tgMaster.jarvis)' },
  { id: 'helixScore', where: 'server', label: 'Helix self-scoring and FACT CHECK: each claim the broadcast tagged (big move, quiet start, range used, moving as one, release vs forecast, release reaction) checked against the close, and each number it speaks held against an independent second source (description calibration, no P&L)',
    cadence: 'checked every 10 min, scores the London day once from 22:10 (one live-session read, plus /api/events and a few 15-minute bar reads on release days); the pre-air fact check every 30 min from 06:00 to 22:00 London (7 own routes, 13 Yahoo daily reads cached 30 min, the Cboe VIX file cached 3 h)', cost: 'low', lean: false, on: true,
    feeds: '/api/helix/scores, /api/helix/scorecard, /api/helix/diary, /api/helix/factcheck, /api/helix/factcheck/pre, /api/helix/calibration (owner-only) → the Helix DIARY panel and the broadcast/podcast; R2 helix/scores/<date>.json, helix/scores/_summary.json, helix/factcheck/<date>.json, helix/factcheck/_summary.json, helix/factcheck/_pre.json' },
  { id: 'spreadEpisodes', where: 'server', label: 'Spread-turn episodes (SOFR−Euribor vs NAS100, US 2Y/10Y vs EURUSD): live zig-zag turns + forward record',
    cadence: 'every 15 min (NAS100 M15 tail, EURUSD D every 6 h, legs from the cog-chart files + laptop push)', cost: 'low', lean: false, on: true,
    feeds: '/api/spread-episodes{,/live,/results,/history} → spread-episodes.html; spread_episodes_v1 forward record; Telegram (tgMaster.spreadEpisodes)' },
  { id: 'dailyOpenFib', where: 'server', label: 'Daily-open fib tracker (the video setup: fib from the opening wick, the open price, the swing the impulse started from (may be before the open) or the high/low within 1 h either side of the open, to the impulse, limit at the 1, stop 1.2, target 0): every night, 20 instruments, bid/ask M1, forward record',
    cadence: 'every 5 min (per instrument 2 OANDA M1 BA pulls for the live session (session + 6 h before the open) + up to 24 backfill sessions, 8 weeks back; D candles once per session for the ADR)', cost: 'low', lean: false, on: true,
    feeds: '/api/daily-open-fib{,/chart,/tick} → daily-open-fib.html; daily_open_fib_v1 forward record. Backtest verdict NULL: context, not a signal' },
  { id: 'bankCredit', where: 'server', label: 'BIS cross-border bank credit (Locational Banking Statistics): credit regime, non-bank and yen-funding legs',
    cadence: 'every 12 h (4 BIS SDMX requests; the data changes once a quarter)', cost: 'low', lean: false, on: true,
    feeds: '/api/bank-credit → bank-credit.html, today.html money-chain strip; bank_credit_v1 (first-seen release dates); Telegram (tgMaster.bankCredit)' },
  { id: 'deskAnchor', where: 'server', label: 'Desk-anchor snapshot: the factor scorecard and the core fundamental pillars per currency, stored once each weekday morning for the anchor head to head (forge/DESK_ANCHOR_COMPOSITE_PREREG.md)',
    cadence: 'checks every 5 min; stores once per London weekday between 06:00 and 06:30', cost: 'low', lean: false, on: true,
    feeds: '/api/desk-anchor (?date=, else the index). Writes write-once KV desk_anchor_<date> and desk_anchor_index. Feeds no desk call. Off = gaps in the anchor record that are never back-filled.' },
  { id: 'ccyLondonSnap', where: 'server', label: 'Core currency strength at 21:00 London: the London-open and since-midnight windows, stored once each weekday for the evening issue (plans/CORE_BRAIN_ARCHITECTURE.md)',
    cadence: 'checks every 5 min; stores once per London weekday between 21:00 and 21:30', cost: 'low', lean: false, on: true,
    feeds: '/api/core/ccy-strength/london (?date=, else the index); the evening issue writer line. Writes write-once KV core_ccy_london_<date> and core_ccy_london_index. Off = gaps never back-filled; the evening issue says the snapshot was not stored.' },
  { id: 'coreRiskR', where: 'server', label: "Core risk score R: the core's own R (same series and riskScore as the bias engine), stored once each weekday at 05:30 London beside the bias engine's, to prove them equal before readers move (step 1 of retiring Bias V1)",
    cadence: 'checks every 5 min; stores once per London weekday between 05:30 and 06:00 (CBOE VIX/VIX3M, FRED cache HY, OANDA SPX500 daily)', cost: 'low', lean: false, on: true,
    feeds: '/api/core/risk-state/r (?date=, ?compare=1, ?recompute=, else the index). Writes write-once KV core_risk_r_<date> and core_risk_r_index. Feeds no reader yet. Off = gaps in the comparison, never back-filled.' },
  { id: 'ratesReadSnap', where: 'server', label: 'Rates read daily snapshot: the priced central-bank path per bank (next meeting and 12 months) saved once it changes, one row a London day, so the Overview can say how pricing moved since the previous close',
    cadence: 'checks every 30 min + once 2.5 min after boot; writes only when the cb-pricing core store changed (in process, nothing fetched)', cost: 'low', lean: false, on: true,
    feeds: '/api/core/rates-read (pricing.moved per bank, the ranked "what moved in rates" list) -> the Overview and Macro "Rates overnight" panel, the Ask agent. Writes KV core_rates_read_snaps_v1 (400 days). Off = no new days: the repricing reads null with the reason, and the missed days are never back-filled.' },
  { id: 'technicalEngines', where: 'server', label: 'Technical engines feed: one pull of new 1-minute bars per market, handed to every technical engine (swing structure first; js/core/technical.js, plans/TECHNICAL_ENGINE_PLAN.md)',
    cadence: 'every 5 min while the FX week is open, from 4 min after boot; 34 small OANDA pulls; the book is saved to R2 every 30 min', cost: 'low', lean: false, on: true,
    feeds: '/api/core/technical and /api/core/technical/<engine> (shadow: no page or bot reads them yet). Off = the reads go stale and say so; on again it catches up from the last bar.' },
  { id: 'coreState', where: 'server', label: 'State engines daily save: each state engine (risk appetite first; plans/STATE_ENGINES_SPEC.md) saved once each weekday evening, the only history of the state as known that day',
    cadence: 'checks every 5 min; stores once per London weekday between 22:30 and 23:30 (in process: the core risk state)', cost: 'low', lean: false, on: true,
    feeds: '/api/core/state-risk?date= and /api/core/state-risk/history. Writes write-once KV core_state_<engine>_<date> and core_state_<engine>_index. Off = that day is missing for good (never back-dated); "changed" on the live answer reads from these days.' },
  { id: 'coreEngineSweep', where: 'server', label: 'Core brain engine sweep: asks every wrapped engine once (one at a time) so its quality shows even when no page opened it',
    cadence: 'every 6 h + 25 min after boot; one engine at a time, 3 s apart, reads only', cost: 'low', lean: false, on: true,
    feeds: '/api/core/quality (engines, engineHistory) and the Core Brain page. Writes KV core_engine_quality_v1 (a day summary per engine, 30 days). Off = only engines a page asked for are listed.' },
  { id: 'coreTap', where: 'server', label: 'Core brain tap: the quant check on every answer the 46 wrapped engines serve (js/core/engines.js); the answer itself is never changed',
    cadence: 'on every request to a wrapped engine route (a few ms)', cost: 'low', lean: false, on: true,
    feeds: '/api/core/quality (engines) and the Core Brain page. Off = the engine routes answer exactly as before with no check recorded; nothing else changes.' },
  { id: 'marketStatsForward', where: 'server', label: 'Market stats forward record: after 22:30 London each weekday, the prior-day break rules (NQ, US2000, DE30) scored on the day\'s OANDA M1 bars into R2 market-stats/forward_v1.json (prereg market-stats-pd-break-forward); then every market\'s live odds replayed at each half hour against what followed, into R2 market-stats/calibration_v1.json (prereg market-stats-live-odds-calibration)',
    cadence: 'checks every 30 min; records once a weekday after 22:30 London (3 OANDA M1 pulls + the shared desk-bars cache)', cost: 'low', lean: false, on: true,
    feeds: '/api/core/market-stats/forward and /calibration (each record and its standing against its prereg), the research board cards' },
  { id: 'coreCompare', where: 'server', label: 'Core brain shadow check: every core dataset against the old ways that compute the same numbers (plans/CORE_BRAIN_ARCHITECTURE.md)',
    cadence: 'every 6 h, one dataset at a time (+ one run 20 min after boot unless the last was under 5 h ago); reads the existing routes through localhost', cost: 'low', lean: false, on: true,
    feeds: '/api/core/compare/* -> core-brain.html; core_compare_log_<dataset> (one summary per London day, 90 days). Feeds no desk call, product or page outside core-brain.html. Off = the migration log stops filling.' },
  { id: 'feedWatch', where: 'server', label: 'Feed watcher: a feed that is behind is fetched again sooner than its own timer, and its line on the data status list says so (js/feedWatch.js)',
    cadence: 'every 20 min; a feed that stays behind is asked again after 30 min, then 1, 3 and 6 hours', cost: 'low', lean: false, on: true,
    feeds: '/api/data-health -> the data status list. Runs the free jobs that already exist (Bank of England curve, FRED rates, oil margins, foreign yields). Off = each feed waits for its own timer.' },
  { id: 'boePath', where: 'server', label: 'Bank of England priced Bank Rate path (OIS curve, official rate, MPC dates)',
    cadence: 'every 3 h, conditional: a 304 with no body until the Bank publishes the next file (about 300 KB once a business day); the first run also reads 1.4 MB of the archive by byte range', cost: 'low', lean: false, on: true,
    feeds: '/api/cb-path/boe -> the Macro > Rates & curve BoE card; boe_ois_path_v1 and boe_ois_hist_v1 (our own daily copies, which build the 1-week and 1-month ticks). Off = the card freezes at the last curve and its age chip turns amber then red.' },
  { id: 'fundingRead', where: 'server', label: 'Funding & leverage read: Fed swap lines, SOFR−IORB, repo size, RRP, reserves, CFTC leveraged-fund Treasury futures (basis trade), foreign banks and foreign-official Treasuries',
    cadence: 'every 6 h (8 FRED series + 8 CFTC TFF calls)', cost: 'low', lean: false, on: true,
    feeds: '/api/funding-read → today.html Market read funding block, bank-credit.html, morning brief, Desk Watch, Global Read credit context; funding_read_v1 daily record' },
  { id: 'morningBrief', where: 'server', label: 'Auto morning brief',
    cadence: '20 min clock, fires once/day at the configured London hour', cost: 'low', lean: false, on: true,
    feeds: 'The scheduled Telegram morning brief + per-pair briefs (brief-config.html). A run calls the Anthropic API — ANT_KEY spend, not just CPU. No-op until something is enabled in the brief config.' },
  { id: 'eventGate', where: 'server', label: 'Event-blackout windows (ForexFactory/Finnhub)',
    cadence: 'hourly', cost: 'low', lean: true, on: true,
    feeds: 'KV event_windows_v1 — the risk control that keeps the volatility bot off fade limits through NFP/CPI/FOMC. Leave on while any bot trades.' },
  { id: 'financing', where: 'server', label: 'Financing/swap-rate daily snapshot',
    cadence: '6h poll, captures once per day', cost: 'low', lean: false, on: true,
    feeds: 'carry pages / financing history KV' },
  { id: 'creditFlip', where: 'server', label: 'Credit regime-flip alert check',
    cadence: 'every 30 min', cost: 'low', lean: false, on: true,
    feeds: 'Telegram credit-flip alert (self-described "not yet OOS-validated")' },

  // ── Reporting / history recorders ────────────────────────────────────────
  { id: 'bookHistory', where: 'server', label: 'Book-history snapshot recorder',
    cadence: 'every 10 min', cost: 'med', lean: false, on: true,
    feeds: 'multi-factor-book / forecast-book-report history series' },
  { id: 'scorecardHistory', where: 'server', label: 'Macro scorecard history',
    cadence: 'every 2h', cost: 'low', lean: false, on: true, feeds: 'macro-scorecard.html history strip' },
  { id: 'scoreLedger', where: 'server', label: 'Forecast ledger scoring',
    cadence: 'every 6h', cost: 'low', lean: false, on: true, feeds: 'forecast-accuracy / honest-policy ledger' },
  { id: 'tradeLogs', where: 'server', label: 'Paper trade-log accumulators (range-line, OI, confluence)',
    cadence: '3 jobs, each every 10 min', cost: 'low', lean: false, on: true,
    feeds: 'bot-audit.html / performance.html trade history for the paper bots',
    note: 'Off ⇒ those bots keep trading but their closed trades stop being recorded. Losing the record is not recoverable after the fact.' },

  // ── Research / shadow systems ────────────────────────────────────────────
  { id: 'sessionResearchLive', where: 'server', label: 'SessionResearch live refit',
    cadence: 'hourly, 26 python spawns per tick + export', cost: 'high', lean: false, on: false,
    feeds: '/api/session-research/summary → today.html panel',
    note: 'OFF since 2026-12-05 (owner): it reads VolRangeForecaster/data/m1/*.parquet, which is gitignored and not on the Railway disk, so every spawn failed with FileNotFoundError after loading pandas. The today.html chip reads the stored dashboard_summary.json and is unaffected. SVC_SESSION_RESEARCH_LIVE=1 turns it back on.' },
  { id: 'sessionResearchFull', where: 'server', label: 'SessionResearch full study (all nulls)',
    cadence: 'daily, 26 × run_study + predict + report', cost: 'high', lean: false, on: false,
    feeds: 'the same today.html panel, plus the per-pair report HTML',
    note: 'The heaviest single scheduled job in the service: each run_study is allowed up to 10 minutes of CPU and there are 26 of them. The 10-year findings underneath do not move day to day — this is the strongest candidate for a weekly (or manual) cadence rather than daily. OFF since 2026-12-06 (owner): it reads VolRangeForecaster/data/m1/*.parquet, which is gitignored and not on the Railway disk, so all 26 run_study calls failed with FileNotFoundError every day. The stored summary still serves the today.html chip. SVC_SESSION_RESEARCH_FULL=1 turns it back on.' },
  { id: 'nasdaqMacroLead', where: 'server', label: 'Nasdaq macro-lead study',
    cadence: 'every 4h (NASDAQ_MACRO_LEAD_INTERVAL_SECONDS)', cost: 'med', lean: false, on: true,
    feeds: 'nasdaq-macro-lead.html — self-described RESEARCH TOOL, NOT A TRADING BOT' },
  { id: 'regimeStudy', where: 'server', label: 'Macro-regime FX study rebuild',
    cadence: 'daily', cost: 'med', lean: false, on: true,
    feeds: '/api/macro-regime-fx — the code itself calls this "a cheap keep-warm rather than a schedule anything depends on"' },
  { id: 'corrHistory', where: 'server', label: 'Correlation history build',
    cadence: 'every 6h, ~3 min per build (5y H4 for all pairs)', cost: 'high', lean: false, on: true,
    feeds: 'correlations.html, the terminal Correlations & hedges tab, beta estimates — betaEstimates needs this file to exist' },
  { id: 'goldModelStore', where: 'server', label: 'Gold macro reading (ai_goldmodel)',
    cadence: 'hourly', cost: 'low', lean: true, on: true,
    feeds: 'the gold bots\' macro gate (Gold, GoldV2, ConfluenceBot; all off today). js/gold-model.js on the core FRED dashboard; the old front page used to write it' },
  { id: 'betaEstimates', where: 'server', label: 'Beta estimation',
    cadence: 'every 2h', cost: 'med', lean: false, on: true,
    feeds: 'diversification / hedge sizing; appends to bot/data/beta_history.jsonl (unrotated — see INFRASTRUCTURE_COST_ANALYSIS §4)' },
  // hedgeSignals / hedgeSignalsV2 (the hedge-signal scanners) were removed on 2026-11-06 when the signals were retired.
  { id: 'cogShadow', where: 'server', label: 'COG replication shadow run',
    cadence: '3 gates/weekday (60s clock)', cost: 'low', lean: false, on: true,
    feeds: 'Telegram shadow calls — explicitly "Shadow only - no orders placed"' },
  // NAME IS A MISNOMER, kept because SVC_MVE_LOG may already be set in Railway:
  // `VM` here is VuManChu, NOT the Market Valuation Engine (`js/mve/*`, which has
  // no background job at all and is computed per request). Mis-reading this cost
  // the owner a wrong recommendation on 2026-09-19 — the id stays, the label does
  // not lie.
  { id: 'mveLog', where: 'server', label: 'VuManChu forward-validation logger (NOT the MVE)',
    cadence: 'every VM_LOG_MIN (15 min default)', legacyEnv: ['VM_LOG_ENABLED'], cost: 'high', lean: false, on: true,
    feeds: '/api/vumanchu/log + /api/vumanchu/health → forecast-reversion.html. js/vumanchuLogger.js calls itself "the only out-of-sample evidence this work will ever have": vumanchuLab/FINDINGS.md was all measured in-sample, so this records what the state table predicts BEFORE the fact and resolves it against what price did.',
    note: 'MEASURED 2026-09-19: 381s per cycle, 41% of the service\'s busy time — the #2 job, not the "med" this row used to claim. '
        + 'Per cycle it pulls 1,400 M1 bars per table instrument from OANDA (55s bar cache, so a 15-min cycle always misses) and computes VuManChu state across 3 timeframes. '
        + 'Switching it off stops an out-of-sample record that cannot be reconstructed afterwards; raising VM_LOG_MIN thins the sample (horizon is 60 min, so 15 min = 4 samples/hour/instrument). '
        + 'Cheaper per run is the better lever than either.' },
  { id: 'mveHeartbeat', where: 'server', label: 'VuManChu log daily Telegram heartbeat (NOT the MVE)',
    cadence: '60s clock, fires once/day', legacyEnv: ['VM_HEARTBEAT'], cost: 'low', lean: false, on: true,
    feeds: 'Telegram heartbeat reporting how the VuManChu forward log is scoring vs its noise band. Same VM=VuManChu misnomer as mveLog above.' },
  { id: 'mveBookForward', where: 'server', label: 'MVE book-layer forward paper tracker (factor-neutral spread sleeves)',
    cadence: 'daily 07:15 London', cost: 'med', lean: false, on: true,
    feeds: '/api/mve-book/forward → mve.html 📒 panel. The only out-of-sample record of the factor-neutral combined 2Y+10Y spread book (MD files/MVE_BOOK_FORWARD_TRACKER.md). Append-only R2 log (mve/book-forward/*).',
    note: 'One tick ≈ 1 min: loads M1 for the 7 USD majors plus the 2Y/10Y sleeves (FRED) and appends yesterday\'s close. Needs FRED_KEY. Switching it off leaves a gap in a forward record that cannot be reconstructed afterwards (days are held through, not back-filled). Paper only — places no orders.' },
  { id: 'residualFx8Forward', where: 'server', label: 'FX8 residual book forward paper record (frozen prereg)',
    cadence: 'daily 22:40 London (+23:40 retry, boot catch-up when a day old)', cost: 'low', lean: false, on: true,
    feeds: '/api/residual-fx8-forward → residual-fx8-forward.html. The only out-of-sample test of the FX8 residual book (forge/RESIDUAL_FX8_FORWARD_PREREG.md). Runs scripts/residual-fx8-forward/record.py; its files live in KV (residual_fx8_forward_*).',
    note: 'About 20 s a night: one OANDA D-candle fetch for 7 pairs plus the financing rates. Needs OANDA_KEY and OANDA_ACCOUNT_ID. Switching it off loses the nightly financing rates, which cannot be fetched later (missed nights are caught up from candles, flagged). Paper only — places no orders.' },
  { id: 'coneForward', where: 'server', label: 'Analog-cone forward record',
    cadence: 'every 30 min', legacyEnv: ['CONE_FWD_AUTO'], cost: 'low', lean: false, on: true,
    feeds: 'analog cone forward-track stats' },
  { id: 'surpriseStore', where: 'server', label: 'Economic-surprise store refresh',
    cadence: 'hourly', cost: 'low', lean: false, on: true, feeds: 'surprise index pages, TDE macro context' },
  { id: 'forecastScorecard', where: 'server', label: 'Forecast scorecard (forward record of the new forecast lines)',
    cadence: 'every 30 min', cost: 'low', lean: false, on: true,
    feeds: '/api/forecast-scorecard → the Track record card on live-range.html. Plain vs IV-adjusted daily, sqrt-h vs reverting weekly, Live Range bands, each scored on the London 00-22 session.',
    note: 'A morning snapshot of the IV-adjusted ladder (that export is otherwise computed on request), then one OANDA H1 fetch per instrument after each session closes. Switching it off leaves gaps in a forward record that cannot be back-filled for the IV-adjusted arm.' },
  { id: 'forecastAudit', where: 'server', label: 'Forecast auditor (calibration and drift of the forecast lines)',
    cadence: 'every 30 min (works only after a new scored session)', cost: 'low', lean: false, on: true,
    feeds: '/api/forecast-audit{,/history,/backtest} → the Forecast auditor card on the terminal\'s and the Desk Office\'s Research tabs. Reads the scorecard\'s rows (forecast_scorecard_v1); writes forecast_audit_v1. Telegram drift messages only after opting in on the card (tgMaster.forecastDrift mutes them).',
    note: 'One OANDA daily fetch per instrument when a new session needs its regime tag. Monitoring only: it never changes a forecast. Off = the card shows the last audit; the backtest button still works.' },
  { id: 'signalJournal', where: 'server', label: 'Signal Journal (line-touch odds + yield-spread alerts, forward-scored)',
    cadence: 'every 5 min', cost: 'low', lean: false, on: true,
    feeds: '/api/signal-journal -> the Journal panel on daily-plan.html; Telegram: yield-spread entries/exits, hourly line-touch digest, end-of-day summary.',
    note: 'One OANDA M5 fetch per chosen-forecast instrument per 5 min (cached 60 s). Switching it off stops the forward record (forge/SIGNAL_JOURNAL_PREREG.md).' },
  { id: 'releaseScorecard', where: 'server', label: 'Release scorecard (30 min after a high-impact print)',
    cadence: 'every 5 min', cost: 'low', lean: false, on: true, feeds: 'the Just-printed card, your-call scoring, one Telegram line per event' },
  { id: 'regime', where: 'server', label: 'Regime label refresh (growth x inflation from FRED)',
    cadence: 'daily', cost: 'low', lean: false, on: true, feeds: 'regime.html, the regime line in the brief and the chain' },
  { id: 'rates', where: 'server', label: 'Rates & policy series refresh (FRED, no key)',
    cadence: 'every 6 h', cost: 'low', lean: false, on: true, feeds: 'rates.html and the sidebar Rates & Policy row' },
  { id: 'intlYields', where: 'server', label: 'Non-US 10-year yields (BoE, MoF Japan, Bundesbank)',
    cadence: 'every 6 h', cost: 'low', lean: false, on: true, feeds: 'the chain gap chips (gilt, bund, JGB minus Treasuries) and rates.html' },
  { id: 'dataArchive', where: 'server', label: 'Data archive to R2: deep FRED histories, ICE credit spreads, CME options capture, 10Y intraday, gold ETF flows, nowcasts (append-only, never deletes)',
    cadence: 'daily', cost: 'low', lean: false, on: true, feeds: 'the permanent record behind plans/DATA_ASSET_MAP.md §4A–B; nothing reads it live yet' },
  { id: 'libraryWarm', where: 'server', label: 'Paper Library warm-up: fills the paper list and the search index in memory so the first screen after a login is fast (a read of the library files; no model call)',
    cadence: 'once, 1 min after boot (a page visit refreshes it behind the scenes)', cost: 'low', lean: false, on: true, feeds: 'library.html (the list and search); js/libraryApi.js warm()' },
  { id: 'crack', where: 'server', label: 'Crude and the crack spread (FRED EIA spot, no key)',
    cadence: 'every 6 h', cost: 'low', lean: false, on: true, feeds: 'the Crude & the crack card and the chain crack node' },
  { id: 'hmmHourly', where: 'server', label: 'Hourly market-state log: the daily two-state model refitted on hourly bars, one reading per pair per hour',
    cadence: 'every 20 min (writes once an hour)', cost: 'low', lean: false, on: true, feeds: '/api/hmm-hourly, the newsletter pair cards and today.html pair cards; hmm_hourly_v1' },
  { id: 'drill', where: 'server', label: 'Drill history bundle (six years of daily closes)',
    cadence: 'daily', cost: 'low', lean: false, on: true, feeds: 'drill.html — the learning drill builds every question from it client-side' },
  { id: 'weekMap', where: 'server', label: 'Week map rebuild (every series scored against itself)',
    cadence: 'daily', cost: 'low', lean: false, on: true, feeds: 'weekmap.html and the sidebar row' },
  { id: 'digest', where: 'server', label: 'The 07:00 digest (Telegram, weekdays)',
    cadence: 'checked every 20 min, sent once at 07:00 London', cost: 'low', lean: false, on: true, feeds: 'the five-line morning message and the expected-range calls' },
  { id: 'rangeScore', where: 'server', label: 'Score yesterday\'s expected ranges at the close',
    cadence: 'hourly', cost: 'low', lean: false, on: true, feeds: '/api/range-calls, the digest\'s Yesterday line' },
  { id: 'nowcast', where: 'server', label: 'Nowcast refresh (Cleveland Fed inflation, Atlanta GDPNow)',
    cadence: 'daily', cost: 'low', lean: false, on: true, feeds: 'the third number on a release line (context only, N1/N2)' },
  { id: 'surpriseAlerts', where: 'server', label: 'Surprise alert scan',
    cadence: 'every 20 min', legacyEnv: ['SURPRISE_ALERT_AUTO'], cost: 'low', lean: false, on: true,
    feeds: 'Telegram surprise alerts' },

  // ── Atlas live-cache snapshots─────────────────────────────────────────────
  { id: 'atlasSnapshots', where: 'server', label: 'Level Atlas live-cache R2 snapshots',
    cadence: '1 job, each every 6h + a stale-only pass 5 min after boot (was 15 min: ~90 GB/day of egress, 2026-09-17)', cost: 'low', lean: false, on: true,
    feeds: 'Nothing reads these directly — they exist so a Railway restart gap-fills instead of paying a full multi-year parquet cold start. Switching them off makes every redeploy much more expensive, not less.' },
  { id: 'spreadProfile', where: 'server', label: 'Measured spread per pair per UTC hour (motif spread-gate evidence)',
    cadence: 'every 10 min, one OANDA pricing call for 26 pairs', cost: 'low', lean: true, on: true,
    feeds: '/api/spread-profile. The motif strategy has a 20-pip stop, which makes its 2.0p spread gate the biggest lever in its pair universe, and the gate rests on an estimate table -- this is the measurement that table gets replaced with.' },
  { id: 'oiBot', where: 'server', label: 'OI gamma bot support (zones, basis, history, calibration)',
    cadence: '5 jobs: 10 min ×2, 15 min, 30 min, 6h', cost: 'med', lean: false, on: true,
    feeds: 'oi-dashboard-v2.html, oi_bot zones//basis KV' },
  { id: 'rangeLineConfluence', where: 'server', label: 'Range-line daily confluence build',
    cadence: '60s clock, fires once/day at 06:00 London', cost: 'low', lean: false, on: true,
    feeds: 'range_line_bot confluence gate' },
  { id: 'tde', where: 'server', label: 'Trade Decision Engine (tick, shadow book, daily backfill)',
    cadence: 'tick every TDE_REFRESH_MIN (5 min), shadow every 7 min, backfill daily', cost: 'high', lean: false, on: false,   // OFF (owner 2026-12-05: switch off the dormant systems): idle: no desk, Helix or terminal reader; its pages keep the last stored state. SERVICES_ON=tde restores it
    note: 'OFF since 2026-12-05 (owner: switch off the dormant systems; nothing reads them). Stops: the TDE tick, shadow book and daily backfill; trade-decision-engine.html and upcoming-trades.html show the last stored state. SERVICES_ON=tde restores it.',
    feeds: 'trade-decision-engine.html, upcoming-trades.html, TDE shadow book' },
  { id: 'yieldSpread', where: 'server', label: 'Yield-spread daily plan',
    cadence: '5 min clock, produces one plan/day', cost: 'low', lean: false, on: true, feeds: 'yield-spread.html, YieldSpreadBot' },
  { id: 'volForecastScheduler', where: 'server', label: 'Vol & range forecast scheduler',
    cadence: 'daily 22:00 UTC (+ stale check on boot)', cost: 'med', lean: true, on: true,
    feeds: 'vol-forecast*.html, the forecast book, the volatility bot plan' },
  { id: 'volatilityPlan', where: 'server', label: 'Volatility bot daily plan',
    cadence: 'daily 00:05 Europe/London', cost: 'med', lean: true, on: true, feeds: 'KV plan read by volatility_bot' },
  { id: 'volDataDaily', where: 'server', label: 'Vol hit-rates / event-impact / session-stats refresh',
    cadence: '5 min clock, fires in the 22:30–22:45 UTC window on weekdays', cost: 'med', lean: false, on: true,
    feeds: 'vol_hit_rates + session_stats KV for the forecast pages' },

  // ── Supervised bot processes (start.sh) ──────────────────────────────────
  // Each of these is a whole OS process held up by start.sh's restart_bot
  // supervisor. Turning one off removes the process entirely.
  { id: 'botRegimeV2', where: 'start.sh', label: 'RegimeV2/regime_bot_v2.py',
    cadence: 'continuous', cost: 'high', lean: true, on: true, feeds: 'LIVE bot — regime_bot_v2_status' },
  { id: 'botLevel', where: 'start.sh', label: 'bot/main.py (MacroFX V1)',
    cadence: 'continuous', cost: 'high', lean: true, on: true, feeds: 'LIVE bot — bot_status' },
  { id: 'botGold', where: 'start.sh', label: 'Gold/main.py',
    cadence: 'continuous', cost: 'high', lean: true, on: true, feeds: 'LIVE bot — gold_bot_status' },
  { id: 'botPatternLive', where: 'start.sh', label: 'PatternBot/pattern_live_bot.mjs',
    cadence: 'continuous', cost: 'med', lean: false, on: true, feeds: 'pattern-lab live signals' },
  { id: 'botLevelTouch', where: 'start.sh', label: 'levelEngine/live_watch.py',
    cadence: 'continuous', cost: 'med', lean: false, on: true, feeds: 'level-touch telemetry' },
  { id: 'botAnalogPaper', where: 'start.sh', label: 'AnalogML paper_track loop',
    cadence: 'hourly scan (PAPER_TRACK_INTERVAL_SECONDS)', cost: 'med', lean: false, on: true,
    feeds: 'AnalogML paper track log / analogml panels' },
  { id: 'botAnalogMotif', where: 'start.sh', label: 'AnalogML motif_track loop',
    cadence: 'hourly scan (MOTIF_TRACK_INTERVAL_SECONDS)', cost: 'med', lean: false, on: true,
    feeds: 'Telegram motif alerts + the k-NN log. Its own loop script notes the signal is "no longer surfaced live on the dashboard".' },
  { id: 'botAnalogNearing', where: 'start.sh', label: 'AnalogML motif_nearing_watch',
    cadence: 'continuous', cost: 'med', lean: false, on: true, feeds: 'Telegram "nearing" alerts' },
];

const BY_ID = new Map(SERVICES.map(s => [s.id, s]));

/** `hmm5mV2` → `SVC_HMM5M_V2`. Exported so start.sh and the docs agree with the code. */
export function envNameFor(id) {
  return 'SVC_' + String(id).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase();
}

for (const s of SERVICES) s.env = envNameFor(s.id);

/**
 * Resolve one service's on/off state.
 * @returns {{enabled: boolean, source: string}} source names what decided it.
 */
export function resolveService(id, env = process.env) {
  const svc = BY_ID.get(id);
  if (!svc) throw new Error(`serviceFlags: unknown service id "${id}" — add it to SERVICES first`);

  const own = parseBool(env[svc.env]);
  if (own !== null) return { enabled: own, source: svc.env };

  for (const legacy of svc.legacyEnv ?? []) {
    const v = parseBool(env[legacy]);
    if (v !== null) return { enabled: v, source: legacy };
  }

  if (parseList(env.SERVICES_OFF).includes(id)) return { enabled: false, source: 'SERVICES_OFF' };
  if (parseList(env.SERVICES_ON).includes(id))  return { enabled: true,  source: 'SERVICES_ON' };

  const profile = String(env.SERVICE_PROFILE ?? '').trim().toLowerCase();
  if (profile === 'lean') return { enabled: svc.on !== false && svc.lean === true, source: 'SERVICE_PROFILE=lean' };

  return { enabled: svc.on !== false, source: 'default' };
}

/** Convenience boolean. */
export function serviceEnabled(id, env = process.env) {
  return resolveService(id, env).enabled;
}

/** Every service with its resolved state — what `/api/services` and the boot log print. */
export function servicesSnapshot(env = process.env) {
  return SERVICES.map(s => {
    const r = resolveService(s.id, env);
    return {
      id: s.id, env: s.env, legacyEnv: s.legacyEnv ?? [], where: s.where, label: s.label,
      cadence: s.cadence, cost: s.cost, lean: s.lean === true, defaultOn: s.on !== false,
      feeds: s.feeds, note: s.note ?? null, enabled: r.enabled, decidedBy: r.source,
    };
  });
}

export function getService(id) { return BY_ID.get(id) ?? null; }

// kv.js — KV store with Cloudflare REST API backend (primary) or file backend (fallback)
//
// Primary backend — set all three env vars to persist data across deploys:
//   CF_ACCOUNT_ID       Cloudflare account ID
//   CF_API_TOKEN        API token with KV:Edit permission on the namespace
//   CF_KV_NAMESPACE_ID  KV namespace ID (defaults to the existing Pages namespace)
//
// KEY ROUTING — only truly persistent keys go to CF KV REST API.
// Ephemeral market-data caches (ohlc, quote, compass, fredhistory) are stored
// in the local file store only; they are rebuilt automatically on next page load
// and do not need to survive redeploys. This keeps CF KV writes well within the
// free-plan limit of 1,000/day.
//
// Persistent (→ CF KV):   ai_*, tg_config, journal_*, oi_store, cot_data,
//                          surprise_index, events_today, sentiment
// Ephemeral (→ file only): ohlc_*, ohlc5m_*, ohlc30m_*, quote_*, compass_*,
//                          fredhistory_*, and anything else not listed above

import { readFile, writeFile, mkdir } from 'fs/promises';
import { noteBytes } from './js/egressMeter.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR  = process.env.DATA_DIR || path.join(__dirname, 'data');
const KV_FILE   = path.join(DATA_DIR, 'kv.json');

// Only keys that are irreplaceable if the server restarts go to CF KV.
// Everything else — market-data caches, computed entries, cooldowns — is stored
// locally and rebuilt automatically. This keeps CF KV writes under ~20/day,
// well within the free-plan limit of 1,000/day.
//
//  CF KV (→ survives redeploys):
//    journal_store, journal_replay_store  — user's trade journal
//    tg_config                            — Telegram bot credentials
//    ai_alert_cfg                         — alert thresholds/pairs
//    oi_store                             — user-pasted CME OI data (cannot auto-rebuild)
//    oi_history                           — 60-day OI summary archive (only re-accumulable by waiting)
//    range_line_oi                        — dated OI levels for the forward test (cannot be back-filled)
//    hedge_signal_tg                      — hedge-signal Telegram credentials (user-entered; sender retired 2026-11-06, key kept so stored values are not lost)
//    cot_data, cot_urls, cot_url          — CFTC COT data + user-set report URLs
//    caps                                 — user-configured proximity caps
//
//  Local file only (→ rebuilds on restart, no CF quota used):
//    ai_entries_*  recomputed by levels.js within 30 min of startup
//    ai_cron_cooldowns  acceptable to lose on redeploy (first alert re-fires once)
//    ohlc_*, ohlc5m_*, ohlc30m_*, quote_*, compass_*, fredhistory_*  ephemeral caches
//    surprise_index, events_*  re-fetched from Finnhub on next page load
// ADDING A KEY HERE? Also (1) _worker.js PERMANENT_KEYS, and (2) describe it in js/storeRegistry.js (record / log /
// state / config / secret, with a cadence). js/storeRegistry.test.mjs fails the build if (2) is missed, which is
// how the 🗄 Data Map learns when each store was last written.
const _CF_EXACT = new Set([
  'tg_config', 'ai_alert_cfg',
  'news_channel_v1',        // the shared news channel's OWN bot token + channel (js/newsChannel.js; Desk Terminal News tab). Owner-set: must survive redeploys. Also in _worker.js (both lists) and js/storeRegistry.js.
  'tg_master_all',          // the master kill switch for every Telegram message (js/telegramGuard.js; Site settings). Owner-set: a reset would un-mute. Also in _worker.js (both lists).
  'desk_bias_process_index', // the Desk Bias Process's issue index (one row per stored day; js/deskBiasProcess.js, plans/DESK_BIAS_PROCESS_SPEC.md). The dated issues desk_bias_process_<date> are kept by the prefix rule in isCfKey. Also in _worker.js (both lists) and js/storeRegistry.js.
  'fundabias_log_index',    // the FundaBias log's index of logged dates (POST /api/fundabias-log; the day rows fundabias_log_<date> are kept by the prefix rule in isCfKey). Also in _worker.js (both lists) and js/storeRegistry.js.
  'bias_engine_v2_index',   // Bias Engine V2 shadow's record index (js/biasEngineV2.js); its dated records and snapshots bias_engine_v2_<date> / _snap_<date> fall under the bias_engine_ prefix
  'bias_engine_index',      // the bias engine's issue index (one row per stored day; js/biasEngine.js, plans/BIAS_ENGINE_SPEC.md). The dated issues bias_engine_<date> are kept by the prefix rule in isCfKey. Also in _worker.js (both lists) and js/storeRegistry.js.
  'kv_write_times_v1',      // the write-time ledger the Data Map reads (js/storeRegistry.js); see _noteWrite above. Also in _worker.js PERMANENT_KEYS.
  'cog_legs_live_v1',      // chart page legs: the laptop's latest IBKR 5-minute bars per futures contract, pushed by scripts/rates_line/refresh_leg_bars.py
  'cog_line_live_v1',       // C.OG rate-spread line: the laptop's latest IBKR bars, pushed by scripts/rates_line/refresh_cog_line.py (IBKR cannot be reached
                             // from Railway). Merged over analysis/output/cog_line/cog_line_15m.json by /api/cog-line. Must also be in _worker.js isAllowedKVKey + PERMANENT_KEYS.
  'helix_published_v1',     // H.E.L.I.X. broadcasts: the videos/episodes the laptop published (dedupe by video id, so a retried notify never re-sends) + the day's note counts (js/jarvis/helixBroadcast.js). Also in _worker.js (both lists).
  'jarvis_watch_v1',        // Jarvis server watcher: last chain snapshot + the alert log, so a redeploy never re-alerts old events (js/jarvis/jarvisWatch.js). Also in _worker.js (both lists).
  'official_calendar_v1',   // the last good release dates from each statistics office (js/core/officialCalendar.js): shown when an office refuses. Without it a restart lost them (euro CPI of 6 Jan 2027 vanished, 2026-12-30). Also in _worker.js (both lists) and js/storeRegistry.js.
  'world_rates_last_v1',    // the last good BIS policy-rate answer (js/worldRates.js lastGood): shown when BIS is down. Also in _worker.js (both lists) and js/storeRegistry.js.
  'fair_value_last_v1',     // the last good BIS real-exchange-rate board (/api/fair-value, js/globalBoards.js): shown when BIS is down. Same lists.
  'bank_credit_v1',         // BIS bank-credit snapshot + the date each quarter was FIRST seen (point-in-time release record;
                             // not re-derivable). Must also be in _worker.js PERMANENT_KEYS.
  'morning_brief_intel_v1', // the Intelligence brief (mode=intel): same reason as morning_brief_v1 — it must survive a redeploy and be the same on every device, replaced only when the owner presses Generate. Also in _worker.js (both lists).
  'hmm_hourly_v1',          // hourly quiet/active log per pair (js/hmmHourly.js): point-in-time, ~24 writes a day. Also in _worker.js (both lists).
  'newsletter_archive_v1', // the newsletter archive: each issue's snapshot, text and gzipped html, scored against the realised day (js/newsletterRecord.js). Also in _worker.js (both lists).
  'funding_read_v1',       // funding & leverage read: one row per day of states/values (js/fundingRead.js); the forward record of an
                             // untested read, not re-derivable. Must also be in _worker.js PERMANENT_KEYS.
  'release_layer2_v1',      // Release Reaction Layer 2 (release-why.html): the going-in factor sheet pushed by scripts/release_layer2/build_factors.py --push. Must also be in _worker.js isAllowedKVKey + PERMANENT_KEYS.
  'fx_expiries_v1',         // FX option expiries (DTCC public FX options, the next 10 weekdays by pair and strike), pushed daily by scripts/fx_expiries/fx_expiries.py. Must also be in _worker.js isAllowedKVKey + PERMANENT_KEYS.
  'release_layer1_v1',      // Release Reaction page (release-reaction.html): the laptop's live Layer 1 record of each release since 2026-07-03 (paths + metrics) and the releases ahead,
                             // pushed by scripts/release_layer1/live_push.py (IBKR cannot be reached from Railway). Must also be in _worker.js isAllowedKVKey + PERMANENT_KEYS.
  'spread_episodes_v1',     // spread-turn episodes forward record (forge/SPREAD_EPISODES_PREREG.md): every confirmed turn since
                             // 2026-10-20 and its outcome; not re-derivable once the live window moves on. Must also be in _worker.js PERMANENT_KEYS.
  'cb_rate_futures_v1',     // the other central banks' rate futures, pushed from the owner's TWS by scripts/rates_line/refresh_cb_expectations.py
  'core_compare_log_v1',    // core brain shadow: one old-vs-core comparison summary per London day per dataset (server.js /api/core/compare/*), 60 days; written by server.js directly
  'residual_fx8_forward_v1', // FX8 residual book forward paper record (forge/RESIDUAL_FX8_FORWARD_PREREG.md), pushed nightly by scripts/residual-fx8-forward/record.py. Also in _worker.js (both lists).
  // The Railway recorder (server.js _rfx8Tick) keeps the record's own files here between runs: written by server.js directly, so
  // _worker.js is not involved. Without these the container-local store would lose them on every redeploy, and the financing
  // log cannot be re-fetched (OANDA only serves today's rates).
  'residual_fx8_forward_record_csv_v1',        // record.csv: the hash-chained daily rows of the frozen FX8 forward record
  'residual_fx8_forward_finlog_csv_v1',        // financing_log.csv: OANDA financing rates logged each night (not re-derivable)
  'residual_fx8_forward_disc_v1',              // discrepancies.log: recorded rows the rebuild no longer reproduces
  'residual_fx8_carry_forward_v1',             // carry-guard forward shadow summary (forge/RESIDUAL_FX8_CARRY_FORWARD_PREREG.md)
  'residual_fx8_carry_forward_record_csv_v1',  // carry-guard shadow record.csv
  'residual_fx8_carry_forward_disc_v1',        // carry-guard shadow discrepancies.log
  'residual_fx8_forward_lastrun_v1',           // the recorder's last run: stage, result or error (readable across redeploys)
  'xccy_basis_v1',
  'xccy_basis_hist',
  'bond_fut_m5_v1',
  'bond_fut_m15_v1',        // the laptop's IBKR bond futures, 15-minute bars: stands in for OANDA's dead bond CFDs (js/bondFutures.js)
  'options_skew_v1',        // the laptop's IBKR options-skew pull (scripts/rates_line/refresh_options_skew.py)
  'options_skew_hist',
  'index_book_ibkr_spx_v1',   // the laptop's IBKR pull of this option chain (scripts/ibkr/refresh_index_smile.py), read when Cboe refuses (js/indexBookSource.js). Also in _worker.js (both lists).
  'index_book_ibkr_ndx_v1',   // the laptop's IBKR pull of this option chain (scripts/ibkr/refresh_index_smile.py), read when Cboe refuses (js/indexBookSource.js). Also in _worker.js (both lists).
  'index_book_ibkr_rut_v1',   // the laptop's IBKR pull of this option chain (scripts/ibkr/refresh_index_smile.py), read when Cboe refuses (js/indexBookSource.js). Also in _worker.js (both lists).
  'index_book_ibkr_spy_v1',   // the laptop's IBKR pull of this option chain (scripts/ibkr/refresh_index_smile.py), read when Cboe refuses (js/indexBookSource.js). Also in _worker.js (both lists).
  'index_book_ibkr_qqq_v1',   // the laptop's IBKR pull of this option chain (scripts/ibkr/refresh_index_smile.py), read when Cboe refuses (js/indexBookSource.js). Also in _worker.js (both lists).
  'index_book_ibkr_iwm_v1',   // the laptop's IBKR pull of this option chain (scripts/ibkr/refresh_index_smile.py), read when Cboe refuses (js/indexBookSource.js). Also in _worker.js (both lists).
  'terminal_stress_snaps_v1',   // the first world-stress reading of each London day, for the terminal's Changed tab (14 days)      // one point a day per market and tenor, written by /api/options-skew
  'cb_speech_log_v1',       // central-bank speeches read once each by the model (js/cbSpeeches.js); the model reads cost money and are not re-run. Also in _worker.js (both lists).
  'release_surprise_log_v1', // the live surprise reader's log and its sent-keys dedupe (js/surpriseReader.js): a restart must not resend. Also in _worker.js (both lists).
  'published_check_v1',     // the check after publishing: what was already told (js/jarvis/publishedCheck.js). Also in _worker.js (both lists).
  'desk_alerts_v1',         // desk alert state, carry/vol daily history and log (js/deskAlerts.js): a restart must not resend. Also in _worker.js (both lists).
  'desk_news_record_v1',     // the news wire's reaction record (js/newsImpact.js): each read tier-1/2 headline's +5 / +30 min label, and the breaking-alert dedupe (a reset would resend); a forward record, not re-derivable once M1 ages out. Also in _worker.js (both lists).
  'release_reaction_log_v1', // expectations vs reality (js/releaseReaction.js): each live release's actual +30 min / +4 h move and its label; a forward record, not re-derivable once M1 ages out. Also in _worker.js (both lists).
  'chain_stats_v1',         // chain transmission statistics (js/chainStats.js), rebuilt once a London day; kept so a deploy serves the day's copy. Also in _worker.js (both lists).
  // the research pod (plan §9ab): sessions, the proposal library, the owner's marks on each proposal and the system cards. The owner's feedback cannot be rebuilt.
  'analyst_scorecard_v1',   // the desk analyst scorecard (js/analystScorecard.js): one compact row per scored morning per analyst; the forward record of each analyst's calls, not re-derivable once the runs age out. Also in _worker.js (both lists).
  'desk_paper_record_v1',   // paper trades on the trade watcher's own rules (js/deskPaperTrades.js): one summary row per finished day; description, not the scored test. Also in _worker.js (both lists).
  'thesis_reality_v1',      // morning thesis vs evening reality (js/thesisReality.js): one compact row per scored morning, claim by claim; the forward record the tally is built from. Also in _worker.js (both lists).
  'research_pod_sessions',
  'research_pod_library',
  'research_pod_feedback',
  'research_pod_cards',
  'research_pod_threads',
  'research_cases',         // research cases (js/researchCase.js): one per question to the pod, its rounds and the Head of Research's reviews; the owner's messages cannot be rebuilt. Also in _worker.js (both lists).
  'research_images',        // pictures attached to research questions (js/researchImages.js): each one's vision reading (the bytes are in R2 research/images/); re-reading costs a model call. Also in _worker.js (both lists).
  // the literature desk (plan §9ah): dossiers on the owner's hypotheses and the paper library (notes per paper read).
  'research_pod_dossiers',
  'research_pod_papers',
  'research_pod_queue',     // the reading backlog (§9ai): the repo's papers, the 151, QuantConnect and uploads, read in batches
  'library_state_v1',  // Paper Library (js/libraryApi.js): reading progress, manual tags, MP3 job state
  'library_librarian_v1',   // Paper Library librarian (js/libraryLibrarian.js): model calls used against the 400 cap. Also in _worker.js (both lists) and js/storeRegistry.js.
  'research_intake_queue_v1',   // Research hub drop box (js/researchHub.js): links, videos, pictures and text waiting for the learn-intake skill. Also in _worker.js (both lists) and js/storeRegistry.js.
  'swing_marks_v1',   // the owner's submitted swing marks (js/swingMarks.js, swing-pulls.html). Also in kv.js, _worker.js (both lists) and js/storeRegistry.js.
  'research_room_talk_v1',   // Research rooms (js/researchRoom.js): short-remark model calls used against the 300 cap. Also in _worker.js (both lists) and js/storeRegistry.js.
  'desk_shared_reads_v1',   // Desk shared daily reads (js/deskSharedReads.js): one market deep read per market per London day, written by the first desk user to press the button. Also in kv.js, _worker.js (both lists) and js/storeRegistry.js.
  'yield2y_daily_v1',   // the eight currencies' 2y government yields, daily (js/yield2y.js): the bias engine's policy fallback when the laptop's futures pull is stale. Also in _worker.js (both lists) and js/storeRegistry.js.
  'research_brief_v1',   // Research brief translator (js/researchBrief.js): model calls used against the 100 cap. Also in _worker.js (both lists) and js/storeRegistry.js.
  'library_concepts_v1',   // Paper Library concept cards (js/libraryConcepts.js): model calls used against the 400 cap and the content hashes already sent; the cards are in R2 (private). Also in _worker.js (both lists) and js/storeRegistry.js.
  'library_figs_v1',   // Paper Library figure/table notes (js/libraryFigs.js): model calls used against the 600 cap and which papers are done; the notes per paper are in R2. Also in _worker.js (both lists) and js/storeRegistry.js.
  'library_math_v1',   // Paper Library equations (js/libraryMath.js): model calls used against the 1500 cap and which papers are done; the per-paper LaTeX is in R2. Also in _worker.js (both lists) and js/storeRegistry.js.
  'roe_registry_v1',   // Research Opportunity Engine (js/roeStore.js): one summary per laptop scan run, keyed by runId; the run files are in R2 forward/roe/snapshots/. Also in _worker.js (both lists) and js/storeRegistry.js.
  'agent_settings_v1',   // Bot Config > Agents switches (js/agentSettings.js): { v:1, toggles:{ id:boolean }, at }; replaces the LIBRARY_CONTEXT env var (which stays as the fallback). Also in _worker.js (both lists) and js/storeRegistry.js.
  'research_pod_quicktests', // the research lab's quick tests (js/quickTest.js): exploratory X-leads-Y checks, linked to proposals; never banked
  'fx_fair_value_log_v1',   // the short-term FX fair value's daily forward record (js/fxFairValue.js; description only)
  'system_reviews',
  'system_index',
  'shadow_trackers',
  'bot_system_map',
  'allocation_latest',
  'zq_path_v1',            // fed funds futures rungs, pushed nightly from the owner's TWS. Durable because
                             // IBKR cannot be reached from Railway: lose it and there is no re-fetch.
                             // Must also be in _worker.js PERMANENT_KEYS.
  'mpt_store_v1',           // Atlanta Fed Market Probability Tracker: fed-path hike/cut odds + a trailing
                             // series. The CHANGE is the point (hike odds 71%->19% in a week is the read),
                             // so a reset would destroy the only part that matters.
                             // Must also be in _worker.js PERMANENT_KEYS.
  'macro_regime_fx_v1',      // 8y regime-conditional FX study — ~11 sequential FRED calls to
                             // rebuild, and the answer only changes by one day at a time.
  'desk_watch_v1',           // the early-warning layer's state + fire log: which conditions are on, when each
                             // started, and what happened after. The forward record of the evidence book.
                             // Must also be in _worker.js PERMANENT_KEYS.
  'surface_lab_v1',          // Surface Lab (surface-lab.html): last full build of the 3D surfaces. Re-derivable, but kept
                             // durable so a deploy or a failed OANDA/FRED fetch shows the last build, not an empty page.
                             // Must also be in _worker.js PERMANENT_KEYS.
  'daily_read_v1',           // Daily Read (daily-read.html): each day's continuation/exhaustion tags and how they scored;
                             // the live calibration record of the IV-vs-sigma call. Must also be in _worker.js PERMANENT_KEYS.
  'forecast_scorecard_v1',   // forward scorecard of the forecast lines (plain vs IV-adjusted daily, sqrt-h vs reverting
                             // weekly, Live Range bands): a forward record, not re-derivable. Must also be in _worker.js PERMANENT_KEYS.
  'forecast_audit_v1',       // Forecast auditor: per-day regime/event tags of the scorecard rows, the latest audit, the drift-alarm
                             // log and the Telegram opt-in. The tags are point-in-time. Must also be in _worker.js PERMANENT_KEYS.
  'forecast_audit_bt_v1',    // Forecast auditor: the last 6 history backtests (exploratory; re-derivable, but each run takes
                             // minutes of OANDA fetches). Must also be in _worker.js PERMANENT_KEYS.
  'signal_journal_v1',       // Signal Journal: line touches + odds + outcomes, yield-spread alert positions
                             // (forge/SIGNAL_JOURNAL_PREREG.md): a forward record. Must also be in _worker.js PERMANENT_KEYS.
  'paper_record_v1',         // rich-vol break paper record (paper-record.html): every flag and hypothetical trade since
                             // the record began; a forward test, not re-derivable. Must also be in _worker.js PERMANENT_KEYS.
  'exhaustion_ladder_v1',    // the exhaustion-ladder fit: the disk file dies with every deploy
  'global_read_v1',          // the Global Read forward record: one row per London session (07:00 read + its scored
                             // outcome, MD files/GLOBAL_DECISION_ENGINE.md §6). Not re-derivable. Also in _worker.js PERMANENT_KEYS.
  'daily_snapshot_v1',       // one row per day of what the page THOUGHT: the brief's regime line, the chain
                             // verdicts, the watch states, the macro deltas, the leans. The look-back
                             // timeline's memory; not re-derivable. Must also be in _worker.js PERMANENT_KEYS.
  'desk_alert_rules_v1',     // the alerts you set on the Desk Terminal (js/deskAlertRules.js): each rule, its own memory (armed / baseline / last touch) and the day's send count. Written only when something changes. Must also be in _worker.js PERMANENT_KEYS.
  'desk_news_searches_v1',   // the News tab's SAVED SEARCHES (js/deskNewsSearches.js): named filters the owner saved, shared by the desk. Not re-derivable. Must also be in _worker.js PERMANENT_KEYS.
  'desk_monitors_v1',        // the Desk Terminal's NAMED monitors (js/deskMonitors.js): market lists the owner saved, shared by the desk. Not re-derivable. Must also be in _worker.js PERMANENT_KEYS.
  'desk_workspaces_v1',      // the Desk Terminal's NAMED workspaces (js/deskWorkspaces.js): layouts the desk saved, shared by everyone on the one login. Not re-derivable. Must also be in _worker.js PERMANENT_KEYS.
  'learn_hub_access_v1',     // the owner's switches for what the education login may open from the Education Terminal (js/learnHub.js). Not re-derivable:
                             // losing it opens again what the owner switched off. Must also be in _worker.js PERMANENT_KEYS.
  'desk_tab_access_v1',      // the owner's switches for what the desk login sees on the Desk Terminal (admin page desk-admin.html). Not re-derivable:
                             // losing it silently hides every opt-in surface again. Must also be in _worker.js PERMANENT_KEYS.
  'chain_read_v1',           // the last trader's-voice chain read (+ the day's earlier ones). A paid
                             // model call each; the reader expects to find the last one hours later
                             // and after a redeploy. Must also be in _worker.js PERMANENT_KEYS.
  'eod_review_v1',           // the last paid end-of-day review (+ the day's earlier ones). A model
                             // call each; the reader presses the button once and expects to find it
                             // there tomorrow morning. Must also be in _worker.js PERMANENT_KEYS.
  'pair_ledger_v1',          // what today.html CALLED each day, scored against what happened. The
                             // only track record the page's direction tag has ever had; a lost store
                             // is that record, gone. Must also be in _worker.js PERMANENT_KEYS.
  'oanda_book_history_v1',   // OANDA position-book aggregates: 20-min rows for 14 days, daily beyond.
                             // The live poll computed and discarded these for years; this is the only
                             // record. Backfillable from OANDA in principle (~9h), so less precious than
                             // the scorecard history, but still not something to lose to a TTL.
  'macro_scorecard_history_v1', // one row per day of the Macro Scorecard's composite + factor scores.
                             // The scorecard persists nothing itself, so this is the ONLY time
                             // series of it; a lost store is months of daily history that cannot
                             // be re-derived without replaying every FRED series through every
                             // engine. Must also be in _worker.js PERMANENT_KEYS.
  'econ_surprise_v1',        // rolling store of PRINTED economic releases (actual vs consensus).
                             // The calendar feed only ever exposes one week, so the surprise
                             // index is ACCUMULATED — a lost store is months of history that
                             // cannot be re-fetched from anywhere.

  'fwd_fade_log',            // forward-track confirmed-fade signal log — accumulates a live post-research record, cannot be rebuilt
  'fwd_fade_meta',           // forward-track tracking-start date + last-scan bookkeeping
  'cone_fwd_log',            // cone forward-track: live cone claims + resolved outcomes — accumulates a post-research record, cannot be rebuilt
  'cone_fwd_meta',           // cone forward-track tracking-start + last-scan bookkeeping
  'surprise_alert_config',   // cone surprise-alert: enable + Telegram creds + thresholds/pairs — user-entered, must survive redeploys
  'journal_store', 'journal_replay_store',
  'oi_store',               // user-pasted CME OI data — cannot be auto-rebuilt
  'oi_expect_log',          // forward record: what each OI level's expectation CLAIMED, per session.
                            // Accumulates a post-hoc-proof-resistant log and CANNOT be rebuilt - the
                            // levels and the spot they were judged against are gone once the day is.
  'oi_store_cmdty',         // COMMODITY OI (silver, copper, crude, gas, grains, ...), written by the
                            // secondary QuikStrike pull (oi_recon/run_secondary.py). Kept apart from
                            // oi_store so the bots never see it; read by the OI analysis page and the
                            // indicator export. Also in _worker.js isAllowedKVKey + PERMANENT_KEYS.
  'oi_store_py',            // SHADOW of oi_store, written by the automated QuikStrike
                            // sweep (oi_recon/). Deliberately NOT in _worker.js's
                            // PERMANENT_KEYS: while it is only being compared against the
                            // real thing, a 48h TTL is wanted — the key should expire on
                            // its own rather than linger once the trial ends.
  'oi_sweep_last',          // heartbeat from the nightly scraper. Its VALUE matters less than
                            // its AGE - a task that silently stopped firing sends no failure,
                            // so the only evidence is a last-seen stamp that stops advancing.
  'oi_auto_target',         // WHERE the nightly sweep writes: the shadow, or the real
                            // oi_store the bots read. Set on site-settings.html so the feed can
                            // be switched back to manual from a phone, without access to the
                            // machine running the scraper — the whole point is that the
                            // rollback does not depend on being at the PC.
  'range_line_oi',          // DATED per-session OI levels per instrument (~120 days) - the OTHER half of the OI
                            // forward test. The trade log was already durable but this was not, so the audit
                            // joined 35 logged trades against ONE surviving OI date: 32 of 35 unjoinable,
                            // tagged n=1. The test could never accumulate evidence. Built forward only -
                            // CME serves no history, so a lost day is lost permanently.
  'hedge_signal_tg',        // hedge-signal Telegram token + chat id - USER-ENTERED credentials. Same class as
                            // the vol-level-alert creds this project already lost once to the ephemeral store.
  'oi_history',             // ~60-day day-over-day archive of the OI summary per pair. DERIVED from
                            // oi_store, but oi_store only ever holds the LATEST paste, so history is
                            // gone forever if lost — it can only be re-accumulated by waiting 60 more
                            // days. Was in the file store until 2026-07-28, which reset it to a single
                            // day on every redeploy; that silently nulled every day-over-day read
                            // built on it (brief oiChange / oiStability / flip-drift, /api/oi-history).
                            // `_snapshotOIHistory` now writes only when the summary actually CHANGED
                            // (~1-2/day on paste, not 48/day on its 30-min timer) to stay quota-cheap.
  // NOTE: superseded 2026-08-20 by the per-day `oi_raw_YYYY-MM-DD` keys (routed by
  // prefix below). Kept allowlisted so any value already written stays readable.
  // The single-key design measured 330KB/day across 11 pairs against a 365-day
  // retention, i.e. ~117MB in one value — past CF KV's 25MB ceiling at ~77 days,
  // and it would have failed silently with no signal until a restore came back short.
  'oi_capture_freshness',   // per-pair consecutive-unchanged-day streak for the automated OI feed
                            // (js/oiRawArchive.js oiFreshnessStreak) — cheap to rebuild (a lost
                            // streak just resets to 0 and takes a few days to re-trip), but losing
                            // it right as a real stale streak was about to alert would silently
                            // delay the exact warning it exists to give.
  'oi_history_raw',         // ~90-day archive of the FULL per-strike ladder (rawOI/rawChg/rawVol +
                            // spot/basis context) per pair per day — side-by-side with the lean
                            // oi_history summary. The strike-over-time map + early wall-building
                            // signal the top-8 summary can't hold. Same "cannot back-fill, capture
                            // forward" property as oi_history, so it MUST be durable. Written by the
                            // same `_snapshotOIHistory` pass, deduped independently of the summary.
  'cot_data',               // parsed CFTC COT — requires user-set URL to rebuild
  'cot_series_v2',          // 156-week COT series per market — a CACHE, but written at most weekly and
                            // rebuilding costs a full CFTC refetch, so it is worth surviving a redeploy
                            // (weekly writes are negligible against the CF KV quota). Name must track
                            // `COT_KV.series` in _worker.js — this entry said `cot_series_v1` for the
                            // nine days after the 2026-08-12 rename, so BOTH COT caches were silently
                            // landing in the ephemeral file store and dying on every deploy.
  'cot_extremes_v3',        // the lean per-instrument COT payload (series stripped) — same argument as
                            // above; tracks `COT_KV.extremes`
  'oanda_financing_history', // daily broker swap/financing snapshots — THE canonical
                            // cannot-be-backfilled series: brokers publish only today's
                            // rates, there is no historical endpoint, and no vendor sells
                            // it. Losing this to a redeploy loses days permanently, the
                            // same property as oi_history. Written once per day.
  'cot_factor_history_v1',  // FULL Socrata COT history, OI-normalised + publication-lagged, for the
                            // pre-registered positioning-factor test. Written once by an explicit
                            // manual backfill (never on a schedule), and it is the frozen INPUT to a
                            // registered test — losing it to a redeploy would mean re-fetching a
                            // different (revised) vintage, so it must be durable
  'cot_urls',               // user-configured CFTC report URLs (multi-asset)
  'cot_url',                // legacy single CFTC URL key
  'caps',                   // user-configured proximity caps
  'daily_watchlist',        // top-6 levels per pair, computed at 06:05 London — persists within trading day
  'hmm5m_trained_params',   // Baum-Welch learned HMM V2 params — must survive redeploys
  'hmm5m_macro_context',    // FRED macro context snapshot
  'regime_bot_config',       // regime bot settings — must survive redeploys
  'regime_bot_credentials',  // regime bot MT5 credentials — must survive redeploys
  'regime_bot_v2_config',    // regime v2 bot settings — must survive redeploys
  'regime_bot_v2_credentials', // regime v2 bot MT5 credentials — must survive redeploys
  'regime_bot_v7_config',    // regime v7 bot settings — must survive redeploys
  'regime_bot_v7_credentials', // regime v7 bot MT5 credentials — must survive redeploys
  'regime_bot_v7_audit_log', // regime v7 entry/exit audit log w/ config snapshots — cannot be auto-rebuilt
  'bot_config',             // main bot settings — must survive redeploys
  'bot_credentials',        // main bot MT5 credentials — must survive redeploys
  'backtestsystem_live_config',  // backtest bot settings — must survive redeploys
  'backtestsystem_credentials',  // backtest bot MT5 credentials — must survive redeploys
  'gold_bot_config',        // Gold bot settings — must survive redeploys
  'gold_ml_params',         // trained ML model coefficients — must survive redeploys
  'gold_optimiser_last',    // last optimiser run result — persists across restarts
  'gold_perf_snapshot',     // 30-day P&L snapshot for performance dashboard
  'gold_v2_config',         // Gold V2 bot settings — must survive redeploys
  'gold_v2_credentials',    // Gold V2 MT5 credentials — must survive redeploys
  'gold_v2_trades',         // Gold V2 closed-trade history (rolling) — cannot be auto-rebuilt
  // NOTE: gold_v2_status / gold_v2_zones are deliberately NOT here — the bot
  // rewrites them every ~2 min, so they stay local/ephemeral to protect the
  // CF KV write quota (same reasoning as volatility_bot_status).
  'confluence_bot_config',      // Confluence bot settings — must survive redeploys
  'confluence_bot_credentials', // Confluence bot MT5 credentials — must survive redeploys
  'confluence_bot_trades',      // Confluence bot closed-trade history (rolling) — cannot be auto-rebuilt
  // NOTE: confluence_bot_status / confluence_bot_zones are deliberately NOT here —
  // rewritten every ~1-2 min, same reasoning as gold_v2_status/gold_v2_zones above.
  // _worker.js's PERMANENT_KEYS already listed config/credentials/trades as
  // permanent (no TTL), but that gate only controls the TTL passed to CF KV — on
  // Railway, put() below routes through isCfKey() FIRST, and these three keys were
  // missing from it, so every save silently landed in the local file store (wiped
  // every Railway redeploy) instead of ever reaching CF KV. Surfaced as "Confluence
  // bot config forgotten on every deployment" (found + fixed 2026-07-21).
  'fred_data_v3',           // FRED dashboard cache (31 series) — survives Railway restarts
  'policy_v2',              // Telegram-v2 frozen confidence policy — learned from a full M1 run (minutes); MUST survive redeploys or every restart wipes it
  'ledger_v2',              // Telegram-v2 daily-learning ledger — accumulated live signal outcomes; cannot be rebuilt, must survive redeploys
  'tg_v2_alert_cfg',        // Telegram-v2 alert config (own config, separate from v1 ai_alert_cfg) — user-set, must survive redeploys
  'tg_v2_config',           // Telegram-v2 OWN bot token + chat ID (separate from v1 tg_config) — user-set, must survive redeploys
  'tg_vollevel_config',     // Vol-forecast level-alert OWN bot token + chat ID (separate dedicated bot) — user-set, must survive redeploys
  'vol_level_alert_cfg',    // Vol-forecast level-alert settings (threshold/levels/pairs/cooldown) — user-set, must survive redeploys
  'policy_v2_status',       // Telegram-v2 learn-job progress/state — so the page shows it across page refreshes + server restarts (decoupled from the in-memory jobId)
  'dyn_anchor_config',      // DynAnchor bot settings — must survive redeploys
  'dyn_anchor_credentials', // DynAnchor bot MT5 credentials — must survive redeploys
  'macro_equity_config',       // Macro Equity bot settings — must survive redeploys
  'macro_equity_credentials',  // Macro Equity bot MT5 credentials — must survive redeploys
  'volatility_bot_config',      // Volatility bot settings — must survive redeploys (was wiped every deploy)
  'volatility_bot_credentials', // Volatility bot MT5 credentials — must survive redeploys
  'volatility_bot_plan',        // Volatility bot daily plan (survivors/policy/σ) — keep last good plan across a redeploy
  'volatility_bot_audit_log',   // Volatility bot entry/exit audit log — cannot be auto-rebuilt
  // NOTE: volatility_bot_status is deliberately NOT here — the bot rewrites it every
  // ~30s, so it stays local/ephemeral to avoid blowing the CF KV write quota.
  'yield_spread_config',           // Yield-Spread bot settings — must survive redeploys
  'yield_spread_credentials',      // Yield-Spread bot MT5 credentials — must survive redeploys
  'yield_spread_plan',             // Yield-Spread daily z-signal plan — keep last good plan across a redeploy
  'yield_spread_audit',            // Yield-Spread entry/exit audit log — cannot be auto-rebuilt
  // NOTE: yield_spread_status omitted like volatility_bot_status — rewritten every cycle, ephemeral.
  'range_line_bot_config',      // Range-Line bot settings — must survive redeploys
  'range_line_bot_credentials', // Range-Line bot MT5 credentials — must survive redeploys
  'range_line_bot_plan',        // Range-Line bot daily plan (per-instrument policy) — keep last good plan across a redeploy
  'range_line_confluence',      // Range-Line bot daily confluence levels (for the entry gate) — must live in CF KV so the worker's /api/kv/get can serve it to the bot (same store the plan uses)
  'range_line_bot_audit_log',   // Range-Line bot entry/exit audit log — cannot be auto-rebuilt
  'range_line_trade_log',       // Range-Line resolved closed-trade log (deduped, capped 5000) — the give-back/MFE history; appended every 10 min, NOT rewritten every cycle, so persist it or the record resets on every redeploy
  // NOTE: range_line_bot_status is deliberately NOT here — the bot rewrites it every
  // ~30s (same reason as volatility_bot_status).
  'oi_bot_config',              // OI bot settings (universe, regime toggles, FX opt-in) — must survive redeploys
  'oi_bot_credentials',         // OI bot MT5 credentials — must survive redeploys
  'oi_bot_zones',               // OI bot daily zone plan (per-instrument regime-switch trades) — keep last good plan across a redeploy; the worker's /api/kv/get serves it to the executor
  'cboe_snap_v1',               // Cboe-vs-CME daily level snapshots (incl. the kept pre-open row): a forward record for the
                                // Cboe placebo test — not re-derivable (Cboe serves no history). Must also be in _worker.js PERMANENT_KEYS.
  'oi_shadow_v1',               // CME-vs-Cboe OI plan shadow books (paper trades, forward only — never backfilled); losing it
                                // restarts the comparison. Must also be in _worker.js PERMANENT_KEYS.
  // (oi_bot_zones_cboe stays local: the shadow job rebuilds it every 10 min.)
  'oi_bot_trade_log',           // OI resolved closed-trade log (deduped, capped) — give-back/MFE history; same durability need as range_line_trade_log
  'oi_hold_calibration',        // OI hold-score calibration (collecting/active + fitted weights) — derived from oi_bot_trade_log but persisted so the plan producer/banner never see a blank right after a redeploy
  'oi_ripple_log',              // ripple-vs-short-book forward log (one row per date) — losing it restarts the 400-date clock
  'oi_vol_bot_config',          // OI-Vol bot settings (variant of the OI bot: reachable-level selection + touch gate) — must survive redeploys
  'oi_vol_bot_credentials',     // OI-Vol bot MT5 credentials — must survive redeploys
  'oi_vol_bot_zones',           // OI-Vol bot plan — keep last good plan across a redeploy (the worker's /api/kv/get serves it to the executor)
  'oi_vol_bot_trade_log',       // OI-Vol resolved closed-trade log — forward record for the OI vs OI-Vol comparison
  'oi_vol_bot_state',           // OI-Vol bot one-shot state — survives BOT restarts; same double-entry protection as oi_bot_state
  // (oi_conf_bot_zones is deliberately NOT here: the plan is rewritten every minute, which as a CF write would be ~1,440/day against the ~1,000/day free-plan limit
  //  and would starve oi_store / config writes. It lives in the local store and is rebuilt within a minute of any restart.)
  'oi_conf_bot_config',         // OI-Conf bot settings (tolerance, SL/TP, universe, plus the shared executor settings) — must survive redeploys
  'oi_conf_bot_credentials',    // OI-Conf bot MT5 credentials
  'oi_conf_bot_trade_log',      // OI-Conf resolved closed-trade log — the forward record for the experiment
  'oi_conf_bot_state',          // OI-Conf one-shot state — survives BOT restarts
  'oi_bot_state',               // OI bot one-shot state (entered zones + features per plan) — survives BOT restarts via KV; keep across redeploys so a same-day server bounce can't double-enter
  'volatility_bot_v2_config',      // Volatility V2 (Level Atlas Vote Portfolio) bot settings — must survive redeploys
  'volatility_bot_v2_credentials', // Volatility V2 MT5 credentials — must survive redeploys
  'volatility_bot_v2_plan',        // Volatility V2 live plan (per-instrument fade/follow zones) — keep last good plan across a redeploy; the worker's /api/kv/get serves it to the executor
  'volatility_bot_v2_state',       // Volatility V2 one-shot state (entered zones) — survives BOT restarts via KV; keep across redeploys so a same-day server bounce can't double-enter
  'volatility_bot_v2_trade_log',   // Volatility V2 resolved closed-trade log (deduped, capped) — give-back/MFE history
  'volatility_bot_v2_decision_log', // Volatility V2 per-touch decision audit (entered/rejected/skipped + why), capped rolling window — bot-config.html's Decision Timeline
  'volatility_bot_v2_drift_history', // Volatility V2 weekly live-vs-backtest drift audit history (Sunday job) — an
                                    // ACCUMULATING record across weeks, not re-derivable if lost mid-accumulation.
                                    // Missing here means a silent 48h TTL: each week's entry expires before the
                                    // next Sunday's run appends to it, so the history array never actually grows.
                                    // Must also be in _worker.js's isAllowedKVKey AND PERMANENT_KEYS — this is a
                                    // separate gate, and passing only one of them fails silently rather than 403.
  'volatility_bot_v3_config',      // Volatility V3 (Level Atlas Vote Portfolio, local decision engine) bot settings — must survive redeploys
  'volatility_bot_v3_credentials', // Volatility V3 MT5 credentials — must survive redeploys
  // No volatility_bot_v3_plan — 2026-09-18: v3 computes decisions locally
  // (local_decision_engine/), not via a server-side plan producer; there is
  // nothing server-side to persist here. See
  // MD files/LOCAL_DECISION_ENGINE_ARCHITECTURE.md.
  'volatility_bot_v3_state',       // Volatility V3 one-shot state (entered zones) — survives BOT restarts via KV; keep across redeploys so a same-day server bounce can't double-enter
  'volatility_bot_v3_trade_log',   // Volatility V3 resolved closed-trade log (deduped, capped) — give-back/MFE history
  'volatility_bot_v3_decision_log', // Volatility V3 per-touch decision audit (entered/rejected/skipped + why, now carrying voteDims) — bot-config.html's Decision Timeline
  'fib_atlas_bot_config',      // Fib Atlas (Asia+Monday range-extension vote) bot settings — must survive redeploys
  'fib_atlas_bot_credentials', // Fib Atlas MT5 + Telegram credentials — must survive redeploys
  'fib_atlas_bot_plan',        // Fib Atlas live plan (per pair|ladder fade/follow zones, server.js's _refreshFibAtlasPlan) — keep last good plan across a redeploy
  'fib_atlas_bot_state',       // Fib Atlas one-shot state (entered zones, tg message ids, dedup sets) — survives BOT restarts via KV
  'fib_atlas_bot_trade_log',   // Fib Atlas resolved closed-trade log (deduped, capped) — give-back/MFE history
  'fib_atlas_bot_decision_log', // Fib Atlas per-touch decision audit (entered/rejected/skipped + why), capped rolling window — bot-config.html's Decision Timeline
  'fib_atlas_bot_v2_config',      // Fib Atlas v2 (local decision engine fork) bot settings — must survive redeploys
  'fib_atlas_bot_v2_credentials', // Fib Atlas v2 MT5 + Telegram credentials — must survive redeploys
  // No fib_atlas_bot_v2_plan — 2026-09-18: v2 computes decisions locally
  // (fib_local_decision_engine/), not via server.js's plan producer; there
  // is nothing server-side to persist here. See
  // MD files/LOCAL_DECISION_ENGINE_ARCHITECTURE.md.
  'fib_atlas_bot_v2_state',       // Fib Atlas v2 one-shot state (entered zones, tg message ids, dedup sets) — survives BOT restarts via KV
  'fib_atlas_bot_v2_trade_log',   // Fib Atlas v2 resolved closed-trade log (deduped, capped) — give-back/MFE history
  'fib_atlas_bot_v2_decision_log', // Fib Atlas v2 per-touch decision audit (entered/rejected/skipped + why), capped rolling window — bot-config.html's Decision Timeline
  'motif_bot_config',      // Motif Bot (touch-motif structural signal) settings — must survive redeploys
  'motif_bot_credentials', // Motif Bot MT5 + Telegram credentials — must survive redeploys
  'motif_bot_plan',        // Motif Bot live plan (currently-open motifs passing the best-config filter, pushed by AnalogML/motif_track.py's own hourly scan, NOT a server.js interval) — keep last good plan across a redeploy
  'motif_bot_state',       // Motif Bot one-shot state (acted motif_keys, tg message ids, dedup sets) — survives BOT restarts via KV
  'motif_bot_decision_log', // Motif Bot per-motif decision audit (entered/rejected/blocked + why), capped rolling window — bot-config.html's Decision Timeline
  'signal_copier_config',         // Signal Copier (ColezTrades Telegram signals) settings — must survive redeploys
  'signal_copier_credentials',    // Signal Copier MT5 credentials — must survive redeploys
  'signal_copier_tg_credentials', // Signal Copier Telegram api_id/api_hash/phone (the session itself stays on the bot machine)
  'signal_copier_state',          // Signal Copier book + executions — the bot resumes from it after a restart
  'signal_copier_decision_log',   // Signal Copier per-signal actions (entered/skipped/cancelled/closed + why)
  'signal_copier_backfill_report', // Signal Copier history replay: what the parser understood / missed (signal_copier.py --backfill-days)
  'signal_copier_signals',        // Signal Copier per-signal outcome record + COG import-template rows — accumulated history
  'motif_bot_spread_stats', // Motif Bot per-pair live spread averages (real MT5 ticks, motif_bot.py's own sampler) — must survive redeploys, it's accumulated data motif_track.py's best-config filter reads back.
                            // NOT the same store as spread_profile_v1 below: this is a live EWMA of THIS account's real
                            // broker fills, wired directly into passes_best_config's live override; spread_profile_v1 is a
                            // passive per-UTC-hour OANDA-quote diagnostic for a human to consult, not auto-applied anywhere.
  'egress_audit',          // js/egressMeter.js ledger — bytes out by route/KV key/R2 prefix + per-day series; the whole point is surviving redeploys
  'spread_profile_v1',     // js/spreadProfile.js — measured spread per pair per UTC hour, weeks of accumulation; the motif spread gate's evidence base
  // NOTE: motif_bot_status is deliberately NOT here — the bot rewrites it every ~30s (same reason as fib_atlas_bot_status below)
  // NOTE: fib_atlas_bot_status is deliberately NOT here — the bot rewrites it every ~30s (same reason as volatility_bot_v2_status below)
  // NOTE: fib_atlas_bot_v2_status is deliberately NOT here — same reason
  // NOTE: volatility_bot_v2_status is deliberately NOT here — the bot rewrites it every ~30s
  // (same reason as oi_bot_status / volatility_bot_status).
  'confluence_trade_log',       // Confluence resolved closed-trade log (deduped, capped) — give-back/MFE history for the webpage; same durability need
  // NOTE: oi_bot_status is deliberately NOT here — the bot rewrites it every ~30s
  // (same reason as range_line_bot_status / volatility_bot_status).
  'morning_brief_v1',       // Daily Brief top-down macro read (AI, ~1 gen/day) — must survive redeploys or the front page goes blank until regenerated
  'hedge_audit_log',        // forward-test log for advisory hedge suggestions — must survive redeploys
  'hedge_alerts_cache',     // summary of corr_history.json pushed by /api/hedge-alerts — survives redeploys
  'corr_terminal_v1',       // Desk Terminal Correlations & hedges panel (~150 KB of daily closes), written by the 6-hourly corr build; the 12 MB file dies with each deploy, this does not
  'vol_hit_rates',          // historical price-level hit rates — expensive to recompute (~10 min full, ~1 min incremental)
  'event_vol_impact',       // Finnhub event expansion ratios — must survive redeploys
  'session_stats',          // intraday hourly vol profile — 5y H1 pull, ~5 min to recompute
  'nq_qmr_status',          // NQ-QMR live gate state — must survive redeploys (gate1 lost on restart kills gate2 Telegram)
  'nq_qmr_audit',           // NQ-QMR 90-day gate audit log — must survive redeploys
  'nq_qmr_config',          // NQ-QMR user config — must survive redeploys
  'spx_qmr_status', 'spx_qmr_audit', 'spx_qmr_config',  // SPX-QMR — same persistence needs as NQ-QMR
  'dow_qmr_status', 'dow_qmr_audit', 'dow_qmr_config',  // DOW-QMR — same persistence needs as NQ-QMR
  'dax_qmr_status', 'dax_qmr_audit', 'dax_qmr_config',  // DAX-QMR — same persistence needs as NQ-QMR
  // Committed walk-forward OOS result per instrument — read by _qmrValidationLine
  // to stamp every gate/entry alert. Written by hand from a recorded run, never
  // recomputed live; losing it silently reverts every alert to "⚠ UNVALIDATED".
  'nq_qmr_validation', 'spx_qmr_validation', 'dow_qmr_validation', 'dax_qmr_validation',
  // COG's own messages, logged by hand as they arrive — irreplaceable primary
  // source (see COG_OBSERVED_SYSTEM.md). Losing this loses data that cannot be
  // recomputed from anything, ever.
  'cog_signal_log',
  // COG shadow emitter's daily gate output — the forward record. Cannot be
  // recomputed after the fact: it is a stamped prediction, not a derivation.
  'cog_shadow_log',
  'desk_layouts',           // Desk Terminal shared panel order per tab (owner-saved, seen by everyone) - a person's saved choice, must survive redeploys
  'nav_layout',             // index.html command-hub custom category/order — user drag-drop, must survive redeploys and sync across devices
  'scratchpad_notes',       // index.html scratchpad modal — free-text personal notes, must survive redeploys and sync across devices
  // Numeric-composition engines (CPI/GDP/ISM/labor market/retail sales/
  // trade balance/real yield/PPI) — same "Confluence bot config forgotten
  // on every deployment" bug class documented above: these were missing
  // from this allowlist, so every FRED refresh silently landed in the
  // ephemeral file store and was wiped on the next Railway redeploy —
  // surfaced live as "cpi/gdp/etc all show no data, they had data last
  // night" (2026-08-08, right after a redeploy). Each is a daily-gated,
  // FRED-quota-costing fetch across up to 8 currencies, not a cheap
  // recompute — worth persisting. The Macro Scorecard has no KV of its
  // own (pure live aggregation over these) so nothing to add for it
  // directly, but it's silently empty too until these actually persist.
  'cpi_v1', 'gdp_v1', 'ism_v1', 'labor_market_v1', 'retail_sales_v1',
  'trade_balance_v1', 'real_yield_v1', 'ppi_v1', 'yield_curve_v1',
  'consumer_confidence_v1', 'credit_quality_v1', 'gpr_v1',
  'ff_week_last_good_v1',     // the last good ForexFactory week (js/core/calendarSources.js): served after a restart while ForexFactory refuses (2026-12-09);
                              // on the file store a restart would lose it, which is the very case it is for
  'national_stats_v1',        // the last good copy of each statistics-office series (js/core/nationalStats.js): a redeploy during an outage must not lose it
  'rate_diff_v1',             // the scorecard's rates factor (server.js _buildRateDiffScores). Missed in the 2026-08-08 list: it lived on the file store, so
                              // every redeploy dropped the rates factor from the scorecard, fundamental-core and the bias inputs until the
                              // poller's 116 s boot tick rebuilt it (found 2026-12-04 by the core brain before/after diff).
  // level_engine_bot's enable toggle lives in 'caps' (levelEngineBotEnabled),
  // already persistent below via 'caps' — no separate key needed for it.
  'level_engine_fwd_log',     // levelEngine/live_watch.py forward-track log: NQ level-touch alerts + their
                              // resolved continuation/reversion/no_react outcomes — same "cannot be
                              // rebuilt" class as fwd_fade_log/cone_fwd_log. This IS the live validation
                              // record for the two candidates robustness_check.py/confluence_velocity.py
                              // found but couldn't fully confirm retrospectively; losing it on a redeploy
                              // would silently reset that forward test to zero.
  'level_engine_bot_state',   // levelEngine/live_watch.py one-shot dedup state (which signal:calc:day
                              // combos have already fired) — same "*_bot_state, survives BOT restarts,
                              // keep across redeploys so a bounce can't double-fire" class as
                              // oi_bot_state/fib_atlas_bot_state/volatility_bot_v2_state. Was missing here
                              // (only level_engine_fwd_log was persistent), so this key silently lived in
                              // the ephemeral file store: a same-day server bounce/restart lost the dedup
                              // memory while the forward-track log survived, so detect() re-appended a
                              // "new" pending record for a touch it had already logged (and already
                              // resolved) and resolve() immediately re-sent the same no_react/continuation/
                              // reversion Telegram result — the exact "same message every few minutes on a
                              // quiet Saturday" bug (found 2026-09-12; the frozen-feed staleness guard in
                              // live_watch.py's detect() is the other half of the fix).
]);
function isCfKey(key) {
  // kv_probe_* are throwaway keys the /api/kv-health round-trip writes to TEST the
  // durable CF path (write→read→delete). Route them to CF so the probe actually
  // exercises the same backend real config uses; they are deleted immediately.
  if (key.startsWith('kv_probe_')) return true;
  // ai_entries_* and ai_cron_* are ephemeral — rebuilt automatically on restart
  if (key.startsWith('ai_entries_') || key.startsWith('ai_cron_')) return false;
  // v2_touch_* are per-pair extracted touches cached for the Telegram-v2 learn —
  // expensive to recompute (full M1 reload), so persist them to resume a learn
  // that died mid-run instead of reloading all 26 pairs from scratch.
  if (key.startsWith('v2_touch_')) return true;
  // fredhistory_* caches (90-day yield series for spread charts) are expensive to rebuild
  // (concurrent FRED requests cause rate-limits) so persist them in CF KV
  if (key.startsWith('fredhistory_')) return true;
  // trade_hist_* are the per-bot-per-day closed trade logs — must survive Railway redeploys
  if (key.startsWith('trade_hist_')) return true;
  // bot_daily_recon_* are the per-day live-vs-backtest reconciliation results
  // (decision/win-loss match, P&L vs expected) computed from trade_hist_* —
  // expensive to recompute (full multi-year M1 per pair via loadM1ForPair),
  // must survive Railway redeploys the same way its source data does.
  if (key.startsWith('bot_daily_recon_')) return true;
  // tde_shadow_* is the TDE shadow book (what the model said per open trade, keyed
  // by position_id) — joined to trade outcomes in the audit, must survive redeploys
  if (key.startsWith('tde_shadow_')) return true;
  // vol_session_* are daily session audit snapshots — must survive Railway redeploys
  if (key.startsWith('vol_session_')) return true;
  // vol_forecast_* are daily vol forecasts + index — must survive Railway redeploys
  if (key.startsWith('vol_forecast_')) return true;
  // desk_pack_<date> (gzipped) and desk_pack_index: the Desk Pack, one dated snapshot of every feed the analyst
  // pipeline read that morning (js/deskPack.js). Point-in-time and not re-derivable once the feeds move on.
  if (key.startsWith('desk_pack_')) return true;
  // desk_run_<date> and desk_run_index: what the analyst skills and the Head of Desk said each morning (js/deskRun.js),
  // paid for and graded later; not re-derivable.
  if (key.startsWith('desk_run_')) return true;
  // letter_visits_daily / letter_visits_today: the Helix Letter's distinct readers per London day, WRITTEN by the friends site
  // (cog-standalone/server.js) straight to Cloudflare; this app only reads them (owner 2026-12-14).
  if (key.startsWith('letter_visits_')) return true;
  // desk_paper_<date>: the day's paper trades on the trade watcher's own rules (js/deskPaperTrades.js), stored once the
  // 21:00 London window has closed. Re-derivable from OANDA M1 while the book exists, kept so the history needs no refetch.
  if (key.startsWith('desk_paper_')) return true;
  // desk_news_day_<London date>: the day's tier 1-2 headlines with the news analyst's reads and reactions, kept so a deploy does not empty the evening edition's wire
  // (js/newsStore.js; the live wire key desk_news_wire is local-file only). Written at most every 15 minutes.
  if (key.startsWith('desk_news_day_')) return true;
  // market_live_day_<London date>: the Desk Terminal live layer's record of the day (server.js _mlTick, js/marketLive.js), written once at 21:05 London
  if (key.startsWith('market_live_day_')) return true;
  // bias_engine_<date> and bias_engine_index: the bias engine's write-once morning issue (js/biasEngine.js), scored forward on the
  // bias scoreboard; a missed or lost day is never back-issued, so it must survive redeploys.
  if (key.startsWith('bias_engine_')) return true;
  // swing_book_<date>, swing_book_index, swing_book_trades_v1, swing_book_rev_<date>_<hhmm>: the swing book's write-once midnight snapshots, its forward
  // book and intraday reviews (server.js _swingBookMidnightTick, js/core/swingBook.js); never back-issued, so they must survive redeploys.
  if (key.startsWith('swing_book_')) return true;
  // asset_bias_rev_<date>_<hhmm>, asset_bias_rev_index: the asset-bias intraday reads (server.js _abReadTick, js/core/assetBias.js); write-once, never
  // back-filled, graded at /api/core/asset-bias/record, so they must survive redeploys.
  if (key.startsWith('asset_bias_')) return true;
  // macro_outlook_<date> and macro_outlook_index: the multi-horizon outlook's write-once midnight snapshots (server.js _macroOutlookMidnightTick,
  // js/core/macroOutlook.js), graded forward at /api/core/macro-outlook/record; never back-issued, so they must survive redeploys.
  if (key.startsWith('macro_outlook_')) return true;
  // desk_bias_process_rc_<date> (the intraday rechecks, js/deskBiasRecheck.js) falls under the same prefix.
  // desk_bias_process_<date> / _index (js/deskBiasProcess.js) and fundabias_log_<date> / _index (the owner's FundaBias log): write-once
  // forward records scored head to head (plans/DESK_BIAS_PROCESS_SPEC.md); never back-issued, so they must survive redeploys.
  if (key.startsWith('desk_bias_process_') || key.startsWith('fundabias_log_')) return true;
  // vol_reference_* are user-pasted reference exports — cannot be auto-rebuilt
  if (key.startsWith('vol_reference_')) return true;
  // vmlog_* are the VuManChu forward-validation log (one key per UTC day) — the
  // record of what the engine predicted vs what price actually did. It is the
  // ONLY out-of-sample evidence the VuManChu work will ever have and it cannot
  // be rebuilt after the fact, so it must survive redeploys.
  if (key.startsWith('vmlog_')) return true;
  // fomc_* is the FOMC sentiment engine: raw statement/transcript/minutes text
  // + the AI analysis built from it, one set per meeting. A source page can be
  // revised or reworded after the fact (preliminary → final transcript), so a
  // lost capture cannot be re-fetched into an identical state later — same
  // "point-in-time record, not a cache" reasoning as vmlog_/vol_forecast_.
  // Infrequent writes (a handful per ~6-week meeting cycle), well within quota.
  if (key.startsWith('fomc_')) return true;
  // ecb_* — same reasoning as fomc_ above, the ECB engine's own point-in-time
  // captures.
  if (key.startsWith('ecb_')) return true;
  // boe_* — same reasoning as fomc_/ecb_ above.
  if (key.startsWith('boe_')) return true;
  // boj_* — same reasoning as fomc_/ecb_/boe_ above.
  if (key.startsWith('boj_')) return true;
  // rbnz_* / rba_* / boc_* — the RBNZ/RBA/BoC engines' point-in-time captures,
  // same reasoning as fomc_/ecb_/boe_/boj_ above.
  if (key.startsWith('rbnz_')) return true;
  if (key.startsWith('rba_')) return true;
  if (key.startsWith('boc_')) return true;
  // snb_* — the SNB engine's point-in-time captures (added 2026-10-26), same reasoning.
  if (key.startsWith('snb_')) return true;
  // fiscal_* — UK Budget / US refunding captures (server.js, js/fiscalEvents.js; added 2026-10-28), same reasoning.
  if (key.startsWith('fiscal_')) return true;
  // beigebook_* — same reasoning as fomc_/ecb_/boe_/boj_ above.
  if (key.startsWith('beigebook_')) return true;
  // oi_raw_YYYY-MM-DD - the per-day raw OI capture (ladder + IV boxes). One key per
  // day so no single value approaches CF KV's 25MB ceiling; see _snapshotOIHistory.
  if (key.startsWith('oi_raw_')) return true;
  // cboe_raw_<SYM>_YYYY-MM-DD - the per-day full Cboe index-options chain (server.js
  // _cboeRawArchiveTick). Cboe serves no chain history, so a missed day is gone. Permanent.
  if (key.startsWith('cboe_raw_')) return true;
  // gold_etf_flow_history — the self-collected daily GLD+IAU combined-AUM
  // series (server.js's _goldEtfFlowSeries). No vendor-hosted history is
  // fetched, only today's snapshot, so a missed day cannot be recovered
  // later — same "point-in-time record, not a rebuildable cache" reasoning
  // as fomc_/vmlog_ above.
  if (key.startsWith('gold_etf_flow_')) return true;
  // sched_lastrun_* — date-stamps for _scheduleDailyLondon catch-up checks
  // (2026-09-27, after a deploy landing 18min past the reference-engine
  // rebuild's 00:30 London slot caused that whole night's rebuild to be
  // silently skipped): must survive Railway redeploys, since the entire
  // point is detecting "did today's scheduled job actually complete" across
  // a restart. A default 48h TTL (not added to _worker.js's PERMANENT_KEYS)
  // is fine here — an expired stamp just looks like "never run", which is
  // the same safe fallback as a genuine miss.
  if (key.startsWith('sched_lastrun_')) return true;
  // equity_<bot>_<YYYY-MM> — one row per bot per UTC day of balance/equity/
  // allocation, written by the worker's /api/kv/set status branch. The ONLY
  // balance history that exists: <bot>_status is overwritten every push and
  // TTL'd at 48h, so without this the curve is lost as it is made. Cannot be
  // rebuilt after the fact. expect_<bot> is the frozen backtest expectation a
  // live book is ranked against; regenerating it after seeing live results
  // destroys the test, so it is a point-in-time record too. bot_allocations
  // is the declared per-bot capital base (bots share MT5 accounts, so balance
  // is not a per-bot denominator). All three: MD files/LIVE_BACKTEST_ALIGNMENT.md.
  // Must ALSO be permanent in _worker.js (PERMANENT_KEYS / PERMANENT_PREFIXES)
  // or they silently inherit the 48h TTL — feedback_kv_second_ttl_gate.
  if (key.startsWith('equity_') || key.startsWith('expect_') || key === 'bot_allocations') return true;
  // tl_sync_<CODE> — Theory Lab cross-device reading progress (js/progressSync.js). A
  // reader's progress on another device is the whole point, so it must survive a
  // redeploy. Written by server.js directly with its own ~400-day expirationTtl
  // (refreshed per write), so the _worker.js 48h-TTL gate does not apply. Writes are
  // capped server-side (unchanged pushes skipped, <=500/day).
  if (key.startsWith('tl_sync_')) return true;
  // desk_snap_core_<YYYY-MM-DDTHH> and desk_snap_full_<London date> - the Desk Terminal time machine (js/deskSnapshotStore.js; plans/TIME_MACHINE.md): one gzipped chunk of
  // 5-minute CORE points per UTC hour (16-day expiration set on the write) and one FULL snapshot a day (20 days). Written only by server.js straight to this REST API with its
  // own expirationTtl, so _worker.js (the second TTL gate, which only governs writes that come through the worker) is not involved. Each finished day is copied to R2 for good.
  if (key.startsWith('desk_snap_')) return true;
  // core_compare_log_<dataset> - the core brain migration log (server.js _coreLogCompare): one old-vs-core summary per London day, 90 days. Written by server.js directly.
  if (key.startsWith('core_compare_log_')) return true;
  // desk_anchor_<date> and desk_anchor_index: the desk-anchor snapshot (js/deskAnchor.js, forge/DESK_ANCHOR_COMPOSITE_PREREG.md): write-once each London
  // weekday 06:00-06:30, the factor scorecard and the fundamental pillars per currency; the factor scorecard's only history, never back-filled.
  if (key.startsWith('desk_anchor_')) return true;
  // core_ccy_london_<date> and core_ccy_london_index: the 21:00 London core currency-strength snapshot (js/core/ccyStrength.js londonSnapshot), write-once, kept
  if (key.startsWith('core_ccy_london_')) return true;
  // core_risk_r_<date> and core_risk_r_index: the core's own risk score R, issued write-once at 05:30 London beside the bias engine's (server.js _coreRiskRTick,
  // js/core/riskState.js computeR). Point-in-time: a late-arriving close would change a recompute, so it must survive redeploys.
  if (key.startsWith('core_risk_r_')) return true;
  // core_state_<engine>_<date> and core_state_<engine>_index: the state engines' daily write-once records (js/core/stateContract.js recordKey / indexKey,
  // server.js _coreStateTick; plans/STATE_ENGINES_SPEC.md section 5). The only history of each state as known that evening: must survive redeploys.
  if (key.startsWith('core_state_')) return true;
  // core_rates_read_snaps_v1 (js/core/ratesRead.js: one small row a London day of the priced path per bank, the only history of the day's repricing; server.js
  // _rrdSnapTick) and core_rates_read_decisions_v1 (the latest rate-decision print per bank, laid over a lagging publisher series: server.js _prDecisionRows).
  // Both must survive redeploys: a reset loses the repricing history and puts a pre-decision policy rate back on the screens.
  if (key.startsWith('core_rates_read_')) return true;
  return _CF_EXACT.has(key) || key.startsWith('journal_') || key.startsWith('ai_');
}

// ── Cloudflare KV REST API backend ───────────────────────────────────────────

const CF_ACCOUNT_ID = process.env.CF_ACCOUNT_ID;
const CF_API_TOKEN  = process.env.CF_API_TOKEN;
const CF_KV_NS_ID   = process.env.CF_KV_NAMESPACE_ID || '37e632371b754333bcbb33093f33b3bb';
const USE_CF        = !!(CF_ACCOUNT_ID && CF_API_TOKEN);

const CF_BASE    = USE_CF
  ? `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/storage/kv/namespaces/${CF_KV_NS_ID}`
  : null;
const CF_HEADERS = USE_CF ? { Authorization: `Bearer ${CF_API_TOKEN}` } : {};

// In-memory read cache — absorbs repeated reads of the same key within 30 s.
// A browser page load can trigger 30–50 CF KV reads (ohlc, quotes, entries for
// all pairs) in quick succession; caching here cuts CF API calls dramatically.
// Writes invalidate the cached entry immediately.
const _readCache = new Map(); // key → { value, expiresAt }
const READ_CACHE_TTL = 30_000;

function cacheGet(key) {
  const entry = _readCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) { _readCache.delete(key); return undefined; }
  return entry.value;
}
function cacheSet(key, value, ttlMs = READ_CACHE_TTL) {
  _readCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}
// READ-YOUR-WRITES. CF KV is eventually consistent: for up to ~60 s after a PUT, a GET can
// still return the OLD value. Measured 2026-12-14: oi_store read back Thursday's chain 7 s after
// the nightly capture wrote Friday's. A read-modify-write in that window (the 5-min OI basis
// refresh) then wrote the old chain back over the new one, and its savedAtMs guard could not see
// it, because both of its reads were the same stale copy. Two mornings' captures were lost that
// way (09:26:39 write, 09:27:31 overwrite). So after our own write, serve what we wrote for 90 s.
// Values over 8 MB are not held (memory), which no read-modify-write store comes near.
const WRITE_HOLD_MS = 90_000, WRITE_HOLD_MAX = 8_000_000;
function cacheInvalidate(key) { _readCache.delete(key); }

// Core CF fetch with 429 retry + exponential backoff (1 s → 2 s → 4 s → 8 s)
async function cfFetch(method, key, body, opts) {
  const qs  = opts?.expirationTtl ? `?expiration_ttl=${opts.expirationTtl}` : '';
  const url = `${CF_BASE}/values/${encodeURIComponent(key)}${qs}`;
  const init = {
    method,
    headers: method === 'PUT'
      ? { ...CF_HEADERS, 'Content-Type': 'text/plain' }
      : CF_HEADERS,
  };
  if (method === 'PUT') init.body = body;

  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    if (r.status === 429) {
      const delay = Math.min(1_000 * 2 ** attempt, 8_000);
      console.warn(`[KV] CF rate limited (${method} ${key}), retry in ${delay} ms`);
      await new Promise(res => setTimeout(res, delay));
      continue;
    }
    return r;
  }
  throw new Error(`CF KV ${method} ${key}: rate limited after 4 attempts`);
}

// Every KV read of 2 MB or more is noted (key, size, time, how long the fetch took), newest 30, so a memory jump can be matched to the key that was read. Diagnostic only; /api/services -> memory.kvBig.
const _kvBig = [];
export const kvBigReads = () => _kvBig.slice();
async function cfGet(key) {
  const cached = cacheGet(key);
  if (cached !== undefined) return cached;

  const t0 = Date.now();
  const r = await cfFetch('GET', key);
  if (r.status === 404) { cacheSet(key, null); return null; }
  if (!r.ok) throw new Error(`CF KV GET ${key}: ${r.status}`);
  const value = await r.text();
  if (value.length >= 2_000_000) { _kvBig.push({ at: new Date().toISOString().slice(11, 19), key, mb: Math.round(value.length / 1048576 * 10) / 10, ms: Date.now() - t0 }); if (_kvBig.length > 30) _kvBig.shift(); }
  cacheSet(key, value);
  return value;
}

async function cfPut(key, value, opts = {}) {
  cacheInvalidate(key);
  noteBytes('kv', key, Buffer.byteLength(typeof value === 'string' ? value : JSON.stringify(value)));
  const r = await cfFetch('PUT', key, value, opts);
  if (!r.ok) throw new Error(`CF KV PUT ${key}: ${r.status}`);
  if (typeof value === 'string' && value.length <= WRITE_HOLD_MAX) {
    const ttlS = Number(opts?.expirationTtl);
    cacheSet(key, value, Number.isFinite(ttlS) && ttlS > 0 ? Math.min(WRITE_HOLD_MS, ttlS * 1000) : WRITE_HOLD_MS);
  }
}

async function cfDel(key) {
  cacheInvalidate(key);
  const r = await cfFetch('DELETE', key);
  if (!r.ok && r.status !== 404) throw new Error(`CF KV DEL ${key}: ${r.status}`);
  cacheSet(key, null, WRITE_HOLD_MS);   // read-your-deletes, same reason as cfPut
}

// ── File backend ──────────────────────────────────────────────────────────────

let store = {};
let dirty = false;

async function fileLoad() {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    const raw = await readFile(KV_FILE, 'utf8');
    store = JSON.parse(raw);
    const now = Date.now();
    for (const key of Object.keys(store)) {
      if (key.startsWith('__ttl_')) continue;
      const ttlKey = `__ttl_${key}`;
      if (store[ttlKey] && now > store[ttlKey]) {
        delete store[key];
        delete store[ttlKey];
      }
    }
  } catch {
    store = {};
  }
}

async function fileFlush() {
  if (!dirty) return;
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(KV_FILE, JSON.stringify(store));
    dirty = false;
  } catch (e) {
    console.error('[KV] Flush error:', e.message);
  }
}

setInterval(fileFlush, 5_000).unref();
process.on('beforeExit', fileFlush);

// ── Public API ────────────────────────────────────────────────────────────────

export async function load() {
  if (USE_CF) {
    console.log(`[KV] CF REST API backend — account ${CF_ACCOUNT_ID} ns ${CF_KV_NS_ID}`);
    console.log(`[KV] Read cache TTL ${READ_CACHE_TTL / 1000} s — 429 retry with backoff enabled`);
  } else {
    await fileLoad();
    const count = Object.keys(store).filter(k => !k.startsWith('__ttl_')).length;
    console.log(`[KV] File backend — ${count} keys (${KV_FILE})`);
    // LOUD warning: on Railway the container filesystem is ephemeral, so the file
    // backend is WIPED on every redeploy — bot configs + MT5 credentials silently
    // vanish. This is the "account details keep being lost" failure. Make it
    // impossible to miss so it gets configured, not rediscovered each deploy.
    console.warn('┌───────────────────────────────────────────────────────────────────────┐');
    console.warn('│ [KV] ⚠  NO PERSISTENT BACKEND — bot CONFIG + CREDENTIALS will be LOST   │');
    console.warn('│      on the next redeploy (file store is ephemeral on Railway).        │');
    console.warn('│      FIX: set CF_ACCOUNT_ID + CF_API_TOKEN (Cloudflare KV) in the       │');
    console.warn('│      Railway service env, OR mount a persistent volume at DATA_DIR.     │');
    console.warn('└───────────────────────────────────────────────────────────────────────┘');
  }
}

// Persistence health — is a redeploy-durable backend active? Surfaced via
// /api/kv-health + the bot-config banner so the user SEES the risk before it bites.
export function health() {
  return {
    persistent: USE_CF,
    backend: USE_CF ? 'cloudflare-kv' : 'file',
    file: USE_CF ? null : KV_FILE,
    warning: USE_CF ? null
      : 'Ephemeral file backend: bot config + MT5 credentials are WIPED on every redeploy. Set CF_ACCOUNT_ID + CF_API_TOKEN in Railway (or mount a volume at DATA_DIR).',
  };
}

// LIVE persistence probe — turns "did my config actually persist?" into a fact
// instead of trusting a green "Saved ✓". Does a real write→read→delete round-trip
// through the SAME durable path config uses (see isCfKey's kv_probe_ rule), and
// reports which of `keys` are present in the store RIGHT NOW. Surfaced at
// /api/kv-health so a config that silently landed in the ephemeral store (CF
// inactive / write failing) is visible before a redeploy eats it.
export async function probe(keys = []) {
  const out = { roundTrip: null, keysPresent: {} };
  if (USE_CF) {
    const pk = `kv_probe_${Date.now()}`;
    const val = JSON.stringify({ t: Date.now() });
    try {
      await put(pk, val);
      const back = await get(pk);
      out.roundTrip = back === val
        ? 'ok — durable backend writes + reads back'
        : 'FAILED: value did not read back from CF KV (writes are silently not persisting)';
    } catch (e) {
      out.roundTrip = `FAILED: ${e.message}`;
    } finally {
      try { await del(pk); } catch { /* best-effort cleanup */ }
    }
  } else {
    out.roundTrip = 'skipped — file backend is NOT durable across redeploys (set CF_ACCOUNT_ID + CF_API_TOKEN)';
  }
  for (const k of keys) {
    try { out.keysPresent[k] = (await get(k)) != null; }
    catch (e) { out.keysPresent[k] = `error: ${e.message}`; }
  }
  return out;
}

export async function get(key) {
  if (USE_CF && isCfKey(key)) {
    try   { return await cfGet(key); }
    catch (e) { console.error(`[KV] CF get failed (${key}):`, e.message); return null; }
  }
  const ttlKey = `__ttl_${key}`;
  if (store[ttlKey] && Date.now() > store[ttlKey]) {
    delete store[key]; delete store[ttlKey]; dirty = true; return null;
  }
  return store[key] ?? null;
}

// Same as get(), but a BACKEND FAILURE THROWS instead of quietly returning null.
//
// get() collapses "this key does not exist" and "Cloudflare just failed" into the same
// null. That is fine for a cache read and catastrophic for a read-modify-write: the
// caller sees {}, merges today into it, writes it back, and has silently destroyed
// everything that was there. Measured 2026-08-26: `oi_history` went from ~25 days
// (407KB) to a single day (16.5KB) in one write, taking conviction sizing and the
// hold-score flow component down with it, while the per-day `oi_raw_*` keys — which
// never read-modify-write — were untouched.
//
// cfGet already draws the distinction (404 -> null, any other failure -> throw); get()
// throws it away. Any caller that MERGES into what it reads should use this instead.
export async function getStrict(key) {
  if (USE_CF && isCfKey(key)) return await cfGet(key);   // 404 -> null, everything else throws
  const ttlKey = `__ttl_${key}`;
  if (store[ttlKey] && Date.now() > store[ttlKey]) {
    delete store[key]; delete store[ttlKey]; dirty = true; return null;
  }
  return store[key] ?? null;
}

// ── Write-time ledger ─────────────────────────────────────────────────────────
// WHY: the health monitor judged records by run counts and by a stamp INSIDE each value, and a job whose tick
// swallowed its own error kept both looking healthy while it wrote nothing (the paper record, 12-16 Oct 2026).
// The one signal that cannot lie is the time a durable key was last WRITTEN. Every successful durable put is
// noted in memory (free) and flushed as ONE small key at most every 30 minutes (~48 CF writes a day), so the
// Data Map (js/storeRegistry.js) reads one tiny value instead of ~95 multi-megabyte stores.
const WT_KEY = 'kv_write_times_v1';
const WT_FLUSH_MS = 30 * 60_000;
let _wt = {}, _wtLoaded = false, _wtDirty = false, _wtTimer = null;
function _noteWrite(key) {
  if (key === WT_KEY || key.startsWith('kv_probe_')) return;
  // the time machine writes 24 hour-chunk keys a day: one ledger row for the family (desk_snap_core_*), not a row per hour that would grow the ledger for ever
  if (key.startsWith('desk_snap_core_')) key = 'desk_snap_core_*';
  _wt[key] = Date.now(); _wtDirty = true;
  if (!_wtTimer) { _wtTimer = setTimeout(() => { _wtTimer = null; flushWriteTimes().catch(() => {}); }, WT_FLUSH_MS); _wtTimer.unref?.(); }
}
export async function writeTimes() {
  if (!_wtLoaded) {
    _wtLoaded = true;
    try { const raw = await get(WT_KEY); const stored = raw ? JSON.parse(raw) : {}; _wt = { ...stored, ..._wt }; }
    catch { _wtLoaded = false; }   // unreadable: try again next call, never overwrite blind
  }
  return { ..._wt };
}
/** Fold times in from elsewhere (the one-off seed from stamps inside the values). Existing, newer times win. */
export function seedWriteTimes(times = {}) {
  for (const [k, ms] of Object.entries(times)) if (Number.isFinite(ms) && !(_wt[k] >= ms)) { _wt[k] = ms; _wtDirty = true; }
}
export async function flushWriteTimes() {
  if (!_wtDirty || !USE_CF) return;
  await writeTimes();                  // merge what is stored first, so a restart never drops older keys
  _wtDirty = false;
  try { await cfPut(WT_KEY, JSON.stringify(_wt)); } catch (e) { _wtDirty = true; console.error('[KV] write-time flush failed:', e.message); }
}

export async function put(key, value, opts = {}) {
  if (USE_CF && isCfKey(key)) {
    try   { await cfPut(key, value, opts); _noteWrite(key); return; }
    catch (e) { console.error(`[KV] CF put failed (${key}):`, e.message); }
  }
  store[key] = value;
  if (opts?.expirationTtl) store[`__ttl_${key}`] = Date.now() + opts.expirationTtl * 1_000;
  dirty = true;
}

// List key names matching a prefix. Returns array of key name strings.
// CF backend: the KV list API, 1000 keys a page, following the cursor to the end (the per-day archives —
// oi_raw_*, cboe_raw_* at four keys a day — pass 1000 within a year, and a single page silently truncated them).
// File backend: filters the in-memory store.
export async function keys(prefix = '') {
  if (USE_CF) {
    try {
      const names = [];
      let cursor = '';
      for (let page = 0; page < 50; page++) {
        const url = `${CF_BASE}/keys?prefix=${encodeURIComponent(prefix)}&limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
        const r   = await fetch(url, { headers: CF_HEADERS });
        if (!r.ok) throw new Error(`CF KV LIST ${prefix}: ${r.status}`);
        const json = await r.json();
        for (const k of json.result ?? []) names.push(k.name);
        cursor = json.result_info?.cursor || '';
        if (!cursor) break;
      }
      return names;
    } catch (e) {
      console.error(`[KV] CF keys failed (${prefix}):`, e.message);
      return [];
    }
  }
  return Object.keys(store).filter(k => !k.startsWith('__ttl_') && k.startsWith(prefix));
}

export async function del(key) {
  if (USE_CF && isCfKey(key)) {
    try   { await cfDel(key); return; }
    catch (e) { console.error(`[KV] CF del failed (${key}):`, e.message); }
  }
  delete store[key];
  delete store[`__ttl_${key}`];
  dirty = true;
}

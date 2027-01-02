// js/storeRegistry.js — every PERMANENT store (kv.js _CF_EXACT) described once, so the 🗄 Data Map can show when
// each was last written and the build fails if a new store is added without being described.
//
// WHY (owner, 2026-10-20: "all data is meant to go into the health check modal"): the paper record died on
// 12 Oct and nothing said so for four days, because the monitor counted job RUNS and the job's tick swallowed its
// own error. The only reliable health signal for a record is the time it was last WRITTEN. This registry is the
// list of what must be written, and how often.
//
// kind:
//   record   a job writes it on a cadence: stale when its last write is older than cadenceDays (business days).
//   log      append-only history; written when something happens. Shown with its last write, flagged only when
//            far past `cadenceDays` (a loose bound, so a quiet week is not an alarm).
//   state    a bot/engine's working state; rewritten on every tick while it runs.
//   config   user-entered settings: present/absent only, never "stale".
//   secret   credentials / tokens: NEVER read by the health check, only listed.
// market: false = the writer is not market-hours-bound (weekends are not counted against it).
// Pure data. No fetch, no DOM.

const R = (label, cadenceDays = 1, extra = {}) => ({ kind: 'record', label, cadenceDays, ...extra });
const L = (label, cadenceDays = 14, extra = {}) => ({ kind: 'log', label, cadenceDays, ...extra });
const S = (label, cadenceDays = 3, extra = {}) => ({ kind: 'state', label, cadenceDays, ...extra });
const C = label => ({ kind: 'config', label });
const X = label => ({ kind: 'secret', label });

export const STORES = {
  // ── forward records and model outputs ─────────────────────────────────────
  kv_write_times_v1: R('KV write-time ledger (what this map reads)', 1),
  paper_record_v1: R('Rich-vol break paper record', 1),
  residual_fx8_forward_v1: R('Residual FX8 forward paper record (Railway recorder, nightly)', 3),
  residual_fx8_forward_record_csv_v1: R('Residual FX8 forward record rows (record.csv, Railway)', 3),
  residual_fx8_forward_finlog_csv_v1: R('Residual FX8 forward nightly OANDA financing log', 3),
  residual_fx8_forward_disc_v1: L('Residual FX8 forward rebuild discrepancies (written only when one occurs)', 365),
  residual_fx8_carry_forward_v1: R('Residual FX8 carry-guard forward shadow (Railway, nightly)', 3),
  residual_fx8_carry_forward_record_csv_v1: R('Residual FX8 carry-guard shadow record rows', 3),
  residual_fx8_carry_forward_disc_v1: L('Residual FX8 carry-guard shadow rebuild discrepancies', 365),
  residual_fx8_forward_lastrun_v1: S('Residual FX8 recorder: last run stage, result or error', 3),
  global_read_v1: R('Global Read forward record', 1),
  daily_read_v1: R('Daily Read (tags + scored days)', 1),
  forecast_scorecard_v1: R('Forecast scorecard', 1),
  forecast_audit_v1: R('Forecast auditor (tags, audit, drift log)', 2),
  forecast_audit_bt_v1: L('Forecast auditor history backtests', 365, { market: false }),
  signal_journal_v1: R('Signal journal (forward test)', 1),
  pair_ledger_v1: R('Pair ledger (lean record)', 1),
  desk_alert_rules_v1: C('Desk Terminal: alert rules you set (and their memory), js/deskAlertRules.js'),
  desk_news_searches_v1: C('Desk Terminal: saved news searches (named News-tab filters, shared by the desk)'),
  desk_monitors_v1: C('Desk Terminal: named monitors (saved market lists, shared by the desk)'),
  desk_workspaces_v1: C('Desk Terminal: named workspaces (saved layouts, shared by the desk)'),
  learn_hub_access_v1: R('Education Terminal: access switches for the education login', 365, { market: false }),
  desk_tab_access_v1: R('Desk Terminal: tab access switches for the desk login', 365, { market: false }),
  chain_read_v1: R('Chain read (AI narrative)', 3, { market: false }),
  desk_shared_reads_v1: L('Desk shared daily reads: the deep read of each market, one per market per London day, written by the first desk user to press the button (js/deskSharedReads.js)', 14, { market: false }),
  eod_review_v1: R('End-of-day written review', 2, { market: false }),
  daily_snapshot_v1: R('Daily snapshot', 1),
  exhaustion_ladder_v1: R('Exhaustion-ladder fit', 8, { market: false }),
  surface_lab_v1: R('Surface Lab', 1),
  desk_watch_v1: R('Desk Watch states + log', 1),
  macro_regime_fx_v1: R('Macro regime → FX', 1, { market: false }),
  macro_scorecard_history_v1: R('Macro scorecard history', 8, { market: false }),
  econ_surprise_v1: R('Economic surprise store', 1),
  ff_week_last_good_v1: S('The last good ForexFactory week file (js/core/calendarSources.js), the event calendar’s fallback after a restart while ForexFactory refuses', 1, { market: false }),
  rate_diff_v1: R('Rate differential scores: the macro scorecard’s rates factor (server.js _buildRateDiffScores)', 1),
  cog_legs_live_v1: R('COG rate-legs live', 1),
  cog_line_live_v1: R('COG line live', 1),
  release_layer1_v1: R('Release Reaction live record', 1),
  release_layer2_v1: R('Release Reaction Layer 2 factor sheet', 1),
  fx_expiries_v1: R('FX option expiries (DTCC public FX options, pushed daily by the laptop)', 1),
  spread_episodes_v1: L('Spread-turn episodes forward record', 5),
  jarvis_watch_v1: L('Jarvis watcher snapshot + phone-alert log', 2),
  helix_published_v1: L('H.E.L.I.X. broadcasts published to YouTube (and podcast episodes), deduped by id', 3),
  bank_credit_v1: L('BIS bank-credit snapshot + release dates', 5),
  official_calendar_v1: L('Last good release dates from the statistics offices (shown when an office refuses)', 5),
  world_rates_last_v1: L('Last good BIS world policy rates (shown when BIS is down)', 5),
  fair_value_last_v1: L('Last good BIS real exchange rates, the fair-value board (shown when BIS is down)', 5),
  hmm_hourly_v1: R('Hourly market-state log (quiet/active per pair)', 2),
  newsletter_archive_v1: L('Newsletter archive (issues + range-calibration score)', 3, { market: false }),
  funding_read_v1: L('Funding & leverage daily read record', 5),
  zq_path_v1: R('Fed-funds path (ZQ)', 1),
  cb_rate_futures_v1: R('Central-bank rate futures (IBKR)', 1),
  core_compare_log_v1: L('Core brain compare log, first shared copy (2026-12-02 only; superseded by core_compare_log_<dataset>, read once to carry it across)', 365, { market: false }),
  xccy_basis_v1: R('Cross-currency basis inputs: CME FX futures + spot (IBKR)', 1),
  bond_fut_m5_v1: R('Bond futures, 5-minute bars over the last 10 days (IBKR), same contracts as bond_fut_m15_v1', 1),
  bond_fut_m15_v1: R('Bond futures, 15-minute bars (IBKR): US 2/5/10/30-year, Bund, Schatz, Gilt; in the place of the OANDA bond CFDs that stopped on 2026-12-04', 1),
  xccy_basis_hist: R('Cross-currency basis daily history (bp)', 3, { market: false }),
  options_skew_v1: R('Options skew: risk reversals, butterflies, ATM vol (IBKR)', 1),
  options_skew_hist: R('Options skew daily history', 3, { market: false }),
  index_book_ibkr_spx_v1: R('SPX option chain from IBKR (laptop pull; the IV smile and dealer map when Cboe refuses)', 1),
  index_book_ibkr_ndx_v1: R('NDX option chain from IBKR (laptop pull; the IV smile and dealer map when Cboe refuses)', 1),
  index_book_ibkr_rut_v1: R('RUT option chain from IBKR (laptop pull; the IV smile and dealer map when Cboe refuses)', 1),
  index_book_ibkr_spy_v1: R('SPY option chain from IBKR (laptop pull; the IV smile and dealer map when Cboe refuses)', 1),
  index_book_ibkr_qqq_v1: R('QQQ option chain from IBKR (laptop pull; the IV smile and dealer map when Cboe refuses)', 1),
  index_book_ibkr_iwm_v1: R('IWM option chain from IBKR (laptop pull; the IV smile and dealer map when Cboe refuses)', 1),
  terminal_stress_snaps_v1: R('Desk Terminal: first world-stress reading of each London day (Changed tab)', 1, { market: false }),
  analyst_scorecard_v1: L('Desk analyst scorecard: each analyst\'s calls scored per morning (written after the evening score on days with a desk run)', 5),
  desk_paper_record_v1: L('Desk paper trades: the trade watcher\'s alerts traded on their own rules, one summary per day (written after the evening score; description, not the scored test)', 5),
  yield2y_daily_v1: R('2y government yields, 8 currencies, daily from US Treasury (FRED fallback) / ECB (+ Bundesbank 2y Bund point as a change-based estimate source) / BoE / MoF / SNB / BoC / RBA (js/yield2y.js): the swing book\'s 2y rule input and the bias engine\'s policy fallback', 1),
  desk_bias_process_index: R('Desk Bias Process: index of the write-once morning issues desk_bias_process_<date> (06:00-06:30 London, weekdays; js/deskBiasProcess.js, plans/DESK_BIAS_PROCESS_SPEC.md)', 1),
  fundabias_log_index: L('FundaBias log: the dates with owner-logged FundaBias readings (fundabias_log_<date>, POST /api/fundabias-log; written only when the owner logs)', 30, { market: false }),
  bias_engine_v2_index: R('Bias Engine V2 (shadow): index of the write-once records bias_engine_v2_<date> and snapshots bias_engine_v2_snap_<date> (05:30-06:00 London, weekdays; js/biasEngineV2.js, plans/archive/BIAS_ENGINE_V2_SPEC.md)', 1),
  bias_engine_index: R('Bias engine: index of the write-once morning issues bias_engine_<date> (05:30-06:00 London, weekdays; js/biasEngine.js, plans/BIAS_ENGINE_SPEC.md)', 1),
  thesis_reality_v1: L('Morning thesis vs evening reality: the book\'s claims laid against the day (written after the evening score on days with a desk run)', 5),
  cb_speech_log_v1: L('Central-bank speech log: each speech scored on the statement scale (js/cbSpeeches.js)', 7, { market: false }),
  release_surprise_log_v1: L('Live surprise reader: high-impact prints, their surprise and playbook (js/surpriseReader.js)', 7),
  published_check_v1: S('The check after publishing: the last Letter page and same-number checks, and which faults were already told (js/jarvis/publishedCheck.js)', 1, { market: false }),
  desk_alerts_v1: S('Desk alerts: state per watched board, carry/vol history and the alert log (js/deskAlerts.js)', 1, { market: false }),
  desk_news_record_v1: L('News wire reaction record: each read tier-1/2 headline\'s +5 / +30 min move against its read, and the breaking-alert dedupe (js/newsImpact.js; description, not a signal)', 3),
  release_reaction_log_v1: L('Release reactions: each live high-impact print\'s actual +30 min / +4 h move against what history expects (js/releaseReaction.js)', 7),
  chain_stats_v1: R('Chain transmission statistics: correlation, lead/lag, divergence per link (js/chainStats.js); context, not a signal', 1, { market: false }),
  research_pod_sessions: R('Research pod sessions', 8, { market: false }),
  research_pod_library: R('Research pod proposal library', 8, { market: false }),
  research_pod_feedback: R("Research pod: the owner's marks on proposals", 60, { market: false }),
  research_pod_cards: R('Research pod system cards and reviews', 60, { market: false }),
  research_pod_threads: R('Research pod: the conversation on each proposal', 60, { market: false }),
  research_cases: R('Research cases: one per question to the pod, its rounds and the Head of Research reviews (js/researchCase.js)', 8, { market: false }),
  research_images: R('Research pictures: the vision reading of each picture attached to a research question (js/researchImages.js; bytes in R2 research/images/)', 60, { market: false }),
  research_pod_dossiers: L("Literature desk: dossiers on the owner's hypotheses and paper reviews", 60, { market: false }),
  research_pod_queue: L('Literature desk: the reading backlog (reading list, SSRN manifest, 151, QuantConnect, uploads)', 30, { market: false }),
  library_state_v1: L('Paper Library: reading progress (Theory Lab merge rules), manual tags, MP3 briefing job state (js/libraryApi.js)', 60, { market: false }),
  library_librarian_v1: L('Paper Library librarian: model calls used against the hard cap of 400 (js/libraryLibrarian.js; one small DeepSeek call picks the papers for a question)', 60, { market: false }),
  research_intake_queue_v1: L('Research hub drop box: links, videos, pictures and text the owner dropped, waiting for the learn-intake skill (js/researchHub.js; marked done through /api/research-shared/queue/done)', 60, { market: false }),
  swing_marks_v1: L('Swing Pulls page: the swing highs and lows the owner marked and submitted (js/swingMarks.js; read back through /api/research-shared/swing-marks)', 60, { market: false }),
  research_room_talk_v1: L('Research rooms: short-remark model calls used against the hard cap of 300 (js/researchRoom.js; one small call per voice when a guest speaks or the table discusses)', 60, { market: false }),
  research_brief_v1: L('Research brief translator: model calls used against the hard cap of 100 (js/researchBrief.js; one small call turns a loose idea into a precise research brief)', 60, { market: false }),
  library_concepts_v1: L('Paper Library concept cards: model calls used against the hard cap of 400 and the content hashes already sent (js/libraryConcepts.js; the cards are private, in R2)', 60, { market: false }),
  library_figs_v1: L('Paper Library figure and table notes: model calls used against the hard cap and the papers done (js/libraryFigs.js; the notes per paper are in R2)', 60, { market: false }),
  library_math_v1: L('Paper Library equations: model calls used against the hard cap and the papers done (js/libraryMath.js; the LaTeX per paper is in R2)', 60, { market: false }),
  roe_registry_v1: L('Research Opportunity Engine: one summary per laptop scan run, keyed by run ID (js/roeStore.js; the run files are in R2 forward/roe/snapshots/)', 60, { market: false }),
  agent_settings_v1: L('Bot Config > Agents: the on/off switches for agent features (js/agentSettings.js), e.g. give the researchers the paper library', 60, { market: false }),
  research_pod_papers: R('Literature desk: the paper library (notes per paper, read weekly by the pod)', 8, { market: false }),
  research_pod_quicktests: L('Research lab quick tests: exploratory X-leads-Y checks run from the Desk Office (never banked)', 90, { market: false }),
  fx_fair_value_log_v1: R('Short-term FX fair value forward record (description only)', 2),
  system_reviews: R('Post-mortem panel reviews of each backtested system', 60, { market: false }),
  system_index: R('System store index (trade lists and tearsheets in R2 under systems/<id>/)', 60, { market: false }),
  shadow_trackers: R('Forward shadows: post-mortem filters scored on new live trades', 60, { market: false }),
  bot_system_map: R('Which backtested system each bot trades', 365, { market: false }),
  allocation_latest: R('The allocation committee\'s latest weekly review', 8, { market: false }),
  mpt_store_v1: R('MPT store', 3, { market: false }),
  spread_profile_v1: R('Spread profile', 3, { market: false }),
  vol_hit_rates: R('Vol-forecast hit rates', 1),
  event_vol_impact: R('Event vol impact', 35, { market: false }),
  session_stats: R('Session averages over five years (worked out again every 30 days)', 22),
  morning_brief_v1: R('Morning brief', 3, { market: false }),
  morning_brief_intel_v1: R('Market intelligence brief', 3, { market: false }),
  fred_data_v3: R('FRED dashboard snapshot', 1),
  hmm5m_trained_params: R('5-minute HMM trained params', 14, { market: false }),
  hmm5m_macro_context: R('5-minute HMM macro context', 1),
  trade_balance_v1: R('Trade balance engine', 35, { market: false }),
  national_stats_v1: R('Statistics-office series behind the release engines (last good copies)', 2, { market: false }),
  consumer_confidence_v1: R('Consumer confidence engine', 35, { market: false }),
  nq_qmr_validation: R('NQ QMR validation', 30, { market: false }),
  gold_perf_snapshot: R('Gold performance snapshot', 7, { market: false }),
  gold_optimiser_last: R('Gold optimiser last run', 30, { market: false }),
  gold_ml_params: R('Gold ML params', 30, { market: false }),
  egress_audit: R('Egress audit', 7, { market: false }),
  hedge_alerts_cache: R('Hedge alerts cache', 2, { market: false }),
  corr_terminal_v1: R('Correlations & hedges panel (terminal)', 2, { market: false }),
  // ── options / positioning archives ────────────────────────────────────────
  oi_store: R('OI store (FX + indices)', 1),
  oi_store_cmdty: R('OI store (commodities)', 1),
  oi_store_py: R('OI store (python capture)', 1),
  oi_history: R('OI history (60-day archive)', 1),
  oi_history_raw: R('OI raw archive', 1),
  oi_capture_freshness: R('OI capture freshness', 1),
  oi_expect_log: L('OI expectation log', 3),
  oi_sweep_last: L('OI sweep last', 30, { market: false }),
  range_line_oi: R('Range-line OI levels', 1),
  cboe_snap_v1: R('CBOE snapshot', 3, { market: false }),
  oi_shadow_v1: R('OI shadow', 3),
  oi_hold_calibration: R('OI hold calibration', 14, { market: false }),
  oi_ripple_log: L('OI ripple log', 3),
  cot_data: R('COT positioning', 8, { market: false }),
  cot_series_v2: R('COT series', 8, { market: false }),
  cot_extremes_v3: R('COT extremes', 8, { market: false }),
  cot_factor_history_v1: R('COT factor history', 8, { market: false }),
  oanda_book_history_v1: R('OANDA retail book history', 1),
  oanda_financing_history: R('OANDA financing history', 1),
  gold_etf_flow_history: R('Gold ETF flow history', 1),
  // ── forward-test logs ─────────────────────────────────────────────────────
  fwd_fade_log: L('Fade forward log', 3),
  fwd_fade_meta: R('Fade forward meta', 3),
  cone_fwd_log: L('Cone forward log', 3),
  cone_fwd_meta: R('Cone forward meta', 3),
  level_engine_fwd_log: L('Level engine forward log', 3),
  level_engine_bot_state: S('Level engine state', 3),
  cog_signal_log: L('COG signal log', 14),
  cog_shadow_log: L('COG shadow log', 14),
  hedge_audit_log: L('Hedge audit log', 14),
  nq_qmr_status: S('NQ QMR status', 14),
  nq_qmr_audit: L('NQ QMR audit', 14),
  spx_qmr_status: S('SPX QMR status', 14), dow_qmr_status: S('DOW QMR status', 14), dax_qmr_status: S('DAX QMR status', 14),
  journal_store: L('Trade journal', 60),
  // ── bots: plans, state, logs (event-driven: loose bounds) ─────────────────
  policy_v2: S('Telegram policy v2', 7), ledger_v2: L('Telegram ledger v2', 14), policy_v2_status: S('Telegram policy status', 7),
  regime_bot_v7_audit_log: L('Regime bot v7 audit', 30),
  gold_v2_trades: L('Gold v2 trades', 30),
  confluence_bot_trades: L('Confluence bot trades', 30), confluence_trade_log: L('Confluence trade log', 30),
  volatility_bot_plan: R('Volatility bot plan', 3), volatility_bot_audit_log: L('Volatility bot audit', 14),
  volatility_bot_v2_plan: R('Volatility bot v2 plan', 3), volatility_bot_v2_state: S('Volatility bot v2 state'),
  volatility_bot_v2_trade_log: L('Volatility bot v2 trades', 30), volatility_bot_v2_decision_log: L('Volatility bot v2 decisions', 14),
  volatility_bot_v2_drift_history: L('Volatility bot v2 drift', 14),
  volatility_bot_v3_state: S('Volatility bot v3 state'), volatility_bot_v3_trade_log: L('Volatility bot v3 trades', 30),
  volatility_bot_v3_decision_log: L('Volatility bot v3 decisions', 14),
  yield_spread_plan: R('Yield-spread plan', 3, { market: false }), yield_spread_audit: L('Yield-spread audit', 30),
  range_line_bot_plan: R('Range-line bot plan', 3), range_line_confluence: R('Range-line confluence', 3),
  range_line_bot_audit_log: L('Range-line bot audit', 14), range_line_trade_log: L('Range-line trades', 30),
  oi_bot_zones: R('OI bot zones', 2), oi_bot_trade_log: L('OI bot trades', 14), oi_bot_state: S('OI bot state'),
  oi_vol_bot_zones: R('OI-Vol bot zones', 2), oi_vol_bot_trade_log: L('OI-Vol bot trades', 14), oi_vol_bot_state: S('OI-Vol bot state'),
  oi_conf_bot_trade_log: L('OI-Conf bot trades', 30), oi_conf_bot_state: S('OI-Conf bot state', 30),
  fib_atlas_bot_plan: R('Fib Atlas bot plan', 3), fib_atlas_bot_state: S('Fib Atlas bot state'),
  fib_atlas_bot_trade_log: L('Fib Atlas bot trades', 30), fib_atlas_bot_decision_log: L('Fib Atlas bot decisions', 14),
  fib_atlas_bot_v2_state: S('Fib Atlas v2 state'), fib_atlas_bot_v2_trade_log: L('Fib Atlas v2 trades', 30),
  fib_atlas_bot_v2_decision_log: L('Fib Atlas v2 decisions', 14),
  motif_bot_plan: R('Motif bot plan', 3), motif_bot_state: S('Motif bot state'),
  motif_bot_decision_log: L('Motif bot decisions', 14), motif_bot_spread_stats: R('Motif bot spread stats', 7, { market: false }),
  signal_copier_state: S('Signal Copier state'), signal_copier_decision_log: L('Signal Copier decisions', 14),
  signal_copier_signals: L('Signal Copier signal outcomes (COG template)', 14),
  signal_copier_backfill_report: L('Signal Copier history parse report', 120, { market: false }),
  // ── user-entered configuration (present/absent only) ──────────────────────
  surprise_alert_config: C('Surprise alert config'), oi_auto_target: C('OI auto-target toggle'), cot_urls: C('COT report URLs'),
  cot_url: C('COT report URL'), caps: C('Proximity caps'), daily_watchlist: C('Daily watchlist'),
  regime_bot_config: C('Regime bot config'), regime_bot_v2_config: C('Regime bot v2 config'), regime_bot_v7_config: C('Regime bot v7 config'),
  bot_config: C('Bot config'), backtestsystem_live_config: C('Backtest system config'), gold_bot_config: C('Gold bot config'),
  gold_v2_config: C('Gold v2 config'), confluence_bot_config: C('Confluence bot config'), tg_v2_alert_cfg: C('Telegram v2 alert config'), tg_master_all: C('Telegram master switch: all messages on/off (js/telegramGuard.js)'),
  news_channel_v1: X('Shared news channel: its own bot token and channel (js/newsChannel.js; never read by the health check)'),
  tg_v2_config: C('Telegram v2 config'), tg_vollevel_config: C('Vol-level Telegram config'), vol_level_alert_cfg: C('Vol-level alert config'),
  dyn_anchor_config: C('Dynamic anchor config'), macro_equity_config: C('Macro equity config'), volatility_bot_config: C('Volatility bot config'),
  yield_spread_config: C('Yield-spread config'), range_line_bot_config: C('Range-line bot config'), oi_bot_config: C('OI bot config'),
  oi_vol_bot_config: C('OI-Vol bot config'), oi_conf_bot_config: C('OI-Conf bot config'), volatility_bot_v2_config: C('Volatility v2 config'),
  volatility_bot_v3_config: C('Volatility v3 config'), fib_atlas_bot_config: C('Fib Atlas bot config'), fib_atlas_bot_v2_config: C('Fib Atlas v2 config'),
  signal_copier_config: C('Signal Copier config'),
  motif_bot_config: C('Motif bot config'), nq_qmr_config: C('NQ QMR config'), nav_layout: C('Navigation layout'), desk_layouts: C('Desk Terminal shared layouts'), scratchpad_notes: C('Scratchpad notes'),
  // ── credentials (never read) ──────────────────────────────────────────────
  tg_config: X('Telegram credentials'), hedge_signal_tg: X('Hedge-signal Telegram credentials (sender retired 2026-11-06)'), regime_bot_credentials: X('Regime bot credentials'),
  regime_bot_v2_credentials: X('Regime bot v2 credentials'), regime_bot_v7_credentials: X('Regime bot v7 credentials'),
  bot_credentials: X('Bot credentials'), backtestsystem_credentials: X('Backtest system credentials'), gold_v2_credentials: X('Gold v2 credentials'),
  confluence_bot_credentials: X('Confluence bot credentials'), dyn_anchor_credentials: X('Dynamic anchor credentials'),
  macro_equity_credentials: X('Macro equity credentials'), volatility_bot_credentials: X('Volatility bot credentials'),
  yield_spread_credentials: X('Yield-spread credentials'), range_line_bot_credentials: X('Range-line bot credentials'),
  oi_bot_credentials: X('OI bot credentials'), oi_vol_bot_credentials: X('OI-Vol bot credentials'), oi_conf_bot_credentials: X('OI-Conf bot credentials'),
  volatility_bot_v2_credentials: X('Volatility v2 credentials'), volatility_bot_v3_credentials: X('Volatility v3 credentials'),
  fib_atlas_bot_credentials: X('Fib Atlas bot credentials'), fib_atlas_bot_v2_credentials: X('Fib Atlas v2 credentials'),
  motif_bot_credentials: X('Motif bot credentials'),
  signal_copier_credentials: X('Signal Copier MT5 credentials'), signal_copier_tg_credentials: X('Signal Copier Telegram credentials'),
};


// ── retired: stopped on purpose (owner, 2026-10-24: "mark the paused bots as retired"; 2026-12-03: "atlas bots fib and vol are turned off.
// Only things live are signal copier"). Listed, never alarming, on the Data Map and the data-health board. If one is switched back on,
// delete its key here and both watch it again.
const PAUSED = 'bot switched off (paused 2026-09-29); only the Signal Copier trades';
const OFF = 'bot switched off; only the Signal Copier trades (owner, 2026-12-03)';
const RETIRED = {
  oi_bot_state: OFF, oi_bot_trade_log: OFF, oi_vol_bot_state: OFF, oi_vol_bot_trade_log: OFF, oi_conf_bot_state: OFF, oi_conf_bot_trade_log: OFF,
  confluence_bot_trades: OFF, confluence_trade_log: OFF, range_line_trade_log: OFF, range_line_bot_audit_log: OFF,
  volatility_bot_v2_plan: PAUSED, volatility_bot_v2_state: PAUSED, volatility_bot_v2_trade_log: PAUSED,
  volatility_bot_v2_decision_log: PAUSED, volatility_bot_v2_drift_history: PAUSED,
  volatility_bot_v3_state: PAUSED, volatility_bot_v3_trade_log: PAUSED, volatility_bot_v3_decision_log: PAUSED,
  fib_atlas_bot_plan: PAUSED, fib_atlas_bot_state: PAUSED, fib_atlas_bot_trade_log: PAUSED, fib_atlas_bot_decision_log: PAUSED,
  fib_atlas_bot_v2_state: PAUSED, fib_atlas_bot_v2_trade_log: PAUSED, fib_atlas_bot_v2_decision_log: PAUSED,
  motif_bot_plan: PAUSED, motif_bot_state: PAUSED, motif_bot_decision_log: PAUSED, motif_bot_spread_stats: PAUSED,
  // 2026-12-28 (the Data status page listed both as "ours to fix"): neither has a writer any more
  bias_engine_v2_index: 'Bias Engine V2 switched off (owner, 2026-12-04: three biases is too many); its compute was deleted 2026-12-05 and the stored days stay readable',
  oi_shadow_v1: 'the Cboe comparison was switched off 2026-12-10 (owner yes): Cboe refuses the server',
  // 2027-01-01, from the sweep of the rows that had no date
  cboe_snap_v1: 'a daily comparison against Cboe, which has refused the server since November 2026 (last row 19 Nov); the option pages read the CME book',
  oi_history_raw: 'the old single file of raw option ladders, replaced by one file a day',
  ...Object.fromEntries(['spx', 'ndx', 'rut', 'spy', 'qqq', 'iwm'].map(k => [`index_book_ibkr_${k}_v1`, 'paused by the owner on 24 Dec 2026: the pull jammed the broker connection for every other job. It comes back when the rebuilt pull has passed a live run (scripts/rates_line/run_cb_expectations.bat; take this line out then)'])),
  nq_qmr_audit: 'the NQ-QMR gate has not been checked since 2026-08-03: ' + OFF,
};
for (const [k, why] of Object.entries(RETIRED)) if (STORES[k]) STORES[k] = { ...STORES[k], retired: why };
// ── on request: written when someone acts (a button, a page view, a hand entry), not on a schedule. An old last write is not a fault. ──
const ON_REQUEST = {
  cog_signal_log: 'C.OG calls are logged by hand on the COG page; it grows when an entry is added.',
  fwd_fade_log: 'Written when the Forward-Track refresh button is pressed; each press rescans every session since the last one, so nothing is lost between presses.',
  release_layer2_v1: 'Only the old release-why page reads it, and its laptop job is not scheduled.',
  fwd_fade_meta: 'Written with the fade forward log, on its refresh button.',
  // 2027-01-01, the rows with no date (owner: "lets fix the not knowing the past date"): who reads each was looked up in the code
  ...Object.fromEntries(['hmm5m_trained_params', 'gold_ml_params', 'gold_optimiser_last', 'gold_perf_snapshot', 'gold_v2_trades', 'nq_qmr_status', 'spx_qmr_status', 'dow_qmr_status', 'dax_qmr_status', 'nq_qmr_validation', 'regime_bot_v7_audit_log', 'volatility_bot_audit_log', 'yield_spread_audit', 'cot_data', 'core_compare_log_v1', 'ledger_v2', 'journal_store'].map(k => [k, 'An older tool\u2019s record. No Desk Terminal page reads it.'])),
  ...Object.fromEntries(['research_pod_papers', 'research_pod_queue', 'research_cases', 'research_intake_queue_v1', 'research_pod_quicktests', 'research_images', 'research_pod_library', 'research_pod_cards', 'research_pod_threads', 'research_pod_feedback', 'swing_marks_v1', 'system_reviews', 'system_index', 'bot_system_map', 'fundabias_log_index', 'desk_shared_reads_v1', 'hedge_audit_log'].map(k => [k, 'Written when someone uses it, not on a schedule.'])),
  research_pod_sessions: 'Written when someone runs the research pod; it has no schedule.',
  terminal_stress_snaps_v1: 'Written the first time the Desk Terminal reads its What Changed tab each London day; a day nobody opens it has no snapshot.',
};
for (const [k, why] of Object.entries(ON_REQUEST)) if (STORES[k]) STORES[k] = { ...STORES[k], onRequest: why };
// written by a hand-run research job or on rare events, not weekly: a loose bound, not an alarm
for (const k of ['policy_v2', 'policy_v2_status', 'ledger_v2']) if (STORES[k]) STORES[k] = { ...STORES[k], cadenceDays: 120 };
if (STORES.cot_factor_history_v1) STORES.cot_factor_history_v1 = { ...STORES.cot_factor_history_v1, cadenceDays: 120 };

/**
 * FEED-shaped entries for js/dataFeeds.js, one per readable store (record / log / state) that the registry
 * describes and that does not already have a hand-written feed with a kvStamp.
 */
export function storeFeeds(already = new Set()) {
  return Object.entries(STORES)
    .filter(([key, s]) => ['record', 'log', 'state'].includes(s.kind) && !already.has(key))
    .map(([key, s]) => ({
      id: `store:${key}`, name: s.label, provider: 'KV (permanent)', category: 'records',
      purpose: s.kind === 'record' ? 'A record or model output a job rewrites on a schedule; its last write is the health signal.'
        : s.kind === 'log' ? 'An append-only log written when something happens; shown with its last write.'
        : 'A bot or engine working state, rewritten on every tick while it runs.',
      store: `KV ${key}`, refresh: `${s.kind}, expected within ${s.cadenceDays} day${s.cadenceDays === 1 ? '' : 's'}`,
      kvStamp: { key, cadenceDays: s.cadenceDays, market: s.market !== false },
      ...(s.retired ? { retired: s.retired } : {}),
      ...(s.onRequest ? { onRequest: s.onRequest } : {}),
    }));
}

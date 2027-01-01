# plans/: which file is current

Start with `plans/OWNER_DECISIONS.md`. A decision there beats anything in a plan, a handoff or a summary. Then use the
**Current** file for your area. **Reference** files are older designs and reviews that code or preregs still link to: read
them for background, never as the latest word. `plans/archive/` is history (dated reviews, audits, old handoffs, proposals
that were never taken up). Each archived file carries a banner saying so.

When you add a plan, add its row here. When a plan is replaced, move the old one to `plans/archive/`, add the banner, and
update every `plans/NAME.md` link to `plans/archive/NAME.md`. `REPO_MAP.md` (root, built by `node scripts/build_repo_map.mjs`)
lists any plan that is missing from this page.

| Area | Current | Reference (older, still linked) |
|---|---|---|
| Standing decisions | `OWNER_DECISIONS.md` | |
| Desk Terminal | `DESK_TERMINAL_HANDOFF.md` (start here), `DESK_TERMINAL_ISSUES.md`, `TERMINAL_BUILD_LIST.md`, `SITE_MAP.md` | `TIME_MACHINE.md`, `INFO_MAP.md` |
| Core brain (layers, one true analysis) | `CORE_BRAIN_ARCHITECTURE.md` (rules, tracker, dated log), `CORE_BRAIN_HANDOFF.md` | `STATE_ENGINES_SPEC.md`, `TECHNICAL_ENGINE_PLAN.md` |
| Macro bias | the daily macro bias: `js/core/macroBias.js`, `forge/MACRO_BIAS_FORWARD_PREREG.md` (see OWNER_DECISIONS 2026-12-30) | `BIAS_ENGINE_SPEC.md`, `DESK_BIAS_PROCESS_SPEC.md`, `DAILY_BIAS_REVIEW.md`, `BIAS_BACKTEST_DATA.md`, `MACRO_HORIZON_CONTRACT.md` |
| Swing engine | `SWING_ENGINE_BRIEF.md` (owner's brief) | `SWING_ENGINE_EVIDENCE_MAP.md` |
| Vol research | OWNER_DECISIONS rows from 2026-12-29 (reset to C.OG's multi-horizon surface) govern; record in `volatilityExhaustion/README.md`; `VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` | `VOL_EXHAUSTION_RUNBOOK.md`, `vol-layer/`, `EXHAUSTION_TRADING_SYSTEM_PLAN.md` |
| Gold line system | `JORDAN_STEPS.md` | `GOLD_CONTINUATION_PARKED.md` (parked) |
| Levels | `LEVEL_ENGINE_ROADMAP.md` | `LEVEL_REGISTRY_V1.md` |
| Auction-market systems (13 untested ideas) | `AUCTION_PLAYBOOK.md` | |
| Research process | `RESEARCH_REGISTER.md`, `MISC_STUDIES.md`, `RESEARCH_QA_PRECISION.md` | `RESEARCH_QA_SWEEP.md`, `RESEARCH_ROOMS.md`, `RESEARCH_OPPORTUNITY_ENGINE.md`, `PAPER_LIBRARY.md`, `MACRO_DIRECTION_RESEARCH_PROPOSAL.md`, `FORECAST_INFORMATION_ROADMAP.md` |
| Market stats, multiverse | `MARKET_STATS_BOOK.md`, `MULTIVERSE_ENGINE.md` | `MARKET_STATE_ENGINE_PLAN.md` |
| Helix (videos, Letter, podcast) | `HELIX_PROGRAMME_MAP.md`, `HELIX_IMPROVEMENTS.md` | `NEWSLETTER_MAGAZINE.md`, `NEWSLETTER_TERMINAL_V2.md`, `DESK_ANALYST_PIPELINE.md` |
| Data and feeds | `DATA_ASSET_MAP.md`, `FEED_COVERAGE.md`, `DATA_CAPTURE_G10.md`, `LAPTOP_TASKS.md` | `DATA_SPEC.md`, `DATA_REVIEW.md`, `DATA_AGENT.md`, `KNOWLEDGE_AND_MONITORS.md`, `SPREADS_AND_RATIOS.md` |
| Forecaster lessons track | `FORECASTER_SYSTEM_BLUEPRINT.md` | `LESSON_COMPLIANCE_REVIEW.md`, `LAYER_INTERFACES.md`, `SIZING_RULE.md`, `STYLIZED_FACTS.md`, `ROBUSTNESS.md`, `SEARCH_BREADTH.md`, `ml-ppo.md` |
| Rates vs Nasdaq (C.OG idea, Oct) | | `RATES_NASDAQ_WORKLOG.md`, `RATE_DIFF_NQ_LEADLAG_PLAN.md`, `STUDY_BOOK_2026-10-08.md` |
| Working with Claude | `GLOSSARY.md` (the owner's words), `CORRECTION_BASELINE.md` (how often the owner had to correct a session; the rule to re-measure) | `PLANS_AUDIT_2026-12-31.md` (stale claims in the plans, with evidence), `DOC_TIDY_PROPOSAL_2026-12-31.md` (the 85 documents archived) |
| Parked ideas | | `PORTFOLIO_PROTECTION_PARKED.md`, `GRANULAR_INGREDIENTS_BACKTEST_GENERATOR.md` |

## Archive (moved 2026-12-31)

Dated reviews and audits: `DELIVERY_AUDIT_2026-11-16`, `VERIFICATION_SWEEP_2026-11-17`, `NEWSLETTER_AUDIT_2026-10-24`,
`REPO_REVIEW_2026-10-31`, `FEED_REVIEW_2026-10-22`, `DATA_USE_REVIEW`, `ENGINE_DATA_MAP` (replaced by `DATA_ASSET_MAP`),
`BLOOMBERG_GAP_REVIEW`, `RESEARCH_AGENTS_REVIEW_2026-12-12`, `RETROSPECTIVE_BUY_HOLD_2026-10-25`, `VF3_STAGE_A_AUDIT`,
`PROFITABILITY_IMPROVEMENTS` (June 2026).
Old handoffs and checkpoints: `HANDOFF_2026-12-06_NEWSLETTER_PODCAST`, `LESSON_TRACK_CHECKPOINT_L05`, `WEEK_BEFORE_LESSON_4`,
`LIVE_RANGE_HISTORY_BRIEF`, `TERMINAL_CONSOLIDATION_PLAN`, `NEWSLETTER_EVENING_V2`.
Proposals not taken forward: `DESK_MORNING_BIAS_CARD`, `BIAS_PROCESS_WIDENING_PLAN`, `NINJATRADER_AUTOMATION_PROPOSAL`,
`CONSENSUS_AND_CB_PROBABILITIES_OPTIONS`, `ROE_TODO` (owner actions for the research engine, last updated 2026-11-09; checked 2026-12-31: done, the ROE runs every weekday at 08:15),
`RULES_FILE_FULL_2026-12-31` (the 787-line `MD files/CLAUDE.md` before it was cut to the rules still in force),
`ROOT_CLAUDE_FULL_2026-12-31` (the root `CLAUDE.md` with the incident history behind each rule),
`SITE_MAP_2026-11-22` (the hand-kept page list from `MD files/`, replaced by the generated `PAGE_MAP.md`; not the Desk Terminal design `plans/SITE_MAP.md`, which is current),
`LEGO_MODULES_2026-11-01` (the hand-kept brick registry from `MD files/`, replaced by the generated `MODULE_MAP.md`).
Found out of date as a whole by the plans audit (`PLANS_AUDIT_2026-12-31.md`; owner: "1,2 archive"): `TERMINAL_FLOW_REVIEW`, `LESSON_TARGET_REBUILD_PLAN`, `BIAS_ENGINE_V2_SPEC`, `NAV_REVIEW_2026-11-15`, `DATA_AND_INTEGRATION_TRACKER`, `DIRECTION_RESEARCH_PROGRAMME`, `QUANT_SYSTEM_BUILD_PLAN`, `core_duplicate_reads`, `VOL_TERM_STRUCTURE_HANDOFF`, `ANALYSIS_2_ROADMAP`, `GOLD_LINE_SYSTEM_HANDOFF`, `SESSION_AWARE_FORECAST_SPEC`, `BIAS_RESEARCH_SYNTHESIS`, `ONE_DESK_BIAS`.

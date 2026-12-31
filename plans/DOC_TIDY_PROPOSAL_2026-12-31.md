# Loose documents: what to keep and what to archive (for the owner to approve)

Proposal of 2026-12-31 (owner: "Yes" to listing the loose documents before anything is moved). **Approved and done 2026-12-31** (owner: "yes move all 85 to archive"): all three groups are now in `archive/docs/`. Covers the 294 documents in the root folder, `MD files/` and `plans/` (not `plans/archive/`).

**Archive** means: move into `archive/docs/` (one README there says it is history, never guidance), and rewrite any mention of it in other files to the new path. Nothing is deleted; git keeps every version.

**Kept (209):** everything that code or a test reads, everything `plans/README.md` lists as current, the generated maps, and recent working notes (BUG_LIST, ENV_VARS, TRADING_SAFETY_LAYER, the lesson notes such as jay_pivot_method and GOLD_CHART_STRATEGY). `august analysis.md` and `DATA_RECONCILIATION.md` stay because a script and a test read them. `plans/DESK_TERMINAL_REVIEW_2026-12-31.md` belongs to the Desk Terminal session and is left alone.

## Group 1: archive. Nothing mentions them anywhere (34)

| Document | Last changed | Lines | Mentioned in other files |
|---|---|---|---|
| `MD files/AGROVOL_SEASONAL_VOL_CONCEPT.md` | 2026-06-27 | 202 | 0 |
| `MD files/AI_ANALYSIS_INTEGRATION_GUIDE.md` | 2026-06-21 | 214 | 0 |
| `MD files/BACKTEST_FEATURES.md` | 2026-06-21 | 402 | 0 |
| `MD files/BACKTEST_PYTHON_MODEL.md` | 2026-05-06 | 766 | 0 |
| `MD files/Backtest Strategy.md` | 2026-05-03 | 602 | 0 |
| `MD files/Beta_design idea.md` | 2026-05-26 | 456 | 0 |
| `MD files/CLAUDE_CODE_BOT_BRIEF.md` | 2026-06-21 | 265 | 0 |
| `MD files/CLAUDE_CODE_FIXES.md` | 2026-05-09 | 1919 | 0 |
| `MD files/CLAUDE_CODE_PROMPT.md` | 2026-06-21 | 779 | 0 |
| `MD files/COT_EXTREMES_RUNBOOK.md` | 2026-06-14 | 199 | 0 |
| `MD files/DATA MODDELING.md` | 2026-05-03 | 564 | 0 |
| `MD files/DIVERSIFICATION_EXPLORER_BUILD.md` | 2026-06-21 | 728 | 0 |
| `MD files/ENHANCEMENT_IMPLEMENTATION_SPEC.md` | 2026-06-21 | 521 | 0 |
| `MD files/FIB_ATLAS_NEW_PAIR_CHECKLIST.md` | 2026-09-28 | 115 | 0 |
| `MD files/FUTURE_FIX_VOL_ESTIMATOR.md` | 2026-08-01 | 75 | 0 |
| `MD files/I1_I5_INTRADAY_STRATEGIES.md` | 2026-06-14 | 580 | 0 |
| `MD files/LEGO_UTILISATION_REVIEW_2026-07.md` | 2026-08-01 | 361 | 0 |
| `MD files/NASDAQ_LIQUIDITY_CONTINUATION.md` | 2026-08-01 | 171 | 0 |
| `MD files/OI_LEVEL_PIPELINE.md` | 2026-08-27 | 193 | 0 |
| `MD files/OI_PIPELINE_BUILD_RECIPE.md` | 2026-08-20 | 558 | 0 |
| `MD files/OTC_FORECAST_IMPLEMENTATION.md` | 2026-05-09 | 396 | 0 |
| `MD files/RANGE_EXTENSION_DECISIONS.md` | 2026-08-01 | 56 | 0 |
| `MD files/REGRESSION_ANALYSIS_COURSE_REFERENCE.md` | 2026-05-03 | 564 | 0 |
| `MD files/SESSION_WINDOW_STRATEGY_COMPARISON.md` | 2026-09-12 | 378 | 0 |
| `MD files/SIX_WEEK_REVIEW.md` | 2026-09-21 | 67 | 0 |
| `MD files/SYSTEMATIC_TRADING_IMPLEMENTATION_GUIDE.md` | 2026-06-21 | 1992 | 0 |
| `MD files/TRADING_LOGIC_ANALYSIS.md` | 2026-08-01 | 597 | 0 |
| `MD files/TRADING_LOGIC_ANALYSIS_V2.md` | 2026-08-01 | 409 | 0 |
| `MD files/TREND_EMA_AB_FINDINGS.md` | 2026-08-01 | 145 | 0 |
| `MD files/VOLATILITY_CLASSIFIER_DESIGN.md` | 2026-08-01 | 392 | 0 |
| `MD files/WAVETREND_PANE_IMAGE_BRIEF.md` | 2026-08-01 | 363 | 0 |
| `MD files/backtest-viewer-integration.md` | 2026-06-21 | 290 | 0 |
| `MD files/craigs_sniper_indicator_notes.md` | 2026-06-26 | 161 | 0 |
| `MD files/trading_model_builder_guide.md` | 2026-06-21 | 2268 | 0 |

## Group 2: archive. Only one or two other old documents mention them; no code reads them; untouched since September or earlier (40)

| Document | Last changed | Lines | Mentioned in other files |
|---|---|---|---|
| `MD files/Backtest handover.md` | 2026-05-03 | 964 | 1 |
| `MD files/CLAUDE_HANDOVER.md` | 2026-05-04 | 322 | 1 |
| `MD files/COT_INTEGRATION_NOTES.md` | 2026-05-03 | 272 | 1 |
| `MD files/DYNAMIC_BOOK_ALLOCATION_SCOPE.md` | 2026-06-18 | 81 | 1 |
| `MD files/EDUCATION_SYSTEMS_REVIEW.md` | 2026-08-01 | 312 | 2 |
| `MD files/ESTIMATOR_CHANGE_LOG.md` | 2026-06-18 | 319 | 2 |
| `MD files/FORECASTER_OPTIMIZER_RESULTS_LOG.md` | 2026-06-23 | 102 | 2 |
| `MD files/FORECAST_MARKUP_TRADING_GUIDE.md` | 2026-06-26 | 381 | 2 |
| `MD files/FUTURE_BUILD.md` | 2026-08-01 | 317 | 1 |
| `MD files/Fxmacro dashboard handover.md` | 2026-06-21 | 279 | 1 |
| `MD files/INTEGRATION_GUIDE.md` | 2026-05-03 | 422 | 2 |
| `MD files/MACRO_DEEP_DIVE_2026-07.md` | 2026-08-01 | 153 | 2 |
| `MD files/OI_ANALYSER_HANDOVER.md` | 2026-06-21 | 236 | 1 |
| `MD files/OI_LOCAL_REGIME_FORWARD_TEST_PLAN.md` | 2026-08-20 | 106 | 1 |
| `MD files/P1_MACRO_EQUITY.md` | 2026-06-14 | 235 | 2 |
| `MD files/P2_P7_PORTFOLIO_STRATEGIES.md` | 2026-06-14 | 460 | 1 |
| `MD files/P8_VIX_VOL_CARRY.md` | 2026-06-19 | 194 | 2 |
| `MD files/PROJECT_STATUS.md` | 2026-08-01 | 137 | 2 |
| `MD files/PTJ_TRADING_LESSONS.md` | 2026-08-01 | 121 | 1 |
| `MD files/QUICK_REFERENCE.md` | 2026-06-21 | 156 | 1 |
| `MD files/REAL_YIELD_SURPRISE_TEST.md` | 2026-08-01 | 128 | 1 |
| `MD files/REGIME_CONFLUENCE_DASHBOARD_HANDOVER.md` | 2026-05-03 | 473 | 1 |
| `MD files/SHORT_HORIZON_DIRECTION_MODEL.md` | 2026-08-02 | 315 | 2 |
| `MD files/SNIPER_INDICATOR_MARKUP_VALIDATION.md` | 2026-05-28 | 457 | 1 |
| `MD files/STAT_ARB_AUDIT.md` | 2026-08-01 | 458 | 2 |
| `MD files/TECH_DEBT_REMEDIATION_PLAN.md` | 2026-08-02 | 276 | 1 |
| `MD files/TELEGRAM_ENTRY_GRADING.md` | 2026-08-01 | 363 | 1 |
| `MD files/V2_AB_RERUN_2026-07.md` | 2026-08-01 | 145 | 2 |
| `MD files/VOLATILITY_IMPLEMENTATION_GUIDE.md` | 2026-05-03 | 440 | 2 |
| `MD files/VOL_ESTIMATOR_DRIFT.md` | 2026-08-01 | 65 | 2 |
| `MD files/VOL_FORECASTER_REFERENCE.md` | 2026-06-21 | 285 | 1 |
| `MD files/WEEKLY_VOL_RANGE_FORECAST_GUIDE.md` | 2026-06-12 | 184 | 2 |
| `MD files/asia fib.md` | 2026-08-01 | 405 | 1 |
| `MD files/asia_range_extension_lesson.md` | 2026-06-26 | 86 | 1 |
| `MD files/fibonacci_retracement_guide.md` | 2026-06-26 | 137 | 1 |
| `MD files/inverted_yield_curve_notes.md` | 2026-06-21 | 331 | 1 |
| `MD files/regimev2-fixes.md` | 2026-08-01 | 171 | 1 |
| `MD files/to do.md` | 2026-08-10 | 179 | 1 |
| `MD files/trading_lessons_reference.md` | 2026-06-21 | 1188 | 2 |
| `OI System Quant Review Aug 2026.md` | 2026-08-25 | 493 | 2 |

## Group 3: archive. Old hand-written overviews and August reviews that the generated maps replace, and that can mislead a session that reads them (11)

| Document | Last changed | Lines | Mentioned in other files |
|---|---|---|---|
| `INDEX_DECOM_QUESTIONS.md` | 2026-08-24 | 175 | 3 |
| `MD files/CODEBASE_OVERVIEW.md` | 2026-12-31 | 375 | 8 |
| `MD files/FORECAST_WORKLOG.md` | 2026-08-01 | 110 | 4 |
| `MD files/Fib_STRATEGY_DOCUMENTATION.md` | 2026-06-21 | 1412 | 5 |
| `MD files/MASTER_STRATEGY_DOCUMENTATION.md` | 2026-06-21 | 1412 | 3 |
| `MD files/PLATFORM_REVIEW_2026-07.md` | 2026-08-01 | 371 | 5 |
| `MD files/PROJECT_MASTER_STATUS.md` | 2026-06-21 | 429 | 3 |
| `MD files/STRATEGY_INDEX.md` | 2026-06-21 | 116 | 7 |
| `PER_PAIR_VIEW_PROPOSAL.md` | 2026-08-24 | 258 | 4 |
| `august action plan.md` | 2026-12-31 | 202 | 3 |
| `deepseek August review.md` | 2026-12-31 | 233 | 1 |

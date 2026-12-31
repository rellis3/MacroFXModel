# Plans audit, 31 December 2026: what the code now contradicts

Owner, 2026-12-31: "Yes" to reading the plans in `plans/` and listing every claim the code now contradicts, with nothing changed until the owner has seen the list. **Nothing has been changed.**

How: 77 plans read by four readers working read-only, each claim checked against `plans/OWNER_DECISIONS.md`, the code and the generated maps, with evidence for every row. Left out: `OWNER_DECISIONS.md`, `README.md` and today's own files, and the Desk Terminal session's review document. Six findings were then checked again by hand. Five matched exactly. The sixth (the Research Rooms script path) is ambiguous wording, not wrong. Claims the readers could not verify are left out.

## Summary

- **153 stale claims** across the 77 plans.
- **14 plans out of date as a whole** (archive candidates). About 40 plans have a few stale lines. About 20 are current.

## Live on the site, not just in a plan (owner's call)

1. **The River's gold line leans one way.** The owner's 2026-12-14 decision for the multiverse is "how far only, never which way". `js/multiverseRoutes.js:160-175` still tilts the gold "chosen path" by the macro outlook's lean, and `js/terminal/riverDraw.js:86-96` explains the tilt on screen.

## Questions only the owner can answer

2. **Jordan's line-fade steps C and D.** `JORDAN_STEPS.md` steps C (poke size on NQ/6E) and D (re-running the EUR/JPY and 24-market scans) are still REGISTERED. The 2026-12-29 vol reset closes "blind or gated fades at median / 75th / 90th". Do C and D fall under that?
3. **The `oi-bots-level-placebo` study.** It was CLAIMED on 2 December, and the OI bots were switched off the next day. Park it or drop it?
4. **The paid bank text.** `education/bank-verbatim` holds 81 files of paid verbatim text. `DAILY_BIAS_REVIEW.md:242` says a decision on them is pending, and none is recorded.

## Plans out of date as a whole: archive candidates (14)

Proposal: move each to `plans/archive/` with a history banner, and update `plans/README.md`.

| Plan | Why it is out of date |
|---|---|
| `TERMINAL_FLOW_REVIEW.md` | Most of its proposals are built or overtaken (Deep dive tab, Back button, favourites, renames). |
| `LESSON_TARGET_REBUILD_PLAN.md` | Its end state (Daily Plan page, "chosen ★" lines) was overtaken by the owner's 28 and 30 Dec rows. |
| `BIAS_ENGINE_V2_SPEC.md` | V2 was switched off on 4 Dec and its compute deleted on 5 Dec. |
| `NAV_REVIEW_2026-11-15.md` | `PAGE_MAP.md` replaces it, and it calls `index.html` the site root. |
| `DATA_AND_INTEGRATION_TRACKER.md` | It calls the Cboe archive and the hedging record live; both have been off since 10 Dec. It says the OI copy in R2 is "not started", but it has been in use since 1 Nov. |
| `DIRECTION_RESEARCH_PROGRAMME.md` | P1, P2 and P6 are all banked, but it still lists them as untested or next. |
| `QUANT_SYSTEM_BUILD_PLAN.md` | Steps 3 and 4 are settled: one banked UNDERPOWERED, one abandoned by the owner. |
| `core_duplicate_reads.md` | A 4 Dec snapshot. Most of the datasets it lists are now adopted. |
| `VOL_TERM_STRUCTURE_HANDOFF.md` | Says "read this first" (6 Dec), but the 29 Dec reset governs and the book has run to §54. |
| `ANALYSIS_2_ROADMAP.md` | Its programme was closed by the 2026-12-29 vol reset. |
| `GOLD_LINE_SYSTEM_HANDOFF.md` | Still headlines "GOLD: VALIDATED" and +0.302R. The tick check showed that was intrabar lookahead (+0.08R), and the Evidence Book says "do not trade or quote this system". |
| `SESSION_AWARE_FORECAST_SPEC.md` | Never built, and its main test (a race to the band) is on the closed list. |
| `BIAS_RESEARCH_SYNTHESIS.md` | Its plan (P1-P5) is all run and banked, and the slow desk bias it recommends was replaced. |
| `ONE_DESK_BIAS.md` | Makes the desk run's rating the headline lean, which the owner's 22 Dec "one answer" decision rules out. |

Also: `GOLD_CONTINUATION_PARKED.md` needs a banner, because most of its list is now on the closed list.

## Plans to keep, with lines to correct

The rest are line-level fixes: a status line that still says "nothing built", a count or version that has moved, a next step already done, a bot named as live, a time or window that changed. They are listed below with evidence, plan by plan.

- `plans/README.md` lists three plans as Current that the readers found out of date: `GOLD_LINE_SYSTEM_HANDOFF`, `DATA_ASSET_MAP` and `HELIX_IMPROVEMENTS`.
- Two files belong to other workstreams; their rows are marked so the owning session fixes them:
  - `CORE_BRAIN_ARCHITECTURE` and `CORE_BRAIN_HANDOFF` belong to the core migration.
  - `DESK_TERMINAL_ISSUES` and `DESK_TERMINAL_HANDOFF` belong to the Desk Terminal session.

## Found on the way (gaps in the generated maps; fixed in the builder)

- The API map missed routes registered through small helper functions (`/api/regime-board`, `/api/credit-board` and others) and the ones the Cloudflare worker answers itself (`/api/quote`, `/api/kv/get`). These now show: 1,308 routes, up from 1,249.
- The `/api/library/*` family is mounted through a dispatcher (`server.js:7709`, `js/libraryApi.js`), so it is still not in the map.

---

# The four reports, with evidence for every row


## Report 1

### Plans audit 1: claims in 14 plans that the code or owner decisions now contradict (read-only, 2026-12-31)

Method: every backticked path in the 14 plans checked against `git ls-files`; status, live, next-step and count claims
checked against plans/OWNER_DECISIONS.md, PAGE_MAP.md, API_MAP.md, js/serviceFlags.js, js/core/registry.js,
js/terminal/tabRegistry.js and the code. In the long research book I checked the header, the status, next-step and "live"
lines only, not every historical entry. Claims I could not verify are left out. No file paths from
archive/docs/move_list.json (the 85 moved documents and 8 folders) are cited by any of the 14 plans.

### Verdict per plan

- VOL_TERM_STRUCTURE_RESEARCH_BOOK.md: **MOSTLY CURRENT** (stale header; three next-step or live lines overtaken by the owner's 29-31 Dec rows)
- DESK_BIAS_PROCESS_SPEC.md: **MOSTLY CURRENT** (the Desk Terminal tab it describes was removed on 2026-12-22; two prompt versions are old)
- TERMINAL_FLOW_REVIEW.md: **STALE** (most of its proposals have been built or overtaken; candidate to archive)
- RATES_NASDAQ_WORKLOG.md: **CURRENT** (an October worklog: the paths, the ratesRegime job and its 15-minute cadence, the routes and the cog-line data dates all check out)
- FORECASTER_SYSTEM_BLUEPRINT.md: **MOSTLY CURRENT**, close to stale (lesson count, trial count and layer-3 status are out of date; lessons 07 and 08 never folded in)
- MARKET_STATS_BOOK.md: **MOSTLY CURRENT** (one line says the page is not on the core yet; its own log says it is)
- LESSON_TARGET_REBUILD_PLAN.md: **STALE** in its end state (Daily Plan as the one product and the chosen lines as the one set were overtaken by the 28 and 30 Dec owner rows); its step record is history
- PORTFOLIO_PROTECTION_PARKED.md: **CURRENT** (each "repo already has" row checks out, e.g. DECISION_LOG_MAX_EVENTS = 50_000, SC[tag] comment, kill_switch only skips entries)
- RESEARCH_QA_PRECISION.md: **CURRENT** (the bank_result.mjs QA gate, findPrereg and the pinned test exist as described)
- BIAS_BACKTEST_DATA.md: **CURRENT** (all scripts exist; BUBA in js/macroCapture.js; no TONA/SARON in scripts/ibkr/contracts.py, as it says)
- SWING_ENGINE_BRIEF.md: **CURRENT** (RULES.thesisExit = 'shadow' and stopK 2.5 in js/core/swingBook.js:136,145; swing-book.html live)
- RESEARCH_ROOMS.md: **MOSTLY CURRENT** (one wrong script path)
- ROBUSTNESS.md: **CURRENT**
- LEVEL_REGISTRY_V1.md: **MOSTLY CURRENT** (CADCHF is no longer missing from the instrument registry)

### Contradictions

| plan | line | the claim | what is true now | evidence | suggested fix |
|---|---|---|---|---|---|
| VOL_TERM_STRUCTURE_RESEARCH_BOOK.md | 4 | "Status: **design**. Nothing has been run and no outcome data has been looked at." | 54 sections of run outcomes follow (through §54, 2026-12-16); results banked, engines live | same file §54 outcome line 3847; js/serviceFlags.js:294 `volLineEngine` | update the line: status = running/banked, governed by the OWNER_DECISIONS rows from 2026-12-29 |
| VOL_TERM_STRUCTURE_RESEARCH_BOOK.md | 2599-2604 | Reading: the second derivative "does tell a rising burst is about to peak ... an exit / stand-aside input"; next, send P2b, P2d and D2c to the forward scorer | Burst timing was later found to be recent vol (§38, line 2952), and D2c was never rerun (line 2955). The owner marked "speed, acceleration, burst timing, the peak flag and transition-as-lead" closed or withdrawn | plans/OWNER_DECISIONS.md row 2026-12-30 "Vol pages: text-only alignment fixes approved"; book lines 2952-2956 | mark as history: add "withdrawn 2026-12-30 (owner)" beside the reading and the next step |
| VOL_TERM_STRUCTURE_RESEARCH_BOOK.md | 2960-2961 | Next: "break-vs-fade payoff shapes at the lines by vol state, after costs" | Closed by the owner: "forecast-vs-fade geometry ... any new single-horizon exhaustion, barrier-race or payoff-geometry test" are never reopened without new evidence | OWNER_DECISIONS.md row 2026-12-29 "Vol research: reset to C.OG's original framing" | mark the next step as closed 2026-12-29 |
| VOL_TERM_STRUCTURE_RESEARCH_BOOK.md | 3348-3350 | The two retests (derivatives in volume time on NT8 futures; intraday implied speed and curvature) "remain the only untried readings of M4" | Volume time has been tried: banked CONTEXT, "adds nothing beyond clock-time gaps"; speed and acceleration closed on power grounds. S&P daily implied banked UNDERPOWERED; reopen only with intraday implied. The book does not mention either | js/deskEvidence.js:49 `vol-surface-volume-time` (context, 2026-12-30), :26 `implied-term-dislocation` (underpowered, 2026-12-31); OWNER_DECISIONS rows 2026-12-30 and 2026-12-31; `grep -i "volume-time\|implied-term" book` finds only lines 3315 and 3349 | update the line; add a short §55 pointer to the two banked entries and the owner rows |
| VOL_TERM_STRUCTURE_RESEARCH_BOOK.md | 3882 | Live: "every touch now shows through / rejected ... with an arrow" | Since 2026-12-31 the base-rate arrow is off by default behind a toggle; touches are circles sized by B% | vol-line-live.html:69 (`Arrow: off`), :138; commit 13eb4c9dc (2026-12-31); OWNER_DECISIONS row 2026-12-31 "vol-line-live" | update the line: the arrow is off by default (owner, 2026-12-31) |
| DESK_BIAS_PROCESS_SPEC.md | 80 | AI system prompt "versioned `process-ai-v1`" | The live prompt is `process-ai-v2` (the file's own size-only section, line 245, says so) | js/deskBiasProcess.js:25 `AI_PROMPT_VERSION = 'process-ai-v2'` | update to v2 (v1 to 2026-12-30) |
| DESK_BIAS_PROCESS_SPEC.md | 164 | The recheck AI step is `process-recheck-v1` | `process-recheck-v2` (a stale v1 comment remains in the code too) | js/deskBiasRecheck.js:33 `RECHECK_PROMPT_VERSION = 'process-recheck-v2'` (line 25 comment still says v1) | update to v2 |
| DESK_BIAS_PROCESS_SPEC.md | 173-176, 186-189, 198 | Desk Terminal "New tab 'Bias process'": cards, the "Now" line and "Today" timeline, the head-to-head table and the FundaBias form; build step 5 "the Desk Terminal tab" | Removed from the terminal on 2026-12-22 under "one bias on the site" (swing bias, swing book, asset bias). The process still runs and is scored; the h2h and weekly review are served by route only | commit 06be62ad0 (2026-12-22, "the Bias process tab ... off the screens"); js/serviceFlags.js:226 "its Desk Terminal tab was removed 2026-12-22"; no `tab.` row for it in js/terminal/tabRegistry.js; OWNER_DECISIONS row 2026-12-22 "One answer per quantity" | mark the Desk Terminal sections as history (removed 2026-12-22); say where the records can be read now (`/api/desk-bias-process`, `/h2h`, `/rechecks`) |
| DESK_BIAS_PROCESS_SPEC.md | 195 | Build order: "Issue job at 07:30" | Issues 06:00-06:30 London (the spec's own line 95 says it moved on 2026-11-17) | js/serviceFlags.js:225 cadence "issues once per London weekday between 06:00 and 06:30"; server.js:33742 | update to 06:00-06:30 |
| TERMINAL_FLOW_REVIEW.md | 3, 7 | 21 tabs; the surface registry has 106 panel rows | 28 tab rows, 270 registry rows | `grep -c "mk('tab\." js/terminal/tabRegistry.js` = 28; `grep -c "mk('"` = 270; PAGE_MAP.md:5 "its 270 tabs and panels" | archive (dated review) |
| TERMINAL_FLOW_REVIEW.md | 11, 66, 138, 153 | Rename "Charts" to History | Done, then renamed again: "Book & history" | js/terminal/tabRegistry.js:61 ("was Charts, then History (review 2026-11-27)") | archive |
| TERMINAL_FLOW_REVIEW.md | 116-129, 154, 162-164 | Proposal: slim the Pair page and add a "Deep dive" tab; decisions 1 and 3 (name; preview first) still needed | Built: `tab.deep` "Deep dive", a preview tab with the 13 cards; Pair is slim when it is on | js/terminal/tabRegistry.js:64 | archive |
| TERMINAL_FLOW_REVIEW.md | 10, 81, 152 | Pair uses replaceState, so the browser Back button does not return | Tab history module built to make Back work | js/terminal/tabHistory.js:43-48 and its test (tabHistory.test.mjs:61 `#pair=EURUSD`) | archive |
| TERMINAL_FLOW_REVIEW.md | 36, 132, 150 | No star or Favourites filter on Assets cards | Asset favourites built | js/terminal/assetFavourites.js (+ test) | archive |
| FORECASTER_SYSTEM_BLUEPRINT.md | 3-4, 23 | "5 of 17 lessons transcribed"; "this file is updated every time a new lesson is added" | 8 lessons are transcribed; lessons 07 and 08 (added 2026-11-18) have no row in the lesson log or tracker | `git ls-files education/forecaster-portfolio-case-study/` lists LESSON_01 to LESSON_08; add commit b1e5cb739 (2026-11-18); last content edit to the blueprint 96e9cbfaa (2026-10-27) | update the count; add log rows for 07 and 08, or mark the file as no longer tracking new lessons |
| FORECASTER_SYSTEM_BLUEPRINT.md | 15, 128 | "94 tests" in TRIAL_LEDGER; L02 §05 "94 tested, about 5 passes expected by luck ... keep current" | 925 claims tested (218 validated, 396 null) | MD files/TRIAL_LEDGER.md "The count" (generated 2026-12-31) | update the line, or point it at the generated count rather than a number |
| FORECASTER_SYSTEM_BLUEPRINT.md | 64 | Layer 3 status: "HAR-800 preferred" (live shadow har-shadow.html) | The forecast pick (2026-10-06) chose persistence + IV, not HAR-800. The owner later set the Desk Terminal's lines to the QLIKE per-line lines | plans/LESSON_TARGET_REBUILD_PLAN.md:24 (step A, forge/FORECAST_PICK_PREREG.md); OWNER_DECISIONS row 2026-12-30 "Desk Terminal: which forecast lines"; js/serviceFlags.js:158 `chosenRangeLine` | update the layer-3 status |
| FORECASTER_SYSTEM_BLUEPRINT.md | 132 | L03 §02 next: "daily persistence fix, scored on the Step 1 yardstick" | Done: step 1b PASS, shipped as a shadow (`js/forecastLadderPersist.js`, `/api/vol-forecast/persist-ladder/*`) | LESSON_TARGET_REBUILD_PLAN.md:117; API_MAP.md:556 `/api/vol-forecast/persist-ladder/json` | update the Next cell |
| FORECASTER_SYSTEM_BLUEPRINT.md | 152-153 | "layers 1, 4 and 5 ... are being built in another session" | Those layers' rows in the same file say spec built / done / built near-pass (lines 62, 65, 66); no live session | same file lines 62-66 | mark as history (October) |
| MARKET_STATS_BOOK.md | 98-99 | Live tab reads `/api/desk-bars`; "Not on the core yet: wiring into the day card / desk run waits for the owner's yes" | On the core since 2026-12-12 (owner yes): `js/core/marketStats.js`, `/api/core/market-stats`, registry status shadow; the Live tab switched; the day card shows the odds | the book's own log, line 124; js/core/registry.js:350-355 (`status: 'shadow'`, oldWays "Live tab ... moved here unchanged"); API_MAP.md:344 (read by market-stats.html) | update the line |
| LESSON_TARGET_REBUILD_PLAN.md | 8-9 | End state: "One product: the Daily Plan page"; "One set of lines (the forecast layer, FINISHED ...). No more line variants." | The owner made the Desk Terminal the morning review from January 2027. Its lines are the QLIKE per-line lines, "not 'Forecast · chosen ★'". daily-plan.html is still live | OWNER_DECISIONS rows 2026-12-28 "Desk Terminal: the January goal" and 2026-12-30 "Desk Terminal: which forecast lines"; PAGE_MAP.md:50 daily-plan.html live | mark the end state as history (superseded 2026-12-28/30); archive the plan or keep it as a reference record of steps A-E |
| LESSON_TARGET_REBUILD_PLAN.md | 24 | "Forecast · chosen ★" shipped; "the plain Forecast stays the production calc ... until the owner switches" | The owner chose the QLIKE per-line lines for the terminal (2026-12-30). The range-line switch to the chosen line is a service flag (`chosenRangeLine`) | OWNER_DECISIONS row 2026-12-30; js/core/rangeLine.js:10, 26; js/serviceFlags.js:158 | update or mark as history |
| LESSON_TARGET_REBUILD_PLAN.md | 116 | Step 0: "M1 ends 2026-08-21 (top-up needs OANDA_KEY)" | The M1 caches were topped up to 2026-12-03 for all 34 CFDs (owner, "push through to today") | VOL_TERM_STRUCTURE_RESEARCH_BOOK.md:1978-1982 | mark as of 2026-10 |
| LESSON_TARGET_REBUILD_PLAN.md | 122 | Step 4 "bring together: not started" | The blueprint says the layers are "built and joined on daily-plan.html"; step E built that page on 2026-10-07 | FORECASTER_SYSTEM_BLUEPRINT.md:130; same plan line 38 | update the status row |
| RESEARCH_ROOMS.md | 35 | The room-to-prereg drafter is `scripts/room_to_prereg.mjs` | It lives inside the skill folder | `git ls-files` → `.claude/skills/room-clerk/scripts/room_to_prereg.mjs` (+ `.test.mjs`); no `scripts/room_to_prereg.mjs` | update the path |
| LEVEL_REGISTRY_V1.md | 28, 43 | CADCHF is missing from `instrumentRegistry` (pip fallback used); "a one-line fix in production, out of scope" | CADCHF is in the registry with pip 0.0001, added 2026-11-04 | js/instrumentRegistry.js:47; commit 61f19cb29 (2026-11-04, "Desk universe 41 → 51") | add "fixed 2026-11-04" (the v1 registry built before then still used the fallback) |

### Not contradictions, noted in passing

- plans/README.md already lists TERMINAL_FLOW_REVIEW.md, LESSON_TARGET_REBUILD_PLAN.md, DESK_BIAS_PROCESS_SPEC.md,
  RATES_NASDAQ_WORKLOG.md, ROBUSTNESS.md and LEVEL_REGISTRY_V1.md as Reference, not Current. So the two STALE verdicts
  only mean moving them to plans/archive/ with the banner.
- RATES_NASDAQ_WORKLOG.md line 215 "calendar_events.csv ends 2026-07-02" is still true (its last row is 2026-07-02; last
  commit db0b6a798, 2026-07-14). Line 205 "Data runs 15 Sep - 9 Oct until the next refresh" is still true:
  analysis/output/cog_line/cog_line_15m.json asOf 2026-10-14 and not committed since.
- SWING_ENGINE_BRIEF.md calls dollar → platinum and 3m rates → Brent/natgas VALIDATED. The owner row of 2026-12-12 keeps
  those rules shadow only, with no vote. These are research verdicts, not a live claim, so they do not conflict.

## Report 2

### Plans audit 2 (read-only, 2026-12-31)

20 plans checked against plans/OWNER_DECISIONS.md, the code, the generated maps (PAGE_MAP, API_MAP, MODULE_MAP), js/core/registry.js DATASETS and js/serviceFlags.js. Only verified contradictions are listed. Nothing was edited, staged or run that writes.

### Verdicts

| plan | verdict |
|---|---|
| DESK_TERMINAL_ISSUES.md (active session's file) | MOSTLY CURRENT. The header text is stale. No row is OPEN. |
| SITE_MAP.md | MOSTLY CURRENT. Approved and built, but the header still says "draft, nothing built". The "tabs today" table and a few panel marks are out of date. |
| RESEARCH_REGISTER.md | MOSTLY CURRENT. Two rows contradict the record. |
| RESEARCH_QA_SWEEP.md | CURRENT. It is a dated generated count. None of the studies it lists as unbanked has been banked since. |
| DAILY_BIAS_REVIEW.md | MOSTLY CURRENT |
| DATA_CAPTURE_G10.md | CURRENT. I did not check phase 5 (the boards). |
| MULTIVERSE_ENGINE.md | MOSTLY CURRENT. Phase 3 conflicts with the owner's "how far only" decision. |
| TIME_MACHINE.md | MOSTLY CURRENT. The status header is stale. |
| DIRECTION_RESEARCH_PROGRAMME.md | STALE. P1, P2 and P6 are all banked, but the plan calls them untested or next. Candidate to archive or mark as history. |
| FEED_COVERAGE.md | MOSTLY CURRENT. Two feed rows are wrong. The fix goes in the generator's source, js/feedCoverage.js. |
| BIAS_ENGINE_SPEC.md | MOSTLY CURRENT. The engine runs as specified, but its Desk Terminal section describes panels that were removed. |
| QUANT_SYSTEM_BUILD_PLAN.md | STALE. Steps 3 and 4 are resolved (one banked UNDERPOWERED, one ABANDONED). Mark as history. |
| core_duplicate_reads.md | STALE. Its main migration table says "none / switching" for datasets that are now adopted. Regenerate it or mark it as history. |
| VOL_TERM_STRUCTURE_HANDOFF.md | STALE. Dated 6 Dec and says "read this first", but the 29 Dec owner reset governs and the book has run to §54. |
| DATA_SPEC.md | CURRENT. The open faults I checked are still open in the code: #28 parseCalNumber, #34 nearSideOnly off by default. |
| DESK_TERMINAL_HANDOFF.md (active session's file) | MOSTLY CURRENT. It contradicts itself on two items, and its newest commit is not recorded. |
| KNOWLEDGE_AND_MONITORS.md | MOSTLY CURRENT. Says "nothing built", but concept cards and the inventory are built. |
| GRANULAR_INGREDIENTS_BACKTEST_GENERATOR.md | CURRENT. Every path exists, and there is no build commit since 25 Dec. |
| SEARCH_BREADTH.md | CURRENT. Every path exists. |
| SIZING_RULE.md | CURRENT. Every path exists. |

### Contradictions

| plan | line | claim | what is true now | evidence | suggested fix |
|---|---|---|---|---|---|
| DESK_TERMINAL_HANDOFF (active session's file) | 35-38 | In the middle of: the macro lean backtest, "NO results seen", rerun the vote count | Finished as a NULL. The handoff says so itself at line 54. | DESK_TERMINAL_HANDOFF.md:54 "DONE 31 Dec: macro lean backtest, NULL both ways"; `git ls-files analysis/output/macro-lean-backtest/RESULTS.md` finds it; the OWNER_DECISIONS "What usually happens" row says backtest DONE, NULL | Mark as history, or write "nothing in the middle" |
| DESK_TERMINAL_HANDOFF (active) | 32-33 | Still open from the 6.0 review: Helix Live log codes, Correlations on a phone, Analytics length, walls/flips naming on Options | Item 11 (line 63) marks all four done on 31 Dec | DESK_TERMINAL_HANDOFF.md:63; `git ls-files js/optionLevels.js js/terminal/helixLogPlain.js js/curveBoardCore.js` finds all three | Cut to the two items not shown done: Chain's Desk watch titles on a phone, and the undated "old reading" |
| DESK_TERMINAL_HANDOFF (active) | 52 | Next #1: fix OWNER_DECISIONS rows that still say TO BUILD (forecast lines, the "what usually happens" box) | Both rows already say DONE. The only Desk Terminal TO BUILD row left is "the list before the Saturday 2 January test" (OWNER_DECISIONS:41), and its own note says 1-6 and 8 are DONE. | `grep -n "TO BUILD" plans/OWNER_DECISIONS.md` | Update the line: what is left is setting row 41's status |
| DESK_TERMINAL_HANDOFF (active) | 1 | Title "30 Dec 2026, late evening" | The body records 31 Dec work. Commit c1a1e5e08 (31 Dec 15:44) is not in it: US yields in the reason, the Chain's live dollar threshold, Economy opens on direction, one strength read on Currencies. | `git log -1 -- plans/DESK_TERMINAL_HANDOFF.md` gives fc5eb4e0d (31 Dec 12:22) | Retitle to 31 Dec and add one line for c1a1e5e08 |
| DESK_TERMINAL_ISSUES (active) | 994 | List C: "Every row is OPEN" | No row in the file is OPEN | `grep -c -E "\| OPEN" plans/DESK_TERMINAL_ISSUES.md` gives 0 | Write "OPEN at intake; status now per row" |
| DESK_TERMINAL_ISSUES (active) | 120, 994 | Source records `fr03`-`fr10` panels/summaries and `cross-conflicts.md` are "in this folder" | They are not in plans/, not in git history and not in the archive move list | `git ls-files \| grep -iE "fr0[0-9]\|fr10\|cross-conflicts"` returns nothing; `git log --all -- '*cross-conflicts*'` returns nothing | Say they were working files that were never committed |
| DESK_TERMINAL_ISSUES (active) | 3-4 | Status legend: OPEN, FIXED, LABELLED, BUILT, MOVED, PAID LATER, NOT A FAULT | Rows also use statuses the legend does not define: WISH (198), LATER (34), NOT NEEDED (38), NOTE (11), CHECKED (8) | Count over the status column | Add the five to the legend |
| SITE_MAP | 1, 4 | "Draft for one approval"; "Nothing here is built" | Approved 30 Dec ("Yes to all six") and built: "DONE 2026-12-30: all eight steps live" | OWNER_DECISIONS.md:52; js/terminal/tabGroupsCore.js:7-13 cites the map | New header: approved 30 Dec, built 30-31 Dec |
| SITE_MAP | 22-34, 41 | "The top-level tabs today": Today, Markets, Currencies, Macro, Rates...; Markets opens on Assets | The bar is Today, Currencies, Markets, Rates, Macro, ...; Markets pills start with Pair | js/terminal/tabGroupsCore.js:9-19; js/terminal/foldedPanels.js:208 | Mark the table as the 30 Dec "before" |
| SITE_MAP | 508, 512 | Section 6: "each needs your yes or no", with today's order listed | All six are approved and built | OWNER_DECISIONS.md:52 | Mark section 6 as decided on 30 Dec |
| SITE_MAP | 82-92, 513 | Overview still has a Currencies section, and its pill "goes away" | Done: the pills are Today and Risk & markets, and Currencies moved to its own tab | js/terminal/featureStatus.js:84; js/terminal/overviewSections.js:1; foldedPanels.js:108 | Mark 2.2 as done |
| SITE_MAP | 57, 62, 65-66 | Today leads with a pairs table; At a glance is **keep** (five tiles); What moved and why is **keep** | Today opens on sentences (the 30 Dec plain-words decision). At a glance and What moved and why are both **folded**. | foldedPanels.js:30-33; OWNER_DECISIONS.md:37 | Update 2.1 to the plain-words layout |
| SITE_MAP | 127-138 | Chain leads with the chain board; Day read **moves** to Record | Chain opens on "what is working together, in words". The links, Global Read, Day Read, Precedent and Timeline are **folded** on Chain, not moved. | foldedPanels.js:24-25; js/terminal/chainPlain.js | Update 2.5 |
| SITE_MAP | 119, 415 | Morning thesis vs evening reality **moves** to Record | It stays on Today › Changed, **folded** | foldedPanels.js:26 | Change the mark to fold |
| SITE_MAP | 424 | Media / Info map receives News' sending settings | Sending settings moved to More › Data status | foldedPanels.js:63 | Update the line |
| RESEARCH_REGISTER | 186 | `bias-engine-v2-shadow` is FORWARD; points to `js/biasEngineV2RiskGate.json` | V2 was switched off 2026-12-04 and its compute deleted 2026-12-05. The live route returns 410 and the JSON is deleted. | OWNER_DECISIONS.md:113; server.js:33690; `git ls-files js/biasEngineV2RiskGate.json` returns nothing; commit 92b1c95a2 | Set to STOPPED 2026-12-04 (V2 off) and move it to Done |
| RESEARCH_REGISTER | 142 | `oi-bots-level-placebo` is CLAIMED 2026-12-02: "prereg before any replay" | The OI bots it audits were switched off 2026-12-03. After 29 days there is no prereg and no output. | OWNER_DECISIONS.md:111; `git ls-files analysis/output/oi-bots-level-placebo` and `git ls-files forge \| grep -i OI_BOTS_LEVEL` return nothing | Ask the owner whether to park or drop it, then mark it |
| KNOWLEDGE_AND_MONITORS | 3, 14 | "Nothing here is built"; concept cards **not built** | Concept cards are built: a pipeline with a free dry run and the 400-call cap, a review tab on roe.html, js/library/concepts.js and roe/concepts.py. The section 8 step 1 inventory is built too (roe/inventory.py). | commits 42a33d0c3 "Concept cards pipeline (free dry run, 400-call cap), data inventory", cd5cefad7, 0594f5cae (10-11 Nov); MODULE_MAP.md:1140 | Update the status line and the table row: cards built 10-11 Nov; monitors and the profiler not built |
| VOL_TERM_STRUCTURE_HANDOFF | 1, 3 | "Handoff (2026-12-06). Read this first" | plans/README.md:19 lists it as Reference. The current guidance is the 29 Dec OWNER_DECISIONS reset (OWNER_DECISIONS.md:36) plus the research book, which now runs to §54 (BE10, 16 Dec). | plans/README.md:19; `grep "^## " plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` ends at "54. BE10" | Add a banner: superseded by the 29 Dec reset; read the book §36-§54. Or archive it. |
| VOL_TERM_STRUCTURE_HANDOFF | 22, 62-74 | "What has passed (as of 6 Dec)"; next: D2c exit rule, configuration stage, live shadow | The vol line engine went live on all 40 markets on 15 Dec (books 48-53, BE8/BE9), with a forward record. None of this is in the handoff. | commits 3a932ad27, f2bef7c7d, 25df9bb9f, 57b013833 (15 Dec), b36017e00 (16 Dec) | Mark the "next" list as history |
| VOL_TERM_STRUCTURE_HANDOFF | 81 | Never push 00:00-00:45 London | The window is 00:00-01:15 London | root CLAUDE.md "Git and pushing" | Update the line, or delete it and point to CLAUDE.md |
| MULTIVERSE_ENGINE | 186-207 | Phase 3: the chosen path leans the cloud by the macro outlook's direction (`leanFromOutlook`, `tiltTheta`) | Owner, 14 Dec: "How far only, never which way". The code still computes and serves the lean: `/api/multiverse/cloud` returns `chosen` unless `chosen=0`. | OWNER_DECISIONS.md:122; js/multiverseRoutes.js:160-175, 250 | Mark Phase 3 as superseded by the 14 Dec decision. Separately, flag to the owner that the code still serves the lean. |
| MULTIVERSE_ENGINE | 151 | Status: routes and scorer "dormant until the laptop uploads the library to R2" | The same file (166-171) says the server builds libraries for 12 markets itself from OANDA M15, and the `multiverse` service is on | MULTIVERSE_ENGINE.md:166-171; js/serviceFlags.js:297 | Update the status row |
| TIME_MACHINE | 3 | "Capture, storage and read API built; no UI yet. Nothing has been seen running on Railway" | UI built: the Replay tab (stage 1) and the whole-terminal time machine (stage 3, `widget.asof`). The service is on. The file itself records the first live point at 14 Nov 17:49 UTC. | TIME_MACHINE.md:146-182; js/terminal/tabRegistry.js:67, 152; js/terminal/featureStatus.js:18; js/serviceFlags.js:249 (`deskSnapshot`, on: true) | Update the status line. Mark "Not verified" (136-144) as of 14 Nov. |
| DIRECTION_RESEARCH_PROGRAMME | 66, 166-167 | P1, the central-bank post-meeting drift, is "untested"; order #1 is the P1 prereg (ECB + BoE cell) | `cb-meeting-drift` (ECB + BoE) BANKED 2026-10-26: H1 NULL, H2 UNDERPOWERED | RESEARCH_REGISTER.md:441 | Mark as history, or archive |
| DIRECTION_RESEARCH_PROGRAMME | 82, 168 | P2, the pre-FOMC equity drift, is "untested"; order #2 | `pre-fomc-drift` BANKED 2026-10-26: UNDERPOWERED | RESEARCH_REGISTER.md:442 | Same |
| DIRECTION_RESEARCH_PROGRAMME | 32, 121-123 | `failed-auction-volume` registered, "nothing scored yet"; run its count-first pass | BANKED 2026-11-07: UNDERPOWERED (621 setups), -0.35R net | RESEARCH_REGISTER.md:294 | Same |
| FEED_COVERAGE | 76 | Fed Beige Book: "not loaded by Atlas at all, so no field of n carries it" | Atlas loads `/api/beigebook/latest` as `pbb` for the weekly policy section | atlas.html:1165; js/policyWeek.js:5 | Fix the entry in js/feedCoverage.js:243, then rerun `node analysis/feed_coverage.mjs` |
| FEED_COVERAGE | 77, 162 | GDPNow nowcast: "js/newsletter.js never reads n.nowcast" (loaded and dropped); next-wiring item 4 | js/newsletter.js reads n.nowcast. It prints a Nowcasts line and passes gdpnow to the opening, and has done since 24 Oct. | js/newsletter.js:546, 601, 611; commit d66b92173 (2026-10-24) | Fix the entry in js/feedCoverage.js, regenerate, and drop next-wiring item 4 |
| BIAS_ENGINE_SPEC | 127-142, 148-149 | Desk Terminal: engine chip on Assets cards, driver tables, Pair tab score, Overview ranking, a Macro "Bias engine" section, Replay, footnote | Owner, 22 Dec, "one bias on the site": every bias-engine surface was removed. The terminal reads /api/bias-engine only for the list of pair names. The daily macro bias (js/core/macroBias.js) is what is seen (30 Dec). | js/terminal/tabRegistry.test.mjs:78; desk-terminal.html:977-979; OWNER_DECISIONS.md:47 | Mark the Desk Terminal section and build steps 3-4 as removed on 22 Dec. The engine and scoreboard sections stand (js/serviceFlags.js:202-203, on). |
| QUANT_SYSTEM_BUILD_PLAN | 84-85 | Steps 3 (FX factor stack) and 4 (distribution forecast) to build | Step 3 BANKED UNDERPOWERED (all five factors). Step 4 ABANDONED by the owner on 12 Dec, never run. | RESEARCH_REGISTER.md:433, 407 | Mark the plan as history (README already lists it as Reference) |
| core_duplicate_reads | 13-22 | "Core today": cb futures = cb-pricing (switching); OI store = none; vol forecast store = none; VIX and HY = none | cb-pricing is adopted (since 2 Dec). `oi` is adopted (4 Dec): "the last two raw reads moved". `vol-forecast` is adopted: "every raw read on the core read (408/408)". `macro-series` is adopted and holds the fredhistory VIX/VIX3M/HY reads except the frozen bias inputs. | js/core/registry.js:63, 394-401, 403-410, 505-511 | Rerun `node scripts/core/duplicate_reads.mjs --md`, or mark sections 1 and 3 as the 4 Dec snapshot |
| core_duplicate_reads | 40-120 | Full table: `kv:oi_store` 19 readers, `kv:vol_forecast_*` 15 readers, core column "—" | The same as above: both families are on core datasets | registry.js oldWays/findings for `oi` and `vol-forecast` | Same |
| DAILY_BIAS_REVIEW | 199-200 | "Still open: 6-10", where test 6 is risk reversals and skew as a slow prior | Risk reversals were tested and banked UNDERPOWERED on 15 Nov (`positioning-flow-rr`, row 4 of this file's own results table) | DAILY_BIAS_REVIEW.md:35 | Say test 6 was done in row 4; still open: 7-10 |
| DAILY_BIAS_REVIEW | 180 | Section 4: "What changes on the desk card" (DESK_MORNING_BIAS_CARD) | That card was a proposal not taken forward. The current morning bias is js/core/macroBias.js. | plans/README.md:17, 39-40; OWNER_DECISIONS.md:47 | Add a line saying the card was not built and the macro bias replaced it |
| DAILY_BIAS_REVIEW | 242 | `education/bank-verbatim/` holds 73 files of paid material in the public repo; owner decision pending | Now 81 files, still tracked. No decision on it in OWNER_DECISIONS. | `git ls-files education/bank-verbatim \| wc -l` gives 81; `grep -i verbatim plans/OWNER_DECISIONS.md` returns nothing | Update the count. The open question is still for the owner. |

### Checked and found consistent (not contradictions)

- All file, page and route paths named in SIZING_RULE, SEARCH_BREADTH, GRANULAR, VOL_TERM_STRUCTURE_HANDOFF (code and pages), DATA_SPEC, DATA_CAPTURE_G10, TIME_MACHINE, MULTIVERSE and BIAS_ENGINE_SPEC exist in `git ls-files`.
- None of the plans points at a path moved into archive/ (move_list.json checked for the names that matter).
- Bias engine V1 still issues at 05:30-06:00 London, as BIAS_ENGINE_SPEC says (js/serviceFlags.js:203).
- DATA_SPEC faults #28 (parseCalNumber, js/econSurprise.js:92) and #34 (nearSideOnly default false, js/rangeLineAnalyser.js:176) are still open, as written.
- The forward rows in the register (desk-anchor, signal-journal, level-scenario, ips shadows, bias-scoreboard, trade-plan) have their services on.

### Not verified (left out of the table)

- Whether FEED_COVERAGE.md differs from what the generator would produce now. Running it writes the file, so I did not run it. The two wrong rows above come from its source, js/feedCoverage.js.
- DATA_CAPTURE_G10 phase 5 (G10 rates and funding boards, the roll-health table): I could not tell from the code whether they exist.
- The `desk-analyst-pipeline` register row is RUNNING, but deskRun is off by default (js/serviceFlags.js:335). It may be switched on by an env var.
- The 34 LATER layout rows in DESK_TERMINAL_ISSUES need the pages viewed.
- The handoff's claim that seven tests fail only on the laptop: I did not run the tests.

### Side notes

- MULTIVERSE: the code still serves the directional "chosen path" lean, against the owner's 14 Dec "how far only". That is a code finding, not only a stale plan.
- `plans/OWNER_DECISIONS.md` and two `analysis/output/noise-area-forward/` files show as modified in the working tree. That is not from this audit.

## Report 3

### Stale-claim audit of 21 plans (read-only, 2026-12-31)

Method: every backticked file path in the 21 plans was checked against `git ls-files` (668 references), every `/api/...` route against `API_MAP.md` / `docs/openapi.yaml`, every `.html` page against `PAGE_MAP.md` sections (live / retired / forwards), every plan line against the old paths in `archive/docs/move_list.json` and the 8 folders moved on 2026-12-31, then present-tense claims were read by hand against `plans/OWNER_DECISIONS.md`, `js/serviceFlags.js`, `js/core/registry.js`, `js/core/engines.js`, the maps and git log. Nothing was edited, staged or run that writes.

Clean on the automated passes: no plan names a moved document or moved folder by its old path; apart from `NAV_REVIEW_2026-11-15.md` (which lists retired pages on purpose), every page the plans name is Live in `PAGE_MAP.md`; every route they name exists, except `/api/regime-board`, `/api/quote` and `/api/kv/get`. Those three are real routes (`js/deskBoardRoutes.js:79`, the Signal Copier's `_worker.js`, the KV layer); `API_MAP.md` simply doesn't list them. That is a gap in the map, not a stale plan.

### Verdict per plan

- DESK_ANALYST_PIPELINE.md: **MOSTLY CURRENT** (status header and the trade-rating / trade-idea / bot lines are behind the owner's decisions)
- BIAS_ENGINE_V2_SPEC.md: **STALE**, archive candidate (V2 switched off 2026-12-04 and its compute deleted 2026-12-05)
- SPREADS_AND_RATIOS.md: **CURRENT**
- NAV_REVIEW_2026-11-15.md: **STALE**, archive candidate (superseded by the generated `PAGE_MAP.md`; its open items are resolved or overtaken)
- EXHAUSTION_TRADING_SYSTEM_PLAN.md: **MOSTLY CURRENT** (one stale data line)
- FORECAST_INFORMATION_ROADMAP.md: **CURRENT** (its banner already says WITHDRAWN 2026-10-29; one dead path)
- VOL_EXHAUSTION_RUNBOOK.md: **MOSTLY CURRENT** (the "shadow only / switch live not done" lines are behind the QLIKE lines now live)
- LEVEL_ENGINE_ROADMAP.md: **MOSTLY CURRENT** (audit table calls three bots live)
- TECHNICAL_ENGINE_PLAN.md: **MOSTLY CURRENT** (status header says the swing function is read by nothing)
- STATE_ENGINES_SPEC.md: **MOSTLY CURRENT** (status header leaves out state-horizon, built 2026-12-26)
- INFO_MAP.md: **CURRENT** (says it is generated by `scripts/build_info_map.mjs`; regenerated nightly by `.github/workflows/info-map-refresh.yml` and by the pre-push check; 94 families and status counts 89/0/1/4 match `js/infoMap.js` now; the 2026-12-29 note edits show up through the Evidence-Book verdict columns. Not regenerated here to diff byte for byte.)
- MACRO_HORIZON_CONTRACT.md: **CURRENT**
- DATA_REVIEW.md: **MOSTLY CURRENT** (its layer-4 line names the old bias systems; the rest is a dated progress log)
- RATE_DIFF_NQ_LEADLAG_PLAN.md: **MOSTLY CURRENT** (still says confirmation not run; it was run and nothing confirmed)
- CORE_BRAIN_HANDOFF.md: **MOSTLY CURRENT** (active workstream's file): counts, past-due dated checks, two owner questions already settled, and an old push window
- HELIX_PROGRAMME_MAP.md: **MOSTLY CURRENT** (week-in-review day and the day-range source are out of date)
- STUDY_BOOK_2026-10-08.md: **MOSTLY CURRENT** (dated study book; its "next step" was later done and came back null)
- DATA_AND_INTEGRATION_TRACKER.md: **STALE** (most §1 capture statuses and two §2 build statuses are wrong now; candidate to archive or to rewrite §1-2)
- STYLIZED_FACTS.md: **CURRENT**
- NEWSLETTER_MAGAZINE.md: **CURRENT** (already records that `js/newsletterV2.js` was retired to `archive/js/`)
- LAYER_INTERFACES.md: **CURRENT**

### Contradictions

| plan | line | the claim (short paraphrase) | what is true now | evidence | suggested fix |
|---|---|---|---|---|---|
| DESK_ANALYST_PIPELINE.md | 3 | "Status: Phases 0, 1 and 2 built" | Phases 3, 4, 5-17, agents 18-22 and phases 23-28 are all marked built later in the same file | same file, §7 table and §11 lines 1462-1510 ("*Built (§9..)*") | update the status line |
| DESK_ANALYST_PIPELINE.md | 118-121, 133 | Head of Desk's per-instrument card carries a STRONG_LONG...STRONG_SHORT rating; writer 4 produces "trade ideas" | The rating still exists in code (`js/deskSchemas.js:16`), but the owner ruled that the desk run's own ratings are not drawn, and the site is a macro dashboard that explains markets, not a trade-signal system | OWNER_DECISIONS.md:128 (2026-12-22 "the desk run's own ratings are not drawn"); :50 (2026-12-30 "what the site is") | add a line saying the ratings and trade ideas are internal only and are not shown (cite the two rows) |
| DESK_ANALYST_PIPELINE.md | 1501 | Agent 18, trade watcher: "Built. Alerts when a card reaches its entry zone..." | Trade watch is silent on Telegram until switched on | OWNER_DECISIONS.md:132 (2026-12-25 "Trade watch: Silent on Telegram until switched on") | add "silent until switched on (owner 2026-12-25)" |
| DESK_ANALYST_PIPELINE.md | 1503 | Agent 20, rules keeper: checks "the live bots' settings" | Atlas, fib, vol, motif and OI bots are off; only the Signal Copier trades | OWNER_DECISIONS.md:111 (2026-12-03) | note that the bots it checked are off |
| BIAS_ENGINE_V2_SPEC.md | 3-9 (whole file) | V2 frozen 2026-11-22, official forward record from 2026-11-23, sits head to head with V1 | V2 switched off 2026-12-04; compute deleted 2026-12-05; `js/biasEngineV2.js`, its tests, `scripts/bias-engine-v2/risk_gate.mjs` and `js/biasScoreboardBaselinesD20.json` no longer exist; stored days stay readable | OWNER_DECISIONS.md:113; `git log --diff-filter=D -- js/biasEngineV2.js` → 92b1c95a2 2026-12-05 "Bias Engine V2 compute deleted"; `js/storeRegistry.js:261` | archive the plan (banner: switched off 2026-12-04, compute deleted 2026-12-05) and update the README "Reference" link |
| BIAS_ENGINE_V2_SPEC.md | 19 | G1: V1 "keeps issuing at 05:30-06:00" | V1 also runs at 22:00 London for the next day | OWNER_DECISIONS.md:113 | covered by archiving |
| NAV_REVIEW_2026-11-15.md | 10, 34 | `index.html` is the site root and the only page with no tab | The site opens on `desk-terminal.html`; `index.html` is in the Live menu; the one page in no menu is `desk-reference.html` | PAGE_MAP.md:5, :115, :244-248 | archive (dated review, replaced by the generated `PAGE_MAP.md`) |
| NAV_REVIEW_2026-11-15.md | 22-31, 61+ | The strip's page counts (Live 14, Research 78, Null 31, Retired 38...) and the per-page table | 293 pages: 230 live in a menu, 36 retired, 26 no-edge, 1 in no menu, 10 forwards | PAGE_MAP.md:5 | archive; PAGE_MAP.md is the list now |
| NAV_REVIEW_2026-11-15.md | 50-51 | Next step 1: the "check" pages vol-forecast-v2, oi-dashboard, terminal, desk are waiting on the owner | All four now forward (vol-forecast-v2 → v3, oi-dashboard → v2, terminal and desk → desk-terminal); the files are gone | PAGE_MAP.md:324; `git log --diff-filter=D -- terminal.html desk.html` → 5ec1564d1 2026-12-23 | archive |
| NAV_REVIEW_2026-11-15.md | 52-56 | server.js "about 48,000 lines"; proposed split into `routes/<area>.js`, not started | server.js is 52,298 lines; the split is held back by the owner until the Desk Terminal session is done; no `routes/` folder exists | `wc -l server.js`; OWNER_DECISIONS.md:28 (2026-12-31 "Do all but split server.js") | archive; the split lives in the owner row |
| EXHAUSTION_TRADING_SYSTEM_PLAN.md | 95 | "GC is missing ~500 days and 6E ~330 days" (data holes still to fix) | Futures M1 was repaired on 2026-11-19: missing London sessions now 3.3% for GC and about 2.1-2.2% for the FX roots | VOL_EXHAUSTION_RUNBOOK.md:72-80 (0.2 `[x]` 2026-11-19) | update the line, or point to runbook 0.2 |
| FORECAST_INFORMATION_ROADMAP.md | 13 | evidence file `forge/out_vol_lon/vol_report.json` | the file is not in the repo (siblings: `forge/out_vol/`, `forge/out_vol_v2/`) | `git ls-files forge/out_vol_lon` → nothing | low priority: the plan is withdrawn; archive it with the banner it already has |
| VOL_EXHAUSTION_RUNBOOK.md | 25, 176 | "Shadow-only until owner sign-off; live calcs untouched"; 1.9 "Owner sign-off, then switch live `[ ]`" | The QLIKE per-line ladder (served from the ladder-v2 route) is the Desk Terminal's forecast lines and its one size of day, by owner decision, DONE 2026-12-30 (first chosen 2026-11-26) | OWNER_DECISIONS.md:57 (route `/api/vol-forecast/ladder-v2/qlike-today?track=cfd`), :102 | tick 1.9 with the date and the owner rows, or say which part is still shadow |
| VOL_EXHAUSTION_RUNBOOK.md | 134 | 1.1 `[ ]` register row and `forge/LADDER_V2_PREREG.md` still to write | Per-instrument preregs exist and were run (NQ, GOLD, EURUSD, ROLLOUT, LOCKBOX, FAIR_RERUN); the single file named was never made | `git ls-files forge \| grep LADDER_V2` → 6 files, none named LADDER_V2_PREREG.md | tick it and name the six files |
| LEVEL_ENGINE_ROADMAP.md | 40, 41, 43 | Audit table: COG lines feed "volatility_bot (live)"; "OI bot live"; "Fib Atlas bots (live)" | Atlas, fib, vol, motif and OI bots are off; only the Signal Copier trades | OWNER_DECISIONS.md:111 (2026-12-03) | update the three cells ("bot off since 2026-12-03") or mark table 1a as the 2026-10-10 audit |
| TECHNICAL_ENGINE_PLAN.md | 3 | "phase 2 (the swing function) built ... read by nothing yet" | `js/core/swings.js` is imported by `js/core/techStructure.js` and `js/core/technical.js` (phase 3, built the same day) | MODULE_MAP.md:100 | drop "read by nothing yet" |
| STATE_ENGINES_SPEC.md | 3 | Built: state-risk, state-policy, state-liquidity, state-catalyst, state-vol; "everything else is still a proposal" | `state-horizon` (engine 1, phase 5 in this plan) was also built, in shadow, on 2026-12-26 and is on the Desk Terminal | `js/core/registry.js:169-170` (`state-horizon`, shadow, since 2026-12-26); `js/core/stateHorizon.js`; git log 9e6851e30 2026-12-26 | add state-horizon to the status line; note in §8 phase 5 that horizon is built in shadow |
| DATA_REVIEW.md | 66 | Target layer L4 = "bias (V1, Desk Bias Process)" | One bias system: swing bias, swing book and asset bias (2026-12-22); the daily macro bias (`js/core/macroBias.js`) is current for the macro bias area | OWNER_DECISIONS.md:128; plans/README.md "Macro bias" row | update L4, or point to CORE_BRAIN_ARCHITECTURE.md's layers |
| RATE_DIFF_NQ_LEADLAG_PLAN.md | 76 (and the file as a whole) | C.OG-pair finalists F8-F10: "confirmation not yet run"; the plan never records an outcome | Confirmation was run (TRADES and MIDPOINT): none of the 10 finalists confirmed; the lead question was later closed | `plans/RATES_NASDAQ_WORKLOG.md:27` (row 8 "none confirmed"), :31 (row 12 "lead question CLOSED"); `analysis/output/rate_diff_nq/confirm/RESULTS.md`, `confirm_mid/RESULTS.md` | add a one-line outcome at the top pointing to the worklog; mark as history |
| CORE_BRAIN_HANDOFF.md (active workstream's file) | 26 | "794 GET routes ... 68 wrapped engines" | 905 GET routes (1,249 in all); 85 wrapped engines | API_MAP.md:5; `ENGINES` in `js/core/engines.js` has 85 keys (node import) | date the counts ("as of 2026-12-06") or point to API_MAP.md |
| CORE_BRAIN_HANDOFF.md (active workstream's file) | 47-58 | "Dated checks (do these on the day)": Mon 7 Dec, up to 11 Dec, mid-December, 8 Dec | every date has passed; the file doesn't say whether any was done | the dates themselves vs today 2026-12-31 | mark each one done/dropped, or move the block to history |
| CORE_BRAIN_HANDOFF.md (active workstream's file) | 63 | Waiting on the owner (2): which scale for data surprises | Settled 2026-12-06: readers keep their own scale (SD of the last 60); the core's point-in-time z stays a side column; no switch planned | OWNER_DECISIONS.md:115; `js/core/registry.js:91` | remove it from the waiting list |
| CORE_BRAIN_HANDOFF.md (active workstream's file) | 66 | Waiting on the owner (5): a source for the NZD 2-year yield | Settled 2026-12-06: "No NZD 2-year pull." | OWNER_DECISIONS.md:116 | remove it from the waiting list |
| CORE_BRAIN_HANDOFF.md (active workstream's file) | 79 | "Never [push] between 00:00 and 00:45 London" | The blocked window is 00:00-01:15 London | root CLAUDE.md "Git and pushing"; `.githooks/pre-push:10` ("00:00-01:15 London") | change to 01:15 |
| HELIX_PROGRAMME_MAP.md | 19 | Week in review runs "(Fri)" | Recorded Saturday 09:00 (the week to Friday); moved from Friday 22:00 on 28 Nov 2026 | `jarvis_broadcast/setup_tasks.ps1:2`, :49, :57 | change "(Fri)" to "(Sat 09:00, the week to Friday)" |
| HELIX_PROGRAMME_MAP.md | 51 | A day's range comes from `/api/core/vol-forecast` `hl_p50` | Since 2026-12-30 the size of day is the QLIKE per-line median; Helix's facts take the QLIKE board over the vol-forecast row where it has one | `js/jarvis/helixConsistency.js:85-93`; OWNER_DECISIONS.md:57 | name the QLIKE per-line median (QLIKE board, vol-forecast as fallback) |
| STUDY_BOOK_2026-10-08.md | 10, 66-70 | The one untested input is the short-rate futures (SR3 vs €STR/Euribor); getting them is step 1 of what would move this forward | They were pulled (IBKR) and tested from 2026-10-09 in 12 studies: no lead in either direction replicated; the lead question is CLOSED | `plans/RATES_NASDAQ_WORKLOG.md:20-31` (rows 1-12); RATE_DIFF_NQ_LEADLAG_PLAN.md:8-11 | add a dated line under §5 pointing to the worklog; mark as history |
| DATA_AND_INTEGRATION_TRACKER.md | 15 | Cboe full-chain archive (18 chains to R2): **Live** | OFF since 2026-12-10: Cboe has refused the server (403) since about 2026-11-20 | `js/serviceFlags.js:178-181` (`cboeRawArchive`, on: false) | update the status (off; restore with SERVICES_ON=cboeRawArchive) |
| DATA_AND_INTEGRATION_TRACKER.md | 17 | Dealer-hedging state forward record: **Live** | OFF since 2026-12-10, same Cboe 403 | `js/serviceFlags.js:189-192` (`hedgingForward`) | update the status; say the forward record has a gap from 2026-12-10 |
| DATA_AND_INTEGRATION_TRACKER.md | 16, 34 | CME options `oi_raw_<date>`: "KV only, no second copy"; build #7 "second copy of the KV archives to R2: Not started" | OI capture days have a permanent R2 copy at `archive/oi_raw/<yyyy>/<date>.json` (read since 2026-11-01); the Cboe chains already went to R2 on 2026-10-19 (line 15 of this file) | `js/expiryTrackStore.js:8`, :36; `js/core/oi.js:75`, :83; DATA_MAP.md:114; `git log -S"archive/oi_raw"` → 521bb0011 2026-11-01 | mark #7 done (with the date) and fix line 16 |
| DATA_AND_INTEGRATION_TRACKER.md | 31 | Build #4: put vol-target sizing, the stop-risk map and the spread gate into "the bot", Not started | The bots that would take it are off; only the Signal Copier trades | OWNER_DECISIONS.md:111 | mark parked (bots off, 2026-12-03) |

### Checked and found consistent (not stale)

- DESK_ANALYST_PIPELINE.md §6 model pin: both desk tasks on `claude-sonnet-5`, which matches `js/modelRouter.js:125-126`.
- SPREADS_AND_RATIOS.md: `panel.insight.spreads` is still a preview surface (PAGE_MAP.md:423); its modules and `/api/spread-extras` exist.
- MACRO_HORIZON_CONTRACT.md: every file it names exists; commodity rules shown "shadow, no vote" agrees with the owner row of 2026-12-12. It came before the daily macro bias (2026-12-30) and that bias's NULL backtest (2026-12-31). Adding them would be an update; no line contradicts them.
- LAYER_INTERFACES.md, STYLIZED_FACTS.md, NEWSLETTER_MAGAZINE.md: every module, function (`ladders()`, `travelLevels()`, `showNl` / `nlInput` in atlas.html) and page they name exists and is live.
- TECHNICAL_ENGINE_PLAN.md: the frame has exactly the two engines it describes (`ENGINES = [STRUCTURE, ROOM]`, `js/core/technical.js:22`); `three-steps.html` is live.

### Not verified (left out of the table on purpose)

- Whether the morning desk run fires automatically. `js/serviceFlags.js:334-337` says `deskRun` is OFF by default (unless SVC_DESKRUN=1 is set), while HELIX_PROGRAMME_MAP.md:8 and the 2026-12-30 owner row describe a morning run, and `setup_tasks.ps1:4` names a laptop task "Jarvis Desk Run (06:30)". That can't be settled without the Railway environment and the laptop's task list.
- The state of the footprint capture, the S1 / S3 shadow windows, and the 6 Windows-only test failures in CORE_BRAIN_HANDOFF.md:88-90.

## Report 4

### Plans audit 4: stale claims in 22 plans (read-only; nothing in the repo edited, staged or committed)

Method: every file path in the 17 smaller plans was extracted and checked against `git ls-files`. Each claim about the current state was checked against `plans/OWNER_DECISIONS.md`, the code (`git grep`), the generated maps, `js/serviceFlags.js` and `plans/RESEARCH_REGISTER.md`. I checked the 17 smaller plans myself. Two helper agents checked `CORE_BRAIN_ARCHITECTURE`, `DATA_AGENT`, `RESEARCH_OPPORTUNITY_ENGINE`, `MACRO_DIRECTION_RESEARCH_PROPOSAL` and `ANALYSIS_2_ROADMAP` under the same rules, and their rows are merged in below. Claims I could not verify are left out.

### Verdicts

| Plan | Verdict | One line |
|---|---|---|
| RESEARCH_OPPORTUNITY_ENGINE | MOSTLY CURRENT | The header and the "Built?" column still say nothing is built. P1-P3 are built and run every weekday at 08:15. |
| CORE_BRAIN_ARCHITECTURE (active workstream's file) | MOSTLY CURRENT | Every file, page and route it names exists. Three tracker statuses and one KV key name disagree with the registry and code. |
| DATA_AGENT | MOSTLY CURRENT | Read as a dated inventory (2026-11-08) it holds up, but the Cboe capture is off, two "committed" files are gitignored and the line numbers have moved. Section 4 is already marked replaced, so it is a candidate to archive. |
| MACRO_DIRECTION_RESEARCH_PROPOSAL | MOSTLY CURRENT | Fine as a hypothesis catalogue, but it still says "nothing built or run". Phases 0-1 have run and been banked, and the owner chose the daily macro bias on 2026-12-30. |
| ANALYSIS_2_ROADMAP | STALE | Its programme and end goal (which way a touch resolves, continue-or-fade at the lines, the exhaustion surface) were closed by the 2026-12-29 vol reset. Archive it. |
| DATA_ASSET_MAP | MOSTLY CURRENT | A dated review (2026-10-31), but `plans/README.md` lists it as Current. Several items it calls "missing" are now held, and the generated `DATA_MAP.md` now answers "where does data live". |
| TERMINAL_BUILD_LIST | MOSTLY CURRENT | Four rows still marked TODO are built. The rest is mostly dated 2026-11-15/17, before the 2026-12-30 site map. |
| GOLD_LINE_SYSTEM_HANDOFF | STALE | It still headlines "GOLD: VALIDATED" and +0.302R. The tick check showed that edge was intrabar lookahead, and its "next job" is done. JORDAN_STEPS is where the up-to-date state lives. |
| SESSION_AWARE_FORECAST_SPEC | STALE | Never built. Its main endpoint (E1, a race to the band by 22:00) is a barrier-race test, which the 2026-12-29 vol reset closed. Archive it. |
| ml-ppo | MOSTLY CURRENT | A reference plan that never ran. Its forecast line and its first ML step are no longer the owner's choices. |
| MARKET_STATE_ENGINE_PLAN | MOSTLY CURRENT | `state.html` and `/api/state` are live as described. Phase 4 proposes retiring `index.html`, which the owner ruled out on 2026-12-31. |
| PAPER_LIBRARY | CURRENT | Every module and the library mount exist. |
| HELIX_IMPROVEMENTS | MOSTLY CURRENT | `plans/README.md` lists it as Current for Helix, but it reads as an all-open to-do list. Wave 0 items 0.1-0.9 and several later items are built and not marked done. |
| NEWSLETTER_TERMINAL_V2 | MOSTLY CURRENT | The status header says built. The older sections still say "design only, no built module". |
| BIAS_RESEARCH_SYNTHESIS | STALE | Its plan (P1-P5) has all been run and banked, and it recommends a slow weeks-scale desk bias that the P2 result and the owner's 2026-12-30 macro bias replaced. Mark as history or archive. |
| LAPTOP_TASKS | MOSTLY CURRENT | The V2 B0 row is moot (V2 is off), the index option chain step is paused, and the CB-expectations tasks are now in the laptop job registry. |
| JORDAN_STEPS | MOSTLY CURRENT | Statuses match the register. Open steps C and D may fall under the 2026-12-29 closed list (owner to read). |
| LESSON_COMPLIANCE_REVIEW | CURRENT | A dated review whose actions are all marked done, and the files it cites exist. |
| SWING_ENGINE_EVIDENCE_MAP | CURRENT | — |
| ONE_DESK_BIAS | STALE | It makes the desk run's rating the one headline lean. The owner's 2026-12-22 "one answer" decision says the desk run's own ratings are not drawn. |
| MISC_STUDIES | CURRENT | Statuses match the register (for example `ema-9-20-cross-3m-oot` is REGISTERED in both). |
| GOLD_CONTINUATION_PARKED | MOSTLY CURRENT | Parked correctly, but most of its "to run later" list is on the 2026-12-29 closed list. |

### Contradictions

| plan | line | the claim (short) | what is true now | evidence | suggested fix |
|---|---|---|---|---|---|
| CORE_BRAIN (active workstream's file) | 65 | "Three still compare: event-calendar, session-refs, release-outcomes" | event-calendar is adopted, and release-outcomes was removed from DATASETS. Only session-refs (switching) still compares. | `js/core/registry.js:448` status `'adopted'`; release-outcomes absent (commit 87597fd3e); the plan's own tracker lines 236 and 243 agree | Update the line |
| CORE_BRAIN (active workstream's file) | 228 | tracker: `cb-language` "switching" | adopted | `js/core/registry.js:372` | Update the status |
| CORE_BRAIN (active workstream's file) | 241 | tracker: `session-refs` "shadow", readers "none yet" | switching. The 07:00 digest and `/api/asia-today` read it. | `js/core/registry.js:495` | Update the status and readers |
| CORE_BRAIN (active workstream's file) | 181, 204 | compare summaries go to KV `core_compare_log_v1` | One log per dataset, `core_compare_log_<dataset>`; `_v1` is only read once, to carry the old log across | `server.js:23627-23630`; `js/storeRegistry.js:79` | Update both lines (line 413 already has the right key) |
| CORE_BRAIN (active workstream's file) | 137 | snapshot row "Bias engine issue (V1 / V2)" | V2 is off and its compute was deleted | `plans/OWNER_DECISIONS.md:113` (2026-12-04) | Change to V1 |
| DATA_AGENT | 72, 81 | Cboe full chains archived daily by `_cboeRawArchiveTick` (flag `cboeRawArchive`); percentiles usable ~Q1 2027 | Off since 2026-12-10 because Cboe has answered the server with 403 since about 2026-11-20. The history has stopped growing, so that date will not come. | `js/serviceFlags.js:178-181` (`on: false`) | Update: capture stopped |
| DATA_AGENT | 189, 369-370, 392 | Cboe-chain gamma percentiles and T2 "usable ~Q1-Q2 2027" | Same cause | `js/serviceFlags.js:179-181` | Mark as parked, no date |
| DATA_AGENT | 83 | `analysis/output/iv_term/iv_term_daily.csv` "(committed)" | Gitignored; on the laptop's disk only | `git ls-files analysis/output/iv_term` is empty; `.gitignore:760`; commit 67859c0f7 | Update |
| DATA_AGENT | 134 | STIR CSVs `analysis/output/stir/<EXCHANGE>_<symbol>.csv` "(committed)" | Gitignored; only the README and 3 `_superseded/` files are in git | `.gitignore:759`; commit 67859c0f7 | Update |
| DATA_AGENT | 72, 78, 136, 173, 653-654 | server.js line numbers (`_archiveDaily` 43951, `_ccLivePush` 8335, `_QT_KEY` 7859…) | Moved (`_archiveDaily` 49844, `_ccLivePush` 10724, `_QT_KEY` 9517) | `git grep -n` on `server.js` | Cite function names, not line numbers |
| DATA_AGENT | 539-542 | Agent `GROUPS` has no 'Data' group yet (only proposed) | 'Data' exists and holds the four opportunity-engine agents | `js/agentRegistry.js:25`, `:89-111` | History (the header already says so); archive candidate |
| RESEARCH_OPPORTUNITY_ENGINE | 5-6 | "Status: documentation only. No server route, no KV key, no agent is implemented" | P1 scanner, P2 push/server/KV and P3 question writer/board are built and run every weekday at 08:15 | `roe/` (scan.py, snapshot.py, questions.py, push.py); `server.js:4362-4393` (`/api/roe/push`, `/status`, `/questions`, `/runs`); `DATA_MAP.md:547` KV `roe_registry_v1`; `plans/README.md:40` | Update the header |
| RESEARCH_OPPORTUNITY_ENGINE | 75, 138, 464-466, 666 | KV keys and R2 snapshot "to be proposed, none created" | KV `roe_registry_v1` and R2 `forward/roe/snapshots/` exist | `DATA_MAP.md:130`, `:547` | Update |
| RESEARCH_OPPORTUNITY_ENGINE | 120-126 | §4 "Built?": snapshot, scanner, writer, queue, registry, board all "planned" | Rows 0-3, 5 and 6 are built, with the board live as `roe.html`; the evaluator and forward tracker are still not built | `js/agentRegistry.js:91,102,108,113`; `PAGE_MAP.md:191` | Update the rows |
| RESEARCH_OPPORTUNITY_ENGINE | 128, 586, 648 | Research QA "planned" / "gap" | It exists (research-protocol step 4.5, six outcomes) but is not yet automatic on ROE results | commit 3e4c5aceb; `scripts/research_qa.mjs`; `js/agentRegistry.js:139-141`; OWNER_DECISIONS 2026-12-13 | "Exists; still to wire to ROE results" |
| RESEARCH_OPPORTUNITY_ENGINE | 37, 323, 410 | lockbox evaluation "expected late November 2026" | Not run; there is no `forge/lockbox_log.json` | `git ls-files forge`; `plans/RESEARCH_REGISTER.md:168` | "Not yet run (as of 2026-12-31)" |
| MACRO_DIRECTION | 3 | "Proposal only: nothing built, registered or run" | Phase 0 (`direction-bar`) banked 2026-10-31; Phase 1 (`fx-factor-stack`) banked UNDERPOWERED 2026-11-01; the forward ledger is live | `plans/RESEARCH_REGISTER.md:264,433`; `analysis/output/direction-bar/RESULTS.md` | Add a status banner |
| MACRO_DIRECTION | 96 | FX factor stack "registered, not run" | Run and banked UNDERPOWERED | `plans/RESEARCH_REGISTER.md:433` | Update |
| MACRO_DIRECTION | 96, 332 | distribution forecast "registered, not run" | Abandoned by the owner 2026-12-12 | `plans/RESEARCH_REGISTER.md:407`; commit 92f334c8c | Mark as abandoned |
| MACRO_DIRECTION | 97 | "No forward ledger of directional forecasts" | `directionLedger` is on and issues B0-B3 forecasts | `js/serviceFlags.js:193-195`; `server.js:32994` | Update |
| MACRO_DIRECTION | 98 | two unreconciled cost sources | Reconciled in Phase 0 | `analysis/output/direction-bar/RESULTS.md:190-201` | Update |
| MACRO_DIRECTION | 99 | "`/api/event-day` doesn't exist" | It exists | `server.js:11717` | Delete the clause |
| MACRO_DIRECTION | 103 | "Don't build another daily macro direction score" | The owner decided to build the daily macro bias on 2026-12-30 | `plans/OWNER_DECISIONS.md:48`; `plans/README.md` Macro bias row | Mark as superseded |
| MACRO_DIRECTION | 419-421 | decision layer prints LONG / SHORT / NO-TRADE with EV on today.html | The macro bias is "a description the owner weighs, not a signal to trade", and the site is a macro dash | `plans/OWNER_DECISIONS.md:48`, `:51`, `:97` | Mark as history |
| ANALYSIS_2_ROADMAP | 34, 154-157, 223-229 | end goal: auto continue-or-mean-revert at the lines; P(continue) at each line | Closed: "which-way at the lines as an edge (base rates only)"; vol is an information layer; "trade systems come later" | `plans/OWNER_DECISIONS.md:36`, `:51` | Archive the plan |
| ANALYSIS_2_ROADMAP | 197-200, 242-243 | exhaustion probability surface; index break-shape rule | Closed: "any new single-horizon exhaustion, barrier-race or payoff-geometry test" | `plans/OWNER_DECISIONS.md:36` | Archive the plan |
| ANALYSIS_2_ROADMAP | 266, 294 | live NQ σ from Yahoo NQ=F, research from OANDA | Since 2026-12-30 the ladder family, HAR shadow, IV-adjusted export and chosen forecast read OANDA for NQ | `js/volForecastScheduler.js:63`, `:171-175` | "Fixed for the ladder/export family" |
| ANALYSIS_2_ROADMAP | 267, 294 | SPX500 uses class-default params | Fixed by an alias map | `js/forecastLadder.js:58-60` | Mark as fixed |
| ANALYSIS_2_ROADMAP | 295-296 | `serviceFlags.test.mjs` fails on CRLF | Now splits on `/\r?\n}\r?\n/` | `js/serviceFlags.test.mjs:197` | Delete |
| ANALYSIS_2_ROADMAP | 29 | show how each analysis improves "bots" | The atlas, fib, vol, motif and OI bots have been off since 2026-12-03 | OWNER_DECISIONS backfilled row 2026-12-03 Bots | Mark as history |
| DATA_ASSET_MAP | 109 | MOVE: "the live feed stops 2026-09-21" | MOVE is live: one daily series, the last finished close (owner row 2026-12-28) | `server.js:25985` `_moveDaily` (Yahoo ^MOVE, 400 days); `plans/OWNER_DECISIONS.md:69` | Update |
| DATA_ASSET_MAP | 89 | cross-currency basis live "registered, never built" | `/api/xccy-basis` exists, fed by the laptop IBKR pull | `API_MAP.md` (route listed); `plans/LAPTOP_TASKS.md:23`; `js/core/laptopJobs.js:31` | Update |
| DATA_ASSET_MAP | 132, 167 | Events: "Missing: auction results"; auction calendars "never touched" | Treasury auction results and upcoming auctions are held | `DATA_MAP.md:199`, `:208` (TreasuryDirect) | Update |
| DATA_ASSET_MAP | 82 | Rates: "Missing: live SONIA/€STR/TONA/CORRA" | €STR, SONIA and CORRA archived daily since 2026-11-01 (the plan's own line 190) | `plans/DATA_ASSET_MAP.md:190` | Update line 82 (TONA still open) |
| DATA_ASSET_MAP | 217 | §4C "put dormant assets to work in the engine (state.html)" | New analysis is built in the core (`js/core/registry.js`, `/api/core/*`), not in state.html | root `CLAUDE.md` "Build on the core"; `plans/CORE_BRAIN_ARCHITECTURE.md` | Mark §4C as history, or point to the core |
| DATA_ASSET_MAP | whole file | Listed as Current for "Data and feeds" | `DATA_MAP.md` (generated nightly, 2026-12-31) is now the map of where each dataset lives | `plans/OWNER_DECISIONS.md:18`; `DATA_MAP.md` header | Banner: "dated review 2026-10-31; for locations see `DATA_MAP.md`" |
| TERMINAL_BUILD_LIST | 62 | Rate probabilities: "ECB and BoJ TODO" | ECB, BoE and BoJ are priced meeting by meeting from the laptop futures strip, shown on the "What the futures price" card | `js/cbMeetingPath.js:2`, `:30-35`; commit e67194ac1 (2026-11-16) | Mark DONE (e67194ac1) |
| TERMINAL_BUILD_LIST | 156 | Register the gold ETF issuer hosts in `js/dataFeeds.js`: TODO | Registered | `js/dataFeeds.js:445` | Mark DONE |
| TERMINAL_BUILD_LIST | 161 | Build SHA and deploy time on `/api/version`: TODO, "no way to prove which commit is live" | `/api/version` returns `_BUILD_INFO` (git SHA or Railway SHA, start time) | `server.js:5547-5552`, `:5571` | Mark DONE |
| TERMINAL_BUILD_LIST | 45 | CFTC positioning board: TODO | A Positioning tab with COT and futures positioning exists | `js/terminal/tabRegistry.js:58` (`tab.pos`) | Mark DONE (or say what is still missing) |
| TERMINAL_BUILD_LIST | 87, 177 | IV smile over time from the held Cboe chains | The Cboe chain capture has been off since 2026-12-10 (403); the laptop index-chain step is paused too | `js/serviceFlags.js:178-181`; `scripts/rates_line/run_cb_expectations.bat:35-36` | Mark PARKED (no data source) |
| GOLD_LINE_SYSTEM_HANDOFF | 15 | "Next job: the target + stop study (§6). Nothing else." | Done (§10 of the same file: `gold-line-target-stop` banked) | `plans/GOLD_LINE_SYSTEM_HANDOFF.md:163` | Update the header, or point to JORDAN_STEPS |
| GOLD_LINE_SYSTEM_HANDOFF | 175, 199-202 | "GOLD: VALIDATED, OOS +0.106R"; Jordan version "+0.302R"; next: "tick-data fill check" | The tick check is done: on tick paths +0.30 falls to +0.076R [-0.074, +0.195], so "the M1 edge was the intrabar lookahead; not a system". The file never records this. The 12-08 NT8 re-run gives +0.069R. | `plans/RESEARCH_REGISTER.md` row `gold-line-tick-check`; `plans/JORDAN_STEPS.md:30`; this file's own line 209 | Add the tick-check result beside §11/§12; mark the handoff as history and point to JORDAN_STEPS |
| SESSION_AWARE_FORECAST_SPEC | 3, 23, 59 | Shadow spec awaiting approval; E1 = chance of first touching the p75 band after a checkpoint, by 22:00 | Still not built (no `forge/shadow_models/session_aware_v1.json`, no `sas1` key in code). E1 is a barrier-race test, which the 2026-12-29 reset closed: "any new single-horizon exhaustion, barrier-race or payoff-geometry test". | `git grep sas1` finds no code; `plans/OWNER_DECISIONS.md:36` | Archive the plan, with a banner citing the 2026-12-29 row |
| ml-ppo | 81-82 | the forecast lines are "layer 3's HAR-800 ladder (the system's preferred forecast)" | The owner chose the QLIKE per-line lines (2026-11-26, restated 2026-12-30); HAR runs as a shadow | `plans/OWNER_DECISIONS.md:57`, `:102`; `/api/har-shadow` | Update the line |
| ml-ppo | 174 | recommended start: Phases 0-2 | The owner's ML decision: test after 2027-01-04, first question "does a model beat the QLIKE lines on size of day" | `plans/OWNER_DECISIONS.md:44` | Note that the owner's first ML question is a different one |
| ml-ppo | 124-127 | Phase 4: skip / follow / fade at every line touch | Closed: "which-way at the lines as an edge"; fades at the lines | `plans/OWNER_DECISIONS.md:36` | Mark Phase 4 as closed |
| MARKET_STATE_ENGINE_PLAN | 156-161 | Phase 4: retire `index` (and others) into state.html; move `index.html`'s KV writer so index can retire | Owner, 2026-12-31: "Keep index… Do not propose retiring it." `indexv2`, `desk` and `terminal` already forward to `desk-terminal.html`, not state.html. | `plans/OWNER_DECISIONS.md:14`; `PAGE_MAP.md:324` | Strike Phase 4, or mark it as history |
| MARKET_STATE_ENGINE_PLAN | 160-161 | the Gold, GoldV2 and ConfluenceBot bots read index's KV keys | Those bots are off; only the Signal Copier trades | OWNER_DECISIONS backfilled row 2026-12-03 Bots | Mark as history |
| MARKET_STATE_ENGINE_PLAN | 164 | rule 1: a page that needs state reads `/api/state` | Pages read layers through the core (`/api/core/*`). The core's state engines (`/api/core/state-risk`, `state-policy`, `state-horizon`…) exist, and `/api/state` is not a core engine. | root `CLAUDE.md` "Build on the core"; `API_MAP.md:27-29`; `js/core/engines.js` and `js/core/catalogue.js` have no `/api/state` | Point the rule at the core |
| HELIX_IMPROVEMENTS | 17-39 | Wave 0 (0.1-0.20) listed as open problems | 0.1-0.9 are fixed in code, each tagged "Helix review 0.x" (e.g. `timesWord` now one decimal below 2) | `git grep "Helix review 0."` hits 0.1-0.9; `js/terminal/jarvisSessionCore.js:64-65` | Add a status column: DONE for 0.1-0.9 (then check the rest) |
| HELIX_IMPROVEMENTS | 76, 82, 91 | Wave 3.1 `/api/helix/bundle`, 3.7 Helix daily record `helix/days/<date>.json`, 3.10 roll health from `rates-legs/_health.json`: to build | All three are built | `js/helixRoutes.js:7`, `:221`; `js/core/engines.js:103`; `js/dataArchive.js:110`; `js/helixBundle.js:4`, `:106` | Mark DONE |
| HELIX_IMPROVEMENTS | 110-112 | Wave 4.13: audio-only podcast feed (MP3 + RSS), release-day special: new formats | Both exist: a private and a public RSS feed, plus release specials | `js/jarvis/helixBroadcast.js:12`; `js/deskSnapshot.js:264`; `jarvis_broadcast/broadcast_core.py` (release special); OWNER_DECISIONS 2026-12-10 release slots | Mark DONE |
| HELIX_IMPROVEMENTS | 30-31, 105 | ElevenLabs pitch and speed fixes (0.12, 4.8) | Podcasts are Chatterbox, with no fallback to another voice (HOLD on failure) | `plans/OWNER_DECISIONS.md:72-73` | Check whether the broadcast still uses ElevenLabs; if not, drop these rows |
| NEWSLETTER_TERMINAL_V2 | 3, 135 | "Review and design only: nothing on the live site changes"; "no built module, no test" | Built, and the file's own header says so (line 13): `js/newsletterTermV2*.js` (6 modules) and tests, live on Atlas as kind `desk-terminal2` | `git ls-files js/newsletterTermV2*`; `atlas.html:705`; `js/infoMap.js:143` | Mark §1-§11 as the pre-build review (history) |
| BIAS_RESEARCH_SYNTHESIS | 65-84, 88-94 | "What has never been tested": P1-P5 are the plan | All five have been run and banked: `mtf-structure`, `slow-bias-clock`, `regime-picks-rule`, `positioning-flow-inputs`, `pre-release-ranging` | `plans/RESEARCH_REGISTER.md:184-190` | Mark as history; link the five results |
| BIAS_RESEARCH_SYNTHESIS | 102-106 | "The bias the desk publishes should be a slow weeks-scale view (P2 decides its form)"; the timeframe-conflict neutral is "the most likely" useful rule | P2 banked: "Daily bias stays off the slow clock". P1: conflict-as-no-view lowers accuracy on the kept days. The owner chose the daily macro bias (2026-12-30). | `plans/RESEARCH_REGISTER.md:184`, `:187`; `plans/OWNER_DECISIONS.md:48` | Archive, or add a banner |
| ONE_DESK_BIAS | 11, 15-23 | The desk call (the morning desk run's rating, `head.ratings`) is the one lean on the terminal cards and today.html | Owner, 2026-12-22: "One bias system (swing bias, swing book, asset bias); the desk run's own ratings are not drawn." The service flag also says the automatic morning desk run has been off since 2026-11-03 unless `SVC_DESKRUN=1` (Railway not checked). | `plans/OWNER_DECISIONS.md:128`; `js/serviceFlags.js:334-337` | Archive, with a banner citing the 2026-12-22 row |
| LAPTOP_TASKS | 22 | One-off task: run `b0.py --d20` to write `js/biasScoreboardBaselinesD20.json` before the V2 freeze | Bias Engine V2 is off (2026-12-04), so the task is moot; the JSON does not exist | `plans/OWNER_DECISIONS.md:113`; `git ls-files js/biasScoreboardBaselinesD20.json` is empty | Remove the row (or mark it dropped) |
| LAPTOP_TASKS | 24, 88 | Index option chains are pulled by `run_cb_expectations.bat` after the skew step and "ride the two tasks" | Paused since 24 Dec 2026 (owner): `INDEX_CHAINS=paused` until the rebuilt pull passes a live run | `scripts/rates_line/run_cb_expectations.bat:35-36`; commit "Index option pull rebuilt…" 2026-12-24 | Update: paused, and how to switch it back on |
| LAPTOP_TASKS | 3, 23, 32 | CB expectations "NOT SCHEDULED"; "the one task to create now" (0730 and 1730) | The laptop-jobs registry now lists and monitors `MacroFX CB expectations 0630`, `0730` and `1730` (a 0630 run the plan does not mention) | `js/core/laptopJobs.js:30-32`; `scripts/laptop_jobs/report_jobs.py:51-53` | Mark the 2026-11-16 evidence as history; the live state is `/api/core/laptop-jobs` |
| JORDAN_STEPS (owner to read) | 51, 54 | Open steps C (poke size on NQ/6E) and D (re-run the EUR/JPY and 24-market scans) of the line fade system | The 2026-12-29 reset closes "blind or gated fades at median / 75th / budget-consumed levels" and "forecast H-L lines as fade targets". Jordan's system is an arm-then-retest fade at the P75/P90 lines. Whether that row covers it is the owner's call; the register still has both steps REGISTERED. | `plans/OWNER_DECISIONS.md:36`; `plans/RESEARCH_REGISTER.md:113-115` | Ask the owner once, then mark C and D as closed or carry on |
| GOLD_CONTINUATION_PARKED | 15-31 | "To run later": far targets, wider stops, failed fade then flip, retest entries, acceptance, reach odds and which-way at the lines | On the closed list: "which-way at the lines as an edge (base rates only)", "forecast-vs-fade geometry", "any new … payoff-geometry test"; "never re-opened without new evidence from the owner" | `plans/OWNER_DECISIONS.md:36` | Add a banner: closed by the 2026-12-29 vol reset unless the owner reopens it |

### Found on the way (outside the 22 plans)

- **`API_MAP.md` and `docs/openapi.yaml` miss the whole `/api/library/*` family.** `PAPER_LIBRARY.md` lists papers, paper, search, pdf, progress, tags, case, todo, read-next, listen, audio, index and find. They are mounted through `app.use('/api/library', _libGate)` and a dispatcher in `js/libraryApi.js` (`server.js:7701-7712`), not through `app.get`, so `scripts/build_site_maps.mjs` does not see them. `grep -c /api/library API_MAP.md` returns 0. `library.html` and `courtroom.html` read them.
- **`plans/README.md` lists three of these plans as Current:** `GOLD_LINE_SYSTEM_HANDOFF.md` for the gold line system, and `DATA_ASSET_MAP.md` and `HELIX_IMPROVEMENTS.md` for their areas. Updating the README rows matters as much as fixing the files.
- **The register still carries `bias-engine-v2-shadow` as FORWARD**, waiting on "B0 d20 from the laptop", though V2 has been off since 2026-12-04 (`plans/RESEARCH_REGISTER.md`, the row after `mtf-structure`).

### Not verified, left out

- Whether the desk run fires each morning: the code default is off, but `SVC_DESKRUN` on Railway was not checked.
- Whether the laptop's scheduled tasks actually ran.
- Wave 0 items 0.10-0.20 and most of waves 1, 2 and 5 in HELIX_IMPROVEMENTS, because their code carries no "Helix review" tag.
- TERMINAL_BUILD_LIST row 162 (Overview wider than the viewport, "DOING").
- Every dated count and freshness figure (treated as history).

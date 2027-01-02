# server.js split: the plan

**Status: started 2027-01-01.** Owner: start now with slices that cannot collide with the Desk Terminal session (sections no
Desk Terminal commit has touched, quiet for weeks); the desk areas wait until that session ends (`plans/OWNER_DECISIONS.md`). The numbers below come from a read-only scan of `server.js` on 2026-12-31
(sections are the `// ── ` headers; "uses" = identifiers it reads that another section declares).

## What is in it

- **52,332 lines, 459 sections, about 1,115 routes registered directly, 169 background-job registrations (`svcInterval`), 589 import lines.**
- Changed by 218 commits in the 14 days to 31 Dec (about 15 a day, 5,700 lines), from every workstream: it is where parallel
  sessions collide most. Only 3 of the 33 Desk Terminal commits in that time touched it.
- **A small shared kit everything leans on.** The setup before the first section (653 lines, used by 110 sections) and seven
  sections used by 40 to 140 others: in-memory monitoring state (140), the boot runner that skips a recent run (129), the
  Surface Lab helpers (79), the one call path for every model call (44), the Telegram master switch (42), the spend ledger (40)
  and the macro-equity data cache (40).
- **116 sections (about 7,400 lines) are self-contained**: they read at most two other sections and nothing reads them. These
  can move first with almost no risk.
- By area (from section titles, rough): vol, ranges and forecast lines about 8,400 lines; rates, central banks, macro and
  releases about 6,200; Desk Terminal and desk about 4,900; options, OI and Cboe about 3,800; research and backtests about 3,500;
  AI calls, spend, Telegram and monitoring about 2,700; data feeds and stores about 2,500; C.OG and levels about 2,300; Helix and
  the newsletter about 1,900; bots and paper records about 1,700; about 14,500 not yet placed.

## How it divides

Into `js/<area>Routes.js` files, each exporting `mount<Area>(app, deps)`, the pattern the repo already uses
(`js/multiverseRoutes.js` `mountMultiverse`, `js/deskBoardRoutes.js`). They sit in `js/` (not a new `server/` folder, as first
planned) because the map builders and the core route guard (`js/core/routeGuard.test.mjs`) already read every `js/*.js`. `server.js` keeps the setup, the middleware and the
catch-alls, and calls each mount **at the line where its code stood today**, so routes register in exactly the same order
(Express picks the first match: order is behaviour). The shared kit becomes `server/kit/*.js`, imported by the areas.

## The order

0. **The checks before any move** (one push): a script that lists every route in registration order, with its method, path and
   middleware, from the running app (`app._router.stack`), saved as the before-list. The 33 tests and 8 scripts that read
   `server.js` as text (the map builders, the route guard, coverage) learn to read `server.js` plus `server/**/*.js`.
1. **Self-contained slices**, about ten sections at a time, area by area, starting with areas few sessions touch (bots and paper
   records, C.OG and levels), each its own push.
2. **The shared kit**, one piece at a time, most-used last (the monitoring state and the boot runner are read by 130 or more
   sections, so they move when everything around them already imports cleanly).
3. **The remaining areas**, busiest last (vol and lines, rates and macro, the desk), each split into slices of under 1,500 lines.

## How each slice is proven identical

A pure move: no logic, name or wording changes in the same push. Each slice passes all of these before it is pushed:
- the route list in registration order is **byte-identical** to the before-list;
- the background job list (`js/serviceFlags.js` names, intervals, boot order) is identical;
- `node --check`, the full suite (`node scripts/run_tests.mjs`, the seven laptop-only failures excepted) and the push guard;
- after deploy, `node scripts/check_live.mjs` CLEAN, and the same answers from a fixed set of live GETs before and after;
- pushed outside 00:00 to 01:15 London, at a quiet hour, with a line in the active handoffs so other sessions pull first.

## Risks and how they are handled

| Risk | Handling |
|---|---|
| Another session has an unpushed edit to a section that moves | Announce each slice in the handoffs; move quiet areas first; a session that hits a conflict re-applies its edit in the new file (the slice's commit lists old line → new file) |
| Route order changes behaviour | mounts are called at the old position; the route list must be byte-identical |
| A hidden shared variable (a `let` one section reassigns that another reads) | the scan lists every cross-section identifier; a reassigned one moves into the kit as an object with a getter, never copied |
| Tests or builders that read `server.js` text miss the moved code | step 0 changes them first; the API map's route count (1,308) must not drop |
| A slow, half-done split leaves two places to look | `MODULE_MAP.md` and `API_MAP.md` show each route's file; the split stops at any clean slice boundary |

## Tools

- `scripts/server_split/move_slice.mjs --from "<header>" --to "<next header>" --module <name>Routes --mount mount<Name> --about "…"`:
  a dry run by default, `--write` to move. It copies the body byte for byte (not re-indented), rewrites `import('./js/x.js')`
  to `import('./x.js')`, imports what the slice used from the same files, passes the few server.js values it needs, drops
  server.js imports only the slice used, and refuses when the slice reassigns a server.js name, reads a value declared after
  it, or uses a name it cannot place (`scripts/server_split/freeNames.mjs`).
- `scripts/server_split/route_order.mjs [--rev <commit>]`: every route and `app.use` in registration order, with each mount call
  opened up. Before and after must be byte-identical.
- `scripts/server_split/candidates.mjs <blame.txt>` lists the movable runs: nothing else in server.js uses a name the section declares,
  no background job or `app.use`, no line changed in the last 14 days and no Desk Terminal commit in the last 30.
- **Work in a worktree outside the shared folder** (`git worktree add --detach <dir> origin/main`, link `node_modules`), push
  from there, then `git pull` in the laptop clone. Otherwise, **move only when server.js matches the last commit**, then commit and push the move straight away. Other sessions edit
  server.js in this same folder and some write the whole file: on 2027-01-01 the first slice was written at 00:30 and overwritten
  by another session's save at 00:36 (their copy still had the old lines). Staging only the move does not help: their next commit
  of the file would undo it. `move_slice.mjs --write` refuses while `git diff HEAD -- server.js` is not empty.

- **Tests and scripts that read server.js as text** read `serverSource()` from `js/serverSource.js` (server.js plus every moved
  module, listed in `SPLIT_MODULES`, which the move tool keeps). The full suite names any that still read server.js alone and
  look for moved code: on 2027-01-01 `js/serviceFlags.test.mjs` (the MVE forward job's switch) and `js/deskPack.test.mjs`
  (`/api/market-sense/last`).

## Progress

| Date | Slice | Lines | Routes | Proof |
|---|---|---:|---:|---|
| 2027-01-01 | EMA-crossover A/B … Strategy Lab (15 sections, last changed 2026-08-26) → `js/researchBacktestRoutes.js` `mountResearchBacktests` | 1,051 | 31 | Route list identical (1,179 entries), body identical except 2 import paths, 33 server.js imports dropped, `js/researchBacktestRoutes.test.mjs`, full suite. (A first try at 00:30 was undone by another session's save; re-run at 01:17 on a clean server.js.) |
| 2027-01-01 | Nine quiet runs (last changed 86 to 133 days ago, research and backtest routes only) → `js/rangeSpreadBacktestRoutes.js`, `mveRoutes.js`, `forecastHarnessRoutes.js`, `factorBookRoutes.js`, `tradeLabRoutes.js`, `asiaRangeBacktestRoutes.js`, `fadeResearchRoutes.js`, `qmrGoldJournalRoutes.js`, `reversalResearchRoutes.js` | 3,067 | 124 | route list identical (1,179 entries); each body byte-identical to the removed text; every value passed in is a `const` or a function declaration nothing reassigns; `js/serverSplitMounts.test.mjs` mounts all ten moved modules; full suite. Done in a worktree outside the shared folder, so no other session's save could undo it |
| 2027-01-01 | **Fault, fixed live:** two files from the nine above (Trade Lab, NQ-QMR journal) used a name read only through the spread operator (`...vumanchuMtfData(…)`, `...NQ_QMR_DEFAULTS`), which the name scan took for a property access; `/api/vumanchu/mtf` and `/api/nq-qmr/walkforward-retrain` threw from 08:37 to 09:55. Fixed in 51e7e3e44; the scan now reads `...name` as a use, the import reader no longer runs past an import with no `from`, and `js/serverSplitFreeNames.test.mjs` checks every moved file for a name it never gets | | | checked live: `/api/vumanchu/mtf` answers |
| 2027-01-01 | Ten more (COT/FOMC backfills, COG v2 historical, liquidity research, OI history backfill, fill realism, econ trend, diversification, liquidity levels, macro-conditioner, EOD activity) → `js/cbSentimentBackfillRoutes.js` … `js/eodActivityRoutes.js` | 1,614 | 35 | as above, plus `serverSplitFreeNames`. Left where they are: Pattern Lab (reassigns server.js state), COG/QMR replication (reads a value declared after it), FX-factor v2 (uses `require`), the OI bot plan preview (sends Telegram), and every section that calls a model |
| 2027-01-01 | Three model-calling routes: backtest AI analysis, historical synthesis, "Explain this" → `js/backtestAiRoutes.js`, `historicalSynthesisRoutes.js`, `explainThisRoutes.js` | 226 | 3 | as above. `callModel` is passed in unchanged (one call path); `callModelWiring`, `aiJobs` and `aiRoutingLoad` now read `serverSource()`, so every moved model call is still checked. Left: the AI settings block (reassigns `_aiJobsOff`, `_aiOverride`), OI-wall reachability and every OI bot section (owner 2027-01-01: the OI bots are in use), Pattern Lab (the Pattern live bot reads it) |
| 2027-01-01 | **Retired, not moved (owner's yes):** the COG/QMR replication work. 13 routes (`/api/nq-qmr/*` backtest, m5-candles, hold-to-target, spread-check, m1-validate, tearsheet, optimize, walkforward-retrain; `/api/qmr-v2/*`; `/api/cog-v3/*`), their engine code and jobs, the page `qmr-tearsheet.html`, `js/qmrV2Engine.js`, `js/cogV3Engine.js` → `archive/` (server code in `archive/js/qmr_cog_v3_retired_2027-01-01.js.txt`). The gold trade store and gold journal stay, now in `js/goldJournalRoutes.js` | ~1,250 removed | 13 | route list = the old list minus exactly those 13, order unchanged (1,166). Kept because live code reads them: `_getNqQmrBars` and `_fetchNqM5Day` (COG signal log), `_qmrNetReturn`/`_qmrStats` (Liquidity Gate), `js/qmrCore.js` (`groupBarsByDate`), the COG shadow and signal log, `/api/cog-rep/oi-signal-check`. Banked verdicts, preregs and results untouched |

## Owner notes that shape the rest

- **The OI bots are in use** (owner, 2027-01-01): their sections stay in server.js unless the owner asks.
- **Pattern Lab** is read by the Pattern live bot on the server: treat it as bot code.
- **The COG/QMR replication work** was retired rather than moved (owner's yes, 2027-01-01; see the progress table).

## Found on the way (owner's call, not part of the move)

Sections for bots that have been off since 2026-12-03 (for example the Vote Atlas live bot state fed to the model, `volatility_bot_v2`) and the diagnostic
heap sampler (629 lines) are candidates to retire rather than move. That is a removal, so it needs the owner's yes first, and
is listed separately when the split starts.

## Size of the job

About 40 to 50 pushes over several sessions, at about 1,000 to 1,500 lines each. Step 0 and the first slices fit in one session.

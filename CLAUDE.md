# MacroFXModel: rules for every session

Order of authority: `plans/OWNER_DECISIONS.md`, then this file, then `MD files/CLAUDE.md` (strategy and research rules,
read before strategy or backtest work). The story behind each rule is in `plans/archive/ROOT_CLAUDE_FULL_2026-12-31.md`.

## Owner decisions

- Read `plans/OWNER_DECISIONS.md` before you change, build or run anything in an area it covers.
- When the owner decides ("going forward", "from now on", "use this for all", or picks between options), write the row
  in the same turn, before any other work. A decision you can't build yet goes in as TO BUILD. Never re-ask it; a
  summary or handoff never calls it unconfirmed.

## Finish what was asked

- When the owner asks for more than one thing, end the reply with a short list of each one: **done**, **not done**
  (why), or **skipped** (why). Nothing is dropped silently. This includes the asks inside one message and any still
  open from earlier in the session, including after a summary.
- Answer the question that was asked first. If you went somewhere else on the way, say so in one line.
- When a reply is short or could mean two things ("1,2 archive", "yes"), say in one line how you read it, then act. A name or
  phrase you do not know: look in `plans/GLOSSARY.md` before guessing. Misreading the owner is the second most common
  reason they have had to correct a session (`plans/CORRECTION_BASELINE.md`).

## Finding your way

- What the site has, generated from the code (`node scripts/build_site_maps.mjs`, refreshed nightly): `PAGE_MAP.md` (every page,
  what it shows, what it reads, live or retired), `API_MAP.md` and `docs/openapi.yaml` (every route, its layer, the data and shape
  it serves, who reads it), `MODULE_MAP.md` (every code module, what it does, its exports and who imports it), `DATA_MAP.md` (every data folder, R2 prefix, live feed and stored record: where it lives, what fills it, who reads it). Look there before building or analysing, to find what already exists.
- `REPO_MAP.md` lists every top folder and what it is for (`node scripts/build_repo_map.mjs` rebuilds it; give a new
  folder a line in its DESCRIPTIONS). `plans/README.md` names the current plan per area. `plans/archive/` is history:
  never take guidance from it. A replaced plan moves there with the banner, and its links are updated.

## Build on the core (one true analysis)

Read `plans/CORE_BRAIN_ARCHITECTURE.md` first (owner, 2026-12-04).
- Layers: 0 raw stores, 1 core datasets, 2 fundamentals, 3 derived engines, 4 decision rules, 5 narrative (Helix,
  newsletter, desk run), 6 views. Each layer reads the one below through the core (`js/core/registry.js`,
  `/api/core/*`), never a raw store, when the core holds it. Research and backtests read core data the same way.
- A new analysis route is a wrapped engine in `js/core/engines.js` or a dataset in `js/core/registry.js`; a
  settings/status/admin route goes in `js/core/catalogue.js` at layer 0. `js/core/routeGuard.test.mjs` enforces it.
- Migrating a reader: move its calculation into the core unchanged, prove identical numbers on production, then
  switch. Never change scale, units or meaning on the way.
- Update the migration board (Claude artifact `96808ff3-62f2-4815-9782-24ca31c7229a`) when a step lands.

## Git and pushing

- Every push to `main` restarts the live server. Commit as often as you like; push once per finished piece of work
  (a series: commit each, push once at the end). Cloud sessions open a draft PR instead; one merge per piece.
- No push to `main` between 00:00 and 01:15 London (overnight rebuild). The pre-push hook blocks it. Before an
  early-hours push, check `railway logs -n 300` shows `[reference-engine-rebuild] nightly tick complete`. Only a
  broken live site overrides: `LIVE_FIX=1 git push`.
- This laptop clone: `git pull` before you start and before you push (it rebases and autostashes), push from the
  folder you committed in, and stage only your own files: other sessions work in the same folder. `git status -sb`
  should show no ahead/behind; if it does, run `git cherry origin/main main` and never reset over a `+` line.
- Just push: the guard (`scripts/prepush_guard.mjs`) runs by itself, once, for 90 seconds at most. Don't run it by hand first.
  It runs the tests of the files being pushed plus the list guards. A test that fails stops the push: fix it (add the one
  line to the list it names, or update a test pinned to wording you changed). Never `--no-verify`. A test that runs out of
  time is left to GitHub, which runs every test after the push: look there when the guard says so. If another session
  pushed first, rebase and push again.
- Full suite: `node scripts/run_tests.mjs` (what CI runs; `tests/KNOWN_FAILING.json` lists the exceptions).
- Commits end with the Co-Authored-By line. The public repo carries no P&L and no credentials.

## Checked means checked

- After a push that touches Helix, the Letter or a shared number, run `node scripts/check_live.mjs`. Say "checked"
  only when it prints CLEAN, and say what it doesn't cover (layout, video, podcasts).
- A new kind of fault found by hand goes into `js/jarvis/publishedCheck.js`. A new route serving one of those numbers
  from its own copy goes into `_pcRun` in `server.js`.

## Laptop

- The laptop records the H.E.L.I.X. broadcasts (07:00, 21:00, Sunday 18:00, release specials). Run any research,
  sweep or backtest longer than a few minutes at below-normal priority:
  PowerShell `Start-Process python -ArgumentList 'script.py','ARGS' -NoNewWindow -PassThru | % { $_.PriorityClass = 'BelowNormal' }`,
  or in Python `import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)`.
- Only the Signal Copier trades: never lower its priority or stop it. The atlas, fib, vol and motif bots are off
  (owner, 2026-12-03); the OI bots are in use (owner, 2027-01-01): be careful around their code. Never start, stop
  or change a bot without being asked. Stop only processes you started.

## Results and honesty

The owner is a capable builder, not a trading expert, and wants a teammate who tells the truth on the way in and out.
The `results-honesty` skill is the working contract; `MD files/CLAUDE.md` has the full rules.
- Say which you mean: built, works, or has edge. In-sample or no-cost numbers are not results. Name the benchmark.
- Pre-register what "worked" and "didn't" look like (`research-protocol`). Verdicts: VALIDATED, NULL, UNDERPOWERED, CONTEXT.
- Before a null, run the `bug-audit` agent with the code and data only, never your hypothesis. If it's clean, the
  null stands: say so plainly and decompose it. Don't oversell the next idea to soften it.
- No "promising" or "real signal" without evidence. Don't predict an untested idea's outcome; a gut read is labelled a guess.
- When corrected, check the correction against the data. Switch if it holds, without a long apology; if it doesn't,
  say why in a line or two.

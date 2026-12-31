# MacroFXModel: rules for every session

> **Archived 2026-12-31.** The root `CLAUDE.md` as it stood before the owner had it cut to plain rules ("yes cut the root CLAUDE.md"). Kept for the incident history behind each rule. History, not current guidance: the rules in force are in the root `CLAUDE.md`; standing decisions are in `plans/OWNER_DECISIONS.md`.

## Push to main once per piece of work

Every push to `main` restarts the live server. Each restart reloads data, which costs memory and money: there were 161
deploys on 2026-11-29, and these restarts were the main cause of the 2 to 4 GB memory spikes.

Measured again on 2026-12-23 (41 deploys, the most in 10 days): **26 of the 27 memory readings at or above 3 GB fell within 8 minutes of a
deploy, and outside those windows the server never passed 2.31 GB.** A boot reloads ~15.3M M1 bars plus the level-atlas R2 snapshots — about
6 minutes of raised memory per restart. It is not a leak, and 4.5 GB against a 24 GB limit is not dangerous: the risk is a restart mid-job.

- Commit as often as you like. Push to `main` once, when the piece of work is finished, not after each small step.
- A series (lessons, classes, pages, research results): commit each one, then push once at the end of the batch.
- Don't push between 00:00 and 01:15 London (the overnight rebuild window). The reference-engine rebuild starts at 00:30 and ran to 01:09 on
  2026-12-23; a push at 00:46 restarted the server mid-rebuild, the job resumed on every boot, and the server restarted four times in 20 minutes.
  Check the log says `[reference-engine-rebuild] nightly tick complete` (`railway logs -n 300`) before an early-hours push.
  **This is a guard now, not just a rule**: `.githooks/pre-push` runs `scripts/push_window.mjs` and stops a push to `main` inside the window.
  It is scoped to `main` (a session-branch push at 00:30 is not a deploy, so it is not blocked) and defaults to blocking if the target is unknown.
- Exception: if something on the live site is broken, push the fix straight away, at any hour — `LIVE_FIX=1 git push`. That is the window's own
  override and it still runs the guard tests. `SKIP_GUARD` and `--no-verify` do **not** get past the window.
- Cloud sessions work on their session branch and open a draft PR instead of pushing to `main`. Merging the PR is the deploy,
  so the same rule applies to merges: one merge per finished piece of work, not one per step.

## Laptop clone: keep this folder's main in step with GitHub

On 2026-12-06 local `main` was 43 ahead and 118 behind, yet 40 of the 43 were already on GitHub. Sessions committed here and then
pushed copies from scratchpad worktrees (rebased, so new ids), and nothing ever brought this folder back to GitHub's `main`.

- Before you start, and before you push: `git pull` (this clone has `pull.rebase=true` and `rebase.autoStash=true`, so it rebases).
- Push from the folder you committed in: `git pull && git push origin main`. If you push from a worktree, afterwards
  run `git pull` in this folder, so its `main` picks up the rebased commits.
- `git status -sb` should say `## main...origin/main` with no "ahead"/"behind". If it doesn't, check `git cherry origin/main main` before
  anything else: `-` lines are already on GitHub. Never reset over a `+` line until it is on GitHub.

## Finding your way

- `REPO_MAP.md` (root) lists every top folder, what it is for and when it last changed. It is generated: run
  `node scripts/build_repo_map.mjs` after adding a folder or a plan, and give a new folder a line in the script's DESCRIPTIONS.
- `plans/README.md` names the current plan for each area. `plans/archive/` is history: never take guidance from it.
  When a plan is replaced, move the old one there with the banner and update its links.

## Owner decisions are written down the moment they are made

On 2026-12-22 the owner chose Chatterbox for all podcasts. The session's handoff turned that into "unconfirmed", nothing was built, and
a week of episodes went out on the rejected voices.

- `plans/OWNER_DECISIONS.md` is the list of standing decisions. Read it before you change, build or run anything in an area it covers.
- When the owner says "going forward", "from now on", "use this for all" or picks between options, write the row in the same turn,
  before any other work. A decision you cannot build now goes in as TO BUILD. It is never re-asked, and a summary never calls it unconfirmed.

## Build on the core (one true analysis)

Owner, 2026-12-04: every build follows the layered core so there is one true analysis. Read `plans/CORE_BRAIN_ARCHITECTURE.md` first.

- Layers: 0 raw stores, 1 core datasets, 2 fundamentals, 3 derived engines, 4 decision rules, 5 narrative (Helix, newsletter, desk run),
  6 views. Each layer reads the one below through the core (`js/core/registry.js` datasets, `/api/core/*`), never a raw store, when the core holds it.
- A new analysis route is registered on the core: a wrapped engine in `js/core/engines.js` (path, layer, cadence) or a core dataset in
  `js/core/registry.js`. A settings/status/admin route goes in `js/core/catalogue.js` with layer 0. `js/core/routeGuard.test.mjs` fails a
  push that adds a GET route without one of these. Every older route sits in the catalogue on its layer (served by `/api/core/catalogue`).
- Migrating an existing reader: move its calculation into the core unchanged, prove it gives identical numbers on production, then switch the
  reader. Never change a reader's scale, units or meaning on the way (owner: "use data in the same way as previously, just coupled").
- Research and backtests read data the core holds from the core (its datasets and envelopes), so studies and the desk see the same numbers.
- The migration board (Claude artifact `96808ff3-62f2-4815-9782-24ca31c7229a`) is updated when a step lands.

## Before you push to main

Every push to `main` runs the GitHub "Tests" job, deploys to Railway, and sends the owner an email if the job fails.
Almost every red run so far has been one cause: a **guard test** that checks a hand-kept list, failing because a
new file, page, route or fetch host was not added to that list. Fixing it takes one line, but if you skip it,
every push after yours fails as well.

1. Run the guard tests before pushing:
   ```
   echo "x 0 refs/heads/main 0" | sh .githooks/pre-push
   ```
   On a clone with `git config core.hooksPath .githooks` this runs automatically on `git push` to main.
   Since 2026-12-31 it also runs the tests of the files being pushed (the test beside each changed file and every test that imports it),
   up to 60 extra, in about 3 to 4 minutes. On 29-30 Dec main was red for 20 hours on wording tests that were never run before the push.
   Cloud sessions don't have that git hook, but `.claude/settings.json` now carries a `PreToolUse` hook that runs the same
   guard before any `git push`, on any branch, and blocks the push if it fails. The session branch is covered too, because
   merging its PR is the deploy. Nothing to remember.
2. If one fails, the message names the list. Add your file or host there with a one-line reason. The usual ones:
   - `js/infoMap.js` `EXCLUDED_PAGES`: a new research page
   - `js/deskSnapshot.js` `FULL_EXCLUDED`: a new /api route not in the snapshot
   - `js/dataFeeds.js`: a new external host the server fetches from (a feed's `hosts`)
   - `js/commandHub.js`, `js/terminal/tabRegistry.js`, `js/serviceFlags.js`: new pages, tabs and services
3. Don't push with `--no-verify` to get past a red guard. The run fails in CI anyway, along with every push after it.

`node scripts/prepush_check.mjs` is the fuller check (about 2 to 3 minutes): it also regenerates the Info map and runs the tests you changed.

The full suite is `node scripts/run_tests.mjs` (what CI runs). Files listed in `tests/KNOWN_FAILING.json` don't fail the job.

## After a push that touches Helix, the Letter or a shared number

Green tests and a 200 are not "checked". On 2026-12-24 a session said it was happy, and the Letter's VIX chart still contradicted its own caption.

- Run `node scripts/check_live.mjs`. It waits until your commit is the one running, then runs the site's own check: the newest Letter as its reader sees it, and the
  VIX, credit and US yields on every route that serves them. Say "checked" only when it prints CLEAN, and say what it does not cover (layout, video, podcasts).
- The server runs the same check every 10 minutes and sends the owner a Telegram line for a fault (`js/jarvis/publishedCheck.js`). A new kind of fault found by hand is added there.
- A new route that serves one of those numbers from its own copy is added to `_pcRun` in `server.js`.

## Laptop: run long research scripts at below-normal priority

The laptop also records the H.E.L.I.X. broadcasts (07:00, 21:00, Sunday 18:00, release specials). On 2 Dec 2026, eight research
sweeps held the CPU at 100% and the 21:00 recording failed: its browser could not even start.

- Launch any research, sweep or backtest run that takes more than a few minutes at below-normal priority. It still gets all
  idle CPU, but the recorder comes first.
  - PowerShell: `Start-Process python -ArgumentList 'script.py','ARGS' -NoNewWindow -PassThru | % { $_.PriorityClass = 'BelowNormal' }`
  - cmd: `start "" /belownormal /b python script.py ARGS`
  - Inside Python, first lines: `import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)`
- Children of a below-normal process inherit it, so a launcher that fans out workers needs setting only once.
- Never lower the live bot, the signal copier: it trades. The atlas, fib, vol, motif and OI bots are switched off (owner, 2026-12-03);
  never start one without being asked.

## Results and honesty (every research or strategy answer)

The owner is a capable builder, not a trading expert, and asked for a teammate who tells the truth on the way in and out.
Ideas got sold as promising and came back null after days of work, more than once. The operative contract is the **`results-honesty` skill**, which loads whenever a result is being
described or an idea screened. It is the extract of `MD files/CLAUDE.md` ("How we talk about results", "Working with the
owner", "Corrections and uncertainty", "Before calling a null"), which is not auto-loaded (cut from 787 to 161 lines on 2026-12-31). The short version:

- Say which you mean: built, works, or has edge. In-sample or no-cost numbers are not results. Name the benchmark.
- Pre-register what "worked" and "didn't" look like before running (`research-protocol`). Verdicts are VALIDATED, NULL, UNDERPOWERED or CONTEXT.
- Before calling a null, run the bug audit via the **`bug-audit` agent** (alignment, lookahead, indexing, types, NaN, costs, a control).
  Brief it with the code and data only, never with your hypothesis. If it's clean, the null stands:
  say so plainly, then decompose it. Don't keep hunting for a bug, and don't oversell the next idea to soften it.
- No "promising", "real signal" or similar without evidence. Don't predict an untested idea's outcome. If asked for a gut read, label it a guess.
- When corrected, check the correction against the data. Switch if it holds, without a long apology. If it doesn't, say why in a line or two.

# Core Brain migration: handoff (written 2026-12-06, 21:55 London)

For the next session. Read this, then `plans/CORE_BRAIN_ARCHITECTURE.md` (the rules, tracker and dated log). The owner's
board is the Claude artifact `96808ff3-62f2-4815-9782-24ca31c7229a` ("Core Brain board"): update a card whenever a status changes.

## The goal (owner's words)

Put all the site's data on one layered architecture: one service per data feed, used by every reader. "Not pulling the same
data 10 times and storing it in 15 places." Layers: 0 raw sources, 1 core datasets, 2 fundamentals, 3 derived engines,
4 decision rules, 5 narrative (Helix, newsletter, desk run), 6 views.

## Where it stands (all live on production and checked)

- **Layer 0 is finished.** Every download in the server's code goes through a door in `js/core`:
  oanda, fred, cbDocs, yahoo, cboe, usOfficial, officialStats, calendarSources, publisherFiles, and `web.js` for sources
  with no door of their own (news and research feeds, literature, fiscal pages, Finnhub, CFTC, Myfxbook, Yahoo crumb).
  Checked by listing every `fetch(` in server.js's module graph.
  - Left direct on purpose: the Signal Copier's `/api/quote` route in `_worker.js` and the OANDA price stream (NEVER touch
    either), Telegram sends, model calls, the server calling its own routes, the KV transport, the OANDA connectivity ping.
  - Pull logs: `/api/core/fred-pulls`, `/api/core/oanda-pulls`, `/api/core/cb-doc-pulls`, `/api/core/web-pulls`.
- **Every store the core holds is read through the core** by the server, the web pages, Python and the bots.
  - Store door: `js/core/stores.js`, `GET /api/core/raw?key=` (same `{data, timestamp}` envelope as `/api/kv/get`, 404 for
    keys the core doesn't hold), `/api/core/store-reads` (who read what).
  - Python: `pylego/core.py` (`CoreClient`, `core_get`). Rule: research, backtests and bots read core-held stores through it,
    never `/api/kv/get`. A bot's own config, plan, status and credentials stay on `pylego.kv.KvClient`; writes always do.
- **Routes:** 794 GET routes, all registered (68 wrapped engines in `js/core/engines.js`, the rest in `js/core/catalogue.js`
  on their layer). `js/core/routeGuard.test.mjs` fails a push that adds an unregistered route.
  - 241 are settings, status and admin routes with no market data.
  - The analysis routes were migrated at their inputs (the doors plus the core stores), so most needed no edit of their own.
    Don't tell the owner "726 routes still to migrate": that number is the catalogue, not work left.
- **Last two pushes:** b1c2edd (the store door) and 5626b0e (the last bare downloads onto doors). Both proven identical on
  production before and after.

## What's still outside the core (by design; say so plainly, don't "fix" without a reason)

- **Each engine's own output store:** bot plans, settings, levels V2's ledger and so on. Only that engine and its own page
  read it.
- **Five FRED series that several engines each compute from:** DGS10 (6 readers), DTWEXBGS, VIXCLS, RRPONTSYD and
  BOE_IUDMNZC. They are already one shared pull each (`js/core/fred.js` shared history, 15 min), so the engines can't get
  different data.
  - Possible next step: a core dataset holding long FRED history (`macroSeries` keeps only 90 prints), so each engine reads
    the same series from the core. Prove the numbers identical first.
- **Laptop jobs that write data** (OI capture, vol exports), and research on the local one-minute (M1) price files, which
  the core doesn't hold.
- Bias V1's gather reads through the core readers, but its maths and inputs are frozen.

## Dated checks (do these on the day)

- **Mon 7 Dec onwards: core risk score R beside V1.** Compare at `/api/core/risk-state/r?compare=1` each day. After about a
  week of identical days, readers can move, but only with the owner's yes.
- **Mon 7 Dec: session references on a live Monday.** Check the London open and the Asia/London ranges while sessions are
  forming. Asia is 00:00 to 06:00 London (owner ruling, 4 Dec).
- **Mon 7 Dec: `/api/market-live` quality check.** It shows "not run" while the FX week is shut and should pass once it
  ticks.
- **Up to 11 Dec: one ForexFactory pull.** The calendar should keep agreeing.
- **Mid-December: retire the old central-bank pricing leftovers** and the `specPct` field in the worker, after the clean
  period that started 3 Dec. This is a removal, so ask the owner first.
- **8 Dec: the IBKR legs in the G10 macro capture expire** and need a roll (see memory).

## Waiting on the owner (one plain question each, never a stack)

1. Retire Bias V1? (Study dbp-without-v1: NULL; paused after the core R shadow.)
2. Which scale for data surprises: the readers' own SD of the last 60, or the core's point-in-time z?
3. Move the risk tape onto the core's units (σ)?
4. The desk anchor.
5. A source for the NZD 2-year yield. RBNZ blocks automated downloads (403); the pull was removed 6 Dec.
6. Revoke the old Telegram bot token beginning 8470462785 in BotFather (it is in the git history).
7. Schedule the daily cross-currency basis pull (a schtasks line).

## How to work (owner rules from this session; the owner was angry when these were broken)

- **Do the whole queue in one turn and report once.** Don't stop after each item; don't end with "next I'll do X" when X
  needs nobody.
- **Get a plain yes before any removal, switch-off or behaviour change.** Ask one question, saying what it touches and what
  stays the same.
- **Never change a reader's numbers, scale, units or meaning.** "Use data in the same way as previously, just coupled."
  Prove it identical on production: take a before snapshot, deploy, take an after snapshot, and diff (a JSON diff that
  ignores timestamps). Pick a weekend or a quiet time so the inputs are static.
- **Push to main once per piece of work.** Never between 00:00 and 00:45 London unless the site is broken. Run the guard
  first: `echo "x 0 refs/heads/main 0" | sh .githooks/pre-push`. Never use `--no-verify`. After a push, wait until
  `/api/version` shows the new sha, then verify.
- **Worktree procedure used all session:**
  1. `git worktree add -b <br> <scratch>/wtN origin/main`, plus a node_modules junction.
  2. Commit.
  3. `git fetch && git rebase origin/main`, then `git push origin HEAD:main`.
  4. Remove the worktree, then run `git pull` in the main folder. `git status -sb` must show no ahead or behind.
- **Files have CRLF line endings.** Patch with a script that normalises CRLF, or exact-match edits will fail.
- **Local-only test failures:** 6 files fail on Windows because of CRLF in fixtures or in a source regex: aiRoutingLoad,
  harness/features, marketBoards, researchLibrary, systemExports, terminal/biasLead. They pass in CI. Anything else that
  fails is real.
- **Never** touch the Signal Copier, start the atlas, fib, vol, motif or OI bots, blanket-kill python, or trigger paid model
  routes (Helix, desk weekly, POST desk-news/run, fiscal fetch-now, the morning brief builder, cot-analysis builder,
  release-reactions/run, news-outcome/backfill).
- **Long research runs go at below-normal priority** (CLAUDE.md).
- After each step: update the architecture doc log, the board artifact and memory (`project_core_brain_migration.md`).

## Useful tools

- `node scripts/core/duplicate_reads.mjs --json out.json` maps each route's raw reads. It counts web addresses that appear
  anywhere in the text, so it over-reports hosts. For downloads, list the actual `fetch(` calls instead.
- Production base: https://macrofxmodel-production.up.railway.app

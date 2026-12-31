# Handoff, 1-6 Dec 2026: nowcast fix, newsletter voice, podcast schedule, red CI on main

> **Archived 2026-12-31.** History, not current guidance: what it says may since have been built, changed or dropped. Standing decisions are in `plans/OWNER_DECISIONS.md`; the current file for each area is listed in `plans/README.md`.


One session's work and what is still open. Branch `ccr-18d0983d-xd9ll7`, PR #1798.

## Done

| What | Where | State |
|---|---|---|
| "Nowcasts did not load" on the Desk Atlas: Cleveland Fed's chart puts its latest values on a release-day column ("PCE Oct"), so `asOf` came back null. Now dated by the nearest dated column before it. | `server.js` `_refreshNowcast` | PR #1791, **merged** 2026-12-01 |
| Stale hubView test (wording changed to `/read-queue`) | `js/research/hubView.test.mjs` | PR #1791, merged |
| Intake note: Nicholas Crown on the Crown Macro Letter (Gartman's format plus MacNeil Curry's sell-side technical levels). It is the design brief for the newsletter. | `education/intake/informational/crown/2026-12-06-crown-macro-letter-origin.md`, `INDEX.md`, `MD files/CROWN_WATCH.md`, `education/knowledge/BUILD_IDEAS.md`, `LESSON_CANDIDATES.md` | PR #1798, open |
| **"From the desk"**, a newsletter column (below) | `server.js` intel prompt, `js/openingCheck.js`, `js/newsletter.js`, `js/newsletterMag.js`, tests | PR #1798, open |
| Podcast is weekly plus release flashes; daily task retired (below) | `jarvis_broadcast/setup_tasks.ps1`, `run_podcast.bat`, `podcast_build.py` | PR #1798, open |

## Newsletter: "From the desk" (owner's brief)

Owner, 2026-12-06: "sound human and argue a little but [not] give anything which would be argued as a signal ... just information
and analysis only for people to make their own mind up ... it can give facts but never clear do x with this info."

- The intelligence brief (`/api/morning-brief?mode=intel`) also writes `fromDesk`: a title and 3-4 short paragraphs in a "we" voice:
  1. the one thing that matters and why
  2. the case for that reading
  3. the case against it, and the observable fact that would prove the explanation wrong
  4. the open question for the reader
- `checkFromDesk` keeps it only if it passes:
  - the forecast test (`readIsSafe`)
  - an advice test (no long/short positions, entries, stops, setups, "opportunities", "you should", "we would buy")
  - every figure is in the data

  If it fails, it is dropped with a reason (`fromDeskDropped`) and the issue goes out without it.
- It prints on the daily's front page and in the text version, labelled "Analysis, not advice ... Make up your own mind". Same UK day only.
- Not yet seen with real model output. Read the first few columns, especially the "argue with ourselves" paragraph.
- Only the main daily ("The Chain daily", magazine renderer) shows it. Desk magazine, Desk brief, Terminal v2 and Pictograph do not yet.
- Ideas not built: a guided morning writing page (the owner writes the view); a call log. Owner chose the column instead.

## Podcast

- **The schedule is weekly** (owner, 2026-12-06: "podcasts were weekly as a discussion of what happens and anything big"):
  - "Helix Podcast Weekly": Sundays 18:50, window 18:30-23:59. It ran 29 Nov (arrived 21:56).
  - Release flashes: built by `special_check.py` after payrolls, CPI or a rate decision. CPI on 2 Dec and both jobs releases on 4 Dec arrived.
- **The laptop still has the old "Helix Podcast Daily" task until someone runs the setup script there.** After pulling:
  `powershell -ExecutionPolicy Bypass -File jarvis_broadcast\setup_tasks.ps1 -WhatIf`, then the same without `-WhatIf`. It deletes only that task.
- Live feed check (no login needed): `https://macrofxmodel-production.up.railway.app/api/helix/podcast/public/episodes`.
- If a weekly is ever missing, the reason is in the laptop's `jarvis_broadcast\out\podcast.log` and in the Telegram failure note.
  - All Helix tasks run only when the owner is logged on.
  - Windows stops a task after its time limit with no Telegram note.
- Mistake made in this session: the missing dailies were reported as a fault before the weekly-only decision was known. That decision was not written anywhere in the repo; it is now (this file, `setup_tasks.ps1`).

## Red CI on main: fixed in PR #1798 (owner, 6 Dec: fix them all)

- **python** (podcast disclaimer wording): already fixed on main by another session.
- **readouts**: the Reading Macro Research lesson and its micro now print the seeded first draw (0.69, 0.11).
- **javascript**, five tests, all caused by deliberate 4-5 Dec changes:
  - **Real bug, fixed:** e456647f made econSurprise flip the UK claimant count itself, but `macroEnginesCore.js` and `surpriseHoloCore.js` flipped it again.
    - The live Macro tab board showed more claimants as a *stronger* labour market.
    - The holo dropped every UK claimant print.
    - Now flipped once. A new test fails without the fix.
  - Tests updated to the new truth:
    - Canada jobs is a family (CAJOBS); the event-moves note's "ten families" wording is corrected
    - the special opens on three snapshots with no morning lead (b864f352)
    - the release record was rebuilt (NFP 31, CPI 26, RETAIL 3)

Locally, 44 more test files fail only because packages (hyparquet, express, katex, the S3 client) are not installed in a cloud container. CI has them.

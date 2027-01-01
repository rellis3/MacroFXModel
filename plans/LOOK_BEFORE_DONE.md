# Look before done: a check of the thing itself before a session says it is done

**Status: design, 2026-12-31, for the owner's yes. Nothing built.** Owner: "Yes if you like" to designing it.

**Why.** The correction sort (`plans/CORRECTION_BASELINE.md`) found the most common reason the owner had to correct a session
was that the work itself had a fault: 23 of 79 real corrections (29%). Tests passing did not catch these, because a test checks
the code, not what the owner sees or hears. The 23 fall into four groups, and each group gets one check.

| Group | Corrections | What went wrong (readers' summaries) | The check |
|---|---:|---|---|
| Pages | 5 | a panel gone for a viewer, buttons not visible, a feature on the wrong page or missing from a menu, a diagram fault back | **1. Page look** |
| Research data | 6 | data stopping early, the wrong data pulled, the wrong analysis found, a data check skipped, a test design fault | **2. Data receipt** |
| Published output | 6 | contradictions in an issue, a weak opener, the wrong special sent, voice speed, audio faults | **3. Output listen-and-read** |
| Running the site | 5 | a deploy reset saved settings, memory bloat back, load spikes, feeds failing before the run | **4. After-deploy health** |

## The four checks

**1. Page look** (`node scripts/look.mjs page <page> [--tab X] [--as viewer] [--expect "text or selector" ...]`).
Opens the page in headless Chrome (Playwright, as already used for the Site Map check) against a local server or the live
site, as the owner and, with `--as viewer`, as a desk viewer. Saves a screenshot to the scratchpad for the session to *look at*
(it is an image: read it), and fails on: a console error, an `--expect` item that is missing or not visible, or the words
`undefined`, `NaN`, `null`, `[object Object]` on the page. For the Desk Terminal it also checks every surface the change touched
is present in `js/terminal/tabRegistry.js` and on the page.

**2. Data receipt** (a short block every RESULTS.md and every data answer starts with). For each dataset read: the source
(the core route or the file, from `DATA_MAP.md`), the first and last date actually used, the row count, the gaps, and the
newest date that exists in the store. "Data stops early" shows up as a last-used date before the newest date. Written by a small
helper (`pylego/receipt.py`, `js/core/receipt.js`) so it costs one line in a script. The bug-audit agent checks it is present.

**3. Output listen-and-read** (after any change to Helix, the Letter, a podcast or a message that is sent).
- Words: `scripts/check_live.mjs` (numbers held against the core) plus a read of the published text for contradictions
  between sections (the same check `js/jarvis/publishedCheck.js` runs, extended to text that names a direction or a level twice).
- Sound: words per minute per chapter, long silences, clipping and noise spikes, from the rendered audio, against the last
  ten good episodes; a chapter outside the band is named with its time stamp, before it goes on the feed.
- Sending: the target, the title and the episode id printed before a Telegram or feed send, and held against what was asked.

**4. After-deploy health** (`node scripts/look.mjs deploy`, run after each push that restarts the server).
The running commit, memory now against the last seven days, the slowest routes, the feeds that failed since start-up, and every
saved setting key read back (`/api/kv-health`), so a deploy that resets a setting or brings back memory growth shows the
same day.

## The rule that goes with it

A session says **done** only with a line naming what it looked at: "looked at: Desk Terminal Macro tab as owner and viewer,
screenshot read, no console errors" or "looked at: data receipt, last date 2026-12-30 of 2026-12-30". If it could not look
(behind the login, laptop-only, audio not rendered), it says "not looked at" and why. This goes in the root `CLAUDE.md` beside
"Checked means checked".

## Order to build (each its own push)

1. Page look (the most visible group; Playwright is already on the laptop).
2. The rule in the root `CLAUDE.md`.
3. Data receipt helpers, and the bug-audit agent checking for them.
4. After-deploy health.
5. Output listen-and-read (largest: audio statistics need the rendered files).

**What this cannot catch:** a fault nobody has a check for (a wrong idea, a misread ask), a page that renders fine but says the
wrong thing, and anything on the laptop that a cloud session cannot reach. The re-sort of later corrections (same table) shows
whether "did it wrong" falls.

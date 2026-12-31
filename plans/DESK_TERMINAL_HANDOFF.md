# Desk Terminal handoff, 30 Dec 2026, late evening

Owner-approved plan. A new session on the Desk Terminal starts here.

## The goal (settled, don't re-ask)
A macro dashboard that explains the markets each morning: what is happening in the world, why each currency is strong or weak, and what it means for the
pairs, so the owner can make their own choices. NOT a signal system; trade systems come later. Target 8-9/10. In use from Monday 4 January 2027.

## The redesign
- Today reads like a morning letter: the world, currencies and pairs with levels, who is positioned where, what is due and would change the story.
- Pair explains one market: its story, the two economies, what would change it, what usually happens from here.
- Every tab answers one question, with a plain answer at the top.
- One answer per number across the site, Helix, the podcast, letters and videos.
- Fold or move panels, never delete. Keep the visual style.
- The approved design is `plans/SITE_MAP.md`.

## Live on 30 Dec (code commit 4e49f843b, site check CLEAN)
- The two economies, Today as a letter, "What usually happens from here".
- Analysts' bullish/bearish marks off the first screens; their score is in Record.
- Contradictions fixed: next release, forecast lines (QLIKE), nearest level, size of day, options against the forecast, Fed rate as a range. Today's lines now hold until midnight.
- Today, Pair and Monitor were viewed with the pushed files and live data, not via the owner's login. The other tabs were not re-read after the fixes.

## The review of 31 Dec: 6.0 out of 10 (measured, not a guess)
A fresh reviewer read every tab, desktop and phone: `plans/DESK_TERMINAL_REVIEW_2026-12-31.md`. Best: Rates, News, River (7). Worst: OI Replay (3, still loading), Trader's read (3.5), Options (4),
Changed, Deep dive, Assets, Book & history (4.5). No new score is claimed until another fresh reviewer has looked.

Fixed the same day: "because" is only said of something that moved today; headlines quoting a price more than 3% off are dropped; Today, Assets and Trader's read say what is moving and why; Trading hours and
holidays on Today; the red dollar-funding tile explains itself; World has a "today so far" line; Chain opens on Live; Changed and Options in plain words, Options shows the live price; Assets cards carry their own
reason and the QLIKE lines (the grid kept the older lines if it was drawn before they arrived); Deep dive fills its columns; the rank tables on Book & history fold; phone Calendar rows stack.

OI Replay now says what it is for and opens on the linked market.
Still open from it: Helix Live's log codes; Correlations tables run off a phone; Analytics length; several "walls" and "flips" on
Options with different names; Chain's Desk watch titles on a phone; "old reading" on Today gives no date.

## In the middle of
Only the macro lean backtest (does the lean have value after costs?). Pre-registered in `forge/MACRO_LEAN_BACKTEST_PREREG.md`, NO results seen. Loading is now fast, but the vote
count (`scripts/macro-lean-backtest/run.py --signals`) hit a 110-second limit. Rerun it in the background with no short limit, then do the full run at below-normal priority.
Run the bug audit before calling any null.

## First: plain words (owner, 30 Dec, late)
Today was too wordy. The front of a page now says "the dollar is firm because X and Y", or "no clear reason"; figures, dates and sources open under "The details"
(`js/terminal/todayPlain.js`). Today, Pair, Currencies and Rates are done (built 31 Dec; one sentence per currency from the same function on all of them, one line per bank on Rates in `js/terminal/banksPlain.js`). Today also has a "Together" line: which currencies are really one bet against the dollar and whether the usual links between markets hold (`js/terminal/togetherCore.js`, the Correlations tab's own maths). Every tab was then read with the folds shut; what still needs it, worst first:
1. DONE 31 Dec: Currencies below the story (figures, dollar, desk cards folded).
2. DONE 31 Dec: Rates.
3. DONE 31 Dec: Chain opens on "Working together" and "Against each other", each link with its reason (`js/terminal/chainPlain.js`).
4. DONE 31 Dec: Options opens on two or three plain sentences; the figures are the fold under them.
5. DONE 31 Dec: Calendar names the next release that matters and says what a high number usually does to the currency (`js/terminal/releasePlain.js`).
6. DONE 31 Dec: River opens on one sentence; the method note is a fold.
Also seen: a news reading said the Fed minutes push back rate CUTS while the page says rises are expected.

## Next, in this order, by Saturday 2 January
1. Correct `plans/OWNER_DECISIONS.md`: some live work still says TO BUILD (e.g. the forecast lines, the "what usually happens" box). Check each against the code first.
2. DONE 31 Dec: the morning run used the QLIKE lines on the 39 markets it plans and QLIKE covers; site check CLEAN at 07:00. After 08:00: check the first saved macro bias.
3. DONE 31 Dec: macro lean backtest, NULL both ways (`analysis/output/macro-lean-backtest/RESULTS.md`). The lean explains; it is not a side to trade. The card says so.
4. DONE 31 Dec: the last OPEN rows in `plans/DESK_TERMINAL_ISSUES.md` are checked and closed (each row says what was looked at and what was not).
5. DONE 31 Dec: Pair on a phone was looked at: the answer comes first, nothing is wider than the screen.
6. One plain answer at the top of every tab. DONE 31 Dec: World, Assets (`js/terminal/marketsPlain.js`), Correlations, Positioning, on top of the ones above. Then News, Insight, Monitor, Analytics and Book & history (`js/terminal/tabsPlain.js`).
7. DONE 31 Dec: every tab searched for old dates. Only the UK rate figures (17 Dec, bank holiday pause) and River sessions (11 Dec) are over a week old, and both say so.
8. DONE 31 Dec: podcasts, videos and the Letter all read `/api/helix/core-facts` (QLIKE sizes) and are corrected against it before they are spoken. Two episodes read back clean, with a planted error caught. Added: a size said as "a normal day" is now checked too. Not checked: the finished video files.
9. DONE 31 Dec: the free Nasdaq list already carried them; they were dropped for want of a rating. Inflation 6 Jan and jobs 21 Jan now show (`js/calendarAhead.js` `KNOWN`). About three weeks ahead, no further.
10. DONE 31 Dec: the 00:30 rebuild froze the live site and it restarted at least seven times. The walks now run in a worker (`js/nightlyWalk.js`) and a timed-out background read no longer stops the server. Check the 1 Jan 00:30 run in the logs: some restarts were a SIGTERM from outside whose sender is not known.

11. DONE 31 Dec (after the 6.0 review): Analytics folded to the record and the vol check; Correlations and Options fit a phone; one name per option level (`js/optionLevels.js`); the Helix Live log in plain words (`js/terminal/helixLogPlain.js`); Curve & yields opens on one plain sentence (`plainCurve`, `js/curveBoardCore.js`).
12. DONE 31 Dec: the 420 rows left as LATER in `plans/DESK_TERMINAL_ISSUES.md` were all read and given a status. 34 stay LATER (mostly layout; none changes the morning read; the Swiss and UK 2-year data gap is C10-227), 198 are WISH, 38 NOT NEEDED with the reason. Nine were built: week's change in fund positions (`js/terminal/cotWeek.js`), options' move and dearer side on Pair, options' price of movement against actual, CCC beside high yield, currencies counted against their yield gaps, DAX, FTSE and Euro Stoxx live.

## Then
- Sat 2 Jan: one fresh reviewer uses it as the owner would on a Monday morning and says what they could not answer. No big re-score.
- Sun 3 Jan: read-through and fixes only.
- Mon 4 Jan: in use.

## After 4 January (not before)
- "How we got here".
- Machine learning test: does a model beat the QLIKE lines on size of day? The owner's two links are stored in `plans/OWNER_DECISIONS.md`.
- Peso, rand, lira and yuan as full markets.

## How to work
- Read `CLAUDE.md` and `plans/OWNER_DECISIONS.md` first. Look up the owner's earlier choices before changing anything; write new ones down the same turn.
- Work the list without asking item by item. Short plain answers: what is live, what isn't. Don't add new ideas to the list before 4 January.
- Batch fixes: one full test and one push per finished piece. No pushes 00:00-01:15 London. No heavy runs at 07:00, 21:00 or Sunday 18:00.
- Never say "fixed" beyond what was actually checked.
- Free data only. No paid calls, no bots started or stopped, only commit your own files.
- Seven test files fail only on this laptop, not online: aiRoutingLoad, arxivMath, libraryMath, mathLatex, paperCatalog, researchLibrary, systemExports. Any other failure is real.

## Start with
Number 1, and get number 3 running in the background. Do number 2 as soon as it is after 06:50 on 31 December.

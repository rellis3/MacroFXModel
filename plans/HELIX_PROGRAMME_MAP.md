# Helix programme map: what each output says, so no two say the same thing

Owner, 2026-12-07: "make sure the daily / weekly / next week analysis then the podcasts show and tell different things", at a level where traders think "that's good"
(the brief: Dennis Gartman's letter plus MacNeil Curry's precision, from `education/intake/informational/crown/2026-12-06-crown-macro-letter-origin.md`).

## One analysis, many lenses

The morning desk run (11 analysts, ~06:50 London) is the one true analysis. `js/jarvis/helixStoryCore.js` turns it into **the story**: a thesis, three stories
(where it sits or what moved, why, who is positioned, what is priced), what would show the thesis wrong, and an open question. It is built once after the desk
run (`server.js _hsBuild`, KV `desk_run_story_<date>`, `GET /api/helix/story`) and checked line by line: no direction, no advice, no conditional levels, every
figure in the analysts' own text. Each output below uses it differently.

| Output | Question it answers | Uses the story how | Never |
|---|---|---|---|
| **Morning video** (07:00) | What is the argument this morning, and what is set up for the day? | Thesis = THE HEADLINE; three stories = THE LEAD; then the scorecard, tone, outlook (calendar and ranges), rates, positioning, vol | the evening's look-back; the desk's long/short |
| **Evening video** (21:00) | What happened today, and why? | Not used: the day itself (moves, releases, ranges used), then tomorrow | the morning's story re-read |
| **Release special** | What did this release do, minutes after it? | Not used: the print and the snapshot of the moves after it | the morning's data |
| **Week in review** (Fri) | What did the week do? | Not used: week blocks (`/api/helix/week`) | live intraday feeds |
| **Week ahead** (Sun) | What is on the calendar and priced for next week? | Not used: `/api/helix/week-ahead` | last week's moves as news |
| **Weekly podcast** (Sun) | Did the week's stories survive the week? | "The week's argument": each morning's thesis and its "what would show it wrong", argued (HOST against, ANALYST for or concedes) | the videos' panel tour; long/short words |
| **Release flash** (podcast) | The release, for the ear | Not used: the release snapshot | the morning's data |
| **Newsletter daily** | The written argument, with depth | Opening = the story when no brief was written that day | (newsletter book and Telegram button left as is, owner 2026-12-04) |

## Accountability

- Morning video, **The Scorecard**: how many of the last briefing's checkable descriptions held at the close, and the rolling rate (`helix/scores/_summary.json`,
  `js/terminal/helixScoreCore.js`). Calibration of descriptions, never a P&L.
- Weekly podcast, **Last week we said…**: the previous episode's items checked against what happened.

## The rules every output keeps (owner 2026-12-04; UK investment-recommendation rules)

- Description and explanation only. No long/short on assets, no "if it breaks X, next is Y". Other people's positioning ("speculators are net short", "dealers hold negative gamma") is a fact and may be said with its holder named.
- Every number from the data; a refused story leaves the programme on its templates.

## Still to build (owner's list, 2026-12-07)

- Levels in Curry's style without direction: the line, its measured hit rate, nothing about what to do there.
- The review's polish list: stale-data guard (Thursday's curve on a Monday), the board header and the voice counting different boards, tone wording when no stress flag is on, news linked to the measured move, calendar with consensus and prior.
- A morning page where the owner writes three lines before the story is shown (the "teach me" half of the Crown brief).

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
| **Helix Live** (Desk Terminal tab, on demand) | What is happening right now, market by market? | Not used: the live layer, the wire, the live scan (VWAP, levels, option strikes, EMA crosses) and the US stock tape, on a rotating set of screens; each technical item carries what the desk's own tests found | which way next; a level as something to act on |
| **Week in review** (Fri) | What did the week do? | Not used: week blocks (`/api/helix/week`) | live intraday feeds |
| **Week ahead** (Sun) | What is on the calendar and priced for next week? | Not used: `/api/helix/week-ahead` | last week's moves as news |
| **Weekly podcast** (Sun) | Did the week's stories survive the week? | "The week's argument": each morning's thesis and its "what would show it wrong", argued (HOST against, ANALYST for or concedes) | the videos' panel tour; long/short words |
| **Release flash** (podcast) | The release, for the ear | Not used: the release snapshot | the morning's data |
| **Release preview** (podcast, Sun-Thu 17:45) | What is due tomorrow, and what to listen for | Not used: tomorrow's calendar, the last four prints, the usual first half hour, the priced path, Kalshi odds as context | which way; any forecast |
| **Market Profiles** (podcast, Mon 19:30) | One market, properly | Not used: the market-stats base rates beside the random walk, the priced path, positioning | the week's news; trivia |
| **How It Works** (podcast, Tue 18:30) | One mechanism from the ground up | Not used: a fixed list of 14 mechanisms, each with its Theory Lab class and the desk's tests | today's markets |
| **Research diary** (podcast, Wed 19:30, PRIVATE) | What the research board did this week | Not used: board.json cards with this week's log lines | anything public |
| **Paper Teardown** (podcast, Thu 18:30) | Does this paper hold up? | Not used: one library paper's desk notes and the related Evidence Book tests | overselling the paper |
| **Lesson companion** (podcast, Sat 10:00) | One Theory Lab class, talked through | Not used: the class's own steps in learning-path order | today's markets |
| **Newsletter daily** | The written argument, with depth | Opening = the story when no brief was written that day | (newsletter book and Telegram button left as is, owner 2026-12-04) |

## Accountability

- Morning video, **The Scorecard**: how many of the last briefing's checkable descriptions held at the close, and the rolling rate (`helix/scores/_summary.json`,
  `js/terminal/helixScoreCore.js`). Calibration of descriptions, never a P&L.
- Weekly podcast, **Last week we said…**: the previous episode's items checked against what happened.

## The rules every output keeps (owner 2026-12-04; UK investment-recommendation rules)

- Description and explanation only. No long/short on assets, no "if it breaks X, next is Y". Other people's positioning ("speculators are net short", "dealers hold negative gamma") is a fact and may be said with its holder named.
- Every number from the data; a refused story leaves the programme on its templates.

## Quote the core (owner, 2026-12-22)

"Analysis on Helix and the desk terminal should be the same. Helix is the brain of all my analysis and anywhere it's used it's the same." The rule every
output keeps: **Helix never calculates its own number or chooses its own word for a quantity the core holds. It quotes the core, with the date.**

| Quantity | The core's answer | How Helix says it |
|---|---|---|
| Risk | `/api/core/risk-state`: direction, score, the closes behind it | "Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 21 December)." Today's session colour is separate and named: "Today so far equities are down 1.2 typical moves." |
| Credit | `/api/credit-board`: US high-yield spread | One sentence with the level, the percentile and its window, the change and its window, the date and the stress line, word for word, or credit is not mentioned |
| A day's range | `/api/core/vol-forecast` `hl_p50` (the ladder's median high-to-low) | "The forecast median day range, from the vol forecast for 22 December" |
| Policy rates, 2-year yields and gaps | `/api/core/rates-read` | The figure as held, with its date |
| US 10-year, the 2s10s slope | `/api/core/rates-read` `data.us` (from the core macro series) | The figure with its date; the slope's percentile with its window ("the 5th percentile of the last 85 sessions"). The other countries' daily 10-years are not on the core and are said from their own source |
| What is priced | `/api/core/cb-pricing` | Basis points for a named meeting, with the date of the futures; one path, never a second set of odds beside it |
| The strongest and weakest currency today | `/api/core/ccy-strength`, the window since midnight London | Named only when the core names them; inside its noise floor, "no clear leader". Another window (a week, four hours, since 08:00) is named as that window |
| How much of the day's range is used | `/api/core/range-used` | The same figure as the terminal's cards |
| Dealer gamma | `/api/core/oi` | Where positions sit. Never what hedging does to price: tested null outside the S&P 500 |
| The call on a market | `/api/core/bias-call` | Published outputs never state it; they may not put conviction or edge words on a market whose grade is not "validated rule". The Ask panel (owner only) states it with its grade and top layers |
| What a release has done | The release reaction study (`js/releasePlaybook.js impactView`, `releasesAheadLines`) | The typical size with its count; under 10 releases, no figure; never a direction |
| What moved and why | `/api/moved-why` | "Headlines in the window": what printed, when, and the move in the 30 minutes after. A record of timing, never a cause |

`js/jarvis/helixConsistency.js` builds the day's facts (`coreFacts`), gives them to each writer (`factsPrompt`) and checks each text (`contradictions`): the morning
story (a contradiction is a refusal reason), the Letter's AI Editor (a field that contradicts is dropped), the programme's own scene texts (stored on the edition,
Telegram when anything is found) and the desk newsletter before it is archived (corrected from the core, then what still contradicts is removed; it is never blocked).

### Every output, from 2026-12-23

The facts block goes into every writer's prompt and the check runs on every finished text. A figure is corrected in place; a wrong risk, credit or strength sentence takes the
core's; anything else that contradicts is taken out. Nothing is ever held back. The owner gets one Telegram line (`helixChecks`) for a scheduled programme that was changed.

| Output | Facts in the prompt | Check on the finished text |
|---|---|---|
| Videos (morning, evening, special, both week programmes) | scenes read the core | `correctPlan`, in the planner, just before the words are spoken |
| The spoken edit | yes | a line that contradicts the core keeps its written words (`js/jarvis/helixSpoken.js`) |
| The Letter, all five kinds | the Editors: yes | `coreCheck` before the issue is stored (`js/jarvis/helixLetter.js`) |
| Weekly editor | yes | `correctFields` on the surviving fields |
| Podcasts: daily, weekly, flash, profile, preview | yes | `correctScript`: a figure corrected, another contradicting sentence taken out of the line; causes counted, not cut |
| Podcasts: how it works, lesson, teardown, diary | no (they teach, with made-up examples) | on record only |
| Desk evening edition, session updates, market reads, morning brief, end-of-day review | yes | `_hxFix` in `server.js` |
| Atlas newsletters: daily, weekly, magazine, brief, terminal (both), pictograph | the brief: yes | `applyCore` puts the core's answers in before the issue is built, `guardIssue` checks the finished page (`js/newsletterCore.js`, facts from `GET /api/helix/core-facts`) |

`js/core/helixQuotesCore.test.mjs` fails when a Helix or newsletter module reads a second route for a quantity in the table above; its short allow-list is chart history, each use with its reason.

## Still to build (owner's list, 2026-12-07)

- Levels in Curry's style without direction: the line, its measured hit rate, nothing about what to do there.
- The review's polish list: stale-data guard (Thursday's curve on a Monday), the board header and the voice counting different boards, tone wording when no stress flag is on, news linked to the measured move, calendar with consensus and prior.
- A morning page where the owner writes three lines before the story is shown (the "teach me" half of the Crown brief).

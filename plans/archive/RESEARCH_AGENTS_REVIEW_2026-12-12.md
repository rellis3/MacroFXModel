# Research agents review and build, 2026-12-12 to 2026-12-13

> **Archived 2026-12-31.** History, not current guidance: what it says may since have been built, changed or dropped. Standing decisions are in `plans/OWNER_DECISIONS.md`; the current file for each area is listed in `plans/README.md`.


Owner's ask (2026-12-12): review the AI research agents around the research library (the hub, research.html), the round table (the
research rooms), the daily research analysis and the desk's research, verify the flow idea → paper → questions → testable idea, and
propose what takes the agents to the next level for the repo, Helix and the Desk Terminal. Then (2026-12-13): "Build them all".

This file is the review, what was built, and what is still open. Nothing in it is a research result.

## The review in one paragraph

The design was sound: one loop (In → Ask → Talk → Test → Known, with the Shelf under it), one register, one Evidence Book, four verdict
words, pre-registration before a run, and a Head of Research who peer-reviews three lenses against the whole book. What was weak was
the plumbing between the stages, which was all by hand: a card the register had answered still showed "open" on the hub; a room whose
plan was pre-registered never heard the verdict; the Head's "preregister" was re-typed into a prereg; a results file was banked by
reading and copying; the end-of-day reflections were read by nobody past the next morning; the theory desk's proposals never became a
room; and nothing measured whether the Head's recommendations or any lens were worth following. Six verified gaps, in rank order:

1. Agenda cards and register rows were not joined (the hub showed 54 "open" cards; 9 already had a row).
2. Rooms had no feedback: a verdict never reached the room or the Director's card.
3. Results to Evidence Book was a hand step with no interpretability check (power, alignment, controls, test) before a verdict.
4. Forward records (frozen rules waiting for data) sat as REGISTERED or RUNNING and read as stale.
5. The desk's memory (reflection lessons) and the theory desk were not connected to the research loop.
6. No scorecard of the agents themselves.

## What was built (branch claude/loving-babbage-h35qte, one PR)

| Piece | Where | What it does |
|---|---|---|
| Cards ↔ register join | `js/researchHub.js` joinAgendas, cardCitations, withVerdicts; hub views | A card's status comes from its register row (claimed, running, results, forward, banked, explored) with the Evidence Book verdict on it. Three ways to join: a `Register:` line or backticked slug on the card, or a row that cites "<theme> agenda Qn". A repo-wide test fails on a dangling citation. |
| FORWARD status | `plans/RESEARCH_REGISTER.md` (13 rows), `research_status.mjs`, hub Test tile | Forward records carry a score date ("due YYYY-MM-DD" or the latest date after a scoring word); the status script and the hub say "due to score" when it passes. |
| Verdicts back into rooms | `js/researchRoom.js` registerLinks, timeline kind `register`; `_rmLinks` in server.js | The register rows that answer a room (via its agenda card, or a row that names the room id) post into the conversation; the Test and Verdict stages complete from them; room summaries carry the links. |
| Power clerk, standing Skeptic | `js/researchRoom.js` powerSeat, STANDING_GUESTS | A code seat gives n, effective n and the smallest detectable effect per horizon from the brief's series when a room opens. The Skeptic sits in every room without using a guest chair. |
| Research QA | `scripts/research_qa.mjs`, `js/researchQa.js` | Six outcomes over the prereg and results.json (PASS, UNDERPOWERED, MISALIGNED, MISSING_CONTROL, WRONG_TEST, NOT_REPLICATED), with the numbers; `--write` saves QA.json, shown on the hub row. Research-protocol step 4.5. |
| Bank draft | `scripts/bank_result.mjs`, `js/bankResult.js` | Drafts the Evidence Book entry and POWER row with every guess marked CHECK; refuses on an existing id, a missing verdict word or no register row. |
| Room clerk | `.claude/skills/room-clerk/`, `GET /api/research-shared/room?id=`, `shelf.mjs room <id>` | The Head's plan becomes a prereg draft and a CLAIMED register row by code. The shared route returns the raw case with its register rows. |
| Memory bridge | `js/deskReflect.js` lessonThemes; theory desk prompt; `/api/desk-memory` themes; hub Ask step | Reflection lessons that recurred on two or more of the last 30 scored days reach the theory desk as candidate questions, labelled anecdotes. The theory desk's proposals show on the hub with "Open a room". |
| Agent scorecard | `js/researchScorecard.js`; hub Known step | The Head's next steps against how far the register took each room; each seat's proposals, builds and peer-review flags; flags split by the seats' model. Counts, not a judgement. |
| Model A/B | room.seatsModel; tasks `research-pod-claude`, `research-room-claude` | A room's researchers can answer on Claude; the scorecard compares. |
| Evidence week | `js/evidenceWeek.js`, `/api/evidence-week`, Insight board `panel.insight.evidence`, Helix weekly segment "What the desk learned" | What the Evidence Book banked in the last 7 and 30 days, in the book's own words. |

## Built on 2026-12-13, after the owner asked "is this a good idea?" of the QA pass

Four things were asked for and all four are in: the authority split (mechanical outcomes gate a bank, keyword ones only ask,
PASS reads as "no check fired"), prereg exemptions with a reason, a back-catalogue sweep with a hand adjudication of what it
stopped, and the confirmation stage — a result banked as `validated` now opens a forward record on data it never saw.

- `js/researchQa.js`: `OUTCOME_KIND`, `BLOCKS`, `qaGate`, `parseQaExemptions`. `scripts/bank_result.mjs` refuses with no QA.json
  and when a mechanical outcome stands against the verdict word claimed.
- `scripts/research_qa_sweep.mjs` over 386 studies → `plans/RESEARCH_QA_SWEEP.md`; the judgement is in
  `plans/RESEARCH_QA_PRECISION.md`. Six classes of misreading were found by hand and fixed; banked results the gate would stop
  fell 106 → 90, and banked studies with a contradiction 6 → 2, both of which are real.
- `js/forwardRecord.js` + the hub's "Validated, re-tested forward" tile, research-protocol step 7, prereg template §7b.
  The live state it reports: **214 validated results, 0 with a forward record joined to them, and 13 FORWARD rows on the
  register that name no study.** Linking those 13 is the next piece of work, and it is a judgement about which study each one
  confirms, so it needs the owner or a session reading each prereg — not a guess.

## Still open

- Research QA is run by a session, not yet automatically on each ROE evaluation result or before a Head review that leans on a null.
- The QA pass's **false-negative** rate is unmeasured: nothing says how many weak results it waves through. PASS says only that
  six checks found nothing.
- The 368 paperwork blocking lines in the sweep were not adjudicated one by one, and the two heuristic codes (62 and 43 fires)
  have not been adjudicated at all.
- The 13 FORWARD rows on the register carry no `confirms: <id>`, so no validated result is joined to a forward record yet.
- `dbp-without-v1` (MDE 0.0526 vs bar 0.05) and `footprint-absorption` (CI [0.0278, 0.1627] vs bar 0.15) are banked as `null`
  where the data cannot rule the bar out. Neither is retracted by the sweep; both want a decision on whether `underpowered` is
  the honest word.
- The bank draft's `--write` branch (insert, test, restore) was exercised on a scratch copy, not on the live `js/deskEvidence.js`.
- The room still does not count the changes tried on an idea (RESEARCH_ROOMS.md item 4, second half).
- QA outcomes are not yet fed to the claims checker.
- The scorecard is counts over a few dozen rooms; it needs months of rooms before a difference between seats or models means anything.
- Whether `RESEARCH_READ_TOKEN` is set on the server could not be checked from the cloud session.

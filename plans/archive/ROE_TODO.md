# ROE: what we need to do (kept up to date as we go)

> **Archived 2026-12-31.** History, not current guidance: what it says may since have been built, changed or dropped. Standing decisions are in `plans/OWNER_DECISIONS.md`; the current file for each area is listed in `plans/README.md`.


Last updated 2026-11-09 (after P3).

## Owner actions (only you can do these)
0. **Run the data inventory** on the laptop and send me the list: `python -m roe.inventory <your OI folder> <M1 folder> <futures folder> <Databento folder>` (reads files only, uploads nothing; writes `roe_out/inventory/*.md`).
0b. **Create the research R2 bucket** when I ask (a few clicks in Cloudflare: new bucket, one write token scoped to it; I will write the steps). Keys go in environment variables on the laptop, never in chat.
1. **Set `ROE_PUSH_TOKEN`**: the same long random text (24+ characters) on Railway and as a laptop environment variable. Until then `python -m roe --push` is refused.
2. **Refresh the stale laptop inputs**: COT (last 2026-10-20), several Cboe csv files, T10Y3M from FRED. Seven of the ten starting items ran on stale inputs in the first dry run.
3. **Copy `roe/sources.default.json` to `roe_sources.laptop.json`** and point it at your real local files; then schedule the daily run (Windows `schtasks` or cron line in `roe/README.md`).
4. **First real run**: `python -m roe --push`, then open `roe.html` and tell me what reads wrong or is missing.
5. **Decide** (later, not blocking): whether the desk should ever see ROE output (today: no, by your standing rule).

## Questions waiting for you
- Paper-idea lens: how many capped DeepSeek calls (I suggested about 100)?
- Confirm folding P5-P7 into the existing validation desk and Head of Research, and relabelling the scripts as jobs.
- Is the question wording what you would want to read? (Open `roe.html` after the first push.)
- Item 4 (`hl_p75`, realised range vs the shipped line) is switched off because it uses a lockbox-adjacent layer. Leave off until the one evaluation has run?
- Library cleanup: duplicate papers and author-name titles. OK to tidy?
- Library no-login window closes by itself at 06:00 UTC today (2026-11-09), after which the library needs the login again. Say if you want it extended; otherwise a later PR can remove the temporary code.

## Direction agreed 2026-11-09
The ROE is several **lenses** (ways of spotting questions) over the same data, feeding one question list: state (built), after-event, behaviour and trend, relationship, calendar, paper idea, owner. See ROE plan section 24. The separate P5-P7 is to be folded into the existing validation desk and Head of Research.

## Build backlog, in order (superseded by the lens order in plan section 24 once you confirm)
| Phase | What | Needs from you |
|---|---|---|
| P3 | Question writer (rules), questions travel with the push, de-dup by spec, `roe.html` board (grouped, no scores) | built |
| P4 | Historical evaluator: Stage 1 and Stage 2 on the allowed windows, baseline, power, Holm/BH/BY. The biggest piece, because `/api/state` is not a history source | nothing yet; I will propose the data path first |
| P5 | Research QA gate (effective sample size, six outcomes) | owner approval of the Head of Research role text |
| P6 | Open-case button, the three approvals (you authorise Research approved and Design approved; deterministic Acceptance Check sets Validation approved) | your say on the button wording |
| P7 | Forward tracker (Stage 3), shown only after the lockbox evaluation | none |
| P8 | Optional capped DeepSeek wording tidy; remaining watch items (23 of 72 built) | cost cap approval if wanted |

## Known gaps outside the ROE (from the architecture review)
Red team challenging the Head of Desk's final conclusions; paper versioning; Agent Operating Framework (one contract per agent); shared analyst output schema; library duplicates.

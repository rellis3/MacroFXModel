---
name: research-protocol
description: The one way every study, test, backtest or data analysis is run in this repo, from claiming it to banking the verdict, so parallel sessions work the same way and can see each other's work. Covers the research register (plans/RESEARCH_REGISTER.md) and the status script that shows in-flight work on other branches, pre-registration, file layout and naming, commit order, seeds and bootstrap, the four verdict words, results files, banking in the Evidence Book (js/deskEvidence.js) and regenerating the trial ledger. Use this whenever a session is about to test an idea, run a study or backtest, write a prereg or results file, report or bank a verdict, re-run an old test, or asks "has anyone tested X?" / "what is being worked on?". Use it for quick exploratory looks too, which still get a register row. Pair it with data-rules (how to load data correctly) and, for C.OG material, cog-knowledge.
---

# Research protocol

Many sessions run studies here at the same time, each on its own branch. Without one protocol each session invents
its own folder layout, verdict words, seeds and banking habits. Work then sits unmerged where nobody can see it, and
the record of what was tried drifts away from what was actually tried. On 2026-10-18 there were 38 preregs on main
with no banked verdict, a trial ledger 11 days stale, and a branch carrying 33 preregs with results that had never
been merged. This skill is the shared way of working. It doesn't replace the repo's tools; it says which one to use,
when, and in what order.

## Step 0, every time: look before you start

```bash
node .claude/skills/research-protocol/scripts/research_status.mjs
```

This takes about 2 seconds and is read-only. It shows the register on main, register rows and new preregs/results that
exist **only on other branches** (work that's in flight but not merged), hygiene problems, and preregs with no banked
verdict. Also search the Evidence Book (`js/deskEvidence.js`) and the domain registers (e.g. `cog-knowledge`'s
`references/verdicts.md`) for the question. **Delegate that search to the `evidence-check` agent**: the Book is ~8,000
lines and reading it inline costs the session most of its context for an answer that is three lines long. It returns
TESTED / ADJACENT / NOT TESTED with entry ids and verdicts. If someone is already on it, or it's a banked null, say so to
the user before doing anything. "Re-running a banked null in new clothes is not allowed" (`MD files/PREREG_TEMPLATE.md`).

Then skim `education/RESEARCH_METHOD_LESSONS.md`: method lessons taken from the quant teachers, C.OG and commentators
the owner feeds in (via the `learn-intake` skill). Apply any marked DO WORSE / DON'T DO that bear on this study's design,
and say in the prereg which ones you applied.

## The lifecycle

| Step | What you do | Commit |
|---|---|---|
| 1. **Claim** | Add a row to `plans/RESEARCH_REGISTER.md`: status `CLAIMED`, your branch, today's date, the question, next step | commit + push straight away; this is how other sessions see you |
| 2. **Register** | Write `forge/<STEM>_PREREG.md` from `MD files/PREREG_TEMPLATE.md` plus the header block in `references/prereg.md`. Register row → `REGISTERED` | **the prereg and its register row, nothing else**, pushed **before** any script computes a setup outcome (control-sample SDs for the power table are allowed, as the template says) |
| 3. **Build & run** | Scripts in `scripts/<slug>/`, outputs in `analysis/output/<slug>/`. One seed for the whole study, from the prereg. Row → `RUNNING` | scripts may be committed as you go |
| 4. **Results** | `analysis/output/<slug>/RESULTS.md` + `results.json` (`references/results-and-banking.md`). Verdict is one of the four words. Row → `RESULTS` | results in their own commit, never the prereg's |
| 4.5. **QA** | `node scripts/research_qa.mjs <slug> --write` writes `analysis/output/<slug>/QA.json`: can the result be interpreted? Six outcomes, each with its numbers, and each with an **authority** (below). Banking refuses outright if QA.json is missing. Fix what a mechanical outcome names, bank a verdict it allows, or exempt it in the prereg with a reason | QA.json goes in the results commit |
| 5. **Bank** | `node scripts/bank_result.mjs <slug>` drafts the entry and the `POWER` row from results.json, the prereg and RESULTS.md (`--write` inserts them; every guessed field carries `// CHECK`, review each). Ledger entry in `js/deskEvidence.js` (`doc` = the prereg path), a `POWER` row, then `node scripts/build_trial_ledger.mjs`, a one-liner in any domain register, then row → `BANKED` with the ledger id. Add the entry's **plain line** to `js/deskEvidencePlain.js` (the claim said for a podcast listener: no new numbers, no trade words, no labels; `node js/deskEvidencePlain.test.mjs` checks it) | **same PR as the results**; run `node js/deskEvidence.test.mjs` first |
| 6. **Surface** | Open the PR (draft is fine) so the work is reviewable, and say in it which register row it closes | — |
| 7. **Confirm** | **Only for `validated`.** Banking validated says the rule passed on the sample it was scored on; it does not say it works. Open a forward record: freeze the rule, start the recorder, add the `FORWARD` row the bank script prints (it carries `confirms: <slug>`, which is what joins the record to the study), and write the short prereg it names. Until that record is scored the desk may say "validated in sample", never "it works" | the row and its prereg, pushed before the first forward session |

Work on the session's own branch; one study (or one family) per PR keeps review and banking clean.
Step 1 takes one minute, and it's the step that fixes visibility. A study with no register row is invisible until
somebody merges it, and that can be never.

**Exploratory looks** (a quick "is there anything here?") skip steps 2 and 5, but they still get a register row
(`status: EXPLORATORY`). The answer must be labelled "exploratory, not pre-registered". An exploratory result is never
banked as `validated`. If it looks interesting, the next step is a prereg on fresh data.

## How much authority a QA outcome has

Three of the six checks are arithmetic on the numbers in the files or a date comparison. Three are keyword searches, or
nothing at all. They are not worth the same, and the bank script treats them differently (`js/researchQa.js`, `BLOCKS`):

| Outcome | Kind | What it does to a bank |
|---|---|---|
| `MISALIGNED` | mechanical | blocks every verdict word: the study is not registered, is out of order, or scored past the lockbox cut |
| `UNDERPOWERED` | mechanical | blocks `validated` and `null`. The same cell may be banked **as** `underpowered` — that is the honest word for it |
| `WRONG_TEST` | mechanical | blocks `validated` and `null` |
| `MISSING_CONTROL` | heuristic | blocks nothing. A question to answer in RESULTS.md |
| `NOT_REPLICATED` | heuristic | blocks nothing. A question to answer in RESULTS.md |
| `PASS` | none | means **no check fired**, not that the result is sound. Never report a PASS as a tick |

**Exemptions.** A study that is a deliberate exception registers that in its prereg, before the run, with a reason:

```
**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12): this study tracks live data past the cut on purpose
```

Codes: `MISALIGNED` (or `LOCKBOX` / `ORDER`), `UNDERPOWERED` (or `POWER`), `WRONG_TEST` (or `TEST`), `MISSING_CONTROL`
(or `CONTROL` / `PLACEBO`), `NOT_REPLICATED` (or `REPLICATION`). A bare code with no reason is refused and reported as
unreadable. An exempted outcome is **still printed** — hiding it would read as if the check had never fired — it simply
stops blocking, and carries your reason with it.

The pass has been measured once, over the whole back catalogue: `plans/RESEARCH_QA_PRECISION.md` says what it got right,
the six things it was reading wrongly (now fixed), and what is still unmeasured — above all its false-negative rate.
`node scripts/research_qa_sweep.mjs` re-runs that sweep.

## Naming: one id, everywhere

Pick the id once at Claim. Keep it short and specific, e.g. `zero-gamma-distance`.

| Thing | Form | Example |
|---|---|---|
| register ID, ledger id, folders | lower-kebab `slug` | `zero-gamma-distance` |
| prereg file | `forge/<STEM>_PREREG.md`, STEM = UPPER_SNAKE of the slug | `forge/ZERO_GAMMA_DISTANCE_PREREG.md` |
| scripts | `scripts/<slug>/` | `scripts/zero-gamma-distance/score.py` |
| outputs | `analysis/output/<slug>/RESULTS.md`, `results.json` | — |

There are two exceptions. A study run through `analysis/study.mjs` keeps its prereg in `MD files/`, because that tool
only reads there. A study in the OI book keeps `oi_research_book/` and its numbered scripts. In both cases the slug is
still the same everywhere else. A follow-up to a study is a new slug (`<slug>-confirm`), not a reused folder. Don't
put unrelated studies in someone else's output folder.

## Rules that stop the record drifting

- **A null gets decomposed (owner's rule, 2026-10-27).** When a strategy test comes back `NULL` (or `UNDERPOWERED`),
  don't stop at the verdict. Break the strategy into its parts (e.g. the impulse definition, the return to the anchor,
  how far the sweep goes past the fib, which fib depth the move reaches, the break-even rule) and report each part
  against its own null (random walk and a market placebo). A part that beats both, in both halves, after BH q = 0.10,
  is a **reusable candidate**: list it with its numbers in the family's index (e.g. `plans/MISC_STUDIES.md`) as an
  input for later preregs, never as a result. Pre-register the components with the main test so they can't be chosen
  after the fact. First used by `daily-open-fib-retest`.
- **Every computed gate is an enforced gate (owner's rule, 2026-12-13, from the mechanics audit).** If a study computes a
  check that could fail its claim - a noise floor, a placebo, an MDE, a positive control - that check is part of the verdict.
  It may not be printed beside a `VALIDATED` and then left out of the pass rule. The audit found the noise floor
  (`chosen_calibrated_to_noise`) computed in every ladder-v2 and exhaustion-v2 study and gated in none: it was false on 13
  banked ladder tracks and 60 of 68 exhaustion tracks against the independent floor. Concretely:
  - the prereg's pass marks must name every check that can fail, and the results file must print each one's pass or fail;
  - a check that fails while the headline passes is disclosed **in the Evidence Book `result` string, with its number**, not
    only in the study's own files - exhaustion's 66 entries carried no floor figure until 2026-12-13;
  - where a claim is comparative ("better than the live arm") and the absolute check fails, say both: the comparison stands,
    the absolute does not. Don't demote a sound comparison, and don't let it imply an absolute it never earned;
  - an MDE is consulted whether or not a gate failed. `swing-engine-gap-test-VIX20-h40` banked a net of 0.177 against its own
    MDE of 0.212 because the code only reads `mde` when a gate fails.
- **Don't trust your own bars (owner's rule, 2026-12-13).** Before reporting any number that depends on a high, a low, a
  touch or a stop, read the bar builder and say in the results file where the highs and lows come from. The
  2026-12-12 swing-book fault was FX daily bars built as `h = l = open`, which understated FX stop-outs by a factor of three.
  The same pattern (a missing bar filled with the carried close) is harmless where nothing reads a high or low, so the test is
  not "does the pattern exist" but "does anything in this study depend on it".
- **Misc family (2026-10-27).** Studies outside every programme (retail playbooks from videos, one-off desk questions)
  use Evidence Book domain `misc` and get a row in `plans/MISC_STUDIES.md` as well as the register.
- **Four verdict words, no others:** `VALIDATED`, `NULL`, `UNDERPOWERED`, `CONTEXT` (the Evidence Book's
  `validated|null|underpowered|context`). "UNJUDGEABLE", "FAIL", "NOTHING PASSES", "MIXED", "DEAD", "INCONCLUSIVE" and
  "NULL but underpowered" are not verdicts. Translate them with the table in `references/results-and-banking.md`. A
  cell that couldn't reach its own pass bar is `UNDERPOWERED`, never `NULL`.
- **Amendments live inside the prereg**, under `## Amendments`, each dated and tagged `PRE-RESULTS` or
  `POST-HOC (results seen)`. A post-hoc amendment can only demote or describe, never promote. No separate
  `_ADDENDUM_*.md` files.
- **One seed per study**, written in the prereg header and recorded in `results.json`. Use the prereg date as YYYYMMDD
  unless the study runs through `js/harness/runStudy.mjs` (seed fixed there). Defaults for the bootstrap are in
  `references/stats-defaults.md`.
- **Bank everything you score**, including nulls, underpowered and abandoned-after-registration. An unbanked
  prereg is a miss the search forgets, and that makes the record look better than it is.
- **A data fault that touches a banked result** gets a register row with status `RE-RUN` for each affected ledger id,
  in the same change that records the fault (see `data-rules`).
- **Don't edit someone else's in-flight study.** If the status report shows another branch on the same question,
  coordinate through the user, or claim a clearly different question.

## Reference files

| File | Read when |
|---|---|
| `references/register.md` | writing or updating a register row; statuses and their meaning |
| `references/prereg.md` | writing a prereg: the header block, which template sections matter most, amendments |
| `references/stats-defaults.md` | choosing the bootstrap, seed, multiplicity, placebo, power; the lockbox; lessons the hard way |
| `references/results-and-banking.md` | writing RESULTS.md / results.json, translating verdict words, the ledger entry, instruments, POWER, regenerating the ledger |
| `references/existing-tools.md` | which repo tool to use (study.mjs, runStudy, preregStats, build_trial_ledger) and where older studies live |

## Growing this skill

When a session learns something about *how* to run studies (a check that caught a bug, a placebo design that
misled, a convention the owner set), add it in the same change: method lessons go in `references/stats-defaults.md`
under "Lessons", conventions in this file's rules. Date every addition. If you change a convention, say what happens to
studies already in flight under the old one (normally: they finish under the old one).

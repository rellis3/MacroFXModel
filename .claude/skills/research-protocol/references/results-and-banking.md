# Results files and banking

## `analysis/output/<slug>/RESULTS.md`

```markdown
# <slug> — results

Prereg: `forge/<STEM>_PREREG.md` (committed in `<short sha>`, <date>). Run <YYYY-MM-DD>, seed <seed>, B = <n>.
Branch `<branch>`. Ledger id(s): `<id>`.

## Verdict: VALIDATED | NULL | UNDERPOWERED | CONTEXT

One paragraph: the registered gate, whether it held, the scored numbers with intervals.

## Scored cells

| Cell | n | Estimate | 95% CI | MDE | Pass bar | Holm p | Cell verdict |
|---|---|---|---|---|---|---|---|

## Controls (placebo, time shift, news baseline, concentration)

## Deviations from the prereg
None / the dated amendments and what they changed.

## Descriptive (not part of the verdict)

## What this changes
What the page / bot / brief does now; what would reopen it.
```

## `analysis/output/<slug>/results.json`

```json
{ "id": "<slug>", "verdict": "null", "ranAt": "2026-10-18T14:02:00Z", "seed": 20261018, "B": 2000,
  "prereg": "forge/<STEM>_PREREG.md", "preregCommit": "<sha>", "branch": "<branch>",
  "cells": [{ "name": "...", "n": 412, "est": 0.03, "lo": -0.05, "hi": 0.11, "mde": 0.12, "p": 0.41, "verdict": "underpowered" }] }
```

`analysis/study.mjs bank` reads `ranAt` to check the prereg came first.

## Two scripts: QA, then the bank draft (2026-12-13)

Both read the same files: `analysis/output/<slug>/results.json` (+ `RESULTS.md`), the prereg (`forge/<STEM>_PREREG.md`, or the
`prereg` path in results.json), and git's first-commit dates. Neither judges whether the hypothesis is true.

- `node scripts/research_qa.mjs <slug> [--write] [--json]` (rules in `js/researchQa.js`) says whether the result can be
  **interpreted**: one line per outcome with the numbers behind it. UNDERPOWERED (a null cell whose CI still includes the
  pass bar, MDE above the bar, n below a registered gate), MISALIGNED (ran before the prereg's first commit, scored data past
  the lockbox `2026-08-21` unless the prereg says forward, prereg missing), MISSING_CONTROL (no placebo / control / mirror /
  benchmark anywhere), WRONG_TEST (verdict not one of the four words, no seed, a CI with no B, a validated cell whose CI
  includes 0 or the bar), NOT_REPLICATED (validated on a single period), else PASS. Where no pass bar can be found it says
  "bar not found" rather than guessing. `--write` saves `QA.json` beside the results; exit 2 only when the slug has no results.
- `node scripts/bank_result.mjs <slug> [--domain d] [--instruments A,B] [--write]` (builder in `js/bankResult.js`) drafts the
  ledger entry and the `POWER` row: verdict translated by the table below (and it says when it had to), date = run date (ranAt,
  else RESULTS.md "Run <date>", else the file's first commit marked "run by"), claim from prereg §1, result from the primary
  block, use from prereg §8, instruments from the Data row. Every guessed field carries `// CHECK: why`. It prints the block for
  the TOP of `DESK_EVIDENCE` (newest first) and the `POWER` line; `--write` inserts both and runs `node js/deskEvidence.test.mjs`,
  restoring the file if that fails. It refuses (exit 2) when the id is already banked (a re-run updates the old entry), when the
  verdict word is missing (MIXED included: split it), when the slug has no register row, when **Research QA has not run on it**
  (`analysis/output/<slug>/QA.json` missing), and when a **mechanical** QA outcome stands against the verdict word claimed. A
  heuristic outcome prints as a note to answer, never as a refusal, and an exempted one prints with the prereg's reason.

### The QA gate (2026-12-13)

The six outcomes do not carry the same weight, and the bank honours the difference (`BLOCKS` in `js/researchQa.js`, the table in
the skill's "How much authority a QA outcome has"). In short: `MISALIGNED` blocks every verdict word; `UNDERPOWERED` and
`WRONG_TEST` block `validated` and `null`, so an underpowered cell can still be banked **as** `underpowered`; `MISSING_CONTROL`
and `NOT_REPLICATED` block nothing because they are keyword searches that misfire; `PASS` means no check fired, never a tick.

A deliberate exception is registered in the prereg, before the run, with a reason:
`**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12)`. A bare code with no reason is refused. An
exempted outcome is still printed, with the reason attached; it simply stops blocking.

`node scripts/research_qa_sweep.mjs [--out plans/RESEARCH_QA_SWEEP.md] [--sample N] [--code CODE] [--banked-only]` runs the pass
over every study with results on disk and counts what it blocks, asks and exempts, separating **paperwork** (no prereg found, no
verdict word in the files, no seed, no B) from **contradiction** (the numbers or dates argue with the verdict). What a hand reading
of those fires concluded, and what the pass was getting wrong, is in `plans/RESEARCH_QA_PRECISION.md`.

### Step 7: the confirmation stage, for `validated` only

Banking `validated` says the rule passed on the sample it was scored on. The claim that it **works** needs a second test on data
that did not exist when the rule was frozen. So a validated bank opens a forward record instead of closing the study:

- `scripts/bank_result.mjs` prints the `FORWARD` register row to paste, with `confirms: <slug>` in its Next column. That marker is
  what joins a record to the study it confirms — a forward record is registered under a name of its own, so without it nothing
  links the two. On 2026-12-13 the register carried 13 FORWARD rows and not one named a study.
- Write the short prereg the row names: what is frozen (code, parameters, data path), the kill rules, and the one date it is read.
  The discovery sample is the control. Nothing is refitted after the freeze; if it is, that is a new study with a new slug.
- The research hub's Known step carries "Validated, re-tested forward" from `js/forwardRecord.js`: how many validated results are
  confirmed, waiting, due to score, or have no record at all.
- Until the record is scored, say "validated in sample". Not "it works".

## Verdict words: translate legacy terms

| Seen in a results file | Bank as |
|---|---|
| PASS, PASSES as registered, REAL, SUPPORTED | `validated` (only if the registered gate held) |
| FAIL, NOTHING PASSES, NULL, DEAD, falsified | `null` **if** the cell could have found the effect, otherwise `underpowered` (rule below) |
| UNJUDGEABLE, UNTESTABLE, INCONCLUSIVE, insufficient data/evidence, "NULL but underpowered" | `underpowered` |
| MIXED | split it: bank each scored question separately |

**Null or underpowered?** Use the prereg's power table (MDE ≤ pass bar → it could have found it). Older studies often
have no power table. Then use the interval: if the 95% CI **excludes the pass bar** (the effect the gate needed is
ruled out), bank `null`; if the CI still **includes** the pass bar, bank `underpowered`. A registered minimum-n gate
that wasn't reached (e.g. 308 < 400) is `underpowered` for that cell.

**Split before you bank.** Read every scored question in the prereg, not just the headline or the register's Next
column. One prereg can hold an underpowered main test and a clean null on a secondary gate (`ripple-book` did).
Each gets its own entry.
| base rate, descriptive, "explained by news timing", statistical but not economic | `context` (and say why in `use`) |

## The ledger entry (`js/deskEvidence.js`)

```js
{
  id: '<slug>', domain: 'macro|events|positioning|price|volatility|execution', verdict: 'validated|null|underpowered|context',
  date: '<run date YYYY-MM-DD>', doc: 'forge/<STEM>_PREREG.md', also: ['analysis/output/<slug>/RESULTS.md'],
  claim: 'One sentence, as the prereg states it',
  result: 'The scored numbers with n and intervals',
  use: 'What a page or bot may and may not say because of this',
  instruments: ['NQ'],
},
```

- **`doc` is the prereg path** and **`also` holds the results file.** `build_trial_ledger.mjs` matches a prereg to an
  entry by file stem (`_PREREG`/`_RESULTS` stripped). Under this skill's layout every results file is called
  `RESULTS.md`, so only the prereg path identifies the study. Banking a family under one id without listing each
  prereg in `also` is the other way studies end up showing as unbanked.
- **`date` is the run date**, not the day you banked it. RESULTS.md must state it. For an older study whose results
  file doesn't, use the earliest date you can prove it had run by (a commit, a later file that cites it), and write
  "run by <date>" in `result`.
- **`domain`**: `volatility` (ranges, σ, vol forecasts), `price` (direction, levels, reversion/continuation),
  `positioning` (OI, GEX, COT, flows), `macro` (rates, liquidity, data releases as drivers), `events` (calendar and
  event-window effects), `execution` (costs, fills, stops, sizing). When in doubt, copy the domain of the nearest
  existing entry on the same question.
- **One entry per scored question.** If one prereg yields two ids, give both the same `doc`. If you bank a family under
  one id, list every family prereg in `also`.
- **Instruments** (required for `validated`, recommended always) use these spellings: FX as `EURUSD`; `GOLD` (not
  XAUUSD); `NQ` (not NAS100; the alias table maps them anyway); `SPX500` (not SPX/ES); `US30` (not DOW, which has no
  alias); `US2000`; `DE30`; `UK100`. Leaving it out means "applies
  to everything", which is rarely true.
- `use` must not say an effect predicts direction unless that's what was tested (`deskEvidence.test.mjs` rejects
  "predicts direction" / "goes up/down next").
- Add a `POWER` row (`id → { n, note }`) so `citable()` doesn't tag it "power not recorded". `n` is the number of
  **independent units** the verdict rests on (de-clustered events, episodes, or sessions/clusters for a block
  bootstrap), not raw rows. `note` gives the MDE or the gate (e.g. "308 resolved lines vs 400 registered gate").

Then run:

```bash
node js/deskEvidence.test.mjs          # shape checks (CI runs this too)
node scripts/build_trial_ledger.mjs    # from the repo root (paths are repo-relative); regenerates MD files/TRIAL_LEDGER.md, never hand-edit it
node js/lessonEvidence.test.mjs        # if you changed an existing id or date that lessons cite
```

Finally, add one line to any domain register that covers the topic (e.g. `cog-knowledge`'s `references/verdicts.md`),
citing the ledger id. The domain register is an index; the Evidence Book is the record.

## Re-runs

When a banked result is re-run (a data fault or bug fix), **update its existing entry** (new `result`, new `date`) and
say in `result` what changed and why ("re-run 2026-10-19 after the net-liquidity unit fix: …"). Don't add a second id
for the same claim.

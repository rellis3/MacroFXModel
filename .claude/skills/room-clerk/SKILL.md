---
name: room-clerk
description: Carries a research room (research.html) into the research protocol by code. When the Head of Research in a room says preregister or architect, the clerk reads the room, drafts forge/<STEM>_PREREG.md from the Head's plan (variable, condition, horizons, benchmark, placebo, kill condition), the brief's variables and data check, the on-file Evidence Book entries, the Head's agree / disagree and the skeptic's remarks, and writes the CLAIMED register row, so nobody re-types the room. Use this whenever the user says "clerk this room", "take room X to a prereg", "write the prereg from the room", "register the Head's plan", names a room id (room-2026-11-14-xxxx), or reports that the Head's next step is preregister or architect. The session then fills every TODO against research-protocol and the Evidence Book; the clerk never states a result.
---

# Room clerk

A room on research.html ends with the Head of Research saying `preregister` or `architect`, and a plan: the variable to build, the
condition, the horizons, the benchmark, the placebo, the kill condition, the feeds. Until now nothing carried that into the register
or a prereg: a person re-typed it, or it stayed in the room. The clerk is that carry. It is code
(`scripts/room_to_prereg.mjs`) plus the session's judgement: the code copies what the room said into the eight template sections,
marks every judgement call `<TODO>`, and the session fills those honestly before anything is committed.

The clerk sits between `research-director` (which sets questions and reads rooms) and `research-protocol` (which claims, registers,
runs and banks). It changes nothing about the protocol: the register row, the prereg, the commit order and the verdict words are
the protocol's. Read `.claude/skills/research-protocol/SKILL.md`, its `references/prereg.md` and `references/register.md`, and
`MD files/PREREG_TEMPLATE.md` before the first use.

## The workflow

**(a) Read the room.** Two ways in:

- `node .claude/skills/research-director/scripts/shelf.mjs rooms` lists every room with the Head's headline, next step and plan.
  Needs `RESEARCH_READ_TOKEN` (or the laptop's `ROE_PUSH_TOKEN`) in the environment, never on the command line or in a file.
  The shared list route (`GET /api/research-shared/rooms`) carries the Head's **plan, headline, next step and why**, the title, the
  question and the last six remarks. It does **not** carry the brief, the data check, the on-file list, the rounds or the Head's
  agree / disagree (there is no shared single-room route yet).
- For the full room, the owner opens `research.html#room=<id>`, saves `GET /api/research-room?id=<id>` from the browser (it is behind
  the dashboard login, so a session cannot fetch it), and hands the file over. That JSON (the room view with its `timeline`) carries
  everything. Until a shared detail route exists, this is how a full draft is made; from the shared list alone the draft leans on
  the plan and leaves §1 to §3 and §7 mostly `<TODO>`, and says so in its clerk notes.

**(b) Draft.**

```bash
node .claude/skills/room-clerk/scripts/room_to_prereg.mjs <room-id>                        # from the shared list (plan only)
node .claude/skills/room-clerk/scripts/room_to_prereg.mjs --from-json room.json            # from the saved room view (full)
#   [--slug s] [--branch b] [--out forge/<STEM>_PREREG.md] [--register] [--date YYYY-MM-DD] [--dry-run]
```

It writes `forge/<STEM>_PREREG.md` only if that file does not exist (exit 2 otherwise: pick `--slug`), prints the register row, and with
`--register` appends the row to the bottom of the `## Active` table in `plans/RESEARCH_REGISTER.md` as `CLAIMED` (exit 3 if the slug has
a row already). The slug is lower-kebab from the Head's plan title (`--slug` to choose); STEM is its UPPER_SNAKE. `--dry-run` prints
the draft and writes nothing. What the draft fills from the room, and what stays `<TODO>`:

| Section | From the room | Left to the session |
|---|---|---|
| Header | slug, branch, the **Room** row (`research.html#room=<id>`, the Head review number, the agenda card), universe, feeds, catalogue ids with have / missing, lockbox cut `2026-08-21`, seed = the date | bar type, window start, harness, bootstrap block |
| §1 Claim | the brief's hypothesis, restated idea and mechanism (or the room's question), the Head's headline | one claim per document |
| §2 Not settled | the on-file Evidence Book entries, the Head's alreadyKnown, agree and disagree, a ready `evidence_map.mjs` command | why each neighbour is a different question |
| §3 Definitions | variable, condition, horizons, universe, benchmark, placebo, feeds, the proposals the plan builds on, the brief's variables table with catalogue ids, missing data, data-check notes | thresholds, knowable-when, outcome units, de-clustering, sample split |
| §4 Hypotheses | the question from the plan, one row per horizon, the Head's kill condition under THE GATE | the expectation, the gate itself, THE MIRROR |
| §5 Power | one row per horizon × condition; `n` and the MDE ceiling pre-filled from the room's power clerk when it ran; every count a researcher gave | control SD, design effect, pass bar, verdict |
| §6 Multiplicity | the cell count the plan implies, Holm within the family, BH across instruments, the |t| ≥ 3 promotion bar | the variant table |
| §7 Not tested | the Head's disagree list, the skeptic's remarks | direction / costs / cause |
| §8 Verdicts | the Head's nextStepWhy, the brief's missing data under Underpowered | what each verdict changes on a page, line or bot |

**(c) Review the draft before anyone sees it.** Run `node .claude/skills/research-director/scripts/evidence_map.mjs <keywords>` (the
draft names the command) and `node .claude/skills/research-protocol/scripts/research_status.mjs`. If a banked null sits next door,
§2 says in one line why this is not a re-run of it, or the clerk stops and tells the owner. Fill every `<TODO>` from the room, the
data (`data-rules`: London sessions, σ from NY-close bars, lockbox) and `references/stats-defaults.md`. Delete the clerk notes once
handled. A `<TODO>` you cannot fill honestly stays a question to the owner, not a guess written as fact.

**(d) Claim.** The register row, on its own, in its own commit, pushed (or on the session branch with the draft PR): status `CLAIMED`.
This is how other sessions see the question is taken.

**(e) Register.** The prereg, filled, in its own commit, pushed **before any script computes a setup outcome** (control-sample SDs for
§5 are allowed). Row → `REGISTERED`. From here `research-protocol` owns it: build, run, results, bank.

**(f) Tell the owner** in a few lines: which room it came from (the id and the Head review it used), the slug and the two paths, what
the room settled, and what is still a guess or an open question (the Head's questionsForOwner are carried as clerk notes).

## House rules

- **Never state a result.** The room made proposals and the Head made a plan; the draft copies them as a plan. Result wording in the
  room ("we found", "the test shows", "has an edge") is flagged in the draft, never repeated as a finding.
- **A null the Head cited is an answer.** If the on-file list or alreadyKnown names a banked null on the same question, the clerk
  says so and the owner decides; a new mechanism is the only reason to re-ask (`research-protocol`, §2 rule).
- **One slug everywhere**: register ID, prereg STEM, `scripts/<slug>/`, `analysis/output/<slug>/`, ledger id. Pick it at (b), change it
  nowhere later. A room that carries two claims gets two slugs, one draft each.
- **The prereg commit precedes any outcome computation.** The clerk never runs a script that reads outcome data; it does not even
  open the quick test.
- **The room id goes in the prereg header** (the `Room` row), so the room can be found from the prereg and the room's Register seat
  (js/researchRoom.js `registerLinks`) can find the row: the register row's Next column names the room too.
- **Tokens stay in the environment.** `RESEARCH_READ_TOKEN` / `ROE_PUSH_TOKEN` are never typed into a command, a file or a commit.
  The room JSON the owner saves may hold paper notes from the library: keep it in the scratchpad, never in the repo.
- Plain words, no hype, the four verdict words only (`VALIDATED`, `NULL`, `UNDERPOWERED`, `CONTEXT`), and only in §8 as what a
  verdict *would* change.

## Files

| File | What |
|---|---|
| `scripts/room_to_prereg.mjs` | the drafter: `normaliseRoom` (raw case, room view or shared-list row → one shape), `buildPrereg`, `registerRow`, `insertRegisterRow`, CLI |
| `scripts/room_to_prereg.test.mjs` | the fixture room and the checks (`node .claude/skills/room-clerk/scripts/room_to_prereg.test.mjs`); CI runs it with the suite |

## Growing this skill

When a draft section is wrong for a kind of room (a programme room, a dossier case, a room with two claims), fix the builder and add
the case to the fixture, dated. When the shared detail route exists, add a `room <id>` command to `research-director/scripts/shelf.mjs`
and let the drafter read it; remove the save-from-the-browser step above in the same change.

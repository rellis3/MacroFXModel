# Routing: what is this item good for?

Owner, 2026-11-30: "it's like we need a decision with every input to decide what the best use case for it would be.
Some may be evidence testing for if it's true, others may just be supporting knowledge to help us be better later."

Every item gets this decision after its note is written, whether it came from the drop box (`/read-queue`) or was
pasted in a session. Pick **every** route that fits (usually two or three). A route only counts if something will
read what you file there; the "who reads it" column is the test.

| Route | Pick it when the item has… | File it in | Who reads it |
|---|---|---|---|
| **Test** | a claim about markets that could be true or false, with data we have or could get | a question card in the fitting `research-director` agenda (screened, C.OG's register) | the research rooms, then `research-protocol` when the owner picks it |
| **Method** | a lesson on *how* to research: framing, validation, statistics, what kills an idea (mostly the technical lane) | `education/RESEARCH_METHOD_LESSONS.md` (ALREADY DO / DO WORSE / DON'T DO) | every study session; 2+ sources → propose a skill edit to the owner |
| **Knowledge** | an explanation of how markets work (how X moves Y, a mechanism, an instrument's plumbing) worth knowing even if never tested | `education/knowledge/<topic>.md`, one dated entry per item (see that folder's README) | the `cog` skill, research rooms, desk-run analysts, the Helix podcast, Theory Lab writers |
| **Reasoning** | how a trader thinks through a trade: framing, timing, what would change their mind | podcasts: `HOW_THEY_THINK.md`; others: the note's approach section + a Knowledge entry tagged `reasoning` | the Trader's read tab, the quiz, Helix |
| **Call** | a dated market call ("X by Y") | the source's "calls to score" table (`PODCAST_INSIGHTS.md`, `CROWN_WATCH.md`, or the note) | the scorecard; never the Evidence Book |
| **Teach** | an unusually clear explanation of a concept we teach or should | a line in `education/knowledge/LESSON_CANDIDATES.md` | the `theory-lab-lessons` skill when the owner asks for a lesson |
| **Build** | a display, alert or tool idea ("watch this on a chart") | a line in `education/knowledge/BUILD_IDEAS.md` | the owner |
| **Nothing new** | nothing beyond what's on file | the ledger row only, with what it duplicates | — |

## Rules

- **Test is for claims, not for everything.** Most material is Knowledge or Reasoning. Don't turn a useful
  explanation into a weak question card just to have a card.
- **Knowledge is not evidence.** A Knowledge entry says who claimed it and its status against the Evidence Book
  (ON FILE / PARTLY ON FILE / UNTESTED, as screened). It never enters `js/deskEvidence.js`.
- **The owner's own words** (tagged OWNER) can be routed like anything else, but are never attributed to the creator.
- **C.OG material** keeps the cog lane's rules: quotes exact, his verdicts in `cog-knowledge`; Knowledge entries from
  him point to the cog note, they don't paraphrase it.
- **Write the decision down** in the note (`## Routes`: each route, where it went, one-line reason) and in the
  ledger's Routes column (e.g. `Test, Knowledge(vol), Method`).

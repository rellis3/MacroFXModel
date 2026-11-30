# The knowledge shelf

Supporting knowledge from everything we learn from (videos, podcasts, posts, screenshots): how markets work,
explained, that is worth knowing even when it isn't something to test. Filled by the **Knowledge** route of
`learn-intake` (`.claude/skills/learn-intake/references/routing.md`), usually through `/read-queue`.

**This is not evidence.** Each entry says who claimed it and how it stands against the Evidence Book. Tested results
live in `js/deskEvidence.js`; this shelf is context that helps us reason and explain.

## Topics

One file per topic, created when the first entry arrives. Use these names so readers can find them:

| File | Covers |
|---|---|
| `rates.md` | central banks, the curve, funding, STIR |
| `fx.md` | currencies, flows, carry, intervention |
| `vol.md` | realised and implied vol, options, dealer gamma |
| `equities.md` | indices, positioning, breadth, earnings |
| `commodities.md` | gold, oil, metals |
| `macro.md` | growth, inflation, fiscal, cross-asset regimes |
| `microstructure.md` | order flow, liquidity, sessions, execution |
| `quant-method.md` | models and maths explained (method *lessons* go to `RESEARCH_METHOD_LESSONS.md`) |
| `LESSON_CANDIDATES.md` | the Teach route: explanations worth turning into a Theory Lab lesson |
| `BUILD_IDEAS.md` | the Build route: display, alert and tool ideas |

## Entry format

```markdown
### <short title> (<YYYY-MM-DD>, <creator>, <lane>)
<2-5 sentences: the mechanism in plain words.>
Status: ON FILE (<ledger id>, <verdict>) | PARTLY ON FILE (<what differs>) | UNTESTED. Tags: <e.g. reasoning, mechanism>.
Source: [note](../intake/<lane>/<source>/<file>.md)
```

Newest entries at the bottom. Keep each one short: the note holds the detail.

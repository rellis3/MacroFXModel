# Glossary: the owner's words

What the owner means by the names and short phrases used in this project. Read it when a message names something you do not
recognise, before guessing. A decision in `plans/OWNER_DECISIONS.md` wins over a line here. Add a word the day it causes a
misreading (owner, 2026-12-31: the correction sort found misreading the owner was the second most common cause).

## People and sources

| Word | Means |
|---|---|
| **C.OG** | The private paid group inside Colez Trades (the Quantitative & Macro Insights Discord): the highest-quality source. His daily vol/range lines and his way of building a variable, conditioning it and sweeping horizons. Skill `cog-knowledge`. |
| **Colez Trades** | The wider educator group. Max Cole (gold, VA/fib/VuManChu), Jay (pivots) and Craig (sniper indicator) are Colez Trades educators, **not** C.OG. |
| **Rich** | The owner, in C.OG's Discord screenshots. Write "you said", never "Rich suggested". |
| **Jordan** | The authority on the gold line system. **Ken / Kenj** builds alongside the owner and interprets Jordan; use Ken's results only as a comparison. |

## Time

| Word | Means |
|---|---|
| **Asia** | 00:00 to 06:00 London wall clock (DST-aware). One definition for the whole system (owner, 2026-12-04). |
| **The day / a session** | The London calendar date. The research window is 00:00 to 22:00 London. |
| **Overnight rebuild** | 00:00 to 01:15 London: no push to `main`. |

## The site

| Word | Means |
|---|---|
| **The Desk Terminal / the terminal** | `desk-terminal.html`: the site's front page since 2026-12-23, and the morning review. |
| **The Dashboard / index** | `index.html`, the old dashboard (Asia ranges, confluences, structural fibs). Kept on purpose (owner, 2026-12-31). |
| **hub.html** | Never use it, even when a request sounds like it. |
| **The core / core brain** | The layered single analysis (`js/core/`, `/api/core/*`, `plans/CORE_BRAIN_ARCHITECTURE.md`): every number computed once, read by every page. |
| **One answer** | Every quantity has one value and one reason, everywhere on the site. No page may contradict another. |
| **The lines / forecast lines** | The volatility range lines. On the terminal these are the QLIKE per-line lines (owner, 2026-12-30). |
| **The River / multiverse** | The cloud of real past London sessions drawn forward from now. **How far only, never which way** (2026-12-14): its gold line is picked for its shape alone. |
| **The macro bias** | The one bias on the site: the daily macro bias (`js/core/macroBias.js`). The older bias engines are not shown. |

## Helix and publishing

| Word | Means |
|---|---|
| **Helix / H.E.L.I.X.** | The broadcasts recorded on the laptop at 07:00, 21:00, Sunday 18:00 and on release specials, plus the podcast (Chatterbox voice; on failure HOLD, never Edge). Public-safe: no long/short calls. |
| **The Letter** | The newsletter. Kept short. |
| **Atlas** | `atlas.html`: where the newsletter is built and reviewed. |

## Research

| Word | Means |
|---|---|
| **Banked** | Recorded in the Evidence Book (`js/deskEvidence.js`) with one of the four verdicts: VALIDATED, NULL, UNDERPOWERED, CONTEXT. |
| **Prereg** | The study's rules, written and pushed before any result is seen (`forge/*_PREREG.md`). |
| **The register** | `plans/RESEARCH_REGISTER.md`: every study claimed, running or banked. |
| **Null is not dead** | A NULL is broken into its parts before anyone moves on; new analysis can still reopen a question for a stated reason. |
| **ROE** | The research opportunity engine: runs every weekday at 08:15. |

## Trading and bots

| Word | Means |
|---|---|
| **The Signal Copier** | The only thing that trades. Never stop it or lower its priority. |
| **The bots** | The atlas, fib, vol, motif and OI bots: all off since 2026-12-03. Never start one without being asked. |

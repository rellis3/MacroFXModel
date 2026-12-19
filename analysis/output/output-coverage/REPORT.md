# Output coverage: what each published output reads, against the desk

Built 2026-12-19T12:34:33.221Z by scripts/output_coverage.mjs from the source code (js/outputCoverage.js). A route named in a file counts as read; this describes the wiring, not whether any number is right.

## Topics by output

| Output | funding | credit | currencies | positioning | rates | macro | vol | prices | news | uses the story | claims check | own checks |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Desk run** | 4 | 5 | 9 | 4 | 10 | 10 | 8 | 2 | 3 | – | – | – |
| Morning story (thesis + 3 stories) | 4 | 5 | 9 | 4 | 10 | 10 | 8 | 2 | 3 | yes | yes | live |
| Morning video | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | yes | no | – |
| Evening video | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | no | no | – |
| Helix Letter (pages) | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | yes | no | – |
| Helix Letter AI Editor | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | no | yes | live |
| Podcast, weekly show | 1 | 2 | 0 | 1 | 6 | 6 | 0 | 2 | 2 | yes | no | shadow |
| Podcast, themed shows | 1 | 2 | 0 | 1 | 6 | 2 | 0 | 2 | 2 | no | no | shadow |
| Desk newsletter (desk run) | 4 | 5 | 9 | 4 | 10 | 10 | 8 | 2 | 3 | no | yes | – |
| Newsletter poster (atlas, newsletterTermV2) | 2 | 1 | 2 | 1 | 2 | 3 | 3 | 2 | 1 | no | no | – |
| Desk Terminal (owner) | 3 | 4 | 8 | 4 | 13 | 10 | 3 | 5 | 3 | no | no | – |

Numbers are how many data routes of that topic the output reads.

## Gaps

### Morning video

- Topics the desk reads that this output does not: credit, news.

### Evening video

- Topics the desk reads that this output does not: credit, news.

### Helix Letter (pages)

- Topics the desk reads that this output does not: credit, news.

### Helix Letter AI Editor

- Topics the desk reads that this output does not: credit, news.

### Podcast, weekly show

- Topics the desk reads that this output does not: currencies, vol.

### Podcast, themed shows

- Checks in shadow only (funding, credit, currencies, positioning): the context rules, claims check and listener run and record, but do not stop an episode yet.
- Topics the desk reads that this output does not: currencies, vol.

No bare-number or unguarded-words gaps.

## Read by output

- **Morning story (thesis + 3 stories)** (111 routes): written from the desk run; context rules and the claims check stop a bad draft; the listener runs in shadow (server.js _hsBuild)
- **Morning video** (42 routes): speaks the morning story; the rest of the script is built by code from the broadcast inputs (js/terminal/broadcastCore.js), then reworded for speech by one model call with checks (js/jarvis/helixSpoken.js)
- **Evening video** (42 routes): no story in the evening; the code-built script has no funding, credit or positioning prose of its own (js/terminal/broadcastCore.js), then the speech rewording
- **Helix Letter (pages)** (42 routes): the edition prints the story and the broadcast texts, plus its own data pages
- **Helix Letter AI Editor** (42 routes): writes its own words from the edition; code drops numbers not in the edition and fields missing context (contextGuard); a high-severity claim withholds its words (2026-12-19)
- **Podcast, weekly show** (26 routes): reads the week of stored morning stories (js/jarvis/helixPodcast.js) plus the podcast data reads
- **Podcast, themed shows** (17 routes): four hosts written by a model; context rules, claims check and listener in shadow (js/jarvis/helixPodcast.js shadowChecks, 2026-12-19)
- **Desk newsletter (desk run)** (111 routes): written inside the desk run from the analysts' notes; claims-checked after saving (server.js _ccRun)
- **Newsletter poster (atlas, newsletterTermV2)** (21 routes): cards of numbers and states, no free prose
- **Desk Terminal (owner)** (105 routes): boards for the owner; no written analysis

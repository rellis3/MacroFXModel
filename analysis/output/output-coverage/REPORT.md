# Output coverage: what each published output reads, against the desk

Built 2026-12-19T11:30:36.243Z by scripts/output_coverage.mjs from the source code (js/outputCoverage.js). A route named in a file counts as read; this describes the wiring, not whether any number is right.

## Topics by output

| Output | funding | credit | currencies | positioning | rates | macro | vol | prices | news | story rules | claims check |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Desk run** | 4 | 5 | 9 | 4 | 10 | 10 | 8 | 2 | 3 | – | – |
| Morning story (thesis + 3 stories) | 4 | 5 | 9 | 4 | 10 | 10 | 8 | 2 | 3 | yes | yes |
| Morning video | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | yes | no |
| Evening video | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | no | no |
| Helix Letter (pages) | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | yes | no |
| Helix Letter AI Editor | 2 | 0 | 3 | 2 | 3 | 4 | 9 | 1 | 0 | no | no |
| Podcast, weekly show | 0 | 1 | 0 | 1 | 6 | 6 | 0 | 2 | 2 | yes | no |
| Podcast, themed shows | 0 | 1 | 0 | 1 | 6 | 2 | 0 | 2 | 2 | no | no |
| Desk newsletter (desk run) | 4 | 5 | 9 | 4 | 10 | 10 | 8 | 2 | 3 | no | yes |
| Newsletter poster (atlas, newsletterTermV2) | 2 | 1 | 2 | 1 | 2 | 3 | 3 | 2 | 1 | no | no |
| Desk Terminal (owner) | 3 | 4 | 8 | 4 | 13 | 10 | 3 | 5 | 3 | no | no |

Numbers are how many data routes of that topic the output reads.

## Gaps

### Morning video

- Topics the desk reads that this output does not: credit, news.

### Evening video

- Topics the desk reads that this output does not: credit, news.

### Helix Letter (pages)

- Topics the desk reads that this output does not: credit, news.

### Helix Letter AI Editor

- **Unguarded words (funding)**: writes about funding without the morning story's context rule or a claims check of its own.
- **Unguarded words (credit)**: writes about credit without the morning story's context rule or a claims check of its own.
- **Unguarded words (currencies)**: writes about currencies without the morning story's context rule or a claims check of its own.
- **Unguarded words (positioning)**: writes about positioning without the morning story's context rule or a claims check of its own.
- Topics the desk reads that this output does not: credit, news.

### Podcast, weekly show

- **Bare numbers (credit)**: reads chain-extra but not credit-board, the read that carries their context.
- Topics the desk reads that this output does not: funding, currencies, vol.

### Podcast, themed shows

- **Bare numbers (credit)**: reads chain-extra but not credit-board, the read that carries their context.
- **Unguarded words (funding)**: writes about funding without the morning story's context rule or a claims check of its own.
- **Unguarded words (credit)**: writes about credit without the morning story's context rule or a claims check of its own.
- **Unguarded words (currencies)**: writes about currencies without the morning story's context rule or a claims check of its own.
- **Unguarded words (positioning)**: writes about positioning without the morning story's context rule or a claims check of its own.
- Topics the desk reads that this output does not: funding, currencies, vol.

## Read by output

- **Morning story (thesis + 3 stories)** (112 routes): written from the desk run; context rules and the claims check run on it (server.js _hsBuild)
- **Morning video** (42 routes): speaks the morning story; the rest of the script is built by code from the broadcast inputs (js/terminal/broadcastCore.js), then reworded for speech by one model call with checks (js/jarvis/helixSpoken.js)
- **Evening video** (42 routes): no story in the evening; the code-built script has no funding, credit or positioning prose of its own (js/terminal/broadcastCore.js), then the speech rewording
- **Helix Letter (pages)** (42 routes): the edition prints the story and the broadcast texts, plus its own data pages
- **Helix Letter AI Editor** (42 routes): writes its own words from the edition; hard rules in its prompt and a pure-code numbers checker, no claims check
- **Podcast, weekly show** (24 routes): reads the week of stored morning stories (js/jarvis/helixPodcast.js) plus the podcast data reads
- **Podcast, themed shows** (15 routes): four hosts written by a model from js/jarvis/helixPodcastData.js; no story, no claims check
- **Desk newsletter (desk run)** (111 routes): written inside the desk run from the analysts' notes; claims-checked after saving (server.js _ccRun)
- **Newsletter poster (atlas, newsletterTermV2)** (21 routes): cards of numbers and states, no free prose
- **Desk Terminal (owner)** (105 routes): boards for the owner; no written analysis

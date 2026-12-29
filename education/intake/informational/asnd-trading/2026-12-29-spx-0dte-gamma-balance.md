# SPX tried to break out three times: reading the 0DTE gamma balance

| | |
|---|---|
| Lane / source | informational / asnd-trading |
| Speaker(s) | ASND = the ASND Trading narrator |
| URL | https://www.facebook.com/share/v/1QYMcpBEi7/ |
| ReelScribe id | j5741mdxd7qgb8jgv3tdy7dyv58n1z45 · 1m45s |
| Recorded | 2026-12-28 (posted 22:32 UTC, about that day's session) |
| Processed | 2026-12-29, with nine screenshots from the owner |

## Lesson
The video replays one S&P 500 session through a same-day (0DTE) gamma chart. It adds up gamma at call strikes and at put strikes, calls the ratio
"the balance", and says to act only when one side is completely dominant, aiming for the strike whose gamma is growing.

## Approach
- **Question**: which of three pushes to the day's high will hold?
- **Evidence**: one day, chosen afterwards. No count of the days it failed.
- **Kill rule**: none given.
- **Habit**: take profit a few points before the big strike, not at it.

## Claims
| # | Claim (ASND) | Type | On file? |
|---|---|---|---|
| 1 | "you want one side completely dominant before you make a decision" (calls were 4 times puts at his entry) | trading | Looked at, exploratory: `gex-balance-mirrors-price`, no lean beyond the wrong book |
| 2 | "Where it grows, it goes": 7,425 went from $1bn to over $4bn as price rose | mechanism | Arithmetic: the same open interest grows 3 to 4 times when price moves from 7,405 to 7,422 with an hour left |
| 3 | "you don't wait for the exact level; a few points before it is close enough" | trading | PARTLY: `oi-zero-one-dte-levels` (UNDERPOWERED), first touches of 0-1 day levels held 49.6% vs 48.5% at lines beside them |
| 4 | "Market makers have to hedge every option contract on the books" | mechanism | Overstated: who holds the options is not published |

## What we could learn
- ALREADY DO: re-price the whole book as price moves (the GEX flip, `js/gammaState.js`).
- DON'T DO: read a gamma bar that grows as price nears it as new money. It is the same contracts, worth more gamma.
- His own two tables show it: between them the headline ratio went from 0.59 to 2.23, while calls against puts at each strike changed by 2 to 8%.
- The headline totals do not equal the rows shown (calls $7.59bn in the visible rows, $7.09bn in the header), so how his balance is defined is not known.

## Research ideas
Not carded. The one part that could carry news is options TRADED during the day, not open interest; the blocker is a feed (Cboe refused ours from 2026-11-20).

## Routes
- Test -> `gex-balance-mirrors-price` (exploratory, done the same day at the owner's question).
- Knowledge -> this note, claim 2: why a strike's gamma swells as price approaches.

## Quotes
- "Where it grows, it goes."
- "puts never even got to twice the size of calls, so a short was never in the playbook"

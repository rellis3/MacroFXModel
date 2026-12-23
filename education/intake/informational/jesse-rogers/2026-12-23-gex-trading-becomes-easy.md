# Once You Understand GEX, Trading Becomes EASY

| | |
|---|---|
| Lane / source | informational (provisional: owner may reassign) / jesse-rogers |
| Speaker(s) | JR = Jesse Rogers, Casper Trading |
| URL | https://www.youtube.com/watch?v=-WAWVvlKbiI |
| ReelScribe id | j577v018tsw0s2qcgy986xmr858mmphq · 33 min |
| Recorded | unknown |
| Processed | 2026-12-23 |

He sells a mentorship and takes affiliate income (prop firm, charting software). His $10,000 and "couple thousand" trades are self-report.

## Lesson
Dealers hedge the options they hold. If they are net long gamma they sell rises and buy falls, which should calm the day; if net
short they hedge with the move, which should stretch it. JR reads the sign of total gamma and price against the flip each morning,
then uses that to choose between fading a wall (positive) and following its break (negative), and to set size, stops and exits.

## Approach
- **Question**: what kind of day is it, then which level, then a trigger ("condition, zone, trigger").
- **Evidence**: one count over "a hundred trading sessions", two papers named loosely, two chosen example days, two of his own trades.
- **Benchmark**: none. No comparison with implied vol, with other prices the same distance away, or with fading or following regardless of gamma.
- **Good habits**: the flip is a zone, not a line; walls are "a price to watch"; no first-touch fades without a trigger; stand aside near the flip; he says volatility is part of his 40%.

## Claims
| # | Claim (JR) | Type | On file? |
|---|---|---|---|
| 1 | Negative gamma days on NQ "moved about 40% more from the high to low" (100 sessions) | mechanism | PARTLY. Direction agrees, size does not carry over: `gex-range` NQ +0.185 raw, +0.288 vol-matched (1.0 = normal range); return-controlled +0.165; with implied vol +0.044 [-0.059, +0.147] (`gex-range-iv`). His is raw high-low on 100 days with no control |
| 2 | Positive gamma: breakouts fail, fade. Negative gamma: follow | trading | ON FILE: `gamma-regime-trades` NULL (NQ, switch -0.03R after costs), `gamma-regime-trades-fx` NULL (-0.081R), `flow-columns-gamma` NULL |
| 3 | The gamma sign decides whether a wall holds or breaks | trading | ON FILE: `oi-profile-lines-s2` NULL (+0.65pp [-5.8, +7.2]), `ripple-book-walls` NULL, `level-local-gamma` NULL, `oi-strike-cross-section-hist-q3` NULL; `wall-dte-style-h3-idx` UNDERPOWERED (+3.9pp, mirror the same size) |
| 4 | Bigger strikes matter more: "market makers have to trade futures when price gets there" | mechanism | ON FILE: `oi-strike-cross-section-hist-q1` NULL (48.5% held, small and large) |
| 5 | Price reacts at round numbers because strikes are there | mechanism | ON FILE: `vol-layer-round-numbers` NULL (rejects slightly less at 00). Not split by gamma sign |
| 6 | Pinning to a big strike on positive gamma days | mechanism | ON FILE: `expiry-cut-pin` NULL, `oi-max-pain` NULL; gold gamma peak on PIN days held less than placebo (`oi-profile-gold-history-g3`). `oi-gamma-peak-pin` is still a forward record |
| 7 | "On most days they actually don't plot the high or the [low]" (walls) | mechanism | Agrees with `oi-gold-magnet-m1`: walls reached no more than any price the same distance away |
| 8 | A Journal of Financial Economics study of 60+ futures: the day's direction carries into the last 30 minutes, strongest in negative gamma | mechanism | The paper is real (Baltussen et al. 2021); its gamma link is shown on the S&P only. Our test: `close-window-momentum-gamma` NQ -0.017 [-0.042, +0.011] against the paper's 0.066; ES UNDERPOWERED |
| 9 | A study on Cboe market-maker data: on high positive gamma days an ES drop is followed by buying for about 30 minutes, gone within the hour | mechanism | UNTESTED here in this form. He does not name the paper; not traced |
| 10 | Absorption at the level is the trigger | trading | ON FILE: `footprint-absorption` NULL (6E, 6J), `flow-columns-absorption` NULL, `value-migration-nq-absorption-proxy` UNDERPOWERED. None combines it with full-book gamma |
| 11 | Trail stops harder in negative gamma; risk more when gamma agrees | trading | UNTESTED by gamma sign. Nearest: `noise-area-momentum-stop` UNDERPOWERED (trailing cut drawdown, not more return). Pointless without claim 2 |

**The limit on our side.** Our gamma tests use CME futures options, about 5% of Nasdaq dealer gamma. His report uses Nasdaq index
options. Our nulls rule the claims out on our book, not on his. The full-book record (`hedging-state-forward`) stopped at about 22 of 250 sessions.

**What he leaves out.** The dealer side is assumed, not observed. Reversing the assumption gives the same fit (`gex-sign-vs-size`).

## What we could learn
- ALREADY DO: flip as a zone, walls as context, no direction from gamma.
- DON'T DO (his): one raw count with no benchmark; example days picked because they are clear.

## Research ideas
Not carded. Claim 9 is parked in `agendas/oi-papers.md` beside Baltussen, because both need the full index book.

## Routes
- Knowledge -> `education/knowledge/microstructure.md`: the popular GEX playbook and where each part stands.
- Test (parked) -> `agendas/oi-papers.md`: claim 9.

## Quotes
- "The same gamma level can hold one day and then break the next." [6:00]
- "Part of that is that negative gamma itself will tend to show up when the market is really volatile." [12:00]
- "I always treat a wall simply as a price to watch." [17:00]
- "Gamma is not just a magic pill." [24:00]

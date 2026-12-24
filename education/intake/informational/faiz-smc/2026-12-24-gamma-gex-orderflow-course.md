# My Complete Gamma GEX + Orderflow Trading Strategy (FULL COURSE)

| | |
|---|---|
| Lane / source | informational (provisional: owner may reassign) / faiz-smc |
| Speaker(s) | FZ = Faiz (Faiz SMC) |
| URL | https://www.youtube.com/watch?v=I81JTRDOR5M |
| ReelScribe id | j57eb1bk4akjytc8gsbtmwpdkn8mq97s · 42 min |
| Recorded | unknown |
| Processed | 2026-12-24 |

He sells a course and uses affiliate links for the GEX tool. He says of the order-flow software "I'm not affiliated with them" [20:00],
but the video description carries his affiliate link for it. No win rate, sample or cost figure is given.

## Lesson
A four-step recipe for NQ. (1) Gamma positive: expect chop and fade; negative: expect breakouts. (2) Mark the option levels: call
resistance, put support, one-day max and min, the flip, and the five biggest strikes. (3) Draw the overnight volume profile and only
fade outside its value area, where an option level sits. (4) Enter on order flow: big buyers absorbed, then sellers getting
follow-through. For negative days he adds a bias: value moving up from day to day is bullish, moving down is bearish.

## Approach
- **Question**: chop or trend today, then which edge to trade from.
- **Evidence**: one trade of his own and hindsight walk-throughs on three or four days. One "80% accuracy" figure, with no source.
- **Kill rule**: none given.
- **Habit**: a checklist that must line up before a trade. He tells viewers not to spend time on what gamma is ("It's time waste").

## Claims
| # | Claim (FZ) | Type | On file? |
|---|---|---|---|
| 1 | Positive gamma: consolidation, fade. Negative: breakouts, follow | trading | ON FILE: `gamma-regime-trades` NULL (NQ), `gamma-regime-trades-fx` NULL; the size part only, `gex-range-es` VALIDATED and mostly explained by implied vol (`gex-range-iv`) |
| 2 | "Very high chance" of a sell-off at call resistance and a bounce at put support in positive gamma | trading | ON FILE: `oi-profile-lines-s2` NULL (+0.65pp [-5.8, +7.2]), `ripple-book-walls` NULL, `oi-profile-gold-history-g2` walls NULL |
| 3 | The biggest strike (GX1) is strongest, GX4 and GX5 weaker | mechanism | ON FILE: `oi-strike-cross-section-hist-q1` NULL (small and large strikes both held 48.5%) |
| 4 | Price reaching the one-day max reverses "with 80% accuracy" | trading | PARTLY. Expected-move edges were among the lines in `oi-profile-lines-s1` NULL (pooled, 48.7% held vs 48.5%). Not scored on the vendor's own level |
| 5 | Failed auction: a poke outside value that comes back trades to the other side | trading | ON FILE: `failed-auction-volume` UNDERPOWERED (all setups -0.35R net [-0.49, -0.17], 621 on futures; balance edges, not the overnight value area), `tpo-ib-fade` NULL (NQ, ES, first-hour range) |
| 6 | Absorption then aggression is the entry | trading | ON FILE: `footprint-absorption` NULL (6E, 6J, real aggressor flag), `value-migration-nq-absorption-proxy` UNDERPOWERED (NQ, 0 of 6 strategies pass) |
| 7 | Daily bias: today's value and POC above yesterday's is bullish, below is bearish | trading | PARTLY. `value-migration-nq-poc` CONTEXT at 15-minute scale (+0.019 sigma, too small to pay costs); strategies 0 of 24. The day-to-day version was tested 2026-12-24: `value-migration-daily-nq-es` NULL (NQ, ES, 4 of 4 cells) |
| 8 | Prior value area low (bullish) or high (bearish) is "the strongest level" | trading | ON FILE: `value-migration-daily-edge` NULL (NQ, ES, first touch 47% / 50%); `confluence-levels-trade` NULL (FX and gold) |
| 9 | Opening range breakouts have "very high conviction" on negative gamma days | trading | PARTLY: `opening-range-break` NULL (London), unconditioned. NY version is daily-bias Q14 |
| 10 | Everything agreeing (level + profile + order flow) makes "very high probability trades" | trading | ON FILE: `live-range-confluence-book` NULL, `confluence-levels-trade` NULL, `value-migration-nq-combo` UNDERPOWERED |

**Limits on our side.** Our gamma book is CME futures options (about 5% of Nasdaq dealer gamma); his is a vendor's Nasdaq levels,
including same-day options, which we have not tested. The exact four-step stack has not been tested as one rule.

**What to watch in his examples.** In the past-day examples he admits the tool only draws the current day, so the old levels were
added back from screenshots, on days he chose. When the end-of-day levels were too far from price he switched to a second set
(QQQ intraday). With five strikes, two walls, two extremes, a flip and two sets to pick from, some level is always near a turn.

## What we could learn
- ALREADY DO: a placebo for every level ("does a line shifted a little do as well?"), which is the check his examples lack.
- DON'T DO (his): switch level sets on the day; quote an accuracy with no count.

## Research ideas
Carded: `agendas/daily-bias.md` Q16, does value moving up or down from day to day call the next day on NQ and ES.

## Routes
- Test -> daily-bias Q16 (claims 7 and 8).
- Nothing new on gamma: duplicates [Jesse Rogers](../jesse-rogers/2026-12-23-gex-trading-becomes-easy.md).

## Quotes
- "If price goes there, we're going to reverse down. Okay? Like with 80% accuracy." [9:00]
- "We don't need to go deep down into the definitions on how it works ... It's time waste, okay?" [19:00]
- "So, use everything like they're Avengers, right?" [41:00]

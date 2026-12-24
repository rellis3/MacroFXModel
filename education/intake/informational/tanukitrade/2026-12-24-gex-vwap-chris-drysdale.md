# How Pro Day Traders Combine GEX & VWAP in Futures Trading

| | |
|---|---|
| Lane / source | informational (provisional: owner may reassign) / tanukitrade |
| Speaker(s) | CD = Chris Drysdale (Drysdale Trading Group, "VWAP Wave"); GN = Gery Nagy, TanukiTrade (host) |
| URL | https://www.youtube.com/watch?v=72wNt56UF6g |
| ReelScribe id | j570gge0cxxra7e1hpmabq8xmh8mpgac · 34 min |
| Recorded | unknown (one example is "Thursday, November 12th") |
| Processed | 2026-12-24 |

A sponsored interview: GN sells the GEX tool, CD is an affiliate of it and sells a trading group. No win rate, sample or cost figure is given.

## Lesson
CD first asks whether the market is balanced (fade the edges) or trending (join pullbacks), using volume profile, session VWAP with
deviation bands and the first hour's range. GEX is added last: it does not give entries. It says how jumpy the day may be, where to
take profit, and which level proves the idea wrong. The more tools that agree at a price, the higher he grades the trade.

## Approach
- **Question**: balance or trend; then bullish, bearish and rotational plans before the open.
- **Evidence**: three chosen winners from the last few days. No losers shown.
- **Kill rule**: per trade only, a loss of the nearest GEX support. Nothing that would make him drop a setup.
- **Habit**: GEX for targets and invalidation, never for shorting strength into a call wall.

## Claims
| # | Claim (CD) | Type | On file? |
|---|---|---|---|
| 1 | Price reacts at VWAP deviation bands "very consistently with high probability outcomes" | trading | ON FILE: `fqt-vwap-band` NULL (NQ, gold, 6E, 6J futures, -0.086R; more stretch is not a better fade), `jordan-vwap-band-tp` NULL (25 futures), `vwap-extension-fade` NULL after costs; FX `band_fade` 0 of 26 pairs (`MD files/VWAP_REVERSION_FINDINGS.md`) |
| 2 | More agreeing levels = higher probability and "higher expectancy" (A+ grading) | trading | ON FILE: `live-range-confluence-book` NULL (204 tests, chance level), `confluence-levels-trade` NULL (0 of 32); `oi-profile-lines-s4` UNDERPOWERED (stacked lines -4.15pp [-9.6, +1.3]); `gex-ladder-confluence` UNDERPOWERED (-4.0pp [-9.9, +2.2]). Both point estimates have the wrong sign |
| 3 | Trend day: buy the first pullback to VWAP ("VWAP bounce") | trading | PARTLY. FX `vwap_bounce` lost on 26 of 26 pairs with tick volume and no trend condition. Then run on NQ/ES with real volume and a trending overnight: `vwap-pullback-nq-es` NULL (2026-12-24, 641 and 638 trades) |
| 4 | Hold above the upper band = continuation | trading | PARTLY. FX `band_follow` lost on 26 of 26. Nearest on NQ: `noise-area-momentum` UNDERPOWERED (NQ passed, ES missed), then `noise-area-nq-oot` NULL on 2005-15. Run as an arm of `vwap-pullback-nq-es`: nothing (-0.017 to -0.035 day-moves) |
| 5 | Break above the HVL (gamma flip), back-test, continue | trading | ON FILE: `gamma-regime-trades` NULL (zero-gamma break -0.01R vs placebo +0.01, n 61, CME book) |
| 6 | Walls are good profit targets and are "being defended" | trading | ON FILE: `oi-gold-magnet-m1` NULL (gold: reached 23.2% vs 23.0% at the same distance), `ripple-book-walls` NULL (NQ) |
| 7 | First-hour range extensions are "measured moves" for targets | trading | ON FILE: `tpo-ib-follow` NULL (NQ, ES); `market-stats` CONTEXT (first-hour rates match a random walk) |
| 8 | If the expected move is mostly used by the open, prefer a fade to a continuation | trading | PARTLY. Size: `exhaustion-v2-nq-fut` VALIDATED (clock-aware odds of further travel are better calibrated). Direction: nothing on file says the used-up day reverses |
| 9 | Positive gamma steadies the day, negative amplifies; it is not a range or trend call | mechanism | ON FILE: `gex-range-es` VALIDATED, mostly explained by implied vol (`gex-range-iv`) |
| 10 | Levels matter more once they have been "respected" | trading | ON FILE, wrong way if anything: `oi-level-read` EXPLORATORY (no sequence effect), `oi-wall-touch-patterns-a` UNDERPOWERED (touch number) |

**Limits on our side.** Our gamma book is CME futures options (about 5% of Nasdaq dealer gamma), and his system is discretionary:
"you can't come in and mechanically expect to trade". We tested the parts as rules. That cannot rule out his own judgement, and nothing in the video shows it.

## What we could learn
- ALREADY DO: no direction from gamma; expected move as a budget of distance left.
- DON'T DO (his): grade a trade by counting agreeing levels.

## Research ideas
Carded: `agendas/daily-bias.md` Q15, first pullback to VWAP after a trending overnight, NQ and ES.

## Routes
- Test -> daily-bias Q15 (claims 3 and 4).
- Reasoning -> `education/knowledge/microstructure.md`: gamma levels for targets and invalidation, not entries.

## Quotes
- "What it cannot tell us is whether the market will go up or down." [5:00]
- "Just because it comes up to a call wall, I'm not looking to short strength." [14:00]
- "Why isn't really as important as that they do react at these levels very consistently." [3:00]
- "It's a discretionary edge so you can't come in and mechanically expect to trade the Nasdaq with just a set of rules." [30:00]

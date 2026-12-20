# vol-line-ride: the owner's theory trade, run on 40 markets

**Exploratory, not pre-registered.** The rule, fills, costs, benchmarks and the worked / didn't marks were fixed in the header of `scripts/vol-line-ride/run.mjs` and committed (`3c7f2aa21`) before any market number was computed. Run 2026-12-19, seed 20261219.

## The rule

One trade at a time. When flat, the next vol-line touch opens a trade in the arrow's direction. It is held through later touches while their arrows agree, with no take-profit at the next line. The first opposite arrow closes it, and that touch stands aside. Anything open is closed at the session's last bar. Arrow = the higher of through / rejected on the walk-forward base odds (`p0`), the closest stored thing to the live page's arrow.

## Answer

**By the marks set before the run, it didn't work.** Net return a ride is negative on 40 of 40 markets; the pooled net is -0.0244 day-ranges a ride, range [-0.0262, -0.0227], on 239,123 rides over 1,600 dates. The gross is +0.0002: zero. The loss is the spread. The smallest effect this could have seen is 0.0025 day-ranges, against a cost of about 0.019 a ride on the median market, so this is not a sample-size problem.

Units: a day-range is the day's own forecast high-to-low width. Honest fill: in and out at the close of the 5-minute bar containing the touch. Cost: the repo's round-trip table, once a ride.

## Against the benchmarks (pooled, all 40 markets)

| Book | rides | net a ride [95% range] | gross a ride | wins | typical hold |
|---|---|---|---|---|---|
| **The rule (primary)** | 239,123 | -0.0244 [-0.0262, -0.0227] | +0.0002 | 38.5% | 135 min |
|   before 2023-11 | 121,674 | -0.0230 [-0.0255, -0.0205] | -0.0003 | 38.9% | 135 min |
|   from 2023-11 | 117,449 | -0.0258 [-0.0283, -0.0233] | +0.0007 | 38.1% | 135 min |
|   filled exactly at the line (optimistic) | 239,123 | -0.0236 [-0.0254, -0.0218] | +0.0010 | 29.5% | 135 min |
|   arrows from the full odds (base + vol layers) | 227,872 | -0.0245 [-0.0262, -0.0227] | +0.0001 | 39% | 145 min |
| Always follow the move | 187,756 | -0.0239 [-0.0272, -0.0205] | +0.0005 | 34.1% | 175 min |
| Always fade the move | 187,756 | -0.0249 [-0.0282, -0.0215] | -0.0005 | 43.6% | 175 min |
| Long from the first entry to the close | 63,591 | -0.0128 [-0.0237, -0.0016] | +0.0118 | 49.8% | 1065 min |

- Matched coin-flip band (the rule's own rides with a coin-flip sign): the rule is above the 95th percentile on 4 of 40 markets and below the 5th on 4; chance gives about 2 each. The four above are GOLD, CADJPY, GBPCAD and USDCHF, all still net negative.
- The rule beat always-follow on 16 of 40 markets.
- Positive control: with the true next-hour direction planted into 15% of arrows, gross is above the matched band on 40 of 40 markets (smallest +0.0224). The book sees direction when there is some.
- Per market, the net range is entirely below zero on 33 of 40 and entirely above on 0.

## Variants (descriptive; nine tries, so the best is not a result)

Stop distances are the p75 / p90 of the first half's worst adverse move, judged on the second half only.

| Exit needs a lean of | stop | rides (2nd half) | net a ride | gross a ride | typical hold |
|---|---|---|---|---|---|
| 0 pts | none | 117,449 | -0.0258 [-0.0284, -0.0234] | +0.0007 | 135 min |
| 0 pts | MAE p75 | 131,492 | -0.0264 [-0.0285, -0.0242] | +0.0003 | 105 min |
| 0 pts | MAE p90 | 119,947 | -0.0256 [-0.0279, -0.0231] | +0.0010 | 130 min |
| 3 pts | none | 88,822 | -0.0251 [-0.0287, -0.0215] | +0.0013 | 235 min |
| 3 pts | MAE p75 | 98,858 | -0.0248 [-0.0281, -0.0219] | +0.0017 | 190 min |
| 3 pts | MAE p90 | 91,924 | -0.0248 [-0.0283, -0.0214] | +0.0017 | 220 min |
| 10 pts | none | 57,611 | -0.0227 [-0.0288, -0.0163] | +0.0034 | 450 min |
| 10 pts | MAE p75 | 64,657 | -0.0219 [-0.0274, -0.0167] | +0.0045 | 380 min |
| 10 pts | MAE p90 | 60,070 | -0.0225 [-0.0283, -0.0164] | +0.0038 | 420 min |

No stop or exit lean turns it positive. Requiring a 10-point lean to exit lifts gross to +0.003 to +0.0045 with rides of about seven hours; that is a fraction of the cost and close to what simply being long all day earned gross (+0.0118), so it is not read as arrow skill.

## The MAE the owner asked about

Worst move against a ride before it closed, primary rule: median 0.1306 day-ranges, three in four inside 0.2948, nine in ten inside 0.4619. A stop at the p75 distance was hit on a quarter of second-half rides and changed the mean by less than 0.001.

## Every market (primary)

| Market | rides | net a ride [range] | gross | wins | hold | matched pct | cost % |
|---|---|---|---|---|---|---|---|
| SILVER | 6,029 | -0.0030 [-0.0106, +0.0051] | +0.0053 | 43.3% | 145m | 91 | 0.02 * |
| COPPER | 6,244 | -0.0042 [-0.0114, +0.0039] | +0.0055 | 43.6% | 140m | 93 | 0.02 * |
| PLATINUM | 6,491 | -0.0055 [-0.0121, +0.0012] | +0.0021 | 43.5% | 120m | 74 | 0.02 * |
| WTI | 6,080 | -0.0062 [-0.0138, +0.0011] | +0.0006 | 43.6% | 135m | 55 | 0.02 * |
| PALLADIUM | 6,170 | -0.0063 [-0.0136, +0.0013] | -0.0003 | 44.9% | 125m | 50 | 0.02 * |
| USDJPY | 4,739 | -0.0066 [-0.0164, +0.0038] | +0.0077 | 41.1% | 195m | 89 | 0.009 |
| BRENT | 6,206 | -0.0079 [-0.0154, -0.0003] | -0.0004 | 43.2% | 130m | 45 | 0.02 * |
| SPX500 | 5,590 | -0.0085 [-0.0176, +0.0003] | -0.0011 | 42.4% | 130m | 46 | 0.008 |
| USDCHF | 5,861 | -0.0093 [-0.0178, -0.0011] | +0.0084 | 40.7% | 145m | 99 | 0.011 |
| GOLD | 6,041 | -0.0097 [-0.0172, -0.0016] | +0.0065 | 40.1% | 135m | 96 | 0.02 |
| US2000 | 6,022 | -0.0122 [-0.0202, -0.0040] | -0.0037 | 42.5% | 120m | 20 | 0.015 |
| NQ | 5,341 | -0.0125 [-0.0216, -0.0035] | -0.0072 | 44.4% | 140m | 4 | 0.008 |
| GBPUSD | 6,304 | -0.0133 [-0.0204, -0.0061] | +0.0019 | 41.2% | 125m | 69 | 0.01 |
| DE30 | 5,834 | -0.0135 [-0.0213, -0.0054] | -0.0035 | 42.1% | 125m | 19 | 0.012 |
| DOW | 5,893 | -0.0137 [-0.0217, -0.0054] | -0.0042 | 40.8% | 120m | 15 | 0.01 |
| NZDUSD | 5,836 | -0.0140 [-0.0218, -0.0065] | +0.0014 | 41.6% | 145m | 62 | 0.013 |
| EURUSD | 6,227 | -0.0160 [-0.0231, -0.0088] | -0.0023 | 39.3% | 125m | 29 | 0.008 |
| AUDUSD | 6,175 | -0.0163 [-0.0232, -0.0092] | -0.0028 | 40.8% | 135m | 24 | 0.011 |
| NZDCAD | 6,124 | -0.0163 [-0.0230, -0.0094] | +0.0024 | 41.4% | 135m | 79 | 0.012 * |
| CADJPY | 5,294 | -0.0176 [-0.0263, -0.0089] | +0.0065 | 39.2% | 160m | 95 | 0.018 |
| AUDJPY | 5,152 | -0.0199 [-0.0291, -0.0113] | -0.0010 | 40% | 175m | 41 | 0.016 |
| NZDJPY | 5,507 | -0.0212 [-0.0291, -0.0130] | +0.0031 | 39.3% | 165m | 76 | 0.02 |
| UK100 | 5,991 | -0.0218 [-0.0295, -0.0144] | -0.0072 | 39.8% | 125m | 3 | 0.015 |
| EURJPY | 5,577 | -0.0224 [-0.0302, -0.0143] | -0.0001 | 38.6% | 150m | 48 | 0.014 |
| CHFJPY | 6,017 | -0.0242 [-0.0319, -0.0163] | +0.0058 | 38.8% | 140m | 93 | 0.018 |
| USDCAD | 5,544 | -0.0252 [-0.0332, -0.0168] | -0.0032 | 37% | 155m | 19 | 0.011 |
| GBPJPY | 5,977 | -0.0252 [-0.0322, -0.0175] | +0.0000 | 37.4% | 135m | 48 | 0.018 |
| CADCHF | 6,097 | -0.0277 [-0.0351, -0.0206] | -0.0080 | 37.8% | 140m | 2 | 0.012 * |
| EURAUD | 6,015 | -0.0296 [-0.0362, -0.0224] | -0.0008 | 38% | 150m | 39 | 0.018 |
| EURGBP | 6,857 | -0.0303 [-0.0370, -0.0241] | -0.0002 | 34.8% | 115m | 45 | 0.013 |
| GBPCHF | 6,590 | -0.0322 [-0.0388, -0.0253] | +0.0051 | 33.9% | 120m | 94 | 0.022 |
| EURCAD | 6,382 | -0.0376 [-0.0446, -0.0311] | -0.0032 | 33.9% | 120m | 18 | 0.018 |
| EURCHF | 7,020 | -0.0426 [-0.0494, -0.0356] | -0.0054 | 34.9% | 105m | 5 | 0.015 |
| AUDCHF | 5,839 | -0.0454 [-0.0533, -0.0380] | -0.0037 | 33.4% | 150m | 18 | 0.03 |
| GBPAUD | 5,506 | -0.0482 [-0.0555, -0.0403] | -0.0016 | 32.3% | 165m | 28 | 0.03 |
| AUDCAD | 6,109 | -0.0489 [-0.0565, -0.0418] | -0.0013 | 32.2% | 140m | 33 | 0.028 |
| GBPCAD | 6,509 | -0.0510 [-0.0580, -0.0439] | +0.0072 | 31.2% | 120m | 98 | 0.032 |
| EURNZD | 5,864 | -0.0610 [-0.0684, -0.0532] | -0.0008 | 30.6% | 155m | 42 | 0.038 |
| AUDNZD | 5,729 | -0.0694 [-0.0767, -0.0618] | +0.0014 | 30.8% | 155m | 62 | 0.03 |
| GBPNZD | 6,340 | -0.0708 [-0.0776, -0.0641] | +0.0001 | 28.5% | 130m | 50 | 0.045 |

\* cost not in the table: the asset-class default was used, which is too kind to the thin metals and crosses.

## Bug audit (independent, briefed with the code and data only)

- Bar alignment, lookahead, indexing, types, nulls, costs and signs: PASS. An independent re-implementation reproduced n, gross and net exactly on 40 of 40 markets.
- FAULT, control arm only: the coin-per-touch random band was 0.59 to 0.95 of its proper width (its rides are shorter than the rule's). Fixed by the matched band above; 8 of 40 above the old band became 4 of 40. Added after results were seen; it only demotes.
- FAULT, control arm only: the planted control was counted on net (26 of 40); on gross it is 40 of 40. Fixed.
- Coarseness: 4 to 5% of rides open and close in the same 5-minute bar (two touches in one bar) and pay a full spread for nothing. Dropping them moves GOLD net from -0.0122% to about -0.0119% a ride.
- Found on the way: `scripts/vol-line-payoff/build.mjs:162` charges the round-trip cost table twice, so the net R in vol-line-conditions sections 5 to 7 is one spread too harsh. Gross there is unaffected. Not changed here.
- Not checked: that the daily line widths were fitted on prior days only (upstream of this study).

## What this does and does not say

- It says this rule, on these arrows, has no gross edge to pay the spread with, on any of 40 markets, in either half.
- The one chart it was drawn on (US30, 15 Dec 2026) was a one-way day. On DOW overall the rule made 5,893 rides at -0.0137 net.
- It does not test: return touches, minute-bar fills, a different arrow (for example only leans of 10+ points to ENTER), or a filter on the size reading.
- Reusable parts: none found. The entry, the exit signal and the hold each sit at their own coin-flip benchmark.

Files: `results.json` (every market, both halves, all variants), `scripts/vol-line-ride/run.mjs` (`--selftest` checks the book on a made-up day).

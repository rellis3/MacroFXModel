# gex-balance-mirrors-price: exploratory, not pre-registered

Owner question, 2026-12-29, from an ASND Trading video on SPX 0DTE gamma. Run 2026-12-29, seed 20261229, B = 2000, clustered by date. No verdict word: this is
a look, it has had no bug audit, and it is not banked.

**1. Is the intraday calls-against-puts balance news, or price?** Mostly price. The live balance (each snapshot's own open interest and vols) was compared with
the same day's first book held fixed, so only price and the clock move. Median within-day correlation: SPX 0.994 (14 days, 2-19 Nov, lowest 0.82), ES 0.967
(5 days in December, lowest 0.85). On SPX the open interest did not change within any day: the exchange publishes it once each morning.

**2. Does "act when one side is dominant" pay?** No sign of it. S&P, Nasdaq and Russell captures (80, 72 and 72 days, Aug to Dec 2026), first minute from 09:45
to 15:00 New York that one side was X times the other, move in that side's direction in day sigmas. Placebo: the same prices with other days' books.

| Dominance | Horizon | Events | Went that way | Average move | Against the wrong book |
|---|---|---|---|---|---|
| 2x | 30 min | 199 | 53.3% | +0.014 [-0.025, +0.054] | -0.008 [-0.040, +0.022] |
| 2x | 60 min | 199 | 58.8% | +0.057 [-0.005, +0.116] | +0.022 [-0.030, +0.067] |
| 2x | close | 199 | 52.3% | +0.056 [-0.063, +0.174] | +0.018 [-0.055, +0.089] |
| 4x | 30 min | 151 | 52.3% | +0.014 [-0.025, +0.055] | -0.015 [-0.054, +0.023] |
| 4x | 60 min | 151 | 53.6% | +0.013 [-0.052, +0.076] | -0.031 [-0.088, +0.024] |
| 4x | close | 151 | 52.3% | +0.056 [-0.081, +0.201] | +0.001 [-0.079, +0.092] |

By the time one side was 4x, price had already moved 0.23 sigma that way since the open. No costs are taken off.

Limits: CME futures options, not the far larger Cboe SPX book; one implied vol per expiry; the video's "outgrowing" step is not modelled; three indices on one
date are close to one observation. Options traded during the day are not in it, so nothing here speaks to a tool that uses live volume.

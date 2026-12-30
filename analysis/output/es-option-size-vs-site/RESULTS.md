# es-option-size-vs-site: results

Prereg: `forge/ES_OPTION_SIZE_VS_SITE_PREREG.md` (commit 514a51de7, 2026-12-30). Run 2026-12-30, seed 20261230, B = 5000. 94 test days (of 124), five checkpoints a day.

## Verdict: V1, V2, V3 all UNDERPOWERED

The option price had 12% to 13% less error than the site's own rest-of-day range forecasts, but each interval just crosses zero, so it is not shown.

| Cell | Cut in error | 98.33% CI | MDE | Bar | Without best 3 days | Days closer | Verdict |
|---|---|---|---|---|---|---|---|
| V1 option against cloud | +13.3% | [-0.7, +25.8] | 18.2% | 10% | +6.4% | 56% | UNDERPOWERED |
| V2 option against chosen line | +12.0% | [-1.9, +24.1] | 18.0% | 10% | +5.2% | 53% | UNDERPOWERED |
| V3 cloud + option against cloud | +12.3% | [-1.0, +24.0] | 17.0% | 10% | +6.0% | 56% | UNDERPOWERED |

Only the interval gate failed. Both halves and all five checkpoints favoured the option. Typical miss 32% for the option, 34% to 35% for the site.

## Where the lead comes from (audit)
**Two Fed days (16 Sep, 9 Dec) are 43% to 48% of it.** Without the three Fed days: V1 +8.4%, V2 +7.4%, V3 +7.9%, and the 95% intervals include zero. Without the best eight days it is about zero.

## Controls
Another day's option price scores 32% worse than the cloud, and a noisy copy of the cloud 7% worse (500 runs each).

## Audit (independent, code and data only): clean
The cloud matches the site's own code exactly on 620 of 620 rows; the chosen line matches the live site for 30 Dec. No look-ahead in the cloud. A noisy copy of the cloud, or another day's option price, passes in 0
of 3,000 runs. The words are close calls: other start days or scoring rules tip single cells over the line, but none was registered. The event multiplier for the 38 unarchived days is the median of later days, a small backward leak that touches 8 test days; without it nothing changes.

## Deviations from the prereg
Amendment A1: the Desk Terminal's size of day became the QLIKE line the same day. Described only: option against QLIKE +11.8% [95% +0.3, +22.2]; without Fed days +6.2% [-3.7, +14.5].

## What this changes
No page, bot or rule. The forward record `es-option-size-forward` tests it on new days with the free capture. No data is bought.

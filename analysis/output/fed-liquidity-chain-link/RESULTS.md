# fed-liquidity-chain-link: results

**Exploratory, not pre-registered.** Run 2026-12-24. Pass marks were fixed in the script header and committed (`58a45c097`) before the run. Descriptive, same window only.

## Answer: not added to the chain. 0 of 8 links pass

Net liquidity = Fed balance sheet minus Treasury cash minus reverse repo. Four-week changes, Wednesday to Wednesday, 308 overlapping windows (about 77 independent) from January 2021 to 16 December 2026.

| Liquidity up, so... | Both moved | Textbook way | Chance range, 95th pct | p, corrected for 8 | Same, before 2021 |
|---|---|---|---|---|---|
| S&P 500 up | 47% | 59% | 60% | 0.46 | 50% |
| Nasdaq up | 52% | 61% | 59% | 0.25 | 57% |
| Bitcoin up | 51% | 63% | 58% | 0.14 | 54% |
| Gold up | 42% | 49% | 59% | 1.00 | - |
| Dollar down | 49% | 47% | 60% | 1.00 | 52% |
| Junk spread down (from 2024) | 32% | 46% | 65% | 1.00 | - |
| VIX down | 29% | 62% | 62% | 0.36 | 49% |
| Repo funding down (from Sept 2021) | 12% | 62% | 69% | 0.68 | - |

Trusted links through the same code: junk credit -> S&P 94%, 2-year -> dollar 74%, dollar -> bitcoin 63%.

## How to read it

- Gold, the dollar and junk credit: no sign of it at all, close to a coin toss.
- Nasdaq and bitcoin lean the textbook way (61% and 63%), but not beyond luck once eight markets are tried, and weaker before 2021. The correlation of the four-week changes was about zero or negative before 2021.
- **The screen cannot rule out a weak link.** Dollar -> bitcoin, already on the chain, would also miss the corrected chance mark (0.25), and so would junk credit -> S&P at 0.06 only because its history here is three years. A "no" means "not shown", not "shown absent".
- As a forecast, liquidity was tested before: `net-liquidity-tailwind-spx` / `-nq` (underpowered), `cog-replication/G1_RESULTS.md` (null).

## Audit and correction

The bug audit matched every cell in an independent recompute and found one fault: the first run used WTREGEN (a week average) for Treasury cash. The table uses WDTGAL (the Wednesday level). No pass or fail changed; bitcoin moved from 60% to 63% and Nasdaq from 60% to 61%. `js/netLiquidity.js` and the live readings still take WTREGEN: a separate choice, not changed here.

Files: `scripts/fed-liquidity-chain-link/screen.mjs`, `results.json`. Not banked (exploratory).

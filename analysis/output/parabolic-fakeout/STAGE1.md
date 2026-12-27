# parabolic-fakeout: Stage 1 event count (no outcomes computed)

Prereg: `forge/PARABOLIC_FAKEOUT_PREREG.md`, committed in `24ff76544` (2026-12-27 22:39 London) before `count.py` existed.
Nothing after any breakout was computed: no return, path or failure. Seed 20261227. Data to 2026-08-20.
Files: `stage1.json` (every count), `stage1_episodes.csv` (every episode at k = 4, 6, 8).

## Data

30 markets, all kept. OANDA D (17:00 New York, mid): gold and silver from 2006-03; platinum and palladium from 2005;
copper, WTI, Brent, natural gas, corn, wheat, soybeans and sugar from 2003; 7 FX majors from 2002. Yahoo cash indices:
S&P 500 from 1950, Nikkei from 1965, FTSE from 1984, Nasdaq 100 from 1985, Hang Seng from 1986, Russell 2000 and DAX
from 1987, Dow and ASX 200 from 1992. Yahoo crypto: BTC from 2014-09, ETH from 2017-11.
No rows were dropped for high = low or bad prices; per-market detail is in `stage1.json`.

Not in the data: gold 1980 (no daily OHLC source before 2006 here; Stooq blocks scripts and FRED is close-only),
Bitcoin 2013 (Yahoo starts 2014-09), and MSTR, Tesla and SanDisk (single stocks, outside the 30 markets).

**Roll check.** The commodity CFDs have 0 to 3 flagged gap sessions each across 20+ years, with no day-of-month
clustering, so no futures roll is spliced into these prices. At k = 6, 6 of 153 episodes touch a flagged gap: Brent
March 2026 and two BTC weeks in the parabolic week, and NDX 2019, RUT 1997 and HSI 2018 on the crack day. These look like
real moves rather than data faults. Dropping all 6 would remove at most 6 events.

## Counts

| | k = 4 | **k = 6 (primary)** | k = 8 |
|---|---|---|---|
| Parabolic episodes | 738 | **153** | 29 |
| Cracked | 541 | **100** | 17 |
| Events (later breakout) | 540 | **100** | 17 |
| Independent event clusters | 182 | **67** | 15 |
| Ordinary-breakout controls (clusters) | 892 (526) | **1,840 (801)** | 2,113 (825) |
| Events with 20 or more matched controls | 265 | **84** | 16 |
| MDE, all events (80% power) | 12.0 pts | **17.8 pts** | 36.5 pts |
| MDE in each half | 17.6 / 16.3 | **24.4 / 26.1** | 53 / 50 |
| Mirror events (clusters) | 209 (105) | **17 (16)** | 0 |

Almost every cracked episode reaches a 20-day breakout within 250 sessions (100 of 100 at k = 6), so the event is
nearly certain to occur. The question is entirely how it resolves.

**k = 6 events by decade:** 1970s 1, 1980s 8, 1990s 20, 2000s 16, 2010s 31, 2020s 24.
**By market:** HSI 13, NDX 11, RUT 11, N225 11, SPX 7, DAX 7, BTC 6, FTSE 5, ASX 200 5, ETH 5, silver 3, gold 2,
platinum 2, Brent 2, USDJPY 2, Dow 2, and 1 each for palladium, copper, WTI, corn, sugar and USDCAD.

**His named examples inside the data at k = 6:** silver 2026 and oil 2026 (both WTI and Brent) are events. Gold 2026 is
not: its largest stretch was 5.8x, just under 6x, so it counts only at k = 4.

## Two things the counts show

1. **The equity indices supply 72 of the 100 k = 6 events, and they collapse into few clusters.** The study treats all
   indices as one related group, as the brief asked. Cash indices also reach 6x more easily: their daily range leaves
   out the overnight gap. A typical weekly move is 1.4 to 1.5 times the average daily range on the Nikkei and Hang Seng,
   against about 1.0 on gold, silver and oil. 2.5% of Nikkei weeks pass 6x, against 0.2% of gold weeks. The threshold
   therefore means a different thing on cash indices than on 24-hour markets.
2. **Power.** 67 independent clusters give a minimum detectable difference of 17.8 points at k = 6. A 15-point
   difference needs about 88 clusters. The both-halves requirement needs about 25 points in each half. The mirror control
   has 16 clusters, which is too few to work as a control.

## Recommendation: stop

At the primary threshold a 15-point difference in failure rate cannot be detected at 80% power (MDE 17.8 points), and
each half could only show about 25 points. By the rule set before counting, this study should stop here as
UNDERPOWERED, with no outcome computed.

Ways to get more power, all decided before any outcome and all the owner's call:
- Make k = 4 the primary: MDE 12.0 points pooled, but 16 to 18 points in each half, so the both-halves test stays weak.
- Add single stocks, where most of his examples come from. That gives a larger universe, but it brings survivorship and
  corporate-action issues.

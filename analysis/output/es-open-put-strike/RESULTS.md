# es-open-put-strike: EXPLORATORY, not pre-registered, not audited

Question (owner, 2027-01-01, from an ASND Trading video on 31 Dec 2026): can our data show the same analysis, and does it say what the rest of the day will do?
Seed 20270101. Scripts: `scripts/es-open-put-strike/` (`look.py` the 124 days, `dec31.py` the replay, `fit.py` the growth check).

## 31 December on our own data
- SPX 7,250 is about ES 7,300 (the future sits 50 to 60 points higher). Our 15-minute capture had ES 7,300 as the biggest put strike at 07:04 London:
  7,361 contracts open, against 4,256 at 7,400 and 2,710 at 7,350. It was still the biggest at 14:35.
- The one-minute capture holds only the 17 strikes nearest the price (about 40 points each side), so 7,300 entered it only at about 10:40 New York.

## The strike "growing" as price falls
One fixed contract count per strike and one implied vol (12.4%) reproduce the video's eight figures to within about 17%, most within 10%
(three fitted numbers on eight points, so a consistency check, not proof). Gamma rises as price nears a strike and as expiry nears. New contracts are not needed to explain it.

## 124 days (29 Jun to 23 Dec 2026), checked at 10:30, 11:30, 12:30, 13:30, 14:30 New York
Strike = most traded volume x gamma so far. Benchmark = the same distance at the same time on the other days. 95% intervals resample whole days.

| Biggest put strike, below price | Seen | Same distance, other days | Difference |
|---|---|---|---|
| Reached before the close (440 times, 121 days) | 47.0% | 48.3% | -1.3 pts [-7.9, +5.6] |
| Closed near it (within 0.25 of the implied move) | 14.8% | 16.4% | -1.6 pts [-6.4, +3.2] |
| Closed beyond it once reached (207 times, 92 days) | 58.9% | 53.3% | +5.6 pts [-5.5, +15.7] |

Biggest call strike above: reached +0.8 pts [-5.4, +7.0]; closed near -3.2 [-7.1, +0.9].

Direction from there to the close (all times: fell 50.0%): puts at least 2x calls, fell 49.2% [30.5, 65.2], 35 days; already down more than half the implied move, fell 46.7% [34.9, 58.1], 62 days;
already up as much, fell 51.8% [41.3, 61.7], 69 days. Rank correlation of the move so far with the rest of the day: -0.04 to +0.10 across the five times.

## What this does not cover
- It starts at 10:30 and ranks strikes by traded volume. The video ranks them at the open, which looks like open interest. We hold opening open interest for only about a dozen days.
- The intervals are wide enough to hide an edge of roughly 5 points either way. This is not a null and is not banked.

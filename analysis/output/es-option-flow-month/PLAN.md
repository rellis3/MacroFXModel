# es-option-flow-month: exploratory, rules fixed before any result (2026-12-29)

Question (owner): does TRADED S&P option flow say anything the price-only gamma balance did not (`gex-balance-mirrors-price`)? It decides one thing: is a year
of this data ($36.59) worth buying. It cannot validate an edge.

Data: Databento ES options trades, 27 Nov to 24 Dec 2026 (2.51M). Price: OANDA SPX500 M1 mid, moved to the future's level with each day's put-call parity.
Left out: strategy (multi-leg) rows, trades with no side, half days (27 Nov, 24 Dec), and any day with no same-day expiry. All counted.

**Flow.** Options expiring that day. Each trade = side (+1 buyer-led, -1 seller-led) x size x delta (from the trade's own implied vol). `lean` = signed total /
total size, over 30 minutes, -1 to +1. Positive = buying calls or selling puts.
**Windows.** Ending 10:00 to 15:00 New York, every 30 minutes, never overlapping: 11 a day. Outcome = move from ONE MINUTE after the window, over the next 30
and 60 minutes, in units of that day's forecast sigma.
**Main read.** The fifth of windows with the largest |lean|: average move in the lean's direction.
**Benchmark.** The same prices with other days' flow at the same time of day (2,000 shuffles of whole days, seed 20261229).

**"Worth buying the year"** needs ALL of: (1) the main read at 30 or 60 minutes beats 95% of the shuffles; (2) it is above zero in both halves of the month;
(3) the slope of the next move on lean stays positive after removing the window's own price move. **Anything less = "nothing visible"**, said with the smallest
effect this month could have seen.

Described, no weight: whether the calls-against-puts balance built from today's traded volume tracks price; the video's 2x and 4x rule on it; all expiries
together; and a sanity check that lean moves WITH price inside its own window (if not, the side flag or the sign is wrong and nothing here can be read).

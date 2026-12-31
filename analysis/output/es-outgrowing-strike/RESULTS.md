# es-outgrowing-strike: exploratory, not pre-registered, unaudited

2026-12-31. Source: ASND Trading video on 30 Dec 2026 ("7350 was outgrowing put support ... puts double calls ... price got there an hour later").
Question: is a strike beyond the biggest one, whose gamma is growing faster, reached more often than any price the same distance away?

**30 Dec on our own free ES capture (volume x gamma, 34 contracts near price):** puts first reached double calls at 10:31 New York, against 10:30 in the video,
and stayed there until about 15:40. Biggest put strike: 7450 and 7425, then 7400 (11:20), then 7375 (14:00). ES strikes sit about 60 points above SPX.

**124 days, 29 Jun to 23 Dec 2026, five checkpoints a day.** Reached = touched before the close on minute closes. Usual = same time and same distance (in implied moves), other days.

| Slice | Events / days | Reached | Usual | Difference, 95% whole-day interval |
|---|---|---|---|---|
| Either side | 785 / 124 | 41.7% | 40.9% | +0.7 pts [-3.0, +4.4] |
| Puts, below price | 376 / 120 | 42.3% | 41.8% | +0.5 [-7.1, +7.4] |
| Calls, above price | 409 / 122 | 41.1% | 40.2% | +0.9 [-5.6, +7.4] |
| Puts below, puts at least 2x calls (the video) | 56 / 32 | 57.1% | 43.2% | +13.9 [-0.5, +26.0] |
| Calls above, calls at least 2x puts (mirror) | 113 / 56 | 49.6% | 47.0% | +2.6 [-9.3, +13.5] |

- The video's slice against the 15 times with the most similar earlier fall: 57.1% v 49.4%, +7.7 [-5.5, +19.9]. Price was already down since the open in 98% of them.
- At those same times a distance borrowed from other events is also reached +7.0 more than usual, so about half of the +13.9 is the time, not the strike.
- First and second half of the days: +2.1 and +21.0. After any 2x-puts reading (65, 35 days) price closed lower 49% of the time, against 50% otherwise.
- About three strikes at a time meet the "outgrowing" description (4.8 in the video's slice).
- "Turned within 3 points of the level": the high or the low is within 3 points of a multiple of 25 on 43.5% of days; three such days in a row, 9% of the time.

Best of six slices, on days already used by other studies; "outgrowing" is our reading of the video, whose exact rule is not published. No verdict is banked.
Files: `scripts/es-outgrowing-strike/`.

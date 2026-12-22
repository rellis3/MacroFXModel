# expiry-cut-pin — results

Prereg: `forge/EXPIRY_CUT_PIN_PREREG.md` (committed before the run). Run 2026-12-22, seed 20261223, B = 4000. Branch `main`. Ledger id: `expiry-cut-pin`.

## Verdict: NULL

Over 1,180 market-expiries on about 215 dates, price did not move toward the biggest expiring strike in the two hours before the option expired, and did not finish near it more
often than near the same distance on the other side. C1's null is thin: its upper end is 0.047 against a bar of 0.05.

## Scored cells

| Cell | n | Estimate | 95% CI | Bar | hist / own | Day before | Verdict |
|---|---|---|---|---|---|---|---|
| C1 move toward the strike, day-moves | 1,180 | +0.010 | [-0.027, +0.047] | 0.05 | +0.037 / -0.010 | -0.004 | NULL |
| C2 ends within 0.1 day-move, strike minus mirror | 1,180 | +0.7 points | [-1.5, +2.8] | 5 points | +1.8 / -0.1 | -1.9 | NULL |

## Controls

Planted 0.10 day-move drift recovered as 0.100; a random side gives 0.000. The day before expiry does not differ (C1 +0.014 [-0.032, +0.060]). Limit: FX and index options now expire daily, so in our own sample the
"day before" is usually an expiry day too.

## Deviations from the prereg

A1 (post-hoc): own-capture strike offsets around rolls and index expiry dates corrected (C1 was +0.005 [-0.032, +0.042], C2 +0.5 points [-1.6, +2.6]).

## Descriptive (as-registered run, not part of the verdict)

- Bigger strikes do not pull more: C1 +0.012 for the larger half by share, -0.002 for the smaller.
- Gold leans AWAY from the strike (-0.071, standard error 0.032, n 90); one of ten markets, not a finding.
- 67% of monthly FX expiries fall on a first Friday, with US payrolls inside the window. Leaving first Fridays out gives C1 -0.001.
- Nothing builds at 90, 60 or 30 minutes, or reverses in the hour after.
- The earlier gold hint (`oi-gold-magnet-m4`, +5.67 points on 54 cases at the session close) does not reappear at the true expiry time.

## What this changes

No page should describe an expiring strike as a pin or a magnet. Reopen only for SPX or single stocks, where the published evidence is.

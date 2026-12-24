## Controls and audit

- **Coin-toss paths** (Q1 to Q3): column "Control". **Shifted levels** (Q4, Q5): 40 random shifts of 0.15 to 0.5σ.
- **Planted effects are found**: Q1 in prereg section 5; in Q4 a 10% / 30% plant reads 1.10 / 1.32 (daily clusters); in Q5 a 10% / 30% plant reads +1.6 to +1.8 / +4.8 to +6.0pp (4 markets).
- **Bug audit** (2026-12-24, `bug-audit` agent): sessions, σ, levels (198 sets rebuilt from raw bars, 0 differ) and about 3,540 real pullbacks
  matched independent versions; no lookahead; the 16 verdicts stand. It found one biased control and one departure from the prereg, both dealt with in Amendment A1.
- **The fairer cluster control** (Amendment A1, `cluster_null.json`): real levels, real history to midnight, coin-toss minutes after it, 8 draws. No level
  can matter there, yet the turn ratio still reads 1.008 for the daily clusters and 1.025 for the 15-minute ones. So the 15-minute clusters' 1.024 is entirely
  structure (the levels bunch near the open and shifting spreads them out), and about a third of the daily clusters' 1.021 is.

## Deviations from the prereg

Amendment A1 (post-hoc, demotes only). Also counted and dropped: 989 pullbacks at 0.5σ that passed both ends in one minute, about 0.4% of level
touches unresolved at 22:00, and Q3 rows in the volatility warm-up (1,018 to 2,009 per market at 0.5σ).
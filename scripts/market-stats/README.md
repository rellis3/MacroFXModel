# market-stats: session statistics book

Register row `market-stats` (EXPLORATORY, owner 2026-12-12). A descriptive "market stats report" in the style of the
statistical-trader transcript the owner shared: what are the odds of the key intraday events, per instrument, and which of
those odds are just geometry. **Exploratory, not pre-registered.** Nothing here is a trading result.

## Run (laptop: the M1 cache is not in cloud sessions)

```
# below-normal priority (CLAUDE.md): cmd
start "" /belownormal /b python scripts/market-stats/build_sessions.py nq spx500 gold
python scripts/market-stats/compute_stats.py
# then everything (6 indices, gold, 28 FX): --all
```

Outputs in `analysis/output/market-stats/`: `sessions_<inst>.parquet` (the session table, one row per instrument x anchor x day),
`RESULTS.md`, `results.json`, `stats.csv`, `build_audit.json` (sessions kept / dropped as short).

## Definitions

| Anchor | Instruments | Session (local) | Initial balance | Overnight window |
|---|---|---|---|---|
| `rth` | nq, spx500, us30, us2000 | 09:30-16:00 New York | first 60 min | 18:00 NY prior evening -> 09:30 |
| `xetra` | de30 | 09:00-17:30 Berlin | first 60 min | 00:00 -> 09:00 Berlin |
| `lse` | uk100 | 08:00-16:30 London | first 60 min | 00:00 -> 08:00 London (cache has no Asia bars) |
| `ldn` | gold, FX | 08:00-16:30 London | first 60 min | Asia, 00:00 -> 08:00 London |
| `ny` | gold, FX | 08:30-16:00 New York | first 60 min | 19:00 NY prior evening (= 00:00 London in GMT) -> 08:30 |

- Prior day / prior IB = the previous session of the same anchor.
- Touch = a bar whose range spans the level, or consecutive closes either side. After a gap above the prior-day high,
  "touched" means price came back to it.
- sigma = 60-day close-to-close sd of NY-close daily bars; ADR = 20-day median NY-close range; both as of the prior bar.
- Lockbox: sessions after 2026-08-21 are excluded. Sessions with < 60% of expected minutes are dropped and counted.
- Seed 20261212, 20 shuffles per session, 1,000 bootstrap draws over days.

## Labels (fixed before any real data)

Every odds row is compared with `rw`: the same days' M1 bars in shuffled order. That keeps each day's bar sizes and the fixed
levels, and destroys ordering, so it answers "would a random walk with today's volatility do this anyway?".

- **STRUCTURAL**: |hit - rw| <= 3pp. True, useful for targets, but not an edge.
- **INFORMATIVE**: gap > 5pp, bootstrap CI excludes 0, same sign and > 2pp in both halves, and passes BH q = 0.10 across all rows.
- **WEAK**: anything else.

The Asia/overnight -> session range question: `log(range) ~ log(sigma) + log(overnight range)`; the coefficient on the
overnight range (bootstrap CI) says whether it adds anything beyond sigma.

## Control run (synthetic random walk, 2026-12-12)

On a pure random walk the real odds match `rw` everywhere (e.g. IB high or low broken 100% real vs 99.8% rw: the "98%" stat is
geometry). Across three seeds (198 rows), 1 row was labelled INFORMATIVE by chance and the bootstrap p-values ran slightly small
(about 3 rows per run at p < 0.01 where ~0.7 are expected). So an INFORMATIVE row is a lead, to be confirmed on the
post-2026-08-21 holdout before anyone uses it. The Asia -> session coefficient was +0.00 [-0.09, +0.11] on the control, as it should be.

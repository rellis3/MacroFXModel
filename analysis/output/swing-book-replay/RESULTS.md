# swing-book-replay — exploratory, not pre-registered (2026-12-06)

Wiring check of `js/core/swingBook.js` (the multi-asset midnight swing bias), replayed night by night with
`scripts/swing-book-replay/replay.mjs` on downloaded history: Yahoo midnight / 23:00 futures opens, FRED cut at D−2,
2y issuer files dated before D, no swing-bias slow layer (not held historically), no costs (about 0.03σ a trade).
Not a new test: 2010-19 overlaps the confirm samples of the rules it uses.

| Calls | 2010-19 trades | σ / trade | 2023-26 trades | σ / trade |
|---|---|---|---|---|
| FX, 2y-gap shock (HIGH) | 2,671 | +0.12 | 810 | +0.07 |
| Metals, dollar rule (HIGH/MEDIUM) | 167 | +0.32 | 43 | +0.27 |
| Energy, 3-month rates rule (HIGH/MEDIUM) | 334 | +0.71 | 62 | −0.07 |
| Indices (LOW, small votes only) | 71 | −0.34 | 41 | −0.46 |

- The engine fires its validated rules as often as the studies did, and its book earns where they earned.
- **Index LOW calls lost in both periods** (index momentum and real-yield small votes). Not retuned after seeing this:
  shown on the page as watch-only, flagged to the owner.
- Stops (2.5σ) closed about 10% of trades.

Files: `results_2010_2019.json`, `results_2023_2026.json`.

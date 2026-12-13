# swing-book-replay — exploratory, not pre-registered (2026-12-06)

> **2026-12-13 fault:** FX bars here had high = low = open, so FX stops were understated. Corrected numbers: `analysis/output/swing-book-net-bench/RESULTS.md` A2.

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

## v2 (2026-12-06): more inputs, grouped risk, indices watch-only

Same replay, same prices, engine `core-swingbook-2` (`v2_results_*.json`). Still exploratory: nothing was fitted to these numbers,
and the new inputs are small votes picked on priors. COT, data surprises and the calendar have no history here, so they are absent from the replay.

σ per trade before costs (n):

| Calls | v1 2010–19 | v2 2010–19 | v1 2023–26 | v2 2023–26 |
|---|---|---|---|---|
| FX HIGH | +0.12 (2,671) | +0.13 (2,320) | +0.07 (810) | +0.03 (660) |
| FX MEDIUM (new: small votes now disagree with the shock) | – | +0.11 (308) | – | +0.26 (127) |
| FX LOW (new) | – | +0.09 (152) | – | +0.43 (58) |
| Metals HIGH / MEDIUM | +0.24 / +0.49 | +0.58 / +0.16 | −0.43 / +1.35 | −0.98 / +1.25 |
| Metals LOW | +0.32 (117) | +0.39 (225) | +0.12 (53) | +0.14 (81) |
| Energy HIGH / MEDIUM | +0.64 / +0.78 | +0.63 / +0.75 | −0.21 / +0.08 | −0.07 / +0.44 |
| Energy LOW | −0.01 (85) | +0.03 (167) | −0.03 (47) | −0.46 (55) |
| Indices (watch-only in v2) | −0.34 (71) | +0.06 (716) | −0.46 (41) | +0.10 (417) |

- FX shock calls (HIGH + MEDIUM together) earn the same as before: the new small votes only re-label some HIGH as MEDIUM.
- The new index inputs (VIX term structure, VXN, US 2y, dollar, VIX) turned the index calls from losing to about flat-positive. Exploratory:
  they stay watch-only until a pre-registered test.
- Energy LOW calls lost in 2023–26 (−0.46σ, n 55). Watch this in the forward record.

Book in % of equity (same trades; each trade = risk × move / stop; indices excluded):

| Sizing | 2010–19 total / yr / max drawdown / return÷DD | 2023–26 total / yr / max DD / return÷DD |
|---|---|---|
| v1: flat 0.5% × size per call | +125% / +12.1% / −22.6% / 5.6 | +11.4% / +3.1% / −12.9% / 0.9 |
| v2: correlated calls share 1%, book cap 3% | +91% / +8.9% / −19.5% / 4.7 | +13.8% / +3.7% / −11.3% / 1.2 |

Grouping cut the drawdown in both periods. It gave up return in 2010–19 and added return in 2023–26. That is mixed, not a proven gain,
but the book no longer stacks one dollar bet eleven times.

The index improvement did not hold on unseen years: the registered test `swing-book-index-inputs` (2005-09) scored −0.12σ a trade, n 230,
UNDERPOWERED with a wrong-sign lean. Indices stay watch-only.

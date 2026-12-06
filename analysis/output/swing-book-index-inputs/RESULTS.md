# Swing Book index inputs, held-out 2005-09: UNDERPOWERED (wrong-sign lean)

Prereg: `forge/SWING_BOOK_INDEX_INPUTS_PREREG.md` (registered before scoring). Engine `core-swingbook-2`, unchanged.
Run: `TRADES=... node scripts/swing-book-replay/replay.mjs <data> 2005-01-03 2009-12-31`, then `node analysis/output/swing-book-index-inputs/score.mjs`.

| | n | σ per trade |
|---|---|---|
| All (US500, NAS100, US30) | 230 | **−0.124** [−0.366, +0.169] |
| US500 | 66 | −0.22 |
| NAS100 | 99 | +0.04 |
| US30 | 65 | −0.28 |
| US2000 | 0 | no futures history before 2017 |

Verdict: **UNDERPOWERED** (n 230 < 300). The lean is the wrong sign. The +0.06/+0.10σ the v2 replay showed on 2010-19 and 2023-26 did not carry
over to years it had not seen.

What changes: nothing in the engine. Indices stay watch-only (tracked in the forward record, no risk), as v2 already set.
Outside the primary: JP225 +0.57 (n 50), not in the prereg.

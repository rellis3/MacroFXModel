# swing-noise-stop — results

Prereg: `forge/SWING_NOISE_STOP_PREREG.md` (committed in `8bcc30a6`, 2026-12-11). Run 2026-12-11 on the laptop, seed 20261211, B = 2000.
Branch `claude/friendly-cerf-eyei7a`. Ledger id: `swing-noise-stop`.

## Verdict: UNDERPOWERED (no noise threshold found; the 2.5σ stop stays)

The swing book's own validated calls (6,770 trades, 2005 to 2026-08-21), each run on its unstopped tested hold. For every class,
look-back (10/21/42/63 sessions) and stop level (0.5 to 4σ_L), the continuation (what holding on from the stop fill went on
to add) never had its 95% CI below 0. **No noise threshold, so no candidate stop reached the confirm test.** The prereg labels
that NULL. Banked UNDERPOWERED because the intervals can't rule out the +0.02σ a trade the gate asked for: the best case for
any stop at or inside 2.5σ, f(k) × (−CI low), is +0.046 (FX), +0.43 (metals), +0.18 (energy). **Every point estimate leans
the other way**: after an adverse move, holding on paid.

## Scored cells (fit 2010-19; continuation in σ_L, 95% block-bootstrap CI)

| Class | Fit / confirm trades | Continuation at 1σ (L21) | at 2σ (L21) | Threshold at any L | Best-case gain ≤ 2.5σ (upper CI) | Verdict |
|---|---|---|---|---|---|---|
| FX 2y-gap shock, hold 3 | 2,628 / 3,366 | +0.09 [−0.03, +0.21] | +0.07 [−0.12, +0.27] | none | +0.046 | UNDERPOWERED |
| Metals dollar 20d, hold 20 | 139 / 158 | +0.22 [−0.11, +0.71] | +0.12 [−0.08, +0.50] | none | +0.43 | UNDERPOWERED |
| Energy 3m US 2y, hold 20 | 252 / 227 | +0.97 [+0.46, +1.80] | +0.83 [+0.50, +1.44] | none | +0.18 | UNDERPOWERED |

Full tables per look-back and level: `results.json` (`classes.<cls>.lookbacks.<L>.table`). The 2.5σ benchmark on fit, net of
0.03 cost: FX +0.063, metals +0.28, energy +0.78σ a trade.

## Controls and audit

- **Placebo** (same entries, random side): no threshold for FX or metals at any look-back. Energy found one at L21, k = 4.0
  only, outside the ≤ 2.5σ range a stop could use. Noted, not acted on.
- **Alignment:** the OANDA London-midnight close on D matches the Yahoo midnight open on D+1 (median 1.7 to 3.5 bp, EURUSD /
  USDJPY / GBPAUD). Lookahead: σ_L uses bars before the entry session only; entries come from the point-in-time replay.
  Indexing: `noise.test.mjs` (fills, gaps, a random walk shows no threshold, a planted break is found). No NaN rows dropped
  (notes empty). Costs: in every outcome.

## Deviations from the prereg

- OANDA's London-midnight daily candles include a short Sunday-evening bar. `fetch_fx_hl.mjs` folds it into Monday, so the
  3-session FX hold counts trading sessions, as the Yahoo bars do. This was fixed before the run, after the first fetch
  showed about 7,100 rows instead of about 5,850. The live server already drops weekend bars.
- `scripts/midnight-daily-bias-backfill/fetch.mjs` never ran on Windows (its "run directly" check never matched). Fixed with
  `pathToFileURL`, with no change to the data. Banked UNDERPOWERED instead of the prereg's NULL label (see the verdict above).

## Descriptive (not part of the verdict)

- **Energy: holding on after an adverse move paid strongly on 2010-19** (+0.4 to +1.1σ_L at every level to 2.5σ, CIs above 0).
  The 2.5σ stop may itself be cutting energy winners. Untested here: the prereg kept 2.5σ as the ceiling. Fit years only,
  and the 2023-26 replay had energy HIGH at −0.07σ, so this is a question, not a lead.
- FX continuation is about +0.05 to +0.12 up to 2σ, with no sign of a breaking point. Metals: too few trades to say.

## What this changes

Nothing in the engine. `NOISE_STOP` in `js/core/swingBook.js` stays empty, and 2.5 × 20-day σ stays the stop and the ceiling.
What would reopen it: a forward record of a few years, or a registered test of a wider stop or no stop for energy (it would
need held-out energy markets or years other than 2010-19).

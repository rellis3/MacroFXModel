# swing-book-net-bench: pre-registration (2026-12-11)

Owner 2026-12-11 ("so this bias swing trades system is rubbish?" then "Yes" to this brief). The `swing-book-replay` numbers are before costs and
have no benchmark. This study asks: **after costs, does each asset class of the Swing Book beat holding the same asset long over the same dates,
and beat the same trades with a coin-flip side?**

## Fixed before running

- **Trades:** `scripts/swing-book-replay/replay.mjs`, engine `core-swingbook-3` as on this branch (2.5σ stop, thesis exit shadow, so trades are
  the tested hold or the stop). Same data (`C:\tmp\swing-book-data`), same windows: 2010-01-04..2019-12-31 and 2023-01-02..2026-08-21.
  Nothing in the engine changes.
- **Classes:** FX, metals, energy (book classes), indices (watch-only, shown, not judged).
- **Cost:** 0.03σ a trade (round trip, entry σ units) for every class; 0.06σ shown as a sensitivity.
- **Net:** trade pnlSigma − cost.
- **Benchmark 1, long hold:** same asset, entry = trade entry price, exit = the bar close on the trade's exit date, long, no stop, minus the same cost,
  in the same entry σ. Per trade difference d = net(trade) − net(long). For FX, "long" is the quoted pair direction (EURUSD long, USDJPY long):
  shown, but FX drift is small by construction.
- **Benchmark 2, random side:** each trade's side replaced by a fair coin, applied to the same unstopped long-hold move, minus cost; 2000 draws,
  seed 20261211. p = share of draws whose class mean ≥ the actual class net mean.
- **CIs:** 20-session block bootstrap on entry date, B 2000, seed 20261211 (helpers from `scripts/swing-noise-stop/noise.mjs`).
- **Headline window: 2023-26.** 2010-19 overlaps the confirm samples of the rules the book uses: reported, not used for the verdict.

## Verdict per class (2023-26, cost 0.03σ)

- **HOLDS (VALIDATED as a book):** net mean CI low > 0 AND d (vs long) CI low > 0 AND random-side p < 0.05.
- **NULL:** net mean CI high < +0.05σ (cannot reach a useful edge) or d CI high < 0.
- **UNDERPOWERED:** anything else.
- Pass bar of "useful" = +0.05σ net a trade, set here before looking.

No engine change follows from this alone; any change is a plain owner yes.

## Amendments

### A1 — 2026-12-12 — POST-RESULTS cost sensitivity (owner "Yeah" to step 2)

The banked run charged spreads only (0.03σ). This adds the CFD financing markup that every held CFD pays: 1.09 pp a year on notional
(measured in `overnight-hold-fx`), charged per calendar day held (entry midnight to the exit bar's closing midnight), in entry σ, on the
trade and on the long-hold benchmark alike. The rate-gap part of financing (a credit or a debit by side) is not modelled: this is the
always-paid floor. Same trades, same scorer (`FIN=0.0109`), output `results_financing.json`. Verdict words unchanged; no new trial.

### A2 — 2026-12-13 — FAULT FIX (found by the multiverse-engine session, `forge/RIVER_STOPS_PREREG.md`)

`scripts/swing-book-replay/load.mjs` built FX bars from midnight opens with high = low = open, so intraday FX stop touches were never
seen (2023-26 FX stops 5% in the replay vs 15% on M1). The live book uses real OANDA daily highs and lows. Fix: `FXHL=1` replaces each FX
pair's bars with the OANDA London-midnight daily mid bars already fetched for `swing-noise-stop` (`<dataDir>/fxhl`). Both windows re-run,
scored with spread + financing (A1). Same scorer, same verdict words. The A2 numbers supersede the banked FX numbers; metals and energy
also move a little because their dollar inputs read FX closes.

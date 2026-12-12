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

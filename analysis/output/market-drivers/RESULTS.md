# market-drivers: results

Prereg: `forge/MARKET_DRIVERS_PREREG.md` (registered 2026-12-26 on `research/market-drivers`, before any real candidate was scored). Run 2026-12-26, seed 20261226, B = 2000, 200 fakes.

## Verdict: UNDERPOWERED

Six cells UNDERPOWERED, one NULL (USD/CHF). No market changes drivers. Oil for USD/CAD and copper for AUD/USD come closest; the VIX does not help either haven, and real yields do not help the Nasdaq.

## Scored cells

Gain = points of daily movement explained on sessions the fit had not seen, with the market's own driver added to the generic three. Benchmark: the generic three. Bar +2.0.

| Market | Added driver | Windows | Explained, three → four | Gain [95% CI] | MDE | Holm p | Fakes, 95th percentile | First / second half | Held-out markets pooled | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|
| USD/CAD | WTI oil | 110 | 45.5% → 49.2% | +3.8 [+1.2, +6.3] | 4.6 | 0.028 | -0.4 | +6.3 / +0.7 | +1.5 | holm:yes, bar:yes, fakes:yes, halves:yes, held:yes | UNDERPOWERED |
| AUD/USD | copper | 110 | 59.8% → 64.9% | +5.1 [+1.2, +9.0] | 7.0 | 0.059 | -0.1 | +6.4 / +3.7 | +4.0 | holm:NO, bar:yes, fakes:yes, halves:yes, held:yes | UNDERPOWERED |
| NZD/USD | copper | 110 | 59.1% → 60.4% | +1.3 [-0.7, +3.2] | 3.6 | 0.557 | -0.3 | +2.2 / +0.2 | +0.3 | holm:NO, bar:NO, fakes:yes, halves:yes, held:yes | UNDERPOWERED |
| Gold | US 10-year real yield | 241 | 21.3% → 23.0% | +1.7 [-1.1, +4.5] | 5.1 | 0.557 | -0.6 | -0.6 / +3.8 | +1.5 | holm:NO, bar:NO, fakes:yes, halves:NO, held:yes | UNDERPOWERED |
| NQ | US 10-year real yield | 277 | 10.2% → 9.3% | -0.9 [-2.3, +0.4] | 2.5 | 0.557 | -0.9 | -1.6 / -0.4 | -0.4 | holm:NO, bar:NO, fakes:NO, halves:NO, held:NO | UNDERPOWERED |
| USD/JPY | VIX | 260 | 34.3% → 32.9% | -1.4 [-2.7, -0.1] | 2.4 | 0.176 | -0.6 | -2.1 / -0.8 | -2.4 | holm:NO, bar:NO, fakes:NO, halves:NO, held:NO | UNDERPOWERED |
| USD/CHF | VIX | 255 | 42.9% → 42.4% | -0.5 [-1.2, +0.2] | 1.2 | 0.557 | -0.4 | -1.2 / -0.1 | +0.0 | holm:NO, bar:NO, fakes:NO, halves:NO, held:yes | NULL |

- **USD/CAD** passed all five registered gates and is demoted by amendment A1: its interval reaches below the bar. The gain is +6.5 in 2017 to 2021 and +0.4 from 2022, so adding oil today would change little.
- **AUD/USD** missed on the Holm gate alone (0.059). Positive in all ten years, on every held-out Australian pair, and +3.6 from 2022. One window (from February 2020) carries most of the uncertainty.
- **Gold**: real yields help in 2017 to 2021 (+6.7) and little elsewhere. Replacing the 2-year with the real yield gains +2.8 (descriptive, never a pass).
- **USD/JPY**: the interval is below zero; UNDERPOWERED only because its MDE, 2.4, is above the 2.0 bar.

## Independent audit

Two small faults, no verdict word changes. All seven gains matched on a separate scoring loop; three were rebuilt from raw files without this code (+3.9, +5.1, +1.5). Shifting a candidate by one or two days turns every positive gain negative, so the link is same-day. Noise and time-shifted candidates never passed; a planted 5-point driver was found 95 to 100% of the time, 65% in USD/CAD.

- Fault, not fixed because `snr-state` is banked on the same code: when one country publishes no yield, the other's change that day is lost from the gap (77 to 370 rows a pair). Corrected, USD/CAD is +3.9 rather than +3.8 and no other cell moves by more than 0.1. The live engine follows the same convention.
- Fault, fixed: the run script's description claimed a planted control that lives in `power.py`.
- Fragility: over the 21 possible starting days USD/CAD would have met the registered marks in 19, AUD/USD in 10. AUD/USD would pass with extreme days trimmed or March to June 2020 removed. Those are after the fact and cannot upgrade it.

## Deviations from the prereg

Amendment A1. Banked under two ids (`market-drivers`, `market-drivers-usdchf`), one per verdict word, not seven.

## What this changes

- `state-horizon` keeps the same three drivers for every market. Its "noise" still means "not explained by these three".
- The left-over move is built on those three, as arithmetic.
- Open: copper for the Australian dollar on new sessions. 110 windows cannot settle it; it needs a forward record or older copper prices.

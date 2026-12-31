# macro-lean-backtest: results

Prereg: `forge/MACRO_LEAN_BACKTEST_PREREG.md` (committed in `80be1bc58`, 2026-12-30). Run 2026-12-31, seed 20261230, B = 2000.
Branch main. Ledger ids: `macro-lean-backtest-sameday`, `macro-lean-backtest-5d`.

## Verdict: NULL (both cells)

Taking the side the site's macro bias leans at 08:00 London on seven dollar pairs lost money after costs, held for the day or for five sessions. The 95% interval of both cells sits below zero, so its top is well under the registered +0.05 bar. Every registered money gate failed: interval, alpha and halves in both cells, and the placebo gate too.

## Scored cells (after the audit's corrections; unit = a usual move over the holding time)

| Cell | Mornings | Net | 95% CI | MDE | Bar | Verdict |
|---|---|---|---|---|---|---|
| Same day (08:00 to 21:00) | 2,067 | -0.079 | -0.101 to -0.055 | 0.033 | +0.05 | NULL |
| Five sessions | 2,074 | -0.060 | -0.099 to -0.022 | 0.055 | +0.05 | NULL |

Hit rate 45.5% and 47.7% after costs. First run, before corrections: -0.082 and -0.059, the same verdicts (`results_as_run.json`).

## Why it lost: no direction, then the cost

At mid prices with no costs the lean made +0.014 same day and +0.005 over five sessions. The audit's intervals on the first run's mid figures (+0.011 and +0.007) both include zero. The opposite side lost as well (-0.105 and -0.075). The honest fill (worst quote in the entry and exit minute) costs two to three times the quoted spread; at the opening quotes the net is -0.027 [-0.051, -0.004] and -0.030 [-0.069, +0.008], still short of the bar.

## Controls

- Planted lean (the sign of the outcome): +0.60 and +0.76, so the script can see an edge.
- Lean shifted 250 sessions: does not pass, as required. It has little force: any side without information loses the cost.
- Random-side books: 95th percentile -0.077 and -0.050; the lean did not beat it in either cell.

## Parts, listed before the run (described, no verdict)

| | Same day | Five sessions |
|---|---|---|
| Rates alone | -0.088 | -0.030 |
| Data alone | -0.078 | -0.070 |
| Mood alone | -0.107 | -0.101 |
| Oil and copper alone | -0.051 | -0.071 |
| Clear leans only | -0.090 | -0.057 |
| First half / second half | -0.087 / -0.070 | -0.097 / -0.024 |

No part, no pair and neither half made money. No part is a reusable candidate. A clear lean did no better than a slight one the same day.

## Bug audit and deviations

An independent audit rebuilt all 28,968 pair-outcomes from raw bars. It found faults that are now corrected (prereg, amendment of 2026-12-31): the calendar's UTC times read as London, European, Canadian and Australian yields used before they were published, same-minute releases picked by file order, and a dropped count that always said 0 (47 leaning pair-mornings had no same-day exit). None changes a gate or a verdict.

## Limits

- The calendar holds dollar, euro and sterling releases only, so the data vote on the other pairs is the dollar's alone.
- No rates vote on NZDUSD and USDCHF. The live rule fills those from rate futures.
- On 139 mornings the 21:00 exit met the New York rollover, when spreads are widest.
- Gold, indices and oil were not tested, nor whether the lean helps a person understand the market.
- Not checked: old yield values against the official sources, and later revisions of VIX, credit and calendar values.

## What this changes

The card keeps the lean as an explanation and names this result. It is not a trade side. The forward record (`macro-bias-forward`) continues.

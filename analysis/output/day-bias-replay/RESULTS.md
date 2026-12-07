# day-bias-replay: the 1-day bias engine replayed (exploratory, not pre-registered)

Owner 2026-12-07: a 1-day bias engine with a direction for every market. Script: `scripts/day-bias-replay/` (build_daily.py, replay.py; every rule fixed before the first run, stated in replay.py). Live engine: `js/core/dayBias.js` with `js/core/dayBiasWeights.json` from this run; live-vs-replay parity on 2026-12-02: max score difference 0.009 over 34 markets.

Data: London-midnight daily bars from the research M1 cache (OANDA mid), 34 markets (28 FX less NZDCHF, 6 indices, gold), 2016-01 to 2026-12-03. FRED DGS2, VIXCLS, T10YIE, DFII10 (latest vintage; HY OAS left out: FRED serves only 3 years).
Fit 2016-2021 (weights = correlation with the next-day move, half own market, half class pool). Scored 2022-01-03 to 2026-12-02. Cost 0.03 sigma a round trip. 10-day block bootstrap.

## Result

Thin. Out of sample the call is right about half the time; the strong bucket is the best at 50.3%; the fit years read 51.8% in sample, so most of the fitted edge did not carry forward. Gross is about zero, net of cost negative.

| Group | Calls | Hit | Gross sigma | Net sigma [95%] |
|---|---|---|---|---|
| All | 43509 | 49.7% | -0.0038 | -0.0338 [-0.0552, -0.0127] |
| weak | 18605 | 49.2% | -0.0151 | -0.0451 [-0.0594, -0.0237] |
| medium | 13033 | 49.9% | 0.0066 | -0.0234 [-0.0624, -0.0048] |
| strong | 11871 | 50.3% | 0.0027 | -0.0273 [-0.0431, 0.0386] |
| FX | 34635 | 49.5% | -0.0067 | -0.0367 [-0.0586, -0.0155] |
| IDX | 7604 | 50.7% | 0.0081 | -0.0219 [-0.0704, 0.027] |
| METAL | 1270 | 50.2% | 0.0049 | -0.0251 [-0.0894, 0.0386] |
| 2022 | 8821 | 49.4% | -0.0113 | -0.0413 [-0.0955, 0.0079] |
| 2023 | 8817 | 49.4% | -0.0104 | -0.0404 [-0.0829, -0.0037] |
| 2024 | 8874 | 49.1% | -0.0131 | -0.0431 [-0.086, 0.0011] |
| 2025 | 8850 | 49.8% | -0.0064 | -0.0364 [-0.0802, 0.0075] |
| 2026 | 8147 | 50.9% | 0.0246 | -0.0054 [-0.05, 0.0407] |
| placebo (random side) | 43509 | 49.9% | -0.0008 | -0.0308 [-0.0421, -0.0203] |

In sample (fit years): hit 51.7%, gross 0.0491 sigma.

## Weight (graded)

Faint. Indices and gold read 50.7% and 50.2%; FX 49.5%. 2026 is the best year (50.9%, gross +0.025). Shown live with these replay rates as its probability, graded every day from the stamped midnight price, so the forward record builds about 40 calls a day.

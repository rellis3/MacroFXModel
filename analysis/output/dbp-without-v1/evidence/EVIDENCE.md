# Evidence pack: dbp-without-v1

Unit: R per call (net). Useful bar: +0.05. 22518 scored rows, 3755 independent clusters, 13 instruments, 2010-01-04 → 2026-10-16. Prereg verdict: **NULL**.

## Diagnosis: UNDERPOWERED: the test cannot reliably see an effect of the useful size, so 'no effect' is not shown

| Check | Result |
|---|---|
| ci excludes zero | False |
| ci excludes bar | True |
| beats placebo 97 5 | False |
| pipeline finds planted bar | False |
| same sign both halves | False |
| share instruments same sign | 31% |
| survives top1pct removed | True |
| survives costs | None |

**Headline:** -0.01165 [-0.04565, +0.02519]. Shuffled-signal 95% band [-0.03412, +0.02881]; the real estimate sits at the 22th percentile of the shuffles.

## Positive control (a known effect planted in the real data)

| Planted | Detected | Mean recovered |
|---|---|---|
| 0.5× bar (+0.025) | 0% | +0.01335 |
| 1.0× bar (+0.05) | 75% | +0.03835 |
| 2.0× bar (+0.1) | 100% | +0.08835 |

**Lookahead canary:** with tomorrow deliberately leaked in, the estimate becomes +0.9197 (clean -0.01165). A test that cannot see a leak this large would be broken.

## By instrument

| inst | n | estimate | 95% CI |
|---|---|---|---|
| AUDUSD | 1762 | -0.06493 | [-0.1467, +0.01609] |
| EURJPY | 2389 | -0.08821 | [-0.1705, +0.001052] |
| EURUSD | 1468 | -0.03009 | [-0.1222, +0.07474] |
| GBPJPY | 1961 | +0.03571 | [-0.04984, +0.1167] |
| GBPUSD | 1289 | -0.09793 | [-0.206, +0.02656] |
| GOLD | 1757 | +0.02545 | [-0.05773, +0.1157] |
| NQ | 1836 | +0.01081 | [-0.08489, +0.1037] |
| NZDUSD | 1742 | — | [—, —] |
| SPX500 | 1810 | +0.065 | [-0.04365, +0.1618] |
| US30 | 1786 | +0.01803 | [-0.08253, +0.1172] |
| USDCAD | 1280 | +0.02593 | [-0.0676, +0.1317] |
| USDCHF | 1697 | +0.2239 | [+0.02873, +0.4395] |
| USDJPY | 1741 | +0.008509 | [-0.06372, +0.08453] |

## By year

| year | n | estimate | 95% CI |
|---|---|---|---|
| 2010 | 1132 | -0.02544 | [-0.1814, +0.1596] |
| 2011 | 1077 | -0.1354 | [-0.3086, +0.02204] |
| 2012 | 1149 | -0.2538 | [-0.4893, -0.04795] |
| 2013 | 1193 | -0.0512 | [-0.1899, +0.07569] |
| 2014 | 1109 | -0.03425 | [-0.2186, +0.1741] |
| 2015 | 1249 | +0.007667 | [-0.1339, +0.1575] |
| 2016 | 1210 | +0.05721 | [-0.07467, +0.1755] |
| 2017 | 1259 | -0.04768 | [-0.1757, +0.06566] |
| 2018 | 1410 | +0.03911 | [-0.06535, +0.1882] |
| 2019 | 1618 | +0.08757 | [-0.04675, +0.2286] |
| 2020 | 1592 | -0.1449 | [-0.263, -0.009839] |
| 2021 | 1845 | -0.01543 | [-0.156, +0.1278] |
| 2022 | 1487 | +0.1514 | [+0.04626, +0.2736] |
| 2023 | 1399 | +0.1114 | [+0.0008142, +0.2552] |
| 2024 | 1465 | +0.0108 | [-0.1164, +0.1471] |
| 2025 | 1344 | -0.02591 | [-0.17, +0.1534] |
| 2026 | 980 | -0.05089 | [-0.2212, +0.09607] |

## By half

| half | n | estimate | 95% CI |
|---|---|---|---|
| H1 | 11268 | -0.03817 | [-0.08522, +0.01532] |
| H2 | 11250 | +0.01574 | [-0.03586, +0.06041] |

Without the largest 1% of rows: -0.009532.

## Signal buckets

| bucket | n | mean outcome | 95% CI |
|---|---|---|---|
| -1.0 | 2882 | -0.0081 | [-0.03096, +0.01476] |
| 0.0 | 12150 | -0.02553 | [-0.03695, -0.0141] |
| 1.0 | 7486 | -0.01975 | [-0.03434, -0.005161] |

Charts: placebo.png, buckets.png, breakdown.png, plants.png. Spot-check rows: sample_rows.csv.

## Notes

rows = arm B (structure only) called rows; signal = V1 relation (+1 agree, -1 disagree, 0 none); estimate = net R agree - disagree

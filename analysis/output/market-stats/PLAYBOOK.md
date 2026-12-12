# Market stats playbook (prereg A3): results

Built 2026-12-03; 34 markets; seed 20261212; 1-minute vol-clock null, 2 shuffles per day. Descriptive (verdict stays CONTEXT). Page: `market-stats.html` (Live and Playbook tabs).

## Trade templates: 1460 cells, 9 edge candidates, 1247 reliably negative

Edge candidate = honest-fill net R with a 95% day-block CI above 0, both halves above 0, BH q <= 0.10 within the market. These are inputs for a new prereg with a forward test, not results.

| Market | Day | Template | n | Win | Loss | Net R | CI | 1st half | 2nd half | Last 250 | Optimistic R | Random walk R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NQ | U | RTH_PD|BREAK_t1_s0.5 | 1321 | 12% | 34% | +0.064 | +0.011 to +0.111 | +0.015 | +0.110 | +0.168 | +0.069 | +0.002 |
| NQ | U | RTH_PD|BREAK_t1_s1 | 1321 | 13% | 10% | +0.043 | +0.011 to +0.071 | +0.013 | +0.070 | +0.098 | +0.042 | -0.010 |
| US2000 | U | RTH_PD|BREAK_t0.5_s0.25 | 1461 | 28% | 53% | +0.071 | +0.004 to +0.132 | +0.058 | +0.085 | +0.008 | +0.090 | +0.008 |
| US2000 | U | RTH_PD|BREAK_t0.5_s0.5 | 1461 | 36% | 30% | +0.046 | +0.004 to +0.082 | +0.030 | +0.063 | -0.001 | +0.046 | +0.014 |
| DE30 | L | CASH_PD|BREAK_t0.5_s0.25 | 1361 | 30% | 53% | +0.107 | +0.032 to +0.169 | +0.079 | +0.135 | +0.135 | +0.124 | -0.003 |
| DE30 | L | CASH_PD|BREAK_t0.5_s0.5 | 1361 | 37% | 29% | +0.069 | +0.022 to +0.108 | +0.072 | +0.067 | +0.023 | +0.069 | +0.007 |
| DE30 | L | PD|BREAK_t0.5_s0.5 | 1990 | 37% | 32% | +0.042 | +0.000 to +0.080 | +0.018 | +0.062 | +0.093 | +0.041 | +0.014 |
| UK100 | L | PD|FADE_other_s1 | 2057 | 13% | 10% | +0.026 | +0.005 to +0.056 | +0.017 | +0.035 | -0.010 | +0.026 | +0.038 |
| EURJPY | L | PD|BREAK_t1_s1 | 2213 | 15% | 11% | +0.025 | +0.005 to +0.049 | +0.034 | +0.016 | +0.025 | +0.025 | -0.010 |

## The 'overnight high taken, low ~2%' claim, US indices (Globex = 18:00-09:30 NY)

| Market | Reading | n | Real | Random walk | Last 250 |
|---|---|---|---|---|---|
| NQ | ONH_first_held_30m_then_other|in | 794 | 11.7% | 9.3% | 4.7% |
| NQ | ONH_first_open_on_that_half_then_other|in | 1129 | 26.9% | 19.8% | 20.9% |
| NQ | ONH_first_then_other|in | 1412 | 26.4% | 20.0% | 17.9% |
| NQ | ONH_taken_in_15m_then_other|in | 835 | 31.4% | 23.3% | 20.6% |
| NQ | ONH_taken_in_30m_then_other|in | 1005 | 31.0% | 23.3% | 21.0% |
| NQ | ONH_taken_in_IB_then_other|in | 1174 | 30.2% | 22.7% | 22.1% |
| NQ | ONL_first_held_30m_then_other|in | 540 | 9.1% | 11.8% | 1.8% |
| NQ | ONL_first_open_on_that_half_then_other|in | 856 | 27.5% | 24.0% | 21.0% |
| NQ | ONL_first_then_other|in | 1179 | 27.1% | 23.4% | 20.2% |
| NQ | ONL_taken_in_15m_then_other|in | 680 | 32.1% | 26.9% | 24.6% |
| NQ | ONL_taken_in_30m_then_other|in | 837 | 30.8% | 27.8% | 24.7% |
| NQ | ONL_taken_in_IB_then_other|in | 993 | 30.5% | 26.8% | 24.2% |
| SPX500 | ONH_first_held_30m_then_other|in | 853 | 13.8% | 8.8% | 8.8% |
| SPX500 | ONH_first_open_on_that_half_then_other|in | 1087 | 24.2% | 17.5% | 23.1% |
| SPX500 | ONH_first_then_other|in | 1330 | 22.9% | 17.1% | 19.7% |
| SPX500 | ONH_taken_in_15m_then_other|in | 669 | 28.2% | 21.0% | 25.0% |
| SPX500 | ONH_taken_in_30m_then_other|in | 840 | 28.1% | 20.2% | 27.9% |
| SPX500 | ONH_taken_in_IB_then_other|in | 1015 | 27.4% | 20.7% | 26.3% |
| SPX500 | ONL_first_held_30m_then_other|in | 617 | 10.9% | 11.1% | 3.4% |
| SPX500 | ONL_first_open_on_that_half_then_other|in | 800 | 23.8% | 22.7% | 12.8% |
| SPX500 | ONL_first_then_other|in | 1118 | 23.8% | 21.4% | 16.4% |
| SPX500 | ONL_taken_in_15m_then_other|in | 500 | 27.4% | 28.8% | 21.1% |
| SPX500 | ONL_taken_in_30m_then_other|in | 663 | 27.8% | 27.0% | 23.3% |
| SPX500 | ONL_taken_in_IB_then_other|in | 846 | 27.9% | 25.8% | 20.2% |
| US2000 | ONH_first_held_30m_then_other|in | 638 | 15.2% | 10.7% | 10.2% |
| US2000 | ONH_first_open_on_that_half_then_other|in | 1086 | 31.8% | 22.7% | 23.3% |
| US2000 | ONH_first_then_other|in | 1367 | 32.7% | 21.8% | 21.1% |
| US2000 | ONH_taken_in_15m_then_other|in | 914 | 37.5% | 27.2% | 29.2% |
| US2000 | ONH_taken_in_30m_then_other|in | 1067 | 36.8% | 26.2% | 26.4% |
| US2000 | ONH_taken_in_IB_then_other|in | 1216 | 35.4% | 24.9% | 23.7% |
| US2000 | ONL_first_held_30m_then_other|in | 530 | 10.0% | 10.6% | 7.1% |
| US2000 | ONL_first_open_on_that_half_then_other|in | 876 | 31.9% | 26.2% | 29.1% |
| US2000 | ONL_first_then_other|in | 1219 | 30.9% | 25.1% | 27.5% |
| US2000 | ONL_taken_in_15m_then_other|in | 785 | 36.3% | 30.1% | 33.3% |
| US2000 | ONL_taken_in_30m_then_other|in | 921 | 35.6% | 29.6% | 33.3% |
| US2000 | ONL_taken_in_IB_then_other|in | 1073 | 34.0% | 28.4% | 32.0% |
| US30 | ONH_first_held_30m_then_other|in | 798 | 11.5% | 7.7% | 8.1% |
| US30 | ONH_first_open_on_that_half_then_other|in | 1105 | 25.9% | 18.1% | 30.5% |
| US30 | ONH_first_then_other|in | 1391 | 25.6% | 17.7% | 30.6% |
| US30 | ONH_taken_in_15m_then_other|in | 858 | 30.4% | 21.9% | 41.8% |
| US30 | ONH_taken_in_30m_then_other|in | 1002 | 29.5% | 21.2% | 38.5% |
| US30 | ONH_taken_in_IB_then_other|in | 1139 | 29.2% | 21.2% | 35.6% |
| US30 | ONL_first_held_30m_then_other|in | 606 | 10.4% | 10.1% | 7.7% |
| US30 | ONL_first_open_on_that_half_then_other|in | 874 | 22.7% | 21.4% | 20.8% |
| US30 | ONL_first_then_other|in | 1171 | 22.5% | 21.0% | 21.9% |
| US30 | ONL_taken_in_15m_then_other|in | 657 | 28.6% | 26.2% | 28.8% |
| US30 | ONL_taken_in_30m_then_other|in | 796 | 27.0% | 25.9% | 27.6% |
| US30 | ONL_taken_in_IB_then_other|in | 947 | 25.6% | 24.8% | 25.0% |

## Rates that moved 10+ points in the last 250 sessions (48 rows)

| Market | Day | Statistic | All | Last 250 |
|---|---|---|---|---|
| GOLD | L | ASIA|other_after_first_low|in | 47.4% | 27.9% |
| GOLD | L | ASIA|touch_both|all | 44.7% | 25.6% |
| GOLD | L | ASIA|touch_both|in | 44.6% | 25.6% |
| GOLD | L | ASIA|other_after_first|in | 45.1% | 26.5% |
| GOLD | L | ASIA|other_after_first_high|in | 43.0% | 25.0% |
| GOLD | L | ASIA|mid_after_first|in | 69.1% | 52.9% |
| EURAUD | L | ASIA|other_after_first_low|in | 34.4% | 18.5% |
| US30 | U | RTH_IB|beyond_0.5W_after_first|in | 54.3% | 39.3% |
| CHFJPY | L | ASIA|other_after_first_low|in | 44.4% | 30.3% |
| GBPNZD | L | ASIA|other_after_first_high|in | 38.9% | 24.8% |
| NQ | L | ASIA|other_after_first_low|in | 65.4% | 51.3% |
| GOLD | L | ASIA|beyond_1W_after_first|in | 50.6% | 36.8% |
| US30 | U | RTH_OR15|beyond_1W_after_first|in | 54.2% | 40.6% |
| GBPNZD | L | ASIA|beyond_1W_after_first|in | 41.7% | 28.6% |
| US30 | U | RTH_OR15|other_after_first_low|in | 55.0% | 42.1% |
| NZDCAD | L | ASIA|other_after_first_low|in | 38.5% | 25.8% |
| GBPAUD | L | ASIA|other_after_first_low|in | 39.8% | 27.2% |
| GBPNZD | L | ASIA|other_after_first|in | 40.4% | 27.8% |
| USDCHF | L | ASIA|other_after_first_high|in | 61.4% | 48.9% |
| GBPNZD | L | ASIA|touch_both|all | 39.6% | 27.2% |
| GBPNZD | L | ASIA|touch_both|in | 39.6% | 27.2% |
| GOLD | L | ASIA|beyond_0.5W_after_first|in | 72.5% | 60.3% |
| GOLD | L | ASIA|touch_high|in | 73.8% | 61.6% |
| GOLD | L | ASIA|touch_high|all | 73.8% | 61.6% |
| AUDJPY | L | NY_IB|other_after_first_high|in | 49.2% | 37.1% |
| US30 | U | RTH_IB|other_after_first_low|in | 27.1% | 15.0% |
| EURGBP | L | LON_IB|other_after_first_high|in | 58.3% | 70.0% |
| US2000 | U | CLAIM|ONH_first_then_other|in | 32.7% | 21.1% |
| US2000 | U | GLOBEX|other_after_first_high|in | 32.7% | 21.1% |
| GBPAUD | L | LON_IB|other_after_first_high|in | 57.9% | 69.4% |
| NQ | L | ASIA|beyond_1W_after_first|in | 63.7% | 52.2% |
| USDCHF | L | NY_IB|other_after_first_low|in | 44.1% | 55.3% |
| NZDJPY | L | ASIA|other_after_first_low|in | 27.7% | 16.5% |
| NQ | L | ASIA|touch_both|all | 62.5% | 51.6% |
| GBPNZD | L | ASIA|other_after_first_low|in | 41.6% | 30.8% |
| NZDCAD | L | ASIA|mid_after_first|in | 63.4% | 52.6% |
| US30 | U | RTH_IB|beyond_1W_after_first|in | 27.0% | 16.2% |
| NQ | L | ASIA|touch_both|in | 62.5% | 51.8% |
| AUDNZD | L | NY_IB|other_after_first_high|in | 50.3% | 39.7% |
| NQ | L | ASIA|other_after_first|in | 62.7% | 52.2% |

## US event days (CPI / NFP / FOMC) vs other days, 10+ points apart, 60+ event days (388 rows)

| Market | Day | Statistic | Event days | n | Other days |
|---|---|---|---|---|---|
| GOLD | L | ASIA|other_after_first_low|in | 70.6% | 143 | 44.6% |
| AUDUSD | L | ASIA|other_after_first_low|in | 55.3% | 152 | 31.1% |
| NZDUSD | L | ASIA|other_after_first_low|in | 55.0% | 160 | 33.2% |
| USDJPY | L | ASIA|other_after_first_high|in | 53.4% | 178 | 31.6% |
| NZDUSD | L | NY_IB|other_after_first_high|in | 28.1% | 160 | 49.0% |
| GBPAUD | L | NY_IB|other_after_first_low|in | 27.7% | 177 | 47.9% |
| AUDUSD | L | LON_IB|other_after_first_low|in | 75.5% | 151 | 56.0% |
| NZDJPY | L | LON_IB|other_after_first_high|in | 73.1% | 171 | 53.7% |
| SPX500 | U | RTH_PD|mid_after_first|in | 52.4% | 145 | 33.1% |
| GOLD | L | ASIA|touch_both|in | 61.7% | 334 | 42.4% |
| EURUSD | L | LON_IB|other_after_first_low|in | 72.4% | 170 | 53.1% |
| GOLD | L | ASIA|touch_both|all | 61.6% | 336 | 42.4% |
| EURJPY | L | LON_IB|other_after_first_high|in | 70.7% | 188 | 51.5% |
| GOLD | L | ASIA|other_after_first|in | 61.9% | 331 | 42.8% |
| USDJPY | L | ASIA|touch_both|all | 49.9% | 341 | 31.0% |
| USDJPY | L | ASIA|touch_both|in | 49.9% | 341 | 31.1% |
| GBPCAD | L | NY_IB|other_after_first_low|in | 26.9% | 149 | 45.6% |
| EURUSD | L | ASIA|other_after_first_low|in | 75.0% | 164 | 56.4% |
| NZDUSD | L | ASIA|beyond_1W_after_first|in | 53.9% | 334 | 35.4% |
| SPX500 | U | RTH_PD|other_after_first_high|in | 29.1% | 86 | 10.8% |
| EURAUD | L | NY_IB|other_after_first_low|in | 28.8% | 163 | 47.0% |
| USDCAD | L | ASIA|other_after_first_high|in | 74.2% | 186 | 56.0% |
| USDJPY | L | ASIA|other_after_first|in | 50.0% | 336 | 31.9% |
| GOLD | L | LON_IB|other_after_first_low|in | 80.5% | 154 | 62.6% |
| GBPAUD | L | NY_IB|touch_both|all | 28.4% | 341 | 46.3% |
| GBPAUD | L | NY_IB|touch_both|in | 28.5% | 340 | 46.4% |
| NQ | U | CLAIM|ONL_taken_in_15m_then_other|in | 47.9% | 73 | 30.1% |
| DE30 | L | CASH_IB|other_after_first_low|in | 51.2% | 160 | 33.7% |
| AUDUSD | L | LON_IB|beyond_1W_after_first|in | 76.6% | 325 | 59.1% |
| AUDUSD | L | ASIA|beyond_1W_after_first|in | 51.6% | 333 | 34.4% |
| AUDJPY | L | LON_IB|other_after_first_low|in | 72.0% | 157 | 54.9% |
| AUDUSD | L | NY_IB|other_after_first_high|in | 29.7% | 165 | 46.7% |
| GBPAUD | L | NY_IB|other_after_first|in | 29.6% | 328 | 46.6% |
| AUDUSD | L | NY_IB|beyond_0.5W_after_first|in | 54.4% | 320 | 71.0% |
| SPX500 | U | CLAIM|ONL_taken_in_30m_then_other|in | 42.5% | 73 | 25.9% |
| AUDCAD | L | NY_IB|other_after_first_high|in | 32.5% | 166 | 49.0% |
| AUDUSD | L | NY_IB|mid_after_first|in | 55.0% | 320 | 71.4% |
| GBPCAD | L | NY_IB|touch_both|all | 29.0% | 341 | 45.4% |
| USDJPY | L | LON_IB|other_after_first_high|in | 70.4% | 179 | 54.1% |
| GOLD | L | LON_IB|touch_both|in | 79.8% | 336 | 63.5% |

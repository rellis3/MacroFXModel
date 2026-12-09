# Gold line system: trade examples per year

Not a test. One target, one stop and one time exit per year, picked at random (seed 20261209) from the
`line-edge-gold-vs-eur` Q trades (our lines, tick fills, costs on). Times are London. Grey: 1-minute GC bars.
Blue: session VWAP (00:00 London reset). Dotted orange: the poke arm minute. Green: target. Red: stop.

- 2021 target: 2021-01-22 long Close- P90, fill 13:00, exit 15:00, +2.64R net
- 2021 stop: 2021-09-16 long Close- P90, fill 13:00, exit 13:26, -1.08R net
- 2021 time exit (22:00): 2021-03-17 short Close+ P75, fill 18:58, exit 20:59, +0.98R net

![2021](GOLD_2021.png)

- 2022 target: 2022-03-29 long HL proj. low P75, fill 13:36, exit 15:01, +2.20R net
- 2022 stop: 2022-11-01 short Close+ P75, fill 07:03, exit 07:11, -1.21R net
- 2022 time exit (22:00): 2022-06-13 long HL proj. low P90, fill 14:50, exit 21:59, -0.49R net

![2022](GOLD_2022.png)

- 2023 target: 2023-10-11 short Close+ P75, fill 14:06, exit 14:34, +2.66R net
- 2023 stop: 2023-03-10 short HL proj. high P90, fill 14:58, exit 15:24, -1.13R net
- 2023 time exit (22:00): 2023-11-09 short Close+ P75, fill 18:26, exit 21:59, +3.85R net

![2023](GOLD_2023.png)

- 2024 target: 2024-04-19 short HL proj. high P75, fill 02:46, exit 03:40, +6.95R net
- 2024 stop: 2024-04-12 short Close+ P75, fill 14:48, exit 14:52, -1.17R net
- 2024 time exit (22:00): 2024-01-17 long HL proj. low P75, fill 18:21, exit 21:59, +0.93R net

![2024](GOLD_2024.png)

- 2025 target: 2025-07-07 long Close- P75, fill 08:50, exit 09:24, +0.65R net
- 2025 stop: 2025-04-03 long HL proj. low P75, fill 11:27, exit 11:58, -1.12R net
- 2025 time exit (22:00): 2025-10-16 short HL proj. high P75, fill 21:55, exit 21:59, +0.04R net

![2025](GOLD_2025.png)

- 2026 target: 2026-09-04 long HL proj. low P75, fill 14:00, exit 14:48, +11.55R net
- 2026 stop: 2026-07-23 long Close- P75, fill 13:46, exit 14:05, -1.02R net
- 2026 time exit (22:00): 2026-09-10 long HL proj. low P75, fill 20:05, exit 21:59, -0.23R net

![2026](GOLD_2026.png)

## Outcome mix by year (all trades)

|   date |   n |    net |   target |   stop |   time |
|-------:|----:|-------:|---------:|-------:|-------:|
|   2021 | 181 |  0.347 |   14.917 | 69.613 | 15.47  |
|   2022 | 165 | -0.388 |    9.091 | 73.333 | 17.576 |
|   2023 | 200 |  0.175 |   15.5   | 67     | 17.5   |
|   2024 | 246 | -0.049 |   14.228 | 70.325 | 15.447 |
|   2025 | 226 |  0.185 |   17.699 | 66.814 | 15.487 |
|   2026 | 218 |  0.025 |   17.431 | 71.101 | 11.468 |

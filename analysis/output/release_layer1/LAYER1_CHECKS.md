# Release Reaction, Layer 1: data checks

Releases built: 261 (NFP 32, GBJOBS 29, AUJOBS 29, CAJOBS 29, CPI 26, ECB 21, BOJ 21, BOE 21, FOMC 20, REFUNDING 11, NZJOBS 10, UKFISCAL 5, RETAIL 3, PCE 3, GDP 1); skipped for no leg data: 0.

## Clock check: which minute holds the largest 1-minute move of the clock market (SOFR leg for US releases), relative to the stamped release time (0 = the release minute)

| family | era | events | at 0 | within +-1 min | elsewhere | median offset of the elsewhere ones |
|---|---|---|---|---|---|---|
| AUJOBS | US summer time | 20 | 16 | 17 | 3 | 6.0 |
| AUJOBS | US winter time | 9 | 8 | 8 | 0 | - |
| BOE | US summer time | 14 | 8 | 10 | 4 | 2.5 |
| BOE | US winter time | 7 | 7 | 7 | 0 | - |
| BOJ | US summer time | 17 | 17 | 17 | 0 | - |
| BOJ | US winter time | 4 | 4 | 4 | 0 | - |
| CAJOBS | US summer time | 18 | 13 | 16 | 2 | -5.5 |
| CAJOBS | US winter time | 11 | 6 | 7 | 3 | 3.0 |
| CPI | US summer time | 19 | 15 | 16 | 3 | 2.0 |
| CPI | US winter time | 7 | 5 | 5 | 2 | -1.5 |
| ECB | US summer time | 16 | 5 | 10 | 5 | -4.0 |
| ECB | US winter time | 5 | 2 | 3 | 2 | 2.0 |
| FOMC | US summer time | 15 | 11 | 12 | 3 | 4.0 |
| FOMC | US winter time | 5 | 4 | 5 | 0 | - |
| GBJOBS | US summer time | 20 | 8 | 10 | 10 | 2.5 |
| GBJOBS | US winter time | 9 | 6 | 8 | 1 | 5.0 |
| GDP | US summer time | 1 | 0 | 0 | 0 | - |
| NFP | US summer time | 20 | 18 | 19 | 1 | 5.0 |
| NFP | US winter time | 12 | 8 | 8 | 4 | -5.5 |
| NZJOBS | US summer time | 5 | 3 | 3 | 2 | 5.0 |
| NZJOBS | US winter time | 5 | 1 | 1 | 3 | 4.0 |
| PCE | US summer time | 2 | 1 | 1 | 0 | - |
| PCE | US winter time | 1 | 0 | 0 | 0 | - |
| REFUNDING | US summer time | 7 | 0 | 0 | 0 | - |
| REFUNDING | US winter time | 4 | 1 | 1 | 0 | - |
| RETAIL | US summer time | 2 | 1 | 1 | 0 | - |
| RETAIL | US winter time | 1 | 0 | 0 | 0 | - |
| UKFISCAL | US summer time | 3 | 1 | 1 | 2 | 8.5 |
| UKFISCAL | US winter time | 2 | 0 | 0 | 2 | 6.0 |

For the US releases the clock market is the SOFR leg; for the others it is the home market (ECB: Euribor leg, BoE and UK fiscal: gilt, BoJ: USD/JPY, refunding: 10y note). The BoJ minute is itself taken from USD/JPY, so its row is 0 by construction.

BoJ minute found from USD/JPY vs the vendor's to-the-minute stamp (2024-25): 2024-06-14 found 03:23 vendor 02:23, 2024-09-20 found 02:53 vendor 01:52, 2024-12-19 found 02:52 vendor 02:52, 2025-03-19 found 02:30 vendor 02:25


Releases whose largest clock-market move is more than a minute from the stamped time: 2024-04-16T06:00:00Z|GBJOBS (+2), 2024-04-18T01:30:00Z|AUJOBS (+2), 2024-05-01T18:00:00Z|FOMC (+2), 2024-05-14T06:00:00Z|GBJOBS (+2), 2024-05-16T01:30:00Z|AUJOBS (+6), 2024-07-18T06:00:00Z|GBJOBS (-10), 2024-08-01T11:00:00Z|BOE (+3), 2024-08-14T12:30:00Z|CPI (+2), 2024-09-12T12:15:00Z|ECB (+3), 2024-10-10T12:30:00Z|CPI (+2), 2024-10-15T06:00:00Z|GBJOBS (+3), 2024-10-17T12:15:00Z|ECB (-8), 2024-12-06T13:30:00Z|CAJOBS (+2), 2024-12-11T13:30:00Z|CPI (+3), 2024-12-12T13:15:00Z|ECB (+2), 2025-02-04T21:45:00Z|NZJOBS (+4), 2025-02-07T13:30:00Z|NFP (-6), 2025-02-07T13:30:00Z|CAJOBS (+3), 2025-03-07T13:30:00Z|NFP (+3), 2025-03-20T07:00:00Z|GBJOBS (-8), 2025-03-26T12:30:00Z|UKFISCAL (+8), 2025-04-04T12:30:00Z|NFP (+5), 2025-04-04T12:30:00Z|CAJOBS (-4), 2025-05-07T18:00:00Z|FOMC (+4), 2025-05-08T11:00:00Z|BOE (+2), 2025-07-24T12:15:00Z|ECB (-4), 2025-08-05T22:45:00Z|NZJOBS (+3), 2025-10-14T06:00:00Z|GBJOBS (+3), 2025-10-30T13:15:00Z|ECB (-10), 2025-11-04T21:45:00Z|NZJOBS (+9), 2025-11-07T13:30:00Z|NFP (-10), 2025-11-26T11:40:00Z|UKFISCAL (+10), 2025-12-18T13:15:00Z|ECB (+2), 2026-01-09T13:30:00Z|CAJOBS (+5), 2026-01-20T07:00:00Z|GBJOBS (+5), 2026-02-03T21:45:00Z|NZJOBS (+2), 2026-03-03T12:30:00Z|UKFISCAL (+2), 2026-03-11T12:30:00Z|CPI (+4), 2026-04-10T12:30:00Z|CAJOBS (-7), 2026-04-16T01:30:00Z|AUJOBS (+9), 2026-04-21T06:00:00Z|GBJOBS (+3), 2026-04-29T18:00:00Z|FOMC (+8), 2026-05-05T22:45:00Z|NZJOBS (+7), 2026-06-11T12:15:00Z|ECB (+7), 2026-06-18T11:00:00Z|BOE (+9), 2026-07-21T06:00:00Z|GBJOBS (+5), 2026-07-30T11:00:00Z|BOE (+2), 2026-08-18T06:00:00Z|GBJOBS (+3), 2026-09-15T06:00:00Z|GBJOBS (+2), 2026-10-28T12:30:00Z|UKFISCAL (+9), 2026-11-06T13:30:00Z|NFP (-5), 2026-11-10T13:30:00Z|CPI (-6)

## Coverage by asset (releases with a path / 1-minute path / 15-minute CFD path / none)

| asset | with a path | 1-minute | 15-minute | none |
|---|---|---|---|---|
| SOFR Sep26 leg (bp) | 260 | 260 | 0 | 1 |
| Euribor Mar27 leg (bp) | 235 | 235 | 0 | 26 |
| SOFR - Euribor line (bp) | 235 | 235 | 0 | 26 |
| US 2y note future (%) | 244 | 69 | 175 | 17 |
| US 10y note future (%) | 235 | 31 | 204 | 26 |
| Dollar index future (%) | 33 | 33 | 0 | 228 |
| Nasdaq (%) | 261 | 261 | 0 | 0 |
| EUR/USD (%) | 261 | 261 | 0 | 0 |
| GBP/USD (%) | 261 | 261 | 0 | 0 |
| USD/JPY (%) | 261 | 261 | 0 | 0 |
| Gold (%) | 260 | 260 | 0 | 1 |
| S&P 500 (%) | 261 | 261 | 0 | 0 |
| VIX (points) | 26 | 26 | 0 | 235 |
| VXN (points) | 2 | 2 | 0 | 259 |
| UK 10y gilt (%) | 155 | 155 | 0 | 106 |
| German 10y Bund (%) | 230 | 230 | 0 | 31 |
| FTSE 100 (%) | 239 | 239 | 0 | 22 |
| DAX (%) | 247 | 247 | 0 | 14 |
| Nikkei 225 (%) | 261 | 261 | 0 | 0 |
| AUD/USD (%) | 245 | 245 | 0 | 16 |
| USD/CAD (%) | 245 | 245 | 0 | 16 |
| NZD/USD (%) | 245 | 245 | 0 | 16 |

## Quote density in the 30 minutes after the release (1-minute bars present, of 30)

- SOFR leg: median 30, fewer than 20 bars in 0 of 235 releases.
- Euribor leg: median 30, fewer than 20 bars in 0 of 235 releases.
- Euribor leg unchanged at +30 minutes in 55 of 235 releases; of those, 0 had fewer than 20 bars (a stale midpoint, not a measured non-reaction).


## Days view: releases with a daily path (of the releases built)

| series | releases with a path | newest daily close |
|---|---|---|
| SOFR Sep26 leg (bp) | 256 | 2026-12-04 |
| Euribor Mar27 leg (bp) | 253 | 2026-12-04 |
| SOFR - Euribor line (bp) | 252 | 2026-12-04 |
| US 2y yield (bp) | 257 | 2026-12-03 |
| US 10y yield (bp) | 257 | 2026-12-03 |
| 10y real yield (bp) | 257 | 2026-12-03 |
| 10y breakeven (bp) | 257 | 2026-12-03 |
| Dollar index (%) | 211 | 2026-12-04 |
| Nasdaq-100 (%) | 259 | 2026-12-04 |
| EUR/USD (%) | 261 | 2026-12-04 |
| GBP/USD (%) | 261 | 2026-12-04 |
| USD/JPY (%) | 261 | 2026-12-04 |
| Gold (%) | 259 | 2026-12-04 |
| S&P 500 (%) | 258 | 2026-12-04 |
| VIX (points) | 259 | 2026-12-04 |
| VXN (points) | 259 | 2026-12-04 |
| UK 10y gilt price (%) | 260 | 2026-12-04 |
| German 10y Bund price (%) | 256 | 2026-12-04 |
| FTSE 100 (%) | 260 | 2026-12-04 |
| DAX (%) | 256 | 2026-12-04 |
| Nikkei 225 (%) | 259 | 2026-12-04 |
| AUD/USD (%) | 245 | 2026-12-04 |
| USD/CAD (%) | 245 | 2026-12-04 |
| NZD/USD (%) | 245 | 2026-12-04 |

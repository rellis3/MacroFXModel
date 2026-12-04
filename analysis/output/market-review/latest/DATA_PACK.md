# Market Review Data Pack: 2026-12-04

Fetched 2026-12-04T11:14:29+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.25 | +0.03 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.42 | +0.25 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.44 | +0.34 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.23 | +0.06 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.02 | +0.44 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.50 | +0.53 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.62 | +0.34 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.42 | +0.34 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 20.5 (1y pct 80) · MOVE 93 (1y pct 79). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.08 (2026-12-04)
**Move:** 1w -1.6% · 4w -3.8% (96th pct of 2y 4w moves) · 13w -7.2% · 52w range position 0% (lo 1.08 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.17 [weak] · US_DE10 -0.18 [weak] · FR_DE (missing) · ^STOXX50E -0.33 [INVERTED] · BZ=F +0.24 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -3.9% = US_EA2 -0.1% · BZ=F +0.1% · US_DE10 +0.1% · ^STOXX50E -0.0% · unexplained -3.9%
**Positioning (CFTC EURO FX, 2026-11-24, + = long EURUSD):** lev funds -56,223 (-6% OI, 4w +15,351, 7th pct of 3y) · asset mgrs +150,562 (+16% OI, 4w -22,687, 3rd pct of 3y)
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### USDJPY  `USDJPY=X`  161.1 (2026-12-04)
**Move:** 1w +1.2% · 4w +2.3% (74th pct of 2y 4w moves) · 13w +3.5% · 52w range position 76% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.42 [textbook] · US_JP10 +0.26 [weak] · ^NDX +0.05 [weak] · ^VIX -0.04 [weak] → **in charge: US10Y** (US yields: the carry engine)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +2.3% = US10Y +0.5% · ^VIX -0.2% · ^NDX +0.2% · US_JP10 -0.1% · unexplained +1.9%
**Positioning (CFTC JAPANESE YEN, 2026-11-24, + = long USDJPY):** lev funds +7,682 (+2% OI, 4w -6,948, 20th pct of 3y) · asset mgrs -90,546 (-19% OI, 4w +645, 10th pct of 3y)
**This week:** 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized (cons -0.1%, prev 1.4%) · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand (cons -0.6%, prev -0.6%) · 12-07 18:50 ET Japan: GDP Price Index (cons 2.4%, prev 2.4%) · 12-07 18:50 ET Japan: GDP Private Consumption (cons -0.3%, prev -0.3%)

### GBPUSD  `GBPUSD=X`  1.293 (2026-12-04)
**Move:** 1w -1.3% · 4w -3.9% (99th pct of 2y 4w moves) · 13w -4.4% · 52w range position 0% (lo 1.293 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.22 [weak] · GB10Y -0.12 [weak] · ^GSPC -0.15 [weak] · EURUSD=X +0.84 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.72, n=60):** actual -4.0% = EURUSD=X -3.6% · US_GB10 -0.2% · ^GSPC +0.0% · GB10Y -0.0% · unexplained -0.2%
**Positioning (CFTC BRITISH POUND, 2026-11-24, + = long GBPUSD):** lev funds +26,908 (+10% OI, 4w +9,713, 32nd pct of 3y) · asset mgrs -99,106 (-38% OI, 4w +29,787, 26th pct of 3y)
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%)

### USDCAD  `USDCAD=X`  1.429 (2026-12-04)
**Move:** 1w +0.3% · 4w +1.9% (82nd pct of 2y 4w moves) · 13w +3.6% · 52w range position 91% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.60 [textbook] · US_CA2 +0.47 [textbook] · ^GSPC +0.25 [weak] → **in charge: CL=F** (Oil: Canada exports it (terms of trade))
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +1.9% = US_CA2 -0.1% · CL=F +0.0% · ^GSPC -0.0% · unexplained +2.0%
**Positioning (CFTC CANADIAN DOLLAR, 2026-11-24, + = long USDCAD):** lev funds +71,797 (+18% OI, 4w -24,950, 71st pct of 3y) · asset mgrs -8,991 (-2% OI, 4w -10,316, 13th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 09:45 ET Canada: BoC Interest Rate Decision · 12-09 10:30 ET Canada: BOC Press Conference · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### AUDUSD  `AUDUSD=X`  0.6565 (2026-12-04)
**Move:** 1w -1.1% · 4w -5.3% (97th pct of 2y 4w moves) · 13w -8.8% · 52w range position 0% (lo 0.6565 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.09 [weak] · ^NDX +0.02 [weak] · GC=F -0.03 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -5.4% = GC=F +0.5% · HG=F -0.4% · ^NDX +0.1% · unexplained -5.7%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-11-24, + = long AUDUSD):** lev funds +35,980 (+7% OI, 4w -12,434, 75th pct of 3y) · asset mgrs -177,281 (-36% OI, 4w -52,044, 1st pct of 3y)
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision (cons 4.85%, prev 4.85%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%)

### NZDUSD  `NZDUSD=X`  0.5368 (2026-12-04)
**Move:** 1w -1.9% · 4w -4.1% (92nd pct of 2y 4w moves) · 13w -8.8% · 52w range position 0% (lo 0.5368 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.68 [textbook] · ^GSPC -0.05 [weak] · US2Y -0.14 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual -4.2% = AUDUSD=X -3.4% · US2Y -0.2% · ^GSPC -0.0% · unexplained -0.6%
**Positioning (CFTC NZ DOLLAR, 2026-11-24, + = long NZDUSD):** lev funds -21,072 (-12% OI, 4w +1,482, 12th pct of 3y) · asset mgrs -51,610 (-30% OI, 4w -4,769, 6th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-08 20:00 ET New Zealand: RBNZ Interest Rate Decision (cons 3.00%, prev 2.75%) · 12-08 20:00 ET New Zealand: RBNZ Monetary Policy Statement · 12-08 21:00 ET New Zealand: RBNZ Press Conference · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%)

### USDCHF  `USDCHF=X`  0.8541 (2026-12-04)
**Move:** 1w +2.3% · 4w +4.7% (97th pct of 2y 4w moves) · 13w +5.8% · 52w range position 100% (lo 0.7632 / hi 0.8541)
**Drivers (recent corr):** US10Y +0.34 [textbook] · ^VIX -0.10 [weak] · GC=F +0.06 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +4.6% = US10Y +0.7% · ^VIX -0.1% · GC=F -0.0% · unexplained +4.0%
**Positioning (CFTC SWISS FRANC, 2026-11-24, + = long USDCHF):** lev funds +16,802 (+12% OI, 4w -700, 94th pct of 3y) · asset mgrs +9,554 (+7% OI, 4w -15,513, 9th pct of 3y)
**This week:** 12-07 03:00 ET Switzerland: Unemployment Rate n.s.a. · 12-07 03:00 ET Switzerland: Unemployment Rate s.a. · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.223 (2026-12-04)
**Move:** 1w +0.8% · 4w -1.3% (64th pct of 2y 4w moves) · 13w -0.1% · 52w range position 72% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.23 [weak] · ^AXJO +0.17 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -1.3% = HG=F -0.5% · ^AXJO -0.1% · unexplained -0.7%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision (cons 4.85%, prev 4.85%) · 12-08 20:00 ET New Zealand: RBNZ Interest Rate Decision (cons 3.00%, prev 2.75%) · 12-08 20:00 ET New Zealand: RBNZ Monetary Policy Statement · 12-08 21:00 ET New Zealand: RBNZ Press Conference

### EURGBP  `EURGBP=X`  0.8346 (2026-12-04)
**Move:** 1w -0.3% · 4w +0.0% (2nd pct of 2y 4w moves) · 13w -2.9% · 52w range position 5% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.12 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.0% = GB10Y -0.0% · unexplained +0.0%
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor · 12-11 02:00 ET United Kingdom: GDP · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### EURCHF  `EURCHF=X`  0.9219 (2026-12-04)
**Move:** 1w +0.7% · 4w +0.7% (51st pct of 2y 4w moves) · 13w -1.8% · 52w range position 44% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.15 [weak] · FR_DE (missing) · ^VIX +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +0.7% = ^VIX -0.1% · ^STOXX50E +0.1% · unexplained +0.7%
**This week:** 12-07 03:00 ET Switzerland: Unemployment Rate n.s.a. · 12-07 03:00 ET Switzerland: Unemployment Rate s.a. · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-10 03:30 ET Switzerland: SNB Interest Rate Decision · 12-10 04:00 ET Switzerland: SNB Press Conference


## 4. EM FX

### USDMXN  `USDMXN=X`  19.83 (2026-12-04)
**Move:** 1w +0.7% · 4w +5.6% (96th pct of 2y 4w moves) · 13w +17.3% · 52w range position 100% (lo 16.89 / hi 19.83)
**Drivers (recent corr):** ^VIX +0.10 [weak] · ^GSPC -0.14 [weak] · CL=F -0.02 [weak] · USDBRL=X +0.11 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +5.4% = CL=F -0.7% · USDBRL=X +0.2% · ^VIX +0.2% · ^GSPC -0.1% · unexplained +5.8%
**Positioning (CFTC MEXICAN PESO, 2026-11-24, + = long USDMXN):** lev funds -56,317 (-18% OI, 4w +12,018, 20th pct of 3y) · asset mgrs +38,322 (+12% OI, 4w +13,121, 99th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### USDBRL  `USDBRL=X`  5.647 (2026-12-04)
**Move:** 1w -0.1% · 4w +2.6% (63rd pct of 2y 4w moves) · 13w +10.7% · 52w range position 72% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.19 [weak] · HG=F -0.22 [weak] · EWZ -0.44 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +2.6% = EWZ +0.5% · HG=F -0.2% · ^VIX +0.0% · unexplained +2.2%
**Positioning (CFTC BRAZILIAN REAL, 2026-11-24, + = long USDBRL):** lev funds -23,952 (-18% OI, 4w -16,352, 4th pct of 3y) · asset mgrs -18,766 (-14% OI, 4w +33,244, 70th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 07:00 ET Brazil: Retail Sales · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-09 16:30 ET Brazil: Interest Rate Decision

### USDZAR  `USDZAR=X`  17.47 (2026-12-04)
**Move:** 1w -0.3% · 4w +6.0% (95th pct of 2y 4w moves) · 13w +9.3% · 52w range position 96% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.52 [textbook] · ^VIX +0.34 [textbook] · HG=F -0.59 [textbook] → **in charge: HG=F** (Metals)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +5.8% = HG=F +0.5% · GC=F +0.5% · ^VIX -0.3% · unexplained +5.0%
**Positioning (CFTC SO AFRICAN RAND, 2026-11-24, + = long USDZAR):** lev funds -8,228 (-22% OI, 4w -2,966, 7th pct of 3y) · asset mgrs -7,219 (-19% OI, 4w +9,640, 72nd pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 06:00 ET South Africa: Retail Sales · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%)

### USDKRW  `USDKRW=X`  1,322 (2026-12-04)
**Move:** 1w -1.6% · 4w -2.6% (75th pct of 2y 4w moves) · 13w -2.5% · 52w range position 0% (lo 1,322 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.36 [textbook] · SOXX -0.19 [weak] · DX-Y.NYB +0.06 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.04, n=60):** actual -2.6% = SOXX -0.2% · DX-Y.NYB +0.2% · ^KS11 -0.0% · unexplained -2.6%
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-08 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%)


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.38 (2026-12-04)
**Move:** 1w -0.1% · 4w +0.3% (48th pct of 2y 4w moves) · 13w +0.9% · 52w range position 68% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E +0.06 [weak] · EURPLN=X +0.62 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual +0.3% = EURPLN=X +0.3% · ^STOXX50E +0.0% · unexplained +0.0%
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### EURPLN  `EURPLN=X`  4.444 (2026-12-04)
**Move:** 1w -0.7% · 4w +1.0% (77th pct of 2y 4w moves) · 13w +2.9% · 52w range position 89% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.24 [weak] · ^VIX +0.24 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +1.0% = ^VIX -0.1% · ^STOXX50E -0.0% · unexplained +1.1%
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate


## 6. Equities

### S&P 500  `^GSPC`  7,406 (2026-12-04)
**Move:** 1w +1.5% · 4w +0.4% (9th pct of 2y 4w moves) · 13w -4.1% · 52w range position 72% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.41 [INVERTED] · HYG_TLT +0.45 [textbook] · DX-Y.NYB +0.23 [weak] · CL=F -0.35 [textbook] · ^VIX -0.96 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.89, n=60):** actual +0.4% = ^VIX +2.1% · US10Y -0.6% · HYG_TLT +0.4% · DX-Y.NYB +0.3% · CL=F +0.3% · unexplained -2.1%
**Positioning (CFTC E-MINI S&P 500, 2026-11-24, + = long S&P 500):** lev funds -232,437 (-11% OI, 4w +168,167, 95th pct of 3y) · asset mgrs +916,550 (+42% OI, 4w -6,899, 41st pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### Nasdaq 100  `^NDX`  27,611 (2026-12-04)
**Move:** 1w +3.3% · 4w +2.3% (34th pct of 2y 4w moves) · 13w -6.5% · 52w range position 56% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.42 [INVERTED] · SOXX +0.96 [textbook] · HYG_TLT +0.44 [textbook] · BTC-USD +0.50 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +2.3% = BTC-USD -4.2% · SOXX +3.1% · US10Y -1.4% · HYG_TLT +0.8% · unexplained +4.0%
**Positioning (CFTC NASDAQ MINI, 2026-11-24, + = long Nasdaq 100):** lev funds -8,937 (-3% OI, 4w -11,238, 86th pct of 3y) · asset mgrs +86,470 (+27% OI, 4w +21,089, 87th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### Russell 2000  `^RUT`  2,779 (2026-12-04)
**Move:** 1w +1.0% · 4w +0.9% (12th pct of 2y 4w moves) · 13w -6.6% · 52w range position 56% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.30 [weak] · HYG_TLT +0.31 [textbook] · ^GSPC +0.92 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.80, n=60):** actual +0.9% = US2Y -1.1% · ^GSPC +0.4% · HYG_TLT -0.0% · unexplained +1.6%
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### Euro Stoxx 50  `^STOXX50E`  6,217 (2026-12-04)
**Move:** 1w +2.1% · 4w +0.7% (15th pct of 2y 4w moves) · 13w -2.8% · 52w range position 68% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.77 [textbook] · BZ=F -0.42 [textbook] · EURUSD=X -0.33 [textbook] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual +0.7% = BZ=F +0.6% · EURUSD=X +0.3% · ^GSPC +0.2% · unexplained -0.4%
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### CAC 40  `^FCHI`  8,376 (2026-12-04)
**Move:** 1w +2.7% · 4w +2.9% (57th pct of 2y 4w moves) · 13w +1.2% · 52w range position 67% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +2.9% = ^STOXX50E +0.5% · unexplained +2.3%
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### DAX  `^GDAXI`  25,872 (2026-12-04)
**Move:** 1w +1.7% · 4w +0.2% (4th pct of 2y 4w moves) · 13w -0.7% · 52w range position 80% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.49 [INVERTED] · ^GSPC +0.78 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +0.2% = ^GSPC +0.2% · DE10Y +0.0% · unexplained -0.0%
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### FTSE 100  `^FTSE`  10,986 (2026-12-04)
**Move:** 1w +2.7% · 4w +2.9% (70th pct of 2y 4w moves) · 13w +1.4% · 52w range position 100% (lo 9,642 / hi 10,986)
**Drivers (recent corr):** BZ=F -0.22 [weak] · GBPUSD=X +0.03 [weak] · GB10Y +0.20 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +2.9% = GB10Y -0.4% · BZ=F +0.4% · GBPUSD=X -0.1% · unexplained +3.1%
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor · 12-11 02:00 ET United Kingdom: GDP · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker

### Nikkei 225  `^N225`  59,945 (2026-12-04)
**Move:** 1w +2.1% · 4w +4.4% (46th pct of 2y 4w moves) · 13w -7.8% · 52w range position 47% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.26 [weak] · ^NDX +0.57 [textbook] · SOXX +0.53 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.30, n=60):** actual +4.3% = ^NDX +1.4% · SOXX +0.8% · USDJPY=X -0.6% · unexplained +2.7%
**This week:** 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized (cons -0.1%, prev 1.4%) · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand (cons -0.6%, prev -0.6%) · 12-07 18:50 ET Japan: GDP Price Index (cons 2.4%, prev 2.4%) · 12-07 18:50 ET Japan: GDP Private Consumption (cons -0.3%, prev -0.3%)

### KOSPI  `^KS11`  5,242 (2026-12-04)
**Move:** 1w +6.6% · 4w +3.6% (29th pct of 2y 4w moves) · 13w -21.6% · 52w range position 24% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.62 [textbook] · ^NDX +0.65 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +3.5% = SOXX +5.5% · ^NDX -1.1% · unexplained -0.9%
**This week:** 12-08 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%)

### Hang Seng  `^HSI`  22,273 (2026-12-04)
**Move:** 1w -1.9% · 4w -9.0% (88th pct of 2y 4w moves) · 13w -13.2% · 52w range position 5% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.09 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -9.5% = ^NDX +0.1% · unexplained -9.6%
**This week:** 12-08 20:30 ET China: CPI · 12-09 19:00 ET Hong Kong: Interest Rate Decision

### ASX 200  `^AXJO`  9,162 (2026-12-04)
**Move:** 1w +3.7% · 4w +1.6% (35th pct of 2y 4w moves) · 13w +1.7% · 52w range position 88% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.63 [textbook] · ^GSPC +0.73 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +1.6% = HG=F -1.7% · ^GSPC +0.2% · unexplained +3.1%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision (cons 4.85%, prev 4.85%)


## 7. Rates

### US 2y  `US2Y`  4.92% (2026-12-04)
**Move:** 1w +18bp · 4w +28bp (86th pct of 2y 4w moves) · 13w +37bp · 52w range position 89% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.18 [weak] · ^GSPC +0.48 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +28bp = CL=F -3bp · ^GSPC +1bp · unexplained +30bp
**Positioning (CFTC UST 2Y NOTE, 2026-11-24, + = long US 2y):** lev funds +1,144,896 (+27% OI, 4w -212,762, 1st pct of 3y) · asset mgrs -1,626,939 (-39% OI, 4w +210,552, 83rd pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### US 10y  `US10Y`  5.08% (2026-12-04)
**Move:** 1w +14bp · 4w +22bp (78th pct of 2y 4w moves) · 13w +29bp · 52w range position 83% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.25 [weak] · ^NDX +0.42 [INVERTED] · T10YIE (missing) · DE10Y +0.36 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +22bp = CL=F -4bp · ^NDX +3bp · DE10Y +1bp · unexplained +22bp
**Positioning (CFTC UST 10Y NOTE, 2026-11-24, + = long US 10y):** lev funds +2,566,916 (+39% OI, 4w +339,641, 100th pct of 3y) · asset mgrs -3,333,092 (-51% OI, 4w -332,928, 1st pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### US 30y  `US30Y`  5.42% (2026-12-04)
**Move:** 1w +9bp · 4w +16bp (66th pct of 2y 4w moves) · 13w +17bp · 52w range position 76% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.93 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.78, n=60):** actual +16bp = US2Y +19bp · unexplained -3bp
**Positioning (CFTC UST BOND, 2026-11-24, + = long US 30y):** lev funds +90,455 (+5% OI, 4w -59,938, 1st pct of 3y) · asset mgrs -309,784 (-16% OI, 4w +74,197, 100th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### Bund 10y  `DE10Y`  3.29% (2026-12-04)
**Move:** 1w -4bp · 4w +2bp (12th pct of 2y 4w moves) · 13w -8bp · 52w range position 62% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.36 [textbook] · BZ=F -0.09 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +2bp = US10Y +4bp · BZ=F +1bp · unexplained -2bp
**This week:** 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### Gilt 10y  `GB10Y`  5.23% (2026-12-04)
**Move:** 1w +7bp · 4w +9bp (40th pct of 2y 4w moves) · 13w +9bp · 52w range position 78% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.78 [textbook] · GBPUSD=X -0.12 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual +9bp = US10Y +12bp · GBPUSD=X +1bp · unexplained -4bp
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor · 12-11 02:00 ET United Kingdom: GDP · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker

### JGB 10y  `JP10Y`  2.81% (2026-12-04)
**Move:** 1w +10bp · 4w +11bp (50th pct of 2y 4w moves) · 13w -10bp · 52w range position 74% (lo 1.933 / hi 3.111)
**Drivers (recent corr):** US10Y +0.63 [textbook] · USDJPY=X +0.47 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +11bp = USDJPY=X +8bp · US10Y +7bp · unexplained -4bp
**This week:** 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized (cons -0.1%, prev 1.4%) · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand (cons -0.6%, prev -0.6%) · 12-07 18:50 ET Japan: GDP Price Index (cons 2.4%, prev 2.4%) · 12-07 18:50 ET Japan: GDP Private Consumption (cons -0.3%, prev -0.3%)

### Canada 10y  `CA10Y`  3.84% (2026-12-04)
**Move:** 1w +15bp · 4w +19bp (76th pct of 2y 4w moves) · 13w +7bp · 52w range position 83% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.93 [textbook] · CL=F +0.30 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.75, n=60):** actual +19bp = US10Y +15bp · CL=F -2bp · unexplained +7bp
**This week:** 12-09 09:45 ET Canada: BoC Interest Rate Decision · 12-09 10:30 ET Canada: BOC Press Conference

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  82.59 (2026-12-04)
**Move:** 1w -0.6% · 4w -9.1% (67th pct of 2y 4w moves) · 13w -9.7% · 52w range position 47% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.62 [textbook] · ^GSPC -0.35 [INVERTED] · HG=F -0.16 [weak] · DX-Y.NYB -0.05 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -9.5% = HG=F +2.7% · XLE +1.3% · DX-Y.NYB -0.5% · ^GSPC -0.3% · unexplained -12.8%
**Positioning (CFTC WTI-PHYSICAL, 2026-11-24, + = long WTI crude):** managed money +11,914 (+1% OI, 4w -19,214, 9th pct of 3y) · producers +380,687 (+21% OI, 4w +14,295, 97th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### Gold  `GC=F`  3,668 (2026-12-04)
**Move:** 1w +0.8% · 4w -10.0% (89th pct of 2y 4w moves) · 13w -18.1% · 52w range position 8% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.12 [weak] · SI=F +0.92 [textbook] · BTC-USD +0.24 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.84, n=60):** actual -10.5% = SI=F -8.8% · BTC-USD +0.9% · DX-Y.NYB -0.9% · unexplained -1.8%
**Positioning (CFTC GOLD, 2026-11-24, + = long Gold):** managed money +101,411 (+27% OI, 4w -4,151, 19th pct of 3y) · producers -7,121 (-2% OI, 4w +2,453, 99th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### Silver  `SI=F`  43.54 (2026-12-04)
**Move:** 1w +0.9% · 4w -15.9% (79th pct of 2y 4w moves) · 13w -34.1% · 52w range position 5% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.92 [textbook] · HG=F +0.86 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -17.4% = GC=F -14.6% · HG=F -4.6% · unexplained +1.8%
**Positioning (CFTC SILVER, 2026-11-24, + = long Silver):** managed money -915 (-1% OI, 4w -4,236, 3rd pct of 3y) · producers -10,671 (-9% OI, 4w +4,560, 99th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### Copper  `HG=F`  5.576 (2026-12-04)
**Move:** 1w +1.1% · 4w -10.3% (83rd pct of 2y 4w moves) · 13w -15.5% · 52w range position 21% (lo 5.24 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.60 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual -10.9% = ^GSPC +0.2% · unexplained -11.1%
**Positioning (CFTC COPPER- #1, 2026-11-24, + = long Copper):** managed money +23,581 (+8% OI, 4w -16,994, 36th pct of 3y) · producers -27,135 (-9% OI, 4w +38,108, 96th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-08 20:30 ET China: CPI · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%)

### Nat gas (US)  `NG=F`  3.659 (2026-12-04)
**Move:** 1w +4.8% · 4w +22.0% (88th pct of 2y 4w moves) · 13w +23.0% · 52w range position 23% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +19.9% = CL=F -0.9% · unexplained +20.8%
**Positioning (CFTC NAT GAS NYME, 2026-11-24, + = long Nat gas (US)):** managed money -240,300 (-15% OI, 4w -33,983, 1st pct of 3y) · producers +18,368 (+1% OI, 4w +21,884, 96th pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index


## 9. Crypto

### Bitcoin  `BTC-USD`  51,193 (2026-12-04)
**Move:** 1w -14.5% · 4w -32.4% (100th pct of 2y 4w moves) · 13w -35.7% · 52w range position 0% (lo 51,193 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.50 [textbook] · DX-Y.NYB +0.08 [weak] · GC=F +0.24 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.30, n=60):** actual -39.2% = DX-Y.NYB -4.0% · ^NDX +1.8% · GC=F +1.2% · unexplained -38.1%
**Positioning (CFTC BITCOIN, 2026-11-24, + = long Bitcoin):** lev funds -941 (-6% OI, 4w +3,038, 100th pct of 3y) · asset mgrs +1,205 (+7% OI, 4w -1,549, 1st pct of 3y)
**This week:** 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index


# Market Review Data Pack: 2026-12-03

Fetched 2026-12-03T21:46:31+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.25 | +0.03 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.42 | +0.24 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.44 | +0.34 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.23 | +0.04 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.09 | +0.44 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.57 | +0.54 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.62 | +0.34 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.44 | +0.34 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 18.5 (1y pct 65) · MOVE 93 (1y pct 79). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.082 (2026-12-03)
**Move:** 1w -1.4% · 4w -3.6% (93rd pct of 2y 4w moves) · 13w -6.9% · 52w range position 0% (lo 1.082 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.11 [weak] · US_DE10 -0.08 [weak] · FR_DE (missing) · ^STOXX50E -0.37 [INVERTED] · BZ=F +0.14 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual -3.7% = US_EA2 -0.2% · BZ=F +0.1% · US_DE10 +0.1% · ^STOXX50E +0.0% · unexplained -3.8%
**Positioning (CFTC EURO FX, 2026-11-24, + = long EURUSD):** lev funds -56,223 (-6% OI, 4w +15,351, 7th pct of 3y) · asset mgrs +150,562 (+16% OI, 4w -22,687, 3rd pct of 3y)
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### USDJPY  `USDJPY=X`  160.9 (2026-12-03)
**Move:** 1w +1.0% · 4w +2.1% (71st pct of 2y 4w moves) · 13w +3.3% · 52w range position 74% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.44 [textbook] · US_JP10 +0.21 [weak] · ^NDX +0.01 [weak] · ^VIX -0.03 [weak] → **in charge: US10Y** (US yields: the carry engine)
**Last 20 sessions decomposed (R² 0.20, n=60):** actual +2.1% = US10Y +0.5% · ^VIX -0.4% · ^NDX +0.3% · US_JP10 -0.2% · unexplained +1.8%
**Positioning (CFTC JAPANESE YEN, 2026-11-24, + = long USDJPY):** lev funds +7,682 (+2% OI, 4w -6,948, 20th pct of 3y) · asset mgrs -90,546 (-19% OI, 4w +645, 10th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized

### GBPUSD  `GBPUSD=X`  1.297 (2026-12-03)
**Move:** 1w -1.1% · 4w -3.6% (98th pct of 2y 4w moves) · 13w -4.2% · 52w range position 0% (lo 1.297 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.28 [weak] · GB10Y -0.11 [weak] · ^GSPC -0.15 [weak] · EURUSD=X +0.85 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.73, n=60):** actual -3.7% = EURUSD=X -3.3% · US_GB10 -0.2% · ^GSPC +0.0% · GB10Y -0.0% · unexplained -0.2%
**Positioning (CFTC BRITISH POUND, 2026-11-24, + = long GBPUSD):** lev funds +26,908 (+10% OI, 4w +9,713, 32nd pct of 3y) · asset mgrs -99,106 (-38% OI, 4w +29,787, 26th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor · 12-08 06:00 ET United States: NFIB Small Business Optimism

### USDCAD  `USDCAD=X`  1.427 (2026-12-03)
**Move:** 1w +0.2% · 4w +1.8% (75th pct of 2y 4w moves) · 13w +3.5% · 52w range position 89% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.56 [textbook] · US_CA2 +0.34 [textbook] · ^GSPC +0.26 [weak] → **in charge: CL=F** (Oil: Canada exports it (terms of trade))
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +1.8% = US_CA2 +0.1% · ^GSPC -0.0% · CL=F +0.0% · unexplained +1.7%
**Positioning (CFTC CANADIAN DOLLAR, 2026-11-24, + = long USDCAD):** lev funds +71,797 (+18% OI, 4w -24,950, 71st pct of 3y) · asset mgrs -8,991 (-2% OI, 4w -10,316, 13th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-04 08:30 ET Canada: Employment Change (cons 19.2K, prev -4.7K) · 12-04 08:30 ET Canada: Full Employment Change

### AUDUSD  `AUDUSD=X`  0.6628 (2026-12-03)
**Move:** 1w -0.1% · 4w -4.4% (94th pct of 2y 4w moves) · 13w -8.0% · 52w range position 4% (lo 0.6602 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.18 [weak] · ^NDX +0.09 [weak] · GC=F +0.20 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.09, n=60):** actual -4.5% = GC=F +0.2% · HG=F -0.2% · ^NDX +0.2% · unexplained -4.7%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-11-24, + = long AUDUSD):** lev funds +35,980 (+7% OI, 4w -12,434, 75th pct of 3y) · asset mgrs -177,281 (-36% OI, 4w -52,044, 1st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 22:30 ET Australia: RBA Interest Rate Decision · 12-08 06:00 ET United States: NFIB Small Business Optimism

### NZDUSD  `NZDUSD=X`  0.5394 (2026-12-03)
**Move:** 1w -1.4% · 4w -3.6% (87th pct of 2y 4w moves) · 13w -8.3% · 52w range position 0% (lo 0.5394 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.52 [textbook] · ^GSPC -0.05 [weak] · US2Y -0.20 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -3.7% = AUDUSD=X -2.4% · US2Y -0.3% · ^GSPC +0.0% · unexplained -1.0%
**Positioning (CFTC NZ DOLLAR, 2026-11-24, + = long NZDUSD):** lev funds -21,072 (-12% OI, 4w +1,482, 12th pct of 3y) · asset mgrs -51,610 (-30% OI, 4w -4,769, 6th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### USDCHF  `USDCHF=X`  0.8524 (2026-12-03)
**Move:** 1w +2.1% · 4w +4.5% (97th pct of 2y 4w moves) · 13w +5.6% · 52w range position 100% (lo 0.7632 / hi 0.8524)
**Drivers (recent corr):** US10Y +0.36 [textbook] · ^VIX -0.09 [weak] · GC=F -0.02 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +4.4% = US10Y +0.8% · ^VIX -0.1% · GC=F +0.1% · unexplained +3.7%
**Positioning (CFTC SWISS FRANC, 2026-11-24, + = long USDCHF):** lev funds +16,802 (+12% OI, 4w -700, 94th pct of 3y) · asset mgrs +9,554 (+7% OI, 4w -15,513, 9th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 03:00 ET Switzerland: Unemployment Rate n.s.a. · 12-07 03:00 ET Switzerland: Unemployment Rate s.a.


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.228 (2026-12-03)
**Move:** 1w +1.3% · 4w -0.8% (45th pct of 2y 4w moves) · 13w +0.4% · 52w range position 77% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.28 [weak] · ^AXJO +0.20 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.8% = HG=F -0.5% · ^AXJO -0.0% · unexplained -0.3%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision · 12-08 20:00 ET New Zealand: RBNZ Interest Rate Decision · 12-08 20:00 ET New Zealand: RBNZ Monetary Policy Statement · 12-08 21:00 ET New Zealand: RBNZ Press Conference

### EURGBP  `EURGBP=X`  0.8341 (2026-12-03)
**Move:** 1w -0.3% · 4w -0.0% (4th pct of 2y 4w moves) · 13w -3.0% · 52w range position 4% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.14 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.0% = GB10Y -0.0% · unexplained -0.0%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### EURCHF  `EURCHF=X`  0.922 (2026-12-03)
**Move:** 1w +0.7% · 4w +0.7% (51st pct of 2y 4w moves) · 13w -1.8% · 52w range position 44% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.18 [weak] · FR_DE (missing) · ^VIX +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +0.7% = ^VIX -0.1% · ^STOXX50E -0.0% · unexplained +0.8%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 03:00 ET Switzerland: Unemployment Rate n.s.a. · 12-07 03:00 ET Switzerland: Unemployment Rate s.a. · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)


## 4. EM FX

### USDMXN  `USDMXN=X`  19.69 (2026-12-03)
**Move:** 1w -0.1% · 4w +4.8% (94th pct of 2y 4w moves) · 13w +16.4% · 52w range position 99% (lo 16.89 / hi 19.7)
**Drivers (recent corr):** ^VIX +0.11 [weak] · ^GSPC -0.16 [weak] · CL=F +0.08 [weak] · USDBRL=X +0.05 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +4.7% = CL=F -0.6% · ^VIX +0.5% · USDBRL=X +0.2% · ^GSPC -0.1% · unexplained +4.7%
**Positioning (CFTC MEXICAN PESO, 2026-11-24, + = long USDMXN):** lev funds -56,317 (-18% OI, 4w +12,018, 20th pct of 3y) · asset mgrs +38,322 (+12% OI, 4w +13,121, 99th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### USDBRL  `USDBRL=X`  5.66 (2026-12-03)
**Move:** 1w +0.2% · 4w +2.8% (69th pct of 2y 4w moves) · 13w +11.0% · 52w range position 73% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.19 [weak] · HG=F -0.19 [weak] · EWZ -0.42 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.66, n=60):** actual +2.8% = EWZ +0.3% · HG=F -0.2% · ^VIX +0.0% · unexplained +2.6%
**Positioning (CFTC BRAZILIAN REAL, 2026-11-24, + = long USDBRL):** lev funds -23,952 (-18% OI, 4w -16,352, 4th pct of 3y) · asset mgrs -18,766 (-14% OI, 4w +33,244, 70th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 07:00 ET Brazil: Retail Sales

### USDZAR  `USDZAR=X`  17.38 (2026-12-03)
**Move:** 1w -0.8% · 4w +5.5% (93rd pct of 2y 4w moves) · 13w +8.8% · 52w range position 91% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.61 [textbook] · ^VIX +0.37 [textbook] · HG=F -0.60 [textbook] → **in charge: GC=F** (Gold / precious metals exporter)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +5.3% = GC=F +0.7% · ^VIX -0.5% · HG=F +0.3% · unexplained +4.8%
**Positioning (CFTC SO AFRICAN RAND, 2026-11-24, + = long USDZAR):** lev funds -8,228 (-22% OI, 4w -2,966, 7th pct of 3y) · asset mgrs -7,219 (-19% OI, 4w +9,640, 72nd pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### USDKRW  `USDKRW=X`  1,318 (2026-12-03)
**Move:** 1w -1.9% · 4w -2.8% (79th pct of 2y 4w moves) · 13w -2.8% · 52w range position 0% (lo 1,318 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.35 [textbook] · SOXX -0.11 [weak] · DX-Y.NYB +0.09 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.04, n=60):** actual -2.9% = SOXX -0.3% · DX-Y.NYB +0.2% · ^KS11 +0.0% · unexplained -2.8%
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.33 (2026-12-03)
**Move:** 1w -0.3% · 4w +0.1% (12th pct of 2y 4w moves) · 13w +0.7% · 52w range position 55% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E +0.09 [weak] · EURPLN=X +0.57 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +0.1% = EURPLN=X +0.2% · ^STOXX50E -0.0% · unexplained -0.2%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### EURPLN  `EURPLN=X`  4.439 (2026-12-03)
**Move:** 1w -0.8% · 4w +0.9% (74th pct of 2y 4w moves) · 13w +2.8% · 52w range position 87% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.20 [weak] · ^VIX +0.26 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +0.9% = ^VIX -0.2% · ^STOXX50E +0.0% · unexplained +1.1%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)


## 6. Equities

### S&P 500  `^GSPC`  7,406 (2026-12-03)
**Move:** 1w +3.1% · 4w +0.7% (16th pct of 2y 4w moves) · 13w -4.4% · 52w range position 72% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.41 [INVERTED] · HYG_TLT +0.45 [textbook] · DX-Y.NYB +0.23 [weak] · CL=F -0.35 [textbook] · ^VIX -0.97 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual +0.7% = ^VIX +4.1% · US10Y -0.6% · HYG_TLT +0.3% · DX-Y.NYB +0.3% · CL=F +0.2% · unexplained -3.6%
**Positioning (CFTC E-MINI S&P 500, 2026-11-24, + = long S&P 500):** lev funds -232,437 (-11% OI, 4w +168,167, 95th pct of 3y) · asset mgrs +916,550 (+42% OI, 4w -6,899, 41st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Nasdaq 100  `^NDX`  27,611 (2026-12-03)
**Move:** 1w +6.0% · 4w +3.7% (54th pct of 2y 4w moves) · 13w -6.3% · 52w range position 56% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.42 [INVERTED] · SOXX +0.96 [textbook] · HYG_TLT +0.44 [textbook] · BTC-USD +0.57 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +3.6% = SOXX +4.4% · BTC-USD -4.1% · US10Y -1.4% · HYG_TLT +0.7% · unexplained +4.0%
**Positioning (CFTC NASDAQ MINI, 2026-11-24, + = long Nasdaq 100):** lev funds -8,937 (-3% OI, 4w -11,238, 86th pct of 3y) · asset mgrs +86,470 (+27% OI, 4w +21,089, 87th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Russell 2000  `^RUT`  2,779 (2026-12-03)
**Move:** 1w +2.8% · 4w +1.8% (23rd pct of 2y 4w moves) · 13w -6.4% · 52w range position 56% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.31 [INVERTED] · HYG_TLT +0.31 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.80, n=60):** actual +1.8% = US2Y -1.3% · ^GSPC +0.7% · HYG_TLT +0.0% · unexplained +2.4%
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Euro Stoxx 50  `^STOXX50E`  6,221 (2026-12-03)
**Move:** 1w +3.4% · 4w -0.2% (4th pct of 2y 4w moves) · 13w -2.5% · 52w range position 69% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.76 [textbook] · BZ=F -0.40 [textbook] · EURUSD=X -0.37 [textbook] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual -0.2% = BZ=F +0.7% · EURUSD=X +0.5% · ^GSPC +0.3% · unexplained -1.6%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### CAC 40  `^FCHI`  8,366 (2026-12-03)
**Move:** 1w +3.2% · 4w +2.0% (44th pct of 2y 4w moves) · 13w +1.0% · 52w range position 66% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.95 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +1.9% = ^STOXX50E -0.1% · unexplained +2.1%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### DAX  `^GDAXI`  25,813 (2026-12-03)
**Move:** 1w +2.4% · 4w -1.9% (38th pct of 2y 4w moves) · 13w -0.7% · 52w range position 79% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.54 [INVERTED] · ^GSPC +0.73 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -2.0% = ^GSPC +0.3% · DE10Y +0.0% · unexplained -2.3%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### FTSE 100  `^FTSE`  10,927 (2026-12-03)
**Move:** 1w +3.0% · 4w +1.3% (36th pct of 2y 4w moves) · 13w +0.9% · 52w range position 100% (lo 9,642 / hi 10,927)
**Drivers (recent corr):** BZ=F -0.18 [weak] · GBPUSD=X -0.12 [weak] · GB10Y +0.21 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +1.3% = GB10Y -0.5% · BZ=F +0.4% · GBPUSD=X +0.2% · unexplained +1.2%
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### Nikkei 225  `^N225`  60,633 (2026-12-03)
**Move:** 1w +5.4% · 4w -0.7% (7th pct of 2y 4w moves) · 13w -5.6% · 52w range position 50% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X +0.14 [weak] · ^NDX +0.74 [textbook] · SOXX +0.74 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -0.7% = SOXX -1.1% · ^NDX -0.8% · USDJPY=X -0.5% · unexplained +1.6%
**This week:** 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand (cons -0.6%, prev -0.6%) · 12-07 18:50 ET Japan: GDP Price Index (cons 2.4%, prev 2.4%) · 12-07 18:50 ET Japan: GDP Private Consumption (cons -0.3%, prev -0.3%)

### KOSPI  `^KS11`  5,349 (2026-12-03)
**Move:** 1w +13.5% · 4w -0.6% (8th pct of 2y 4w moves) · 13w -18.7% · 52w range position 26% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.80 [textbook] · ^NDX +0.78 [textbook] → **in charge: SOXX** (Memory / AI hardware (prior US day))
**Last 20 sessions decomposed (R² 0.33, n=60):** actual -0.7% = SOXX -4.3% · ^NDX +2.5% · unexplained +1.1%
**This week:** 12-08 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%)

### Hang Seng  `^HSI`  22,663 (2026-12-03)
**Move:** 1w +2.0% · 4w -8.6% (87th pct of 2y 4w moves) · 13w -10.1% · 52w range position 12% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.18 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -9.0% = ^NDX -0.1% · unexplained -8.9%
**This week:** 12-08 20:30 ET China: CPI · 12-09 19:00 ET Hong Kong: Interest Rate Decision

### ASX 200  `^AXJO`  9,122 (2026-12-03)
**Move:** 1w +4.1% · 4w +0.6% (12th pct of 2y 4w moves) · 13w +1.1% · 52w range position 83% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.64 [textbook] · ^GSPC +0.70 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.37, n=60):** actual +0.6% = HG=F -2.1% · ^GSPC -0.9% · unexplained +3.6%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision


## 7. Rates

### US 2y  `US2Y`  4.92% (2026-12-03)
**Move:** 1w +26bp · 4w +32bp (89th pct of 2y 4w moves) · 13w +41bp · 52w range position 89% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.18 [weak] · ^GSPC +0.49 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +32bp = CL=F -2bp · ^GSPC +1bp · unexplained +32bp
**Positioning (CFTC UST 2Y NOTE, 2026-11-24, + = long US 2y):** lev funds +1,144,896 (+27% OI, 4w -212,762, 1st pct of 3y) · asset mgrs -1,626,939 (-39% OI, 4w +210,552, 83rd pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### US 10y  `US10Y`  5.08% (2026-12-03)
**Move:** 1w +23bp · 4w +24bp (81st pct of 2y 4w moves) · 13w +31bp · 52w range position 83% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.25 [weak] · ^NDX +0.42 [INVERTED] · T10YIE (missing) · DE10Y +0.33 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +24bp = ^NDX +5bp · CL=F -3bp · DE10Y +0bp · unexplained +22bp
**Positioning (CFTC UST 10Y NOTE, 2026-11-24, + = long US 10y):** lev funds +2,566,916 (+39% OI, 4w +339,641, 100th pct of 3y) · asset mgrs -3,333,092 (-51% OI, 4w -332,928, 1st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### US 30y  `US30Y`  5.42% (2026-12-03)
**Move:** 1w +18bp · 4w +17bp (69th pct of 2y 4w moves) · 13w +18bp · 52w range position 76% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.93 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.76, n=60):** actual +17bp = US2Y +21bp · unexplained -5bp
**Positioning (CFTC UST BOND, 2026-11-24, + = long US 30y):** lev funds +90,455 (+5% OI, 4w -59,938, 1st pct of 3y) · asset mgrs -309,784 (-16% OI, 4w +74,197, 100th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Bund 10y  `DE10Y`  3.32% (2026-12-03)
**Move:** 1w +2bp · 4w +1bp (6th pct of 2y 4w moves) · 13w -6bp · 52w range position 65% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.33 [textbook] · BZ=F -0.02 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +1bp = US10Y +4bp · BZ=F +1bp · unexplained -4bp
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.3%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### Gilt 10y  `GB10Y`  5.24% (2026-12-03)
**Move:** 1w +10bp · 4w +11bp (48th pct of 2y 4w moves) · 13w +9bp · 52w range position 79% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.79 [textbook] · GBPUSD=X -0.11 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual +11bp = US10Y +13bp · GBPUSD=X +1bp · unexplained -2bp
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### JGB 10y  `JP10Y`  2.78% (2026-12-03)
**Move:** 1w +8bp · 4w -2bp (11th pct of 2y 4w moves) · 13w -18bp · 52w range position 72% (lo 1.933 / hi 3.111)
**Drivers (recent corr):** US10Y +0.64 [textbook] · USDJPY=X +0.65 [textbook] → **in charge: USDJPY=X** (Weak yen -> BoJ pressure)
**Last 20 sessions decomposed (R² 0.48, n=60):** actual -2bp = US10Y +6bp · USDJPY=X +6bp · unexplained -14bp
**This week:** 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand (cons -0.6%, prev -0.6%) · 12-07 18:50 ET Japan: GDP Price Index (cons 2.4%, prev 2.4%) · 12-07 18:50 ET Japan: GDP Private Consumption (cons -0.3%, prev -0.3%)

### Canada 10y  `CA10Y`  3.84% (2026-12-03)
**Move:** 1w +20bp · 4w +17bp (71st pct of 2y 4w moves) · 13w +5bp · 52w range position 83% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.92 [textbook] · CL=F +0.29 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.75, n=60):** actual +17bp = US10Y +16bp · CL=F -2bp · unexplained +2bp
**This week:** 12-04 08:30 ET Canada: Employment Change (cons 19.2K, prev -4.7K) · 12-04 08:30 ET Canada: Full Employment Change · 12-04 08:30 ET Canada: Part Time Employment Change · 12-04 08:30 ET Canada: Unemployment Rate (cons 6.7%, prev 6.7%) · 12-09 09:45 ET Canada: BoC Interest Rate Decision · 12-09 10:30 ET Canada: BOC Press Conference

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  84.33 (2026-12-03)
**Move:** 1w +0.8% · 4w -6.8% (56th pct of 2y 4w moves) · 13w -7.8% · 52w range position 50% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.62 [textbook] · ^GSPC -0.35 [INVERTED] · HG=F -0.19 [weak] · DX-Y.NYB -0.01 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -7.1% = HG=F +2.6% · XLE +1.2% · ^GSPC -0.4% · DX-Y.NYB -0.4% · unexplained -10.0%
**Positioning (CFTC WTI-PHYSICAL, 2026-11-24, + = long WTI crude):** managed money +11,914 (+1% OI, 4w -19,214, 9th pct of 3y) · producers +380,687 (+21% OI, 4w +14,295, 97th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Gold  `GC=F`  3,761 (2026-12-03)
**Move:** 1w +6.4% · 4w -8.6% (83rd pct of 2y 4w moves) · 13w -16.0% · 52w range position 14% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.11 [weak] · SI=F +0.92 [textbook] · BTC-USD +0.31 [textbook] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -9.0% = SI=F -6.2% · DX-Y.NYB -1.1% · BTC-USD +0.4% · unexplained -2.1%
**Positioning (CFTC GOLD, 2026-11-24, + = long Gold):** managed money +101,411 (+27% OI, 4w -4,151, 19th pct of 3y) · producers -7,121 (-2% OI, 4w +2,453, 99th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Silver  `SI=F`  46.16 (2026-12-03)
**Move:** 1w +15.3% · 4w -11.6% (67th pct of 2y 4w moves) · 13w -30.1% · 52w range position 8% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.92 [textbook] · HG=F +0.90 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -12.4% = GC=F -12.3% · HG=F -4.1% · unexplained +4.0%
**Positioning (CFTC SILVER, 2026-11-24, + = long Silver):** managed money -915 (-1% OI, 4w -4,236, 3rd pct of 3y) · producers -10,671 (-9% OI, 4w +4,560, 99th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Copper  `HG=F`  5.683 (2026-12-03)
**Move:** 1w +6.6% · 4w -9.1% (81st pct of 2y 4w moves) · 13w -13.9% · 52w range position 28% (lo 5.24 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.59 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual -9.5% = ^GSPC +0.4% · unexplained -9.9%
**Positioning (CFTC COPPER- #1, 2026-11-24, + = long Copper):** managed money +23,581 (+8% OI, 4w -16,994, 36th pct of 3y) · producers -27,135 (-9% OI, 4w +38,108, 96th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### Nat gas (US)  `NG=F`  3.695 (2026-12-03)
**Move:** 1w +13.0% · 4w +25.4% (91st pct of 2y 4w moves) · 13w +24.2% · 52w range position 24% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.13 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +22.6% = CL=F -0.6% · unexplained +23.2%
**Positioning (CFTC NAT GAS NYME, 2026-11-24, + = long Nat gas (US)):** managed money -240,300 (-15% OI, 4w -33,983, 1st pct of 3y) · producers +18,368 (+1% OI, 4w +21,884, 96th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)


## 9. Crypto

### Bitcoin  `BTC-USD`  53,772 (2026-12-03)
**Move:** 1w -11.1% · 4w -29.2% (99th pct of 2y 4w moves) · 13w -33.8% · 52w range position 0% (lo 53,772 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.57 [textbook] · DX-Y.NYB +0.13 [weak] · GC=F +0.31 [textbook] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -34.5% = DX-Y.NYB -4.5% · ^NDX +2.9% · GC=F +1.0% · unexplained -33.9%
**Positioning (CFTC BITCOIN, 2026-11-24, + = long Bitcoin):** lev funds -941 (-6% OI, 4w +3,038, 100th pct of 3y) · asset mgrs +1,205 (+7% OI, 4w -1,549, 1st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 86K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-08 06:00 ET United States: NFIB Small Business Optimism · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)


# Market Review Data Pack: 2026-12-02

Fetched 2026-12-02T17:48:17+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.16 | +0.04 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.48 | +0.17 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.47 | +0.33 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.24 | +0.03 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.32 | +0.32 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.81 | +0.46 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.36 | +0.38 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.50 | +0.32 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 18.5 (1y pct 65) · MOVE 91 (1y pct 78). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.084 (2026-12-02)
**Move:** 1w -1.1% · 4w -3.5% (93rd pct of 2y 4w moves) · 13w -6.4% · 52w range position 0% (lo 1.084 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.13 [weak] · US_DE10 -0.19 [weak] · FR_DE (missing) · ^STOXX50E -0.34 [INVERTED] · BZ=F +0.23 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -3.5% = US_EA2 -0.1% · BZ=F +0.0% · US_DE10 +0.0% · ^STOXX50E +0.0% · unexplained -3.5%
**Positioning (CFTC EURO FX, 2026-11-24, + = long EURUSD):** lev funds -56,223 (-6% OI, 4w +15,351, 7th pct of 3y) · asset mgrs +150,562 (+16% OI, 4w -22,687, 3rd pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%)

### USDJPY  `USDJPY=X`  160.8 (2026-12-02)
**Move:** 1w +1.0% · 4w +1.6% (56th pct of 2y 4w moves) · 13w +1.2% · 52w range position 73% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.50 [textbook] · US_JP10 +0.23 [weak] · ^NDX +0.25 [weak] · ^VIX -0.30 [textbook] → **in charge: US10Y** (US yields: the carry engine)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +1.5% = US10Y +0.4% · ^NDX -0.3% · US_JP10 -0.2% · ^VIX +0.1% · unexplained +1.5%
**Positioning (CFTC JAPANESE YEN, 2026-11-24, + = long USDJPY):** lev funds +7,682 (+2% OI, 4w -6,948, 20th pct of 3y) · asset mgrs -90,546 (-19% OI, 4w +645, 10th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### GBPUSD  `GBPUSD=X`  1.302 (2026-12-02)
**Move:** 1w -0.7% · 4w -3.4% (97th pct of 2y 4w moves) · 13w -3.5% · 52w range position 0% (lo 1.302 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.22 [weak] · GB10Y -0.12 [weak] · ^GSPC -0.14 [weak] · EURUSD=X +0.84 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.72, n=60):** actual -3.5% = EURUSD=X -3.1% · US_GB10 -0.2% · ^GSPC -0.1% · GB10Y -0.0% · unexplained -0.0%
**Positioning (CFTC BRITISH POUND, 2026-11-24, + = long GBPUSD):** lev funds +26,908 (+10% OI, 4w +9,713, 32nd pct of 3y) · asset mgrs -99,106 (-38% OI, 4w +29,787, 26th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### USDCAD  `USDCAD=X`  1.423 (2026-12-02)
**Move:** 1w +0.1% · 4w +1.9% (80th pct of 2y 4w moves) · 13w +2.8% · 52w range position 85% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.59 [textbook] · US_CA2 +0.21 [weak] · ^GSPC +0.10 [weak] → **in charge: CL=F** (Oil: Canada exports it (terms of trade))
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +1.9% = US_CA2 +0.1% · ^GSPC +0.1% · CL=F +0.0% · unexplained +1.6%
**Positioning (CFTC CANADIAN DOLLAR, 2026-11-24, + = long USDCAD):** lev funds +71,797 (+18% OI, 4w -24,950, 71st pct of 3y) · asset mgrs -8,991 (-2% OI, 4w -10,316, 13th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### AUDUSD  `AUDUSD=X`  0.6645 (2026-12-02)
**Move:** 1w +0.3% · 4w -5.1% (96th pct of 2y 4w moves) · 13w -7.2% · 52w range position 7% (lo 0.6602 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.23 [weak] · ^NDX +0.32 [textbook] · GC=F +0.04 [weak] → **in charge: ^NDX** (Global risk proxy)
**Last 20 sessions decomposed (R² 0.10, n=60):** actual -5.3% = GC=F +0.4% · HG=F -0.3% · ^NDX -0.2% · unexplained -5.1%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-11-24, + = long AUDUSD):** lev funds +35,980 (+7% OI, 4w -12,434, 75th pct of 3y) · asset mgrs -177,281 (-36% OI, 4w -52,044, 1st pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### NZDUSD  `NZDUSD=X`  0.5432 (2026-12-02)
**Move:** 1w -1.0% · 4w -3.4% (85th pct of 2y 4w moves) · 13w -7.2% · 52w range position 0% (lo 0.5428 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.60 [textbook] · ^GSPC +0.08 [weak] · US2Y -0.05 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual -3.5% = AUDUSD=X -2.9% · US2Y -0.2% · ^GSPC +0.0% · unexplained -0.4%
**Positioning (CFTC NZ DOLLAR, 2026-11-24, + = long NZDUSD):** lev funds -21,072 (-12% OI, 4w +1,482, 12th pct of 3y) · asset mgrs -51,610 (-30% OI, 4w -4,769, 6th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### USDCHF  `USDCHF=X`  0.8494 (2026-12-02)
**Move:** 1w +2.2% · 4w +4.0% (96th pct of 2y 4w moves) · 13w +4.5% · 52w range position 100% (lo 0.7632 / hi 0.8494)
**Drivers (recent corr):** US10Y +0.42 [textbook] · ^VIX -0.18 [weak] · GC=F -0.10 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual +4.0% = US10Y +0.6% · GC=F +0.2% · ^VIX +0.0% · unexplained +3.2%
**Positioning (CFTC SWISS FRANC, 2026-11-24, + = long USDCHF):** lev funds +16,802 (+12% OI, 4w -700, 94th pct of 3y) · asset mgrs +9,554 (+7% OI, 4w -15,513, 9th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.224 (2026-12-02)
**Move:** 1w +1.3% · 4w -1.7% (82nd pct of 2y 4w moves) · 13w -0.1% · 52w range position 73% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.27 [weak] · ^AXJO -0.03 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -1.8% = HG=F -0.6% · ^AXJO -0.1% · unexplained -1.1%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision · 12-08 20:00 ET New Zealand: RBNZ Interest Rate Decision · 12-08 21:00 ET New Zealand: RBNZ Press Conference

### EURGBP  `EURGBP=X`  0.8329 (2026-12-02)
**Move:** 1w -0.4% · 4w -0.1% (7th pct of 2y 4w moves) · 13w -3.1% · 52w range position 1% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.14 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.1% = GB10Y -0.0% · unexplained -0.1%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%) · 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### EURCHF  `EURCHF=X`  0.9208 (2026-12-02)
**Move:** 1w +1.0% · 4w +0.4% (27th pct of 2y 4w moves) · 13w -2.2% · 52w range position 42% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.16 [weak] · FR_DE (missing) · ^VIX +0.02 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +0.4% = ^STOXX50E -0.1% · ^VIX +0.0% · unexplained +0.4%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 03:00 ET Switzerland: Unemployment Rate n.s.a. · 12-07 03:00 ET Switzerland: Unemployment Rate s.a. · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)


## 4. EM FX

### USDMXN  `USDMXN=X`  19.55 (2026-12-02)
**Move:** 1w -0.2% · 4w +5.1% (95th pct of 2y 4w moves) · 13w +15.1% · 52w range position 95% (lo 16.89 / hi 19.7)
**Drivers (recent corr):** ^VIX +0.22 [weak] · ^GSPC -0.24 [weak] · CL=F +0.04 [weak] · USDBRL=X +0.08 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +5.0% = ^GSPC +0.6% · USDBRL=X +0.1% · CL=F -0.1% · ^VIX -0.1% · unexplained +4.4%
**Positioning (CFTC MEXICAN PESO, 2026-11-24, + = long USDMXN):** lev funds -56,317 (-18% OI, 4w +12,018, 20th pct of 3y) · asset mgrs +38,322 (+12% OI, 4w +13,121, 99th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### USDBRL  `USDBRL=X`  5.584 (2026-12-02)
**Move:** 1w -4.1% · 4w +2.3% (57th pct of 2y 4w moves) · 13w +9.6% · 52w range position 66% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.24 [weak] · HG=F -0.26 [weak] · EWZ -0.43 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +2.3% = HG=F -0.2% · EWZ -0.1% · ^VIX -0.0% · unexplained +2.6%
**Positioning (CFTC BRAZILIAN REAL, 2026-11-24, + = long USDBRL):** lev funds -23,952 (-18% OI, 4w -16,352, 4th pct of 3y) · asset mgrs -18,766 (-14% OI, 4w +33,244, 70th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### USDZAR  `USDZAR=X`  17.36 (2026-12-02)
**Move:** 1w -1.1% · 4w +5.8% (95th pct of 2y 4w moves) · 13w +8.0% · 52w range position 90% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.58 [textbook] · ^VIX +0.34 [textbook] · HG=F -0.60 [textbook] → **in charge: HG=F** (Metals)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +5.7% = GC=F +0.7% · HG=F +0.4% · ^VIX +0.1% · unexplained +4.4%
**Positioning (CFTC SO AFRICAN RAND, 2026-11-24, + = long USDZAR):** lev funds -8,228 (-22% OI, 4w -2,966, 7th pct of 3y) · asset mgrs -7,219 (-19% OI, 4w +9,640, 72nd pct of 3y)
**This week:** 12-03 04:00 ET South Africa: Current Account % of GDP · 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices

### USDKRW  `USDKRW=X`  1,326 (2026-12-02)
**Move:** 1w -1.3% · 4w -1.1% (40th pct of 2y 4w moves) · 13w -2.4% · 52w range position 1% (lo 1,324 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.45 [textbook] · SOXX -0.42 [textbook] · DX-Y.NYB +0.01 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -1.1% = DX-Y.NYB +0.2% · SOXX +0.1% · ^KS11 +0.0% · unexplained -1.4%
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.32 (2026-12-02)
**Move:** 1w -0.3% · 4w +0.3% (42nd pct of 2y 4w moves) · 13w +0.6% · 52w range position 54% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E +0.03 [weak] · EURPLN=X +0.63 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.37, n=60):** actual +0.3% = EURPLN=X +0.3% · ^STOXX50E -0.0% · unexplained +0.0%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### EURPLN  `EURPLN=X`  4.428 (2026-12-02)
**Move:** 1w -0.9% · 4w +1.0% (77th pct of 2y 4w moves) · 13w +2.3% · 52w range position 83% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.23 [weak] · ^VIX +0.36 [textbook] → **in charge: ^VIX** (Risk)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +1.0% = ^VIX +0.0% · ^STOXX50E +0.0% · unexplained +0.9%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)


## 6. Equities

### S&P 500  `^GSPC`  7,420 (2026-12-02)
**Move:** 1w +3.3% · 4w -3.5% (68th pct of 2y 4w moves) · 13w -3.2% · 52w range position 73% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.47 [INVERTED] · HYG_TLT +0.47 [textbook] · DX-Y.NYB +0.24 [weak] · CL=F -0.43 [textbook] · ^VIX -0.97 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual -3.6% = ^VIX -0.8% · US10Y -0.4% · DX-Y.NYB +0.2% · HYG_TLT +0.2% · CL=F +0.0% · unexplained -2.8%
**Positioning (CFTC E-MINI S&P 500, 2026-11-24, + = long S&P 500):** lev funds -232,437 (-11% OI, 4w +168,167, 95th pct of 3y) · asset mgrs +916,550 (+42% OI, 4w -6,899, 41st pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Nasdaq 100  `^NDX`  27,464 (2026-12-02)
**Move:** 1w +5.4% · 4w -3.4% (51st pct of 2y 4w moves) · 13w -5.8% · 52w range position 55% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.48 [INVERTED] · SOXX +0.97 [textbook] · HYG_TLT +0.47 [textbook] · BTC-USD +0.81 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -3.5% = BTC-USD -3.9% · SOXX -2.0% · US10Y -0.9% · HYG_TLT +0.4% · unexplained +2.9%
**Positioning (CFTC NASDAQ MINI, 2026-11-24, + = long Nasdaq 100):** lev funds -8,937 (-3% OI, 4w -11,238, 86th pct of 3y) · asset mgrs +86,470 (+27% OI, 4w +21,089, 87th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Russell 2000  `^RUT`  2,783 (2026-12-02)
**Move:** 1w +2.9% · 4w -2.6% (37th pct of 2y 4w moves) · 13w -5.8% · 52w range position 56% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.40 [INVERTED] · HYG_TLT +0.35 [textbook] · ^GSPC +0.94 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -2.6% = ^GSPC -3.4% · US2Y -0.9% · HYG_TLT -0.0% · unexplained +1.7%
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Euro Stoxx 50  `^STOXX50E`  6,211 (2026-12-02)
**Move:** 1w +5.4% · 4w -0.9% (18th pct of 2y 4w moves) · 13w -2.4% · 52w range position 68% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.70 [textbook] · BZ=F -0.48 [textbook] · EURUSD=X -0.34 [textbook] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual -0.9% = ^GSPC -1.7% · BZ=F +0.2% · EURUSD=X +0.1% · unexplained +0.5%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### CAC 40  `^FCHI`  8,359 (2026-12-02)
**Move:** 1w +4.7% · 4w +2.2% (48th pct of 2y 4w moves) · 13w +0.9% · 52w range position 65% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +2.2% = ^STOXX50E -0.7% · unexplained +2.8%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### DAX  `^GDAXI`  25,801 (2026-12-02)
**Move:** 1w +4.4% · 4w -2.4% (47th pct of 2y 4w moves) · 13w -0.1% · 52w range position 78% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.58 [INVERTED] · ^GSPC +0.66 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -2.4% = ^GSPC -1.8% · DE10Y +0.0% · unexplained -0.7%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### FTSE 100  `^FTSE`  10,924 (2026-12-02)
**Move:** 1w +4.8% · 4w +0.9% (23rd pct of 2y 4w moves) · 13w +1.6% · 52w range position 100% (lo 9,642 / hi 10,924)
**Drivers (recent corr):** BZ=F -0.32 [INVERTED] · GBPUSD=X -0.04 [weak] · GB10Y +0.16 [weak] → **in charge: BZ=F** (Energy-heavy index)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +0.9% = BZ=F +0.1% · GB10Y -0.1% · GBPUSD=X -0.1% · unexplained +0.9%
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### Nikkei 225  `^N225`  60,356 (2026-12-02)
**Move:** 1w +5.9% · 4w -2.9% (31st pct of 2y 4w moves) · 13w -6.2% · 52w range position 49% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X +0.13 [weak] · ^NDX +0.71 [textbook] · SOXX +0.74 [textbook] → **in charge: SOXX** (Chips (prior US day))
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -3.0% = SOXX -1.2% · USDJPY=X -0.5% · ^NDX -0.5% · unexplained -0.8%
**This week:** 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand (cons -0.6%, prev -0.6%) · 12-07 18:50 ET Japan: GDP Price Index (cons 2.4%, prev 2.4%) · 12-07 18:50 ET Japan: GDP Private Consumption (cons -0.3%, prev -0.3%)

### KOSPI  `^KS11`  5,285 (2026-12-02)
**Move:** 1w +12.5% · 4w -7.0% (51st pct of 2y 4w moves) · 13w -19.5% · 52w range position 25% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.79 [textbook] · ^NDX +0.71 [textbook] → **in charge: SOXX** (Memory / AI hardware (prior US day))
**Last 20 sessions decomposed (R² 0.33, n=60):** actual -7.3% = SOXX -4.7% · ^NDX +1.6% · unexplained -4.2%
**This week:** 12-08 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%)

### Hang Seng  `^HSI`  22,801 (2026-12-02)
**Move:** 1w +3.8% · 4w -4.7% (66th pct of 2y 4w moves) · 13w -9.9% · 52w range position 14% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.20 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -4.8% = ^NDX -0.1% · unexplained -4.7%
**This week:** 12-08 20:30 ET China: CPI · 12-09 19:00 ET Hong Kong: Interest Rate Decision

### ASX 200  `^AXJO`  9,066 (2026-12-02)
**Move:** 1w +4.3% · 4w +2.6% (59th pct of 2y 4w moves) · 13w +1.0% · 52w range position 77% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.59 [textbook] · ^GSPC +0.69 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.39, n=60):** actual +2.6% = HG=F -2.3% · ^GSPC -0.5% · unexplained +5.4%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision


## 7. Rates

### US 2y  `US2Y`  4.91% (2026-12-02)
**Move:** 1w +25bp · 4w +22bp (77th pct of 2y 4w moves) · 13w +36bp · 52w range position 89% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.08 [weak] · ^GSPC +0.55 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +22bp = ^GSPC -7bp · CL=F -0bp · unexplained +29bp
**Positioning (CFTC UST 2Y NOTE, 2026-11-24, + = long US 2y):** lev funds +1,144,896 (+27% OI, 4w -212,762, 1st pct of 3y) · asset mgrs -1,626,939 (-39% OI, 4w +210,552, 83rd pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### US 10y  `US10Y`  5.07% (2026-12-02)
**Move:** 1w +22bp · 4w +18bp (70th pct of 2y 4w moves) · 13w +27bp · 52w range position 82% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.16 [weak] · ^NDX +0.48 [INVERTED] · T10YIE (missing) · DE10Y +0.38 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +18bp = ^NDX -4bp · DE10Y +1bp · CL=F -1bp · unexplained +21bp
**Positioning (CFTC UST 10Y NOTE, 2026-11-24, + = long US 10y):** lev funds +2,566,916 (+39% OI, 4w +339,641, 100th pct of 3y) · asset mgrs -3,333,092 (-51% OI, 4w -332,928, 1st pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### US 30y  `US30Y`  5.42% (2026-12-02)
**Move:** 1w +19bp · 4w +14bp (59th pct of 2y 4w moves) · 13w +15bp · 52w range position 76% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.93 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.77, n=60):** actual +14bp = US2Y +15bp · unexplained -1bp
**Positioning (CFTC UST BOND, 2026-11-24, + = long US 30y):** lev funds +90,455 (+5% OI, 4w -59,938, 1st pct of 3y) · asset mgrs -309,784 (-16% OI, 4w +74,197, 100th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Bund 10y  `DE10Y`  3.38% (2026-12-02)
**Move:** 1w +11bp · 4w +3bp (15th pct of 2y 4w moves) · 13w -3bp · 52w range position 71% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.38 [textbook] · BZ=F -0.39 [INVERTED] · FR_DE (missing) → **in charge: BZ=F** (Energy inflation)
**Last 20 sessions decomposed (R² 0.09, n=60):** actual +3bp = US10Y +3bp · BZ=F +0bp · unexplained -1bp
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change (cons 0.1%, prev 0.1%) · 12-07 05:00 ET Euro Zone: GDP (cons 0.4%, prev 0.4%)

### Gilt 10y  `GB10Y`  5.17% (2026-12-02)
**Move:** 1w +4bp · 4w +2bp (12th pct of 2y 4w moves) · 13w -7bp · 52w range position 73% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.67 [textbook] · GBPUSD=X -0.12 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +2bp = US10Y +9bp · GBPUSD=X +2bp · unexplained -9bp
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### JGB 10y  `JP10Y`  2.72% (2026-12-02)
**Move:** 1w +1bp · 4w -13bp (57th pct of 2y 4w moves) · 13w -28bp · 52w range position 68% (lo 1.897 / hi 3.111)
**Drivers (recent corr):** US10Y +0.56 [textbook] · USDJPY=X +0.53 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual -13bp = USDJPY=X +5bp · US10Y +3bp · unexplained -21bp
**This week:** 12-07 18:50 ET Japan: GDP (cons 0.0%, prev 0.0%) · 12-07 18:50 ET Japan: GDP Annualized · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand (cons -0.6%, prev -0.6%) · 12-07 18:50 ET Japan: GDP Price Index (cons 2.4%, prev 2.4%) · 12-07 18:50 ET Japan: GDP Private Consumption (cons -0.3%, prev -0.3%)

### Canada 10y  `CA10Y`  3.79% (2026-12-02)
**Move:** 1w +14bp · 4w +9bp (38th pct of 2y 4w moves) · 13w -1bp · 52w range position 77% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.93 [textbook] · CL=F +0.21 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.77, n=60):** actual +9bp = US10Y +12bp · CL=F -0bp · unexplained -3bp
**This week:** 12-04 08:30 ET Canada: Employment Change (cons 20.3K, prev -4.7K) · 12-04 08:30 ET Canada: Full Employment Change · 12-04 08:30 ET Canada: Part Time Employment Change · 12-04 08:30 ET Canada: Unemployment Rate (cons 6.7%, prev 6.7%) · 12-09 09:45 ET Canada: BoC Interest Rate Decision · 12-09 10:30 ET Canada: BOC Press Conference

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  86.59 (2026-12-02)
**Move:** 1w +3.5% · 4w -1.7% (17th pct of 2y 4w moves) · 13w -5.2% · 52w range position 54% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.36 [textbook] · ^GSPC -0.43 [INVERTED] · HG=F -0.19 [weak] · DX-Y.NYB -0.03 [weak] → **in charge: ^GSPC** (Demand (- = supply shock))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -1.8% = HG=F +3.2% · ^GSPC +2.2% · XLE +0.4% · DX-Y.NYB -0.2% · unexplained -7.4%
**Positioning (CFTC WTI-PHYSICAL, 2026-11-24, + = long WTI crude):** managed money +11,914 (+1% OI, 4w -19,214, 9th pct of 3y) · producers +380,687 (+21% OI, 4w +14,295, 97th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Gold  `GC=F`  3,673 (2026-12-02)
**Move:** 1w +3.9% · 4w -9.8% (89th pct of 2y 4w moves) · 13w -19.1% · 52w range position 9% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.09 [weak] · SI=F +0.90 [textbook] · BTC-USD +0.53 [textbook] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual -10.3% = SI=F -7.8% · DX-Y.NYB -1.0% · BTC-USD +0.3% · unexplained -1.8%
**Positioning (CFTC GOLD, 2026-11-24, + = long Gold):** managed money +101,411 (+27% OI, 4w -4,151, 19th pct of 3y) · producers -7,121 (-2% OI, 4w +2,453, 99th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Silver  `SI=F`  44.53 (2026-12-02)
**Move:** 1w +11.2% · 4w -14.6% (76th pct of 2y 4w moves) · 13w -33.5% · 52w range position 6% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.90 [textbook] · HG=F +0.87 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -15.7% = GC=F -14.0% · HG=F -5.6% · unexplained +3.9%
**Positioning (CFTC SILVER, 2026-11-24, + = long Silver):** managed money -915 (-1% OI, 4w -4,236, 3rd pct of 3y) · producers -10,671 (-9% OI, 4w +4,560, 99th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Copper  `HG=F`  5.651 (2026-12-02)
**Move:** 1w +6.0% · 4w -11.7% (88th pct of 2y 4w moves) · 13w -14.1% · 52w range position 26% (lo 5.24 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.60 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual -12.5% = ^GSPC -2.1% · unexplained -10.4%
**Positioning (CFTC COPPER- #1, 2026-11-24, + = long Copper):** managed money +23,581 (+8% OI, 4w -16,994, 36th pct of 3y) · producers -27,135 (-9% OI, 4w +38,108, 96th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)

### Nat gas (US)  `NG=F`  3.496 (2026-12-02)
**Move:** 1w +6.9% · 4w +18.1% (81st pct of 2y 4w moves) · 13w +20.0% · 52w range position 20% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +16.7% = CL=F -0.2% · unexplained +16.9%
**Positioning (CFTC NAT GAS NYME, 2026-11-24, + = long Nat gas (US)):** managed money -240,300 (-15% OI, 4w -33,983, 1st pct of 3y) · producers +18,368 (+1% OI, 4w +21,884, 96th pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)


## 9. Crypto

### Bitcoin  `BTC-USD`  59,437 (2026-12-02)
**Move:** 1w -1.6% · 4w -26.1% (98th pct of 2y 4w moves) · 13w -23.1% · 52w range position 2% (lo 58,559 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.81 [textbook] · DX-Y.NYB +0.19 [weak] · GC=F +0.53 [textbook] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual -30.2% = DX-Y.NYB -3.4% · ^NDX -2.7% · GC=F -0.6% · unexplained -23.5%
**Positioning (CFTC BITCOIN, 2026-11-24, + = long Bitcoin):** lev funds -941 (-6% OI, 4w +3,038, 100th pct of 3y) · asset mgrs +1,205 (+7% OI, 4w -1,549, 1st pct of 3y)
**This week:** 12-03 10:00 ET United States: ISM Non-Manufacturing Business Activity · 12-03 10:00 ET United States: ISM Non-Manufacturing Employment · 12-03 10:00 ET United States: ISM Non-Manufacturing New Orders · 12-03 10:00 ET United States: ISM Non-Manufacturing PMI (cons 54.5, prev 54.5) · 12-03 10:00 ET United States: ISM Non-Manufacturing Prices · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K)


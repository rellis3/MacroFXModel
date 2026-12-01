# Market Review Data Pack: 2026-12-01

Fetched 2026-12-01T11:11:02+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-02: only 0 calendar rows after retries · calendar 2026-12-03: only 0 calendar rows after retries · calendar 2026-12-08: only 0 calendar rows after retries · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.10 | -0.02 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.43 | +0.19 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.45 | +0.33 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.15 | +0.09 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.32 | +0.31 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.72 | +0.44 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.57 | +0.26 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.36 | +0.32 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 20.7 (1y pct 82) · MOVE 94 (1y pct 80). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.092 (2026-12-01)
**Move:** 1w -0.4% · 4w -2.5% (85th pct of 2y 4w moves) · 13w -5.8% · 52w range position 1% (lo 1.091 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.20 [weak] · US_DE10 -0.20 [weak] · FR_DE (missing) · ^STOXX50E -0.25 [weak] · BZ=F -0.03 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -2.6% = BZ=F +0.1% · US_EA2 +0.0% · ^STOXX50E +0.0% · US_DE10 +0.0% · unexplained -2.7%
**Positioning (CFTC EURO FX, 2026-11-24, + = long EURUSD):** lev funds -56,223 (-6% OI, 4w +15,351, 7th pct of 3y) · asset mgrs +150,562 (+16% OI, 4w -22,687, 3rd pct of 3y)
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### USDJPY  `USDJPY=X`  159.8 (2026-12-01)
**Move:** 1w +0.3% · 4w +0.8% (30th pct of 2y 4w moves) · 13w -0.3% · 52w range position 64% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.36 [textbook] · US_JP10 +0.08 [weak] · ^NDX +0.21 [weak] · ^VIX -0.24 [weak] → **in charge: US10Y** (US yields: the carry engine)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual +0.8% = ^NDX -0.3% · US10Y -0.1% · US_JP10 -0.1% · ^VIX -0.0% · unexplained +1.3%
**Positioning (CFTC JAPANESE YEN, 2026-11-24, + = long USDJPY):** lev funds +7,682 (+2% OI, 4w -6,948, 20th pct of 3y) · asset mgrs -90,546 (-19% OI, 4w +645, 10th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 18:50 ET Japan: GDP · 12-07 18:50 ET Japan: GDP Annualized

### GBPUSD  `GBPUSD=X`  1.307 (2026-12-01)
**Move:** 1w -0.3% · 4w -2.7% (91st pct of 2y 4w moves) · 13w -3.3% · 52w range position 5% (lo 1.303 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.23 [weak] · GB10Y -0.25 [weak] · ^GSPC -0.04 [weak] · EURUSD=X +0.86 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.72, n=60):** actual -2.7% = EURUSD=X -2.3% · ^GSPC -0.1% · US_GB10 -0.1% · GB10Y +0.0% · unexplained -0.2%
**Positioning (CFTC BRITISH POUND, 2026-11-24, + = long GBPUSD):** lev funds +26,908 (+10% OI, 4w +9,713, 32nd pct of 3y) · asset mgrs -99,106 (-38% OI, 4w +29,787, 26th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### USDCAD  `USDCAD=X`  1.426 (2026-12-01)
**Move:** 1w -0.1% · 4w +1.8% (77th pct of 2y 4w moves) · 13w +2.6% · 52w range position 88% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.22 [weak] · US_CA2 +0.36 [textbook] · ^GSPC +0.08 [weak] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +1.8% = ^GSPC +0.1% · CL=F -0.0% · US_CA2 +0.0% · unexplained +1.7%
**Positioning (CFTC CANADIAN DOLLAR, 2026-11-24, + = long USDCAD):** lev funds +71,797 (+18% OI, 4w -24,950, 71st pct of 3y) · asset mgrs -8,991 (-2% OI, 4w -10,316, 13th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-04 08:30 ET Canada: Employment Change (cons 20.3K, prev -4.7K) · 12-04 08:30 ET Canada: Full Employment Change

### AUDUSD  `AUDUSD=X`  0.6651 (2026-12-01)
**Move:** 1w +0.3% · 4w -4.6% (95th pct of 2y 4w moves) · 13w -6.9% · 52w range position 11% (lo 0.6574 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.20 [weak] · ^NDX +0.32 [textbook] · GC=F +0.24 [weak] → **in charge: ^NDX** (Global risk proxy)
**Last 20 sessions decomposed (R² 0.09, n=60):** actual -4.7% = ^NDX -0.3% · GC=F +0.1% · HG=F -0.1% · unexplained -4.5%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-11-24, + = long AUDUSD):** lev funds +35,980 (+7% OI, 4w -12,434, 75th pct of 3y) · asset mgrs -177,281 (-36% OI, 4w -52,044, 1st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 22:30 ET Australia: RBA Interest Rate Decision

### NZDUSD  `NZDUSD=X`  0.5442 (2026-12-01)
**Move:** 1w -0.6% · 4w -2.7% (72nd pct of 2y 4w moves) · 13w -7.7% · 52w range position 0% (lo 0.5442 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.60 [textbook] · ^GSPC +0.15 [weak] · US2Y -0.19 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -2.7% = AUDUSD=X -2.4% · ^GSPC -0.0% · US2Y -0.0% · unexplained -0.3%
**Positioning (CFTC NZ DOLLAR, 2026-11-24, + = long NZDUSD):** lev funds -21,072 (-12% OI, 4w +1,482, 12th pct of 3y) · asset mgrs -51,610 (-30% OI, 4w -4,769, 6th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### USDCHF  `USDCHF=X`  0.8398 (2026-12-01)
**Move:** 1w +0.5% · 4w +2.5% (79th pct of 2y 4w moves) · 13w +3.5% · 52w range position 95% (lo 0.7632 / hi 0.8441)
**Drivers (recent corr):** US10Y +0.36 [textbook] · ^VIX -0.06 [weak] · GC=F -0.19 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +2.5% = US10Y -0.1% · GC=F +0.1% · ^VIX -0.0% · unexplained +2.5%
**Positioning (CFTC SWISS FRANC, 2026-11-24, + = long USDCHF):** lev funds +16,802 (+12% OI, 4w -700, 94th pct of 3y) · asset mgrs +9,554 (+7% OI, 4w -15,513, 9th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%) · 12-07 03:00 ET Switzerland: Unemployment Rate n.s.a. · 12-07 03:00 ET Switzerland: Unemployment Rate s.a.


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.222 (2026-12-01)
**Move:** 1w +0.9% · 4w -1.9% (85th pct of 2y 4w moves) · 13w +0.8% · 52w range position 71% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.22 [weak] · ^AXJO -0.04 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -1.9% = HG=F -0.4% · ^AXJO -0.0% · unexplained -1.5%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision

### EURGBP  `EURGBP=X`  0.8351 (2026-12-01)
**Move:** 1w -0.1% · 4w +0.1% (8th pct of 2y 4w moves) · 13w -2.6% · 52w range position 6% (lo 0.8324 / hi 0.8796)
**Drivers (recent corr):** GB10Y -0.08 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.1% = GB10Y +0.0% · unexplained +0.1%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP · 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### EURCHF  `EURCHF=X`  0.917 (2026-12-01)
**Move:** 1w +0.1% · 4w -0.1% (10th pct of 2y 4w moves) · 13w -2.5% · 52w range position 33% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.09 [weak] · FR_DE (missing) · ^VIX +0.09 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -0.1% = ^STOXX50E -0.0% · ^VIX -0.0% · unexplained -0.1%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 03:00 ET Switzerland: Unemployment Rate n.s.a. · 12-07 03:00 ET Switzerland: Unemployment Rate s.a. · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP


## 4. EM FX

### USDMXN  `USDMXN=X`  19.58 (2026-12-01)
**Move:** 1w +0.7% · 4w +4.1% (92nd pct of 2y 4w moves) · 13w +15.2% · 52w range position 96% (lo 16.89 / hi 19.7)
**Drivers (recent corr):** ^VIX +0.27 [weak] · ^GSPC -0.28 [weak] · CL=F +0.36 [INVERTED] · USDBRL=X +0.17 [weak] → **in charge: CL=F** (Oil)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +4.0% = CL=F -1.1% · ^GSPC +0.5% · USDBRL=X +0.1% · ^VIX +0.0% · unexplained +4.4%
**Positioning (CFTC MEXICAN PESO, 2026-11-24, + = long USDMXN):** lev funds -56,317 (-18% OI, 4w +12,018, 20th pct of 3y) · asset mgrs +38,322 (+12% OI, 4w +13,121, 99th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### USDBRL  `USDBRL=X`  5.559 (2026-12-01)
**Move:** 1w -5.8% · 4w +1.3% (38th pct of 2y 4w moves) · 13w +7.9% · 52w range position 64% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.27 [weak] · HG=F -0.28 [weak] · EWZ -0.43 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +1.3% = EWZ -1.3% · HG=F -0.3% · ^VIX +0.0% · unexplained +2.9%
**Positioning (CFTC BRAZILIAN REAL, 2026-11-24, + = long USDBRL):** lev funds -23,952 (-18% OI, 4w -16,352, 4th pct of 3y) · asset mgrs -18,766 (-14% OI, 4w +33,244, 70th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### USDZAR  `USDZAR=X`  17.34 (2026-12-01)
**Move:** 1w -1.2% · 4w +4.5% (91st pct of 2y 4w moves) · 13w +7.3% · 52w range position 89% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.65 [textbook] · ^VIX +0.39 [textbook] · HG=F -0.57 [textbook] → **in charge: GC=F** (Gold / precious metals exporter)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +4.4% = GC=F +0.5% · HG=F +0.3% · ^VIX -0.0% · unexplained +3.5%
**Positioning (CFTC SO AFRICAN RAND, 2026-11-24, + = long USDZAR):** lev funds -8,228 (-22% OI, 4w -2,966, 7th pct of 3y) · asset mgrs -7,219 (-19% OI, 4w +9,640, 72nd pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### USDKRW  `USDKRW=X`  1,327 (2026-12-01)
**Move:** 1w -1.2% · 4w -1.2% (42nd pct of 2y 4w moves) · 13w -3.4% · 52w range position 1% (lo 1,324 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.45 [textbook] · SOXX -0.44 [textbook] · DX-Y.NYB +0.03 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -1.2% = SOXX +0.3% · DX-Y.NYB +0.1% · ^KS11 -0.0% · unexplained -1.7%
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.34 (2026-12-01)
**Move:** 1w -0.2% · 4w +0.0% (8th pct of 2y 4w moves) · 13w +0.6% · 52w range position 59% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.12 [weak] · EURPLN=X +0.69 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual +0.0% = EURPLN=X +0.3% · ^STOXX50E +0.0% · unexplained -0.2%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP

### EURPLN  `EURPLN=X`  4.452 (2026-12-01)
**Move:** 1w -0.1% · 4w +1.0% (77th pct of 2y 4w moves) · 13w +2.8% · 52w range position 92% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.30 [weak] · ^VIX +0.39 [textbook] → **in charge: ^VIX** (Risk)
**Last 20 sessions decomposed (R² 0.11, n=60):** actual +1.0% = ^STOXX50E +0.0% · ^VIX -0.0% · unexplained +1.0%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP


## 6. Equities

### S&P 500  `^GSPC`  7,345 (2026-12-01)
**Move:** 1w +2.0% · 4w -3.0% (60th pct of 2y 4w moves) · 13w -3.8% · 52w range position 68% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.40 [INVERTED] · HYG_TLT +0.46 [textbook] · DX-Y.NYB +0.15 [weak] · CL=F -0.54 [textbook] · ^VIX -0.97 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual -3.0% = CL=F +0.3% · HYG_TLT -0.3% · DX-Y.NYB +0.2% · US10Y +0.1% · ^VIX +0.0% · unexplained -3.4%
**Positioning (CFTC E-MINI S&P 500, 2026-11-24, + = long S&P 500):** lev funds -232,437 (-11% OI, 4w +168,167, 95th pct of 3y) · asset mgrs +916,550 (+42% OI, 4w -6,899, 41st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Nasdaq 100  `^NDX`  27,065 (2026-12-01)
**Move:** 1w +3.2% · 4w -4.0% (57th pct of 2y 4w moves) · 13w -6.9% · 52w range position 50% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.43 [INVERTED] · SOXX +0.96 [textbook] · HYG_TLT +0.45 [textbook] · BTC-USD +0.72 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -4.0% = SOXX -4.7% · BTC-USD -2.8% · HYG_TLT -0.5% · US10Y +0.2% · unexplained +3.8%
**Positioning (CFTC NASDAQ MINI, 2026-11-24, + = long Nasdaq 100):** lev funds -8,937 (-3% OI, 4w -11,238, 86th pct of 3y) · asset mgrs +86,470 (+27% OI, 4w +21,089, 87th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Russell 2000  `^RUT`  2,751 (2026-12-01)
**Move:** 1w +2.5% · 4w -2.2% (30th pct of 2y 4w moves) · 13w -5.8% · 52w range position 52% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.35 [INVERTED] · HYG_TLT +0.34 [textbook] · ^GSPC +0.94 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -2.2% = ^GSPC -2.9% · US2Y -0.1% · HYG_TLT +0.0% · unexplained +0.7%
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Euro Stoxx 50  `^STOXX50E`  6,125 (2026-12-01)
**Move:** 1w +2.0% · 4w -0.3% (6th pct of 2y 4w moves) · 13w -3.8% · 52w range position 59% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.71 [textbook] · BZ=F -0.52 [textbook] · EURUSD=X -0.25 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.45, n=60):** actual -0.3% = ^GSPC -1.4% · BZ=F +1.3% · EURUSD=X +0.2% · unexplained -0.5%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP

### CAC 40  `^FCHI`  8,186 (2026-12-01)
**Move:** 1w +1.8% · 4w +2.1% (46th pct of 2y 4w moves) · 13w -1.4% · 52w range position 49% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.95 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +2.0% = ^STOXX50E -0.2% · unexplained +2.3%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP

### DAX  `^GDAXI`  25,564 (2026-12-01)
**Move:** 1w +2.2% · 4w -1.2% (23rd pct of 2y 4w moves) · 13w -1.6% · 52w range position 73% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.51 [INVERTED] · ^GSPC +0.67 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -1.2% = ^GSPC -1.5% · DE10Y -0.0% · unexplained +0.4%
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP

### FTSE 100  `^FTSE`  10,729 (2026-12-01)
**Move:** 1w +2.5% · 4w +0.8% (23rd pct of 2y 4w moves) · 13w -0.6% · 52w range position 86% (lo 9,642 / hi 10,911)
**Drivers (recent corr):** BZ=F -0.43 [INVERTED] · GBPUSD=X +0.08 [weak] · GB10Y -0.04 [weak] → **in charge: BZ=F** (Energy-heavy index)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual +0.8% = BZ=F +0.7% · GB10Y +0.4% · GBPUSD=X -0.0% · unexplained -0.2%
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### Nikkei 225  `^N225`  60,356 (2026-12-01)
**Move:** 1w +2.9% · 4w -4.3% (45th pct of 2y 4w moves) · 13w -8.8% · 52w range position 49% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X +0.11 [weak] · ^NDX +0.71 [textbook] · SOXX +0.73 [textbook] → **in charge: SOXX** (Chips (prior US day))
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -4.4% = SOXX -1.7% · ^NDX -0.7% · USDJPY=X -0.3% · unexplained -1.8%
**This week:** 12-07 18:50 ET Japan: GDP · 12-07 18:50 ET Japan: GDP Annualized · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand · 12-07 18:50 ET Japan: GDP Price Index · 12-07 18:50 ET Japan: GDP Private Consumption

### KOSPI  `^KS11`  5,285 (2026-12-01)
**Move:** 1w +5.6% · 4w -6.4% (49th pct of 2y 4w moves) · 13w -22.7% · 52w range position 25% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.80 [textbook] · ^NDX +0.72 [textbook] → **in charge: SOXX** (Memory / AI hardware (prior US day))
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -6.7% = SOXX -6.7% · ^NDX +2.4% · unexplained -2.4%

### Hang Seng  `^HSI`  22,801 (2026-12-01)
**Move:** 1w +2.6% · 4w -3.1% (48th pct of 2y 4w moves) · 13w -10.0% · 52w range position 14% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.21 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -3.1% = ^NDX -0.1% · unexplained -3.0%

### ASX 200  `^AXJO`  8,998 (2026-12-01)
**Move:** 1w +3.1% · 4w +1.3% (26th pct of 2y 4w moves) · 13w -0.8% · 52w range position 70% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.59 [textbook] · ^GSPC +0.67 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +1.2% = HG=F -2.8% · ^GSPC -0.6% · unexplained +4.7%
**This week:** 12-07 22:30 ET Australia: RBA Interest Rate Decision


## 7. Rates

### US 2y  `US2Y`  4.76% (2026-12-01)
**Move:** 1w +4bp · 4w +1bp (8th pct of 2y 4w moves) · 13w +20bp · 52w range position 79% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.02 [weak] · ^GSPC +0.49 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.11, n=60):** actual +1bp = ^GSPC -5bp · CL=F -2bp · unexplained +9bp
**Positioning (CFTC UST 2Y NOTE, 2026-11-24, + = long US 2y):** lev funds +1,144,896 (+27% OI, 4w -212,762, 1st pct of 3y) · asset mgrs -1,626,939 (-39% OI, 4w +210,552, 83rd pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### US 10y  `US10Y`  4.92% (2026-12-01)
**Move:** 1w +2bp · 4w -3bp (15th pct of 2y 4w moves) · 13w +13bp · 52w range position 71% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.10 [weak] · ^NDX +0.43 [INVERTED] · T10YIE (missing) · DE10Y +0.35 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.20, n=60):** actual -3bp = ^NDX -4bp · CL=F -4bp · DE10Y -2bp · unexplained +7bp
**Positioning (CFTC UST 10Y NOTE, 2026-11-24, + = long US 10y):** lev funds +2,566,916 (+39% OI, 4w +339,641, 100th pct of 3y) · asset mgrs -3,333,092 (-51% OI, 4w -332,928, 1st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### US 30y  `US30Y`  5.30% (2026-12-01)
**Move:** 1w +1bp · 4w -2bp (14th pct of 2y 4w moves) · 13w +3bp · 52w range position 65% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.92 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.76, n=60):** actual -2bp = US2Y +1bp · unexplained -3bp
**Positioning (CFTC UST BOND, 2026-11-24, + = long US 30y):** lev funds +90,455 (+5% OI, 4w -59,938, 1st pct of 3y) · asset mgrs -309,784 (-16% OI, 4w +74,197, 100th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Bund 10y  `DE10Y`  3.31% (2026-12-01)
**Move:** 1w +0bp · 4w -4bp (23rd pct of 2y 4w moves) · 13w +3bp · 52w range position 64% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.35 [textbook] · BZ=F -0.24 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -4bp = BZ=F +2bp · US10Y -1bp · unexplained -6bp
**This week:** 12-04 05:00 ET Italy: Italian Retail Sales (cons 0.1%, prev 0.1%) · 12-04 05:00 ET Euro Zone: Retail Sales (cons 0.4%, prev -0.7%) · 12-07 05:00 ET Euro Zone: Employment Change · 12-07 05:00 ET Euro Zone: GDP

### Gilt 10y  `GB10Y`  5.16% (2026-12-01)
**Move:** 1w -2bp · 4w -7bp (32nd pct of 2y 4w moves) · 13w -4bp · 52w range position 72% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.75 [textbook] · GBPUSD=X -0.25 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual -7bp = US10Y -2bp · GBPUSD=X +0bp · unexplained -5bp
**This week:** 12-07 19:01 ET United Kingdom: BRC Retail Sales Monitor

### JGB 10y  `JP10Y`  2.71% (2026-12-01)
**Move:** 1w -7bp · 4w -11bp (46th pct of 2y 4w moves) · 13w -28bp · 52w range position 68% (lo 1.864 / hi 3.111)
**Drivers (recent corr):** US10Y +0.63 [textbook] · USDJPY=X +0.61 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.45, n=60):** actual -11bp = USDJPY=X +4bp · US10Y +1bp · unexplained -16bp
**This week:** 12-07 18:50 ET Japan: GDP · 12-07 18:50 ET Japan: GDP Annualized · 12-07 18:50 ET Japan: GDP Capital Expenditure · 12-07 18:50 ET Japan: GDP External Demand · 12-07 18:50 ET Japan: GDP Price Index · 12-07 18:50 ET Japan: GDP Private Consumption

### Canada 10y  `CA10Y`  3.69% (2026-12-01)
**Move:** 1w +2bp · 4w -8bp (35th pct of 2y 4w moves) · 13w -6bp · 52w range position 65% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.92 [textbook] · CL=F +0.24 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.76, n=60):** actual -8bp = CL=F -3bp · US10Y -2bp · unexplained -3bp
**This week:** 12-04 08:30 ET Canada: Employment Change (cons 20.3K, prev -4.7K) · 12-04 08:30 ET Canada: Full Employment Change · 12-04 08:30 ET Canada: Part Time Employment Change · 12-04 08:30 ET Canada: Unemployment Rate (cons 6.7%, prev 6.7%)

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  83.31 (2026-12-01)
**Move:** 1w +1.5% · 4w -13.3% (78th pct of 2y 4w moves) · 13w -8.5% · 52w range position 49% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.57 [textbook] · ^GSPC -0.54 [INVERTED] · HG=F -0.26 [weak] · DX-Y.NYB +0.11 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.28, n=60):** actual -14.3% = HG=F +4.8% · XLE -4.3% · ^GSPC +1.8% · DX-Y.NYB -0.5% · unexplained -16.2%
**Positioning (CFTC WTI-PHYSICAL, 2026-11-24, + = long WTI crude):** managed money +11,914 (+1% OI, 4w -19,214, 9th pct of 3y) · producers +380,687 (+21% OI, 4w +14,295, 97th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Gold  `GC=F`  3,679 (2026-12-01)
**Move:** 1w +3.3% · 4w -6.6% (67th pct of 2y 4w moves) · 13w -16.7% · 52w range position 9% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.04 [weak] · SI=F +0.91 [textbook] · BTC-USD +0.61 [textbook] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.80, n=60):** actual -6.9% = SI=F -5.4% · DX-Y.NYB -0.4% · BTC-USD +0.3% · unexplained -1.4%
**Positioning (CFTC GOLD, 2026-11-24, + = long Gold):** managed money +101,411 (+27% OI, 4w -4,151, 19th pct of 3y) · producers -7,121 (-2% OI, 4w +2,453, 99th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Silver  `SI=F`  44.26 (2026-12-01)
**Move:** 1w +8.6% · 4w -10.7% (64th pct of 2y 4w moves) · 13w -31.6% · 52w range position 6% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.91 [textbook] · HG=F +0.85 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -11.4% = GC=F -9.1% · HG=F -6.4% · unexplained +4.1%
**Positioning (CFTC SILVER, 2026-11-24, + = long Silver):** managed money -915 (-1% OI, 4w -4,236, 3rd pct of 3y) · producers -10,671 (-9% OI, 4w +4,560, 99th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Copper  `HG=F`  5.617 (2026-12-01)
**Move:** 1w +4.7% · 4w -11.9% (88th pct of 2y 4w moves) · 13w -13.6% · 52w range position 28% (lo 5.161 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.59 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual -12.7% = ^GSPC -1.8% · unexplained -10.9%
**Positioning (CFTC COPPER- #1, 2026-11-24, + = long Copper):** managed money +23,581 (+8% OI, 4w -16,994, 36th pct of 3y) · producers -27,135 (-9% OI, 4w +38,108, 96th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)

### Nat gas (US)  `NG=F`  3.429 (2026-12-01)
**Move:** 1w +3.2% · 4w +18.4% (82nd pct of 2y 4w moves) · 13w +16.0% · 52w range position 18% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.03 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +16.9% = CL=F -1.2% · unexplained +18.1%
**Positioning (CFTC NAT GAS NYME, 2026-11-24, + = long Nat gas (US)):** managed money -240,300 (-15% OI, 4w -33,983, 1st pct of 3y) · producers +18,368 (+1% OI, 4w +21,884, 96th pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)


## 9. Crypto

### Bitcoin  `BTC-USD`  61,344 (2026-12-01)
**Move:** 1w +2.7% · 4w -20.7% (88th pct of 2y 4w moves) · 13w -20.7% · 52w range position 7% (lo 58,559 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.72 [textbook] · DX-Y.NYB -0.06 [weak] · GC=F +0.61 [textbook] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual -23.2% = ^NDX -3.2% · DX-Y.NYB -2.6% · GC=F -0.4% · unexplained -16.9%
**Positioning (CFTC BITCOIN, 2026-11-24, + = long Bitcoin):** lev funds -941 (-6% OI, 4w +3,038, 100th pct of 3y) · asset mgrs +1,205 (+7% OI, 4w -1,549, 1st pct of 3y)
**This week:** 12-04 08:30 ET United States: Nonfarm Payrolls (cons 92K, prev 165K) · 12-04 08:30 ET United States: Private Nonfarm Payrolls (cons 85K, prev 159K) · 12-04 08:30 ET United States: U6 Unemployment Rate · 12-04 08:30 ET United States: Unemployment Rate (cons 4.1%, prev 4.1%)


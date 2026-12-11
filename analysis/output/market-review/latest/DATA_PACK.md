# Market Review Data Pack: 2026-12-11

Fetched 2026-12-11T11:46:46+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.19 | +0.06 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.57 | +0.19 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.58 | +0.32 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.15 | -0.06 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.21 | +0.38 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.45 | +0.60 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.58 | +0.33 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.36 | +0.33 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 25.7 (1y pct 93) · MOVE 86 (1y pct 75). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.083 (2026-12-11)
**Move:** 1w +0.2% · 4w -2.0% (72nd pct of 2y 4w moves) · 13w -6.7% · 52w range position 2% (lo 1.081 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.15 [weak] · US_DE10 -0.05 [weak] · FR_DE (missing) · ^STOXX50E -0.18 [weak] · BZ=F +0.19 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -2.0% = US_EA2 +0.2% · BZ=F +0.1% · ^STOXX50E +0.0% · US_DE10 +0.0% · unexplained -2.3%
**Positioning (CFTC EURO FX, 2026-12-01, + = long EURUSD):** lev funds -62,701 (-7% OI, 4w +15,858, 5th pct of 3y) · asset mgrs +188,237 (+21% OI, 4w +43,312, 13th pct of 3y)
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%)

### USDJPY  `USDJPY=X`  161.2 (2026-12-11)
**Move:** 1w +0.2% · 4w +0.8% (32nd pct of 2y 4w moves) · 13w +4.4% · 52w range position 77% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.36 [textbook] · US_JP10 +0.47 [textbook] · ^NDX -0.04 [weak] · ^VIX +0.05 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +0.8% = ^NDX -0.7% · US10Y -0.4% · ^VIX +0.3% · US_JP10 +0.0% · unexplained +1.6%
**Positioning (CFTC JAPANESE YEN, 2026-12-01, + = long USDJPY):** lev funds +25,512 (+6% OI, 4w +10,695, 34th pct of 3y) · asset mgrs -53,047 (-12% OI, 4w +26,340, 34th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%)

### GBPUSD  `GBPUSD=X`  1.296 (2026-12-11)
**Move:** 1w -0.0% · 4w -2.0% (74th pct of 2y 4w moves) · 13w -4.1% · 52w range position 0% (lo 1.296 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.12 [weak] · GB10Y -0.04 [weak] · ^GSPC +0.00 [weak] · EURUSD=X +0.84 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.76, n=60):** actual -2.1% = EURUSD=X -1.8% · ^GSPC -0.3% · GB10Y +0.1% · US_GB10 +0.0% · unexplained -0.0%
**Positioning (CFTC BRITISH POUND, 2026-12-01, + = long GBPUSD):** lev funds +20,693 (+7% OI, 4w -5,970, 22nd pct of 3y) · asset mgrs -94,585 (-34% OI, 4w +26,578, 27th pct of 3y)
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI · 12-16 02:00 ET United Kingdom: CPI · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### USDCAD  `USDCAD=X`  1.435 (2026-12-11)
**Move:** 1w +0.5% · 4w +0.6% (29th pct of 2y 4w moves) · 13w +3.7% · 52w range position 98% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.46 [textbook] · US_CA2 +0.44 [textbook] · ^GSPC -0.04 [weak] → **in charge: CL=F** (Oil: Canada exports it (terms of trade))
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +0.6% = ^GSPC +0.2% · US_CA2 -0.2% · CL=F +0.1% · unexplained +0.5%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-01, + = long USDCAD):** lev funds +64,356 (+18% OI, 4w -21,946, 62nd pct of 3y) · asset mgrs +28,119 (+8% OI, 4w +44,572, 29th pct of 3y)
**This week:** 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-18 08:30 ET Canada: Core Retail Sales

### AUDUSD  `AUDUSD=X`  0.6539 (2026-12-11)
**Move:** 1w -1.2% · 4w -3.9% (93rd pct of 2y 4w moves) · 13w -8.6% · 52w range position 0% (lo 0.6539 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.30 [weak] · ^NDX +0.21 [weak] · GC=F +0.13 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual -4.0% = HG=F -0.5% · ^NDX -0.4% · GC=F +0.1% · unexplained -3.3%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-01, + = long AUDUSD):** lev funds +9,621 (+2% OI, 4w -40,485, 62nd pct of 3y) · asset mgrs -137,560 (-28% OI, 4w -6,780, 3rd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-16 19:30 ET Australia: Employment Change · 12-16 19:30 ET Australia: Full Employment Change · 12-16 19:30 ET Australia: Unemployment Rate

### NZDUSD  `NZDUSD=X`  0.5396 (2026-12-11)
**Move:** 1w +0.1% · 4w -2.7% (72nd pct of 2y 4w moves) · 13w -7.0% · 52w range position 1% (lo 0.5389 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.62 [textbook] · ^GSPC -0.04 [weak] · US2Y -0.17 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -2.7% = AUDUSD=X -2.3% · US2Y +0.2% · ^GSPC +0.0% · unexplained -0.6%
**Positioning (CFTC NZ DOLLAR, 2026-12-01, + = long NZDUSD):** lev funds -19,007 (-11% OI, 4w +4,147, 15th pct of 3y) · asset mgrs -50,356 (-30% OI, 4w -3,656, 9th pct of 3y)
**This week:** 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-16 16:45 ET New Zealand: GDP

### USDCHF  `USDCHF=X`  0.8582 (2026-12-11)
**Move:** 1w +0.6% · 4w +2.7% (82nd pct of 2y 4w moves) · 13w +5.5% · 52w range position 100% (lo 0.7632 / hi 0.8582)
**Drivers (recent corr):** US10Y +0.33 [textbook] · ^VIX +0.08 [weak] · GC=F +0.05 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +2.6% = US10Y -0.8% · ^VIX +0.1% · GC=F -0.0% · unexplained +3.3%
**Positioning (CFTC SWISS FRANC, 2026-12-01, + = long USDCHF):** lev funds +12,055 (+9% OI, 4w -4,790, 76th pct of 3y) · asset mgrs +14,627 (+11% OI, 4w -6,226, 13th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.212 (2026-12-11)
**Move:** 1w -1.4% · 4w -1.3% (65th pct of 2y 4w moves) · 13w -1.7% · 52w range position 62% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.39 [textbook] · ^AXJO +0.22 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -1.3% = HG=F -0.5% · ^AXJO +0.0% · unexplained -0.8%
**This week:** 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP · 12-16 16:45 ET New Zealand: GDP · 12-16 16:45 ET New Zealand: GDP Annual Average · 12-16 16:45 ET New Zealand: GDP Expenditure · 12-16 19:30 ET Australia: Employment Change

### EURGBP  `EURGBP=X`  0.8356 (2026-12-11)
**Move:** 1w +0.2% · 4w +0.1% (7th pct of 2y 4w moves) · 13w -2.8% · 52w range position 7% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.19 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.1% = GB10Y -0.0% · unexplained +0.1%
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-16 02:00 ET United Kingdom: Core CPI · 12-16 02:00 ET United Kingdom: CPI · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%)

### EURCHF  `EURCHF=X`  0.9292 (2026-12-11)
**Move:** 1w +0.8% · 4w +0.6% (47th pct of 2y 4w moves) · 13w -1.6% · 52w range position 61% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.00 [weak] · FR_DE (missing) · ^VIX +0.28 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual +0.6% = ^STOXX50E -0.4% · ^VIX +0.1% · unexplained +0.9%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision


## 4. EM FX

### USDMXN  `USDMXN=X`  19.92 (2026-12-11)
**Move:** 1w +1.1% · 4w +7.1% (99th pct of 2y 4w moves) · 13w +17.3% · 52w range position 100% (lo 16.89 / hi 19.92)
**Drivers (recent corr):** ^VIX +0.01 [weak] · ^GSPC -0.05 [weak] · CL=F -0.09 [weak] · USDBRL=X +0.19 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +6.9% = CL=F -1.0% · ^GSPC +0.9% · ^VIX -0.2% · USDBRL=X +0.2% · unexplained +7.0%
**Positioning (CFTC MEXICAN PESO, 2026-12-01, + = long USDMXN):** lev funds -59,153 (-19% OI, 4w +12,228, 17th pct of 3y) · asset mgrs +37,893 (+12% OI, 4w +1,544, 98th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDBRL  `USDBRL=X`  5.763 (2026-12-11)
**Move:** 1w +1.9% · 4w +2.2% (54th pct of 2y 4w moves) · 13w +12.9% · 52w range position 83% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.28 [weak] · HG=F -0.24 [weak] · EWZ -0.47 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +2.2% = EWZ +1.8% · HG=F -0.2% · ^VIX -0.0% · unexplained +0.5%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-01, + = long USDBRL):** lev funds -24,854 (-22% OI, 4w +13,759, 4th pct of 3y) · asset mgrs -23,188 (-21% OI, 4w +26,691, 69th pct of 3y)
**This week:** 12-15 06:00 ET Brazil: BCB Copom Meeting Minutes · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDZAR  `USDZAR=X`  17.45 (2026-12-11)
**Move:** 1w +0.5% · 4w +4.1% (88th pct of 2y 4w moves) · 13w +7.7% · 52w range position 95% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.56 [textbook] · ^VIX +0.31 [textbook] · HG=F -0.61 [textbook] → **in charge: HG=F** (Metals)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual +4.1% = HG=F +0.5% · ^VIX +0.3% · GC=F +0.2% · unexplained +3.0%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-01, + = long USDZAR):** lev funds -12,446 (-31% OI, 4w -6,129, 3rd pct of 3y) · asset mgrs -3,335 (-8% OI, 4w +11,188, 84th pct of 3y)
**This week:** 12-15 03:00 ET South Africa: Core CPI · 12-15 03:00 ET South Africa: CPI · 12-15 08:00 ET South Africa: Interest Rate Decision · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDKRW  `USDKRW=X`  1,324 (2026-12-11)
**Move:** 1w +0.6% · 4w -0.8% (28th pct of 2y 4w moves) · 13w -1.8% · 52w range position 5% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.32 [textbook] · SOXX -0.09 [weak] · DX-Y.NYB +0.07 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -0.8% = SOXX +0.5% · DX-Y.NYB +0.1% · ^KS11 +0.0% · unexplained -1.4%
**This week:** 12-15 18:00 ET South Korea: Unemployment Rate · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.49 (2026-12-11)
**Move:** 1w +0.7% · 4w +0.4% (60th pct of 2y 4w moves) · 13w +1.0% · 52w range position 90% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.14 [weak] · EURPLN=X +0.61 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.37, n=60):** actual +0.4% = EURPLN=X +0.4% · ^STOXX50E -0.0% · unexplained +0.0%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision

### EURPLN  `EURPLN=X`  4.467 (2026-12-11)
**Move:** 1w +0.8% · 4w +1.5% (91st pct of 2y 4w moves) · 13w +3.3% · 52w range position 97% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.27 [weak] · ^VIX +0.25 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +1.5% = ^STOXX50E +0.3% · ^VIX +0.1% · unexplained +1.1%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision


## 6. Equities

### S&P 500  `^GSPC`  7,047 (2026-12-11)
**Move:** 1w -3.4% · 4w -6.8% (90th pct of 2y 4w moves) · 13w -8.0% · 52w range position 48% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.54 [INVERTED] · HYG_TLT +0.59 [textbook] · DX-Y.NYB +0.15 [weak] · CL=F -0.21 [weak] · ^VIX -0.98 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual -7.1% = ^VIX -2.7% · HYG_TLT -1.3% · US10Y +0.7% · CL=F +0.4% · DX-Y.NYB +0.2% · unexplained -4.3%
**Positioning (CFTC E-MINI S&P 500, 2026-12-01, + = long S&P 500):** lev funds -248,360 (-12% OI, 4w +123,958, 91st pct of 3y) · asset mgrs +931,356 (+44% OI, 4w +2,772, 49th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Nasdaq 100  `^NDX`  25,980 (2026-12-11)
**Move:** 1w -3.4% · 4w -7.0% (80th pct of 2y 4w moves) · 13w -11.5% · 52w range position 37% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.57 [INVERTED] · SOXX +0.95 [textbook] · HYG_TLT +0.58 [textbook] · BTC-USD +0.45 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -7.3% = SOXX -6.1% · HYG_TLT -2.6% · BTC-USD -1.9% · US10Y +1.5% · unexplained +1.9%
**Positioning (CFTC NASDAQ MINI, 2026-12-01, + = long Nasdaq 100):** lev funds -18,061 (-6% OI, 4w -28,134, 76th pct of 3y) · asset mgrs +82,414 (+26% OI, 4w +9,277, 76th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Russell 2000  `^RUT`  2,653 (2026-12-11)
**Move:** 1w -4.3% · 4w -4.9% (68th pct of 2y 4w moves) · 13w -8.6% · 52w range position 37% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.49 [INVERTED] · HYG_TLT +0.51 [textbook] · ^GSPC +0.92 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -5.1% = ^GSPC -6.9% · US2Y +0.9% · HYG_TLT +0.1% · unexplained +0.8%
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Euro Stoxx 50  `^STOXX50E`  6,013 (2026-12-11)
**Move:** 1w -3.0% · 4w -5.8% (86th pct of 2y 4w moves) · 13w -4.9% · 52w range position 49% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.71 [textbook] · BZ=F -0.12 [weak] · EURUSD=X -0.18 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual -6.0% = ^GSPC -3.4% · BZ=F +0.6% · EURUSD=X -0.0% · unexplained -3.2%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision

### CAC 40  `^FCHI`  8,150 (2026-12-11)
**Move:** 1w -2.4% · 4w -2.6% (53rd pct of 2y 4w moves) · 13w -0.4% · 52w range position 46% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual -2.6% = ^STOXX50E -4.5% · unexplained +1.8%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision

### DAX  `^GDAXI`  25,127 (2026-12-11)
**Move:** 1w -3.1% · 4w -6.1% (85th pct of 2y 4w moves) · 13w -1.7% · 52w range position 63% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.46 [INVERTED] · ^GSPC +0.68 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -6.3% = ^GSPC -3.3% · DE10Y -0.4% · unexplained -2.6%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision

### FTSE 100  `^FTSE`  10,752 (2026-12-11)
**Move:** 1w -2.0% · 4w -1.4% (36th pct of 2y 4w moves) · 13w +1.0% · 52w range position 83% (lo 9,649 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.03 [weak] · GBPUSD=X +0.09 [weak] · GB10Y +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -1.4% = GB10Y +0.7% · BZ=F +0.5% · GBPUSD=X -0.3% · unexplained -2.2%
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI · 12-16 02:00 ET United Kingdom: CPI · 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.00%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes

### Nikkei 225  `^N225`  57,565 (2026-12-11)
**Move:** 1w -4.0% · 4w -5.9% (60th pct of 2y 4w moves) · 13w -10.1% · 52w range position 37% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.35 [INVERTED] · ^NDX +0.57 [textbook] · SOXX +0.52 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.31, n=60):** actual -6.0% = ^NDX -3.5% · SOXX -1.4% · USDJPY=X -0.5% · unexplained -0.7%
**This week:** 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%) · 12-18 01:30 ET Japan: BoJ Press Conference

### KOSPI  `^KS11`  5,064 (2026-12-11)
**Move:** 1w -3.4% · 4w -4.3% (34th pct of 2y 4w moves) · 13w -26.7% · 52w range position 21% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.62 [textbook] · ^NDX +0.65 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -4.4% = SOXX -8.6% · ^NDX +1.9% · unexplained +2.4%
**This week:** 12-15 18:00 ET South Korea: Unemployment Rate

### Hang Seng  `^HSI`  22,227 (2026-12-11)
**Move:** 1w -0.2% · 4w -6.0% (76th pct of 2y 4w moves) · 13w -10.4% · 52w range position 4% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.02 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -6.2% = ^NDX -0.1% · unexplained -6.0%
**This week:** 12-14 21:00 ET China: Retail Sales · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate · 12-14 21:00 ET China: NBS Press Conference · 12-17 03:30 ET Hong Kong: Unemployment Rate

### ASX 200  `^AXJO`  8,875 (2026-12-11)
**Move:** 1w -3.1% · 4w -2.3% (51st pct of 2y 4w moves) · 13w +1.5% · 52w range position 56% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.57 [textbook] · ^GSPC +0.75 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.40, n=60):** actual -2.3% = ^GSPC -2.1% · HG=F -1.7% · unexplained +1.5%
**This week:** 12-16 19:30 ET Australia: Employment Change · 12-16 19:30 ET Australia: Full Employment Change · 12-16 19:30 ET Australia: Unemployment Rate


## 7. Rates

### US 2y  `US2Y`  4.78% (2026-12-11)
**Move:** 1w -8bp · 4w -21bp (73rd pct of 2y 4w moves) · 13w -2bp · 52w range position 80% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.13 [weak] · ^GSPC +0.62 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual -21bp = ^GSPC -14bp · CL=F -5bp · unexplained -2bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-01, + = long US 2y):** lev funds +1,174,419 (+29% OI, 4w -276,473, 2nd pct of 3y) · asset mgrs -1,619,276 (-40% OI, 4w +257,336, 85th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### US 10y  `US10Y`  4.93% (2026-12-11)
**Move:** 1w -9bp · 4w -22bp (80th pct of 2y 4w moves) · 13w -5bp · 52w range position 72% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.19 [weak] · ^NDX +0.57 [INVERTED] · T10YIE (missing) · DE10Y +0.53 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -22bp = ^NDX -9bp · DE10Y -8bp · CL=F -6bp · unexplained +1bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-01, + = long US 10y):** lev funds +2,468,464 (+39% OI, 4w +206,154, 97th pct of 3y) · asset mgrs -3,246,975 (-52% OI, 4w -216,739, 2nd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### US 30y  `US30Y`  5.30% (2026-12-11)
**Move:** 1w -7bp · 4w -18bp (74th pct of 2y 4w moves) · 13w -5bp · 52w range position 65% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.92 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual -18bp = US2Y -14bp · unexplained -4bp
**Positioning (CFTC UST BOND, 2026-12-01, + = long US 30y):** lev funds +102,561 (+5% OI, 4w -63,696, 1st pct of 3y) · asset mgrs -328,140 (-17% OI, 4w +87,239, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Bund 10y  `DE10Y`  3.18% (2026-12-11)
**Move:** 1w -11bp · 4w -23bp (85th pct of 2y 4w moves) · 13w -35bp · 52w range position 51% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.53 [textbook] · BZ=F +0.04 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.07, n=60):** actual -23bp = US10Y -4bp · BZ=F +1bp · unexplained -20bp
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision

### Gilt 10y  `GB10Y`  5.12% (2026-12-11)
**Move:** 1w -5bp · 4w -21bp (78th pct of 2y 4w moves) · 13w -23bp · 52w range position 68% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.66 [textbook] · GBPUSD=X -0.04 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.45, n=60):** actual -21bp = US10Y -11bp · GBPUSD=X +4bp · unexplained -14bp
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI · 12-16 02:00 ET United Kingdom: CPI · 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.00%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes

### JGB 10y  `JP10Y`  2.68% (2026-12-11)
**Move:** 1w -10bp · 4w -22bp (88th pct of 2y 4w moves) · 13w -31bp · 52w range position 63% (lo 1.956 / hi 3.111)
**Drivers (recent corr):** US10Y +0.41 [textbook] · USDJPY=X +0.46 [textbook] → **in charge: USDJPY=X** (Weak yen -> BoJ pressure)
**Last 20 sessions decomposed (R² 0.50, n=60):** actual -22bp = US10Y -5bp · USDJPY=X +3bp · unexplained -20bp
**This week:** 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%) · 12-18 01:30 ET Japan: BoJ Press Conference

### Canada 10y  `CA10Y`  3.62% (2026-12-11)
**Move:** 1w -15bp · 4w -23bp (86th pct of 2y 4w moves) · 13w -33bp · 52w range position 57% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.90 [textbook] · CL=F +0.19 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.75, n=60):** actual -23bp = US10Y -16bp · CL=F -3bp · unexplained -4bp
**This week:** 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI · 12-18 08:30 ET Canada: Core Retail Sales · 12-18 08:30 ET Canada: Retail Sales (cons -1.5%, prev 0.8%)

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  77.32 (2026-12-11)
**Move:** 1w -7.0% · 4w -12.7% (78th pct of 2y 4w moves) · 13w -22.7% · 52w range position 38% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.58 [textbook] · ^GSPC -0.21 [weak] · HG=F -0.12 [weak] · DX-Y.NYB -0.02 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.30, n=60):** actual -13.6% = XLE -4.0% · ^GSPC +3.9% · HG=F +2.5% · DX-Y.NYB +0.7% · unexplained -16.6%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-01, + = long WTI crude):** managed money +11,962 (+1% OI, 4w -9,766, 10th pct of 3y) · producers +388,686 (+21% OI, 4w +19,339, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Gold  `GC=F`  3,757 (2026-12-11)
**Move:** 1w -0.7% · 4w -3.3% (36th pct of 2y 4w moves) · 13w -14.8% · 52w range position 13% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.19 [weak] · SI=F +0.93 [textbook] · BTC-USD +0.15 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -3.4% = SI=F -5.0% · BTC-USD +0.8% · DX-Y.NYB -0.5% · unexplained +1.4%
**Positioning (CFTC GOLD, 2026-12-01, + = long Gold):** managed money +92,294 (+26% OI, 4w -11,320, 10th pct of 3y) · producers -545 (-0% OI, 4w +8,367, 100th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Silver  `SI=F`  44.31 (2026-12-11)
**Move:** 1w -3.0% · 4w -9.6% (58th pct of 2y 4w moves) · 13w -31.4% · 52w range position 6% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.93 [textbook] · HG=F +0.88 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -10.1% = GC=F -4.6% · HG=F -4.3% · unexplained -1.2%
**Positioning (CFTC SILVER, 2026-12-01, + = long Silver):** managed money -1,137 (-1% OI, 4w -5,172, 3rd pct of 3y) · producers -11,214 (-10% OI, 4w +1,931, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Copper  `HG=F`  5.544 (2026-12-11)
**Move:** 1w -0.6% · 4w -8.8% (78th pct of 2y 4w moves) · 13w -14.3% · 52w range position 17% (lo 5.284 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.56 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual -9.2% = ^GSPC -4.4% · unexplained -4.9%
**Positioning (CFTC COPPER- #1, 2026-12-01, + = long Copper):** managed money +18,341 (+6% OI, 4w -16,549, 27th pct of 3y) · producers -28,547 (-10% OI, 4w +26,671, 95th pct of 3y)
**This week:** 12-14 21:00 ET China: Retail Sales · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate · 12-14 21:00 ET China: NBS Press Conference · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Nat gas (US)  `NG=F`  4.085 (2026-12-11)
**Move:** 1w +14.0% · 4w +26.5% (92nd pct of 2y 4w moves) · 13w +44.3% · 52w range position 32% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.29 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +23.5% = CL=F -0.8% · unexplained +24.3%
**Positioning (CFTC NAT GAS NYME, 2026-12-01, + = long Nat gas (US)):** managed money -250,649 (-16% OI, 4w -25,290, 1st pct of 3y) · producers +20,638 (+1% OI, 4w +21,056, 97th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 9. Crypto

### Bitcoin  `BTC-USD`  46,868 (2026-12-11)
**Move:** 1w +3.3% · 4w -31.3% (99th pct of 2y 4w moves) · 13w -39.3% · 52w range position 3% (lo 45,358 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.45 [textbook] · DX-Y.NYB -0.14 [weak] · GC=F +0.15 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.30, n=60):** actual -37.6% = ^NDX -7.1% · DX-Y.NYB -3.5% · GC=F +0.8% · unexplained -27.8%
**Positioning (CFTC BITCOIN, 2026-12-01, + = long Bitcoin):** lev funds -868 (-5% OI, 4w +1,723, 100th pct of 3y) · asset mgrs +963 (+6% OI, 4w -1,440, 1st pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


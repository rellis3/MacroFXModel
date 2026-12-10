# Market Review Data Pack: 2026-12-10

Fetched 2026-12-10T10:46:05+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.24 | +0.06 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.55 | +0.21 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.52 | +0.34 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.57 | -0.06 | − | INVERTED | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.09 | +0.39 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.41 | +0.56 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.71 | +0.33 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.34 | +0.33 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 21.4 (1y pct 83) · MOVE 89 (1y pct 75). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.088 (2026-12-10)
**Move:** 1w +0.6% · 4w -1.6% (61st pct of 2y 4w moves) · 13w -6.3% · 52w range position 5% (lo 1.081 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.11 [weak] · US_DE10 -0.05 [weak] · FR_DE (missing) · ^STOXX50E -0.27 [weak] · BZ=F +0.41 [INVERTED] → **in charge: BZ=F** (Oil: Europe imports energy (terms of trade))
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -1.6% = US_EA2 +0.1% · ^STOXX50E +0.1% · BZ=F +0.1% · US_DE10 -0.0% · unexplained -1.8%
**Positioning (CFTC EURO FX, 2026-12-01, + = long EURUSD):** lev funds -62,701 (-7% OI, 4w +15,858, 5th pct of 3y) · asset mgrs +188,237 (+21% OI, 4w +43,312, 13th pct of 3y)
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%)

### USDJPY  `USDJPY=X`  161.1 (2026-12-10)
**Move:** 1w +0.1% · 4w +0.8% (28th pct of 2y 4w moves) · 13w +4.3% · 52w range position 76% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.34 [textbook] · US_JP10 +0.47 [textbook] · ^NDX -0.02 [weak] · ^VIX +0.03 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +0.8% = ^NDX -0.5% · US10Y -0.3% · ^VIX +0.1% · US_JP10 +0.0% · unexplained +1.4%
**Positioning (CFTC JAPANESE YEN, 2026-12-01, + = long USDJPY):** lev funds +25,512 (+6% OI, 4w +10,695, 34th pct of 3y) · asset mgrs -53,047 (-12% OI, 4w +26,340, 34th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-17 18:30 ET Japan: National Core CPI · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision

### GBPUSD  `GBPUSD=X`  1.303 (2026-12-10)
**Move:** 1w +0.5% · 4w -1.5% (55th pct of 2y 4w moves) · 13w -3.5% · 52w range position 8% (lo 1.297 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.11 [weak] · GB10Y -0.01 [weak] · ^GSPC -0.18 [weak] · EURUSD=X +0.82 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.74, n=60):** actual -1.5% = EURUSD=X -1.4% · ^GSPC -0.2% · GB10Y +0.1% · US_GB10 +0.0% · unexplained +0.0%
**Positioning (CFTC BRITISH POUND, 2026-12-01, + = long GBPUSD):** lev funds +20,693 (+7% OI, 4w -5,970, 22nd pct of 3y) · asset mgrs -94,585 (-34% OI, 4w +26,578, 27th pct of 3y)
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI

### USDCAD  `USDCAD=X`  1.432 (2026-12-10)
**Move:** 1w +0.3% · 4w +0.4% (19th pct of 2y 4w moves) · 13w +3.5% · 52w range position 94% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.55 [textbook] · US_CA2 +0.13 [weak] · ^GSPC +0.10 [weak] → **in charge: CL=F** (Oil: Canada exports it (terms of trade))
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +0.4% = US_CA2 -0.4% · CL=F +0.1% · ^GSPC +0.1% · unexplained +0.7%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-01, + = long USDCAD):** lev funds +64,356 (+18% OI, 4w -21,946, 62nd pct of 3y) · asset mgrs +28,119 (+8% OI, 4w +44,572, 29th pct of 3y)
**This week:** 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### AUDUSD  `AUDUSD=X`  0.6586 (2026-12-10)
**Move:** 1w -0.5% · 4w -3.2% (88th pct of 2y 4w moves) · 13w -8.0% · 52w range position 1% (lo 0.6577 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.23 [weak] · ^NDX +0.09 [weak] · GC=F +0.06 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.09, n=60):** actual -3.3% = HG=F -0.5% · ^NDX -0.2% · GC=F +0.1% · unexplained -2.7%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-01, + = long AUDUSD):** lev funds +9,621 (+2% OI, 4w -40,485, 62nd pct of 3y) · asset mgrs -137,560 (-28% OI, 4w -6,780, 3rd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-16 19:30 ET Australia: Employment Change · 12-16 19:30 ET Australia: Full Employment Change · 12-16 19:30 ET Australia: Unemployment Rate

### NZDUSD  `NZDUSD=X`  0.5416 (2026-12-10)
**Move:** 1w +0.5% · 4w -2.3% (68th pct of 2y 4w moves) · 13w -6.7% · 52w range position 4% (lo 0.5389 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.49 [textbook] · ^GSPC -0.21 [weak] · US2Y -0.11 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.32, n=60):** actual -2.4% = AUDUSD=X -1.8% · US2Y +0.1% · ^GSPC +0.0% · unexplained -0.7%
**Positioning (CFTC NZ DOLLAR, 2026-12-01, + = long NZDUSD):** lev funds -19,007 (-11% OI, 4w +4,147, 15th pct of 3y) · asset mgrs -50,356 (-30% OI, 4w -3,656, 9th pct of 3y)
**This week:** 12-11 04:00 ET New Zealand: Budget Balance · 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDCHF  `USDCHF=X`  0.8579 (2026-12-10)
**Move:** 1w +0.6% · 4w +2.6% (81st pct of 2y 4w moves) · 13w +5.5% · 52w range position 100% (lo 0.7632 / hi 0.8579)
**Drivers (recent corr):** US10Y +0.24 [weak] · ^VIX -0.05 [weak] · GC=F +0.11 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +2.6% = US10Y -0.5% · ^VIX +0.0% · GC=F -0.0% · unexplained +3.1%
**Positioning (CFTC SWISS FRANC, 2026-12-01, + = long USDCHF):** lev funds +12,055 (+9% OI, 4w -4,790, 76th pct of 3y) · asset mgrs +14,627 (+11% OI, 4w -6,226, 13th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.216 (2026-12-10)
**Move:** 1w -1.0% · 4w -1.0% (52nd pct of 2y 4w moves) · 13w -1.4% · 52w range position 66% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.39 [textbook] · ^AXJO +0.26 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -1.0% = HG=F -0.5% · ^AXJO +0.0% · unexplained -0.5%
**This week:** 12-11 04:00 ET New Zealand: Budget Balance · 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP · 12-16 16:45 ET New Zealand: GDP · 12-16 16:45 ET New Zealand: GDP Annual Average · 12-16 16:45 ET New Zealand: GDP Expenditure

### EURGBP  `EURGBP=X`  0.8341 (2026-12-10)
**Move:** 1w +0.0% · 4w -0.1% (8th pct of 2y 4w moves) · 13w -2.9% · 52w range position 4% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.19 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.1% = GB10Y -0.0% · unexplained -0.1%
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate

### EURCHF  `EURCHF=X`  0.9329 (2026-12-10)
**Move:** 1w +1.2% · 4w +1.0% (69th pct of 2y 4w moves) · 13w -1.2% · 52w range position 69% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.03 [weak] · FR_DE (missing) · ^VIX +0.28 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +1.0% = ^STOXX50E -0.3% · ^VIX +0.0% · unexplained +1.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%) · 12-17 05:00 ET Euro Zone: CPI (cons -0.6%, prev 0.5%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement


## 4. EM FX

### USDMXN  `USDMXN=X`  19.78 (2026-12-10)
**Move:** 1w +0.4% · 4w +6.4% (97th pct of 2y 4w moves) · 13w +16.5% · 52w range position 97% (lo 16.89 / hi 19.87)
**Drivers (recent corr):** ^VIX -0.05 [weak] · ^GSPC +0.00 [weak] · CL=F -0.18 [weak] · USDBRL=X +0.16 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +6.2% = ^GSPC +0.6% · CL=F -0.6% · ^VIX -0.1% · USDBRL=X +0.1% · unexplained +6.2%
**Positioning (CFTC MEXICAN PESO, 2026-12-01, + = long USDMXN):** lev funds -59,153 (-19% OI, 4w +12,228, 17th pct of 3y) · asset mgrs +37,893 (+12% OI, 4w +1,544, 98th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDBRL  `USDBRL=X`  5.684 (2026-12-10)
**Move:** 1w +0.5% · 4w +0.8% (22nd pct of 2y 4w moves) · 13w +11.4% · 52w range position 76% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.21 [weak] · HG=F -0.20 [weak] · EWZ -0.43 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +0.8% = EWZ +0.5% · HG=F -0.2% · ^VIX -0.0% · unexplained +0.5%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-01, + = long USDBRL):** lev funds -24,854 (-22% OI, 4w +13,759, 4th pct of 3y) · asset mgrs -23,188 (-21% OI, 4w +26,691, 69th pct of 3y)
**This week:** 12-11 07:00 ET Brazil: CPI · 12-15 06:00 ET Brazil: BCB Copom Meeting Minutes · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDZAR  `USDZAR=X`  17.41 (2026-12-10)
**Move:** 1w +0.3% · 4w +3.9% (85th pct of 2y 4w moves) · 13w +7.5% · 52w range position 93% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.56 [textbook] · ^VIX +0.27 [weak] · HG=F -0.58 [textbook] → **in charge: HG=F** (Metals)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +3.8% = HG=F +0.5% · GC=F +0.2% · ^VIX +0.1% · unexplained +3.1%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-01, + = long USDZAR):** lev funds -12,446 (-31% OI, 4w -6,129, 3rd pct of 3y) · asset mgrs -3,335 (-8% OI, 4w +11,188, 84th pct of 3y)
**This week:** 12-15 03:00 ET South Africa: Core CPI · 12-15 03:00 ET South Africa: CPI · 12-15 08:00 ET South Africa: Interest Rate Decision · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDKRW  `USDKRW=X`  1,321 (2026-12-10)
**Move:** 1w +0.4% · 4w -0.9% (33rd pct of 2y 4w moves) · 13w -2.0% · 52w range position 4% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.38 [textbook] · SOXX -0.02 [weak] · DX-Y.NYB -0.15 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.9% = SOXX +0.4% · DX-Y.NYB -0.0% · ^KS11 -0.0% · unexplained -1.3%
**This week:** 12-15 18:00 ET South Korea: Unemployment Rate · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.45 (2026-12-10)
**Move:** 1w +0.5% · 4w +0.3% (45th pct of 2y 4w moves) · 13w +0.9% · 52w range position 81% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.08 [weak] · EURPLN=X +0.52 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual +0.3% = EURPLN=X +0.3% · ^STOXX50E -0.0% · unexplained -0.0%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%) · 12-17 05:00 ET Euro Zone: CPI (cons -0.6%, prev 0.5%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement

### EURPLN  `EURPLN=X`  4.453 (2026-12-10)
**Move:** 1w +0.5% · 4w +1.2% (83rd pct of 2y 4w moves) · 13w +3.0% · 52w range position 92% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.21 [weak] · ^VIX +0.12 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.10, n=60):** actual +1.2% = ^STOXX50E +0.2% · ^VIX +0.0% · unexplained +1.0%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%) · 12-17 05:00 ET Euro Zone: CPI (cons -0.6%, prev 0.5%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement


## 6. Equities

### S&P 500  `^GSPC`  7,258 (2026-12-10)
**Move:** 1w -2.0% · 4w -4.4% (79th pct of 2y 4w moves) · 13w -4.4% · 52w range position 62% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.55 [INVERTED] · HYG_TLT +0.54 [textbook] · DX-Y.NYB +0.57 [INVERTED] · CL=F -0.22 [weak] · ^VIX -0.98 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual -4.5% = ^VIX -1.1% · HYG_TLT -0.7% · US10Y +0.4% · CL=F +0.2% · DX-Y.NYB +0.2% · unexplained -3.5%
**Positioning (CFTC E-MINI S&P 500, 2026-12-01, + = long S&P 500):** lev funds -248,360 (-12% OI, 4w +123,958, 91st pct of 3y) · asset mgrs +931,356 (+44% OI, 4w +2,772, 49th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Nasdaq 100  `^NDX`  26,852 (2026-12-10)
**Move:** 1w -2.7% · 4w -5.1% (69th pct of 2y 4w moves) · 13w -7.7% · 52w range position 47% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.55 [INVERTED] · SOXX +0.95 [textbook] · HYG_TLT +0.52 [textbook] · BTC-USD +0.41 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -5.2% = SOXX -5.6% · BTC-USD -1.6% · HYG_TLT -1.6% · US10Y +1.1% · unexplained +2.5%
**Positioning (CFTC NASDAQ MINI, 2026-12-01, + = long Nasdaq 100):** lev funds -18,061 (-6% OI, 4w -28,134, 76th pct of 3y) · asset mgrs +82,414 (+26% OI, 4w +9,277, 76th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Russell 2000  `^RUT`  2,735 (2026-12-10)
**Move:** 1w -1.6% · 4w -2.3% (33rd pct of 2y 4w moves) · 13w -5.4% · 52w range position 49% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.54 [INVERTED] · HYG_TLT +0.44 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual -2.3% = ^GSPC -4.4% · US2Y +0.7% · HYG_TLT +0.1% · unexplained +1.2%
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Euro Stoxx 50  `^STOXX50E`  6,170 (2026-12-10)
**Move:** 1w -0.8% · 4w -3.6% (68th pct of 2y 4w moves) · 13w -1.6% · 52w range position 64% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.72 [textbook] · BZ=F -0.40 [textbook] · EURUSD=X -0.27 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.42, n=60):** actual -3.7% = ^GSPC -2.0% · BZ=F +0.5% · EURUSD=X +0.1% · unexplained -2.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%) · 12-17 05:00 ET Euro Zone: CPI (cons -0.6%, prev 0.5%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement

### CAC 40  `^FCHI`  8,334 (2026-12-10)
**Move:** 1w -0.4% · 4w -0.3% (7th pct of 2y 4w moves) · 13w +2.7% · 52w range position 63% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -0.3% = ^STOXX50E -2.7% · unexplained +2.4%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%) · 12-17 05:00 ET Euro Zone: CPI (cons -0.6%, prev 0.5%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement

### DAX  `^GDAXI`  25,813 (2026-12-10)
**Move:** 1w +0.0% · 4w -3.6% (65th pct of 2y 4w moves) · 13w +1.8% · 52w range position 79% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.38 [INVERTED] · ^GSPC +0.70 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual -3.6% = ^GSPC -2.1% · DE10Y -0.2% · unexplained -1.4%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%) · 12-17 05:00 ET Euro Zone: CPI (cons -0.6%, prev 0.5%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement

### FTSE 100  `^FTSE`  10,925 (2026-12-10)
**Move:** 1w -0.0% · 4w +0.6% (16th pct of 2y 4w moves) · 13w +3.0% · 52w range position 96% (lo 9,649 / hi 10,978)
**Drivers (recent corr):** BZ=F -0.21 [weak] · GBPUSD=X +0.01 [weak] · GB10Y +0.20 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +0.6% = GB10Y +0.6% · BZ=F +0.3% · GBPUSD=X +0.0% · unexplained -0.4%
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI

### Nikkei 225  `^N225`  59,814 (2026-12-10)
**Move:** 1w -2.9% · 4w -1.7% (17th pct of 2y 4w moves) · 13w -8.4% · 52w range position 46% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.36 [INVERTED] · ^NDX +0.53 [textbook] · SOXX +0.49 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -1.7% = ^NDX -1.8% · SOXX -1.4% · USDJPY=X -0.4% · unexplained +2.0%
**This week:** 12-17 18:30 ET Japan: National Core CPI · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision

### KOSPI  `^KS11`  5,351 (2026-12-10)
**Move:** 1w -3.0% · 4w +0.2% (3rd pct of 2y 4w moves) · 13w -23.9% · 52w range position 26% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.60 [textbook] · ^NDX +0.62 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual +0.2% = SOXX -7.1% · ^NDX +2.0% · unexplained +5.3%
**This week:** 12-15 18:00 ET South Korea: Unemployment Rate

### Hang Seng  `^HSI`  22,424 (2026-12-10)
**Move:** 1w -0.5% · 4w -6.6% (80th pct of 2y 4w moves) · 13w -10.1% · 52w range position 8% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX -0.01 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -6.8% = ^NDX -0.1% · unexplained -6.8%
**This week:** 12-14 21:00 ET China: Retail Sales · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate · 12-14 21:00 ET China: NBS Press Conference · 12-17 03:30 ET Hong Kong: Unemployment Rate

### ASX 200  `^AXJO`  9,096 (2026-12-10)
**Move:** 1w -0.3% · 4w -0.5% (10th pct of 2y 4w moves) · 13w +3.1% · 52w range position 81% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.59 [textbook] · ^GSPC +0.71 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -0.6% = HG=F -1.7% · ^GSPC -1.1% · unexplained +2.3%
**This week:** 12-16 19:30 ET Australia: Employment Change · 12-16 19:30 ET Australia: Full Employment Change · 12-16 19:30 ET Australia: Unemployment Rate


## 7. Rates

### US 2y  `US2Y`  4.78% (2026-12-10)
**Move:** 1w -14bp · 4w -17bp (64th pct of 2y 4w moves) · 13w +5bp · 52w range position 80% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.17 [weak] · ^GSPC +0.66 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual -17bp = ^GSPC -10bp · CL=F -3bp · unexplained -4bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-01, + = long US 2y):** lev funds +1,174,419 (+29% OI, 4w -276,473, 2nd pct of 3y) · asset mgrs -1,619,276 (-40% OI, 4w +257,336, 85th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### US 10y  `US10Y`  4.94% (2026-12-10)
**Move:** 1w -14bp · 4w -17bp (67th pct of 2y 4w moves) · 13w -1bp · 52w range position 72% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.24 [weak] · ^NDX +0.55 [INVERTED] · T10YIE (missing) · DE10Y +0.58 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -17bp = ^NDX -7bp · CL=F -4bp · DE10Y -4bp · unexplained -2bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-01, + = long US 10y):** lev funds +2,468,464 (+39% OI, 4w +206,154, 97th pct of 3y) · asset mgrs -3,246,975 (-52% OI, 4w -216,739, 2nd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### US 30y  `US30Y`  5.31% (2026-12-10)
**Move:** 1w -11bp · 4w -12bp (53rd pct of 2y 4w moves) · 13w -5bp · 52w range position 66% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.92 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual -12bp = US2Y -12bp · unexplained -1bp
**Positioning (CFTC UST BOND, 2026-12-01, + = long US 30y):** lev funds +102,561 (+5% OI, 4w -63,696, 1st pct of 3y) · asset mgrs -328,140 (-17% OI, 4w +87,239, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Bund 10y  `DE10Y`  3.22% (2026-12-10)
**Move:** 1w -10bp · 4w -11bp (54th pct of 2y 4w moves) · 13w -25bp · 52w range position 55% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.58 [textbook] · BZ=F -0.03 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -11bp = US10Y -3bp · BZ=F +1bp · unexplained -9bp
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons -0.7%, prev -0.7%) · 12-17 05:00 ET Euro Zone: CPI (cons -0.6%, prev 0.5%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement

### Gilt 10y  `GB10Y`  5.11% (2026-12-10)
**Move:** 1w -13bp · 4w -16bp (64th pct of 2y 4w moves) · 13w -25bp · 52w range position 67% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.70 [textbook] · GBPUSD=X -0.01 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.46, n=60):** actual -16bp = US10Y -8bp · GBPUSD=X +3bp · unexplained -10bp
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI

### JGB 10y  `JP10Y`  2.69% (2026-12-10)
**Move:** 1w -12bp · 4w -15bp (64th pct of 2y 4w moves) · 13w -23bp · 52w range position 65% (lo 1.933 / hi 3.111)
**Drivers (recent corr):** US10Y +0.50 [textbook] · USDJPY=X +0.45 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.49, n=60):** actual -15bp = USDJPY=X +4bp · US10Y -2bp · unexplained -16bp
**This week:** 12-17 18:30 ET Japan: National Core CPI · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision

### Canada 10y  `CA10Y`  3.71% (2026-12-10)
**Move:** 1w -13bp · 4w -7bp (32nd pct of 2y 4w moves) · 13w -23bp · 52w range position 67% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.87 [textbook] · CL=F +0.27 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.74, n=60):** actual -7bp = US10Y -11bp · CL=F -2bp · unexplained +6bp
**This week:** 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  82.34 (2026-12-10)
**Move:** 1w -2.4% · 4w -7.2% (58th pct of 2y 4w moves) · 13w -17.7% · 52w range position 47% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.71 [textbook] · ^GSPC -0.22 [weak] · HG=F -0.02 [weak] · DX-Y.NYB -0.36 [textbook] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.30, n=60):** actual -7.5% = ^GSPC +2.7% · XLE -1.9% · HG=F +1.8% · DX-Y.NYB +0.1% · unexplained -10.2%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-01, + = long WTI crude):** managed money +11,962 (+1% OI, 4w -9,766, 10th pct of 3y) · producers +388,686 (+21% OI, 4w +19,339, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Gold  `GC=F`  3,792 (2026-12-10)
**Move:** 1w +0.6% · 4w -2.4% (27th pct of 2y 4w moves) · 13w -14.0% · 52w range position 15% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.43 [INVERTED, was textbook] · SI=F +0.92 [textbook] · BTC-USD +0.11 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -2.4% = SI=F -4.7% · DX-Y.NYB -0.7% · BTC-USD +0.6% · unexplained +2.4%
**Positioning (CFTC GOLD, 2026-12-01, + = long Gold):** managed money +92,294 (+26% OI, 4w -11,320, 10th pct of 3y) · producers -545 (-0% OI, 4w +8,367, 100th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Silver  `SI=F`  45.49 (2026-12-10)
**Move:** 1w -0.9% · 4w -9.0% (54th pct of 2y 4w moves) · 13w -29.5% · 52w range position 7% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.92 [textbook] · HG=F +0.88 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -9.4% = HG=F -4.3% · GC=F -3.3% · unexplained -1.8%
**Positioning (CFTC SILVER, 2026-12-01, + = long Silver):** managed money -1,137 (-1% OI, 4w -5,172, 3rd pct of 3y) · producers -11,214 (-10% OI, 4w +1,931, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Copper  `HG=F`  5.63 (2026-12-10)
**Move:** 1w +0.2% · 4w -8.9% (79th pct of 2y 4w moves) · 13w -13.0% · 52w range position 23% (lo 5.284 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.55 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual -9.4% = ^GSPC -2.8% · unexplained -6.6%
**Positioning (CFTC COPPER- #1, 2026-12-01, + = long Copper):** managed money +18,341 (+6% OI, 4w -16,549, 27th pct of 3y) · producers -28,547 (-10% OI, 4w +26,671, 95th pct of 3y)
**This week:** 12-14 21:00 ET China: Retail Sales · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate · 12-14 21:00 ET China: NBS Press Conference · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Nat gas (US)  `NG=F`  3.639 (2026-12-10)
**Move:** 1w -0.5% · 4w +9.0% (48th pct of 2y 4w moves) · 13w +28.5% · 52w range position 23% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.39 [textbook] → **in charge: CL=F** (Energy complex)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +8.6% = CL=F -0.6% · unexplained +9.2%
**Positioning (CFTC NAT GAS NYME, 2026-12-01, + = long Nat gas (US)):** managed money -250,649 (-16% OI, 4w -25,290, 1st pct of 3y) · producers +20,638 (+1% OI, 4w +21,056, 97th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 9. Crypto

### Bitcoin  `BTC-USD`  47,783 (2026-12-10)
**Move:** 1w -9.4% · 4w -33.0% (99th pct of 2y 4w moves) · 13w -37.6% · 52w range position 5% (lo 45,358 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.41 [textbook] · DX-Y.NYB +0.03 [weak] · GC=F +0.11 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -40.1% = ^NDX -5.0% · DX-Y.NYB -2.9% · GC=F +0.5% · unexplained -32.7%
**Positioning (CFTC BITCOIN, 2026-12-01, + = long Bitcoin):** lev funds -868 (-5% OI, 4w +1,723, 100th pct of 3y) · asset mgrs +963 (+6% OI, 4w -1,440, 1st pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


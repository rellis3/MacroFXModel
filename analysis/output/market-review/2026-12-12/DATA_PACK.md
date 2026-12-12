# Market Review Data Pack: 2026-12-12

Fetched 2026-12-12T23:20:53+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.28 | +0.06 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.54 | +0.19 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.58 | +0.32 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.17 | -0.06 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.27 | +0.38 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.46 | +0.60 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.77 | +0.33 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.36 | +0.33 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 23.2 (1y pct 86) · MOVE 88 (1y pct 75). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.076 (2026-12-11)
**Move:** 1w -0.5% · 4w -2.6% (85th pct of 2y 4w moves) · 13w -7.3% · 52w range position 0% (lo 1.076 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.14 [weak] · US_DE10 -0.07 [weak] · FR_DE (missing) · ^STOXX50E -0.06 [weak] · BZ=F +0.14 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual -2.6% = US_EA2 +0.2% · BZ=F +0.1% · ^STOXX50E -0.0% · US_DE10 -0.0% · unexplained -2.9%
**Positioning (CFTC EURO FX, 2026-12-08, + = long EURUSD):** lev funds -81,580 (-9% OI, 4w -9,904, 1st pct of 3y) · asset mgrs +241,488 (+26% OI, 4w +76,011, 29th pct of 3y)
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%)

### USDJPY  `USDJPY=X`  161.6 (2026-12-11)
**Move:** 1w +0.4% · 4w +1.1% (39th pct of 2y 4w moves) · 13w +4.6% · 52w range position 80% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.36 [textbook] · US_JP10 +0.46 [textbook] · ^NDX -0.09 [weak] · ^VIX +0.11 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +1.0% = ^NDX -0.6% · US10Y -0.5% · ^VIX +0.2% · US_JP10 +0.0% · unexplained +1.9%
**Positioning (CFTC JAPANESE YEN, 2026-12-08, + = long USDJPY):** lev funds +644 (+0% OI, 4w -16,211, 16th pct of 3y) · asset mgrs +28,857 (+6% OI, 4w +119,201, 72nd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%)

### GBPUSD  `GBPUSD=X`  1.291 (2026-12-11)
**Move:** 1w -0.4% · 4w -2.4% (86th pct of 2y 4w moves) · 13w -4.5% · 52w range position 0% (lo 1.291 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.11 [weak] · GB10Y -0.05 [weak] · ^GSPC +0.09 [weak] · EURUSD=X +0.90 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.78, n=60):** actual -2.5% = EURUSD=X -2.3% · ^GSPC -0.3% · GB10Y +0.1% · US_GB10 +0.1% · unexplained -0.0%
**Positioning (CFTC BRITISH POUND, 2026-12-08, + = long GBPUSD):** lev funds +7,144 (+2% OI, 4w -27,351, 7th pct of 3y) · asset mgrs -57,908 (-18% OI, 4w +48,052, 54th pct of 3y)
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate (cons 4.6%, prev 4.6%) · 12-16 02:00 ET United Kingdom: Core CPI (cons 2.9%, prev 2.8%) · 12-16 02:00 ET United Kingdom: CPI · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales

### USDCAD  `USDCAD=X`  1.441 (2026-12-11)
**Move:** 1w +0.9% · 4w +1.0% (49th pct of 2y 4w moves) · 13w +4.1% · 52w range position 100% (lo 1.349 / hi 1.441)
**Drivers (recent corr):** CL=F -0.37 [textbook] · US_CA2 +0.52 [textbook] · ^GSPC -0.14 [weak] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +1.0% = ^GSPC +0.3% · US_CA2 -0.2% · CL=F +0.2% · unexplained +0.8%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-08, + = long USDCAD):** lev funds +57,469 (+16% OI, 4w -10,736, 55th pct of 3y) · asset mgrs +78,500 (+22% OI, 4w +92,980, 63rd pct of 3y)
**This week:** 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI (cons -0.4%, prev 0.2%) · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-18 08:30 ET Canada: Core Retail Sales (cons -1.1%, prev 1.0%)

### AUDUSD  `AUDUSD=X`  0.6493 (2026-12-11)
**Move:** 1w -1.9% · 4w -4.6% (95th pct of 2y 4w moves) · 13w -9.3% · 52w range position 0% (lo 0.6493 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.26 [weak] · ^NDX +0.27 [weak] · GC=F +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual -4.7% = HG=F -0.6% · ^NDX -0.4% · GC=F +0.1% · unexplained -3.9%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-08, + = long AUDUSD):** lev funds +8,728 (+2% OI, 4w -42,091, 62nd pct of 3y) · asset mgrs -69,971 (-14% OI, 4w +87,236, 21st pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-16 19:30 ET Australia: Employment Change (cons 20.5K, prev -43.5K) · 12-16 19:30 ET Australia: Full Employment Change · 12-16 19:30 ET Australia: Unemployment Rate (cons 4.9%, prev 4.9%)

### NZDUSD  `NZDUSD=X`  0.5349 (2026-12-11)
**Move:** 1w -0.7% · 4w -3.5% (87th pct of 2y 4w moves) · 13w -7.9% · 52w range position 0% (lo 0.5349 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.75 [textbook] · ^GSPC +0.11 [weak] · US2Y -0.16 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual -3.6% = AUDUSD=X -3.0% · US2Y +0.2% · ^GSPC -0.0% · unexplained -0.8%
**Positioning (CFTC NZ DOLLAR, 2026-12-08, + = long NZDUSD):** lev funds -22,214 (-11% OI, 4w +2,618, 11th pct of 3y) · asset mgrs -40,129 (-20% OI, 4w +899, 26th pct of 3y)
**This week:** 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos · 12-16 16:45 ET New Zealand: GDP (cons 0.5%, prev 0.2%)

### USDCHF  `USDCHF=X`  0.8651 (2026-12-11)
**Move:** 1w +1.4% · 4w +3.5% (93rd pct of 2y 4w moves) · 13w +6.4% · 52w range position 100% (lo 0.7632 / hi 0.8651)
**Drivers (recent corr):** US10Y +0.29 [weak] · ^VIX +0.20 [weak] · GC=F -0.01 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +3.4% = US10Y -1.0% · ^VIX +0.1% · GC=F +0.0% · unexplained +4.3%
**Positioning (CFTC SWISS FRANC, 2026-12-08, + = long USDCHF):** lev funds +11,754 (+8% OI, 4w -4,316, 75th pct of 3y) · asset mgrs +26,195 (+19% OI, 4w +13,026, 38th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.214 (2026-12-11)
**Move:** 1w -1.2% · 4w -1.1% (59th pct of 2y 4w moves) · 13w -1.5% · 52w range position 64% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.36 [textbook] · ^AXJO +0.22 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -1.1% = HG=F -0.6% · ^AXJO +0.0% · unexplained -0.6%
**This week:** 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP · 12-16 16:45 ET New Zealand: GDP (cons 0.5%, prev 0.2%) · 12-16 16:45 ET New Zealand: GDP Annual Average · 12-16 16:45 ET New Zealand: GDP Expenditure · 12-16 19:30 ET Australia: Employment Change (cons 20.5K, prev -43.5K)

### EURGBP  `EURGBP=X`  0.8337 (2026-12-11)
**Move:** 1w -0.0% · 4w -0.2% (12th pct of 2y 4w moves) · 13w -3.0% · 52w range position 3% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.21 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.2% = GB10Y -0.0% · unexplained -0.1%
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate (cons 4.6%, prev 4.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-16 02:00 ET United Kingdom: Core CPI (cons 2.9%, prev 2.8%) · 12-16 02:00 ET United Kingdom: CPI · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%)

### EURCHF  `EURCHF=X`  0.9309 (2026-12-11)
**Move:** 1w +1.0% · 4w +0.8% (58th pct of 2y 4w moves) · 13w -1.4% · 52w range position 65% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.03 [weak] · FR_DE (missing) · ^VIX +0.32 [INVERTED] → **in charge: ^VIX** (Haven flows)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual +0.8% = ^STOXX50E -0.3% · ^VIX +0.1% · unexplained +1.1%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%)


## 4. EM FX

### USDMXN  `USDMXN=X`  20 (2026-12-11)
**Move:** 1w +1.5% · 4w +7.6% (100th pct of 2y 4w moves) · 13w +17.7% · 52w range position 100% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.07 [weak] · ^GSPC -0.09 [weak] · CL=F -0.08 [weak] · USDBRL=X +0.23 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +7.3% = ^GSPC +1.0% · CL=F -1.0% · USDBRL=X +0.2% · ^VIX -0.2% · unexplained +7.2%
**Positioning (CFTC MEXICAN PESO, 2026-12-08, + = long USDMXN):** lev funds -54,727 (-16% OI, 4w +13,292, 27th pct of 3y) · asset mgrs +35,808 (+11% OI, 4w -5,301, 97th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDBRL  `USDBRL=X`  5.775 (2026-12-11)
**Move:** 1w +2.1% · 4w +2.4% (59th pct of 2y 4w moves) · 13w +13.2% · 52w range position 85% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.29 [weak] · HG=F -0.24 [weak] · EWZ -0.48 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +2.4% = EWZ +1.8% · HG=F -0.2% · ^VIX +0.0% · unexplained +0.8%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-08, + = long USDBRL):** lev funds -7,402 (-10% OI, 4w +23,378, 30th pct of 3y) · asset mgrs -25,406 (-33% OI, 4w +14,574, 68th pct of 3y)
**This week:** 12-15 06:00 ET Brazil: BCB Copom Meeting Minutes · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDZAR  `USDZAR=X`  17.64 (2026-12-11)
**Move:** 1w +1.6% · 4w +5.3% (92nd pct of 2y 4w moves) · 13w +8.9% · 52w range position 100% (lo 15.71 / hi 17.64)
**Drivers (recent corr):** GC=F -0.56 [textbook] · ^VIX +0.39 [textbook] · HG=F -0.59 [textbook] → **in charge: HG=F** (Metals)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +5.1% = HG=F +0.7% · GC=F +0.3% · ^VIX +0.2% · unexplained +3.9%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-08, + = long USDZAR):** lev funds -14,926 (-35% OI, 4w -9,288, 1st pct of 3y) · asset mgrs -8,337 (-20% OI, 4w +5,818, 66th pct of 3y)
**This week:** 12-15 03:00 ET South Africa: Core CPI · 12-15 03:00 ET South Africa: CPI · 12-15 08:00 ET South Africa: Interest Rate Decision · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### USDKRW  `USDKRW=X`  1,326 (2026-12-11)
**Move:** 1w +0.7% · 4w -0.6% (24th pct of 2y 4w moves) · 13w -1.7% · 52w range position 6% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.30 [weak] · SOXX -0.10 [weak] · DX-Y.NYB +0.14 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -0.6% = SOXX +0.4% · DX-Y.NYB +0.2% · ^KS11 +0.0% · unexplained -1.2%
**This week:** 12-15 18:00 ET South Korea: Unemployment Rate · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.48 (2026-12-11)
**Move:** 1w +0.7% · 4w +0.4% (59th pct of 2y 4w moves) · 13w +1.0% · 52w range position 89% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.15 [weak] · EURPLN=X +0.62 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +0.4% = EURPLN=X +0.5% · ^STOXX50E -0.0% · unexplained -0.0%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%)

### EURPLN  `EURPLN=X`  4.478 (2026-12-11)
**Move:** 1w +1.0% · 4w +1.8% (94th pct of 2y 4w moves) · 13w +3.6% · 52w range position 100% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.31 [textbook] · ^VIX +0.29 [weak] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +1.7% = ^STOXX50E +0.3% · ^VIX +0.1% · unexplained +1.4%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%)


## 6. Equities

### S&P 500  `^GSPC`  7,066 (2026-12-11)
**Move:** 1w -3.2% · 4w -6.6% (89th pct of 2y 4w moves) · 13w -7.7% · 52w range position 49% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.52 [INVERTED] · HYG_TLT +0.59 [textbook] · DX-Y.NYB +0.17 [weak] · CL=F -0.23 [weak] · ^VIX -0.97 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual -6.8% = ^VIX -1.6% · HYG_TLT -1.0% · US10Y +0.5% · CL=F +0.2% · DX-Y.NYB +0.2% · unexplained -5.1%
**Positioning (CFTC E-MINI S&P 500, 2026-12-08, + = long S&P 500):** lev funds -228,878 (-11% OI, 4w +74,182, 96th pct of 3y) · asset mgrs +929,881 (+43% OI, 4w +15,751, 48th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Nasdaq 100  `^NDX`  26,313 (2026-12-11)
**Move:** 1w -2.2% · 4w -5.8% (76th pct of 2y 4w moves) · 13w -10.4% · 52w range position 41% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.54 [INVERTED] · SOXX +0.95 [textbook] · HYG_TLT +0.58 [textbook] · BTC-USD +0.46 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -6.0% = SOXX -4.5% · HYG_TLT -2.5% · BTC-USD -2.0% · US10Y +1.6% · unexplained +1.4%
**Positioning (CFTC NASDAQ MINI, 2026-12-08, + = long Nasdaq 100):** lev funds -830 (-0% OI, 4w -14,797, 91st pct of 3y) · asset mgrs +81,644 (+28% OI, 4w +8,859, 72nd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Russell 2000  `^RUT`  2,646 (2026-12-11)
**Move:** 1w -4.6% · 4w -5.2% (69th pct of 2y 4w moves) · 13w -8.9% · 52w range position 35% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.49 [INVERTED] · HYG_TLT +0.51 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.80, n=60):** actual -5.3% = ^GSPC -6.6% · US2Y +1.0% · HYG_TLT +0.2% · unexplained +0.1%
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Euro Stoxx 50  `^STOXX50E`  6,075 (2026-12-11)
**Move:** 1w -2.0% · 4w -4.9% (82nd pct of 2y 4w moves) · 13w -3.9% · 52w range position 55% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.73 [textbook] · BZ=F -0.28 [weak] · EURUSD=X -0.06 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual -5.0% = ^GSPC -3.2% · BZ=F +0.8% · EURUSD=X -0.0% · unexplained -2.5%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%)

### CAC 40  `^FCHI`  8,230 (2026-12-11)
**Move:** 1w -1.4% · 4w -1.7% (35th pct of 2y 4w moves) · 13w +0.6% · 52w range position 53% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -1.7% = ^STOXX50E -3.7% · unexplained +2.0%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%)

### DAX  `^GDAXI`  25,316 (2026-12-11)
**Move:** 1w -2.3% · 4w -5.4% (82nd pct of 2y 4w moves) · 13w -1.0% · 52w range position 67% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.45 [INVERTED] · ^GSPC +0.70 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -5.5% = ^GSPC -3.2% · DE10Y -0.3% · unexplained -2.0%
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%)

### FTSE 100  `^FTSE`  10,791 (2026-12-11)
**Move:** 1w -1.7% · 4w -1.0% (27th pct of 2y 4w moves) · 13w +1.3% · 52w range position 86% (lo 9,649 / hi 10,978)
**Drivers (recent corr):** BZ=F -0.06 [weak] · GBPUSD=X +0.14 [weak] · GB10Y +0.16 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.10, n=60):** actual -1.0% = GB10Y +0.7% · BZ=F +0.5% · GBPUSD=X -0.5% · unexplained -1.7%
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate (cons 4.6%, prev 4.6%) · 12-16 02:00 ET United Kingdom: Core CPI (cons 2.9%, prev 2.8%) · 12-16 02:00 ET United Kingdom: CPI · 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes

### Nikkei 225  `^N225`  57,565 (2026-12-11)
**Move:** 1w -4.0% · 4w -5.9% (60th pct of 2y 4w moves) · 13w -10.1% · 52w range position 37% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.42 [INVERTED] · ^NDX +0.57 [textbook] · SOXX +0.52 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.31, n=60):** actual -6.0% = ^NDX -3.4% · SOXX -1.5% · USDJPY=X -0.6% · unexplained -0.5%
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
**This week:** 12-14 21:00 ET China: Retail Sales (cons 0.8%, prev 0.4%) · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate (cons 5.1%, prev 5.1%) · 12-14 21:00 ET China: NBS Press Conference · 12-17 03:30 ET Hong Kong: Unemployment Rate

### ASX 200  `^AXJO`  8,875 (2026-12-11)
**Move:** 1w -3.1% · 4w -2.3% (51st pct of 2y 4w moves) · 13w +1.5% · 52w range position 56% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.57 [textbook] · ^GSPC +0.75 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.40, n=60):** actual -2.3% = ^GSPC -2.1% · HG=F -1.7% · unexplained +1.5%
**This week:** 12-16 19:30 ET Australia: Employment Change (cons 20.5K, prev -43.5K) · 12-16 19:30 ET Australia: Full Employment Change · 12-16 19:30 ET Australia: Unemployment Rate (cons 4.9%, prev 4.9%)


## 7. Rates

### US 2y  `US2Y`  4.73% (2026-12-11)
**Move:** 1w -12bp · 4w -25bp (83rd pct of 2y 4w moves) · 13w -6bp · 52w range position 77% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.20 [weak] · ^GSPC +0.61 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual -25bp = ^GSPC -14bp · CL=F -5bp · unexplained -6bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-08, + = long US 2y):** lev funds +1,123,673 (+28% OI, 4w -381,531, 1st pct of 3y) · asset mgrs -1,559,754 (-39% OI, 4w +257,447, 87th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### US 10y  `US10Y`  4.88% (2026-12-11)
**Move:** 1w -14bp · 4w -27bp (88th pct of 2y 4w moves) · 13w -9bp · 52w range position 68% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.28 [weak] · ^NDX +0.54 [INVERTED] · T10YIE (missing) · DE10Y +0.55 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -27bp = DE10Y -8bp · ^NDX -8bp · CL=F -7bp · unexplained -4bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-08, + = long US 10y):** lev funds +2,617,385 (+41% OI, 4w +316,058, 100th pct of 3y) · asset mgrs -3,224,985 (-51% OI, 4w -71,224, 3rd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### US 30y  `US30Y`  5.27% (2026-12-11)
**Move:** 1w -11bp · 4w -21bp (83rd pct of 2y 4w moves) · 13w -9bp · 52w range position 61% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.92 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual -21bp = US2Y -17bp · unexplained -4bp
**Positioning (CFTC UST BOND, 2026-12-08, + = long US 30y):** lev funds +127,194 (+7% OI, 4w -22,664, 2nd pct of 3y) · asset mgrs -345,654 (-18% OI, 4w +49,336, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Bund 10y  `DE10Y`  3.18% (2026-12-11)
**Move:** 1w -11bp · 4w -23bp (85th pct of 2y 4w moves) · 13w -35bp · 52w range position 51% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.55 [textbook] · BZ=F +0.02 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.07, n=60):** actual -23bp = US10Y -5bp · BZ=F +1bp · unexplained -19bp
**This week:** 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%) · 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.4%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 3.7%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%)

### Gilt 10y  `GB10Y`  5.12% (2026-12-11)
**Move:** 1w -5bp · 4w -21bp (78th pct of 2y 4w moves) · 13w -23bp · 52w range position 68% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.64 [textbook] · GBPUSD=X -0.05 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual -21bp = US10Y -13bp · GBPUSD=X +4bp · unexplained -12bp
**This week:** 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate (cons 4.6%, prev 4.6%) · 12-16 02:00 ET United Kingdom: Core CPI (cons 2.9%, prev 2.8%) · 12-16 02:00 ET United Kingdom: CPI · 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes

### JGB 10y  `JP10Y`  2.68% (2026-12-11)
**Move:** 1w -10bp · 4w -22bp (88th pct of 2y 4w moves) · 13w -31bp · 52w range position 63% (lo 1.956 / hi 3.111)
**Drivers (recent corr):** US10Y +0.41 [textbook] · USDJPY=X +0.47 [textbook] → **in charge: USDJPY=X** (Weak yen -> BoJ pressure)
**Last 20 sessions decomposed (R² 0.50, n=60):** actual -22bp = US10Y -5bp · USDJPY=X +4bp · unexplained -21bp
**This week:** 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%) · 12-18 01:30 ET Japan: BoJ Press Conference

### Canada 10y  `CA10Y`  3.59% (2026-12-11)
**Move:** 1w -18bp · 4w -26bp (92nd pct of 2y 4w moves) · 13w -36bp · 52w range position 53% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.88 [textbook] · CL=F +0.18 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.73, n=60):** actual -26bp = US10Y -18bp · CL=F -3bp · unexplained -5bp
**This week:** 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI (cons -0.4%, prev 0.2%) · 12-18 08:30 ET Canada: Core Retail Sales (cons -1.1%, prev 1.0%) · 12-18 08:30 ET Canada: Retail Sales

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  77.2 (2026-12-11)
**Move:** 1w -7.2% · 4w -12.8% (78th pct of 2y 4w moves) · 13w -22.8% · 52w range position 38% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.77 [textbook] · ^GSPC -0.23 [weak] · HG=F +0.02 [weak] · DX-Y.NYB -0.13 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -13.7% = XLE -8.4% · ^GSPC +4.0% · HG=F +2.3% · DX-Y.NYB +0.0% · unexplained -11.7%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-08, + = long WTI crude):** managed money -5,920 (-0% OI, 4w -31,634, 6th pct of 3y) · producers +385,449 (+21% OI, 4w +16,861, 98th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Gold  `GC=F`  3,744 (2026-12-11)
**Move:** 1w -1.0% · 4w -3.7% (39th pct of 2y 4w moves) · 13w -15.1% · 52w range position 13% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.22 [weak] · SI=F +0.92 [textbook] · BTC-USD +0.15 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -3.7% = SI=F -6.2% · DX-Y.NYB -0.8% · BTC-USD +0.7% · unexplained +2.5%
**Positioning (CFTC GOLD, 2026-12-08, + = long Gold):** managed money +98,851 (+28% OI, 4w -13,490, 18th pct of 3y) · producers +521 (+0% OI, 4w +11,402, 100th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Silver  `SI=F`  43.29 (2026-12-11)
**Move:** 1w -5.2% · 4w -11.7% (66th pct of 2y 4w moves) · 13w -32.9% · 52w range position 4% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.92 [textbook] · HG=F +0.88 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -12.4% = HG=F -5.7% · GC=F -5.0% · unexplained -1.7%
**Positioning (CFTC SILVER, 2026-12-08, + = long Silver):** managed money -3,400 (-3% OI, 4w -7,015, 3rd pct of 3y) · producers -10,722 (-9% OI, 4w +1,339, 99th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos

### Copper  `HG=F`  5.389 (2026-12-11)
**Move:** 1w -3.4% · 4w -11.4% (86th pct of 2y 4w moves) · 13w -16.7% · 52w range position 7% (lo 5.284 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.55 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual -12.1% = ^GSPC -4.1% · unexplained -7.9%
**Positioning (CFTC COPPER- #1, 2026-12-08, + = long Copper):** managed money +23,426 (+8% OI, 4w -11,638, 36th pct of 3y) · producers -21,653 (-8% OI, 4w +26,556, 97th pct of 3y)
**This week:** 12-14 21:00 ET China: Retail Sales (cons 0.8%, prev 0.4%) · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate (cons 5.1%, prev 5.1%) · 12-14 21:00 ET China: NBS Press Conference · 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales

### Nat gas (US)  `NG=F`  3.971 (2026-12-11)
**Move:** 1w +10.8% · 4w +22.9% (90th pct of 2y 4w moves) · 13w +40.3% · 52w range position 29% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.36 [textbook] → **in charge: CL=F** (Energy complex)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +20.7% = CL=F -1.2% · unexplained +21.9%
**Positioning (CFTC NAT GAS NYME, 2026-12-08, + = long Nat gas (US)):** managed money -257,478 (-16% OI, 4w -33,015, 1st pct of 3y) · producers +30,241 (+2% OI, 4w +15,493, 98th pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


## 9. Crypto

### Bitcoin  `BTC-USD`  46,930 (2026-12-11)
**Move:** 1w +3.5% · 4w -31.2% (99th pct of 2y 4w moves) · 13w -39.2% · 52w range position 3% (lo 45,358 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.46 [textbook] · DX-Y.NYB -0.13 [weak] · GC=F +0.15 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.30, n=60):** actual -37.5% = ^NDX -5.8% · DX-Y.NYB -4.2% · GC=F +0.8% · unexplained -28.3%
**Positioning (CFTC BITCOIN, 2026-12-08, + = long Bitcoin):** lev funds -2,688 (-14% OI, 4w -1,445, 97th pct of 3y) · asset mgrs +1,937 (+10% OI, 4w -19, 2nd pct of 3y)
**This week:** 12-16 08:30 ET United States: Core Retail Sales (cons -0.1%, prev 0.6%) · 12-16 08:30 ET United States: Retail Sales · 12-16 08:30 ET United States: Retail Sales Ex Gas/Autos


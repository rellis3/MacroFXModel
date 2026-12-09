# Market Review Data Pack: 2026-12-09

Fetched 2026-12-09T07:05:00+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.34 | +0.03 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.54 | +0.21 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.52 | +0.34 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.58 | -0.04 | − | INVERTED | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.08 | +0.39 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.42 | +0.52 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.74 | +0.32 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.35 | +0.34 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 21.8 (1y pct 85) · MOVE 94 (1y pct 79). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.086 (2026-12-09)
**Move:** 1w +0.1% · 4w -2.1% (75th pct of 2y 4w moves) · 13w -6.7% · 52w range position 4% (lo 1.081 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.16 [weak] · US_DE10 -0.14 [weak] · FR_DE (missing) · ^STOXX50E -0.29 [weak] · BZ=F +0.24 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -2.2% = US_EA2 -0.1% · ^STOXX50E +0.1% · US_DE10 +0.1% · BZ=F +0.1% · unexplained -2.3%
**Positioning (CFTC EURO FX, 2026-12-01, + = long EURUSD):** lev funds -62,701 (-7% OI, 4w +15,858, 5th pct of 3y) · asset mgrs +188,237 (+21% OI, 4w +43,312, 13th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)

### USDJPY  `USDJPY=X`  161.3 (2026-12-09)
**Move:** 1w +0.4% · 4w +1.0% (36th pct of 2y 4w moves) · 13w +5.0% · 52w range position 77% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.35 [textbook] · US_JP10 +0.50 [textbook] · ^NDX -0.00 [weak] · ^VIX +0.01 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +1.0% = ^NDX -0.6% · ^VIX +0.2% · US_JP10 -0.0% · US10Y +0.0% · unexplained +1.4%
**Positioning (CFTC JAPANESE YEN, 2026-12-01, + = long USDJPY):** lev funds +25,512 (+6% OI, 4w +10,695, 34th pct of 3y) · asset mgrs -53,047 (-12% OI, 4w +26,340, 34th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### GBPUSD  `GBPUSD=X`  1.301 (2026-12-09)
**Move:** 1w -0.1% · 4w -2.0% (74th pct of 2y 4w moves) · 13w -4.0% · 52w range position 5% (lo 1.297 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.18 [weak] · GB10Y -0.00 [weak] · ^GSPC -0.19 [weak] · EURUSD=X +0.83 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.71, n=60):** actual -2.0% = EURUSD=X -1.9% · ^GSPC -0.2% · US_GB10 -0.1% · GB10Y +0.0% · unexplained +0.1%
**Positioning (CFTC BRITISH POUND, 2026-12-01, + = long GBPUSD):** lev funds +20,693 (+7% OI, 4w -5,970, 22nd pct of 3y) · asset mgrs -94,585 (-34% OI, 4w +26,578, 27th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%)

### USDCAD  `USDCAD=X`  1.425 (2026-12-09)
**Move:** 1w +0.1% · 4w +0.0% (2nd pct of 2y 4w moves) · 13w +3.2% · 52w range position 87% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.55 [textbook] · US_CA2 +0.42 [textbook] · ^GSPC +0.09 [weak] → **in charge: CL=F** (Oil: Canada exports it (terms of trade))
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +0.0% = US_CA2 -0.3% · ^GSPC +0.1% · CL=F +0.1% · unexplained +0.1%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-01, + = long USDCAD):** lev funds +64,356 (+18% OI, 4w -21,946, 62nd pct of 3y) · asset mgrs +28,119 (+8% OI, 4w +44,572, 29th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI

### AUDUSD  `AUDUSD=X`  0.6582 (2026-12-09)
**Move:** 1w -0.8% · 4w -3.8% (92nd pct of 2y 4w moves) · 13w -8.8% · 52w range position 0% (lo 0.658 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.22 [weak] · ^NDX +0.08 [weak] · GC=F +0.12 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.10, n=60):** actual -3.9% = HG=F -0.5% · ^NDX -0.3% · GC=F +0.2% · unexplained -3.3%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-01, + = long AUDUSD):** lev funds +9,621 (+2% OI, 4w -40,485, 62nd pct of 3y) · asset mgrs -137,560 (-28% OI, 4w -6,780, 3rd pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### NZDUSD  `NZDUSD=X`  0.5419 (2026-12-09)
**Move:** 1w -0.2% · 4w -2.6% (71st pct of 2y 4w moves) · 13w -7.3% · 52w range position 4% (lo 0.5389 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.51 [textbook] · ^GSPC -0.20 [weak] · US2Y -0.13 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.32, n=60):** actual -2.6% = AUDUSD=X -2.1% · ^GSPC +0.0% · US2Y -0.0% · unexplained -0.5%
**Positioning (CFTC NZ DOLLAR, 2026-12-01, + = long NZDUSD):** lev funds -19,007 (-11% OI, 4w +4,147, 15th pct of 3y) · asset mgrs -50,356 (-30% OI, 4w -3,656, 9th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-11 04:00 ET New Zealand: Budget Balance · 12-13 16:45 ET New Zealand: Electronic Card Retail Sales

### USDCHF  `USDCHF=X`  0.856 (2026-12-09)
**Move:** 1w +0.9% · 4w +2.8% (85th pct of 2y 4w moves) · 13w +5.7% · 52w range position 100% (lo 0.7632 / hi 0.856)
**Drivers (recent corr):** US10Y +0.31 [textbook] · ^VIX -0.02 [weak] · GC=F +0.05 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual +2.8% = ^VIX +0.0% · US10Y +0.0% · GC=F -0.0% · unexplained +2.8%
**Positioning (CFTC SWISS FRANC, 2026-12-01, + = long USDCHF):** lev funds +12,055 (+9% OI, 4w -4,790, 76th pct of 3y) · asset mgrs +14,627 (+11% OI, 4w -6,226, 13th pct of 3y)
**This week:** 12-10 03:30 ET Switzerland: SNB Interest Rate Decision (cons 0.00%, prev 0.00%) · 12-10 04:00 ET Switzerland: SNB Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.214 (2026-12-09)
**Move:** 1w -0.6% · 4w -1.3% (64th pct of 2y 4w moves) · 13w -1.7% · 52w range position 64% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.38 [textbook] · ^AXJO +0.26 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -1.3% = HG=F -0.6% · ^AXJO +0.0% · unexplained -0.7%
**This week:** 12-11 04:00 ET New Zealand: Budget Balance · 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP · 12-16 16:45 ET New Zealand: GDP · 12-16 16:45 ET New Zealand: GDP Annual Average · 12-16 16:45 ET New Zealand: GDP Expenditure

### EURGBP  `EURGBP=X`  0.8346 (2026-12-09)
**Move:** 1w +0.2% · 4w -0.1% (10th pct of 2y 4w moves) · 13w -2.8% · 52w range position 5% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.18 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.1% = GB10Y +0.0% · unexplained -0.1%
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate

### EURCHF  `EURCHF=X`  0.9292 (2026-12-09)
**Move:** 1w +1.0% · 4w +0.6% (49th pct of 2y 4w moves) · 13w -1.4% · 52w range position 61% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.00 [weak] · FR_DE (missing) · ^VIX +0.31 [INVERTED] → **in charge: ^VIX** (Haven flows)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual +0.6% = ^STOXX50E -0.2% · ^VIX +0.1% · unexplained +0.8%
**This week:** 12-10 03:30 ET Switzerland: SNB Interest Rate Decision (cons 0.00%, prev 0.00%) · 12-10 04:00 ET Switzerland: SNB Press Conference · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)


## 4. EM FX

### USDMXN  `USDMXN=X`  19.86 (2026-12-09)
**Move:** 1w +1.5% · 4w +6.7% (98th pct of 2y 4w moves) · 13w +17.6% · 52w range position 100% (lo 16.89 / hi 19.86)
**Drivers (recent corr):** ^VIX -0.08 [weak] · ^GSPC +0.01 [weak] · CL=F -0.21 [weak] · USDBRL=X +0.10 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +6.4% = ^GSPC +0.8% · CL=F -0.4% · ^VIX -0.2% · USDBRL=X +0.2% · unexplained +6.1%
**Positioning (CFTC MEXICAN PESO, 2026-12-01, + = long USDMXN):** lev funds -59,153 (-19% OI, 4w +12,228, 17th pct of 3y) · asset mgrs +37,893 (+12% OI, 4w +1,544, 98th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### USDBRL  `USDBRL=X`  5.711 (2026-12-09)
**Move:** 1w +2.2% · 4w +2.3% (58th pct of 2y 4w moves) · 13w +11.9% · 52w range position 78% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.21 [weak] · HG=F -0.20 [weak] · EWZ -0.44 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +2.3% = EWZ +1.5% · HG=F -0.2% · ^VIX -0.0% · unexplained +1.0%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-01, + = long USDBRL):** lev funds -24,854 (-22% OI, 4w +13,759, 4th pct of 3y) · asset mgrs -23,188 (-21% OI, 4w +26,691, 69th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-11 07:00 ET Brazil: CPI · 12-15 06:00 ET Brazil: BCB Copom Meeting Minutes

### USDZAR  `USDZAR=X`  17.44 (2026-12-09)
**Move:** 1w +0.5% · 4w +5.1% (92nd pct of 2y 4w moves) · 13w +8.8% · 52w range position 95% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.58 [textbook] · ^VIX +0.27 [weak] · HG=F -0.57 [textbook] → **in charge: GC=F** (Gold / precious metals exporter)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +5.0% = HG=F +0.6% · GC=F +0.4% · ^VIX +0.2% · unexplained +3.7%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-01, + = long USDZAR):** lev funds -12,446 (-31% OI, 4w -6,129, 3rd pct of 3y) · asset mgrs -3,335 (-8% OI, 4w +11,188, 84th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-15 03:00 ET South Africa: Core CPI · 12-15 03:00 ET South Africa: CPI

### USDKRW  `USDKRW=X`  1,320 (2026-12-09)
**Move:** 1w -0.4% · 4w -1.2% (44th pct of 2y 4w moves) · 13w -1.4% · 52w range position 3% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.35 [textbook] · SOXX -0.05 [weak] · DX-Y.NYB -0.12 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -1.2% = SOXX +0.5% · ^KS11 +0.0% · DX-Y.NYB +0.0% · unexplained -1.7%
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-15 18:00 ET South Korea: Unemployment Rate · 12-16 08:30 ET United States: Core Retail Sales


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.48 (2026-12-09)
**Move:** 1w +0.7% · 4w +0.5% (64th pct of 2y 4w moves) · 13w +1.0% · 52w range position 89% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.05 [weak] · EURPLN=X +0.54 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +0.5% = EURPLN=X +0.3% · ^STOXX50E -0.0% · unexplained +0.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)

### EURPLN  `EURPLN=X`  4.455 (2026-12-09)
**Move:** 1w +0.7% · 4w +1.1% (79th pct of 2y 4w moves) · 13w +3.3% · 52w range position 93% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.22 [weak] · ^VIX +0.09 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.10, n=60):** actual +1.1% = ^STOXX50E +0.2% · ^VIX +0.1% · unexplained +0.8%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)


## 6. Equities

### S&P 500  `^GSPC`  7,257 (2026-12-09)
**Move:** 1w -1.9% · 4w -4.8% (81st pct of 2y 4w moves) · 13w -5.0% · 52w range position 62% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.52 [INVERTED] · HYG_TLT +0.51 [textbook] · DX-Y.NYB +0.58 [INVERTED] · CL=F -0.22 [weak] · ^VIX -0.98 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual -4.9% = ^VIX -1.8% · DX-Y.NYB +0.2% · HYG_TLT -0.2% · CL=F +0.2% · US10Y -0.0% · unexplained -3.2%
**Positioning (CFTC E-MINI S&P 500, 2026-12-01, + = long S&P 500):** lev funds -248,360 (-12% OI, 4w +123,958, 91st pct of 3y) · asset mgrs +931,356 (+44% OI, 4w +2,772, 49th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Nasdaq 100  `^NDX`  26,691 (2026-12-09)
**Move:** 1w -2.5% · 4w -5.9% (77th pct of 2y 4w moves) · 13w -9.3% · 52w range position 45% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.54 [INVERTED] · SOXX +0.95 [textbook] · HYG_TLT +0.52 [textbook] · BTC-USD +0.42 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -6.1% = SOXX -7.2% · BTC-USD -2.4% · HYG_TLT -0.5% · US10Y -0.0% · unexplained +4.0%
**Positioning (CFTC NASDAQ MINI, 2026-12-01, + = long Nasdaq 100):** lev funds -18,061 (-6% OI, 4w -28,134, 76th pct of 3y) · asset mgrs +82,414 (+26% OI, 4w +9,277, 76th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Russell 2000  `^RUT`  2,716 (2026-12-09)
**Move:** 1w -2.3% · 4w -4.6% (61st pct of 2y 4w moves) · 13w -7.0% · 52w range position 46% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.42 [INVERTED] · HYG_TLT +0.35 [textbook] · ^GSPC +0.89 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual -4.7% = ^GSPC -4.6% · US2Y -0.1% · HYG_TLT +0.0% · unexplained +0.0%
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Euro Stoxx 50  `^STOXX50E`  6,174 (2026-12-09)
**Move:** 1w -0.6% · 4w -3.4% (65th pct of 2y 4w moves) · 13w -2.2% · 52w range position 64% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.73 [textbook] · BZ=F -0.33 [textbook] · EURUSD=X -0.29 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual -3.5% = ^GSPC -2.2% · BZ=F +0.4% · EURUSD=X +0.1% · unexplained -1.7%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)

### CAC 40  `^FCHI`  8,310 (2026-12-09)
**Move:** 1w -0.6% · 4w -0.3% (7th pct of 2y 4w moves) · 13w +1.9% · 52w range position 61% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -0.3% = ^STOXX50E -2.6% · unexplained +2.3%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)

### DAX  `^GDAXI`  25,759 (2026-12-09)
**Move:** 1w -0.2% · 4w -3.4% (63rd pct of 2y 4w moves) · 13w +0.7% · 52w range position 77% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.42 [INVERTED] · ^GSPC +0.71 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -3.4% = ^GSPC -2.3% · DE10Y -0.1% · unexplained -1.0%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)

### FTSE 100  `^FTSE`  10,952 (2026-12-09)
**Move:** 1w +0.3% · 4w +1.1% (29th pct of 2y 4w moves) · 13w +2.6% · 52w range position 98% (lo 9,649 / hi 10,977)
**Drivers (recent corr):** BZ=F -0.14 [weak] · GBPUSD=X +0.00 [weak] · GB10Y +0.21 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +1.1% = BZ=F +0.3% · GB10Y +0.2% · GBPUSD=X +0.1% · unexplained +0.5%
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI

### Nikkei 225  `^N225`  59,355 (2026-12-09)
**Move:** 1w -2.1% · 4w -3.1% (33rd pct of 2y 4w moves) · 13w -8.9% · 52w range position 44% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.37 [INVERTED] · ^NDX +0.50 [textbook] · SOXX +0.45 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -3.1% = ^NDX -1.3% · SOXX -1.1% · USDJPY=X -0.8% · unexplained +0.1%

### KOSPI  `^KS11`  5,261 (2026-12-09)
**Move:** 1w -1.6% · 4w -2.1% (19th pct of 2y 4w moves) · 13w -25.4% · 52w range position 25% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.56 [textbook] · ^NDX +0.59 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -2.2% = SOXX -5.8% · ^NDX +1.3% · unexplained +2.3%
**This week:** 12-15 18:00 ET South Korea: Unemployment Rate

### Hang Seng  `^HSI`  22,386 (2026-12-09)
**Move:** 1w -1.2% · 4w -7.9% (85th pct of 2y 4w moves) · 13w -11.4% · 52w range position 7% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX -0.06 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -8.3% = ^NDX -0.0% · unexplained -8.2%
**This week:** 12-14 21:00 ET China: Retail Sales · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate

### ASX 200  `^AXJO`  9,084 (2026-12-09)
**Move:** 1w +0.2% · 4w -0.8% (15th pct of 2y 4w moves) · 13w +1.9% · 52w range position 79% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.59 [textbook] · ^GSPC +0.69 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -0.8% = HG=F -1.8% · ^GSPC -0.8% · unexplained +1.9%
**This week:** 12-16 19:30 ET Australia: Employment Change · 12-16 19:30 ET Australia: Full Employment Change · 12-16 19:30 ET Australia: Unemployment Rate


## 7. Rates

### US 2y  `US2Y`  4.85% (2026-12-09)
**Move:** 1w -7bp · 4w +2bp (12th pct of 2y 4w moves) · 13w +23bp · 52w range position 85% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.28 [weak] · ^GSPC +0.62 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +2bp = ^GSPC -10bp · CL=F -2bp · unexplained +14bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-01, + = long US 2y):** lev funds +1,174,419 (+29% OI, 4w -276,473, 2nd pct of 3y) · asset mgrs -1,619,276 (-40% OI, 4w +257,336, 85th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### US 10y  `US10Y`  5.00% (2026-12-09)
**Move:** 1w -7bp · 4w +1bp (2nd pct of 2y 4w moves) · 13w +17bp · 52w range position 77% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.34 [textbook] · ^NDX +0.54 [INVERTED] · T10YIE (missing) · DE10Y +0.50 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual +1bp = ^NDX -8bp · DE10Y -3bp · CL=F -3bp · unexplained +14bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-01, + = long US 10y):** lev funds +2,468,464 (+39% OI, 4w +206,154, 97th pct of 3y) · asset mgrs -3,246,975 (-52% OI, 4w -216,739, 2nd pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### US 30y  `US30Y`  5.37% (2026-12-09)
**Move:** 1w -6bp · 4w +1bp (7th pct of 2y 4w moves) · 13w +8bp · 52w range position 71% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.93 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual +1bp = US2Y +1bp · unexplained -0bp
**Positioning (CFTC UST BOND, 2026-12-01, + = long US 30y):** lev funds +102,561 (+5% OI, 4w -63,696, 1st pct of 3y) · asset mgrs -328,140 (-17% OI, 4w +87,239, 99th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Bund 10y  `DE10Y`  3.25% (2026-12-09)
**Move:** 1w -13bp · 4w -9bp (46th pct of 2y 4w moves) · 13w -16bp · 52w range position 58% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.50 [textbook] · BZ=F -0.07 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -9bp = BZ=F +1bp · US10Y +0bp · unexplained -10bp
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI (cons 2.6%, prev 3.1%)

### Gilt 10y  `GB10Y`  5.16% (2026-12-09)
**Move:** 1w -7bp · 4w -5bp (24th pct of 2y 4w moves) · 13w -9bp · 52w range position 72% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.76 [textbook] · GBPUSD=X -0.00 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.47, n=60):** actual -5bp = GBPUSD=X +3bp · US10Y +0bp · unexplained -8bp
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate · 12-16 02:00 ET United Kingdom: Core CPI

### JGB 10y  `JP10Y`  2.72% (2026-12-09)
**Move:** 1w -6bp · 4w -12bp (52nd pct of 2y 4w moves) · 13w -17bp · 52w range position 67% (lo 1.933 / hi 3.111)
**Drivers (recent corr):** US10Y +0.53 [textbook] · USDJPY=X +0.42 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.50, n=60):** actual -12bp = USDJPY=X +6bp · US10Y +1bp · unexplained -19bp

### Canada 10y  `CA10Y`  3.75% (2026-12-09)
**Move:** 1w -9bp · 4w +3bp (16th pct of 2y 4w moves) · 13w -9bp · 52w range position 72% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.93 [textbook] · CL=F +0.36 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.76, n=60):** actual +3bp = CL=F -1bp · US10Y +0bp · unexplained +4bp
**This week:** 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  81.93 (2026-12-09)
**Move:** 1w -5.8% · 4w -5.3% (45th pct of 2y 4w moves) · 13w -20.1% · 52w range position 46% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.74 [textbook] · ^GSPC -0.22 [weak] · HG=F -0.06 [weak] · DX-Y.NYB -0.30 [textbook] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.30, n=60):** actual -5.5% = ^GSPC +3.0% · HG=F +2.3% · XLE -0.9% · DX-Y.NYB +0.1% · unexplained -9.9%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-01, + = long WTI crude):** managed money +11,962 (+1% OI, 4w -9,766, 10th pct of 3y) · producers +388,686 (+21% OI, 4w +19,339, 99th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Gold  `GC=F`  3,778 (2026-12-09)
**Move:** 1w +2.7% · 4w -5.6% (57th pct of 2y 4w moves) · 13w -14.3% · 52w range position 15% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.37 [INVERTED, was textbook] · SI=F +0.92 [textbook] · BTC-USD +0.12 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -5.7% = SI=F -7.1% · DX-Y.NYB -0.8% · BTC-USD +0.6% · unexplained +1.6%
**Positioning (CFTC GOLD, 2026-12-01, + = long Gold):** managed money +92,294 (+26% OI, 4w -11,320, 10th pct of 3y) · producers -545 (-0% OI, 4w +8,367, 100th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Silver  `SI=F`  45.02 (2026-12-09)
**Move:** 1w +1.8% · 4w -13.2% (73rd pct of 2y 4w moves) · 13w -30.0% · 52w range position 7% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.92 [textbook] · HG=F +0.87 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -14.2% = GC=F -7.8% · HG=F -5.3% · unexplained -1.1%
**Positioning (CFTC SILVER, 2026-12-01, + = long Silver):** managed money -1,137 (-1% OI, 4w -5,172, 3rd pct of 3y) · producers -11,214 (-10% OI, 4w +1,931, 99th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales

### Copper  `HG=F`  5.597 (2026-12-09)
**Move:** 1w +0.1% · 4w -10.8% (84th pct of 2y 4w moves) · 13w -13.5% · 52w range position 21% (lo 5.275 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.55 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual -11.4% = ^GSPC -3.0% · unexplained -8.4%
**Positioning (CFTC COPPER- #1, 2026-12-01, + = long Copper):** managed money +18,341 (+6% OI, 4w -16,549, 27th pct of 3y) · producers -28,547 (-10% OI, 4w +26,671, 95th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-14 21:00 ET China: Retail Sales · 12-14 21:00 ET China: Chinese Retail Sales YTD 

### Nat gas (US)  `NG=F`  3.592 (2026-12-09)
**Move:** 1w +1.1% · 4w +11.7% (61st pct of 2y 4w moves) · 13w +26.7% · 52w range position 22% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.43 [textbook] → **in charge: CL=F** (Energy complex)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +11.1% = CL=F -0.5% · unexplained +11.5%
**Positioning (CFTC NAT GAS NYME, 2026-12-01, + = long Nat gas (US)):** managed money -250,649 (-16% OI, 4w -25,290, 1st pct of 3y) · producers +20,638 (+1% OI, 4w +21,056, 97th pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales


## 9. Crypto

### Bitcoin  `BTC-USD`  47,637 (2026-12-09)
**Move:** 1w -19.1% · 4w -35.6% (99th pct of 2y 4w moves) · 13w -39.1% · 52w range position 4% (lo 45,358 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.42 [textbook] · DX-Y.NYB +0.10 [weak] · GC=F +0.12 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -44.0% = ^NDX -5.7% · DX-Y.NYB -2.9% · GC=F +1.3% · unexplained -36.6%
**Positioning (CFTC BITCOIN, 2026-12-01, + = long Bitcoin):** lev funds -868 (-5% OI, 4w +1,723, 100th pct of 3y) · asset mgrs +963 (+6% OI, 4w -1,440, 1st pct of 3y)
**This week:** 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance · 12-16 08:30 ET United States: Core Retail Sales · 12-16 08:30 ET United States: Retail Sales


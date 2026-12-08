# Market Review Data Pack: 2026-12-08

Fetched 2026-12-08T07:51:48+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.34 | +0.01 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.54 | +0.21 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.51 | +0.32 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.60 | -0.10 | − | INVERTED | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.03 | +0.41 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.43 | +0.50 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.72 | +0.32 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.37 | +0.36 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 23.3 (1y pct 87) · MOVE 94 (1y pct 80). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.087 (2026-12-08)
**Move:** 1w +0.1% · 4w -2.7% (85th pct of 2y 4w moves) · 13w -6.5% · 52w range position 5% (lo 1.081 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.16 [weak] · US_DE10 -0.05 [weak] · FR_DE (missing) · ^STOXX50E -0.34 [INVERTED] · BZ=F +0.20 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -2.7% = US_EA2 -0.1% · ^STOXX50E +0.0% · US_DE10 +0.0% · BZ=F +0.0% · unexplained -2.8%
**Positioning (CFTC EURO FX, 2026-12-01, + = long EURUSD):** lev funds -62,701 (-7% OI, 4w +15,858, 5th pct of 3y) · asset mgrs +188,237 (+21% OI, 4w +43,312, 13th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### USDJPY  `USDJPY=X`  160.5 (2026-12-08)
**Move:** 1w -0.1% · 4w +1.1% (42nd pct of 2y 4w moves) · 13w +4.6% · 52w range position 70% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.37 [textbook] · US_JP10 +0.22 [weak] · ^NDX +0.06 [weak] · ^VIX -0.00 [weak] → **in charge: US10Y** (US yields: the carry engine)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +1.1% = ^NDX -0.5% · ^VIX +0.2% · US10Y +0.0% · US_JP10 +0.0% · unexplained +1.4%
**Positioning (CFTC JAPANESE YEN, 2026-12-01, + = long USDJPY):** lev funds +25,512 (+6% OI, 4w +10,695, 34th pct of 3y) · asset mgrs -53,047 (-12% OI, 4w +26,340, 34th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### GBPUSD  `GBPUSD=X`  1.299 (2026-12-08)
**Move:** 1w -0.2% · 4w -2.7% (90th pct of 2y 4w moves) · 13w -4.1% · 52w range position 3% (lo 1.297 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.19 [weak] · GB10Y -0.01 [weak] · ^GSPC -0.26 [weak] · EURUSD=X +0.85 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.73, n=60):** actual -2.7% = EURUSD=X -2.4% · ^GSPC -0.2% · US_GB10 +0.0% · GB10Y -0.0% · unexplained -0.1%
**Positioning (CFTC BRITISH POUND, 2026-12-01, + = long GBPUSD):** lev funds +20,693 (+7% OI, 4w -5,970, 22nd pct of 3y) · asset mgrs -94,585 (-34% OI, 4w +26,578, 27th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### USDCAD  `USDCAD=X`  1.425 (2026-12-08)
**Move:** 1w -0.2% · 4w +0.4% (21st pct of 2y 4w moves) · 13w +3.4% · 52w range position 87% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.47 [textbook] · US_CA2 +0.48 [textbook] · ^GSPC +0.17 [weak] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual +0.4% = US_CA2 -0.3% · ^GSPC +0.1% · CL=F +0.1% · unexplained +0.6%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-01, + = long USDCAD):** lev funds +64,356 (+18% OI, 4w -21,946, 62nd pct of 3y) · asset mgrs +28,119 (+8% OI, 4w +44,572, 29th pct of 3y)
**This week:** 12-09 09:45 ET Canada: BoC Interest Rate Decision (cons 2.75%, prev 2.50%) · 12-09 10:30 ET Canada: BOC Press Conference · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index

### AUDUSD  `AUDUSD=X`  0.6581 (2026-12-08)
**Move:** 1w -0.6% · 4w -4.2% (93rd pct of 2y 4w moves) · 13w -8.9% · 52w range position 0% (lo 0.6581 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.19 [weak] · ^NDX +0.03 [weak] · GC=F +0.13 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.09, n=60):** actual -4.3% = HG=F -0.3% · ^NDX -0.2% · GC=F +0.2% · unexplained -3.9%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-01, + = long AUDUSD):** lev funds +9,621 (+2% OI, 4w -40,485, 62nd pct of 3y) · asset mgrs -137,560 (-28% OI, 4w -6,780, 3rd pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### NZDUSD  `NZDUSD=X`  0.5406 (2026-12-08)
**Move:** 1w -0.2% · 4w -3.6% (87th pct of 2y 4w moves) · 13w -7.7% · 52w range position 2% (lo 0.5389 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.47 [textbook] · ^GSPC -0.30 [INVERTED, was textbook] · US2Y -0.16 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual -3.6% = AUDUSD=X -2.3% · ^GSPC +0.0% · US2Y -0.0% · unexplained -1.3%
**Positioning (CFTC NZ DOLLAR, 2026-12-01, + = long NZDUSD):** lev funds -19,007 (-11% OI, 4w +4,147, 15th pct of 3y) · asset mgrs -50,356 (-30% OI, 4w -3,656, 9th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### USDCHF  `USDCHF=X`  0.8539 (2026-12-08)
**Move:** 1w +0.8% · 4w +3.5% (93rd pct of 2y 4w moves) · 13w +5.5% · 52w range position 100% (lo 0.7632 / hi 0.8539)
**Drivers (recent corr):** US10Y +0.31 [textbook] · ^VIX -0.06 [weak] · GC=F +0.01 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +3.5% = US10Y +0.1% · ^VIX +0.0% · GC=F -0.0% · unexplained +3.4%
**Positioning (CFTC SWISS FRANC, 2026-12-01, + = long USDCHF):** lev funds +12,055 (+9% OI, 4w -4,790, 76th pct of 3y) · asset mgrs +14,627 (+11% OI, 4w -6,226, 13th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 03:30 ET Switzerland: SNB Interest Rate Decision (cons 0.00%, prev 0.00%) · 12-10 04:00 ET Switzerland: SNB Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.217 (2026-12-08)
**Move:** 1w -0.4% · 4w -0.7% (38th pct of 2y 4w moves) · 13w -1.3% · 52w range position 67% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.42 [textbook] · ^AXJO +0.27 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.7% = HG=F -0.6% · ^AXJO -0.0% · unexplained -0.1%
**This week:** 12-11 04:00 ET New Zealand: Budget Balance · 12-13 16:45 ET New Zealand: Electronic Card Retail Sales · 12-14 16:45 ET New Zealand: Current Account % of GDP

### EURGBP  `EURGBP=X`  0.8361 (2026-12-08)
**Move:** 1w +0.2% · 4w -0.1% (6th pct of 2y 4w moves) · 13w -2.6% · 52w range position 8% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.22 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.1% = GB10Y -0.0% · unexplained -0.1%
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate

### EURCHF  `EURCHF=X`  0.9278 (2026-12-08)
**Move:** 1w +0.9% · 4w +0.7% (51st pct of 2y 4w moves) · 13w -1.4% · 52w range position 57% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.03 [weak] · FR_DE (missing) · ^VIX +0.31 [INVERTED] → **in charge: ^VIX** (Haven flows)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +0.7% = ^STOXX50E -0.2% · ^VIX +0.1% · unexplained +0.8%
**This week:** 12-10 03:30 ET Switzerland: SNB Interest Rate Decision (cons 0.00%, prev 0.00%) · 12-10 04:00 ET Switzerland: SNB Press Conference · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI


## 4. EM FX

### USDMXN  `USDMXN=X`  19.8 (2026-12-08)
**Move:** 1w +0.7% · 4w +6.4% (97th pct of 2y 4w moves) · 13w +17.1% · 52w range position 100% (lo 16.89 / hi 19.8)
**Drivers (recent corr):** ^VIX -0.08 [weak] · ^GSPC +0.01 [weak] · CL=F -0.21 [weak] · USDBRL=X +0.10 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +6.2% = ^GSPC +0.6% · CL=F -0.4% · ^VIX -0.2% · USDBRL=X +0.1% · unexplained +6.1%
**Positioning (CFTC MEXICAN PESO, 2026-12-01, + = long USDMXN):** lev funds -59,153 (-19% OI, 4w +12,228, 17th pct of 3y) · asset mgrs +37,893 (+12% OI, 4w +1,544, 98th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### USDBRL  `USDBRL=X`  5.686 (2026-12-08)
**Move:** 1w +1.7% · 4w +1.8% (48th pct of 2y 4w moves) · 13w +11.8% · 52w range position 76% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.22 [weak] · HG=F -0.20 [weak] · EWZ -0.44 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +1.8% = EWZ +1.0% · HG=F -0.2% · ^VIX -0.0% · unexplained +1.0%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-01, + = long USDBRL):** lev funds -24,854 (-22% OI, 4w +13,759, 4th pct of 3y) · asset mgrs -23,188 (-21% OI, 4w +26,691, 69th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-09 16:30 ET Brazil: Interest Rate Decision · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%)

### USDZAR  `USDZAR=X`  17.38 (2026-12-08)
**Move:** 1w -0.2% · 4w +5.2% (92nd pct of 2y 4w moves) · 13w +8.6% · 52w range position 91% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.60 [textbook] · ^VIX +0.26 [weak] · HG=F -0.55 [textbook] → **in charge: GC=F** (Gold / precious metals exporter)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +5.1% = GC=F +0.5% · HG=F +0.3% · ^VIX +0.2% · unexplained +4.1%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-01, + = long USDZAR):** lev funds -12,446 (-31% OI, 4w -6,129, 3rd pct of 3y) · asset mgrs -3,335 (-8% OI, 4w +11,188, 84th pct of 3y)
**This week:** 12-09 06:00 ET South Africa: Retail Sales · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%)

### USDKRW  `USDKRW=X`  1,321 (2026-12-08)
**Move:** 1w -0.5% · 4w -1.5% (50th pct of 2y 4w moves) · 13w -1.4% · 52w range position 2% (lo 1,316 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.44 [textbook] · SOXX -0.16 [weak] · DX-Y.NYB -0.32 [INVERTED] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -1.6% = SOXX +0.3% · DX-Y.NYB -0.2% · ^KS11 -0.0% · unexplained -1.6%
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.43 (2026-12-08)
**Move:** 1w +0.5% · 4w +0.4% (54th pct of 2y 4w moves) · 13w +1.1% · 52w range position 78% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.01 [weak] · EURPLN=X +0.23 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +0.4% = EURPLN=X +0.2% · ^STOXX50E +0.0% · unexplained +0.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI

### EURPLN  `EURPLN=X`  4.423 (2026-12-08)
**Move:** 1w -0.3% · 4w +0.7% (62nd pct of 2y 4w moves) · 13w +2.6% · 52w range position 81% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.16 [weak] · ^VIX +0.12 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.11, n=60):** actual +0.7% = ^VIX +0.1% · ^STOXX50E +0.1% · unexplained +0.5%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI


## 6. Equities

### S&P 500  `^GSPC`  7,223 (2026-12-08)
**Move:** 1w -2.5% · 4w -4.0% (75th pct of 2y 4w moves) · 13w -5.9% · 52w range position 60% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.52 [INVERTED] · HYG_TLT +0.51 [textbook] · DX-Y.NYB +0.60 [INVERTED] · CL=F -0.21 [weak] · ^VIX -0.98 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual -4.0% = ^VIX -1.6% · DX-Y.NYB +0.3% · HYG_TLT -0.3% · CL=F +0.2% · US10Y -0.1% · unexplained -2.6%
**Positioning (CFTC E-MINI S&P 500, 2026-12-01, + = long S&P 500):** lev funds -248,360 (-12% OI, 4w +123,958, 91st pct of 3y) · asset mgrs +931,356 (+44% OI, 4w +2,772, 49th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Nasdaq 100  `^NDX`  26,454 (2026-12-08)
**Move:** 1w -3.9% · 4w -4.6% (67th pct of 2y 4w moves) · 13w -10.3% · 52w range position 42% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.54 [INVERTED] · SOXX +0.96 [textbook] · HYG_TLT +0.51 [textbook] · BTC-USD +0.43 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.93, n=60):** actual -4.7% = SOXX -4.5% · BTC-USD -2.3% · HYG_TLT -0.5% · US10Y -0.1% · unexplained +2.7%
**Positioning (CFTC NASDAQ MINI, 2026-12-01, + = long Nasdaq 100):** lev funds -18,061 (-6% OI, 4w -28,134, 76th pct of 3y) · asset mgrs +82,414 (+26% OI, 4w +9,277, 76th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Russell 2000  `^RUT`  2,725 (2026-12-08)
**Move:** 1w -1.5% · 4w -3.4% (47th pct of 2y 4w moves) · 13w -7.9% · 52w range position 48% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.43 [INVERTED] · HYG_TLT +0.36 [textbook] · ^GSPC +0.90 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual -3.5% = ^GSPC -3.9% · US2Y -0.1% · HYG_TLT +0.0% · unexplained +0.5%
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Euro Stoxx 50  `^STOXX50E`  6,188 (2026-12-08)
**Move:** 1w +0.8% · 4w -2.2% (44th pct of 2y 4w moves) · 13w -3.5% · 52w range position 65% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.75 [textbook] · BZ=F -0.29 [weak] · EURUSD=X -0.34 [textbook] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual -2.2% = ^GSPC -1.9% · EURUSD=X +0.3% · BZ=F +0.1% · unexplained -0.8%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI

### CAC 40  `^FCHI`  8,347 (2026-12-08)
**Move:** 1w +1.6% · 4w +0.8% (18th pct of 2y 4w moves) · 13w +0.3% · 52w range position 64% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual +0.8% = ^STOXX50E -1.6% · unexplained +2.5%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI

### DAX  `^GDAXI`  25,799 (2026-12-08)
**Move:** 1w +0.9% · 4w -2.1% (40th pct of 2y 4w moves) · 13w -0.8% · 52w range position 78% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.47 [INVERTED] · ^GSPC +0.73 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual -2.1% = ^GSPC -1.9% · DE10Y -0.0% · unexplained -0.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI

### FTSE 100  `^FTSE`  10,977 (2026-12-08)
**Move:** 1w +1.8% · 4w +2.1% (53rd pct of 2y 4w moves) · 13w +1.5% · 52w range position 100% (lo 9,642 / hi 10,977)
**Drivers (recent corr):** BZ=F -0.11 [weak] · GBPUSD=X -0.05 [weak] · GB10Y +0.28 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +2.1% = GB10Y -0.2% · BZ=F +0.1% · GBPUSD=X -0.0% · unexplained +2.2%
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate

### Nikkei 225  `^N225`  60,012 (2026-12-08)
**Move:** 1w -0.6% · 4w -0.7% (6th pct of 2y 4w moves) · 13w -8.1% · 52w range position 47% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.29 [weak] · ^NDX +0.50 [textbook] · SOXX +0.45 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -0.7% = ^NDX -2.0% · SOXX -0.8% · USDJPY=X -0.4% · unexplained +2.5%

### KOSPI  `^KS11`  5,328 (2026-12-08)
**Move:** 1w +0.8% · 4w +1.7% (16th pct of 2y 4w moves) · 13w -23.4% · 52w range position 26% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.56 [textbook] · ^NDX +0.59 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual +1.7% = SOXX -5.6% · ^NDX +2.0% · unexplained +5.3%
**This week:** 12-15 18:00 ET South Korea: Unemployment Rate

### Hang Seng  `^HSI`  22,571 (2026-12-08)
**Move:** 1w -1.0% · 4w -8.1% (86th pct of 2y 4w moves) · 13w -10.8% · 52w range position 10% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX -0.06 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -8.4% = ^NDX -0.1% · unexplained -8.4%
**This week:** 12-09 19:00 ET Hong Kong: Interest Rate Decision · 12-14 21:00 ET China: Retail Sales · 12-14 21:00 ET China: Chinese Retail Sales YTD  · 12-14 21:00 ET China: Chinese Unemployment Rate

### ASX 200  `^AXJO`  9,136 (2026-12-08)
**Move:** 1w +1.5% · 4w +0.1% (3rd pct of 2y 4w moves) · 13w +2.4% · 52w range position 85% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.60 [textbook] · ^GSPC +0.71 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +0.1% = HG=F -2.2% · ^GSPC -1.0% · unexplained +3.3%


## 7. Rates

### US 2y  `US2Y`  4.84% (2026-12-08)
**Move:** 1w -5bp · 4w +3bp (15th pct of 2y 4w moves) · 13w +26bp · 52w range position 84% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.28 [weak] · ^GSPC +0.62 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +3bp = ^GSPC -8bp · CL=F -2bp · unexplained +14bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-01, + = long US 2y):** lev funds +1,174,419 (+29% OI, 4w -276,473, 2nd pct of 3y) · asset mgrs -1,619,276 (-40% OI, 4w +257,336, 85th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### US 10y  `US10Y`  5.00% (2026-12-08)
**Move:** 1w -5bp · 4w +2bp (11th pct of 2y 4w moves) · 13w +20bp · 52w range position 77% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.34 [textbook] · ^NDX +0.54 [INVERTED] · T10YIE (missing) · DE10Y +0.48 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +2bp = ^NDX -6bp · CL=F -3bp · DE10Y -1bp · unexplained +12bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-01, + = long US 10y):** lev funds +2,468,464 (+39% OI, 4w +206,154, 97th pct of 3y) · asset mgrs -3,246,975 (-52% OI, 4w -216,739, 2nd pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### US 30y  `US30Y`  5.37% (2026-12-08)
**Move:** 1w -5bp · 4w +2bp (10th pct of 2y 4w moves) · 13w +10bp · 52w range position 71% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.93 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.78, n=60):** actual +2bp = US2Y +2bp · unexplained -0bp
**Positioning (CFTC UST BOND, 2026-12-01, + = long US 30y):** lev funds +102,561 (+5% OI, 4w -63,696, 1st pct of 3y) · asset mgrs -328,140 (-17% OI, 4w +87,239, 99th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Bund 10y  `DE10Y`  3.26% (2026-12-08)
**Move:** 1w -7bp · 4w -2bp (12th pct of 2y 4w moves) · 13w -15bp · 52w range position 59% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.48 [textbook] · BZ=F +0.01 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -2bp = US10Y +0bp · BZ=F +0bp · unexplained -3bp
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate (cons 5.6%, prev 5.6%) · 12-15 03:00 ET Spain: Core CPI

### Gilt 10y  `GB10Y`  5.24% (2026-12-08)
**Move:** 1w -1bp · 4w +5bp (22nd pct of 2y 4w moves) · 13w +7bp · 52w range position 78% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.74 [textbook] · GBPUSD=X -0.01 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual +5bp = US10Y +1bp · GBPUSD=X +1bp · unexplained +3bp
**This week:** 12-11 02:00 ET United Kingdom: GDP (cons 0.1%, prev 0.2%) · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change (cons 0.1%, prev 0.7%) · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker · 12-15 02:00 ET United Kingdom: Employment Change 3M/3M · 12-15 02:00 ET United Kingdom: Unemployment Rate

### JGB 10y  `JP10Y`  2.77% (2026-12-08)
**Move:** 1w +5bp · 4w +2bp (10th pct of 2y 4w moves) · 13w -12bp · 52w range position 71% (lo 1.933 / hi 3.111)
**Drivers (recent corr):** US10Y +0.63 [textbook] · USDJPY=X +0.45 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.45, n=60):** actual +2bp = USDJPY=X +5bp · US10Y +4bp · unexplained -7bp

### Canada 10y  `CA10Y`  3.77% (2026-12-08)
**Move:** 1w -2bp · 4w +5bp (23rd pct of 2y 4w moves) · 13w -4bp · 52w range position 74% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.92 [textbook] · CL=F +0.34 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.75, n=60):** actual +5bp = US10Y +1bp · CL=F -1bp · unexplained +5bp
**This week:** 12-09 09:45 ET Canada: BoC Interest Rate Decision (cons 2.75%, prev 2.50%) · 12-09 10:30 ET Canada: BOC Press Conference · 12-14 08:30 ET Canada: Core CPI · 12-14 08:30 ET Canada: CPI

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  81.52 (2026-12-08)
**Move:** 1w -5.7% · 4w -5.3% (44th pct of 2y 4w moves) · 13w -15.1% · 52w range position 46% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.72 [textbook] · ^GSPC -0.21 [weak] · HG=F -0.05 [weak] · DX-Y.NYB -0.23 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -5.4% = ^GSPC +2.7% · HG=F +1.4% · XLE +0.3% · DX-Y.NYB -0.0% · unexplained -9.8%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-01, + = long WTI crude):** managed money +11,962 (+1% OI, 4w -9,766, 10th pct of 3y) · producers +388,686 (+21% OI, 4w +19,339, 99th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Gold  `GC=F`  3,804 (2026-12-08)
**Move:** 1w +4.9% · 4w -5.6% (57th pct of 2y 4w moves) · 13w -14.7% · 52w range position 16% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.30 [weak] · SI=F +0.90 [textbook] · BTC-USD +0.12 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual -5.8% = SI=F -5.3% · DX-Y.NYB -1.0% · BTC-USD +0.6% · unexplained -0.1%
**Positioning (CFTC GOLD, 2026-12-01, + = long Gold):** managed money +92,294 (+26% OI, 4w -11,320, 10th pct of 3y) · producers -545 (-0% OI, 4w +8,367, 100th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Silver  `SI=F`  45.85 (2026-12-08)
**Move:** 1w +7.1% · 4w -10.3% (62nd pct of 2y 4w moves) · 13w -32.5% · 52w range position 8% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.90 [textbook] · HG=F +0.88 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -10.9% = GC=F -7.8% · HG=F -4.9% · unexplained +1.8%
**Positioning (CFTC SILVER, 2026-12-01, + = long Silver):** managed money -1,137 (-1% OI, 4w -5,172, 3rd pct of 3y) · producers -11,214 (-10% OI, 4w +1,931, 99th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Copper  `HG=F`  5.62 (2026-12-08)
**Move:** 1w +2.1% · 4w -9.6% (81st pct of 2y 4w moves) · 13w -17.4% · 52w range position 24% (lo 5.24 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.55 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual -10.1% = ^GSPC -2.5% · unexplained -7.7%
**Positioning (CFTC COPPER- #1, 2026-12-01, + = long Copper):** managed money +18,341 (+6% OI, 4w -16,549, 27th pct of 3y) · producers -28,547 (-10% OI, 4w +26,671, 95th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance

### Nat gas (US)  `NG=F`  3.562 (2026-12-08)
**Move:** 1w +2.2% · 4w +8.1% (44th pct of 2y 4w moves) · 13w +26.2% · 52w range position 21% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.39 [textbook] → **in charge: CL=F** (Energy complex)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +7.8% = CL=F -0.4% · unexplained +8.2%
**Positioning (CFTC NAT GAS NYME, 2026-12-01, + = long Nat gas (US)):** managed money -250,649 (-16% OI, 4w -25,290, 1st pct of 3y) · producers +20,638 (+1% OI, 4w +21,056, 97th pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance


## 9. Crypto

### Bitcoin  `BTC-USD`  47,576 (2026-12-08)
**Move:** 1w -20.2% · 4w -35.5% (100th pct of 2y 4w moves) · 13w -39.3% · 52w range position 4% (lo 45,358 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.43 [textbook] · DX-Y.NYB +0.14 [weak] · GC=F +0.12 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -43.8% = ^NDX -4.4% · DX-Y.NYB -3.9% · GC=F +1.2% · unexplained -36.7%
**Positioning (CFTC BITCOIN, 2026-12-01, + = long Bitcoin):** lev funds -868 (-5% OI, 4w +1,723, 100th pct of 3y) · asset mgrs +963 (+6% OI, 4w -1,440, 1st pct of 3y)
**This week:** 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference · 12-10 08:30 ET United States: Core CPI (cons 0.2%, prev 0.3%) · 12-10 08:30 ET United States: Core CPI Index · 12-10 08:30 ET United States: CPI (cons -0.1%, prev 0.4%) · 12-10 14:00 ET United States: Federal Budget Balance


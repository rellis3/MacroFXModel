# Market Review Data Pack: 2026-12-17

Fetched 2026-12-17T02:46:00+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.33 | +0.06 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.57 | +0.22 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.64 | +0.33 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.21 | -0.08 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.19 | +0.45 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.46 | +0.61 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.72 | +0.36 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.36 | +0.34 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 23.8 (1y pct 87) · MOVE 87 (1y pct 73). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.068 (2026-12-17)
**Move:** 1w -0.7% · 4w -2.6% (84th pct of 2y 4w moves) · 13w -6.9% · 52w range position 0% (lo 1.068 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.27 [weak] · US_DE10 -0.22 [weak] · FR_DE (missing) · ^STOXX50E -0.04 [weak] · BZ=F -0.07 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -2.6% = US_DE10 +0.1% · US_EA2 -0.1% · BZ=F +0.1% · ^STOXX50E -0.0% · unexplained -2.7%
**Positioning (CFTC EURO FX, 2026-12-14, + = long EURUSD):** lev funds -76,438 (-8% OI, 4w +149, 3rd pct of 3y) · asset mgrs +246,047 (+24% OI, 4w +98,813, 30th pct of 3y)
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%) · 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%)

### USDJPY  `USDJPY=X`  162.1 (2026-12-17)
**Move:** 1w +0.4% · 4w +1.5% (56th pct of 2y 4w moves) · 13w +3.8% · 52w range position 85% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.36 [textbook] · US_JP10 +0.37 [textbook] · ^NDX -0.11 [weak] · ^VIX +0.15 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +1.5% = US10Y -0.2% · ^VIX -0.1% · ^NDX -0.0% · US_JP10 -0.0% · unexplained +1.9%
**Positioning (CFTC JAPANESE YEN, 2026-12-14, + = long USDJPY):** lev funds +20,884 (+4% OI, 4w -2,906, 28th pct of 3y) · asset mgrs +36,626 (+8% OI, 4w +121,307, 75th pct of 3y)
**This week:** 12-18 01:30 ET Japan: BoJ Press Conference · 12-22 18:50 ET Japan: Monetary Policy Meeting Minutes · 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%)

### GBPUSD  `GBPUSD=X`  1.277 (2026-12-17)
**Move:** 1w -1.0% · 4w -2.4% (84th pct of 2y 4w moves) · 13w -4.4% · 52w range position 0% (lo 1.277 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.20 [weak] · GB10Y -0.11 [weak] · ^GSPC +0.01 [weak] · EURUSD=X +0.93 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.77, n=60):** actual -2.4% = EURUSD=X -2.3% · ^GSPC -0.1% · US_GB10 -0.1% · GB10Y +0.0% · unexplained +0.1%
**Positioning (CFTC BRITISH POUND, 2026-12-14, + = long GBPUSD):** lev funds -6,549 (-2% OI, 4w -35,339, 2nd pct of 3y) · asset mgrs -40,722 (-12% OI, 4w +63,893, 68th pct of 3y)
**This week:** 12-18 02:00 ET United Kingdom: Core Retail Sales (cons 2.6%, prev 2.5%) · 12-18 02:00 ET United Kingdom: Retail Sales (cons -0.3%, prev 0.7%) · 12-22 02:00 ET United Kingdom: GDP (cons 1.9%, prev 1.4%) · 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%)

### USDCAD  `USDCAD=X`  1.446 (2026-12-17)
**Move:** 1w +0.4% · 4w +0.8% (43rd pct of 2y 4w moves) · 13w +3.4% · 52w range position 100% (lo 1.349 / hi 1.446)
**Drivers (recent corr):** CL=F -0.20 [weak] · US_CA2 +0.57 [textbook] · ^GSPC -0.07 [weak] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.20, n=60):** actual +0.8% = ^GSPC +0.1% · US_CA2 +0.1% · CL=F +0.0% · unexplained +0.6%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-14, + = long USDCAD):** lev funds +73,446 (+18% OI, 4w +1,328, 75th pct of 3y) · asset mgrs +77,834 (+19% OI, 4w +83,199, 63rd pct of 3y)
**This week:** 12-18 08:30 ET Canada: Core Retail Sales (cons -1.1%, prev 1.0%) · 12-18 08:30 ET Canada: Retail Sales · 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%)

### AUDUSD  `AUDUSD=X`  0.6416 (2026-12-17)
**Move:** 1w -1.2% · 4w -3.6% (89th pct of 2y 4w moves) · 13w -9.8% · 52w range position 0% (lo 0.6416 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.25 [weak] · ^NDX +0.19 [weak] · GC=F +0.06 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual -3.7% = HG=F -0.2% · ^NDX -0.1% · GC=F -0.0% · unexplained -3.4%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-14, + = long AUDUSD):** lev funds +15,590 (+3% OI, 4w -22,390, 65th pct of 3y) · asset mgrs -66,616 (-14% OI, 4w +116,109, 24th pct of 3y)
**This week:** 12-21 19:30 ET Australia: RBA Meeting Minutes · 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%)

### NZDUSD  `NZDUSD=X`  0.5321 (2026-12-17)
**Move:** 1w -0.5% · 4w -2.9% (77th pct of 2y 4w moves) · 13w -7.1% · 52w range position 0% (lo 0.5321 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.70 [textbook] · ^GSPC -0.02 [weak] · US2Y -0.26 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual -3.0% = AUDUSD=X -2.3% · US2Y +0.2% · ^GSPC +0.0% · unexplained -0.8%
**Positioning (CFTC NZ DOLLAR, 2026-12-14, + = long NZDUSD):** lev funds -23,345 (-11% OI, 4w +250, 8th pct of 3y) · asset mgrs -36,773 (-17% OI, 4w +10,751, 34th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### USDCHF  `USDCHF=X`  0.8724 (2026-12-17)
**Move:** 1w +0.9% · 4w +3.4% (91st pct of 2y 4w moves) · 13w +5.8% · 52w range position 100% (lo 0.7632 / hi 0.8724)
**Drivers (recent corr):** US10Y +0.34 [textbook] · ^VIX +0.17 [weak] · GC=F -0.01 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +3.3% = US10Y -0.6% · ^VIX -0.1% · GC=F -0.0% · unexplained +4.0%
**Positioning (CFTC SWISS FRANC, 2026-12-14, + = long USDCHF):** lev funds +13,225 (+9% OI, 4w -6,538, 79th pct of 3y) · asset mgrs +27,949 (+19% OI, 4w +16,745, 40th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.206 (2026-12-17)
**Move:** 1w -0.7% · 4w -0.7% (38th pct of 2y 4w moves) · 13w -2.9% · 52w range position 56% (lo 1.145 / hi 1.254)
**Drivers (recent corr):** HG=F +0.48 [textbook] · ^AXJO +0.06 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -0.7% = HG=F -0.2% · ^AXJO -0.0% · unexplained -0.5%
**This week:** 12-21 19:30 ET Australia: RBA Meeting Minutes

### EURGBP  `EURGBP=X`  0.8362 (2026-12-17)
**Move:** 1w +0.3% · 4w -0.2% (15th pct of 2y 4w moves) · 13w -2.7% · 52w range position 9% (lo 0.8324 / hi 0.876)
**Drivers (recent corr):** GB10Y -0.05 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual -0.2% = GB10Y +0.1% · unexplained -0.3%
**This week:** 12-18 02:00 ET United Kingdom: Core Retail Sales (cons 2.6%, prev 2.5%) · 12-18 02:00 ET United Kingdom: Retail Sales (cons -0.3%, prev 0.7%) · 12-22 02:00 ET United Kingdom: GDP (cons 1.9%, prev 1.4%) · 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)

### EURCHF  `EURCHF=X`  0.9319 (2026-12-17)
**Move:** 1w +0.1% · 4w +0.6% (49th pct of 2y 4w moves) · 13w -1.6% · 52w range position 67% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.02 [weak] · FR_DE (missing) · ^VIX +0.35 [INVERTED] → **in charge: ^VIX** (Haven flows)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual +0.6% = ^STOXX50E -0.2% · ^VIX -0.1% · unexplained +1.0%
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)


## 4. EM FX

### USDMXN  `USDMXN=X`  19.95 (2026-12-17)
**Move:** 1w -0.2% · 4w +4.5% (91st pct of 2y 4w moves) · 13w +16.3% · 52w range position 99% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.13 [weak] · ^GSPC -0.09 [weak] · CL=F -0.03 [weak] · USDBRL=X +0.12 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +4.4% = ^GSPC +0.7% · ^VIX +0.4% · CL=F -0.4% · USDBRL=X -0.2% · unexplained +3.9%
**Positioning (CFTC MEXICAN PESO, 2026-12-14, + = long USDMXN):** lev funds -52,756 (-15% OI, 4w +9,489, 33rd pct of 3y) · asset mgrs +33,883 (+10% OI, 4w -5,667, 96th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### USDBRL  `USDBRL=X`  5.781 (2026-12-17)
**Move:** 1w +0.1% · 4w -2.6% (62nd pct of 2y 4w moves) · 13w +12.8% · 52w range position 85% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.22 [weak] · HG=F -0.00 [weak] · EWZ -0.32 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.66, n=60):** actual -2.6% = EWZ +0.7% · HG=F -0.1% · ^VIX +0.0% · unexplained -3.2%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-14, + = long USDBRL):** lev funds -6,014 (-8% OI, 4w +21,415, 33rd pct of 3y) · asset mgrs -25,216 (-32% OI, 4w +6,062, 68th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### USDZAR  `USDZAR=X`  17.68 (2026-12-17)
**Move:** 1w +0.2% · 4w +1.1% (33rd pct of 2y 4w moves) · 13w +8.8% · 52w range position 100% (lo 15.71 / hi 17.68)
**Drivers (recent corr):** GC=F -0.41 [textbook] · ^VIX +0.44 [textbook] · HG=F -0.31 [textbook] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +1.1% = ^VIX -0.2% · HG=F +0.1% · GC=F -0.0% · unexplained +1.2%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-14, + = long USDZAR):** lev funds -15,784 (-38% OI, 4w -11,850, 1st pct of 3y) · asset mgrs -8,362 (-20% OI, 4w +5,208, 66th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### USDKRW  `USDKRW=X`  1,347 (2026-12-17)
**Move:** 1w +1.6% · 4w +0.9% (33rd pct of 2y 4w moves) · 13w -2.4% · 52w range position 15% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.33 [textbook] · SOXX -0.00 [weak] · DX-Y.NYB +0.06 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +0.9% = DX-Y.NYB +0.5% · SOXX +0.0% · ^KS11 -0.0% · unexplained +0.4%
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.51 (2026-12-17)
**Move:** 1w +0.1% · 4w +0.4% (55th pct of 2y 4w moves) · 13w +0.8% · 52w range position 95% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.25 [weak] · EURPLN=X +0.61 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.34, n=60):** actual +0.4% = EURPLN=X +0.2% · ^STOXX50E +0.0% · unexplained +0.2%
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)

### EURPLN  `EURPLN=X`  4.468 (2026-12-17)
**Move:** 1w -0.2% · 4w +0.7% (62nd pct of 2y 4w moves) · 13w +2.6% · 52w range position 96% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.31 [textbook] · ^VIX +0.20 [weak] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +0.7% = ^STOXX50E +0.1% · ^VIX -0.1% · unexplained +0.7%
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)


## 6. Equities

### S&P 500  `^GSPC`  6,974 (2026-12-17)
**Move:** 1w -1.0% · 4w -2.8% (57th pct of 2y 4w moves) · 13w -8.7% · 52w range position 43% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.55 [INVERTED] · HYG_TLT +0.63 [textbook] · DX-Y.NYB +0.21 [weak] · CL=F -0.18 [weak] · ^VIX -0.97 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual -2.9% = ^VIX +2.0% · HYG_TLT -0.5% · US10Y +0.2% · DX-Y.NYB +0.2% · CL=F -0.1% · unexplained -4.7%
**Positioning (CFTC E-MINI S&P 500, 2026-12-14, + = long S&P 500):** lev funds -158,377 (-6% OI, 4w +76,601, 100th pct of 3y) · asset mgrs +899,875 (+36% OI, 4w +4,826, 26th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Nasdaq 100  `^NDX`  26,253 (2026-12-17)
**Move:** 1w +1.0% · 4w -1.0% (16th pct of 2y 4w moves) · 13w -10.8% · 52w range position 40% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.57 [INVERTED] · SOXX +0.95 [textbook] · HYG_TLT +0.64 [textbook] · BTC-USD +0.46 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -1.0% = BTC-USD -1.7% · HYG_TLT -1.3% · US10Y +0.9% · SOXX -0.3% · unexplained +1.4%
**Positioning (CFTC NASDAQ MINI, 2026-12-14, + = long Nasdaq 100):** lev funds -3,173 (-1% OI, 4w +7,755, 89th pct of 3y) · asset mgrs +78,860 (+26% OI, 4w -4,040, 61st pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Russell 2000  `^RUT`  2,607 (2026-12-17)
**Move:** 1w -1.7% · 4w -1.8% (23rd pct of 2y 4w moves) · 13w -9.3% · 52w range position 29% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.51 [INVERTED] · HYG_TLT +0.57 [textbook] · ^GSPC +0.92 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual -1.8% = ^GSPC -2.8% · US2Y +0.5% · HYG_TLT +0.3% · unexplained +0.2%
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Euro Stoxx 50  `^STOXX50E`  5,949 (2026-12-17)
**Move:** 1w -2.8% · 4w -2.7% (52nd pct of 2y 4w moves) · 13w -5.9% · 52w range position 43% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.71 [textbook] · BZ=F -0.30 [weak] · EURUSD=X -0.04 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual -2.7% = ^GSPC -1.3% · BZ=F +0.5% · EURUSD=X -0.3% · unexplained -1.7%
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)

### CAC 40  `^FCHI`  8,013 (2026-12-17)
**Move:** 1w -3.0% · 4w -0.8% (18th pct of 2y 4w moves) · 13w -2.1% · 52w range position 33% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.92 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -0.8% = ^STOXX50E -2.1% · unexplained +1.2%
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)

### DAX  `^GDAXI`  24,823 (2026-12-17)
**Move:** 1w -3.1% · 4w -2.5% (47th pct of 2y 4w moves) · 13w -3.5% · 52w range position 56% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.53 [INVERTED] · ^GSPC +0.64 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.31, n=60):** actual -2.5% = ^GSPC -1.2% · DE10Y -0.7% · unexplained -0.6%
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)

### FTSE 100  `^FTSE`  10,497 (2026-12-17)
**Move:** 1w -3.5% · 4w +0.4% (12th pct of 2y 4w moves) · 13w -3.0% · 52w range position 58% (lo 9,838 / hi 10,978)
**Drivers (recent corr):** BZ=F -0.09 [weak] · GBPUSD=X +0.18 [weak] · GB10Y +0.32 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual +0.4% = GBPUSD=X -0.9% · GB10Y +0.7% · BZ=F +0.3% · unexplained +0.3%
**This week:** 12-18 02:00 ET United Kingdom: Core Retail Sales (cons 2.6%, prev 2.5%) · 12-18 02:00 ET United Kingdom: Retail Sales (cons -0.3%, prev 0.7%) · 12-22 02:00 ET United Kingdom: GDP (cons 1.9%, prev 1.4%)

### Nikkei 225  `^N225`  59,525 (2026-12-17)
**Move:** 1w -0.5% · 4w +0.1% (1st pct of 2y 4w moves) · 13w -7.2% · 52w range position 45% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.44 [INVERTED] · ^NDX +0.60 [textbook] · SOXX +0.55 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +0.1% = ^NDX -1.2% · USDJPY=X -1.2% · SOXX -0.4% · unexplained +3.0%
**This week:** 12-18 01:30 ET Japan: BoJ Press Conference · 12-22 18:50 ET Japan: Monetary Policy Meeting Minutes · 12-24 18:30 ET Japan: Tokyo Core CPI · 12-24 18:30 ET Japan: Unemployment Rate

### KOSPI  `^KS11`  5,141 (2026-12-17)
**Move:** 1w -3.9% · 4w +0.1% (1st pct of 2y 4w moves) · 13w -23.4% · 52w range position 22% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.61 [textbook] · ^NDX +0.66 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +0.1% = SOXX -1.6% · ^NDX +0.6% · unexplained +1.1%

### Hang Seng  `^HSI`  21,894 (2026-12-17)
**Move:** 1w -2.4% · 4w -4.1% (58th pct of 2y 4w moves) · 13w -11.0% · 52w range position 0% (lo 21,894 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.06 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -4.2% = ^NDX -0.0% · unexplained -4.2%
**This week:** 12-21 03:30 ET Hong Kong: CPI

### ASX 200  `^AXJO`  8,744 (2026-12-17)
**Move:** 1w -3.9% · 4w +0.2% (4th pct of 2y 4w moves) · 13w +0.1% · 52w range position 42% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.48 [textbook] · ^GSPC +0.76 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.40, n=60):** actual +0.2% = ^GSPC -1.5% · HG=F -0.5% · unexplained +2.2%
**This week:** 12-21 19:30 ET Australia: RBA Meeting Minutes


## 7. Rates

### US 2y  `US2Y`  4.72% (2026-12-17)
**Move:** 1w -5bp · 4w -14bp (58th pct of 2y 4w moves) · 13w -8bp · 52w range position 77% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.26 [weak] · ^GSPC +0.63 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual -14bp = ^GSPC -6bp · CL=F -1bp · unexplained -7bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-14, + = long US 2y):** lev funds +1,175,088 (+29% OI, 4w -113,807, 3rd pct of 3y) · asset mgrs -1,620,382 (-41% OI, 4w +35,609, 84th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### US 10y  `US10Y`  4.89% (2026-12-17)
**Move:** 1w -3bp · 4w -16bp (65th pct of 2y 4w moves) · 13w -5bp · 52w range position 69% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.33 [textbook] · ^NDX +0.57 [INVERTED] · T10YIE (missing) · DE10Y +0.67 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.28, n=60):** actual -16bp = DE10Y -8bp · CL=F -2bp · ^NDX -1bp · unexplained -5bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-14, + = long US 10y):** lev funds +2,583,067 (+41% OI, 4w +100,624, 99th pct of 3y) · asset mgrs -3,185,536 (-51% OI, 4w +85,298, 3rd pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### US 30y  `US30Y`  5.30% (2026-12-17)
**Move:** 1w -1bp · 4w -10bp (45th pct of 2y 4w moves) · 13w +0bp · 52w range position 64% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.94 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual -10bp = US2Y -10bp · unexplained -0bp
**Positioning (CFTC UST BOND, 2026-12-14, + = long US 30y):** lev funds +136,061 (+7% OI, 4w -9,168, 3rd pct of 3y) · asset mgrs -325,240 (-17% OI, 4w +46,554, 99th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Bund 10y  `DE10Y`  3.14% (2026-12-17)
**Move:** 1w -7bp · 4w -28bp (90th pct of 2y 4w moves) · 13w -41bp · 52w range position 46% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.67 [textbook] · BZ=F +0.20 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -28bp = US10Y -2bp · BZ=F +0bp · unexplained -26bp
**This week:** 12-23 03:00 ET Spain: Spanish GDP (cons 0.6%, prev 0.7%)

### Gilt 10y  `GB10Y`  5.01% (2026-12-17)
**Move:** 1w -8bp · 4w -29bp (90th pct of 2y 4w moves) · 13w -20bp · 52w range position 58% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.75 [textbook] · GBPUSD=X -0.11 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual -29bp = US10Y -7bp · GBPUSD=X +2bp · unexplained -24bp
**This week:** 12-18 02:00 ET United Kingdom: Core Retail Sales (cons 2.6%, prev 2.5%) · 12-18 02:00 ET United Kingdom: Retail Sales (cons -0.3%, prev 0.7%) · 12-22 02:00 ET United Kingdom: GDP (cons 1.9%, prev 1.4%)

### JGB 10y  `JP10Y`  2.61% (2026-12-17)
**Move:** 1w -7bp · 4w -26bp (94th pct of 2y 4w moves) · 13w -38bp · 52w range position 56% (lo 1.972 / hi 3.111)
**Drivers (recent corr):** US10Y +0.26 [weak] · USDJPY=X +0.31 [textbook] → **in charge: USDJPY=X** (Weak yen -> BoJ pressure)
**Last 20 sessions decomposed (R² 0.37, n=60):** actual -26bp = USDJPY=X +6bp · US10Y -5bp · unexplained -27bp
**This week:** 12-18 01:30 ET Japan: BoJ Press Conference · 12-22 18:50 ET Japan: Monetary Policy Meeting Minutes · 12-24 18:30 ET Japan: Tokyo Core CPI · 12-24 18:30 ET Japan: Unemployment Rate

### Canada 10y  `CA10Y`  3.56% (2026-12-17)
**Move:** 1w -3bp · 4w -25bp (90th pct of 2y 4w moves) · 13w -27bp · 52w range position 50% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.87 [textbook] · CL=F +0.14 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.68, n=60):** actual -25bp = US10Y -10bp · CL=F -1bp · unexplained -14bp
**This week:** 12-18 08:30 ET Canada: Core Retail Sales (cons -1.1%, prev 1.0%) · 12-18 08:30 ET Canada: Retail Sales · 12-23 08:30 ET Canada: GDP (cons 0.2%, prev -0.3%) · 12-24 11:00 ET Canada: Budget Balance

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  79.44 (2026-12-17)
**Move:** 1w -3.0% · 4w -4.5% (38th pct of 2y 4w moves) · 13w -20.8% · 52w range position 41% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.72 [textbook] · ^GSPC -0.18 [weak] · HG=F +0.01 [weak] · DX-Y.NYB +0.14 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.28, n=60):** actual -4.6% = XLE -4.9% · ^GSPC +1.6% · DX-Y.NYB +1.5% · HG=F +0.3% · unexplained -3.0%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-14, + = long WTI crude):** managed money -7,675 (-0% OI, 4w -23,489, 6th pct of 3y) · producers +387,300 (+21% OI, 4w +2,073, 98th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Gold  `GC=F`  3,697 (2026-12-17)
**Move:** 1w -1.3% · 4w +0.3% (5th pct of 2y 4w moves) · 13w -16.4% · 52w range position 10% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.16 [weak] · SI=F +0.93 [textbook] · BTC-USD +0.11 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +0.3% = SI=F -1.6% · DX-Y.NYB -1.0% · BTC-USD +0.5% · unexplained +2.5%
**Positioning (CFTC GOLD, 2026-12-14, + = long Gold):** managed money +107,629 (+30% OI, 4w +4,687, 29th pct of 3y) · producers -721 (-0% OI, 4w +3,870, 99th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Silver  `SI=F`  42.9 (2026-12-17)
**Move:** 1w -2.3% · 4w -3.2% (23rd pct of 2y 4w moves) · 13w -35.6% · 52w range position 4% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.93 [textbook] · HG=F +0.84 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -3.3% = HG=F -1.7% · GC=F +0.4% · unexplained -2.0%
**Positioning (CFTC SILVER, 2026-12-14, + = long Silver):** managed money -4,428 (-4% OI, 4w -4,428, 2nd pct of 3y) · producers -10,566 (-9% OI, 4w -10,786, 99th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Copper  `HG=F`  5.427 (2026-12-17)
**Move:** 1w -0.9% · 4w -3.5% (36th pct of 2y 4w moves) · 13w -18.0% · 52w range position 12% (lo 5.235 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.66 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual -3.6% = ^GSPC -1.8% · unexplained -1.8%
**Positioning (CFTC COPPER- #1, 2026-12-14, + = long Copper):** managed money +23,183 (+8% OI, 4w -5,509, 35th pct of 3y) · producers -19,827 (-7% OI, 4w +13,187, 98th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index

### Nat gas (US)  `NG=F`  3.951 (2026-12-17)
**Move:** 1w -0.6% · 4w +20.9% (87th pct of 2y 4w moves) · 13w +35.7% · 52w range position 29% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.42 [textbook] → **in charge: CL=F** (Energy complex)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +19.0% = CL=F -0.4% · unexplained +19.3%
**Positioning (CFTC NAT GAS NYME, 2026-12-14, + = long Nat gas (US)):** managed money -244,942 (-16% OI, 4w -33,397, 2nd pct of 3y) · producers +31,266 (+2% OI, 4w +13,793, 99th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index


## 9. Crypto

### Bitcoin  `BTC-USD`  44,808 (2026-12-17)
**Move:** 1w -4.4% · 4w -27.6% (97th pct of 2y 4w moves) · 13w -41.4% · 52w range position 1% (lo 44,234 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.46 [textbook] · DX-Y.NYB -0.07 [weak] · GC=F +0.11 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.28, n=60):** actual -32.3% = DX-Y.NYB -5.4% · ^NDX -0.9% · GC=F -0.1% · unexplained -26.0%
**Positioning (CFTC BITCOIN, 2026-12-14, + = long Bitcoin):** lev funds -2,689 (-14% OI, 4w -1,478, 96th pct of 3y) · asset mgrs +2,224 (+12% OI, 4w -61, 4th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 4.3%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.6%) · 12-23 08:30 ET United States: PCE Price index


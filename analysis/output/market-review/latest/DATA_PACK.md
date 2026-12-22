# Market Review Data Pack: 2026-12-22

Fetched 2026-12-22T03:30:48+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-23: The read operation timed out · calendar 2026-12-24: The read operation timed out · calendar 2026-12-25: The read operation timed out · calendar 2026-12-26: The read operation timed out · calendar 2026-12-27: The read operation timed out · calendar 2026-12-28: The read operation timed out · calendar 2026-12-29: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.60 | +0.00 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.59 | +0.31 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.80 | +0.38 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.25 | +0.05 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.60 | +0.29 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.43 | +0.67 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.74 | +0.33 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.23 | +0.31 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 17.0 (1y pct 43) · MOVE 87 (1y pct 73). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.069 (2026-12-22)
**Move:** 1w -0.7% · 4w -2.5% (83rd pct of 2y 4w moves) · 13w -6.6% · 52w range position 1% (lo 1.067 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.37 [textbook] · US_DE10 -0.21 [weak] · FR_DE (missing) · ^STOXX50E +0.35 [textbook] · BZ=F -0.10 [weak] → **in charge: US_EA2** (US-euro 2y rate gap: wider = USD-positive)
**Last 20 sessions decomposed (R² 0.10, n=60):** actual -2.5% = US_EA2 -0.6% · US_DE10 +0.4% · ^STOXX50E +0.1% · BZ=F -0.0% · unexplained -2.3%
**Positioning (CFTC EURO FX, 2026-12-16, + = long EURUSD):** lev funds -79,224 (-9% OI, 4w -23,001, 1st pct of 3y) · asset mgrs +241,819 (+29% OI, 4w +91,257, 30th pct of 3y)

### USDJPY  `USDJPY=X`  161.7 (2026-12-22)
**Move:** 1w -0.0% · 4w +1.5% (57th pct of 2y 4w moves) · 13w +2.7% · 52w range position 81% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.23 [weak] · US_JP10 +0.44 [textbook] · ^NDX -0.03 [weak] · ^VIX -0.00 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +1.5% = US10Y +0.2% · ^VIX +0.1% · ^NDX -0.1% · US_JP10 +0.1% · unexplained +1.2%
**Positioning (CFTC JAPANESE YEN, 2026-12-16, + = long USDJPY):** lev funds +27,749 (+7% OI, 4w +20,067, 37th pct of 3y) · asset mgrs +32,872 (+9% OI, 4w +123,418, 73rd pct of 3y)

### GBPUSD  `GBPUSD=X`  1.275 (2026-12-22)
**Move:** 1w -0.7% · 4w -2.7% (92nd pct of 2y 4w moves) · 13w -4.4% · 52w range position 0% (lo 1.275 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.16 [weak] · GB10Y +0.01 [weak] · ^GSPC +0.39 [textbook] · EURUSD=X +0.93 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.78, n=60):** actual -2.8% = EURUSD=X -2.1% · US_GB10 -0.3% · ^GSPC +0.1% · GB10Y +0.1% · unexplained -0.6%
**Positioning (CFTC BRITISH POUND, 2026-12-16, + = long GBPUSD):** lev funds +5,188 (+2% OI, 4w -21,720, 6th pct of 3y) · asset mgrs -36,213 (-15% OI, 4w +62,893, 72nd pct of 3y)

### USDCAD  `USDCAD=X`  1.437 (2026-12-22)
**Move:** 1w -0.4% · 4w +0.7% (34th pct of 2y 4w moves) · 13w +2.2% · 52w range position 89% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.17 [weak] · US_CA2 +0.37 [textbook] · ^GSPC -0.41 [textbook] → **in charge: ^GSPC** (Risk appetite (CAD is pro-cyclical))
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +0.7% = US_CA2 +0.4% · ^GSPC -0.1% · CL=F +0.0% · unexplained +0.4%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-16, + = long USDCAD):** lev funds +57,168 (+19% OI, 4w -14,629, 53rd pct of 3y) · asset mgrs +83,782 (+28% OI, 4w +92,773, 66th pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6486 (2026-12-22)
**Move:** 1w +0.9% · 4w -2.2% (74th pct of 2y 4w moves) · 13w -8.8% · 52w range position 11% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.71 [textbook] · ^NDX +0.60 [textbook] · GC=F +0.38 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.20, n=60):** actual -2.3% = ^NDX +0.3% · HG=F +0.2% · GC=F -0.1% · unexplained -2.7%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-16, + = long AUDUSD):** lev funds +20,437 (+7% OI, 4w -15,543, 68th pct of 3y) · asset mgrs -70,396 (-24% OI, 4w +106,885, 20th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.5359 (2026-12-22)
**Move:** 1w -0.0% · 4w -2.2% (65th pct of 2y 4w moves) · 13w -6.4% · 52w range position 6% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.76 [textbook] · ^GSPC +0.38 [textbook] · US2Y -0.10 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual -2.2% = AUDUSD=X -1.4% · US2Y -0.2% · ^GSPC +0.0% · unexplained -0.6%
**Positioning (CFTC NZ DOLLAR, 2026-12-16, + = long NZDUSD):** lev funds -21,662 (-16% OI, 4w -590, 13th pct of 3y) · asset mgrs -35,491 (-27% OI, 4w +16,119, 36th pct of 3y)

### USDCHF  `USDCHF=X`  0.8666 (2026-12-22)
**Move:** 1w -0.2% · 4w +3.7% (95th pct of 2y 4w moves) · 13w +5.6% · 52w range position 94% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y +0.16 [weak] · ^VIX +0.27 [weak] · GC=F -0.28 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +3.6% = US10Y +0.3% · ^VIX -0.2% · GC=F -0.0% · unexplained +3.5%
**Positioning (CFTC SWISS FRANC, 2026-12-16, + = long USDCHF):** lev funds +12,750 (+13% OI, 4w -4,052, 77th pct of 3y) · asset mgrs +28,308 (+29% OI, 4w +18,754, 42nd pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.21 (2026-12-22)
**Move:** 1w +0.9% · 4w -0.1% (6th pct of 2y 4w moves) · 13w -2.6% · 52w range position 59% (lo 1.147 / hi 1.254)
**Drivers (recent corr):** HG=F +0.40 [textbook] · ^AXJO +0.33 [textbook] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -0.1% = HG=F +0.1% · ^AXJO -0.0% · unexplained -0.2%

### EURGBP  `EURGBP=X`  0.8378 (2026-12-22)
**Move:** 1w -0.0% · 4w +0.2% (16th pct of 2y 4w moves) · 13w -2.3% · 52w range position 13% (lo 0.8324 / hi 0.8748)
**Drivers (recent corr):** GB10Y +0.06 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.2% = GB10Y +0.0% · unexplained +0.2%

### EURCHF  `EURCHF=X`  0.926 (2026-12-22)
**Move:** 1w -0.9% · 4w +1.1% (74th pct of 2y 4w moves) · 13w -1.4% · 52w range position 53% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.18 [weak] · FR_DE (missing) · ^VIX +0.02 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +1.1% = ^STOXX50E +0.2% · ^VIX -0.2% · unexplained +1.0%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.96 (2026-12-22)
**Move:** 1w +0.2% · 4w +2.6% (77th pct of 2y 4w moves) · 13w +15.4% · 52w range position 99% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.45 [textbook] · ^GSPC -0.36 [textbook] · CL=F -0.17 [weak] · USDBRL=X +0.22 [weak] → **in charge: ^VIX** (Carry unwinds when vol rises)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +2.6% = ^VIX +0.9% · ^GSPC -0.5% · USDBRL=X -0.4% · CL=F -0.1% · unexplained +2.7%
**Positioning (CFTC MEXICAN PESO, 2026-12-16, + = long USDMXN):** lev funds -13,509 (-9% OI, 4w +42,808, 69th pct of 3y) · asset mgrs +35,147 (+22% OI, 4w -3,175, 96th pct of 3y)

### USDBRL  `USDBRL=X`  5.642 (2026-12-22)
**Move:** 1w -2.4% · 4w -4.4% (89th pct of 2y 4w moves) · 13w +10.6% · 52w range position 72% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.40 [textbook] · HG=F -0.22 [weak] · EWZ -0.39 [textbook] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.66, n=60):** actual -4.5% = EWZ -0.8% · ^VIX -0.0% · HG=F -0.0% · unexplained -3.8%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-16, + = long USDBRL):** lev funds -8,861 (-11% OI, 4w +15,091, 24th pct of 3y) · asset mgrs -25,445 (-31% OI, 4w -6,679, 66th pct of 3y)

### USDZAR  `USDZAR=X`  17.73 (2026-12-22)
**Move:** 1w +0.6% · 4w +1.1% (33rd pct of 2y 4w moves) · 13w +9.7% · 52w range position 100% (lo 15.71 / hi 17.73)
**Drivers (recent corr):** GC=F -0.42 [textbook] · ^VIX +0.52 [textbook] · HG=F -0.20 [weak] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +1.1% = ^VIX -0.4% · GC=F -0.2% · HG=F -0.1% · unexplained +1.8%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-16, + = long USDZAR):** lev funds +1,775 (+4% OI, 4w +10,003, 73rd pct of 3y) · asset mgrs -8,680 (-20% OI, 4w -1,461, 66th pct of 3y)

### USDKRW  `USDKRW=X`  1,338 (2026-12-22)
**Move:** 1w -0.2% · 4w -0.3% (14th pct of 2y 4w moves) · 13w -0.9% · 52w range position 11% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.38 [textbook] · SOXX -0.23 [weak] · DX-Y.NYB +0.29 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.12, n=60):** actual -0.3% = DX-Y.NYB +0.9% · SOXX -0.4% · ^KS11 -0.1% · unexplained -0.8%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.45 (2026-12-22)
**Move:** 1w -0.2% · 4w +0.2% (28th pct of 2y 4w moves) · 13w +0.4% · 52w range position 82% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.34 [textbook] · EURPLN=X +0.67 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.36, n=60):** actual +0.2% = EURPLN=X -0.2% · ^STOXX50E -0.0% · unexplained +0.4%

### EURPLN  `EURPLN=X`  4.421 (2026-12-22)
**Move:** 1w -0.8% · 4w -0.8% (71st pct of 2y 4w moves) · 13w +1.8% · 52w range position 80% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.43 [textbook] · ^VIX +0.42 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual -0.8% = ^VIX -0.2% · ^STOXX50E -0.1% · unexplained -0.5%


## 6. Equities

### S&P 500  `^GSPC`  7,349 (2026-12-22)
**Move:** 1w +6.6% · 4w +2.1% (43rd pct of 2y 4w moves) · 13w -5.4% · 52w range position 68% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.58 [INVERTED] · HYG_TLT +0.80 [textbook] · DX-Y.NYB -0.25 [weak] · CL=F +0.38 [INVERTED, was textbook] · ^VIX -0.89 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual +2.0% = ^VIX +4.0% · HYG_TLT +0.6% · US10Y -0.2% · DX-Y.NYB -0.1% · CL=F -0.0% · unexplained -2.2%
**Positioning (CFTC E-MINI S&P 500, 2026-12-16, + = long S&P 500):** lev funds -176,284 (-7% OI, 4w +56,153, 99th pct of 3y) · asset mgrs +890,877 (+34% OI, 4w -25,673, 23rd pct of 3y)

### Nasdaq 100  `^NDX`  27,898 (2026-12-22)
**Move:** 1w +8.4% · 4w +6.4% (78th pct of 2y 4w moves) · 13w -9.2% · 52w range position 60% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.59 [INVERTED] · SOXX +0.92 [textbook] · HYG_TLT +0.80 [textbook] · BTC-USD +0.43 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +6.2% = SOXX +5.5% · BTC-USD -1.7% · HYG_TLT +0.9% · US10Y -0.6% · unexplained +2.0%
**Positioning (CFTC NASDAQ MINI, 2026-12-16, + = long Nasdaq 100):** lev funds +6,566 (+2% OI, 4w +15,503, 96th pct of 3y) · asset mgrs +71,798 (+22% OI, 4w -14,672, 39th pct of 3y)

### Russell 2000  `^RUT`  2,696 (2026-12-22)
**Move:** 1w +4.3% · 4w +0.4% (6th pct of 2y 4w moves) · 13w -6.7% · 52w range position 43% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.46 [INVERTED] · HYG_TLT +0.66 [textbook] · ^GSPC +0.89 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +0.4% = ^GSPC +2.0% · US2Y -0.5% · HYG_TLT -0.2% · unexplained -0.9%

### Euro Stoxx 50  `^STOXX50E`  6,160 (2026-12-22)
**Move:** 1w +2.5% · 4w +2.6% (50th pct of 2y 4w moves) · 13w -2.6% · 52w range position 63% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.58 [textbook] · BZ=F +0.07 [weak] · EURUSD=X +0.35 [INVERTED] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +2.6% = ^GSPC +1.0% · EURUSD=X -0.5% · BZ=F +0.2% · unexplained +1.9%

### CAC 40  `^FCHI`  8,222 (2026-12-22)
**Move:** 1w +1.2% · 4w +2.3% (48th pct of 2y 4w moves) · 13w +0.8% · 52w range position 52% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.91 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +2.2% = ^STOXX50E +1.9% · unexplained +0.3%

### DAX  `^GDAXI`  25,787 (2026-12-22)
**Move:** 1w +2.6% · 4w +3.1% (58th pct of 2y 4w moves) · 13w +0.8% · 52w range position 78% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.65 [INVERTED] · ^GSPC +0.47 [textbook] → **in charge: DE10Y** (Bund yields)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +3.0% = ^GSPC +0.9% · DE10Y -0.2% · unexplained +2.3%

### FTSE 100  `^FTSE`  10,754 (2026-12-22)
**Move:** 1w +1.4% · 4w +2.7% (65th pct of 2y 4w moves) · 13w +0.4% · 52w range position 80% (lo 9,866 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.14 [weak] · GBPUSD=X +0.40 [INVERTED] · GB10Y +0.51 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +2.7% = GBPUSD=X -1.2% · BZ=F +0.1% · GB10Y +0.1% · unexplained +3.7%

### Nikkei 225  `^N225`  61,489 (2026-12-22)
**Move:** 1w +5.7% · 4w +4.9% (50th pct of 2y 4w moves) · 13w -5.4% · 52w range position 51% (lo 50,339 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.31 [INVERTED] · ^NDX +0.59 [textbook] · SOXX +0.54 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.36, n=60):** actual +4.7% = ^NDX +1.6% · USDJPY=X -1.2% · SOXX +0.5% · unexplained +3.9%

### KOSPI  `^KS11`  5,191 (2026-12-22)
**Move:** 1w +3.6% · 4w +3.7% (29th pct of 2y 4w moves) · 13w -26.0% · 52w range position 22% (lo 4,109 / hi 9,115)
**Drivers (recent corr):** SOXX +0.43 [textbook] · ^NDX +0.46 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +3.6% = SOXX +2.0% · ^NDX -0.4% · unexplained +2.0%

### Hang Seng  `^HSI`  22,311 (2026-12-22)
**Move:** 1w +0.8% · 4w +0.4% (7th pct of 2y 4w moves) · 13w -11.1% · 52w range position 7% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.23 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.4% = ^NDX +0.1% · unexplained +0.3%

### ASX 200  `^AXJO`  8,884 (2026-12-22)
**Move:** 1w +0.5% · 4w +1.8% (41st pct of 2y 4w moves) · 13w +1.4% · 52w range position 57% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.43 [textbook] · ^GSPC +0.74 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.42, n=60):** actual +1.8% = ^GSPC +0.4% · HG=F -0.3% · unexplained +1.7%


## 7. Rates

### US 2y  `US2Y`  4.85% (2026-12-22)
**Move:** 1w +18bp · 4w +14bp (58th pct of 2y 4w moves) · 13w +1bp · 52w range position 85% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.60 [textbook] · ^GSPC +0.62 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +14bp = ^GSPC +4bp · CL=F -0bp · unexplained +10bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-16, + = long US 2y):** lev funds +1,257,905 (+32% OI, 4w +113,009, 6th pct of 3y) · asset mgrs -1,691,431 (-42% OI, 4w -64,492, 78th pct of 3y)

### US 10y  `US10Y`  5.01% (2026-12-22)
**Move:** 1w +17bp · 4w +11bp (49th pct of 2y 4w moves) · 13w +4bp · 52w range position 78% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.60 [textbook] · ^NDX +0.59 [INVERTED] · T10YIE (missing) · DE10Y +0.67 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.31, n=60):** actual +11bp = ^NDX +8bp · DE10Y -1bp · CL=F -0bp · unexplained +4bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-16, + = long US 10y):** lev funds +2,539,222 (+40% OI, 4w -27,694, 98th pct of 3y) · asset mgrs -3,194,654 (-51% OI, 4w +138,438, 3rd pct of 3y)

### US 30y  `US30Y`  5.40% (2026-12-22)
**Move:** 1w +16bp · 4w +11bp (47th pct of 2y 4w moves) · 13w +10bp · 52w range position 74% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.96 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +11bp = US2Y +10bp · unexplained +1bp
**Positioning (CFTC UST BOND, 2026-12-16, + = long US 30y):** lev funds +140,211 (+7% OI, 4w +49,756, 3rd pct of 3y) · asset mgrs -306,844 (-16% OI, 4w +2,940, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.25% (2026-12-22)
**Move:** 1w +11bp · 4w -6bp (34th pct of 2y 4w moves) · 13w -22bp · 52w range position 58% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.67 [textbook] · BZ=F +0.40 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -6bp = US10Y +2bp · BZ=F -0bp · unexplained -8bp

### Gilt 10y  `GB10Y`  5.04% (2026-12-22)
**Move:** 1w +6bp · 4w -14bp (59th pct of 2y 4w moves) · 13w -17bp · 52w range position 61% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.78 [textbook] · GBPUSD=X +0.01 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.40, n=60):** actual -14bp = US10Y +5bp · GBPUSD=X +1bp · unexplained -21bp

### JGB 10y  `JP10Y`  2.74% (2026-12-22)
**Move:** 1w +12bp · 4w -4bp (15th pct of 2y 4w moves) · 13w -24bp · 52w range position 66% (lo 2.039 / hi 3.111)
**Drivers (recent corr):** US10Y +0.49 [textbook] · USDJPY=X +0.11 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual -4bp = USDJPY=X +7bp · US10Y +3bp · unexplained -14bp

### Canada 10y  `CA10Y`  3.69% (2026-12-22)
**Move:** 1w +13bp · 4w +2bp (13th pct of 2y 4w moves) · 13w -14bp · 52w range position 65% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.84 [textbook] · CL=F +0.43 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.71, n=60):** actual +2bp = US10Y +7bp · CL=F -0bp · unexplained -5bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  81.45 (2026-12-22)
**Move:** 1w +7.1% · 4w -0.7% (7th pct of 2y 4w moves) · 13w -11.6% · 52w range position 45% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.74 [textbook] · ^GSPC +0.38 [textbook, was INVERTED] · HG=F +0.35 [textbook, was INVERTED] · DX-Y.NYB +0.16 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.31, n=60):** actual -0.7% = ^GSPC -0.9% · HG=F -0.5% · DX-Y.NYB +0.4% · XLE +0.1% · unexplained +0.1%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-16, + = long WTI crude):** managed money -645 (-0% OI, 4w -12,559, 7th pct of 3y) · producers +392,868 (+21% OI, 4w +12,181, 99th pct of 3y)

### Gold  `GC=F`  3,638 (2026-12-22)
**Move:** 1w -2.7% · 4w +2.1% (24th pct of 2y 4w moves) · 13w -15.8% · 52w range position 7% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.48 [textbook] · SI=F +0.91 [textbook] · BTC-USD -0.15 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +2.1% = SI=F +1.6% · DX-Y.NYB -1.0% · BTC-USD +0.5% · unexplained +0.9%
**Positioning (CFTC GOLD, 2026-12-16, + = long Gold):** managed money +106,910 (+29% OI, 4w +5,499, 27th pct of 3y) · producers -152 (-0% OI, 4w +6,969, 99th pct of 3y)

### Silver  `SI=F`  42.13 (2026-12-22)
**Move:** 1w -1.9% · 4w +3.4% (24th pct of 2y 4w moves) · 13w -34.6% · 52w range position 3% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.91 [textbook] · HG=F +0.80 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual +3.3% = GC=F +2.8% · HG=F +1.1% · unexplained -0.6%
**Positioning (CFTC SILVER, 2026-12-16, + = long Silver):** managed money -3,259 (-3% OI, 4w -2,344, 4th pct of 3y) · producers -10,498 (-9% OI, 4w +173, 99th pct of 3y)

### Copper  `HG=F`  5.493 (2026-12-22)
**Move:** 1w +4.8% · 4w +2.4% (26th pct of 2y 4w moves) · 13w -17.7% · 52w range position 17% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.67 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual +2.4% = ^GSPC +1.3% · unexplained +1.1%
**Positioning (CFTC COPPER- #1, 2026-12-16, + = long Copper):** managed money +21,889 (+7% OI, 4w -1,692, 32nd pct of 3y) · producers -17,618 (-6% OI, 4w +9,517, 98th pct of 3y)

### Nat gas (US)  `NG=F`  3.527 (2026-12-22)
**Move:** 1w -8.4% · 4w +6.1% (33rd pct of 2y 4w moves) · 13w +16.7% · 52w range position 20% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F -0.07 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +6.0% = CL=F +0.0% · unexplained +5.9%
**Positioning (CFTC NAT GAS NYME, 2026-12-16, + = long Nat gas (US)):** managed money -238,685 (-16% OI, 4w +1,615, 3rd pct of 3y) · producers +31,265 (+2% OI, 4w +12,897, 98th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  45,659 (2026-12-22)
**Move:** 1w +3.2% · 4w -23.6% (92nd pct of 2y 4w moves) · 13w -47.0% · 52w range position 3% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.43 [textbook] · DX-Y.NYB -0.24 [weak] · GC=F -0.15 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -26.9% = ^NDX +5.5% · DX-Y.NYB -4.8% · GC=F -0.4% · unexplained -27.2%
**Positioning (CFTC BITCOIN, 2026-12-16, + = long Bitcoin):** lev funds -2,942 (-14% OI, 4w -2,001, 96th pct of 3y) · asset mgrs +2,937 (+14% OI, 4w +1,732, 13th pct of 3y)


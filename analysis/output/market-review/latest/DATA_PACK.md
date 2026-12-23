# Market Review Data Pack: 2026-12-23

Fetched 2026-12-23T02:53:02+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-24: The read operation timed out · calendar 2026-12-25: The read operation timed out · calendar 2026-12-26: The read operation timed out · calendar 2026-12-27: The read operation timed out · calendar 2026-12-28: The read operation timed out · calendar 2026-12-29: The read operation timed out · calendar 2026-12-30: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.68 | -0.01 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.58 | +0.31 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.79 | +0.38 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.26 | +0.07 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.55 | +0.29 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.40 | +0.66 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.72 | +0.34 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.21 | +0.32 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 17.4 (1y pct 48) · MOVE 87 (1y pct 72). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.069 (2026-12-23)
**Move:** 1w +0.2% · 4w -2.5% (84th pct of 2y 4w moves) · 13w -6.1% · 52w range position 2% (lo 1.067 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.35 [textbook] · US_DE10 -0.19 [weak] · FR_DE (missing) · ^STOXX50E +0.46 [textbook] · BZ=F -0.18 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.10, n=60):** actual -2.6% = US_EA2 -0.6% · US_DE10 +0.3% · ^STOXX50E +0.2% · BZ=F -0.0% · unexplained -2.4%
**Positioning (CFTC EURO FX, 2026-12-16, + = long EURUSD):** lev funds -79,224 (-9% OI, 4w -23,001, 1st pct of 3y) · asset mgrs +241,819 (+29% OI, 4w +91,257, 30th pct of 3y)

### USDJPY  `USDJPY=X`  161.7 (2026-12-23)
**Move:** 1w -0.3% · 4w +1.5% (57th pct of 2y 4w moves) · 13w +2.2% · 52w range position 81% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.21 [weak] · US_JP10 +0.45 [textbook] · ^NDX -0.02 [weak] · ^VIX +0.02 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +1.5% = US10Y +0.3% · ^VIX +0.1% · US_JP10 +0.0% · ^NDX -0.0% · unexplained +1.1%
**Positioning (CFTC JAPANESE YEN, 2026-12-16, + = long USDJPY):** lev funds +27,749 (+7% OI, 4w +20,067, 37th pct of 3y) · asset mgrs +32,872 (+9% OI, 4w +123,418, 73rd pct of 3y)

### GBPUSD  `GBPUSD=X`  1.278 (2026-12-23)
**Move:** 1w +0.2% · 4w -2.5% (88th pct of 2y 4w moves) · 13w -3.5% · 52w range position 2% (lo 1.276 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.13 [weak] · GB10Y +0.04 [weak] · ^GSPC +0.40 [textbook] · EURUSD=X +0.92 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.79, n=59):** actual -2.6% = EURUSD=X -2.0% · US_GB10 -0.3% · GB10Y +0.1% · ^GSPC +0.1% · unexplained -0.4%
**Positioning (CFTC BRITISH POUND, 2026-12-16, + = long GBPUSD):** lev funds +5,188 (+2% OI, 4w -21,720, 6th pct of 3y) · asset mgrs -36,213 (-15% OI, 4w +62,893, 72nd pct of 3y)

### USDCAD  `USDCAD=X`  1.435 (2026-12-23)
**Move:** 1w -0.9% · 4w +0.9% (46th pct of 2y 4w moves) · 13w +1.7% · 52w range position 86% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.16 [weak] · US_CA2 +0.41 [textbook] · ^GSPC -0.43 [textbook] → **in charge: ^GSPC** (Risk appetite (CAD is pro-cyclical))
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +0.9% = US_CA2 +0.5% · ^GSPC -0.1% · CL=F -0.0% · unexplained +0.5%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-16, + = long USDCAD):** lev funds +57,168 (+19% OI, 4w -14,629, 53rd pct of 3y) · asset mgrs +83,782 (+28% OI, 4w +92,773, 66th pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6504 (2026-12-23)
**Move:** 1w +1.8% · 4w -1.9% (65th pct of 2y 4w moves) · 13w -7.5% · 52w range position 13% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.67 [textbook] · ^NDX +0.55 [textbook] · GC=F +0.35 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual -1.9% = ^NDX +0.3% · HG=F +0.2% · GC=F -0.1% · unexplained -2.3%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-16, + = long AUDUSD):** lev funds +20,437 (+7% OI, 4w -15,543, 68th pct of 3y) · asset mgrs -70,396 (-24% OI, 4w +106,885, 20th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.538 (2026-12-23)
**Move:** 1w +1.2% · 4w -1.9% (58th pct of 2y 4w moves) · 13w -5.2% · 52w range position 8% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.78 [textbook] · ^GSPC +0.37 [textbook] · US2Y -0.06 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.45, n=60):** actual -1.9% = AUDUSD=X -1.2% · US2Y -0.2% · ^GSPC +0.0% · unexplained -0.5%
**Positioning (CFTC NZ DOLLAR, 2026-12-16, + = long NZDUSD):** lev funds -21,662 (-16% OI, 4w -590, 13th pct of 3y) · asset mgrs -35,491 (-27% OI, 4w +16,119, 36th pct of 3y)

### USDCHF  `USDCHF=X`  0.8653 (2026-12-23)
**Move:** 1w -0.8% · 4w +4.1% (96th pct of 2y 4w moves) · 13w +4.9% · 52w range position 93% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y +0.06 [weak] · ^VIX +0.37 [INVERTED] · GC=F -0.33 [textbook] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +4.0% = US10Y +0.5% · ^VIX -0.2% · GC=F -0.1% · unexplained +3.8%
**Positioning (CFTC SWISS FRANC, 2026-12-16, + = long USDCHF):** lev funds +12,750 (+13% OI, 4w -4,052, 77th pct of 3y) · asset mgrs +28,308 (+29% OI, 4w +18,754, 42nd pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.209 (2026-12-23)
**Move:** 1w +0.5% · 4w +0.0% (2nd pct of 2y 4w moves) · 13w -2.5% · 52w range position 58% (lo 1.147 / hi 1.254)
**Drivers (recent corr):** HG=F +0.36 [textbook] · ^AXJO +0.30 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +0.0% = HG=F +0.2% · ^AXJO -0.0% · unexplained -0.1%

### EURGBP  `EURGBP=X`  0.8365 (2026-12-23)
**Move:** 1w +0.0% · 4w -0.0% (2nd pct of 2y 4w moves) · 13w -2.7% · 52w range position 10% (lo 0.8324 / hi 0.8748)
**Drivers (recent corr):** GB10Y +0.08 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=59):** actual +0.1% = GB10Y +0.0% · unexplained +0.0%

### EURCHF  `EURCHF=X`  0.925 (2026-12-23)
**Move:** 1w -0.7% · 4w +1.4% (85th pct of 2y 4w moves) · 13w -1.5% · 52w range position 51% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.02 [weak] · FR_DE (missing) · ^VIX +0.14 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +1.4% = ^STOXX50E +0.3% · ^VIX -0.2% · unexplained +1.3%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.95 (2026-12-23)
**Move:** 1w -0.2% · 4w +1.8% (58th pct of 2y 4w moves) · 13w +13.7% · 52w range position 98% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.40 [textbook] · ^GSPC -0.36 [textbook] · CL=F -0.25 [weak] · USDBRL=X +0.32 [textbook] → **in charge: ^VIX** (Carry unwinds when vol rises)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +1.8% = ^VIX +1.0% · ^GSPC -0.5% · USDBRL=X -0.2% · CL=F +0.0% · unexplained +1.4%
**Positioning (CFTC MEXICAN PESO, 2026-12-16, + = long USDMXN):** lev funds -13,509 (-9% OI, 4w +42,808, 69th pct of 3y) · asset mgrs +35,147 (+22% OI, 4w -3,175, 96th pct of 3y)

### USDBRL  `USDBRL=X`  5.659 (2026-12-23)
**Move:** 1w -1.8% · 4w -2.8% (66th pct of 2y 4w moves) · 13w +9.6% · 52w range position 73% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.50 [textbook] · HG=F -0.24 [weak] · EWZ -0.35 [textbook] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.66, n=60):** actual -2.8% = ^VIX -0.0% · EWZ +0.0% · HG=F +0.0% · unexplained -2.8%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-16, + = long USDBRL):** lev funds -8,861 (-11% OI, 4w +15,091, 24th pct of 3y) · asset mgrs -25,445 (-31% OI, 4w -6,679, 66th pct of 3y)

### USDZAR  `USDZAR=X`  17.82 (2026-12-23)
**Move:** 1w +0.6% · 4w +1.6% (50th pct of 2y 4w moves) · 13w +8.9% · 52w range position 100% (lo 15.71 / hi 17.82)
**Drivers (recent corr):** GC=F -0.42 [textbook] · ^VIX +0.54 [textbook] · HG=F -0.19 [weak] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +1.5% = ^VIX -0.5% · GC=F -0.2% · HG=F -0.1% · unexplained +2.4%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-16, + = long USDZAR):** lev funds +1,775 (+4% OI, 4w +10,003, 73rd pct of 3y) · asset mgrs -8,680 (-20% OI, 4w -1,461, 66th pct of 3y)

### USDKRW  `USDKRW=X`  1,337 (2026-12-23)
**Move:** 1w -1.2% · 4w -0.4% (19th pct of 2y 4w moves) · 13w -1.9% · 52w range position 11% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.45 [textbook] · SOXX -0.21 [weak] · DX-Y.NYB +0.31 [textbook] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.12, n=60):** actual -0.4% = DX-Y.NYB +0.9% · SOXX -0.4% · ^KS11 -0.2% · unexplained -0.8%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.44 (2026-12-23)
**Move:** 1w -0.2% · 4w +0.1% (24th pct of 2y 4w moves) · 13w +0.2% · 52w range position 80% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.39 [textbook] · EURPLN=X +0.64 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +0.1% = EURPLN=X -0.1% · ^STOXX50E -0.0% · unexplained +0.3%

### EURPLN  `EURPLN=X`  4.442 (2026-12-23)
**Move:** 1w -0.5% · 4w -0.6% (53rd pct of 2y 4w moves) · 13w +1.5% · 52w range position 87% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.42 [textbook] · ^VIX +0.40 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual -0.6% = ^STOXX50E -0.3% · ^VIX -0.2% · unexplained -0.1%


## 6. Equities

### S&P 500  `^GSPC`  7,318 (2026-12-23)
**Move:** 1w +4.9% · 4w +1.9% (39th pct of 2y 4w moves) · 13w -5.0% · 52w range position 66% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.59 [INVERTED] · HYG_TLT +0.81 [textbook] · DX-Y.NYB -0.26 [weak] · CL=F +0.37 [INVERTED, was textbook] · ^VIX -0.90 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual +1.9% = ^VIX +4.7% · HYG_TLT +0.9% · US10Y -0.3% · DX-Y.NYB -0.1% · CL=F +0.0% · unexplained -3.3%
**Positioning (CFTC E-MINI S&P 500, 2026-12-16, + = long S&P 500):** lev funds -176,284 (-7% OI, 4w +56,153, 99th pct of 3y) · asset mgrs +890,877 (+34% OI, 4w -25,673, 23rd pct of 3y)

### Nasdaq 100  `^NDX`  27,528 (2026-12-23)
**Move:** 1w +4.9% · 4w +5.7% (75th pct of 2y 4w moves) · 13w -9.7% · 52w range position 55% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.58 [INVERTED] · SOXX +0.91 [textbook] · HYG_TLT +0.79 [textbook] · BTC-USD +0.40 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual +5.5% = SOXX +5.7% · HYG_TLT +1.5% · BTC-USD -1.4% · US10Y -0.9% · unexplained +0.6%
**Positioning (CFTC NASDAQ MINI, 2026-12-16, + = long Nasdaq 100):** lev funds +6,566 (+2% OI, 4w +15,503, 96th pct of 3y) · asset mgrs +71,798 (+22% OI, 4w -14,672, 39th pct of 3y)

### Russell 2000  `^RUT`  2,677 (2026-12-23)
**Move:** 1w +2.7% · 4w -1.0% (14th pct of 2y 4w moves) · 13w -5.7% · 52w range position 40% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.52 [INVERTED] · HYG_TLT +0.73 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -1.0% = ^GSPC +1.8% · US2Y -0.7% · HYG_TLT -0.3% · unexplained -1.8%

### Euro Stoxx 50  `^STOXX50E`  6,160 (2026-12-23)
**Move:** 1w +3.6% · 4w +4.5% (78th pct of 2y 4w moves) · 13w -2.2% · 52w range position 63% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.62 [textbook] · BZ=F +0.30 [INVERTED, was textbook] · EURUSD=X +0.46 [INVERTED] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +4.4% = ^GSPC +0.9% · EURUSD=X -0.5% · BZ=F +0.3% · unexplained +3.7%

### CAC 40  `^FCHI`  8,222 (2026-12-23)
**Move:** 1w +2.6% · 4w +3.0% (59th pct of 2y 4w moves) · 13w +1.2% · 52w range position 52% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.93 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +3.0% = ^STOXX50E +3.3% · unexplained -0.3%

### DAX  `^GDAXI`  25,787 (2026-12-23)
**Move:** 1w +3.9% · 4w +4.4% (74th pct of 2y 4w moves) · 13w +1.5% · 52w range position 78% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.58 [INVERTED] · ^GSPC +0.48 [textbook] → **in charge: DE10Y** (Bund yields)
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +4.3% = ^GSPC +0.8% · DE10Y +0.0% · unexplained +3.5%

### FTSE 100  `^FTSE`  10,754 (2026-12-23)
**Move:** 1w +2.4% · 4w +3.1% (73rd pct of 2y 4w moves) · 13w +0.5% · 52w range position 80% (lo 9,866 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.25 [weak] · GBPUSD=X +0.43 [INVERTED] · GB10Y +0.49 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.07, n=59):** actual +2.7% = GBPUSD=X -1.3% · GB10Y +0.1% · BZ=F +0.0% · unexplained +3.8%

### Nikkei 225  `^N225`  60,342 (2026-12-23)
**Move:** 1w +4.0% · 4w +5.8% (59th pct of 2y 4w moves) · 13w -7.2% · 52w range position 45% (lo 50,339 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.27 [weak] · ^NDX +0.57 [textbook] · SOXX +0.43 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.36, n=60):** actual +5.7% = ^NDX +2.2% · USDJPY=X -1.0% · SOXX +0.9% · unexplained +3.5%

### KOSPI  `^KS11`  5,191 (2026-12-23)
**Move:** 1w +3.0% · 4w +10.5% (66th pct of 2y 4w moves) · 13w -26.7% · 52w range position 22% (lo 4,109 / hi 9,115)
**Drivers (recent corr):** SOXX +0.26 [weak] · ^NDX +0.42 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +10.0% = SOXX +4.9% · ^NDX +0.1% · unexplained +5.1%

### Hang Seng  `^HSI`  22,812 (2026-12-23)
**Move:** 1w +3.9% · 4w +3.9% (55th pct of 2y 4w moves) · 13w -8.1% · 52w range position 15% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.02 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +3.8% = ^NDX +0.1% · unexplained +3.7%

### ASX 200  `^AXJO`  8,969 (2026-12-23)
**Move:** 1w +2.8% · 4w +3.2% (69th pct of 2y 4w moves) · 13w +2.3% · 52w range position 67% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.46 [textbook] · ^GSPC +0.69 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.42, n=60):** actual +3.1% = ^GSPC +0.5% · HG=F +0.3% · unexplained +2.4%


## 7. Rates

### US 2y  `US2Y`  4.85% (2026-12-23)
**Move:** 1w +13bp · 4w +19bp (71st pct of 2y 4w moves) · 13w -14bp · 52w range position 85% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.66 [textbook] · ^GSPC +0.62 [textbook] → **in charge: CL=F** (Oil -> headline inflation -> Fed (flips - in a growth scare))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +19bp = ^GSPC +4bp · CL=F +0bp · unexplained +15bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-16, + = long US 2y):** lev funds +1,257,905 (+32% OI, 4w +113,009, 6th pct of 3y) · asset mgrs -1,691,431 (-42% OI, 4w -64,492, 78th pct of 3y)

### US 10y  `US10Y`  5.01% (2026-12-23)
**Move:** 1w +12bp · 4w +16bp (67th pct of 2y 4w moves) · 13w -10bp · 52w range position 78% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.68 [textbook] · ^NDX +0.58 [INVERTED] · T10YIE (missing) · DE10Y +0.61 [textbook] → **in charge: CL=F** (Oil / inflation channel (- = growth-scare channel))
**Last 20 sessions decomposed (R² 0.31, n=60):** actual +16bp = ^NDX +7bp · DE10Y +0bp · CL=F +0bp · unexplained +9bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-16, + = long US 10y):** lev funds +2,539,222 (+40% OI, 4w -27,694, 98th pct of 3y) · asset mgrs -3,194,654 (-51% OI, 4w +138,438, 3rd pct of 3y)

### US 30y  `US30Y`  5.41% (2026-12-23)
**Move:** 1w +11bp · 4w +17bp (73rd pct of 2y 4w moves) · 13w +1bp · 52w range position 75% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.95 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +17bp = US2Y +13bp · unexplained +4bp
**Positioning (CFTC UST BOND, 2026-12-16, + = long US 30y):** lev funds +140,211 (+7% OI, 4w +49,756, 3rd pct of 3y) · asset mgrs -306,844 (-16% OI, 4w +2,940, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.28% (2026-12-23)
**Move:** 1w +14bp · 4w +1bp (6th pct of 2y 4w moves) · 13w -21bp · 52w range position 61% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.61 [textbook] · BZ=F +0.60 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +1bp = US10Y +3bp · BZ=F -0bp · unexplained -2bp

### Gilt 10y  `GB10Y`  5.04% (2026-12-22)
**Move:** 1w +6bp · 4w -14bp (59th pct of 2y 4w moves) · 13w -17bp · 52w range position 61% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.76 [textbook] · GBPUSD=X +0.04 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.40, n=59):** actual -14bp = US10Y +5bp · GBPUSD=X +2bp · unexplained -21bp

### JGB 10y  `JP10Y`  2.75% (2026-12-23)
**Move:** 1w +14bp · 4w +4bp (17th pct of 2y 4w moves) · 13w -23bp · 52w range position 67% (lo 2.039 / hi 3.111)
**Drivers (recent corr):** US10Y +0.51 [textbook] · USDJPY=X +0.15 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual +4bp = USDJPY=X +6bp · US10Y +3bp · unexplained -5bp

### Canada 10y  `CA10Y`  3.74% (2026-12-23)
**Move:** 1w +16bp · 4w +9bp (40th pct of 2y 4w moves) · 13w -22bp · 52w range position 71% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.86 [textbook] · CL=F +0.45 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.72, n=60):** actual +9bp = US10Y +11bp · CL=F +0bp · unexplained -2bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  84.04 (2026-12-23)
**Move:** 1w +7.3% · 4w +0.4% (4th pct of 2y 4w moves) · 13w -11.2% · 52w range position 49% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.72 [textbook] · ^GSPC +0.37 [textbook, was INVERTED] · HG=F +0.41 [textbook, was INVERTED] · DX-Y.NYB +0.17 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.31, n=60):** actual +0.4% = ^GSPC -0.9% · XLE -0.5% · HG=F -0.5% · DX-Y.NYB -0.2% · unexplained +2.5%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-16, + = long WTI crude):** managed money -645 (-0% OI, 4w -12,559, 7th pct of 3y) · producers +392,868 (+21% OI, 4w +12,181, 99th pct of 3y)

### Gold  `GC=F`  3,625 (2026-12-23)
**Move:** 1w -0.4% · 4w +2.5% (28th pct of 2y 4w moves) · 13w -15.7% · 52w range position 6% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.49 [textbook] · SI=F +0.91 [textbook] · BTC-USD -0.13 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +2.5% = SI=F +2.2% · DX-Y.NYB -1.0% · BTC-USD +0.5% · unexplained +0.8%
**Positioning (CFTC GOLD, 2026-12-16, + = long Gold):** managed money +106,910 (+29% OI, 4w +5,499, 27th pct of 3y) · producers -152 (-0% OI, 4w +6,969, 99th pct of 3y)

### Silver  `SI=F`  41.88 (2026-12-23)
**Move:** 1w +1.2% · 4w +4.6% (32nd pct of 2y 4w moves) · 13w -34.0% · 52w range position 2% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.91 [textbook] · HG=F +0.83 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual +4.5% = GC=F +3.3% · HG=F +1.4% · unexplained -0.2%
**Positioning (CFTC SILVER, 2026-12-16, + = long Silver):** managed money -3,259 (-3% OI, 4w -2,344, 4th pct of 3y) · producers -10,498 (-9% OI, 4w +173, 99th pct of 3y)

### Copper  `HG=F`  5.481 (2026-12-23)
**Move:** 1w +4.9% · 4w +2.8% (30th pct of 2y 4w moves) · 13w -18.4% · 52w range position 16% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.65 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +2.7% = ^GSPC +1.2% · unexplained +1.6%
**Positioning (CFTC COPPER- #1, 2026-12-16, + = long Copper):** managed money +21,889 (+7% OI, 4w -1,692, 32nd pct of 3y) · producers -17,618 (-6% OI, 4w +9,517, 98th pct of 3y)

### Nat gas (US)  `NG=F`  3.51 (2026-12-23)
**Move:** 1w -9.9% · 4w +7.4% (39th pct of 2y 4w moves) · 13w +6.5% · 52w range position 20% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F -0.06 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +7.1% = CL=F -0.0% · unexplained +7.1%
**Positioning (CFTC NAT GAS NYME, 2026-12-16, + = long Nat gas (US)):** managed money -238,685 (-16% OI, 4w +1,615, 3rd pct of 3y) · producers +31,265 (+2% OI, 4w +12,897, 98th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  47,117 (2026-12-23)
**Move:** 1w +7.1% · 4w -22.0% (87th pct of 2y 4w moves) · 13w -44.2% · 52w range position 6% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.40 [textbook] · DX-Y.NYB -0.22 [weak] · GC=F -0.13 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.28, n=60):** actual -24.8% = DX-Y.NYB -5.3% · ^NDX +4.8% · GC=F -0.4% · unexplained -23.8%
**Positioning (CFTC BITCOIN, 2026-12-16, + = long Bitcoin):** lev funds -2,942 (-14% OI, 4w -2,001, 96th pct of 3y) · asset mgrs +2,937 (+14% OI, 4w +1,732, 13th pct of 3y)


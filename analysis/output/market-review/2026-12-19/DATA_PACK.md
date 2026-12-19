# Market Review Data Pack: 2026-12-19

Fetched 2026-12-19T13:33:07+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-20: The read operation timed out · calendar 2026-12-21: The read operation timed out · calendar 2026-12-22: The read operation timed out · calendar 2026-12-23: The read operation timed out · calendar 2026-12-24: The read operation timed out · calendar 2026-12-25: The read operation timed out · calendar 2026-12-26: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.52 | +0.04 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.48 | +0.33 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.60 | +0.43 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.01 | -0.04 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.39 | +0.39 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.48 | +0.64 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.74 | +0.35 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.18 | +0.33 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 17.4 (1y pct 49) · MOVE 87 (1y pct 73). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.073 (2026-12-18)
**Move:** 1w -0.3% · 4w -2.2% (75th pct of 2y 4w moves) · 13w -6.5% · 52w range position 4% (lo 1.067 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.37 [textbook] · US_DE10 -0.18 [weak] · FR_DE (missing) · ^STOXX50E +0.13 [weak] · BZ=F +0.03 [weak] → **in charge: US_EA2** (US-euro 2y rate gap: wider = USD-positive)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -2.2% = US_EA2 -0.5% · US_DE10 +0.3% · ^STOXX50E +0.1% · BZ=F +0.0% · unexplained -2.2%
**Positioning (CFTC EURO FX, 2026-12-16, + = long EURUSD):** lev funds -79,224 (-9% OI, 4w -23,001, 1st pct of 3y) · asset mgrs +241,819 (+29% OI, 4w +91,257, 30th pct of 3y)

### USDJPY  `USDJPY=X`  161.5 (2026-12-18)
**Move:** 1w -0.0% · 4w +1.1% (42nd pct of 2y 4w moves) · 13w +3.4% · 52w range position 79% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.18 [weak] · US_JP10 +0.40 [textbook] · ^NDX -0.31 [INVERTED] · ^VIX +0.29 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +1.1% = ^NDX +0.1% · US_JP10 +0.1% · US10Y +0.1% · ^VIX +0.1% · unexplained +0.8%
**Positioning (CFTC JAPANESE YEN, 2026-12-16, + = long USDJPY):** lev funds +27,749 (+7% OI, 4w +20,067, 36th pct of 3y) · asset mgrs +32,872 (+9% OI, 4w +123,418, 73rd pct of 3y)

### GBPUSD  `GBPUSD=X`  1.279 (2026-12-18)
**Move:** 1w -0.9% · 4w -2.2% (80th pct of 2y 4w moves) · 13w -4.2% · 52w range position 3% (lo 1.276 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.09 [weak] · GB10Y -0.07 [weak] · ^GSPC +0.14 [weak] · EURUSD=X +0.93 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.77, n=60):** actual -2.3% = EURUSD=X -1.8% · US_GB10 -0.3% · ^GSPC +0.2% · GB10Y +0.0% · unexplained -0.3%
**Positioning (CFTC BRITISH POUND, 2026-12-16, + = long GBPUSD):** lev funds +5,188 (+2% OI, 4w -21,720, 6th pct of 3y) · asset mgrs -36,213 (-15% OI, 4w +62,893, 71st pct of 3y)

### USDCAD  `USDCAD=X`  1.444 (2026-12-18)
**Move:** 1w +0.2% · 4w +0.7% (31st pct of 2y 4w moves) · 13w +3.2% · 52w range position 96% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.27 [weak] · US_CA2 +0.41 [textbook] · ^GSPC -0.18 [weak] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual +0.7% = US_CA2 +0.6% · ^GSPC -0.3% · CL=F +0.0% · unexplained +0.3%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-16, + = long USDCAD):** lev funds +57,168 (+19% OI, 4w -14,629, 53rd pct of 3y) · asset mgrs +83,782 (+28% OI, 4w +92,773, 66th pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6446 (2026-12-18)
**Move:** 1w -0.7% · 4w -3.2% (86th pct of 2y 4w moves) · 13w -9.4% · 52w range position 6% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.45 [textbook] · ^NDX +0.39 [textbook] · GC=F +0.30 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual -3.2% = ^NDX +0.6% · GC=F -0.2% · HG=F -0.1% · unexplained -3.5%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-16, + = long AUDUSD):** lev funds +20,437 (+7% OI, 4w -15,543, 68th pct of 3y) · asset mgrs -70,396 (-24% OI, 4w +106,885, 20th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.5347 (2026-12-18)
**Move:** 1w -0.0% · 4w -2.4% (70th pct of 2y 4w moves) · 13w -6.6% · 52w range position 4% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.76 [textbook] · ^GSPC +0.14 [weak] · US2Y -0.15 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual -2.5% = AUDUSD=X -2.1% · US2Y -0.1% · ^GSPC +0.0% · unexplained -0.3%
**Positioning (CFTC NZ DOLLAR, 2026-12-16, + = long NZDUSD):** lev funds -21,662 (-16% OI, 4w -590, 13th pct of 3y) · asset mgrs -35,491 (-27% OI, 4w +16,119, 36th pct of 3y)

### USDCHF  `USDCHF=X`  0.8668 (2026-12-18)
**Move:** 1w +0.2% · 4w +2.7% (82nd pct of 2y 4w moves) · 13w +5.1% · 52w range position 95% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y +0.18 [weak] · ^VIX +0.32 [INVERTED] · GC=F -0.20 [weak] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +2.7% = ^VIX -0.4% · US10Y +0.2% · GC=F -0.1% · unexplained +2.9%
**Positioning (CFTC SWISS FRANC, 2026-12-16, + = long USDCHF):** lev funds +12,750 (+13% OI, 4w -4,052, 77th pct of 3y) · asset mgrs +28,308 (+29% OI, 4w +18,754, 42nd pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.205 (2026-12-18)
**Move:** 1w -0.7% · 4w -0.7% (41st pct of 2y 4w moves) · 13w -3.0% · 52w range position 56% (lo 1.145 / hi 1.254)
**Drivers (recent corr):** HG=F +0.44 [textbook] · ^AXJO +0.13 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.7% = HG=F -0.1% · ^AXJO -0.0% · unexplained -0.6%

### EURGBP  `EURGBP=X`  0.8388 (2026-12-18)
**Move:** 1w +0.6% · 4w +0.1% (8th pct of 2y 4w moves) · 13w -2.4% · 52w range position 15% (lo 0.8324 / hi 0.876)
**Drivers (recent corr):** GB10Y -0.07 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.02, n=60):** actual +0.1% = GB10Y +0.1% · unexplained -0.0%

### EURCHF  `EURCHF=X`  0.9301 (2026-12-18)
**Move:** 1w -0.1% · 4w +0.4% (31st pct of 2y 4w moves) · 13w -1.7% · 52w range position 63% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.06 [weak] · FR_DE (missing) · ^VIX +0.43 [INVERTED] → **in charge: ^VIX** (Haven flows)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual +0.4% = ^VIX -0.4% · ^STOXX50E +0.2% · unexplained +0.6%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.92 (2026-12-18)
**Move:** 1w -0.4% · 4w +4.4% (91st pct of 2y 4w moves) · 13w +16.1% · 52w range position 98% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.25 [weak] · ^GSPC -0.23 [weak] · CL=F -0.08 [weak] · USDBRL=X +0.18 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +4.3% = ^VIX +1.7% · ^GSPC -1.5% · USDBRL=X -0.4% · CL=F -0.3% · unexplained +4.7%
**Positioning (CFTC MEXICAN PESO, 2026-12-16, + = long USDMXN):** lev funds -13,509 (-9% OI, 4w +42,808, 69th pct of 3y) · asset mgrs +35,147 (+22% OI, 4w -3,175, 96th pct of 3y)

### USDBRL  `USDBRL=X`  5.664 (2026-12-18)
**Move:** 1w -1.9% · 4w -4.5% (91st pct of 2y 4w moves) · 13w +10.5% · 52w range position 74% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.28 [weak] · HG=F -0.14 [weak] · EWZ -0.37 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.66, n=60):** actual -4.7% = EWZ -1.1% · ^VIX -0.0% · HG=F +0.0% · unexplained -3.6%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-16, + = long USDBRL):** lev funds -8,861 (-11% OI, 4w +15,091, 25th pct of 3y) · asset mgrs -25,445 (-31% OI, 4w -6,679, 66th pct of 3y)

### USDZAR  `USDZAR=X`  17.66 (2026-12-18)
**Move:** 1w +0.1% · 4w +1.0% (29th pct of 2y 4w moves) · 13w +8.7% · 52w range position 98% (lo 15.71 / hi 17.71)
**Drivers (recent corr):** GC=F -0.52 [textbook] · ^VIX +0.53 [textbook] · HG=F -0.42 [textbook] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +1.0% = ^VIX -0.9% · GC=F -0.4% · HG=F +0.1% · unexplained +2.1%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-16, + = long USDZAR):** lev funds +1,775 (+4% OI, 4w +10,003, 74th pct of 3y) · asset mgrs -8,680 (-20% OI, 4w -1,461, 65th pct of 3y)

### USDKRW  `USDKRW=X`  1,339 (2026-12-18)
**Move:** 1w +1.0% · 4w +0.3% (13th pct of 2y 4w moves) · 13w -3.0% · 52w range position 11% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.36 [textbook] · SOXX -0.10 [weak] · DX-Y.NYB +0.28 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.11, n=60):** actual +0.3% = DX-Y.NYB +0.8% · SOXX -0.5% · ^KS11 -0.1% · unexplained +0.1%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.48 (2026-12-18)
**Move:** 1w +0.0% · 4w +0.3% (46th pct of 2y 4w moves) · 13w +0.7% · 52w range position 89% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.30 [weak] · EURPLN=X +0.59 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual +0.3% = EURPLN=X +0.1% · ^STOXX50E -0.0% · unexplained +0.2%

### EURPLN  `EURPLN=X`  4.446 (2026-12-18)
**Move:** 1w -0.7% · 4w +0.2% (25th pct of 2y 4w moves) · 13w +2.1% · 52w range position 89% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.41 [textbook] · ^VIX +0.30 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +0.2% = ^VIX -0.4% · ^STOXX50E -0.2% · unexplained +0.8%


## 6. Equities

### S&P 500  `^GSPC`  7,301 (2026-12-18)
**Move:** 1w +3.3% · 4w +5.7% (85th pct of 2y 4w moves) · 13w -4.6% · 52w range position 65% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.47 [INVERTED] · HYG_TLT +0.60 [textbook] · DX-Y.NYB -0.01 [weak] · CL=F +0.00 [weak] · ^VIX -0.94 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual +5.5% = ^VIX +8.0% · HYG_TLT +0.3% · DX-Y.NYB -0.1% · US10Y -0.1% · CL=F -0.1% · unexplained -2.5%
**Positioning (CFTC E-MINI S&P 500, 2026-12-16, + = long S&P 500):** lev funds -176,284 (-7% OI, 4w +56,153, 99th pct of 3y) · asset mgrs +890,877 (+34% OI, 4w -25,673, 23rd pct of 3y)

### Nasdaq 100  `^NDX`  27,827 (2026-12-18)
**Move:** 1w +5.8% · 4w +11.2% (92nd pct of 2y 4w moves) · 13w -6.1% · 52w range position 59% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.48 [INVERTED] · SOXX +0.94 [textbook] · HYG_TLT +0.60 [textbook] · BTC-USD +0.48 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +10.6% = SOXX +7.5% · BTC-USD -1.5% · HYG_TLT +0.6% · US10Y -0.4% · unexplained +4.4%
**Positioning (CFTC NASDAQ MINI, 2026-12-16, + = long Nasdaq 100):** lev funds +6,566 (+2% OI, 4w +15,503, 96th pct of 3y) · asset mgrs +71,798 (+22% OI, 4w -14,672, 39th pct of 3y)

### Russell 2000  `^RUT`  2,687 (2026-12-18)
**Move:** 1w +1.5% · 4w +4.1% (56th pct of 2y 4w moves) · 13w -6.1% · 52w range position 42% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.42 [INVERTED] · HYG_TLT +0.54 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +4.0% = ^GSPC +5.4% · US2Y -0.4% · HYG_TLT -0.1% · unexplained -0.9%

### Euro Stoxx 50  `^STOXX50E`  6,121 (2026-12-18)
**Move:** 1w +0.7% · 4w +3.0% (57th pct of 2y 4w moves) · 13w -1.9% · 52w range position 59% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.67 [textbook] · BZ=F -0.11 [weak] · EURUSD=X +0.13 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +3.0% = ^GSPC +2.6% · EURUSD=X -0.4% · BZ=F +0.2% · unexplained +0.6%

### CAC 40  `^FCHI`  8,154 (2026-12-18)
**Move:** 1w -0.9% · 4w +2.9% (56th pct of 2y 4w moves) · 13w +1.1% · 52w range position 46% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.90 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual +2.8% = ^STOXX50E +2.2% · unexplained +0.6%

### DAX  `^GDAXI`  25,465 (2026-12-18)
**Move:** 1w +0.6% · 4w +2.7% (50th pct of 2y 4w moves) · 13w +0.6% · 52w range position 71% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.56 [INVERTED] · ^GSPC +0.60 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.34, n=60):** actual +2.6% = ^GSPC +2.4% · DE10Y -0.4% · unexplained +0.6%

### FTSE 100  `^FTSE`  10,685 (2026-12-18)
**Move:** 1w -1.0% · 4w +3.3% (74th pct of 2y 4w moves) · 13w +0.2% · 52w range position 74% (lo 9,866 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.03 [weak] · GBPUSD=X +0.28 [weak] · GB10Y +0.38 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.07, n=60):** actual +3.2% = GBPUSD=X -1.0% · GB10Y +0.5% · BZ=F +0.1% · unexplained +3.7%

### Nikkei 225  `^N225`  60,482 (2026-12-18)
**Move:** 1w +5.1% · 4w +7.2% (71st pct of 2y 4w moves) · 13w -7.0% · 52w range position 48% (lo 49,507 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.43 [INVERTED] · ^NDX +0.60 [textbook] · SOXX +0.59 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +6.9% = ^NDX +1.1% · SOXX +0.9% · USDJPY=X -0.7% · unexplained +5.6%

### KOSPI  `^KS11`  5,150 (2026-12-18)
**Move:** 1w +1.7% · 4w +5.8% (45th pct of 2y 4w moves) · 13w -25.3% · 52w range position 22% (lo 4,021 / hi 9,115)
**Drivers (recent corr):** SOXX +0.58 [textbook] · ^NDX +0.60 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +5.6% = SOXX +3.5% · ^NDX -0.8% · unexplained +2.9%

### Hang Seng  `^HSI`  22,007 (2026-12-18)
**Move:** 1w -1.0% · 4w -1.8% (27th pct of 2y 4w moves) · 13w -11.1% · 52w range position 2% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.05 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -1.8% = ^NDX +0.1% · unexplained -1.9%

### ASX 200  `^AXJO`  8,788 (2026-12-18)
**Move:** 1w -1.0% · 4w +2.3% (51st pct of 2y 4w moves) · 13w +0.7% · 52w range position 47% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.54 [textbook] · ^GSPC +0.73 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.40, n=60):** actual +2.3% = HG=F -0.5% · ^GSPC +0.1% · unexplained +2.7%


## 7. Rates

### US 2y  `US2Y`  4.82% (2026-12-18)
**Move:** 1w +8bp · 4w +12bp (48th pct of 2y 4w moves) · 13w -4bp · 52w range position 83% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.47 [textbook] · ^GSPC +0.54 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +12bp = ^GSPC +12bp · CL=F -1bp · unexplained +1bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-16, + = long US 2y):** lev funds +1,257,905 (+32% OI, 4w +113,009, 6th pct of 3y) · asset mgrs -1,691,431 (-42% OI, 4w -64,492, 77th pct of 3y)

### US 10y  `US10Y`  4.98% (2026-12-18)
**Move:** 1w +10bp · 4w +7bp (32nd pct of 2y 4w moves) · 13w -2bp · 52w range position 75% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.52 [textbook] · ^NDX +0.48 [INVERTED] · T10YIE (missing) · DE10Y +0.65 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.30, n=60):** actual +7bp = ^NDX +14bp · DE10Y -4bp · CL=F -1bp · unexplained -2bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-16, + = long US 10y):** lev funds +2,539,222 (+40% OI, 4w -27,694, 98th pct of 3y) · asset mgrs -3,194,654 (-51% OI, 4w +138,438, 3rd pct of 3y)

### US 30y  `US30Y`  5.37% (2026-12-18)
**Move:** 1w +11bp · 4w +7bp (33rd pct of 2y 4w moves) · 13w +4bp · 52w range position 72% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.94 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual +7bp = US2Y +8bp · unexplained -1bp
**Positioning (CFTC UST BOND, 2026-12-16, + = long US 30y):** lev funds +140,211 (+7% OI, 4w +49,756, 3rd pct of 3y) · asset mgrs -306,844 (-16% OI, 4w +2,940, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.23% (2026-12-18)
**Move:** 1w +5bp · 4w -14bp (65th pct of 2y 4w moves) · 13w -29bp · 52w range position 56% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.65 [textbook] · BZ=F +0.37 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -14bp = US10Y +1bp · BZ=F -0bp · unexplained -15bp

### Gilt 10y  `GB10Y`  4.97% (2026-12-18)
**Move:** 1w -5bp · 4w -26bp (87th pct of 2y 4w moves) · 13w -32bp · 52w range position 55% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.71 [textbook] · GBPUSD=X -0.07 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual -26bp = US10Y +3bp · GBPUSD=X +2bp · unexplained -31bp

### JGB 10y  `JP10Y`  2.70% (2026-12-18)
**Move:** 1w +12bp · 4w -14bp (58th pct of 2y 4w moves) · 13w -28bp · 52w range position 62% (lo 2.021 / hi 3.111)
**Drivers (recent corr):** US10Y +0.34 [textbook] · USDJPY=X +0.30 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual -14bp = USDJPY=X +4bp · US10Y -2bp · unexplained -16bp

### Canada 10y  `CA10Y`  3.58% (2026-12-18)
**Move:** 1w -1bp · 4w -11bp (46th pct of 2y 4w moves) · 13w -29bp · 52w range position 52% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.80 [textbook] · CL=F +0.27 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.68, n=60):** actual -11bp = US10Y +4bp · CL=F -0bp · unexplained -15bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  81.25 (2026-12-18)
**Move:** 1w +5.2% · 4w -3.3% (30th pct of 2y 4w moves) · 13w -19.0% · 52w range position 44% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.74 [textbook] · ^GSPC +0.00 [weak] · HG=F +0.02 [weak] · DX-Y.NYB -0.02 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -3.3% = ^GSPC -2.4% · XLE -0.6% · HG=F +0.3% · DX-Y.NYB +0.0% · unexplained -0.5%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-16, + = long WTI crude):** managed money -645 (-0% OI, 4w -12,559, 7th pct of 3y) · producers +392,868 (+21% OI, 4w +12,181, 99th pct of 3y)

### Gold  `GC=F`  3,678 (2026-12-18)
**Move:** 1w -1.8% · 4w +4.6% (48th pct of 2y 4w moves) · 13w -16.9% · 52w range position 9% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.16 [weak] · SI=F +0.93 [textbook] · BTC-USD +0.02 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.84, n=60):** actual +4.5% = SI=F +2.0% · DX-Y.NYB -1.0% · BTC-USD +0.5% · unexplained +3.1%
**Positioning (CFTC GOLD, 2026-12-16, + = long Gold):** managed money +106,910 (+29% OI, 4w +5,499, 28th pct of 3y) · producers -152 (-0% OI, 4w +6,969, 99th pct of 3y)

### Silver  `SI=F`  42.75 (2026-12-18)
**Move:** 1w -1.3% · 4w +4.2% (28th pct of 2y 4w moves) · 13w -35.8% · 52w range position 4% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.93 [textbook] · HG=F +0.90 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual +4.1% = GC=F +6.0% · HG=F -0.9% · unexplained -1.0%
**Positioning (CFTC SILVER, 2026-12-16, + = long Silver):** managed money -3,259 (-3% OI, 4w -2,344, 4th pct of 3y) · producers -10,498 (-9% OI, 4w +173, 99th pct of 3y)

### Copper  `HG=F`  5.383 (2026-12-18)
**Move:** 1w -0.1% · 4w -1.7% (17th pct of 2y 4w moves) · 13w -18.6% · 52w range position 10% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.65 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual -1.7% = ^GSPC +3.5% · unexplained -5.2%
**Positioning (CFTC COPPER- #1, 2026-12-16, + = long Copper):** managed money +21,889 (+7% OI, 4w -1,692, 33rd pct of 3y) · producers -17,618 (-6% OI, 4w +9,517, 98th pct of 3y)

### Nat gas (US)  `NG=F`  3.571 (2026-12-18)
**Move:** 1w -10.1% · 4w +4.7% (23rd pct of 2y 4w moves) · 13w +22.6% · 52w range position 21% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +4.6% = CL=F +0.0% · unexplained +4.5%
**Positioning (CFTC NAT GAS NYME, 2026-12-16, + = long Nat gas (US)):** managed money -238,685 (-16% OI, 4w +1,615, 3rd pct of 3y) · producers +31,265 (+2% OI, 4w +12,897, 98th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  45,703 (2026-12-18)
**Move:** 1w -2.6% · 4w -22.3% (88th pct of 2y 4w moves) · 13w -43.5% · 52w range position 3% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.48 [textbook] · DX-Y.NYB -0.13 [weak] · GC=F +0.02 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -25.2% = ^NDX +9.3% · DX-Y.NYB -4.7% · GC=F -0.9% · unexplained -28.8%
**Positioning (CFTC BITCOIN, 2026-12-16, + = long Bitcoin):** lev funds -2,942 (-14% OI, 4w -2,001, 96th pct of 3y) · asset mgrs +2,937 (+14% OI, 4w +1,732, 13th pct of 3y)


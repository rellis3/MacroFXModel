# Market Review Data Pack: 2026-12-29

Fetched 2026-12-29T04:24:48+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-30: The read operation timed out · calendar 2026-12-31: The read operation timed out · calendar 2027-01-01: The read operation timed out · calendar 2027-01-02: The read operation timed out · calendar 2027-01-03: The read operation timed out · calendar 2027-01-04: The read operation timed out · calendar 2027-01-05: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable · Stale (> 5 days old): GB10Y, US_GB10

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.59 | +0.04 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.56 | +0.36 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.81 | +0.42 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.36 | +0.10 | − | textbook | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.58 | +0.28 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.34 | +0.65 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.74 | +0.34 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | -0.17 | +0.41 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 15.4 (1y pct 17) · MOVE 89 (1y pct 74). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.067 (2026-12-29)
**Move:** 1w -0.3% · 4w -1.7% (64th pct of 2y 4w moves) · 13w -5.9% · 52w range position 0% (lo 1.067 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.50 [textbook] · US_DE10 -0.26 [weak] · FR_DE (missing) · ^STOXX50E +0.47 [textbook] · BZ=F -0.12 [weak] → **in charge: US_EA2** (US-euro 2y rate gap: wider = USD-positive)
**Last 20 sessions decomposed (R² 0.07, n=60):** actual -1.8% = US_EA2 -0.1% · ^STOXX50E +0.0% · US_DE10 -0.0% · BZ=F -0.0% · unexplained -1.7%
**Positioning (CFTC EURO FX, 2026-12-21, + = long EURUSD):** lev funds -80,125 (-9% OI, 4w -23,902, 1st pct of 3y) · asset mgrs +247,123 (+29% OI, 4w +96,561, 31st pct of 3y)

### USDJPY  `USDJPY=X`  162.7 (2026-12-29)
**Move:** 1w +0.7% · 4w +1.2% (44th pct of 2y 4w moves) · 13w +3.3% · 52w range position 90% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y -0.17 [weak] · US_JP10 +0.23 [weak] · ^NDX -0.17 [weak] · ^VIX +0.23 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +1.2% = US_JP10 -0.0% · ^VIX +0.0% · US10Y -0.0% · ^NDX -0.0% · unexplained +1.3%
**Positioning (CFTC JAPANESE YEN, 2026-12-21, + = long USDJPY):** lev funds +18,220 (+5% OI, 4w +10,538, 27th pct of 3y) · asset mgrs +28,439 (+8% OI, 4w +118,985, 70th pct of 3y)

### GBPUSD  `GBPUSD=X`  1.278 (2026-12-29)
**Move:** 1w -0.1% · 4w -1.8% (66th pct of 2y 4w moves) · 13w -3.4% · 52w range position 3% (lo 1.275 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.26 [weak] · GB10Y +0.09 [weak] · ^GSPC +0.39 [textbook] · EURUSD=X +0.90 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.80, n=55):** actual -2.4% = EURUSD=X -2.0% · US_GB10 -0.3% · GB10Y +0.1% · ^GSPC +0.1% · unexplained -0.4%
**Positioning (CFTC BRITISH POUND, 2026-12-21, + = long GBPUSD):** lev funds -1,667 (-1% OI, 4w -28,575, 3rd pct of 3y) · asset mgrs -35,780 (-14% OI, 4w +63,326, 72nd pct of 3y)

### USDCAD  `USDCAD=X`  1.436 (2026-12-29)
**Move:** 1w +0.1% · 4w +0.6% (28th pct of 2y 4w moves) · 13w +1.2% · 52w range position 88% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.18 [weak] · US_CA2 +0.56 [textbook] · ^GSPC -0.44 [textbook] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +0.6% = US_CA2 +0.5% · CL=F +0.1% · ^GSPC -0.0% · unexplained +0.1%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-21, + = long USDCAD):** lev funds +52,897 (+17% OI, 4w -18,900, 46th pct of 3y) · asset mgrs +98,872 (+31% OI, 4w +107,863, 73rd pct of 3y)

### AUDUSD  `AUDUSD=X`  0.651 (2026-12-29)
**Move:** 1w +0.1% · 4w -1.7% (61st pct of 2y 4w moves) · 13w -6.9% · 52w range position 14% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.71 [textbook] · ^NDX +0.58 [textbook] · GC=F +0.39 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual -1.7% = ^NDX +0.1% · HG=F -0.0% · GC=F +0.0% · unexplained -1.8%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-21, + = long AUDUSD):** lev funds +21,363 (+7% OI, 4w -14,617, 68th pct of 3y) · asset mgrs -79,864 (-26% OI, 4w +97,417, 15th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.5375 (2026-12-29)
**Move:** 1w -0.3% · 4w -0.7% (24th pct of 2y 4w moves) · 13w -4.7% · 52w range position 8% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.81 [textbook] · ^GSPC +0.42 [textbook] · US2Y -0.04 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.47, n=60):** actual -0.7% = AUDUSD=X -1.1% · US2Y +0.0% · ^GSPC +0.0% · unexplained +0.4%
**Positioning (CFTC NZ DOLLAR, 2026-12-21, + = long NZDUSD):** lev funds -20,052 (-15% OI, 4w +1,020, 14th pct of 3y) · asset mgrs -36,411 (-28% OI, 4w +15,199, 35th pct of 3y)

### USDCHF  `USDCHF=X`  0.8656 (2026-12-29)
**Move:** 1w +0.1% · 4w +2.2% (71st pct of 2y 4w moves) · 13w +3.8% · 52w range position 94% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y -0.07 [weak] · ^VIX +0.57 [INVERTED] · GC=F -0.34 [textbook] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +2.2% = ^VIX -0.1% · US10Y -0.1% · GC=F +0.0% · unexplained +2.3%
**Positioning (CFTC SWISS FRANC, 2026-12-21, + = long USDCHF):** lev funds +13,175 (+13% OI, 4w -3,627, 79th pct of 3y) · asset mgrs +29,092 (+29% OI, 4w +19,538, 43rd pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.211 (2026-12-29)
**Move:** 1w +0.3% · 4w -0.9% (50th pct of 2y 4w moves) · 13w -2.3% · 52w range position 57% (lo 1.155 / hi 1.254)
**Drivers (recent corr):** HG=F +0.50 [textbook] · ^AXJO +0.19 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.9% = ^AXJO +0.0% · HG=F -0.0% · unexplained -0.9%

### EURGBP  `EURGBP=X`  0.8345 (2026-12-29)
**Move:** 1w -0.2% · 4w +0.0% (4th pct of 2y 4w moves) · 13w -2.6% · 52w range position 5% (lo 0.8324 / hi 0.8748)
**Drivers (recent corr):** GB10Y +0.18 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=55):** actual +0.0% = GB10Y -0.0% · unexplained +0.1%

### EURCHF  `EURCHF=X`  0.9232 (2026-12-29)
**Move:** 1w -0.3% · 4w +0.4% (26th pct of 2y 4w moves) · 13w -2.4% · 52w range position 47% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.37 [INVERTED] · FR_DE (missing) · ^VIX +0.34 [INVERTED] → **in charge: ^STOXX50E** (European risk appetite)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +0.4% = ^STOXX50E +0.1% · ^VIX -0.0% · unexplained +0.3%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.87 (2026-12-29)
**Move:** 1w -0.3% · 4w +1.1% (37th pct of 2y 4w moves) · 13w +10.1% · 52w range position 96% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.42 [textbook] · ^GSPC -0.36 [textbook] · CL=F -0.20 [weak] · USDBRL=X +0.65 [textbook] → **in charge: USDBRL=X** (LatAm carry block)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +1.1% = CL=F -0.5% · ^VIX +0.3% · ^GSPC -0.0% · USDBRL=X +0.0% · unexplained +1.4%
**Positioning (CFTC MEXICAN PESO, 2026-12-21, + = long USDMXN):** lev funds -4,853 (-3% OI, 4w +51,464, 72nd pct of 3y) · asset mgrs +21,471 (+13% OI, 4w -16,851, 94th pct of 3y)

### USDBRL  `USDBRL=X`  5.678 (2026-12-29)
**Move:** 1w +0.3% · 4w +1.6% (41st pct of 2y 4w moves) · 13w +9.1% · 52w range position 75% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.66 [textbook] · HG=F -0.53 [textbook] · EWZ -0.80 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.60, n=60):** actual +1.5% = EWZ +2.0% · ^VIX -0.0% · HG=F -0.0% · unexplained -0.4%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-21, + = long USDBRL):** lev funds -13,332 (-16% OI, 4w +10,620, 16th pct of 3y) · asset mgrs -26,053 (-31% OI, 4w -7,287, 65th pct of 3y)

### USDZAR  `USDZAR=X`  17.85 (2026-12-29)
**Move:** 1w +0.3% · 4w +2.5% (70th pct of 2y 4w moves) · 13w +8.9% · 52w range position 100% (lo 15.71 / hi 17.85)
**Drivers (recent corr):** GC=F -0.47 [textbook] · ^VIX +0.60 [textbook] · HG=F -0.39 [textbook] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual +2.5% = ^VIX -0.2% · HG=F +0.0% · GC=F +0.0% · unexplained +2.7%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-21, + = long USDZAR):** lev funds +548 (+3% OI, 4w +8,776, 68th pct of 3y) · asset mgrs -7,966 (-38% OI, 4w -747, 72nd pct of 3y)

### USDKRW  `USDKRW=X`  1,333 (2026-12-29)
**Move:** 1w -0.3% · 4w +0.4% (17th pct of 2y 4w moves) · 13w -1.3% · 52w range position 9% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.29 [weak] · SOXX -0.24 [weak] · DX-Y.NYB +0.42 [textbook] → **in charge: DX-Y.NYB** (Broad dollar)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +0.4% = DX-Y.NYB +0.6% · SOXX +0.0% · ^KS11 +0.0% · unexplained -0.3%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.54 (2026-12-29)
**Move:** 1w +0.5% · 4w +0.9% (94th pct of 2y 4w moves) · 13w +0.5% · 52w range position 100% (lo 24.07 / hi 24.54)
**Drivers (recent corr):** ^STOXX50E -0.21 [weak] · EURPLN=X +0.54 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.31, n=60):** actual +0.9% = ^STOXX50E +0.0% · EURPLN=X +0.0% · unexplained +0.9%

### EURPLN  `EURPLN=X`  4.438 (2026-12-29)
**Move:** 1w -0.0% · 4w +0.0% (5th pct of 2y 4w moves) · 13w +1.6% · 52w range position 86% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.53 [textbook] · ^VIX +0.40 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +0.0% = ^STOXX50E -0.1% · ^VIX -0.1% · unexplained +0.2%


## 6. Equities

### S&P 500  `^GSPC`  7,419 (2026-12-29)
**Move:** 1w +1.4% · 4w +0.2% (5th pct of 2y 4w moves) · 13w -3.3% · 52w range position 73% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.63 [INVERTED] · HYG_TLT +0.86 [textbook] · DX-Y.NYB -0.36 [textbook] · CL=F +0.30 [weak] · ^VIX -0.90 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual +0.2% = ^VIX +1.7% · CL=F -0.2% · HYG_TLT +0.1% · DX-Y.NYB -0.1% · US10Y +0.0% · unexplained -1.3%
**Positioning (CFTC E-MINI S&P 500, 2026-12-21, + = long S&P 500):** lev funds -376,183 (-20% OI, 4w -143,746, 34th pct of 3y) · asset mgrs +899,685 (+48% OI, 4w -16,865, 25th pct of 3y)

### Nasdaq 100  `^NDX`  27,925 (2026-12-29)
**Move:** 1w +1.4% · 4w +1.5% (22nd pct of 2y 4w moves) · 13w -8.0% · 52w range position 60% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.56 [INVERTED] · SOXX +0.90 [textbook] · HYG_TLT +0.81 [textbook] · BTC-USD +0.34 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +1.4% = BTC-USD -1.2% · SOXX -0.6% · HYG_TLT +0.2% · US10Y +0.1% · unexplained +2.9%
**Positioning (CFTC NASDAQ MINI, 2026-12-21, + = long Nasdaq 100):** lev funds -9,957 (-4% OI, 4w -1,020, 84th pct of 3y) · asset mgrs +72,801 (+28% OI, 4w -13,669, 45th pct of 3y)

### Russell 2000  `^RUT`  2,692 (2026-12-29)
**Move:** 1w +0.6% · 4w -2.7% (39th pct of 2y 4w moves) · 13w -4.1% · 52w range position 43% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.47 [INVERTED] · HYG_TLT +0.73 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.84, n=60):** actual -2.7% = ^GSPC +0.2% · US2Y +0.1% · HYG_TLT -0.0% · unexplained -3.0%

### Euro Stoxx 50  `^STOXX50E`  6,291 (2026-12-29)
**Move:** 1w +1.9% · 4w +2.5% (48th pct of 2y 4w moves) · 13w -0.5% · 52w range position 75% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.65 [textbook] · BZ=F +0.17 [weak] · EURUSD=X +0.47 [INVERTED] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.46, n=60):** actual +2.5% = BZ=F +0.4% · ^GSPC +0.1% · EURUSD=X -0.0% · unexplained +1.9%

### CAC 40  `^FCHI`  8,401 (2026-12-29)
**Move:** 1w +1.6% · 4w +2.2% (48th pct of 2y 4w moves) · 13w +4.5% · 52w range position 69% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.91 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +2.2% = ^STOXX50E +1.8% · unexplained +0.4%

### DAX  `^GDAXI`  26,455 (2026-12-29)
**Move:** 1w +2.0% · 4w +3.5% (64th pct of 2y 4w moves) · 13w +4.2% · 52w range position 93% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.57 [INVERTED] · ^GSPC +0.51 [textbook] → **in charge: DE10Y** (Bund yields)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +3.4% = ^GSPC +0.1% · DE10Y +0.0% · unexplained +3.4%

### FTSE 100  `^FTSE`  10,938 (2026-12-29)
**Move:** 1w +1.3% · 4w +1.4% (37th pct of 2y 4w moves) · 13w +2.8% · 52w range position 96% (lo 9,894 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.19 [weak] · GBPUSD=X +0.41 [INVERTED] · GB10Y +0.42 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.05, n=55):** actual +3.2% = GBPUSD=X -0.9% · BZ=F -0.1% · GB10Y +0.1% · unexplained +4.1%

### Nikkei 225  `^N225`  60,515 (2026-12-29)
**Move:** 1w -0.8% · 4w +0.3% (2nd pct of 2y 4w moves) · 13w -7.6% · 52w range position 46% (lo 50,339 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.17 [weak] · ^NDX +0.55 [textbook] · SOXX +0.47 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.37, n=60):** actual +0.3% = USDJPY=X -1.0% · ^NDX +0.9% · SOXX +0.4% · unexplained -0.1%

### KOSPI  `^KS11`  5,212 (2026-12-29)
**Move:** 1w +0.7% · 4w -1.4% (14th pct of 2y 4w moves) · 13w -24.1% · 52w range position 20% (lo 4,214 / hi 9,115)
**Drivers (recent corr):** SOXX +0.16 [weak] · ^NDX +0.29 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -1.4% = SOXX +1.2% · ^NDX -0.1% · unexplained -2.5%

### Hang Seng  `^HSI`  22,602 (2026-12-29)
**Move:** 1w +1.7% · 4w -0.9% (14th pct of 2y 4w moves) · 13w -7.8% · 52w range position 12% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.09 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.9% = ^NDX +0.1% · unexplained -0.9%

### ASX 200  `^AXJO`  9,076 (2026-12-29)
**Move:** 1w +2.1% · 4w +0.9% (18th pct of 2y 4w moves) · 13w +4.2% · 52w range position 78% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.44 [textbook] · ^GSPC +0.71 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +0.9% = ^GSPC +0.3% · HG=F +0.1% · unexplained +0.5%


## 7. Rates

### US 2y  `US2Y`  4.87% (2026-12-29)
**Move:** 1w +2bp · 4w -2bp (9th pct of 2y 4w moves) · 13w -19bp · 52w range position 86% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.57 [textbook] · ^GSPC +0.63 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual -2bp = CL=F -2bp · ^GSPC +0bp · unexplained -0bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-21, + = long US 2y):** lev funds +1,176,027 (+30% OI, 4w +31,131, 3rd pct of 3y) · asset mgrs -1,593,643 (-40% OI, 4w +33,296, 87th pct of 3y)

### US 10y  `US10Y`  5.04% (2026-12-29)
**Move:** 1w +3bp · 4w -2bp (8th pct of 2y 4w moves) · 13w -22bp · 52w range position 80% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.59 [textbook] · ^NDX +0.56 [INVERTED] · T10YIE (missing) · DE10Y +0.67 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -2bp = CL=F -2bp · ^NDX +2bp · DE10Y +0bp · unexplained -1bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-21, + = long US 10y):** lev funds +2,607,232 (+41% OI, 4w +40,316, 99th pct of 3y) · asset mgrs -3,242,774 (-51% OI, 4w +90,318, 3rd pct of 3y)

### US 30y  `US30Y`  5.44% (2026-12-29)
**Move:** 1w +3bp · 4w +2bp (14th pct of 2y 4w moves) · 13w -16bp · 52w range position 78% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.95 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +2bp = US2Y -1bp · unexplained +4bp
**Positioning (CFTC UST BOND, 2026-12-21, + = long US 30y):** lev funds +137,015 (+7% OI, 4w +46,560, 3rd pct of 3y) · asset mgrs -283,968 (-15% OI, 4w +25,816, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.33% (2026-12-29)
**Move:** 1w +5bp · 4w +0bp (3rd pct of 2y 4w moves) · 13w -32bp · 52w range position 66% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.67 [textbook] · BZ=F +0.52 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +0bp = US10Y -0bp · BZ=F -0bp · unexplained +1bp

### Gilt 10y  `GB10Y`  5.04% (2026-12-22)
**Move:** 1w +6bp · 4w -14bp (60th pct of 2y 4w moves) · 13w -17bp · 52w range position 61% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.67 [textbook] · GBPUSD=X +0.09 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.46, n=55):** actual -14bp = US10Y +6bp · GBPUSD=X +0bp · unexplained -20bp

### JGB 10y  `JP10Y`  2.77% (2026-12-29)
**Move:** 1w +1bp · 4w +4bp (17th pct of 2y 4w moves) · 13w -32bp · 52w range position 67% (lo 2.066 / hi 3.111)
**Drivers (recent corr):** US10Y +0.56 [textbook] · USDJPY=X +0.11 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual +4bp = USDJPY=X +7bp · US10Y +4bp · unexplained -6bp

### Canada 10y  `CA10Y`  3.70% (2026-12-29)
**Move:** 1w -3bp · 4w -9bp (38th pct of 2y 4w moves) · 13w -29bp · 52w range position 66% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.83 [textbook] · CL=F +0.30 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.72, n=60):** actual -9bp = US10Y -1bp · CL=F -1bp · unexplained -7bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  80.95 (2026-12-29)
**Move:** 1w -4.0% · 4w -6.3% (54th pct of 2y 4w moves) · 13w -10.5% · 52w range position 44% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.74 [textbook] · ^GSPC +0.30 [weak] · HG=F +0.36 [textbook, was INVERTED] · DX-Y.NYB +0.09 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -6.5% = XLE -1.2% · DX-Y.NYB -0.5% · ^GSPC -0.1% · HG=F +0.0% · unexplained -4.8%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-21, + = long WTI crude):** managed money +9,680 (+1% OI, 4w -2,234, 9th pct of 3y) · producers +393,212 (+22% OI, 4w +12,525, 99th pct of 3y)

### Gold  `GC=F`  3,626 (2026-12-29)
**Move:** 1w +0.5% · 4w -0.1% (2nd pct of 2y 4w moves) · 13w -13.4% · 52w range position 6% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.64 [textbook] · SI=F +0.91 [textbook] · BTC-USD -0.15 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -0.1% = DX-Y.NYB -0.8% · BTC-USD +0.3% · SI=F -0.1% · unexplained +0.5%
**Positioning (CFTC GOLD, 2026-12-21, + = long Gold):** managed money +105,651 (+28% OI, 4w +4,240, 25th pct of 3y) · producers -851 (-0% OI, 4w +6,270, 98th pct of 3y)

### Silver  `SI=F`  42.68 (2026-12-29)
**Move:** 1w +4.2% · 4w -0.3% (2nd pct of 2y 4w moves) · 13w -29.0% · 52w range position 4% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.91 [textbook] · HG=F +0.81 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -0.3% = HG=F -0.1% · GC=F -0.1% · unexplained -0.1%
**Positioning (CFTC SILVER, 2026-12-21, + = long Silver):** managed money -3,097 (-3% OI, 4w -2,182, 4th pct of 3y) · producers -10,284 (-9% OI, 4w +387, 99th pct of 3y)

### Copper  `HG=F`  5.491 (2026-12-29)
**Move:** 1w +1.9% · 4w -0.2% (2nd pct of 2y 4w moves) · 13w -16.3% · 52w range position 17% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.67 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual -0.2% = ^GSPC +0.1% · unexplained -0.4%
**Positioning (CFTC COPPER- #1, 2026-12-21, + = long Copper):** managed money +24,131 (+8% OI, 4w +550, 38th pct of 3y) · producers -17,485 (-6% OI, 4w +9,650, 98th pct of 3y)

### Nat gas (US)  `NG=F`  2.731 (2026-12-29)
**Move:** 1w -23.7% · 4w -21.6% (87th pct of 2y 4w moves) · 13w -9.7% · 52w range position 4% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F -0.07 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -24.4% = CL=F +0.1% · unexplained -24.4%
**Positioning (CFTC NAT GAS NYME, 2026-12-21, + = long Nat gas (US)):** managed money -211,586 (-14% OI, 4w +28,714, 4th pct of 3y) · producers +28,529 (+2% OI, 4w +10,161, 97th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  49,152 (2026-12-29)
**Move:** 1w +2.4% · 4w -17.6% (80th pct of 2y 4w moves) · 13w -41.2% · 52w range position 10% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.34 [textbook] · DX-Y.NYB -0.29 [weak] · GC=F -0.15 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -19.3% = DX-Y.NYB -4.0% · ^NDX +1.2% · GC=F +0.0% · unexplained -16.5%
**Positioning (CFTC BITCOIN, 2026-12-21, + = long Bitcoin):** lev funds -5,273 (-30% OI, 4w -4,332, 94th pct of 3y) · asset mgrs +1,886 (+11% OI, 4w +681, 2nd pct of 3y)


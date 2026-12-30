# Market Review Data Pack: 2026-12-30

Fetched 2026-12-30T02:59:42+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-31: The read operation timed out · calendar 2027-01-01: The read operation timed out · calendar 2027-01-02: The read operation timed out · calendar 2027-01-03: The read operation timed out · calendar 2027-01-04: The read operation timed out · calendar 2027-01-05: The read operation timed out · calendar 2027-01-06: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable · Stale (> 5 days old): GB10Y, US_GB10

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.53 | +0.03 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.55 | +0.35 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.80 | +0.42 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.36 | +0.11 | − | textbook | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.59 | +0.28 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.34 | +0.65 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.68 | +0.33 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | -0.14 | +0.41 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 15.6 (1y pct 19) · MOVE 89 (1y pct 74). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.063 (2026-12-30)
**Move:** 1w -0.4% · 4w -2.0% (70th pct of 2y 4w moves) · 13w -6.1% · 52w range position 0% (lo 1.063 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.50 [textbook] · US_DE10 -0.26 [weak] · FR_DE (missing) · ^STOXX50E +0.50 [textbook] · BZ=F -0.05 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -2.0% = US_EA2 -0.2% · BZ=F -0.0% · ^STOXX50E +0.0% · US_DE10 -0.0% · unexplained -1.8%
**Positioning (CFTC EURO FX, 2026-12-21, + = long EURUSD):** lev funds -80,125 (-9% OI, 4w -23,902, 1st pct of 3y) · asset mgrs +247,123 (+29% OI, 4w +96,561, 31st pct of 3y)

### USDJPY  `USDJPY=X`  162.8 (2026-12-30)
**Move:** 1w +0.6% · 4w +1.4% (49th pct of 2y 4w moves) · 13w +3.3% · 52w range position 90% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y -0.14 [weak] · US_JP10 +0.20 [weak] · ^NDX -0.20 [weak] · ^VIX +0.22 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +1.3% = ^VIX +0.0% · US10Y -0.0% · ^NDX -0.0% · US_JP10 +0.0% · unexplained +1.4%
**Positioning (CFTC JAPANESE YEN, 2026-12-21, + = long USDJPY):** lev funds +18,220 (+5% OI, 4w +10,538, 27th pct of 3y) · asset mgrs +28,439 (+8% OI, 4w +118,985, 70th pct of 3y)

### GBPUSD  `GBPUSD=X`  1.273 (2026-12-30)
**Move:** 1w -0.1% · 4w -2.2% (79th pct of 2y 4w moves) · 13w -4.0% · 52w range position 0% (lo 1.273 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.29 [weak] · GB10Y +0.09 [weak] · ^GSPC +0.40 [textbook] · EURUSD=X +0.91 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.80, n=54):** actual -2.4% = EURUSD=X -2.0% · US_GB10 -0.3% · GB10Y +0.1% · ^GSPC +0.1% · unexplained -0.4%
**Positioning (CFTC BRITISH POUND, 2026-12-21, + = long GBPUSD):** lev funds -1,667 (-1% OI, 4w -28,575, 3rd pct of 3y) · asset mgrs -35,780 (-14% OI, 4w +63,326, 72nd pct of 3y)

### USDCAD  `USDCAD=X`  1.441 (2026-12-30)
**Move:** 1w +0.3% · 4w +1.3% (61st pct of 2y 4w moves) · 13w +1.3% · 52w range position 93% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.18 [weak] · US_CA2 +0.55 [textbook] · ^GSPC -0.45 [textbook] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.25, n=59):** actual +1.0% = US_CA2 +0.6% · CL=F +0.2% · ^GSPC +0.0% · unexplained +0.3%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-21, + = long USDCAD):** lev funds +52,897 (+17% OI, 4w -18,900, 46th pct of 3y) · asset mgrs +98,872 (+31% OI, 4w +107,863, 73rd pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6501 (2026-12-30)
**Move:** 1w -0.0% · 4w -2.0% (69th pct of 2y 4w moves) · 13w -6.4% · 52w range position 13% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.65 [textbook] · ^NDX +0.59 [textbook] · GC=F +0.36 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual -2.1% = HG=F -0.2% · GC=F +0.1% · ^NDX +0.1% · unexplained -2.1%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-21, + = long AUDUSD):** lev funds +21,363 (+7% OI, 4w -14,617, 68th pct of 3y) · asset mgrs -79,864 (-26% OI, 4w +97,417, 15th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.5375 (2026-12-30)
**Move:** 1w -0.0% · 4w -1.0% (35th pct of 2y 4w moves) · 13w -4.6% · 52w range position 8% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.81 [textbook] · ^GSPC +0.43 [textbook] · US2Y -0.07 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.47, n=60):** actual -1.0% = AUDUSD=X -1.4% · US2Y +0.0% · ^GSPC -0.0% · unexplained +0.3%
**Positioning (CFTC NZ DOLLAR, 2026-12-21, + = long NZDUSD):** lev funds -20,052 (-15% OI, 4w +1,020, 14th pct of 3y) · asset mgrs -36,411 (-28% OI, 4w +15,199, 35th pct of 3y)

### USDCHF  `USDCHF=X`  0.8669 (2026-12-30)
**Move:** 1w +0.2% · 4w +2.2% (71st pct of 2y 4w moves) · 13w +3.7% · 52w range position 95% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y -0.06 [weak] · ^VIX +0.57 [INVERTED] · GC=F -0.34 [textbook] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +2.2% = GC=F +0.1% · ^VIX -0.1% · US10Y -0.0% · unexplained +2.2%
**Positioning (CFTC SWISS FRANC, 2026-12-21, + = long USDCHF):** lev funds +13,175 (+13% OI, 4w -3,627, 79th pct of 3y) · asset mgrs +29,092 (+29% OI, 4w +19,538, 43rd pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.209 (2026-12-30)
**Move:** 1w -0.0% · 4w -1.0% (53rd pct of 2y 4w moves) · 13w -1.9% · 52w range position 55% (lo 1.155 / hi 1.254)
**Drivers (recent corr):** HG=F +0.46 [textbook] · ^AXJO +0.18 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -1.0% = HG=F -0.1% · ^AXJO +0.0% · unexplained -0.9%

### EURGBP  `EURGBP=X`  0.8347 (2026-12-30)
**Move:** 1w -0.3% · 4w +0.2% (17th pct of 2y 4w moves) · 13w -2.3% · 52w range position 5% (lo 0.8324 / hi 0.8748)
**Drivers (recent corr):** GB10Y +0.18 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=54):** actual +0.0% = GB10Y -0.0% · unexplained +0.1%

### EURCHF  `EURCHF=X`  0.9213 (2026-12-30)
**Move:** 1w -0.3% · 4w +0.2% (10th pct of 2y 4w moves) · 13w -2.7% · 52w range position 43% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.39 [INVERTED] · FR_DE (missing) · ^VIX +0.32 [INVERTED] → **in charge: ^STOXX50E** (European risk appetite)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.2% = ^STOXX50E +0.0% · ^VIX -0.0% · unexplained +0.1%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.94 (2026-12-30)
**Move:** 1w +0.2% · 4w +2.0% (63rd pct of 2y 4w moves) · 13w +10.3% · 52w range position 98% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.42 [textbook] · ^GSPC -0.38 [textbook] · CL=F -0.18 [weak] · USDBRL=X +0.67 [textbook] → **in charge: USDBRL=X** (LatAm carry block)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +1.9% = CL=F -0.9% · ^VIX +0.2% · USDBRL=X +0.0% · ^GSPC +0.0% · unexplained +2.6%
**Positioning (CFTC MEXICAN PESO, 2026-12-21, + = long USDMXN):** lev funds -4,853 (-3% OI, 4w +51,464, 72nd pct of 3y) · asset mgrs +21,471 (+13% OI, 4w -16,851, 94th pct of 3y)

### USDBRL  `USDBRL=X`  5.674 (2026-12-30)
**Move:** 1w +0.5% · 4w +1.5% (41st pct of 2y 4w moves) · 13w +9.6% · 52w range position 75% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.66 [textbook] · HG=F -0.58 [textbook] · EWZ -0.82 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.60, n=60):** actual +1.5% = EWZ +1.6% · ^VIX -0.0% · HG=F -0.0% · unexplained -0.0%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-21, + = long USDBRL):** lev funds -13,332 (-16% OI, 4w +10,620, 16th pct of 3y) · asset mgrs -26,053 (-31% OI, 4w -7,287, 65th pct of 3y)

### USDZAR  `USDZAR=X`  17.89 (2026-12-30)
**Move:** 1w +0.6% · 4w +3.1% (80th pct of 2y 4w moves) · 13w +9.0% · 52w range position 100% (lo 15.71 / hi 17.89)
**Drivers (recent corr):** GC=F -0.44 [textbook] · ^VIX +0.60 [textbook] · HG=F -0.35 [textbook] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual +3.0% = GC=F +0.3% · ^VIX -0.1% · HG=F +0.1% · unexplained +2.7%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-21, + = long USDZAR):** lev funds +548 (+3% OI, 4w +8,776, 68th pct of 3y) · asset mgrs -7,966 (-38% OI, 4w -747, 72nd pct of 3y)

### USDKRW  `USDKRW=X`  1,336 (2026-12-30)
**Move:** 1w +0.0% · 4w +0.8% (32nd pct of 2y 4w moves) · 13w -1.5% · 52w range position 10% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.32 [textbook] · SOXX -0.25 [weak] · DX-Y.NYB +0.44 [textbook] → **in charge: DX-Y.NYB** (Broad dollar)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +0.8% = DX-Y.NYB +0.7% · ^KS11 +0.1% · SOXX +0.0% · unexplained +0.1%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.47 (2026-12-30)
**Move:** 1w +0.1% · 4w +0.7% (83rd pct of 2y 4w moves) · 13w +0.2% · 52w range position 87% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.29 [weak] · EURPLN=X +0.52 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.31, n=60):** actual +0.7% = EURPLN=X +0.0% · ^STOXX50E +0.0% · unexplained +0.6%

### EURPLN  `EURPLN=X`  4.431 (2026-12-30)
**Move:** 1w +0.1% · 4w +0.2% (18th pct of 2y 4w moves) · 13w +1.6% · 52w range position 83% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.53 [textbook] · ^VIX +0.39 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +0.2% = ^STOXX50E -0.1% · ^VIX -0.1% · unexplained +0.3%


## 6. Equities

### S&P 500  `^GSPC`  7,393 (2026-12-30)
**Move:** 1w +0.2% · 4w -0.1% (3rd pct of 2y 4w moves) · 13w -3.4% · 52w range position 71% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.61 [INVERTED] · HYG_TLT +0.85 [textbook] · DX-Y.NYB -0.36 [textbook] · CL=F +0.31 [INVERTED, was textbook] · ^VIX -0.91 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual -0.1% = ^VIX +1.2% · CL=F -0.3% · DX-Y.NYB -0.1% · HYG_TLT +0.1% · US10Y +0.0% · unexplained -1.0%
**Positioning (CFTC E-MINI S&P 500, 2026-12-21, + = long S&P 500):** lev funds -376,183 (-20% OI, 4w -143,746, 34th pct of 3y) · asset mgrs +899,685 (+48% OI, 4w -16,865, 25th pct of 3y)

### Nasdaq 100  `^NDX`  27,756 (2026-12-30)
**Move:** 1w -0.4% · 4w +1.4% (21st pct of 2y 4w moves) · 13w -8.7% · 52w range position 58% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.55 [INVERTED] · SOXX +0.91 [textbook] · HYG_TLT +0.80 [textbook] · BTC-USD +0.34 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +1.4% = BTC-USD -1.2% · SOXX -0.3% · HYG_TLT +0.2% · US10Y +0.1% · unexplained +2.7%
**Positioning (CFTC NASDAQ MINI, 2026-12-21, + = long Nasdaq 100):** lev funds -9,957 (-4% OI, 4w -1,020, 84th pct of 3y) · asset mgrs +72,801 (+28% OI, 4w -13,669, 45th pct of 3y)

### Russell 2000  `^RUT`  2,686 (2026-12-30)
**Move:** 1w -0.1% · 4w -3.4% (47th pct of 2y 4w moves) · 13w -4.0% · 52w range position 42% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.44 [INVERTED] · HYG_TLT +0.73 [textbook] · ^GSPC +0.92 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.85, n=60):** actual -3.5% = US2Y +0.1% · ^GSPC -0.1% · HYG_TLT -0.0% · unexplained -3.5%

### Euro Stoxx 50  `^STOXX50E`  6,297 (2026-12-30)
**Move:** 1w +0.9% · 4w +1.4% (26th pct of 2y 4w moves) · 13w +0.4% · 52w range position 76% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.69 [textbook] · BZ=F +0.16 [weak] · EURUSD=X +0.50 [INVERTED] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.46, n=60):** actual +1.4% = BZ=F +0.6% · EURUSD=X +0.1% · ^GSPC -0.1% · unexplained +0.8%

### CAC 40  `^FCHI`  8,396 (2026-12-30)
**Move:** 1w +0.5% · 4w +0.4% (10th pct of 2y 4w moves) · 13w +5.4% · 52w range position 69% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.92 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +0.4% = ^STOXX50E +1.0% · unexplained -0.6%

### DAX  `^GDAXI`  26,494 (2026-12-30)
**Move:** 1w +0.7% · 4w +2.7% (50th pct of 2y 4w moves) · 13w +5.1% · 52w range position 94% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.52 [INVERTED] · ^GSPC +0.52 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.40, n=60):** actual +2.6% = DE10Y -0.1% · ^GSPC -0.0% · unexplained +2.8%

### FTSE 100  `^FTSE`  10,946 (2026-12-30)
**Move:** 1w +0.3% · 4w +0.2% (5th pct of 2y 4w moves) · 13w +3.2% · 52w range position 97% (lo 9,894 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.15 [weak] · GBPUSD=X +0.41 [INVERTED] · GB10Y +0.47 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.04, n=54):** actual +3.2% = GBPUSD=X -0.9% · BZ=F -0.1% · GB10Y +0.0% · unexplained +4.1%

### Nikkei 225  `^N225`  60,985 (2026-12-30)
**Move:** 1w +1.3% · 4w +0.6% (4th pct of 2y 4w moves) · 13w -8.6% · 52w range position 48% (lo 50,339 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.23 [weak] · ^NDX +0.53 [textbook] · SOXX +0.46 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.36, n=60):** actual +0.6% = USDJPY=X -0.6% · SOXX -0.4% · ^NDX +0.3% · unexplained +1.3%

### KOSPI  `^KS11`  5,159 (2026-12-30)
**Move:** 1w -1.2% · 4w -3.5% (28th pct of 2y 4w moves) · 13w -24.6% · 52w range position 19% (lo 4,214 / hi 9,115)
**Drivers (recent corr):** SOXX +0.15 [weak] · ^NDX +0.27 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -3.6% = SOXX -1.2% · ^NDX -0.0% · unexplained -2.4%

### Hang Seng  `^HSI`  22,697 (2026-12-30)
**Move:** 1w +0.5% · 4w +0.1% (3rd pct of 2y 4w moves) · 13w -7.8% · 52w range position 14% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.11 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.1% = ^NDX +0.0% · unexplained +0.1%

### ASX 200  `^AXJO`  9,069 (2026-12-30)
**Move:** 1w +1.1% · 4w +0.0% (1st pct of 2y 4w moves) · 13w +3.2% · 52w range position 78% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.36 [textbook] · ^GSPC +0.70 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +0.0% = HG=F -0.1% · ^GSPC -0.0% · unexplained +0.2%


## 7. Rates

### US 2y  `US2Y`  4.90% (2026-12-30)
**Move:** 1w +3bp · 4w -2bp (13th pct of 2y 4w moves) · 13w -19bp · 52w range position 88% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.51 [textbook] · ^GSPC +0.63 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual -2bp = CL=F -3bp · ^GSPC -0bp · unexplained +1bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-21, + = long US 2y):** lev funds +1,176,027 (+30% OI, 4w +31,131, 3rd pct of 3y) · asset mgrs -1,593,643 (-40% OI, 4w +33,296, 87th pct of 3y)

### US 10y  `US10Y`  5.06% (2026-12-30)
**Move:** 1w +4bp · 4w -1bp (6th pct of 2y 4w moves) · 13w -23bp · 52w range position 82% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.53 [textbook] · ^NDX +0.55 [INVERTED] · T10YIE (missing) · DE10Y +0.68 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -1bp = CL=F -4bp · ^NDX +2bp · DE10Y -0bp · unexplained +1bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-21, + = long US 10y):** lev funds +2,607,232 (+41% OI, 4w +40,316, 99th pct of 3y) · asset mgrs -3,242,774 (-51% OI, 4w +90,318, 3rd pct of 3y)

### US 30y  `US30Y`  5.46% (2026-12-30)
**Move:** 1w +3bp · 4w +3bp (18th pct of 2y 4w moves) · 13w -18bp · 52w range position 80% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.96 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +3bp = US2Y -2bp · unexplained +5bp
**Positioning (CFTC UST BOND, 2026-12-21, + = long US 30y):** lev funds +137,015 (+7% OI, 4w +46,560, 3rd pct of 3y) · asset mgrs -283,968 (-15% OI, 4w +25,816, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.37% (2026-12-30)
**Move:** 1w +7bp · 4w -1bp (6th pct of 2y 4w moves) · 13w -23bp · 52w range position 70% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.68 [textbook] · BZ=F +0.40 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual -1bp = US10Y -0bp · BZ=F +0bp · unexplained -1bp

### Gilt 10y  `GB10Y`  5.04% (2026-12-22)
**Move:** 1w +6bp · 4w -14bp (59th pct of 2y 4w moves) · 13w -17bp · 52w range position 61% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.68 [textbook] · GBPUSD=X +0.09 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.49, n=54):** actual -14bp = US10Y +6bp · GBPUSD=X -1bp · unexplained -18bp

### JGB 10y  `JP10Y`  2.77% (2026-12-30)
**Move:** 1w -1bp · 4w -2bp (8th pct of 2y 4w moves) · 13w -29bp · 52w range position 67% (lo 2.066 / hi 3.111)
**Drivers (recent corr):** US10Y +0.46 [textbook] · USDJPY=X -0.11 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual -2bp = USDJPY=X +5bp · US10Y +0bp · unexplained -7bp

### Canada 10y  `CA10Y`  3.70% (2026-12-29)
**Move:** 1w -3bp · 4w -9bp (38th pct of 2y 4w moves) · 13w -29bp · 52w range position 66% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.82 [textbook] · CL=F +0.27 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.71, n=59):** actual -9bp = CL=F -2bp · US10Y +1bp · unexplained -8bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  78.38 (2026-12-30)
**Move:** 1w -3.6% · 4w -9.9% (71st pct of 2y 4w moves) · 13w -15.6% · 52w range position 39% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.68 [textbook] · ^GSPC +0.31 [textbook, was INVERTED] · HG=F +0.31 [textbook] · DX-Y.NYB +0.04 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -10.4% = XLE -0.8% · DX-Y.NYB -0.7% · HG=F +0.5% · ^GSPC +0.0% · unexplained -9.5%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-21, + = long WTI crude):** managed money +9,680 (+1% OI, 4w -2,234, 9th pct of 3y) · producers +393,212 (+22% OI, 4w +12,525, 99th pct of 3y)

### Gold  `GC=F`  3,560 (2026-12-30)
**Move:** 1w -1.6% · 4w -3.2% (36th pct of 2y 4w moves) · 13w -15.3% · 52w range position 2% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.68 [textbook] · SI=F +0.91 [textbook] · BTC-USD -0.14 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -3.3% = SI=F -3.3% · DX-Y.NYB -0.8% · BTC-USD +0.3% · unexplained +0.6%
**Positioning (CFTC GOLD, 2026-12-21, + = long Gold):** managed money +105,651 (+28% OI, 4w +4,240, 25th pct of 3y) · producers -851 (-0% OI, 4w +6,270, 98th pct of 3y)

### Silver  `SI=F`  41.37 (2026-12-30)
**Move:** 1w -0.2% · 4w -6.5% (42nd pct of 2y 4w moves) · 13w -31.9% · 52w range position 2% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.91 [textbook] · HG=F +0.77 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -6.7% = GC=F -4.3% · HG=F -1.2% · unexplained -1.2%
**Positioning (CFTC SILVER, 2026-12-21, + = long Silver):** managed money -3,097 (-3% OI, 4w -2,182, 4th pct of 3y) · producers -10,284 (-9% OI, 4w +387, 99th pct of 3y)

### Copper  `HG=F`  5.459 (2026-12-30)
**Move:** 1w +0.9% · 4w -2.3% (25th pct of 2y 4w moves) · 13w -15.8% · 52w range position 15% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.67 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -2.4% = ^GSPC -0.1% · unexplained -2.3%
**Positioning (CFTC COPPER- #1, 2026-12-21, + = long Copper):** managed money +24,131 (+8% OI, 4w +550, 38th pct of 3y) · producers -17,485 (-6% OI, 4w +9,650, 98th pct of 3y)

### Nat gas (US)  `NG=F`  2.795 (2026-12-30)
**Move:** 1w -21.1% · 4w -21.3% (87th pct of 2y 4w moves) · 13w -5.8% · 52w range position 6% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.03 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -24.0% = CL=F -0.7% · unexplained -23.2%
**Positioning (CFTC NAT GAS NYME, 2026-12-21, + = long Nat gas (US)):** managed money -211,586 (-14% OI, 4w +28,714, 4th pct of 3y) · producers +28,529 (+2% OI, 4w +10,161, 97th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  48,172 (2026-12-30)
**Move:** 1w +2.5% · 4w -18.2% (81st pct of 2y 4w moves) · 13w -42.3% · 52w range position 8% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.34 [textbook] · DX-Y.NYB -0.29 [weak] · GC=F -0.14 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -20.1% = DX-Y.NYB -4.7% · ^NDX +1.2% · GC=F +0.6% · unexplained -17.2%
**Positioning (CFTC BITCOIN, 2026-12-21, + = long Bitcoin):** lev funds -5,273 (-30% OI, 4w -4,332, 94th pct of 3y) · asset mgrs +1,886 (+11% OI, 4w +681, 2nd pct of 3y)


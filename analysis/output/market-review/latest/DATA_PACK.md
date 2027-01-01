# Market Review Data Pack: 2027-01-01

Fetched 2027-01-01T03:10:57+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2027-01-02: The read operation timed out · calendar 2027-01-03: The read operation timed out · calendar 2027-01-04: The read operation timed out · calendar 2027-01-05: The read operation timed out · calendar 2027-01-06: The read operation timed out · calendar 2027-01-07: The read operation timed out · calendar 2027-01-08: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable · HG=F has >4σ daily moves on 2026-12-31: continuous front-month, check for a contract roll · Stale (> 5 days old): GB10Y, US_GB10

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.70 | +0.06 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.22 | +0.39 | − | weak | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.66 | +0.44 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.44 | +0.12 | − | textbook | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.65 | +0.26 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.24 | +0.52 | + | weak | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.60 | +0.34 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.05 | +0.38 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 17.7 (1y pct 52) · MOVE 100 (1y pct 89). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.055 (2027-01-01)
**Move:** 1w -1.2% · 4w -2.4% (82nd pct of 2y 4w moves) · 13w -6.2% · 52w range position 0% (lo 1.055 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.42 [textbook] · US_DE10 -0.28 [weak] · FR_DE (missing) · ^STOXX50E +0.51 [textbook] · BZ=F -0.15 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -2.4% = US_EA2 -0.4% · US_DE10 +0.1% · ^STOXX50E +0.0% · BZ=F -0.0% · unexplained -2.2%
**Positioning (CFTC EURO FX, 2026-12-28, + = long EURUSD):** lev funds -84,354 (-10% OI, 4w -21,653, 1st pct of 3y) · asset mgrs +238,972 (+28% OI, 4w +50,735, 27th pct of 3y)

### USDJPY  `USDJPY=X`  162.9 (2027-01-01)
**Move:** 1w +0.7% · 4w +1.2% (44th pct of 2y 4w moves) · 13w +3.1% · 52w range position 91% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.05 [weak] · US_JP10 +0.25 [weak] · ^NDX -0.25 [weak] · ^VIX +0.23 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.22, n=58):** actual +1.1% = US10Y -0.0% · ^VIX +0.0% · ^NDX -0.0% · US_JP10 -0.0% · unexplained +1.2%
**Positioning (CFTC JAPANESE YEN, 2026-12-28, + = long USDJPY):** lev funds +40,599 (+11% OI, 4w +15,087, 47th pct of 3y) · asset mgrs +29,329 (+8% OI, 4w +82,376, 72nd pct of 3y)

### GBPUSD  `GBPUSD=X`  1.267 (2027-01-01)
**Move:** 1w -0.7% · 4w -2.3% (82nd pct of 2y 4w moves) · 13w -4.0% · 52w range position 0% (lo 1.267 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.33 [textbook] · GB10Y +0.18 [weak] · ^GSPC +0.46 [textbook] · EURUSD=X +0.91 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.80, n=52):** actual -2.4% = EURUSD=X -2.0% · US_GB10 -0.3% · GB10Y +0.1% · ^GSPC +0.1% · unexplained -0.3%
**Positioning (CFTC BRITISH POUND, 2026-12-28, + = long GBPUSD):** lev funds -4,347 (-2% OI, 4w -25,040, 2nd pct of 3y) · asset mgrs -23,517 (-9% OI, 4w +71,068, 77th pct of 3y)

### USDCAD  `USDCAD=X`  1.447 (2027-01-01)
**Move:** 1w +0.7% · 4w +1.4% (62nd pct of 2y 4w moves) · 13w +1.7% · 52w range position 99% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.01 [weak] · US_CA2 +0.42 [textbook] · ^GSPC -0.50 [textbook] → **in charge: ^GSPC** (Risk appetite (CAD is pro-cyclical))
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +1.3% = US_CA2 +1.1% · CL=F +0.1% · ^GSPC +0.0% · unexplained +0.2%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-28, + = long USDCAD):** lev funds +58,220 (+18% OI, 4w -6,136, 56th pct of 3y) · asset mgrs +98,647 (+31% OI, 4w +70,528, 73rd pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6472 (2027-01-01)
**Move:** 1w -0.5% · 4w -2.2% (74th pct of 2y 4w moves) · 13w -6.6% · 52w range position 9% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.38 [textbook] · ^NDX +0.65 [textbook] · GC=F +0.44 [textbook] → **in charge: ^NDX** (Global risk proxy)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual -2.3% = HG=F +0.3% · ^NDX +0.1% · GC=F +0.1% · unexplained -2.8%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-28, + = long AUDUSD):** lev funds +22,614 (+8% OI, 4w +12,993, 68th pct of 3y) · asset mgrs -83,602 (-28% OI, 4w +53,958, 15th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.5321 (2027-01-01)
**Move:** 1w -1.0% · 4w -1.3% (42nd pct of 2y 4w moves) · 13w -5.0% · 52w range position 1% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.81 [textbook] · ^GSPC +0.51 [textbook] · US2Y -0.19 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.48, n=60):** actual -1.3% = AUDUSD=X -1.5% · US2Y -0.3% · ^GSPC -0.0% · unexplained +0.5%
**Positioning (CFTC NZ DOLLAR, 2026-12-28, + = long NZDUSD):** lev funds -16,754 (-12% OI, 4w +2,253, 21st pct of 3y) · asset mgrs -40,010 (-30% OI, 4w +10,346, 27th pct of 3y)

### USDCHF  `USDCHF=X`  0.8743 (2027-01-01)
**Move:** 1w +1.0% · 4w +2.5% (77th pct of 2y 4w moves) · 13w +5.3% · 52w range position 100% (lo 0.7632 / hi 0.8743)
**Drivers (recent corr):** US10Y +0.16 [weak] · ^VIX +0.64 [INVERTED] · GC=F -0.38 [textbook] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +2.5% = US10Y +0.6% · GC=F +0.1% · ^VIX -0.1% · unexplained +1.9%
**Positioning (CFTC SWISS FRANC, 2026-12-28, + = long USDCHF):** lev funds +15,137 (+15% OI, 4w +3,082, 89th pct of 3y) · asset mgrs +26,131 (+27% OI, 4w +11,504, 36th pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.216 (2027-01-01)
**Move:** 1w +0.5% · 4w -1.0% (53rd pct of 2y 4w moves) · 13w -1.7% · 52w range position 62% (lo 1.155 / hi 1.254)
**Drivers (recent corr):** HG=F +0.58 [textbook] · ^AXJO +0.01 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.10, n=60):** actual -1.0% = HG=F +0.4% · ^AXJO -0.0% · unexplained -1.4%

### EURGBP  `EURGBP=X`  0.8315 (2027-01-01)
**Move:** 1w -0.7% · 4w -0.3% (22nd pct of 2y 4w moves) · 13w -2.4% · 52w range position 0% (lo 0.8315 / hi 0.8748)
**Drivers (recent corr):** GB10Y +0.17 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=52):** actual +0.0% = GB10Y -0.0% · unexplained +0.1%

### EURCHF  `EURCHF=X`  0.9214 (2027-01-01)
**Move:** 1w -0.2% · 4w -0.1% (6th pct of 2y 4w moves) · 13w -1.4% · 52w range position 43% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.43 [INVERTED] · FR_DE (missing) · ^VIX +0.33 [INVERTED] → **in charge: ^STOXX50E** (European risk appetite)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.1% = ^STOXX50E +0.0% · ^VIX -0.0% · unexplained -0.1%


## 4. EM FX

### USDMXN  `USDMXN=X`  20.02 (2027-01-01)
**Move:** 1w +0.5% · 4w +1.6% (51st pct of 2y 4w moves) · 13w +9.3% · 52w range position 100% (lo 16.89 / hi 20.02)
**Drivers (recent corr):** ^VIX +0.49 [textbook] · ^GSPC -0.44 [textbook] · CL=F -0.15 [weak] · USDBRL=X +0.65 [textbook] → **in charge: USDBRL=X** (LatAm carry block)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +1.6% = CL=F -0.2% · ^VIX +0.2% · ^GSPC +0.1% · USDBRL=X +0.0% · unexplained +1.5%
**Positioning (CFTC MEXICAN PESO, 2026-12-28, + = long USDMXN):** lev funds -14,162 (-9% OI, 4w +44,991, 68th pct of 3y) · asset mgrs +30,141 (+18% OI, 4w -7,752, 96th pct of 3y)

### USDBRL  `USDBRL=X`  5.717 (2027-01-01)
**Move:** 1w +1.3% · 4w +1.0% (30th pct of 2y 4w moves) · 13w +9.5% · 52w range position 79% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.77 [textbook] · HG=F -0.33 [textbook] · EWZ -0.79 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.60, n=60):** actual +1.0% = EWZ +1.0% · ^VIX -0.0% · HG=F +0.0% · unexplained -0.0%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-28, + = long USDBRL):** lev funds -4,739 (-5% OI, 4w +20,115, 37th pct of 3y) · asset mgrs -30,606 (-33% OI, 4w -7,418, 63rd pct of 3y)

### USDZAR  `USDZAR=X`  17.97 (2027-01-01)
**Move:** 1w +1.1% · 4w +3.5% (84th pct of 2y 4w moves) · 13w +7.6% · 52w range position 100% (lo 15.71 / hi 17.97)
**Drivers (recent corr):** GC=F -0.48 [textbook] · ^VIX +0.68 [textbook] · HG=F -0.25 [weak] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual +3.4% = GC=F +0.6% · ^VIX -0.2% · HG=F -0.1% · unexplained +3.1%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-28, + = long USDZAR):** lev funds +533 (+3% OI, 4w +12,979, 67th pct of 3y) · asset mgrs -7,772 (-37% OI, 4w -4,437, 72nd pct of 3y)

### USDKRW  `USDKRW=X`  1,334 (2027-01-01)
**Move:** 1w -0.2% · 4w +1.3% (48th pct of 2y 4w moves) · 13w -2.0% · 52w range position 9% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.34 [textbook] · SOXX -0.18 [weak] · DX-Y.NYB +0.42 [textbook] → **in charge: DX-Y.NYB** (Broad dollar)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +1.3% = DX-Y.NYB +0.8% · SOXX +0.0% · ^KS11 +0.0% · unexplained +0.4%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.45 (2027-01-01)
**Move:** 1w +0.0% · 4w +0.6% (70th pct of 2y 4w moves) · 13w +0.0% · 52w range position 82% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.29 [weak] · EURPLN=X +0.49 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.31, n=60):** actual +0.6% = EURPLN=X +0.0% · ^STOXX50E +0.0% · unexplained +0.5%

### EURPLN  `EURPLN=X`  4.44 (2027-01-01)
**Move:** 1w +0.3% · 4w +0.2% (17th pct of 2y 4w moves) · 13w +1.5% · 52w range position 86% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.52 [textbook] · ^VIX +0.43 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +0.2% = ^VIX -0.1% · ^STOXX50E -0.1% · unexplained +0.3%


## 6. Equities

### S&P 500  `^GSPC`  7,266 (2027-01-01)
**Move:** 1w -2.2% · 4w -0.4% (10th pct of 2y 4w moves) · 13w -5.9% · 52w range position 62% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.28 [weak] · HYG_TLT +0.70 [textbook] · DX-Y.NYB -0.44 [textbook] · CL=F +0.20 [weak] · ^VIX -0.91 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual -0.4% = ^VIX +1.7% · HYG_TLT +0.8% · US10Y -0.4% · DX-Y.NYB -0.1% · CL=F -0.1% · unexplained -2.4%
**Positioning (CFTC E-MINI S&P 500, 2026-12-28, + = long S&P 500):** lev funds -435,924 (-23% OI, 4w -187,564, 12th pct of 3y) · asset mgrs +939,191 (+50% OI, 4w +7,835, 56th pct of 3y)

### Nasdaq 100  `^NDX`  27,264 (2027-01-01)
**Move:** 1w -2.6% · 4w +1.4% (21st pct of 2y 4w moves) · 13w -11.5% · 52w range position 52% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.22 [weak] · SOXX +0.90 [textbook] · HYG_TLT +0.66 [textbook] · BTC-USD +0.24 [weak] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +1.4% = HYG_TLT +1.7% · US10Y -1.2% · SOXX -0.6% · BTC-USD +0.4% · unexplained +1.0%
**Positioning (CFTC NASDAQ MINI, 2026-12-28, + = long Nasdaq 100):** lev funds -9,491 (-4% OI, 4w +8,570, 84th pct of 3y) · asset mgrs +73,766 (+28% OI, 4w -8,648, 47th pct of 3y)

### Russell 2000  `^RUT`  2,621 (2027-01-01)
**Move:** 1w -3.0% · 4w -5.5% (74th pct of 2y 4w moves) · 13w -7.5% · 52w range position 32% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.25 [weak] · HYG_TLT +0.63 [textbook] · ^GSPC +0.95 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.84, n=60):** actual -5.6% = US2Y -0.7% · ^GSPC -0.4% · HYG_TLT -0.2% · unexplained -4.4%

### Euro Stoxx 50  `^STOXX50E`  6,301 (2027-01-01)
**Move:** 1w +1.0% · 4w +1.6% (30th pct of 2y 4w moves) · 13w +1.0% · 52w range position 76% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.67 [textbook] · BZ=F +0.12 [weak] · EURUSD=X +0.51 [INVERTED] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.45, n=60):** actual +1.6% = ^GSPC -0.2% · EURUSD=X +0.2% · BZ=F +0.1% · unexplained +1.5%

### CAC 40  `^FCHI`  8,378 (2027-01-01)
**Move:** 1w -0.1% · 4w +0.4% (8th pct of 2y 4w moves) · 13w +6.1% · 52w range position 67% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.92 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +0.4% = ^STOXX50E +1.1% · unexplained -0.8%

### DAX  `^GDAXI`  26,585 (2027-01-01)
**Move:** 1w +1.1% · 4w +2.6% (49th pct of 2y 4w moves) · 13w +5.4% · 52w range position 96% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.60 [INVERTED] · ^GSPC +0.55 [textbook] → **in charge: DE10Y** (Bund yields)
**Last 20 sessions decomposed (R² 0.42, n=60):** actual +2.5% = DE10Y +0.6% · ^GSPC -0.2% · unexplained +2.1%

### FTSE 100  `^FTSE`  10,960 (2027-01-01)
**Move:** 1w +0.2% · 4w -0.1% (4th pct of 2y 4w moves) · 13w +4.8% · 52w range position 98% (lo 9,894 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.19 [weak] · GBPUSD=X +0.41 [INVERTED] · GB10Y +0.66 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.04, n=52):** actual +3.2% = GBPUSD=X -0.9% · BZ=F -0.1% · GB10Y -0.0% · unexplained +4.2%

### Nikkei 225  `^N225`  61,060 (2027-01-01)
**Move:** 1w +1.4% · 4w +1.9% (19th pct of 2y 4w moves) · 13w -10.6% · 52w range position 49% (lo 50,339 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.13 [weak] · ^NDX +0.66 [textbook] · SOXX +0.70 [textbook] → **in charge: SOXX** (Chips (prior US day))
**Last 20 sessions decomposed (R² 0.37, n=60):** actual +1.8% = SOXX -1.0% · USDJPY=X -0.6% · ^NDX -0.4% · unexplained +3.9%

### KOSPI  `^KS11`  5,178 (2027-01-01)
**Move:** 1w -1.3% · 4w -1.2% (14th pct of 2y 4w moves) · 13w -26.1% · 52w range position 18% (lo 4,310 / hi 9,115)
**Drivers (recent corr):** SOXX +0.39 [textbook] · ^NDX +0.42 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -1.2% = SOXX -2.9% · ^NDX +0.0% · unexplained +1.7%

### Hang Seng  `^HSI`  22,773 (2027-01-01)
**Move:** 1w +0.3% · 4w +2.2% (33rd pct of 2y 4w moves) · 13w -5.0% · 52w range position 15% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.14 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +2.2% = ^NDX -0.0% · unexplained +2.3%

### ASX 200  `^AXJO`  8,994 (2027-01-01)
**Move:** 1w -0.4% · 4w -1.8% (42nd pct of 2y 4w moves) · 13w +3.6% · 52w range position 69% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.16 [weak] · ^GSPC +0.72 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.43, n=60):** actual -1.8% = ^GSPC -0.7% · HG=F +0.4% · unexplained -1.6%


## 7. Rates

### US 2y  `US2Y`  5.03% (2027-01-01)
**Move:** 1w +17bp · 4w +17bp (66th pct of 2y 4w moves) · 13w -2bp · 52w range position 96% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.71 [textbook] · ^GSPC +0.28 [weak] → **in charge: CL=F** (Oil -> headline inflation -> Fed (flips - in a growth scare))
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +17bp = CL=F -2bp · ^GSPC -1bp · unexplained +20bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-28, + = long US 2y):** lev funds +1,184,200 (+30% OI, 4w +9,781, 4th pct of 3y) · asset mgrs -1,635,621 (-41% OI, 4w -16,345, 82nd pct of 3y)

### US 10y  `US10Y`  5.20% (2027-01-01)
**Move:** 1w +17bp · 4w +18bp (71st pct of 2y 4w moves) · 13w -8bp · 52w range position 92% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.70 [textbook] · ^NDX +0.22 [weak] · T10YIE (missing) · DE10Y +0.51 [textbook] → **in charge: CL=F** (Oil / inflation channel (- = growth-scare channel))
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +18bp = DE10Y +3bp · CL=F -2bp · ^NDX +2bp · unexplained +15bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-28, + = long US 10y):** lev funds +2,696,935 (+43% OI, 4w +228,471, 100th pct of 3y) · asset mgrs -3,256,758 (-52% OI, 4w -9,783, 2nd pct of 3y)

### US 30y  `US30Y`  5.58% (2027-01-01)
**Move:** 1w +15bp · 4w +20bp (82nd pct of 2y 4w moves) · 13w -5bp · 52w range position 92% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.96 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.85, n=60):** actual +20bp = US2Y +12bp · unexplained +8bp
**Positioning (CFTC UST BOND, 2026-12-28, + = long US 30y):** lev funds +131,589 (+7% OI, 4w +29,028, 3rd pct of 3y) · asset mgrs -259,232 (-14% OI, 4w +68,908, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.35% (2027-01-01)
**Move:** 1w +5bp · 4w +6bp (35th pct of 2y 4w moves) · 13w -11bp · 52w range position 68% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.51 [textbook] · BZ=F +0.46 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +6bp = US10Y +4bp · BZ=F +0bp · unexplained +2bp

### Gilt 10y  `GB10Y`  5.04% (2026-12-22)
**Move:** 1w +6bp · 4w -14bp (59th pct of 2y 4w moves) · 13w -17bp · 52w range position 61% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.62 [textbook] · GBPUSD=X +0.18 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.53, n=52):** actual -14bp = US10Y +6bp · GBPUSD=X -1bp · unexplained -19bp

### JGB 10y  `JP10Y`  2.77% (2026-12-30)
**Move:** 1w -1bp · 4w -2bp (8th pct of 2y 4w moves) · 13w -29bp · 52w range position 67% (lo 2.066 / hi 3.111)
**Drivers (recent corr):** US10Y +0.45 [textbook] · USDJPY=X -0.05 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.39, n=58):** actual -2bp = USDJPY=X +4bp · US10Y +0bp · unexplained -7bp

### Canada 10y  `CA10Y`  3.72% (2027-01-01)
**Move:** 1w +2bp · 4w -5bp (23rd pct of 2y 4w moves) · 13w -21bp · 52w range position 69% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.58 [textbook] · CL=F +0.24 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.67, n=60):** actual -5bp = US10Y +11bp · CL=F -0bp · unexplained -16bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  80.64 (2027-01-01)
**Move:** 1w -0.4% · 4w -3.0% (28th pct of 2y 4w moves) · 13w -11.5% · 52w range position 43% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.60 [textbook] · ^GSPC +0.20 [weak] · HG=F +0.57 [textbook] · DX-Y.NYB +0.12 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.35, n=60):** actual -3.1% = HG=F +1.2% · DX-Y.NYB -0.4% · ^GSPC +0.3% · XLE -0.3% · unexplained -3.9%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-28, + = long WTI crude):** managed money -853 (-0% OI, 4w -12,815, 6th pct of 3y) · producers +395,202 (+21% OI, 4w +6,516, 99th pct of 3y)

### Gold  `GC=F`  3,589 (2027-01-01)
**Move:** 1w -1.6% · 4w -5.1% (52nd pct of 2y 4w moves) · 13w -13.8% · 52w range position 4% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.67 [textbook] · SI=F +0.91 [textbook] · BTC-USD +0.21 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -5.3% = SI=F -3.4% · DX-Y.NYB -1.2% · BTC-USD -0.1% · unexplained -0.6%
**Positioning (CFTC GOLD, 2026-12-28, + = long Gold):** managed money +104,473 (+28% OI, 4w +12,179, 25th pct of 3y) · producers +905 (+0% OI, 4w +1,450, 100th pct of 3y)

### Silver  `SI=F`  42.54 (2027-01-01)
**Move:** 1w +0.3% · 4w -6.9% (44th pct of 2y 4w moves) · 13w -29.1% · 52w range position 3% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.91 [textbook] · HG=F +0.78 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -7.1% = GC=F -7.3% · HG=F +3.1% · unexplained -2.9%
**Positioning (CFTC SILVER, 2026-12-28, + = long Silver):** managed money -3,827 (-3% OI, 4w -2,690, 3rd pct of 3y) · producers -9,989 (-9% OI, 4w +1,225, 99th pct of 3y)

### Copper  `HG=F`  6.026 (2027-01-01)
**Move:** 1w +10.5% · 4w +8.0% (75th pct of 2y 4w moves) · 13w -7.2% · 52w range position 51% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.19 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +7.7% = ^GSPC -0.2% · unexplained +8.0%
**Positioning (CFTC COPPER- #1, 2026-12-28, + = long Copper):** managed money +29,568 (+10% OI, 4w +11,227, 43rd pct of 3y) · producers -22,154 (-7% OI, 4w +6,393, 96th pct of 3y)

### Nat gas (US)  `NG=F`  2.697 (2027-01-01)
**Move:** 1w -21.7% · 4w -24.7% (91st pct of 2y 4w moves) · 13w -11.1% · 52w range position 4% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.13 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -28.4% = CL=F -0.3% · unexplained -28.2%
**Positioning (CFTC NAT GAS NYME, 2026-12-28, + = long Nat gas (US)):** managed money -226,762 (-15% OI, 4w +23,887, 3rd pct of 3y) · producers +18,872 (+1% OI, 4w -1,766, 94th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  49,298 (2027-01-01)
**Move:** 1w -1.1% · 4w +8.7% (55th pct of 2y 4w moves) · 13w -41.7% · 52w range position 10% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.24 [weak] · DX-Y.NYB -0.56 [textbook] · GC=F +0.21 [weak] → **in charge: DX-Y.NYB** (Dollar liquidity)
**Last 20 sessions decomposed (R² 0.23, n=60):** actual +8.3% = DX-Y.NYB -5.6% · ^NDX +1.1% · GC=F +0.8% · unexplained +12.0%
**Positioning (CFTC BITCOIN, 2026-12-28, + = long Bitcoin):** lev funds -4,845 (-30% OI, 4w -3,977, 95th pct of 3y) · asset mgrs +1,238 (+8% OI, 4w +275, 2nd pct of 3y)

